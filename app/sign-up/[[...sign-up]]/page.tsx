import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";

// 평소 가입은 '/'의 모달에서 합니다. 이 페이지는 Google 같은 외부 로그인에서
// 돌아오는 주소이자, '/sign-up'에 직접 접속했을 때의 화면입니다.
export default function SignUpPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-8">
      {/* SignUp은 현재 경로를 읽으므로 Cache Components에서는 Suspense가 필요합니다. */}
      <Suspense>
        <SignUp />
      </Suspense>
    </main>
  );
}
