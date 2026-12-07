import { Readability } from "@mozilla/readability";
import { JSDOM, VirtualConsole } from "jsdom";

/** 이보다 짧으면 본문 추출에 실패한 것으로 봅니다(유료 벽, 안내 문구 등). */
export const MIN_BODY_CHARS = 400;
/** 요약에 넘기는 본문의 최대 글자 수 */
export const MAX_BODY_CHARS = 30_000;

/**
 * 기사 HTML에서 본문 텍스트를 뽑습니다. 실패하면 null입니다.
 * jsdom은 스크립트를 실행하지 않고 외부 리소스도 불러오지 않습니다(기본 설정).
 * 네트워크 요청은 하지 않으므로 호출하는 쪽에서 주소 검사와 크기 제한을 끝낸 HTML만 넘깁니다.
 */
export function extractBodyFromHtml(html: string, url: string): string | null {
  // CSS 파싱 경고 등이 서버 로그를 채우지 않도록 콘솔을 버립니다.
  const dom = new JSDOM(html, { url, virtualConsole: new VirtualConsole() });
  try {
    const parsed = new Readability(dom.window.document).parse();
    const text = (parsed?.textContent ?? "")
      .replace(/[ \t\f\v]+/g, " ")
      .replace(/\s*\n\s*/g, "\n")
      .trim();
    if (text.length < MIN_BODY_CHARS) return null;
    return text.slice(0, MAX_BODY_CHARS);
  } catch {
    return null;
  } finally {
    dom.window.close();
  }
}
