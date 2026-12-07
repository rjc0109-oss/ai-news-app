import type { Metadata } from "next";
import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { ensureDefaultCategories, listCategories } from "@/lib/categories";
import {
  countNews,
  countNewsByCategory,
  listNews,
  NEWS_PAGE_SIZE,
} from "@/lib/news";
import { LoginGate } from "../login-gate";
import { NewsCard } from "../news-card";
import { CategoryBar, type CategorySelection } from "./category-bar";
import { FetchNewsButton } from "./fetch-news-button";
import { Pagination } from "./pagination";

export const metadata: Metadata = {
  title: "대시보드 · AI 뉴스 수집기",
};

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function DashboardPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <main className="flex flex-1 flex-col">
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

/** 세션과 searchParams는 요청 시점에만 읽을 수 있으므로 Suspense 안에서 읽습니다. */
async function DashboardContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { isAuthenticated, userId } = await auth();

  if (!isAuthenticated) {
    return (
      <div className="flex flex-1 items-center justify-center px-4">
        <LoginGate />
      </div>
    );
  }

  // 처음 로그인한 사용자에게 기본 카테고리를 만든 뒤(CAT-9) 목록을 읽습니다.
  await ensureDefaultCategories(userId);
  const [{ category, page: rawPage }, categories, counts] = await Promise.all([
    searchParams,
    listCategories(userId),
    countNewsByCategory(userId),
  ]);

  // URL의 값은 신뢰하지 않습니다. 사용자의 카테고리 ID와 일치할 때만 필터로 씁니다.
  let selected: CategorySelection = "all";
  if (category === "none") {
    selected = "none";
  } else if (typeof category === "string") {
    selected = categories.find((c) => c.id === category)?.id ?? "all";
  }

  const filter = {
    category:
      selected === "all" ? undefined : selected === "none" ? null : selected,
  };

  // 주소의 page는 신뢰하지 않습니다. 1 이상의 정수가 아니면 1페이지로 보고,
  // 마지막 페이지를 넘으면 마지막 페이지로 맞춥니다.
  const total = await countNews(userId, filter);
  const totalPages = Math.max(1, Math.ceil(total / NEWS_PAGE_SIZE));
  const requested =
    typeof rawPage === "string" && /^[1-9]\d{0,6}$/.test(rawPage)
      ? Number(rawPage)
      : 1;
  const page = Math.min(requested, totalPages);

  const news = await listNews(userId, {
    ...filter,
    limit: NEWS_PAGE_SIZE,
    offset: (page - 1) * NEWS_PAGE_SIZE,
  });

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold sm:text-3xl">최신 AI 뉴스</h1>
          <p className="text-sm text-muted">
            해외 AI 뉴스를 한국어로 번역·요약해 모았어요.
          </p>
        </div>
        <FetchNewsButton />
      </div>

      <CategoryBar categories={categories} selected={selected} counts={counts} />

      {news.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-surface px-6 py-14 text-center text-muted">
          {selected === "all"
            ? "아직 가져온 뉴스가 없어요."
            : "이 카테고리에는 뉴스가 없어요."}
        </div>
      ) : (
        <ul className="flex flex-col gap-4">
          {news.map((item) => (
            <li key={item.id}>
              <NewsCard item={item} />
            </li>
          ))}
        </ul>
      )}

      <Pagination page={page} totalPages={totalPages} selected={selected} />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div
      className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-10"
      aria-busy="true"
      aria-label="불러오는 중"
    >
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="h-44 animate-pulse rounded-2xl border border-line bg-surface"
        />
      ))}
    </div>
  );
}
