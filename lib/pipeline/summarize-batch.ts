import "server-only";

import { and, desc, eq, inArray, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { articles, userArticles } from "@/db/schema";
import { summarizeArticle } from "@/lib/ai/summarize";
import { extractArticleBody } from "@/lib/rss/extract-body";
import { FEEDS } from "@/lib/rss/feeds";
import { STALE_BEFORE } from "./stale";

/** 한 번에 동시에 요약하는 기사 수 */
export const SUMMARIZE_CONCURRENCY = 3;

/** 처리를 시작할 수 있는 기사: 대기 중이거나, 오래 멈춘 '처리 중' */
const claimable = or(
  eq(articles.status, "pending"),
  and(eq(articles.status, "processing"), lt(articles.processingStartedAt, STALE_BEFORE)),
);

/**
 * 이 사용자의 목록에 있는 기사 중 실패한 것을 다시 대기로 돌립니다(NEWS-7).
 * 새로 가져올 때만 부르므로, 같은 수집 안에서 실패한 기사를 계속 다시 시도하지는 않습니다.
 */
export async function requeueFailedArticles(userId: string): Promise<void> {
  await db
    .update(articles)
    .set({ status: "pending", processingStartedAt: null })
    .where(
      and(
        eq(articles.status, "failed"),
        inArray(
          articles.id,
          db
            .select({ id: userArticles.articleId })
            .from(userArticles)
            .where(eq(userArticles.userId, userId)),
        ),
      ),
    );
}

export type SummarizeBatchResult = { claimed: number; succeeded: number; failed: number };

/**
 * 이 사용자의 목록에서 요약이 필요한 기사를 최대 3건 선점해 요약합니다.
 * 요약은 기사 단위로 공유하므로 요청에 사용자 정보는 들어가지 않습니다.
 * 선점은 조건부 UPDATE 한 문장이라 같은 기사를 두 곳에서 동시에 처리하지 않습니다.
 */
export async function summarizePending(userId: string): Promise<SummarizeBatchResult> {
  const candidates = db
    .select({ id: articles.id })
    .from(articles)
    .innerJoin(userArticles, eq(userArticles.articleId, articles.id))
    .where(and(eq(userArticles.userId, userId), claimable))
    .orderBy(desc(articles.publishedAt))
    .limit(SUMMARIZE_CONCURRENCY);

  const claimed = await db
    .update(articles)
    .set({ status: "processing", processingStartedAt: sql`now()` })
    .where(and(inArray(articles.id, candidates), claimable))
    .returning({
      id: articles.id,
      url: articles.url,
      source: articles.source,
      originalTitle: articles.originalTitle,
      author: articles.author,
      rssContent: articles.rssContent,
    });

  const outcomes = await Promise.all(claimed.map((row) => summarizeOne(row)));
  const succeeded = outcomes.filter(Boolean).length;
  return { claimed: claimed.length, succeeded, failed: claimed.length - succeeded };
}

async function summarizeOne(row: {
  id: string;
  url: string;
  source: "techcrunch" | "theverge";
  originalTitle: string;
  author: string | null;
  rssContent: string | null;
}): Promise<boolean> {
  try {
    // 원문 본문을 먼저 시도하고, 못 가져오면 RSS 내용을 씁니다(SUM-2).
    const body = await extractArticleBody(row.url);
    const text = body ?? row.rssContent;
    if (!text) throw new Error("요약에 쓸 내용이 없어요.");

    const summary = await summarizeArticle({
      title: row.originalTitle,
      author: row.author,
      source: FEEDS.find((feed) => feed.source === row.source)?.name ?? row.source,
      text,
    });

    // done은 제목·요약·출처 정보가 함께 있어야 합니다(articles_done_has_summary).
    await db
      .update(articles)
      .set({
        status: "done",
        titleKo: summary.title_ko,
        summaryKo: summary.summary_ko,
        contentSource: body ? "article" : "rss",
      })
      .where(and(eq(articles.id, row.id), eq(articles.status, "processing")));
    return true;
  } catch (error) {
    console.error("기사 요약 실패", row.url, error);
    await db
      .update(articles)
      .set({ status: "failed" })
      .where(and(eq(articles.id, row.id), eq(articles.status, "processing")));
    return false;
  }
}
