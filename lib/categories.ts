import "server-only";

import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, userSettings } from "@/db/schema";

export type CategoryItem = {
  id: string;
  name: string;
};

/** 분류 요청에 쓰는 카테고리(설명 포함). */
export type CategoryForClassify = CategoryItem & {
  description: string | null;
};

// CAT-9: 처음 로그인하면 만드는 기본 카테고리
const DEFAULT_CATEGORIES = [
  "모델·연구",
  "제품·서비스",
  "기업·투자",
  "정책·규제",
  "인프라·반도체",
] as const;

/**
 * 기본 카테고리를 한 번만 만듭니다(CAT-9).
 * user_settings.categories_seeded_at이 있으면 아무것도 하지 않으므로
 * 사용자가 기본 카테고리를 지워도 다시 생기지 않습니다.
 * 카테고리 insert는 (user_id, name) 충돌을 무시하고, 두 쿼리는 한 배치로 보냅니다.
 */
export async function ensureDefaultCategories(userId: string): Promise<void> {
  const [settings] = await db
    .select({ seededAt: userSettings.categoriesSeededAt })
    .from(userSettings)
    .where(eq(userSettings.userId, userId));
  if (settings?.seededAt) return;

  await db.batch([
    db
      .insert(categories)
      .values(DEFAULT_CATEGORIES.map((name) => ({ userId, name })))
      .onConflictDoNothing({ target: [categories.userId, categories.name] }),
    db
      .insert(userSettings)
      .values({ userId, categoriesSeededAt: sql`now()` })
      .onConflictDoUpdate({
        target: userSettings.userId,
        set: { categoriesSeededAt: sql`now()` },
        setWhere: sql`${userSettings.categoriesSeededAt} is null`,
      }),
  ]);
}

/**
 * 분류 요청용 카테고리 목록(설명 포함, 만든 순).
 * 호출하는 쪽이 auth()로 확인한 userId를 넘겨야 합니다.
 */
export async function listCategoriesForClassify(
  userId: string,
): Promise<CategoryForClassify[]> {
  return db
    .select({
      id: categories.id,
      name: categories.name,
      description: categories.description,
    })
    .from(categories)
    .where(eq(categories.userId, userId))
    .orderBy(asc(categories.createdAt), asc(categories.name));
}

/**
 * 사용자의 카테고리 목록(만든 순).
 * 호출하는 쪽이 auth()로 확인한 userId를 넘겨야 합니다.
 */
export async function listCategories(userId: string): Promise<CategoryItem[]> {
  return db
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .where(eq(categories.userId, userId))
    .orderBy(asc(categories.createdAt), asc(categories.name));
}
