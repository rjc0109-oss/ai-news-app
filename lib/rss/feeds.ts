export type FeedSource = "techcrunch" | "theverge";

export type FeedConfig = {
  source: FeedSource;
  name: string;
  url: string;
};

/** 수집할 피드. 앱 설정에 고정합니다(화면에서 추가·수정하지 않음). */
export const FEEDS: readonly FeedConfig[] = [
  {
    source: "techcrunch",
    name: "TechCrunch AI",
    url: "https://techcrunch.com/category/artificial-intelligence/feed/",
  },
  {
    source: "theverge",
    name: "The Verge AI",
    url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml",
  },
];

/** 피드와 기사 주소로 허용하는 도메인(하위 도메인 포함). */
const ALLOWED_HOSTS = ["techcrunch.com", "theverge.com"];

/** HTTPS이고 허용 도메인(또는 그 하위 도메인)인 주소만 true입니다. */
export function isAllowedUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  const host = url.hostname.toLowerCase();
  return ALLOWED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
}
