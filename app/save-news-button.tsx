"use client";

import { useState, useTransition } from "react";
import { saveNews } from "./dashboard/actions";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/**
 * 카드의 '뉴스 저장' 버튼. 노션에 저장하면 '저장됨' 버튼으로 바뀌고,
 * 누르면 저장된 노션 페이지가 새 탭에서 열립니다.
 */
export function SaveNewsButton({
  articleId,
  notionPageUrl,
}: {
  articleId: string;
  /** 이미 저장한 뉴스의 노션 페이지 주소 */
  notionPageUrl: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const [savedUrl, setSavedUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pageUrl = savedUrl ?? notionPageUrl;

  function save() {
    if (pending) return;
    setError(null);
    startTransition(async () => {
      const result = await saveNews(articleId);
      if (result.ok) setSavedUrl(result.notionPageUrl);
      else setError(result.error);
    });
  }

  if (pageUrl) {
    return (
      <a
        href={pageUrl}
        target="_blank"
        rel="noopener noreferrer"
        title="노션에서 보기"
        className={`inline-flex h-9 items-center gap-1.5 rounded-full bg-primary-soft px-4 text-sm font-semibold text-primary-ink hover:opacity-80 ${focusRing}`}
      >
        ✓ 저장됨
      </a>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={save}
        disabled={pending}
        aria-busy={pending}
        className={`h-9 cursor-pointer rounded-full bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
      >
        {pending ? "저장 중…" : "뉴스 저장"}
      </button>
      {error ? (
        <p role="alert" className="max-w-64 text-right text-xs font-semibold text-foreground">
          {error}
        </p>
      ) : null}
    </div>
  );
}
