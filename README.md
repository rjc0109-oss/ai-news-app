# AI 뉴스 수집 앱

해외 AI 뉴스를 RSS로 모아 Claude가 한국어로 번역/요약/카테고리 분류하고, 카드로 보여주는 웹 앱입니다. 마음에 드는 뉴스는 버튼 한 번으로 노션 데이터베이스에 저장할 수 있습니다. 여러 사용자가 각자 로그인해 쓰며, 뉴스 목록과 카테고리, 저장 기록은 사용자별로 분리됩니다.

## 주요 기능

- **뉴스 가져오기**: 버튼을 누르면 TechCrunch AI와 The Verge AI 피드에서 지난 24시간 기사를 가져옵니다. 한 피드가 실패해도 다른 피드는 처리합니다.
- **번역·요약**: 원문 본문을 가져와 한국어 제목과 3~4문장 요약을 만듭니다. 본문을 가져오지 못하면 RSS 내용으로 요약하고 카드에 표시합니다. 같은 기사는 한 번만 요약하고 사용자끼리 공유합니다.
- **자동 분류**: Claude가 사용자의 카테고리 목록에서 하나를 골라 분류합니다. 맞는 것이 없으면 '미분류'입니다. 처음 로그인하면 기본 카테고리 5개(모델·연구, 제품·서비스, 기업·투자, 정책·규제, 인프라·반도체)를 만듭니다.
- **뉴스 카드와 필터**: 최신순 카드(한 페이지 9개), 카테고리 필터와 기사 수, 카테고리 추가를 지원합니다.
- **노션 저장**: 카드의 '뉴스 저장' 버튼을 누르면 노션 'AI 뉴스 북마크' 데이터베이스에 저장하고, 저장하면 '저장됨' 버튼으로 바뀝니다. 연속으로 눌러도 페이지는 하나만 생깁니다.
- **로그인**: Clerk로 로그인하며, 로그아웃 상태로 접속하면 로그인 모달이 열립니다.

## 기술 스택

| 영역 | 기술 |
|---|---|
| 프레임워크 | Next.js 16 (App Router), React 19, TypeScript |
| 스타일 | Tailwind CSS v4 |
| 로그인 | Clerk |
| DB | Neon (Postgres), Drizzle ORM |
| 번역·요약·분류 | Claude API (`@anthropic-ai/sdk`) |
| RSS·본문 추출 | `rss-parser`, `@mozilla/readability`, `jsdom` |
| 노션 | 노션 REST API |
| 테스트 | Vitest |

## 시작하기

### 준비물

- Node.js (LTS 권장)
- [Clerk](https://clerk.com) 애플리케이션 (API 키)
- [Neon](https://neon.com) 데이터베이스
- [Anthropic API 키](https://console.anthropic.com)
- 노션 내부 통합(integration) 토큰과, 그 통합에 공유한 데이터베이스

### 설치

```bash
npm install
```

### 환경 변수

프로젝트 루트에 `.env.local` 파일을 만들고 다음 값을 채웁니다. 이 파일은 git에 올리지 않습니다.

```bash
# Clerk
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up

# 앱 주소
APP_URL=http://localhost:3000

# Neon: 직접 연결 주소(마이그레이션과 앱이 사용)
DATABASE_URL=
DATABASE_URL_POOLED=

# Claude API
ANTHROPIC_API_KEY=
# 기본 모델(claude-opus-5-5)을 바꿀 때만 설정
# CLAUDE_MODEL=

# 노션 저장
NOTION_API_TOKEN=
NOTION_DATABASE_ID=
```

### 노션 데이터베이스 준비

노션에서 데이터베이스를 만들고 아래 속성을 갖춥니다. 데이터베이스 메뉴의 연결(Connections)에서 내부 통합을 추가해 공유해야 저장할 수 있습니다.

| 속성 이름 | 유형 |
|---|---|
| 제목 | 제목 |
| 요약 | 텍스트 |
| 출처 | URL |
| 카테고리 | 선택 |
| 날짜 | 날짜 |

### DB 마이그레이션

```bash
npm run db:migrate
```

### 개발 서버

```bash
npm run dev
```

[http://localhost:3000](http://localhost:3000)에서 로그인한 뒤 `/dashboard`에서 '뉴스 가져오기'를 누릅니다.

## 명령어

| 명령 | 설명 |
|---|---|
| `npm run dev` | 개발 서버 |
| `npm run build` | 프로덕션 빌드 (타입 검사 포함) |
| `npm run lint` | ESLint 검사 |
| `npm test` | 단위 테스트 |
| `npm run db:generate` | 스키마 변경으로 마이그레이션 SQL 생성 |
| `npm run db:migrate` | 마이그레이션 적용 |

> `db:generate`로 만든 마이그레이션에서 `user_articles_category_fk`를 다시 만들 때는 SQL을 `ON DELETE set null ("category_id")`로 직접 고쳐야 합니다. 자세한 내용은 `CLAUDE.md`를 참고하세요. 같은 이유로 `drizzle-kit push`는 쓰지 않습니다.

## 프로젝트 구조

```
app/
  page.tsx            로그인 후 뉴스 목록
  dashboard/          카테고리 줄, 뉴스 가져오기, 서버 액션
  news-card.tsx       뉴스 카드
  save-news-button.tsx  '뉴스 저장' / '저장됨' 버튼
  sign-in/, sign-up/  Clerk 화면
db/                   Drizzle 스키마와 연결
drizzle/              마이그레이션 SQL
lib/
  rss/                피드 수집, 본문 추출
  ai/                 Claude 번역·요약·분류
  pipeline/           처리 상태 선점, 재시도, 진행 상황
  notion/             노션 페이지 생성과 저장
proxy.ts              Clerk 세션 연결
```

## 현재 상태와 제한

- 노션 저장은 `.env.local`의 토큰으로 한 곳의 데이터베이스에 저장하는 임시 구현입니다. PRD가 정한 사용자별 노션 OAuth 연결(MCP)은 아직 구현하지 않았으므로, 여러 사용자가 쓰기 전에 맞춰야 합니다.
- `/categories`(카테고리 수정·삭제, '다시 분류')와 `/settings`(노션 연결) 화면은 아직 없습니다.
- 모든 사용자의 요청에 운영자의 Claude API 키를 씁니다. 배포할 때는 Clerk의 Restricted 모드(초대한 사람만 가입)를 권장합니다.
- 기사 본문 전체는 저장하지 않고 요약에만 씁니다. 배포 전에 각 사이트의 이용 약관을 확인하세요.

## 문서

- `PRD.md`: 요구사항 기준 문서
- `ui.md`: 화면 디자인 가이드(색, 레이아웃, 컴포넌트)
- `CLAUDE.md`: 개발 규칙과 현재 구현 상태
