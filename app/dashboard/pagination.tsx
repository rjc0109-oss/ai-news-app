import Link from "next/link";
import type { CategorySelection } from "./category-bar";

const base =
  "inline-flex h-9 min-w-9 items-center justify-center rounded-full border px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const idle =
  "border-line bg-surface font-medium text-foreground/80 hover:border-primary hover:text-primary";
const active = "border-primary bg-primary-soft font-semibold text-primary-ink";
const disabled =
  "cursor-not-allowed border-line bg-surface font-medium text-foreground/80 opacity-50";

/** 선택한 카테고리를 유지한 채 해당 페이지로 가는 주소 */
function pageHref(selected: CategorySelection, page: number): string {
  const params = new URLSearchParams();
  if (selected !== "all") params.set("category", selected);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/dashboard?${query}` : "/dashboard";
}

/**
 * 번호 표시 규칙:
 * - 첫 쪽과 마지막 쪽은 항상 보여줍니다.
 * - 현재 쪽 앞뒤로 2쪽씩 보여줍니다.
 * - 번호가 이어지지 않으면 그 자리에 '…'을 넣고, 이어지면 넣지 않습니다.
 * 예: 100쪽 중 50쪽 → 1 … 48 49 50 51 52 … 100, 100쪽 중 5쪽 → 1 … 3 4 5 6 7 … 100
 */
const SIBLINGS = 2;

function pageItems(current: number, total: number): (number | "gap")[] {
  const wanted = new Set([1, total]);
  for (let p = current - SIBLINGS; p <= current + SIBLINGS; p++) wanted.add(p);
  const pages = [...wanted]
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);

  const items: (number | "gap")[] = [];
  pages.forEach((page, index) => {
    const prev = pages[index - 1];
    if (prev !== undefined && page - prev > 1) items.push("gap");
    items.push(page);
  });
  return items;
}

/** 처음·이전·다음·끝 버튼. 갈 수 없으면(target이 null) 비활성 표시만 보여줍니다. */
function NavButton({
  href,
  label,
}: {
  href: string | null;
  label: string;
}) {
  return href ? (
    <Link href={href} className={`${base} ${idle}`}>
      {label}
    </Link>
  ) : (
    <span aria-disabled="true" className={`${base} ${disabled}`}>
      {label}
    </span>
  );
}

/** 뉴스 카드 목록 아래의 페이지 이동: 처음 · 이전 · 번호 · 다음 · 끝. 페이지가 하나뿐이면 보이지 않습니다. */
export function Pagination({
  page,
  totalPages,
  selected,
}: {
  page: number;
  totalPages: number;
  selected: CategorySelection;
}) {
  if (totalPages <= 1) return null;

  const hasPrev = page > 1;
  const hasNext = page < totalPages;

  return (
    <nav
      aria-label="페이지"
      className="flex flex-wrap items-center justify-center gap-2"
    >
      <NavButton href={hasPrev ? pageHref(selected, 1) : null} label="처음" />
      <NavButton
        href={hasPrev ? pageHref(selected, page - 1) : null}
        label="이전"
      />

      {pageItems(page, totalPages).map((item, index) =>
        item === "gap" ? (
          <span
            key={`gap-${index}`}
            aria-hidden
            className="px-1 text-sm text-muted"
          >
            …
          </span>
        ) : (
          <Link
            key={item}
            href={pageHref(selected, item)}
            aria-current={item === page ? "page" : undefined}
            aria-label={`${item}페이지`}
            className={`${base} ${item === page ? active : idle}`}
          >
            {item}
          </Link>
        ),
      )}

      <NavButton
        href={hasNext ? pageHref(selected, page + 1) : null}
        label="다음"
      />
      <NavButton
        href={hasNext ? pageHref(selected, totalPages) : null}
        label="끝"
      />
    </nav>
  );
}
