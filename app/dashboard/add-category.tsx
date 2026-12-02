"use client";

import { useState, useTransition } from "react";
import { CATEGORY_NAME_MAX } from "@/lib/category-name";
import { addCategory } from "./actions";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/** 카테고리 줄 끝의 '카테고리 추가' 버튼. 누르면 그 자리에서 이름 입력 칸이 열립니다. */
export function AddCategory() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function close() {
    setOpen(false);
    setName("");
    setError(null);
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    startTransition(async () => {
      const result = await addCategory(name);
      if (result.ok) {
        close();
      } else {
        setError(result.error);
      }
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-dashed border-primary/60 px-4 text-sm font-semibold text-primary transition-colors hover:bg-primary-soft ${focusRing}`}
      >
        <span aria-hidden>+</span> 카테고리 추가
      </button>
    );
  }

  return (
    <div className="flex w-full flex-col gap-1.5">
      <form
        onSubmit={submit}
        onKeyDown={(event) => {
          if (event.key === "Escape") close();
        }}
        className="flex flex-wrap items-center gap-2"
      >
        <label htmlFor="new-category-name" className="sr-only">
          새 카테고리 이름
        </label>
        <input
          id="new-category-name"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setError(null);
          }}
          maxLength={CATEGORY_NAME_MAX}
          placeholder="카테고리 이름"
          autoComplete="off"
          autoFocus
          aria-invalid={error ? true : undefined}
          aria-describedby="new-category-help"
          className={`h-9 w-48 rounded-xl border border-line bg-surface px-3 text-sm text-foreground placeholder:text-muted ${focusRing}`}
        />
        <button
          type="submit"
          disabled={pending}
          className={`h-9 cursor-pointer rounded-full bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
        >
          {pending ? "추가 중…" : "추가"}
        </button>
        <button
          type="button"
          onClick={close}
          className={`h-9 cursor-pointer rounded-full border border-line bg-surface px-4 text-sm font-semibold text-foreground/80 transition-colors hover:border-primary hover:text-primary ${focusRing}`}
        >
          취소
        </button>
      </form>
      <p
        id="new-category-help"
        role={error ? "alert" : undefined}
        className="text-xs text-muted"
      >
        {error ?? "기존 뉴스는 '다시 분류'를 눌러야 새 카테고리가 적용돼요."}
      </p>
    </div>
  );
}
