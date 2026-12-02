import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { listNews } from "@/lib/news";
import { LoginGate } from "./login-gate";
import { NewsCard } from "./news-card";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col">
      <Suspense fallback={<NewsSkeleton />}>
        <HomeContent />
      </Suspense>
    </main>
  );
}

/** 세션은 요청 시점에만 읽을 수 있으므로 Suspense 안에서 확인합니다. */
async function HomeContent() {
  const { isAuthenticated, userId } = await auth();

  if (!isAuthenticated) {
    return (
      <div className="flex flex-1 items-center justify-center px-4">
        <LoginGate />
      </div>
    );
  }

  const news = await listNews(userId);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:py-10">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold sm:text-3xl">최신 AI 뉴스</h1>
        <p className="text-sm text-muted">
          해외 AI 뉴스를 한국어로 번역·요약해 모았어요.
        </p>
      </div>

      {news.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-surface px-6 py-14 text-center text-muted">
          아직 가져온 뉴스가 없어요.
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
    </div>
  );
}

function NewsSkeleton() {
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
