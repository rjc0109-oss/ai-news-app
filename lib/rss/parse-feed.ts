import "server-only";

import Parser from "rss-parser";
import { isAllowedUrl, type FeedSource } from "./feeds";
import { normalizeUrl } from "./normalize-url";
import { htmlToText, truncate } from "./text";

/** 피드에서 읽어 낸 기사 한 건 */
export type FeedItem = {
  /** 정규화한 URL (중복 판단 기준) */
  url: string;
  source: FeedSource;
  title: string;
  author: string | null;
  /** RSS의 전체 내용(일반 텍스트). 없으면 빈 문자열 */
  content: string;
  /** RSS의 짧은 발췌(일반 텍스트). 전문(content)이 없을 때 RSS 내용 대신 씁니다. */
  excerpt: string;
  /** 발행 시각. 피드에 날짜가 없으면 null */
  publishedAt: Date | null;
};

/** DB에 넣는 RSS 내용의 최대 글자 수 */
const CONTENT_MAX = 20_000;
/** 발췌의 최대 글자 수 */
const EXCERPT_MAX = 500;

// rss-parser의 Item 타입에 없지만 Atom 피드에서는 채워지는 필드입니다.
type CustomItem = { contentEncoded?: string; summary?: string; author?: string };

const parser = new Parser<Record<string, never>, CustomItem>({
  customFields: { item: [["content:encoded", "contentEncoded"]] },
});

/**
 * RSS 2.0과 Atom 피드를 파싱합니다. 제목이나 주소가 없는 항목,
 * 허용 도메인이 아닌 기사 주소는 건너뜁니다.
 */
export async function parseFeed(
  xml: string,
  source: FeedSource,
): Promise<FeedItem[]> {
  const feed = await parser.parseString(xml);
  const items: FeedItem[] = [];

  for (const item of feed.items) {
    const title = htmlToText(item.title);
    const url = item.link ? normalizeUrl(item.link) : null;
    if (!title || !url || !isAllowedUrl(url)) continue;

    // TechCrunch: description만 있음(짧은 발췌). The Verge: summary(발췌)와 content(전문).
    const full = item.contentEncoded ?? item.content;
    const excerptHtml = item.summary ?? item.content ?? item.contentEncoded;
    const published = item.isoDate ? new Date(item.isoDate) : null;

    items.push({
      url,
      source,
      title,
      author: htmlToText(item.creator ?? item.author) || null,
      content: truncate(htmlToText(full), CONTENT_MAX),
      excerpt: truncate(htmlToText(excerptHtml), EXCERPT_MAX),
      publishedAt: published && !Number.isNaN(published.getTime()) ? published : null,
    });
  }

  return items;
}
