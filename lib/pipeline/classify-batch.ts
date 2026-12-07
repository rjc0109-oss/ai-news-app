import "server-only";

import { and, desc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { articles, userArticles } from "@/db/schema";
import { CLASSIFY_BATCH_SIZE, classifyArticles } from "@/lib/ai/classify";
import { listCategoriesForClassify } from "@/lib/categories";
import { RETRY_BEFORE, STALE_BEFORE } from "./stale";

/**
 * 이 사용자의 기사 중 분류 전이고 아직 아무도 분류를 시작하지 않았거나(또는 오래 멈춘) 것.
 * 분류는 요약이 끝난 기사만 대상으로 합니다.
 */
function claimableFor(userId: string) {
  return and(
    eq(userArticles.userId, userId),
    isNull(userArticles.classifiedAt),
    or(
      isNull(userArticles.classificationStartedAt),
      lt(userArticles.classificationStartedAt, STALE_BEFORE),
    ),
  );
}

/**
 * 분류를 시도했지만 끝내지 못한 기사를 다시 분류 대기로 돌립니다(NEWS-7).
 * 새로 가져올 때만 부르므로, 같은 수집 안에서 같은 기사를 계속 다시 시도하지는 않습니다.
 * 방금 시작한 분류(1분 이내)는 다른 탭에서 진행 중일 수 있어 건드리지 않습니다.
 */
export async function requeueUnclassified(userId: string): Promise<void> {
  await db
    .update(userArticles)
    .set({ classificationStartedAt: null })
    .where(
      and(
        eq(userArticles.userId, userId),
        isNull(userArticles.classifiedAt),
        lt(userArticles.classificationStartedAt, RETRY_BEFORE),
      ),
    );
}

export type ClassifyBatchResult = { claimed: number; classified: number };

/**
 * 요약이 끝난 기사 중 분류 전인 것을 최대 20건 선점해 분류합니다(CAT-1).
 * Claude는 이 사용자의 카테고리 목록에서만 고르고, 반환값은 검증을 거친 것만 저장합니다.
 * 저장하지 못한 기사는 분류 전으로 남고 다음 수집 때 다시 처리합니다.
 */
export async function classifyPending(userId: string): Promise<ClassifyBatchResult> {
  const candidates = db
    .select({ articleId: userArticles.articleId })
    .from(userArticles)
    .innerJoin(articles, eq(articles.id, userArticles.articleId))
    .where(and(claimableFor(userId), eq(articles.status, "done")))
    .orderBy(desc(articles.publishedAt))
    .limit(CLASSIFY_BATCH_SIZE);

  const claimed = await db
    .update(userArticles)
    .set({ classificationStartedAt: sql`now()` })
    .where(and(claimableFor(userId), inArray(userArticles.articleId, candidates)))
    .returning({ articleId: userArticles.articleId });

  if (claimed.length === 0) return { claimed: 0, classified: 0 };

  try {
    const [rows, categories] = await Promise.all([
      db
        .select({
          id: articles.id,
          titleKo: articles.titleKo,
          summaryKo: articles.summaryKo,
          publishedAt: articles.publishedAt,
        })
        .from(articles)
        .where(
          inArray(
            articles.id,
            claimed.map((row) => row.articleId),
          ),
        )
        .orderBy(desc(articles.publishedAt), desc(articles.id)),
      listCategoriesForClassify(userId),
    ]);

    // done인 기사는 제목과 요약이 반드시 있습니다(articles_done_has_summary).
    const items = rows.map((row) => ({
      id: row.id,
      titleKo: row.titleKo ?? "",
      summaryKo: row.summaryKo ?? "",
    }));

    const decisions = await classifyArticles(items, categories);
    if (decisions.length === 0) return { claimed: claimed.length, classified: 0 };

    // 카테고리 ID는 이 사용자의 목록에서 번호로 골랐으므로 항상 이 사용자의 것입니다.
    // 저장 쿼리도 user_id로 제한하고, 같은 사용자의 카테고리만 참조하는 복합 FK가 한 번 더 막습니다.
    const updates = decisions.map((decision) =>
      db
        .update(userArticles)
        .set({
          categoryId:
            decision.categoryIndex === null ? null : categories[decision.categoryIndex].id,
          classifiedAt: sql`now()`,
        })
        .where(
          and(
            eq(userArticles.userId, userId),
            eq(userArticles.articleId, items[decision.articleIndex].id),
            isNull(userArticles.classifiedAt),
          ),
        ),
    );
    await db.batch(updates as [(typeof updates)[number], ...typeof updates]);
    return { claimed: claimed.length, classified: decisions.length };
  } catch (error) {
    // 선점 기록은 남겨 두므로 같은 수집 안에서 되풀이하지 않고, 다음 수집 때 다시 시도합니다.
    console.error("기사 분류 실패", error);
    return { claimed: claimed.length, classified: 0 };
  }
}
