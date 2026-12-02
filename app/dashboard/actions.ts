"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { CATEGORY_NAME_MAX } from "@/lib/category-name";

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
