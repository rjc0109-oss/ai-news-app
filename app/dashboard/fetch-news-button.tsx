"use client";

import { useState, useTransition } from "react";
import { fetchNews, type FetchNewsResult } from "./actions";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

function describe(result: FetchNewsResult): string {
  if (!result.ok) return result.error;

  const parts: string[] = [];
  if (result.added + result.duplicates === 0) {
    parts.push("지난 24시간 동안 올라온 기사가 없어요.");
  } else {
    parts.push(
      `새 기사 ${result.added}건을 가져왔어요.` +
        (result.duplicates > 0 ? ` (이미 있는 ${result.duplicates}건은 제외)` : ""),
    );
  }
  if (result.failedFeeds.length > 0) {
    parts.push(`${result.failedFeeds.join(", ")}은(는) 가져오지 못했어요.`);
  }
  return parts.join(" ");
}

/** '뉴스 가져오기' 버튼. 누르면 지난 24시간의 RSS 기사를 저장하고 결과를 한 줄로 보여줍니다. */
export function FetchNewsButton() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<FetchNewsResult | null>(null);

  function run() {
    if (pending) return;
    setResult(null);
    startTransition(async () => {
      setResult(await fetchNews());
    });
  }

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <button
        type="button"
        onClick={run}
        disabled={pending}
        aria-busy={pending}
        className={`h-10 cursor-pointer rounded-full bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
      >
        {pending ? "가져오는 중…" : "뉴스 가져오기"}
      </button>
      <p
        role="status"
        aria-live="polite"
        className={`text-sm sm:text-right ${result && !result.ok ? "font-semibold text-foreground" : "text-muted"}`}
      >
        {pending ? "두 피드에서 지난 24시간 기사를 모으는 중이에요." : result ? describe(result) : null}
      </p>
    </div>
  );
}
