# UI 가이드

'AI 뉴스 수집기'의 화면 구성과 스타일 규칙입니다. 새 화면이나 컴포넌트를 만들 때 이 문서를 따릅니다.

- 기준 문서는 `PRD.md`입니다. 기능 요구사항이 이 문서와 다르면 PRD를 따릅니다.
- 스타일은 Tailwind CSS v4로 작성합니다. 설정 파일은 없고, 색 토큰은 `app/globals.css`의 `:root`와 `@theme inline`에 있습니다.
- UI 언어는 한국어입니다.

## 1. 디자인 원칙

1. **깔끔하게**: 장식은 줄이고 여백과 구분선으로 영역을 나눕니다. 그림자는 약하게 씁니다.
2. **읽기 편하게**: 본문은 줄 간격을 넉넉히 두고, 한 줄이 너무 길어지지 않게 폭을 제한합니다.
3. **한 가지 강조색**: 파란색 하나만 강조에 씁니다. 카테고리마다 다른 색을 주지 않습니다.
4. **색에만 의존하지 않기**: 선택된 상태는 색과 함께 글자 굵기나 `aria-pressed`로도 구분합니다.

## 2. 앱 이름과 헤더

- 앱 이름은 **AI 뉴스 수집기**입니다.
- 헤더는 `app/layout.tsx`에 있고, 높이 `h-16`, 하단 `border-line`, 배경 `bg-surface`입니다.
- 왼쪽에 앱 이름(`text-lg font-bold text-primary`), 오른쪽에 로그인 상태일 때만 Clerk `UserButton`을 둡니다.
- 현재 코드는 헤더와 `metadata.title`이 'AI 뉴스'로 되어 있으므로, 대시보드 작업 때 'AI 뉴스 수집기'로 바꿉니다.

## 3. 색상

색은 값을 직접 쓰지 않고 토큰 이름으로 씁니다. 다크 모드 값은 `globals.css`의 `prefers-color-scheme: dark`에서 바뀌므로 컴포넌트에서 따로 처리하지 않습니다.

| 토큰 | Tailwind 클래스 | 라이트 | 용도 |
|---|---|---|---|
| `--background` | `bg-background` | `#f4f7fd` | 페이지 배경 |
| `--surface` | `bg-surface` | `#ffffff` | 카드, 헤더, 입력창 |
| `--foreground` | `text-foreground` | `#0f172a` | 본문 글자 |
| `--muted` | `text-muted` | `#5b6b86` | 보조 글자(출처, 날짜, 안내) |
| `--line` | `border-line` | `#dbe5f5` | 테두리, 구분선 |
| `--primary` | `bg-primary`, `text-primary` | `#2563eb` | 주요 버튼, 링크 |
| `--primary-strong` | `hover:bg-primary-strong` | `#1d4ed8` | 주요 요소의 hover |
| `--primary-soft` | `bg-primary-soft` | `#e8f0ff` | 선택된 카테고리, 옅은 강조 배경 |
| `--primary-ink` | `text-primary-ink` | `#1e40af` | `primary-soft` 위의 글자 |

- 본문 글자는 `text-foreground` 또는 `text-foreground/90`, 보조 글자는 `text-muted`만 씁니다.
- `bg-primary` 위의 글자는 `text-white`입니다.
- 오류나 경고용 색은 아직 없습니다. 필요해지면 토큰을 먼저 추가합니다.

## 4. 글꼴과 글자 크기

- 글꼴은 `font-sans`(Geist → Pretendard → Apple SD Gothic Neo → Noto Sans KR → Malgun Gothic)입니다. 따로 지정하지 않습니다.
- `body`에 `word-break: keep-all`이 적용되어 한국어가 단어 단위로 줄바꿈됩니다. 이 설정을 덮어쓰지 않습니다.

| 용도 | 클래스 |
|---|---|
| 페이지 제목 | `text-2xl font-bold sm:text-3xl` |
| 카드 제목 | `text-lg leading-snug font-bold sm:text-xl` |
| 본문(요약) | `leading-7 text-foreground/90` |
| 보조 정보(출처, 날짜, 원제목) | `text-sm text-muted` |
| 작은 안내 | `text-xs text-muted` |
| 버튼, 칩 | `text-sm font-semibold` (칩은 `text-xs`도 가능) |

## 5. 간격과 모양

- 간격은 Tailwind 기본 4px 단위를 씁니다. 영역 사이는 `gap-6`, 카드 사이는 `gap-4`, 카드 안쪽 요소 사이는 `gap-3`입니다.
- 카드와 빈 상태 상자는 `rounded-2xl`, 버튼과 칩은 `rounded-full`, 입력창은 `rounded-xl`입니다.
- 테두리는 `border border-line`, 그림자는 `shadow-sm`이고 hover일 때만 `shadow-md`입니다.
- 사용자의 모션 설정을 존중하기 위해 움직임은 그림자·색 전환(`transition-shadow`, `transition-colors`) 정도로 제한합니다.

## 6. 대시보드 레이아웃 (`/`)

로그인한 상태의 `/`가 메인 화면입니다. 위에서 아래로 다음 순서로 쌓습니다.

```
┌──────────────────────────────────────────────┐
│ AI 뉴스 수집기                        (프로필) │  헤더
├──────────────────────────────────────────────┤
│  최신 AI 뉴스                [뉴스 가져오기] │  제목 + 주요 동작
│  해외 AI 뉴스를 한국어로 번역·요약해 모았어요.│
│                                              │
│  (전체) 모델·연구 제품·서비스 … 미분류 (+ 카테고리 추가) │  카테고리 줄
│                                              │
│  ┌────────────────────────────────────────┐  │
│  │ 뉴스 카드                              │  │  카드 목록
│  └────────────────────────────────────────┘  │
│  ┌────────────────────────────────────────┐  │
│  │ 뉴스 카드                              │  │
│  └────────────────────────────────────────┘  │
│   처음 이전  1 … 48 49 [50] 51 52 … 100  다음 끝   │  페이지 이동
└──────────────────────────────────────────────┘
```

- 본문 영역은 `mx-auto w-full max-w-3xl px-4 py-8 sm:py-10`으로 가운데 정렬하고 폭을 768px로 제한합니다. 한 줄이 길어지지 않아 요약을 읽기 편합니다.
- 제목 줄은 `flex flex-wrap items-end justify-between gap-3`입니다. 왼쪽에 제목과 설명, 오른쪽에 '뉴스 가져오기' 버튼을 둡니다. 좁은 화면에서는 버튼이 아래로 내려갑니다.
- '뉴스 가져오기'를 누르면 버튼 아래에 진행 상황을 한 줄로 보여줍니다(`text-sm text-muted`). 요약이 끝난 카드부터 목록에 나타납니다.
- 카드는 한 페이지에 9개씩 보여주고, 목록 맨 아래에 페이지 이동(`처음`, `이전`, 페이지 번호, `다음`, `끝`)을 둡니다. 페이지가 하나뿐이면 숨깁니다. 번호는 첫 쪽과 마지막 쪽을 항상 보여주고, 현재 쪽 앞뒤로 2쪽씩 보여줍니다. 번호가 이어지지 않는 자리에만 `…`를 넣고 이어지면 넣지 않습니다(100쪽 중 50쪽이면 `1 … 48 49 50 51 52 … 100`, 4쪽이면 `1 2 3 4 5 6 … 100`). 첫 쪽에서는 `처음`·`이전`, 마지막 쪽에서는 `다음`·`끝`이 비활성입니다. 번호는 칩과 같은 모양(`h-9 min-w-9 rounded-full`)이고, 현재 쪽은 선택된 칩 스타일에 `aria-current="page"`를 붙입니다. 주소는 `?page=2`(카테고리와 함께 `?category=<ID>&page=2`)이며, 카테고리를 바꾸면 1페이지로 돌아갑니다.

## 7. 카테고리 줄

뉴스 카드 목록 **바로 위**에 놓습니다. 카테고리 칩이 먼저 나오고, **맨 끝에 '카테고리 추가' 버튼**이 옵니다.

### 구성 순서

`전체` → 사용자의 카테고리들(이름순 또는 만든 순) → `미분류` → `+ 카테고리 추가`

- `전체`는 항상 맨 앞, `미분류`는 카테고리들 뒤에 둡니다.
- '카테고리 추가' 버튼은 줄의 마지막이며, 칩과 구분되도록 점선 테두리로 만듭니다.
- 칩이 한 줄에 다 들어가지 않으면 다음 줄로 넘깁니다(`flex flex-wrap gap-2`). 가로 스크롤은 쓰지 않습니다.

### 칩 스타일

| 상태 | 클래스 |
|---|---|
| 기본 | `inline-flex h-9 items-center rounded-full border border-line bg-surface px-4 text-sm font-medium text-foreground/80 transition-colors hover:border-primary hover:text-primary` |
| 선택됨 | `border-primary bg-primary-soft font-semibold text-primary-ink` |
| 포커스 | `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary` |

- 칩은 `<Link>`이고 선택 상태는 주소의 `?category=`에 둡니다(`/dashboard?category=<ID>`, 미분류는 `?category=none`, 전체는 쿼리 없음). 선택된 칩에는 `aria-current="page"`를 붙입니다.
- 한 번에 하나만 선택됩니다. 선택하면 카드 목록이 그 카테고리의 뉴스만 보여줍니다. 주소의 값이 사용자의 카테고리 ID가 아니면 '전체'로 처리합니다.
- 칩 이름 뒤에 요약이 끝난 뉴스 개수를 `text-xs text-muted`의 작은 숫자로 붙입니다(`countNewsByCategory`). `전체`는 분류 전 기사까지 모두 센 값이고, `미분류`는 분류를 마쳤지만 맞는 카테고리가 없는 기사만 센 값이라, 카테고리 칩과 `미분류`의 합이 `전체`보다 작을 수 있습니다(분류 전 기사). 스크린 리더에는 "이름, 3건"으로 읽힙니다.

### '카테고리 추가' 버튼

```tsx
<button
  type="button"
  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-dashed border-primary/60 px-4 text-sm font-semibold text-primary transition-colors hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
>
  <span aria-hidden>+</span> 카테고리 추가
</button>
```

- 누르면 버튼 자리에서 바로 입력 칸이 열립니다(인라인 입력). 이름(필수) 입력 후 Enter 또는 '추가'로 저장하고, Esc 또는 '취소'로 닫습니다.
- 설명(선택)은 이 입력에 넣지 않고 `/categories`에서 수정합니다. 이렇게 하면 줄이 단순하게 유지됩니다.
- 이름은 사용자별로 중복될 수 없습니다(CAT-8). 중복이거나 비어 있으면 입력 칸 아래에 `text-xs` 안내를 보여줍니다.
- 저장하면 새 칩이 `미분류` 앞에 추가됩니다. 이미 가져온 뉴스는 자동으로 다시 분류하지 않습니다(CAT-4). 이 사실을 입력 칸 근처 안내에 한 줄로 적습니다. 예: "기존 뉴스는 '다시 분류'를 눌러야 새 카테고리가 적용돼요."
- 수정·삭제·다시 분류는 `/categories`에서 합니다. 대시보드의 줄에는 추가 버튼만 둡니다.

## 8. 뉴스 카드

`app/news-card.tsx`의 `NewsCard`가 기준 구현입니다.

- 컨테이너: `flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6`
- 위에서 아래로 다음 순서입니다.
  1. 메타 줄: 카테고리 칩 · 출처 · `·` · 발행일(한국 시간, `YYYY년 M월 D일`)
  2. 제목: 한국어 제목(굵게) 아래에 원제목(`text-sm text-muted`)
  3. 요약: 한국어 요약 3~4문장
  4. 안내(해당할 때만): RSS 내용만으로 요약했다는 문구(`text-xs text-muted`)
  5. 하단 줄(`border-t border-line pt-4`): 왼쪽 '원문 보기 ↗', 오른쪽 노션 저장 영역
- 카드 안의 카테고리 표시는 3가지입니다.
  - 분류 전: 테두리만 있는 회색 칩 `분류 전`
  - 미분류: 테두리만 있는 회색 칩 `미분류`
  - 분류됨: `bg-primary-soft text-primary-ink` 칩에 카테고리 이름
- 노션 저장 영역은 3가지 상태입니다.
  - 저장 전: `bg-primary` 버튼 `뉴스 저장`
  - 저장 중: 버튼을 비활성으로 하고 글자를 '저장 중…'으로 바꿉니다(연속 클릭 방지).
  - 저장됨: `bg-primary-soft` 버튼 모양 링크 `✓ 저장됨`(누르면 노션 페이지가 새 탭에서 열림)
- 원문 링크는 `target="_blank" rel="noopener noreferrer"`입니다.
- 이미지는 넣지 않습니다.

## 9. 버튼

| 종류 | 용도 | 클래스 |
|---|---|---|
| 주요 | '뉴스 가져오기', '뉴스 저장' | `h-9 rounded-full bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-50` |
| 보조 | '취소' | `h-9 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-foreground/80 transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50` |
| 점선 | '카테고리 추가' | 7장 참고 |
| 링크 | '원문 보기 ↗' | `text-sm font-semibold text-primary hover:text-primary-strong hover:underline` |

- 모든 버튼과 링크에는 `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`를 붙입니다.
- 화면에서 가장 중요한 주요 버튼은 영역마다 하나만 둡니다.

## 10. 상태 화면

| 상태 | 표현 |
|---|---|
| 불러오는 중 | 카드와 같은 크기의 `animate-pulse` 상자 3개(`h-44 rounded-2xl border border-line bg-surface`), `aria-busy="true"` |
| 뉴스 없음 | 점선 상자(`rounded-2xl border border-dashed border-line bg-surface px-6 py-14 text-center text-muted`)에 "아직 가져온 뉴스가 없어요." |
| 선택한 카테고리에 뉴스 없음 | 같은 점선 상자에 "이 카테고리에는 뉴스가 없어요." |
| 로그아웃 | `LoginGate`가 로그인 모달을 엽니다. 모달을 닫으면 다시 여는 버튼을 보여줍니다. |

- 안내 문구는 짧은 존댓말(`~해요`)로 씁니다.

## 11. 반응형과 접근성

- 모바일을 기준으로 만들고 `sm:`(640px 이상)에서 여백과 글자를 키웁니다. 대시보드는 모든 너비에서 한 열입니다.
- 터치 대상(버튼, 칩)의 높이는 36px(`h-9`) 이상으로 합니다.
- 아이콘이나 `+`, `↗` 같은 장식 문자는 `aria-hidden`을 붙이고, 뜻은 글자로 전달합니다.
- 날짜는 `<time dateTime>`을 쓰고, 목록은 `<ul>/<li>`, 카드는 `<article>`을 씁니다.
- 글자와 배경 대비는 토큰 조합(`text-primary-ink` on `bg-primary-soft`, `text-white` on `bg-primary`)만 쓰면 충족합니다. 임의의 색을 섞지 않습니다.
