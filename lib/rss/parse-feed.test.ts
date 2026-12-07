import { describe, expect, it } from "vitest";
import { parseFeed } from "./parse-feed";

const rss = `<?xml version="1.0"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>Feed</title>
    <item>
      <title>Acme &amp; friends</title>
      <link>https://techcrunch.com/2026/12/01/a/?utm_source=rss#comments</link>
      <dc:creator>Jane Doe</dc:creator>
      <pubDate>Mon, 01 Dec 2026 10:00:00 GMT</pubDate>
      <description>&lt;p&gt;Short excerpt.&lt;/p&gt;</description>
    </item>
    <item>
      <title>Other site</title>
      <link>https://example.com/b</link>
    </item>
    <item>
      <link>https://techcrunch.com/2026/12/01/no-title/</link>
    </item>
    <item>
      <title>Full text</title>
      <link>https://techcrunch.com/2026/12/01/c/</link>
      <content:encoded>&lt;p&gt;Full body text.&lt;/p&gt;</content:encoded>
      <description>&lt;p&gt;Excerpt.&lt;/p&gt;</description>
    </item>
  </channel>
</rss>`;

describe("parseFeed", () => {
  it("제목·URL·작성자·발행일을 읽고 URL을 정규화한다", async () => {
    const items = await parseFeed(rss, "techcrunch");
    const first = items[0];
    expect(first.title).toBe("Acme & friends");
    expect(first.url).toBe("https://techcrunch.com/2026/12/01/a/");
    expect(first.author).toBe("Jane Doe");
    expect(first.publishedAt?.toISOString()).toBe("2026-12-01T10:00:00.000Z");
    expect(first.excerpt).toBe("Short excerpt.");
  });

  it("허용 도메인이 아니거나 제목이 없는 항목은 건너뛴다", async () => {
    const items = await parseFeed(rss, "techcrunch");
    expect(items.map((item) => item.title)).toEqual(["Acme & friends", "Full text"]);
  });

  it("전문(content:encoded)이 있으면 content에 담는다", async () => {
    const items = await parseFeed(rss, "techcrunch");
    expect(items[1].content).toBe("Full body text.");
    expect(items[1].excerpt).toBe("Excerpt.");
  });
});
