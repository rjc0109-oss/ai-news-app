import type { Classification } from "./schemas";

export type ClassifyDecision = {
  /** 요청에 담은 기사 목록의 0부터 시작하는 위치 */
  articleIndex: number;
  /** 카테고리 목록의 0부터 시작하는 위치. null이면 '미분류' */
  categoryIndex: number | null;
};

/**
 * Claude가 돌려준 번호(1부터)를 검증해 위치(0부터)로 바꿉니다(CAT-5).
 * 믿을 수 없는 항목은 추측하지 않고 버립니다. 버려진 기사는 분류되지 않은 채 남아 다음에 다시 처리됩니다.
 * - 기사 번호가 범위 밖이거나 같은 기사가 두 번 나오면 그 기사는 버립니다.
 * - 카테고리 번호가 범위 밖이면 그 기사는 버립니다(새 카테고리를 만들 수 없으므로 '미분류'로도 바꾸지 않습니다).
 * - 카테고리가 null이면 '미분류'로 받아들입니다.
 */
export function resolveClassification(
  results: Classification["results"],
  articleCount: number,
  categoryCount: number,
): ClassifyDecision[] {
  const seen = new Set<number>();
  const duplicated = new Set<number>();
  for (const { article } of results) {
    if (seen.has(article)) duplicated.add(article);
    seen.add(article);
  }

  const decisions: ClassifyDecision[] = [];
  for (const { article, category } of results) {
    if (!Number.isInteger(article) || article < 1 || article > articleCount) continue;
    if (duplicated.has(article)) continue;
    if (category !== null) {
      if (!Number.isInteger(category) || category < 1 || category > categoryCount) {
        continue;
      }
    }
    decisions.push({
      articleIndex: article - 1,
      categoryIndex: category === null ? null : category - 1,
    });
  }
  return decisions;
}
