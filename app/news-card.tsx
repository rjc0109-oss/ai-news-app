import type { NewsItem } from "@/lib/news";

const SOURCE_LABEL: Record<NewsItem["source"], string> = {
  techcrunch: "TechCrunch",
  theverge: "The Verge",
};

const dateFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "long",
  day: "numeric",
});

function CategoryChip({ item }: { item: NewsItem }) {
  if (!item.classifiedAt) {
    return (
      <span className="rounded-full border border-line px-2.5 py-0.5 text-xs text-muted">
        분류 전
      </span>
    );
  }
  if (!item.categoryName) {
    return (
      <span className="rounded-full border border-line px-2.5 py-0.5 text-xs text-muted">
        미분류
      </span>
    );
  }
  return (
    <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-primary-ink">
      {item.categoryName}
    </span>
  );
}

export function NewsCard({ item }: { item: NewsItem }) {
  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted">
        <CategoryChip item={item} />
        <span className="font-medium text-foreground/80">
          {SOURCE_LABEL[item.source]}
        </span>
        <span aria-hidden>·</span>
        <time dateTime={item.publishedAt.toISOString()}>
          {dateFormat.format(item.publishedAt)}
        </time>
      </div>

      <div className="flex flex-col gap-1">
        <h2 className="text-lg leading-snug font-bold sm:text-xl">
          {item.titleKo}
        </h2>
        <p className="text-sm text-muted">{item.originalTitle}</p>
      </div>

      <p className="leading-7 text-foreground/90">{item.summaryKo}</p>

      {item.contentSource === "rss" && (
        <p className="text-xs text-muted">
          원문 본문을 가져오지 못해 RSS 내용만으로 요약했어요.
        </p>
      )}

      <div className="mt-1 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded text-sm font-semibold text-primary hover:text-primary-strong hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          원문 보기 ↗
        </a>

        {item.notionPageUrl ? (
          <a
            href={item.notionPageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary-soft px-4 text-sm font-semibold text-primary-ink hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            ✓ 저장됨 · 노션에서 보기
          </a>
        ) : (
          // 노션 저장 기능은 7단계에서 연결합니다.
          <button
            type="button"
            disabled
            title="노션 저장은 아직 준비 중입니다"
            className="h-9 rounded-full bg-primary px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            notion 저장
          </button>
        )}
      </div>
    </article>
  );
}
