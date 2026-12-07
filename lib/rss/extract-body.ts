import "server-only";

import { extractBodyFromHtml } from "./extract-html";
import { fetchLimitedText } from "./fetch-feed";

const HTML_ACCEPT = "text/html, application/xhtml+xml";
const MAX_HTML_BYTES = 3 * 1024 * 1024;

/**
 * 기사 원문을 가져와 본문 텍스트를 뽑습니다.
 * 허용 도메인의 HTTPS 주소만 받고(리다이렉트 후 주소도 검사), 시간과 크기를 제한합니다.
 * 접근이 막히거나 본문을 찾지 못하면 우회하지 않고 null을 돌려주며, 호출하는 쪽이 RSS 내용으로 대체합니다(SUM-2).
 */
export async function extractArticleBody(url: string): Promise<string | null> {
  try {
    const html = await fetchLimitedText(url, {
      accept: HTML_ACCEPT,
      maxBytes: MAX_HTML_BYTES,
    });
    return extractBodyFromHtml(html, url);
  } catch {
    return null;
  }
}
