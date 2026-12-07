import "server-only";

import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { articles, userArticles } from "@/db/schema";
import { STALE_BEFORE } from "./stale";

export type Progress = {
  /** 요약을 마친 기사 */
  summarized: number;
  /** 지금 처리할 수 있는 요약 대기 기사(멈춘 '처리 중' 포함) */
  summaryTodo: number;
  /** 다른 곳에서 요약 중인 기사 */
  summaryInFlight: number;
  /** 요약에 실패한 기사 */
  summaryFailed: number;
  /** 지금 분류할 수 있는 기사 */
  classifyTodo: number;
};

/** 이 사용자의 기사 처리 현황. 호출하는 쪽이 auth()로 확인한 userId를 넘겨야 합니다. */
export async function getProgress(userId: string): Promise<Progress> {
  const [row] = await db
    .select({
      summarized: sql<number>`count(*) filter (where ${articles.status} = 'done')::int`,
      summaryTodo: sql<number>`count(*) filter (where ${articles.status} = 'pending'
        or (${articles.status} = 'processing' and ${articles.processingStartedAt} < ${STALE_BEFORE}))::int`,
      summaryInFlight: sql<number>`count(*) filter (where ${articles.status} = 'processing'
        and ${articles.processingStartedAt} >= ${STALE_BEFORE})::int`,
      summaryFailed: sql<number>`count(*) filter (where ${articles.status} = 'failed')::int`,
      classifyTodo: sql<number>`count(*) filter (where ${articles.status} = 'done'
        and ${userArticles.classifiedAt} is null
        and (${userArticles.classificationStartedAt} is null
          or ${userArticles.classificationStartedAt} < ${STALE_BEFORE}))::int`,
    })
    .from(userArticles)
    .innerJoin(articles, eq(articles.id, userArticles.articleId))
    .where(eq(userArticles.userId, userId));

  return row;
}
