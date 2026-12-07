import { describe, expect, it } from "vitest";
import { extractBodyFromHtml, MAX_BODY_CHARS, MIN_BODY_CHARS } from "./extract-html";

const URL = "https://techcrunch.com/2026/12/01/example/";

function page(body: string): string {
  return `<!doctype html><html><head><title>Example</title></head><body>
    <nav><a href="/">Home</a></nav>
    <article><h1>Acme releases a faster chip</h1>${body}</article>
    <footer>Copyright</footer></body></html>`;
}

const paragraph =
  "<p>Acme announced a new AI accelerator on Monday, saying the chip doubles inference speed at the same power draw as the previous generation, according to the company's own benchmarks.</p>";

describe("extractBodyFromHtml", () => {
  it("본문 문단을 텍스트로 뽑는다", () => {
    const text = extractBodyFromHtml(page(paragraph.repeat(6)), URL);
    expect(text).not.toBeNull();
    expect(text).toContain("Acme announced a new AI accelerator");
    expect(text!.length).toBeGreaterThanOrEqual(MIN_BODY_CHARS);
  });

  it("본문이 너무 짧으면 null이다(호출하는 쪽이 RSS 내용으로 대체)", () => {
    expect(extractBodyFromHtml(page("<p>Subscribe to read more.</p>"), URL)).toBeNull();
  });

  it("본문이 없는 페이지는 null이다", () => {
    expect(extractBodyFromHtml("<html><body></body></html>", URL)).toBeNull();
  });

  it("스크립트는 실행하지 않는다", () => {
    const html = page(
      `${paragraph.repeat(6)}<script>document.body.innerHTML = "";</script>`,
    );
    expect(extractBodyFromHtml(html, URL)).not.toBeNull();
  });

  it("아주 긴 본문은 최대 글자 수로 자른다", () => {
    const text = extractBodyFromHtml(page(paragraph.repeat(400)), URL);
    expect(text).not.toBeNull();
    expect(text!.length).toBeLessThanOrEqual(MAX_BODY_CHARS);
  });
});
