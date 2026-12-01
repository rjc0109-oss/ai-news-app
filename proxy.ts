import { clerkMiddleware } from "@clerk/nextjs/server";

// 여기서는 Clerk 세션만 연결합니다.
// 로그인 확인은 데이터를 다루는 페이지, Route Handler, Server Action에서 각각 합니다.
export default clerkMiddleware();

export const config = {
  matcher: [
    // Next.js 내부 경로와 정적 파일은 제외합니다.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // API 경로는 항상 실행합니다.
    "/(api|trpc)(.*)",
    // Clerk Frontend API 경로는 항상 실행합니다.
    "/__clerk/(.*)",
  ],
};
