import "server-only";

import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { articles, userArticles } from "@/db/schema";
import { fetchFeedXml } from "./fetch-feed";
import { FEEDS } from "./feeds";
import { parseFeed, type FeedItem } from "./parse-feed";

/** 가져올 기간: 지난 24시간 */
const WINDOW_MS = 24 * 60 * 60 * 1000;

export type CollectResult = {
  /** 이번에 이 사용자의 목록에 새로 들어온 기사 수 */
  added: number;
  /** 지난 24시간 기사 중 이미 목록에 있던(URL이 같은) 기사 수 */
  duplicates: number;
  /** 가져오지 못한 피드 이름 */
  failedFeeds: string[];
};

/**
 * 두 피드에서 지난 24시간 기사를 가져와 articles에 저장하고 사용자의 목록(user_articles)에 연결합니다.
 * 모든 단계가 여러 번 실행해도 결과가 같아서(URL 기준 중복 무시) 트랜잭션 없이 안전합니다.
 * 호출하는 쪽이 auth()로 확인한 userId를 넘겨야 합니다.
 */
export async function collectNews(
  userId: string,
  now: Date = new Date(),
): Promise<CollectResult> {
  // 한 피드가 실패해도 다른 피드는 처리합니다(NEWS-7).
  const settled = await Promise.allSettled(
    FEEDS.map(async (feed) =>
      parseFeed(await fetchFeedXml(feed.url), feed.source),
    ),
  );

  const failedFeeds: string[] = [];
  const byUrl = new Map<string, FeedItem>();
  const since = now.getTime() - WINDOW_MS;

  settled.forEach((result, index) => {
    if (result.status === "rejected") {
      failedFeeds.push(FEEDS[index].name);
      return;
    }
    for (const item of result.value) {
      // 발행일이 없으면 수집 시각으로 보고 포함합니다.
      if (item.publishedAt && item.publishedAt.getTime() < since) continue;
      // 같은 URL은 한 번만 남깁니다(먼저 나온 항목 유지).
      if (!byUrl.has(item.url)) byUrl.set(item.url, item);
    }
  });

  const items = [...byUrl.values()];
  if (items.length === 0) {
    return { added: 0, duplicates: 0, failedFeeds };
  }

  // 1) 기사 저장: 이미 있는 URL은 건드리지 않습니다(NEWS-3, 4).
  //    요약 기능이 생기기 전이라 RSS의 발췌를 임시 요약으로 넣고, 바로 화면에 나오도록 done으로 둡니다.
  await db
    .insert(articles)
    .values(
      items.map((item) => ({
        url: item.url,
        source: item.source,
        originalTitle: item.title,
        author: item.author,
        titleKo: item.title,
        summaryKo: item.excerpt || item.title,
        rssContent: item.content || null,
        contentSource: "rss" as const,
        publishedAt: item.publishedAt ?? now,
        status: "done" as const,
      })),
    )
    .onConflictDoNothing({ target: articles.url });

  // 2) 새로 저장했든 이미 있었든 id가 필요하므로 URL로 다시 조회합니다.
  const rows = await db
    .select({ id: articles.id })
    .from(articles)
    .where(
      inArray(
        articles.url,
        items.map((item) => item.url),
      ),
    );

  // 3) 이 사용자의 목록에 연결합니다. 이미 연결된 기사는 무시합니다.
  const linked = await db
    .insert(userArticles)
    .values(rows.map((row) => ({ userId, articleId: row.id })))
    .onConflictDoNothing()
    .returning({ articleId: userArticles.articleId });

  return {
    added: linked.length,
    duplicates: items.length - linked.length,
    failedFeeds,
  };
}
