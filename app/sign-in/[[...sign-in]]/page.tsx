import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";

// 평소 로그인은 '/'의 모달에서 합니다. 이 페이지는 Google 같은 외부 로그인에서
// 돌아오는 주소이자, '/sign-in'에 직접 접속했을 때의 화면입니다.
export default function SignInPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-8">
      {/* SignIn은 현재 경로를 읽으므로 Cache Components에서는 Suspense가 필요합니다. */}
      <Suspense>
        <SignIn />
      </Suspense>
    </main>
  );
}
