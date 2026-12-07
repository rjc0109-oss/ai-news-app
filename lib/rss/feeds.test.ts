import { describe, expect, it } from "vitest";
import { isAllowedUrl } from "./feeds";

describe("isAllowedUrl", () => {
  it("허용 도메인의 HTTPS 주소는 통과한다", () => {
    expect(isAllowedUrl("https://techcrunch.com/2026/12/01/a/")).toBe(true);
    expect(isAllowedUrl("https://www.theverge.com/ai-artificial-intelligence/1")).toBe(true);
  });

  it("HTTP는 막는다", () => {
    expect(isAllowedUrl("http://techcrunch.com/a")).toBe(false);
  });

  it("다른 도메인은 막는다", () => {
    expect(isAllowedUrl("https://example.com/a")).toBe(false);
    expect(isAllowedUrl("https://nottechcrunch.com/a")).toBe(false);
    expect(isAllowedUrl("https://techcrunch.com.evil.example/a")).toBe(false);
  });

  it("주소가 아니거나 다른 프로토콜은 막는다", () => {
    expect(isAllowedUrl("not a url")).toBe(false);
    expect(isAllowedUrl("file:///etc/passwd")).toBe(false);
    expect(isAllowedUrl("javascript:alert(1)")).toBe(false);
  });
});
