"use client";

import { useEffect } from "react";
import { SignInButton, SignUpButton, useAuth, useClerk } from "@clerk/nextjs";

/** 로그아웃 상태의 첫 화면. 로그인 모달을 바로 열고, 닫으면 버튼으로 다시 열 수 있습니다. */
export function LoginGate() {
  const { isLoaded, isSignedIn } = useAuth();
  const clerk = useClerk();

  useEffect(() => {
    if (!isLoaded || isSignedIn) return;

    clerk.openSignIn();
    // 다른 화면으로 이동하면 모달을 닫습니다.
    return () => clerk.closeSignIn();
  }, [isLoaded, isSignedIn, clerk]);

  return (
    <section className="flex flex-col items-center gap-6 text-center">
      <h1 className="text-2xl font-semibold">로그인이 필요합니다</h1>
      <p className="text-foreground/70">
        AI 뉴스를 보려면 먼저 로그인해 주세요.
      </p>
      <div className="flex gap-3">
        <SignInButton mode="modal">
          <button
            type="button"
            className="h-11 cursor-pointer rounded-full bg-primary px-6 font-medium text-white hover:bg-primary-strong"
          >
            로그인
          </button>
        </SignInButton>
        <SignUpButton mode="modal">
          <button
            type="button"
            className="h-11 cursor-pointer rounded-full border border-line bg-surface px-6 font-medium text-primary hover:bg-primary-soft"
          >
            회원가입
          </button>
        </SignUpButton>
      </div>
    </section>
  );
}
