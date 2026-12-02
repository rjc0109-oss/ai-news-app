import "server-only";

import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories } from "@/db/schema";

export type CategoryItem = {
  id: string;
  name: string;
};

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
