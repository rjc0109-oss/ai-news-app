import "server-only";

import { and, eq, isNull, lt, or } from "drizzle-orm";
import { db } from "@/db";
import { articles, categories, userArticles } from "@/db/schema";
import { STALE_BEFORE } from "@/lib/pipeline/stale";
import { buildPageBody } from "./page";

const NOTION_PAGES_URL = "https://api.notion.com/v1/pages";
const NOTION_VERSION = "2022-06-28";
const REQUEST_TIMEOUT_MS = 20_000;

export type SaveNewsResult =
  | { ok: true; notionPageUrl: string }
  | { ok: false; error: string };

/** 사용자에게 보여줄 수 있는 오류 메시지를 담은 예외 */
class SaveError extends Error {}

function notionConfig(): { token: string; databaseId: string } {
  const token = process.env.NOTION_API_TOKEN;
  const databaseId = process.env.NOTION_DATABASE_ID;
  if (!token || !databaseId) {
    console.error("NOTION_API_TOKEN 또는 NOTION_DATABASE_ID가 설정되지 않았어요.");
    throw new SaveError("노션 저장 설정이 되어 있지 않아요.");
  }
  return { token, databaseId };
}

async function createNotionPage(body: unknown): Promise<string> {
  const { token } = notionConfig();

  let response: Response;
  try {
    response = await fetch(NOTION_PAGES_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Notion-Version": NOTION_VERSION,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    console.error("노션 요청 실패", error);
    throw new SaveError("노션에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }

  if (!response.ok) {
    // 토큰은 로그에 남기지 않고 노션의 오류 내용만 남깁니다.
    console.error("노션 페이지 생성 실패", response.status, await response.text());
    if (response.status === 401 || response.status === 403 || response.status === 404) {
      throw new SaveError(
        "노션 데이터베이스에 접근할 수 없어요. 연동에 데이터베이스가 공유되어 있는지 확인해 주세요.",
      );
    }
    if (response.status === 429) {
      throw new SaveError("노션 요청이 너무 많아요. 잠시 후 다시 시도해 주세요.");
    }
    throw new SaveError("노션에 저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }

  const page = (await response.json()) as { url?: unknown };
  if (typeof page.url !== "string") {
    throw new SaveError("노션에 저장했지만 페이지 주소를 확인하지 못했어요.");
  }
  return page.url;
}

/**
 * 사용자의 뉴스 한 건을 노션에 저장합니다. 같은 뉴스는 한 번만 저장합니다(NOTION-5).
 * 호출하는 쪽이 auth()로 확인한 userId를 넘겨야 합니다.
 *
 * 저장 버튼을 연속으로 눌러도 페이지가 하나만 생기도록, 먼저 DB에서 저장 시작 시각을
 * 선점한 쪽만 노션을 호출합니다.
 */
export async function saveNewsToNotion(
  userId: string,
  articleId: string,
): Promise<SaveNewsResult> {
  try {
    const { databaseId } = notionConfig();

    const [row] = await db
      .select({
        titleKo: articles.titleKo,
        summaryKo: articles.summaryKo,
        originalTitle: articles.originalTitle,
        url: articles.url,
        publishedAt: articles.publishedAt,
        status: articles.status,
        categoryName: categories.name,
        notionPageUrl: userArticles.notionPageUrl,
      })
      .from(userArticles)
      .innerJoin(articles, eq(articles.id, userArticles.articleId))
      .leftJoin(
        categories,
        and(
          eq(categories.userId, userArticles.userId),
          eq(categories.id, userArticles.categoryId),
        ),
      )
      .where(and(eq(userArticles.userId, userId), eq(userArticles.articleId, articleId)));

    // 내 목록에 없는 기사는 없는 것으로 취급합니다.
    if (!row || row.status !== "done" || !row.titleKo || !row.summaryKo) {
      return { ok: false, error: "저장할 뉴스를 찾지 못했어요." };
    }
    if (row.notionPageUrl) return { ok: true, notionPageUrl: row.notionPageUrl };

    const claimed = await db
      .update(userArticles)
      .set({ notionSaveStartedAt: new Date() })
      .where(
        and(
          eq(userArticles.userId, userId),
          eq(userArticles.articleId, articleId),
          isNull(userArticles.notionPageUrl),
          or(
            isNull(userArticles.notionSaveStartedAt),
            lt(userArticles.notionSaveStartedAt, STALE_BEFORE),
          ),
        ),
      )
      .returning({ articleId: userArticles.articleId });

    if (claimed.length === 0) {
      // 다른 요청이 저장 중이거나 방금 저장을 마쳤습니다.
      const [latest] = await db
        .select({ notionPageUrl: userArticles.notionPageUrl })
        .from(userArticles)
        .where(and(eq(userArticles.userId, userId), eq(userArticles.articleId, articleId)));
      if (latest?.notionPageUrl) return { ok: true, notionPageUrl: latest.notionPageUrl };
      return { ok: false, error: "이미 저장하고 있어요. 잠시 후 다시 확인해 주세요." };
    }

    let notionPageUrl: string;
    try {
      notionPageUrl = await createNotionPage(
        buildPageBody(databaseId, {
          titleKo: row.titleKo,
          summaryKo: row.summaryKo,
          originalTitle: row.originalTitle,
          url: row.url,
          publishedAt: row.publishedAt,
          categoryName: row.categoryName,
        }),
      );
    } catch (error) {
      // 실패하면 선점을 풀어 바로 다시 시도할 수 있게 합니다.
      await db
        .update(userArticles)
        .set({ notionSaveStartedAt: null })
        .where(
          and(
            eq(userArticles.userId, userId),
            eq(userArticles.articleId, articleId),
            isNull(userArticles.notionPageUrl),
          ),
        );
      throw error;
    }

    await db
      .update(userArticles)
      .set({ notionPageUrl })
      .where(and(eq(userArticles.userId, userId), eq(userArticles.articleId, articleId)));

    return { ok: true, notionPageUrl };
  } catch (error) {
    if (error instanceof SaveError) return { ok: false, error: error.message };
    console.error("노션 저장 실패", error);
    return { ok: false, error: "노션에 저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
}
