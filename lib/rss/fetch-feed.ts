import "server-only";

import { isAllowedUrl } from "./feeds";

const TIMEOUT_MS = 10_000;
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 3;

/** 사이트 운영자가 식별할 수 있도록 앱 이름을 그대로 밝힙니다. 브라우저인 척하지 않습니다. */
const USER_AGENT = "ai-news-collector/0.1 (RSS reader)";

const FEED_ACCEPT =
  "application/rss+xml, application/atom+xml, application/xml, text/xml";

/**
 * 피드 XML을 문자열로 가져옵니다.
 * HTTPS와 허용 도메인만 받고, 리다이렉트는 한 단계씩 따라가며 매번 주소를 검사합니다.
 * 시간(10초)과 크기(2MB)를 제한합니다. 접근이 막히면(403 등) 우회하지 않고 실패로 처리합니다.
 */
export function fetchFeedXml(feedUrl: string): Promise<string> {
  return fetchLimitedText(feedUrl, { accept: FEED_ACCEPT, maxBytes: MAX_BYTES });
}

/**
 * 허용 도메인의 HTTPS 주소에서 텍스트를 가져옵니다(피드와 기사 본문 공통).
 * 리다이렉트 후 주소도 매번 검사하고, 시간(10초)과 크기(maxBytes)를 제한합니다.
 */
export async function fetchLimitedText(
  url: string,
  options: { accept: string; maxBytes: number },
): Promise<string> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let current = url;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isAllowedUrl(current)) {
      throw new Error("허용되지 않은 주소예요.");
    }

    const response = await fetch(current, {
      redirect: "manual",
      cache: "no-store",
      signal,
      headers: {
        "User-Agent": USER_AGENT,
        Accept: options.accept,
      },
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error("리다이렉트 주소가 없어요.");
      current = new URL(location, current).toString();
      continue;
    }

    if (!response.ok) {
      throw new Error(`응답 코드 ${response.status}`);
    }

    return readLimited(response, options.maxBytes);
  }

  throw new Error("리다이렉트가 너무 많아요.");
}

async function readLimited(response: Response, maxBytes: number): Promise<string> {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new Error("응답이 너무 커요.");
  }
  if (!response.body) throw new Error("응답 본문이 없어요.");

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error("응답이 너무 커요.");
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8").decode(bytes);
}
