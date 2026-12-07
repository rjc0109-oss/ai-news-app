"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import { z } from "zod";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { saveNewsToNotion, type SaveNewsResult } from "@/lib/notion/save";
import { CATEGORY_NAME_MAX } from "@/lib/category-name";
import { classifyPending, requeueUnclassified } from "@/lib/pipeline/classify-batch";
import { getProgress, type Progress } from "@/lib/pipeline/progress";
import { requeueFailedArticles, summarizePending } from "@/lib/pipeline/summarize-batch";
import { collectNews, type CollectResult } from "@/lib/rss/collect";
import { FEEDS } from "@/lib/rss/feeds";

export type AddCategoryResult = { ok: true } | { ok: false; error: string };

/** 카테고리를 추가합니다. 이름은 사용자별로 중복될 수 없습니다(CAT-8). */
export async function addCategory(rawName: string): Promise<AddCategoryResult> {
  const { isAuthenticated, userId } = await auth();
  if (!isAuthenticated) {
    return { ok: false, error: "로그인이 필요해요." };
  }

  const name = typeof rawName === "string" ? rawName.trim() : "";
  if (!name) {
    return { ok: false, error: "카테고리 이름을 입력해 주세요." };
  }
  if (name.length > CATEGORY_NAME_MAX) {
    return {
      ok: false,
      error: `이름은 ${CATEGORY_NAME_MAX}자 이하로 입력해 주세요.`,
    };
  }

  // (user_id, name) 고유 제약에 걸리면 행이 만들어지지 않습니다.
  const inserted = await db
    .insert(categories)
    .values({ userId, name })
    .onConflictDoNothing()
    .returning({ id: categories.id });

  if (inserted.length === 0) {
    return { ok: false, error: "이미 있는 카테고리예요." };
  }

  revalidatePath("/dashboard");
  return { ok: true };
}

export type SaveNewsActionResult = SaveNewsResult;

/** 카드의 '뉴스 저장' 버튼: 뉴스 한 건을 노션 데이터베이스에 저장합니다(NOTION-1). */
export async function saveNews(articleId: string): Promise<SaveNewsActionResult> {
  const { isAuthenticated, userId } = await auth();
  if (!isAuthenticated) {
    return { ok: false, error: "로그인이 필요해요." };
  }
  if (typeof articleId !== "string" || !z.uuid().safeParse(articleId).success) {
    return { ok: false, error: "저장할 뉴스를 찾지 못했어요." };
  }

  const result = await saveNewsToNotion(userId, articleId);
  if (result.ok) revalidatePath("/dashboard");
  return result;
}

export type FetchNewsResult =
  | ({ ok: true; progress: Progress } & CollectResult)
  | { ok: false; error: string };

/**
 * '뉴스 가져오기': 지난 24시간의 RSS 기사를 저장하고 내 목록에 추가합니다(NEWS-1).
 * 요약과 분류는 이어서 processNext를 반복 호출해 처리합니다.
 */
export async function fetchNews(): Promise<FetchNewsResult> {
  const { isAuthenticated, userId } = await auth();
  if (!isAuthenticated) {
    return { ok: false, error: "로그인이 필요해요." };
  }

  try {
    // 지난번에 처리하지 못한 기사를 이번 수집에서 다시 처리합니다(NEWS-7).
    await Promise.all([requeueFailedArticles(userId), requeueUnclassified(userId)]);

    const result = await collectNews(userId);
    // 피드가 모두 실패했다면 저장된 것이 없으므로 오류로 알립니다.
    if (result.failedFeeds.length === FEEDS.length) {
      return { ok: false, error: "두 피드를 모두 가져오지 못했어요. 잠시 후 다시 시도해 주세요." };
    }
    const progress = await getProgress(userId);
    revalidatePath("/dashboard");
    return { ok: true, ...result, progress };
  } catch (error) {
    console.error("뉴스 가져오기 실패", error);
    return { ok: false, error: "뉴스를 저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
}

export type ProcessNextResult =
  | { ok: true; worked: boolean; progress: Progress }
  | { ok: false; error: string };

/**
 * 요약·분류 일감 하나를 처리합니다. 요약이 남아 있으면 기사 최대 3건을 요약하고,
 * 없으면 분류 대기 기사 최대 20건을 분류합니다. 요청 시간 제한을 피하려고 클라이언트가
 * 남은 일이 없을 때까지 반복 호출합니다.
 */
export async function processNext(): Promise<ProcessNextResult> {
  const { isAuthenticated, userId } = await auth();
  if (!isAuthenticated) {
    return { ok: false, error: "로그인이 필요해요." };
  }

  try {
    const summarized = await summarizePending(userId);
    let worked = summarized.claimed > 0;
    if (!worked) {
      worked = (await classifyPending(userId)).claimed > 0;
    }
    const progress = await getProgress(userId);
    // 요약이 끝난 카드가 바로 보이도록 목록을 갱신합니다(NEWS-6).
    if (worked) revalidatePath("/dashboard");
    return { ok: true, worked, progress };
  } catch (error) {
    console.error("뉴스 처리 실패", error);
    return { ok: false, error: "뉴스를 처리하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
}
