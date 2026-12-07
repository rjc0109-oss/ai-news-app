import "server-only";

import { and, count, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db";
import { articles, categories, userArticles } from "@/db/schema";

export type NewsItem = {
  id: string;
  url: string;
  source: "techcrunch" | "theverge";
  originalTitle: string;
  titleKo: string;
  summaryKo: string;
  contentSource: "article" | "rss";
  publishedAt: Date;
  /** NULL이고 classifiedAt도 NULL이면 분류 전, classifiedAt이 있으면 '미분류'입니다. */
  categoryName: string | null;
  classifiedAt: Date | null;
  notionPageUrl: string | null;
};

/** 대시보드에서 한 페이지에 보여주는 카드 수 */
export const NEWS_PAGE_SIZE = 9;

export type NewsFilter = {
  /**
   * undefined: 전체, null: '미분류'(분류를 마쳤지만 맞는 카테고리가 없음),
   * 문자열: 해당 카테고리 ID. ID가 사용자의 것인지는 호출하는 쪽이 확인합니다.
   */
  category?: string | null;
};

export type ListNewsOptions = NewsFilter & {
  limit?: number;
  /** 건너뛸 카드 수(페이지 나누기용) */
  offset?: number;
};

function categoryCondition(category: NewsFilter["category"]) {
  if (category === undefined) return undefined;
  if (category === null) {
    return and(isNotNull(userArticles.classifiedAt), isNull(userArticles.categoryId));
  }
  return eq(userArticles.categoryId, category);
}

/**
 * 사용자의 뉴스 개수. listNews와 같은 조건(요약이 끝난 기사만)으로 셉니다.
 * 호출하는 쪽이 auth()로 확인한 userId를 넘겨야 합니다.
 */
export async function countNews(
  userId: string,
  { category }: NewsFilter = {},
): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(userArticles)
    .innerJoin(articles, eq(userArticles.articleId, articles.id))
    .where(
      and(
        eq(userArticles.userId, userId),
        eq(articles.status, "done"),
        categoryCondition(category),
      ),
    );
  return row?.total ?? 0;
}

export type NewsCounts = {
  /** 요약이 끝난 전체 기사 수(분류 전 포함) */
  all: number;
  /** '미분류'(분류를 마쳤지만 맞는 카테고리가 없음) 기사 수 */
  none: number;
  /** 카테고리 ID별 기사 수. 기사가 없는 카테고리는 키가 없습니다. */
  byCategory: Record<string, number>;
};

/**
 * 카테고리 칩에 붙일 기사 수. listNews와 같은 조건(요약이 끝난 기사만)으로 한 번에 셉니다.
 * 호출하는 쪽이 auth()로 확인한 userId를 넘겨야 합니다.
 */
export async function countNewsByCategory(userId: string): Promise<NewsCounts> {
  const rows = await db
    .select({
      categoryId: userArticles.categoryId,
      classified: isNotNull(userArticles.classifiedAt).mapWith(Boolean),
      total: count(),
    })
    .from(userArticles)
    .innerJoin(articles, eq(userArticles.articleId, articles.id))
    .where(and(eq(userArticles.userId, userId), eq(articles.status, "done")))
    .groupBy(userArticles.categoryId, isNotNull(userArticles.classifiedAt));

  const counts: NewsCounts = { all: 0, none: 0, byCategory: {} };
  for (const row of rows) {
    counts.all += row.total;
    if (row.categoryId !== null) {
      counts.byCategory[row.categoryId] =
        (counts.byCategory[row.categoryId] ?? 0) + row.total;
    } else if (row.classified) {
      counts.none += row.total;
    }
  }
  return counts;
}

/**
 * 사용자의 뉴스 목록(최신순). 요약이 끝난 기사만 돌려줍니다.
 * 호출하는 쪽이 auth()로 확인한 userId를 넘겨야 합니다.
 */
export async function listNews(
  userId: string,
  { limit = 20, offset = 0, category }: ListNewsOptions = {},
): Promise<NewsItem[]> {
  const categoryFilter = categoryCondition(category);

  const rows = await db
    .select({
      id: articles.id,
      url: articles.url,
      source: articles.source,
      originalTitle: articles.originalTitle,
      titleKo: articles.titleKo,
      summaryKo: articles.summaryKo,
      contentSource: articles.contentSource,
      publishedAt: articles.publishedAt,
      categoryName: categories.name,
      classifiedAt: userArticles.classifiedAt,
      notionPageUrl: userArticles.notionPageUrl,
    })
    .from(userArticles)
    .innerJoin(articles, eq(userArticles.articleId, articles.id))
    .leftJoin(
      categories,
      and(
        eq(categories.userId, userArticles.userId),
        eq(categories.id, userArticles.categoryId),
      ),
    )
    .where(
      and(
        eq(userArticles.userId, userId),
        eq(articles.status, "done"),
        categoryFilter,
      ),
    )
    // 발행 시각이 같은 기사가 페이지 사이에서 겹치거나 빠지지 않도록 id로 순서를 고정합니다.
    .orderBy(desc(articles.publishedAt), desc(articles.id))
    .limit(limit)
    .offset(offset);

  // status가 done이면 DB 제약(articles_done_has_summary)이 값의 존재를 보장합니다.
  return rows.flatMap((row) =>
    row.titleKo && row.summaryKo && row.contentSource
      ? [{ ...row, titleKo: row.titleKo, summaryKo: row.summaryKo, contentSource: row.contentSource }]
      : [],
  );
}
