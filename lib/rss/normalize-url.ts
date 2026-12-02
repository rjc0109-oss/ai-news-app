/** 중복 판단에 쓰지 않는 추적용 쿼리 파라미터 */
const TRACKING_PARAMS = new Set([
  "fbclid",
  "gclid",
  "dclid",
  "msclkid",
  "mc_cid",
  "mc_eid",
  "igshid",
  "guccounter",
  "guce_referrer",
  "guce_referrer_sig",
  "_hsenc",
  "_hsmi",
]);

function isTrackingParam(name: string): boolean {
  const key = name.toLowerCase();
  return key.startsWith("utm_") || TRACKING_PARAMS.has(key);
}

/**
 * 기사 URL을 중복 판단용으로 정규화합니다(NEWS-3).
 * `#` 뒷부분과 추적용 파라미터를 지우고, 호스트를 소문자로 맞추며, 남은 파라미터를 정렬합니다.
 * 올바른 URL이 아니면 null을 돌려줍니다.
 */
export function normalizeUrl(value: string): string | null {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;

  url.hash = "";
  url.username = "";
  url.password = "";

  const kept = [...url.searchParams.entries()].filter(
    ([name]) => !isTrackingParam(name),
  );
  kept.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  url.search = "";
  for (const [name, val] of kept) url.searchParams.append(name, val);

  return url.toString();
}
