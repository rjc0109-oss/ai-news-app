"use client";

import { useState, useTransition } from "react";
import {
  fetchNews,
  processNext,
  type FetchNewsResult,
} from "./actions";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/** 요약·분류가 끝날 때까지 반복 호출하는 최대 횟수(무한 반복 방지) */
const MAX_STEPS = 200;
/** 다른 곳에서 처리 중인 기사를 기다리는 간격과 최대 횟수 */
const WAIT_MS = 2_000;
const MAX_IDLE = 30;

type Progress = {
  summaryTodo: number;
  summaryInFlight: number;
  summaryFailed: number;
  classifyTodo: number;
};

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

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isFinished(progress: Progress): boolean {
  return (
    progress.summaryTodo === 0 &&
    progress.summaryInFlight === 0 &&
    progress.classifyTodo === 0
  );
}

/** 진행 중에 보여주는 문구. 요약이 끝난 카드는 목록에 바로 나타납니다. */
function describeProgress(progress: Progress, summaryTotal: number): string {
  const left = progress.summaryTodo + progress.summaryInFlight;
  if (left > 0) {
    const done = Math.max(summaryTotal - left, 0);
    return `번역하고 요약하는 중이에요. (${done}/${summaryTotal}건)`;
  }
  if (progress.classifyTodo > 0) return "카테고리를 분류하는 중이에요.";
  return "마무리하는 중이에요.";
}

/**
 * '뉴스 가져오기' 버튼. 기사를 저장한 뒤 번역·요약·분류를 끝날 때까지 이어서 처리합니다.
 * 탭을 닫아 중간에 멈춰도 남은 기사는 다음에 가져올 때 이어서 처리됩니다.
 */
export function FetchNewsButton() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<FetchNewsResult | null>(null);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [processError, setProcessError] = useState<string | null>(null);
  const [failedCount, setFailedCount] = useState(0);

  function run() {
    if (pending) return;
    setResult(null);
    setProgressText(null);
    setProcessError(null);
    setFailedCount(0);

    startTransition(async () => {
      const fetched = await fetchNews();
      setResult(fetched);
      if (!fetched.ok) return;

      let progress: Progress = fetched.progress;
      const summaryTotal = progress.summaryTodo + progress.summaryInFlight;
      let idle = 0;

      for (let step = 0; step < MAX_STEPS && !isFinished(progress); step++) {
        setProgressText(describeProgress(progress, summaryTotal));
        const next = await processNext();
        if (!next.ok) {
          setProcessError(next.error);
          break;
        }
        progress = next.progress;

        if (next.worked) {
          idle = 0;
        } else {
          // 다른 곳에서 처리 중인 기사만 남은 경우 잠시 기다립니다.
          if (++idle >= MAX_IDLE) break;
          await sleep(WAIT_MS);
        }
      }

      setProgressText(null);
      setFailedCount(progress.summaryFailed);
    });
  }

  const notice = processError
    ? processError
    : failedCount > 0
      ? `${failedCount}건은 요약하지 못했어요. 다시 가져오면 다시 시도해요.`
      : null;

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <button
        type="button"
        onClick={run}
        disabled={pending}
        aria-busy={pending}
        className={`h-10 cursor-pointer rounded-full bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
      >
        {pending ? "처리 중…" : "뉴스 가져오기"}
      </button>
      <p
        role="status"
        aria-live="polite"
        className={`text-sm sm:text-right ${result && !result.ok ? "font-semibold text-foreground" : "text-muted"}`}
      >
        {progressText ??
          (pending && !result
            ? "두 피드에서 지난 24시간 기사를 모으는 중이에요."
            : result
              ? describe(result)
              : null)}
      </p>
      {notice ? (
        <p role="status" className="text-sm font-semibold text-foreground sm:text-right">
          {notice}
        </p>
      ) : null}
    </div>
  );
}
