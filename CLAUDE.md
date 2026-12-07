# CLAUDE.md

이 파일은 이 저장소에서 작업하는 Claude Code(claude.ai/code)를 위한 안내서입니다.

@AGENTS.md

## 프로젝트 개요

사용자가 '뉴스 가져오기' 버튼을 누르면 RSS로 해외 AI 뉴스를 수집하고, Claude가 한국어로 번역·요약·분류해 카드로 보여주는 웹 앱입니다. 원하는 뉴스는 노션에 저장합니다. 여러 사용자가 각자 로그인해 쓰며 뉴스 목록, 카테고리, 노션 연결과 저장 기록은 사용자별로 분리합니다.

기준 문서는 `PRD.md`입니다. 이 파일은 그 요약이므로 내용이 다르면 PRD를 따르고, PRD를 바꾸면 이 파일도 함께 고칩니다. PRD의 `확정`은 사용자가 요청했거나 선택한 항목이고, `기본안`은 해당 구현 단계 전까지 바꿀 수 있는 제안값입니다. 아래에서 `(기본안)`이 붙지 않은 요구사항 ID는 `확정`입니다. 비기능 요구사항(PRD 7장)에는 이 구분이 없습니다.

## 현재 상태

Clerk 로그인(1단계)을 구현했고, Neon 연결 설정과 DB 스키마(테이블 6개)를 만들어 Neon에 적용했습니다. 뉴스 카드 화면(`app/news-card.tsx`, 조회는 `lib/news.ts`)과 파란 계열 테마(`app/globals.css`의 색 토큰)를 만들었습니다. `/dashboard`(`app/dashboard/`)에는 카테고리 줄(필터, 카테고리 추가)과 카드 목록이 있습니다. 카드의 '뉴스 저장' 버튼(`app/save-news-button.tsx`)은 `.env.local`의 `NOTION_API_TOKEN`·`NOTION_DATABASE_ID`로 노션 REST API를 직접 호출해 'AI 뉴스 북마크' 데이터베이스(속성: 제목, 요약, 출처, 카테고리, 날짜)에 저장하고(`lib/notion/`, 서버 액션 `saveNews`), 저장하면 '저장됨' 버튼으로 바뀝니다. 이는 PRD의 사용자별 OAuth·MCP 방식(NOTION-2, 3)과 다른 임시 구현이라, 여러 사용자가 쓰기 전에 PRD와 맞춰야 합니다. '뉴스 가져오기'(`lib/rss/`)는 지난 24시간 RSS 기사를 `pending`으로 저장하고, 이어서 화면이 `processNext`(`app/dashboard/actions.ts`)를 남은 일이 없을 때까지 반복 호출해 번역·요약(`lib/ai/summarize.ts`, 기사 최대 3건)과 분류(`lib/ai/classify.ts`, 최대 20건)를 처리합니다. 선점·재시도는 `lib/pipeline/`에, Claude 호출 공통부는 `lib/ai/client.ts`에 있습니다. 첫 방문 때 기본 카테고리를 만듭니다(`ensureDefaultCategories`). 카드 목록은 9개씩 페이지로 나눕니다(`?page=`). 노션 연결 검증(2단계) 전에 스키마를 만들었으므로 `notion_connections`, `oauth_clients`는 검증 결과에 따라 바뀔 수 있습니다. Next.js, React, Tailwind, ESLint, Clerk(`@clerk/nextjs`, `@clerk/localizations`), Drizzle(`drizzle-orm`, `drizzle-kit`, `@neondatabase/serverless`, `@next/env`), `rss-parser`, `@anthropic-ai/sdk`, `zod`, `@mozilla/readability`, `jsdom`, `vitest` 외의 라이브러리는 설치하지 않았으므로 필요한 단계에서 추가합니다.

- DB는 `db/index.ts`의 `db`를 씁니다. 서버 전용이며 `DATABASE_URL`(직접 연결 주소)을 읽습니다. `neon-http` 드라이버라 `db.transaction()`은 쓸 수 없고 `db.batch()`만 됩니다.
- 테이블은 `db/schema.ts`에 정의합니다. Drizzle Kit 설정은 `drizzle.config.ts`이고 마이그레이션은 `drizzle/`에 생성됩니다. 스키마를 바꾸면 `db:generate`로 SQL을 만들어 검토한 뒤 `db:migrate`로 적용합니다.
- `user_articles_category_fk`는 마이그레이션 SQL을 `ON DELETE set null ("category_id")`로 직접 고쳤습니다(Drizzle이 표현하지 못함). 이 FK를 다시 생성하는 마이그레이션도 똑같이 고쳐야 합니다. 안 고치면 카테고리 삭제가 실패합니다. 같은 이유로 `drizzle-kit push`는 쓰지 않습니다.
- `user_articles`는 `classified_at`이 NULL이면 분류 전, 값이 있고 `category_id`가 NULL이면 '미분류'입니다.

- `proxy.ts`는 `clerkMiddleware()`로 세션만 연결하고 경로를 막지 않습니다(`createRouteMatcher`는 지원 중단 예정). 따라서 새 페이지, Route Handler, Server Action은 **각각** `auth()`로 로그인을 확인해야 합니다. API는 로그아웃 상태면 401로 응답합니다(`auth.protect()`는 세션 요청에 404를 반환합니다).
- `/`는 로그아웃 상태면 `app/login-gate.tsx`가 로그인 모달을 엽니다.
- `/sign-in`, `/sign-up` 페이지를 지우면 안 됩니다. 모달에서 시작한 Google 로그인도 이 경로의 `#/sso-callback`으로 돌아옵니다.
- 세션을 읽는 `auth()`, 서버 컴포넌트의 `<Show>`, `<SignIn>`·`<SignUp>`은 `<Suspense>` 안에 둡니다.
- `@clerk/nextjs` 7에는 `SignedIn`, `SignedOut`이 없으므로 `Show`를 씁니다.

## 명령어

```bash
npm run dev                 # 개발 서버 (http://localhost:3000)
npm run build               # 프로덕션 빌드 (타입 검사 포함)
npm run lint                # ESLint 전체 검사
npx eslint app/page.tsx     # 파일 하나만 검사
npx next typegen            # LayoutProps 같은 라우트 타입 생성
npx tsc --noEmit            # 타입 검사만 (새로 받은 상태라면 typegen 먼저 실행)
npm run db:generate         # 스키마 변경으로 마이그레이션 SQL 생성 (이름 지정: -- --name 이름)
npm run db:migrate          # .env.local의 DATABASE_URL이 가리키는 DB에 마이그레이션 적용
```

```bash
npm test                              # 단위 테스트 전체 (vitest, lib/**/*.test.ts)
npx vitest run lib/ai/classify-result.test.ts   # 테스트 파일 하나만
```

단위 테스트는 피드 파싱, 허용 도메인 검사, 본문 추출(짧거나 없으면 null), 분류 번호 검증을 다룹니다. 아직 없는 것: 본문 추출 실패 시 RSS 대체(`lib/pipeline/summarize-batch.ts`의 흐름), 토큰 암호화·복호화(노션 단계). `server-only`는 `vitest.config.mts`에서 빈 모듈로 바꿔 두었습니다.

## Next.js·Tailwind 설정

- `next.config.ts`에 `cacheComponents`와 `partialPrefetching`이 켜져 있습니다. PRD가 아니라 `create-next-app` 기본값에서 온 설정입니다. Cache Components에서는 라우트 세그먼트 설정 `dynamic`, `revalidate`, `fetchCache` 대신 `use cache`와 `cacheLife`를 씁니다. 로그인 정보나 사용자별 데이터를 읽는 모든 화면에 영향을 주므로, 작성하기 전에 내장 문서를 읽습니다.
- Next.js 16에서는 `middleware.ts`가 `proxy.ts`로 바뀌었습니다. Clerk의 `clerkMiddleware`를 연결할 때 주의합니다.
- Tailwind v4는 `next.config.ts`에 설정한 `@tailwindcss/turbopack` 로더로 동작합니다. PostCSS나 Tailwind 설정 파일은 없으며, 테마 토큰은 `app/globals.css`의 `@theme`에 둡니다.
- `src/` 디렉터리는 없고, `@/*`는 저장소 루트를 가리킵니다.

## 개발 단계

아래 순서를 따릅니다. 노션 연결은 불확실한 부분이 가장 많아 2단계에서 먼저 검증합니다. 이때 토큰을 DB에 저장해 검증하려면 Neon을 먼저 설정해야 합니다. 단계를 시작하기 전에 '확인할 항목'을 확인합니다.

| 단계 | 내용 | 확인할 항목 | 필요한 준비물 |
|---|---|---|---|
| 1 | 프로젝트 생성(완료), Clerk 로그인 | Node 26.14에서 패키지 호환 문제가 있으면 LTS 사용 | Clerk 키 2개 |
| 2 | 노션 연결 검증: OAuth 연결, 도구 입력 형식 확인, 테스트 페이지 생성 | 아래 '위험'의 노션 항목, MCP OAuth의 SDK 사용법 | 테스트용 노션 계정, 토큰 암호화 키, `APP_URL`, (DB에 저장해 검증할 경우) `DATABASE_URL` |
| 3 | DB 스키마, 카테고리 관리 | NEWS-3~5, CAT-6~9 | `DATABASE_URL` (늦어도 이때) |
| 4 | RSS 수집, 본문 추출 | 아래 '위험'의 피드 항목 | |
| 5 | Claude 요약·분류 | CAT-5, Claude 모델, 구조화 출력과 대체 모델 옵션의 동시 사용법 | `ANTHROPIC_API_KEY` |
| 6 | 뉴스 화면: 카드, 필터, 진행 상황 | 원문 링크 표시 (기본안: 카드와 노션 페이지 모두) | |
| 7 | 노션 저장 완성, '다시 분류', 오류 처리 | NOTION-3 | |
| 8 | 전체 검증 | 아래 '완료 기준' | |

### 위험과 확인할 사항

- **The Verge 피드:** 설계 조사 때 가져오지 못해 형식과 제공 내용이 미확인입니다. 앱의 파서로 확인하고, 접근이 막히면 대안을 정합니다.
- **TechCrunch 피드:** 확인 당시 20건이었고 본문 없이 짧은 발췌만 있었으며 기사별 이미지 필드가 없었습니다. 본문 추출에 실패하면 요약에 쓸 정보가 크게 줄어듭니다.
- **노션 도구 입력 형식:** 데이터베이스 생성 형식, 데이터 소스를 부모로 지정하는 방법, 상위 페이지 생략 가능 여부가 미확인입니다.
- **노션 OAuth:** `localhost` 리다이렉트 허용 여부를 확인해야 합니다. 노션 문서상 권한은 최대 180일이라 재연결이 필요합니다.
- **SDK 호출 방식:** MCP OAuth는 공식 문서로 확인합니다. 구조화 출력과 대체 모델 옵션은 `client.beta.messages.parse` + `zodOutputFormat` + `fallbacks: "default"`(beta `server-side-fallback-2026-07-01`)로 함께 쓸 수 있음을 실제 호출로 확인했습니다(`lib/ai/client.ts`). 이 모델은 생각이 항상 켜져 있어 `max_tokens`에 생각 분량이 포함됩니다. 참고 문서 링크는 PRD 12장에 있습니다.

## 기술 구성

| 영역 | 기술 |
|---|---|
| 프레임워크 | Next.js 16 (App Router, TypeScript) |
| 로그인 | Clerk |
| DB | Neon, Drizzle ORM |
| 번역·요약·분류 | Claude API (`@anthropic-ai/sdk`) |
| 노션 저장 | 호스팅 노션 MCP 서버 (`@modelcontextprotocol/client`) |
| UI (기본안) | Tailwind CSS |
| RSS 파싱 (기본안) | `rss-parser` |
| 본문 추출 (기본안) | `@mozilla/readability`, `jsdom` |

로컬에서 먼저 개발하고, Vercel에도 배포할 수 있는 구조로 만듭니다(기본안).

## 데이터 모델

| 테이블 | 범위 | 주요 컬럼 |
|---|---|---|
| `articles` | 공용: 기사와 요약 | url(고유), source, original_title, author, title_ko, summary_ko, rss_content, content_source, published_at, status, processing_started_at |
| `user_articles` | 사용자별 뉴스 목록 | user_id + article_id(고유), category_id, classified_at, classification_started_at, notion_page_url, notion_save_started_at |
| `categories` | 사용자별 | user_id, name, description |
| `user_settings` | 사용자별 | user_id, categories_seeded_at |
| `notion_connections` | 사용자별 | user_id, 암호화한 토큰, expires_at, workspace 정보, database_id, data_source_id, refresh_started_at |
| `oauth_clients` | OAuth 클라이언트 등록 정보 | issuer, redirect_uri, client_id |

같은 기사의 요약은 한 번만 만들어 모든 사용자가 공유합니다. 사용자는 자신이 가져온 기사만 볼 수 있습니다.

## 화면

UI 언어는 한국어입니다. 화면을 만들거나 고칠 때는 먼저 `ui.md`(앱 이름, 색 토큰, 대시보드 레이아웃, 카테고리 줄, 카드·버튼 스타일)를 읽고 따릅니다. 기능 요구사항이 `ui.md`와 다르면 PRD를 따르고, 스타일을 바꾸면 `ui.md`도 함께 고칩니다.

| 경로 | 주요 요소 |
|---|---|
| `/sign-in`, `/sign-up` | Clerk 화면 (평소에는 `/`의 모달 사용. 외부 로그인 복귀와 직접 접속용) |
| `/` | '뉴스 가져오기' 버튼, 진행 상황, 카테고리 필터(전체·각 카테고리·미분류), 최신순 카드(한 페이지에 9개씩), 페이지 이동 |
| `/dashboard` | `/`와 같은 뉴스 카드 목록에 카테고리 줄(필터, 카테고리 추가) 추가. `ui.md` 기준 (현재 `/`에는 카테고리 줄이 없음) |
| `/categories` | 카테고리 추가·수정·삭제, '다시 분류' |
| `/settings` | 노션 연결, 연결 상태, 연결 해제 |

뉴스 카드에는 한국어 제목, 한국어 요약, 출처, 발행일, 카테고리, 원문 링크(새 탭), 'notion 저장' 버튼을 표시합니다. 이미지는 넣지 않습니다(기본안).

## 기능 규칙

### 로그인 (AUTH)

- AUTH-1~3: Clerk로 로그인합니다. 로그인·가입 화면을 제외한 모든 화면과 API는 로그인이 필수이고, 사용자는 자기 데이터만 조회·수정할 수 있습니다.
- AUTH-4: 로그아웃 상태로 접속하면 먼저 로그인하도록 하고, 로그인은 모달 창에서 처리합니다. 모달은 자동으로 열리고, 닫으면 버튼으로 다시 열 수 있습니다.

### 뉴스 수집 (NEWS)

피드 (사이트와 주소는 확정, 앱 설정에 고정하는 것은 기본안):

- TechCrunch AI: `https://techcrunch.com/category/artificial-intelligence/feed/`
- The Verge AI: `https://www.theverge.com/rss/ai-artificial-intelligence/index.xml`

규칙:

- NEWS-1: '뉴스 가져오기' 버튼을 누르면 두 피드에서 가져옵니다.
- NEWS-2 (기본안): 자동 예약 수집은 하지 않습니다.
- NEWS-3 (기본안): 추적용 파라미터와 `#` 뒷부분을 제거한 URL로 중복을 막습니다.
- NEWS-4 (기본안): 요약한 기사는 다시 요약하지 않습니다. 두 사이트가 같은 사건을 다뤄도 서로 다른 기사입니다.
- NEWS-5, 6 (기본안): 가져온 뉴스는 즉시 DB에 저장하고 요약·분류 결과는 완료되는 대로 채웁니다. 진행 상황을 보여주고 요약이 끝난 카드부터 표시합니다.
- NEWS-7 (기본안): 한 피드가 실패해도 다른 피드는 처리합니다. 처리하지 못한 기사는 다음 수집 때 다시 처리합니다.

### 번역·요약 (SUM)

- SUM-1: Claude API로 제목을 한국어로 번역하고 내용을 한국어로 요약합니다.
- SUM-2: 원문 본문을 가져와 요약하고, 가져오지 못하면 RSS 내용을 씁니다.
- SUM-3, 4 (기본안): 요약은 3~4문장입니다. RSS 내용만으로 요약한 카드에는 그 사실을 표시합니다.

### 카테고리 (CAT)

- CAT-1~3: Claude가 자동으로 분류합니다. 사용자는 카테고리를 골라 볼 수 있고, 언제든 추가·삭제·수정할 수 있습니다.
- CAT-4: 기존 뉴스는 '다시 분류' 버튼을 눌렀을 때만 다시 분류합니다. 요약은 다시 만들지 않습니다.
- CAT-5 (기본안): Claude는 사용자의 목록에서만 고르며, 새 카테고리를 만들거나 제안하지 않습니다.
- CAT-6, 7 (기본안): 뉴스 한 건에는 카테고리 하나를 지정하고, 맞는 것이 없으면 '미분류'로 둡니다. 카테고리를 삭제하면 해당 뉴스는 삭제하지 않고 '미분류'로 바꿉니다.
- CAT-8 (기본안): 이름과 설명(선택)을 가지며, 이름은 사용자별로 중복될 수 없습니다.
- CAT-9 (기본안): 처음 로그인하면 기본 카테고리를 만듭니다: 모델·연구, 제품·서비스, 기업·투자, 정책·규제, 인프라·반도체

### 노션 저장 (NOTION)

- NOTION-1, 2: 카드의 'notion 저장' 버튼으로 저장합니다. 호스팅 노션 MCP 서버를 쓰고, 사용자마다 OAuth로 자기 노션을 연결합니다.
- NOTION-3 (기본안): 사용자마다 'AI 뉴스' 데이터베이스 하나에 저장합니다. 첫 저장 때 만들고, 삭제되었으면 다시 만듭니다.
- NOTION-4 (기본안): 속성은 제목, 원문 제목, 출처, 카테고리, URL, 발행일입니다. 본문에는 요약과 원문 링크를 넣습니다.
- NOTION-5 (기본안): 같은 뉴스는 한 번만 저장하고, 저장한 카드에는 '저장됨'과 노션 링크를 표시합니다.
- NOTION-6 (기본안): 다시 분류해도 저장한 노션 페이지는 바꾸지 않습니다.
- NOTION-7 (기본안): 연결하지 않았거나 만료되면 연결 화면으로 안내합니다. 연결은 해제할 수 있습니다.

## 구현 규칙

### 처리 안정성

- 수집, 요약, 분류를 나눠 처리해 요청 시간 제한을 피합니다. 요약은 기사 단위로 동시에 최대 3건, 분류는 한 요청에 최대 20건(기본안)입니다.
- DB에서 처리 상태를 선점해 같은 작업이 두 번 실행되지 않게 하고, 오래 멈춘 작업은 다시 처리할 수 있게 합니다. 저장 버튼을 연속으로 눌러도 노션 페이지는 하나만 생겨야 합니다.
- Claude의 거절, 응답 잘림, 결과 해석 실패는 실패로 기록합니다.

### Claude API (기본안)

- 모델은 `claude-opus-5-5`(환경변수로 변경 가능), effort는 `low`로 시작합니다.
- 구조화 출력으로 결과 형식을 고정하고, 요청 거절에 대비해 `fallbacks: "default"`를 켭니다.
- 요약과 분류는 별도 요청입니다. 요약은 사용자 간에 공유하고, 분류는 사용자의 카테고리에 따라 달라집니다.

### 보안

- 모든 API와 Server Action에서 로그인을 확인하고, 사용자 데이터는 `user_id`로 제한합니다.
- 공용 요약 요청에는 사용자 데이터를 넣지 않습니다.
- Claude가 반환한 카테고리 ID와 기사 ID는 해당 사용자의 것인지 검증합니다.
- 본문은 `techcrunch.com`, `theverge.com`의 HTTPS 주소에서만 가져옵니다. 리다이렉트 후 주소도 검사하고, 시간과 크기를 제한합니다.
- 기사 본문은 신뢰할 수 없는 데이터입니다. Claude에 도구를 주지 않고, 본문은 지시문과 분리해 전달합니다.
- 노션 토큰은 AES-256-GCM으로 암호화합니다. OAuth는 PKCE를 사용하고 `state`와 `iss`를 검증합니다.
- 노션 토큰 갱신은 한 번에 하나만 실행합니다. `invalid_grant`로 실패하면 토큰을 지우고 재연결을 안내합니다.
- 비밀 값은 `.env.local`에 두고 저장소에 올리지 않습니다.

### 콘텐츠 사용과 비용

- 기사 본문 전체는 저장하지 않고 요약에만 씁니다.
- 사이트가 접근을 차단하면 우회하지 않고 RSS 내용을 씁니다.
- 배포 전에 각 사이트의 이용 약관을 확인합니다.
- 모든 사용자의 요청에 운영자의 Claude API 키를 씁니다. 배포할 때는 Clerk의 Restricted 모드(초대한 사람만 가입)를 권장합니다.
- 비용 추정(`claude-opus-5-5` 기준 새 기사 40건에 약 $1)은 측정값이 아니므로, 구현 후 실제 사용량으로 PRD를 갱신합니다.

## 첫 버전 제외 범위 (기본안)

다음은 만들지 않습니다.

- 자동 예약 수집
- 화면에서 RSS 피드 추가·수정·삭제
- Claude의 새 카테고리 생성·제안
- 뉴스 한 건에 여러 카테고리 지정
- 두 사이트의 같은 사건 기사 묶기
- 노션의 기존 데이터베이스나 상위 페이지 선택
- 저장한 노션 페이지 자동 갱신
- 카드 이미지

## 완료 기준

- 로그아웃 상태에서 화면은 로그인으로 이동하고, API 호출은 거부됩니다.
- '뉴스 가져오기' 후 한국어 카드와 분류 결과가 표시됩니다.
- 다시 가져와도 중복 카드가 생기지 않고, 요약을 끝낸 기사에는 Claude 요약을 다시 호출하지 않습니다.
- 카테고리 필터가 동작합니다.
- 카테고리 추가·수정·삭제, '미분류' 처리, '다시 분류'가 동작합니다.
- 노션을 연결해 뉴스를 저장하면 노션에서 페이지를 확인할 수 있습니다.
- 저장 버튼을 연속으로 눌러도 페이지는 하나만 생깁니다.
- 노션 연결을 해제한 뒤 저장하려 하면 연결 안내가 표시됩니다.
- 두 계정의 뉴스 목록, 카테고리, 노션 연결이 분리됩니다.
- 한 피드나 본문 추출이 실패해도 나머지는 정상 처리됩니다.
- 린트, 빌드, 단위 테스트를 통과합니다.
