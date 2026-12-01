import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { LoginGate } from "./login-gate";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4">
      <Suspense fallback={<p className="text-foreground/70">불러오는 중…</p>}>
        <HomeContent />
      </Suspense>
    </main>
  );
}

/** 세션은 요청 시점에만 읽을 수 있으므로 Suspense 안에서 확인합니다. */
async function HomeContent() {
  const { isAuthenticated } = await auth();

  if (!isAuthenticated) {
    return <LoginGate />;
  }

  return (
    <p className="text-foreground/70">
      로그인했습니다. 뉴스 기능은 다음 단계에서 추가합니다.
    </p>
  );
}
