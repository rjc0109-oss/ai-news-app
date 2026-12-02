import "server-only";

import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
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

export type ListNewsOptions = {
  limit?: number;
  /**
   * undefined: 전체, null: '미분류'(분류를 마쳤지만 맞는 카테고리가 없음),
   * 문자열: 해당 카테고리 ID. ID가 사용자의 것인지는 호출하는 쪽이 확인합니다.
   */
  category?: string | null;
};

/**
 * 사용자의 뉴스 목록(최신순). 요약이 끝난 기사만 돌려줍니다.
 * 호출하는 쪽이 auth()로 확인한 userId를 넘겨야 합니다.
 */
export async function listNews(
  userId: string,
  { limit = 20, category }: ListNewsOptions = {},
): Promise<NewsItem[]> {
  const categoryFilter =
    category === undefined
      ? undefined
      : category === null
        ? and(isNotNull(userArticles.classifiedAt), isNull(userArticles.categoryId))
        : eq(userArticles.categoryId, category);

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
    .orderBy(desc(articles.publishedAt))
    .limit(limit);

  // status가 done이면 DB 제약(articles_done_has_summary)이 값의 존재를 보장합니다.
  return rows.flatMap((row) =>
    row.titleKo && row.summaryKo && row.contentSource
      ? [{ ...row, titleKo: row.titleKo, summaryKo: row.summaryKo, contentSource: row.contentSource }]
      : [],
  );
}
