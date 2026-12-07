import Link from "next/link";
import type { CategoryItem } from "@/lib/categories";
import type { NewsCounts } from "@/lib/news";
import { AddCategory } from "./add-category";

/** 선택 상태: 전체, 미분류, 또는 카테고리 ID */
export type CategorySelection = "all" | "none" | (string & {});

const chipBase =
  "inline-flex h-9 items-center rounded-full border px-4 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const chipIdle =
  "border-line bg-surface font-medium text-foreground/80 hover:border-primary hover:text-primary";
const chipActive =
  "border-primary bg-primary-soft font-semibold text-primary-ink";

function Chip({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`${chipBase} ${active ? chipActive : chipIdle}`}
    >
      {children}
    </Link>
  );
}

/** 칩 이름 뒤에 붙는 기사 수(ui.md: text-muted의 작은 숫자) */
function Count({ value }: { value: number }) {
  return (
    <span className="ml-1.5 text-xs font-normal tabular-nums text-muted">
      <span className="sr-only">, </span>
      {value}
      <span className="sr-only">건</span>
    </span>
  );
}

/** 뉴스 카드 목록 위의 카테고리 줄: 전체 → 카테고리들 → 미분류 → 카테고리 추가 */
export function CategoryBar({
  categories,
  selected,
  counts,
}: {
  categories: CategoryItem[];
  selected: CategorySelection;
  counts: NewsCounts;
}) {
  return (
    <nav aria-label="카테고리" className="flex flex-wrap items-center gap-2">
      <Chip href="/dashboard" active={selected === "all"}>
        전체
        <Count value={counts.all} />
      </Chip>
      {categories.map((category) => (
        <Chip
          key={category.id}
          href={`/dashboard?category=${category.id}`}
          active={selected === category.id}
        >
          {category.name}
          <Count value={counts.byCategory[category.id] ?? 0} />
        </Chip>
      ))}
      <Chip href="/dashboard?category=none" active={selected === "none"}>
        미분류
        <Count value={counts.none} />
      </Chip>
      <AddCategory />
    </nav>
  );
}
