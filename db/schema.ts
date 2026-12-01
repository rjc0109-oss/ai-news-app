import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

// user_id는 Clerk 사용자 ID입니다. 별도의 users 테이블은 두지 않습니다.

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => timestamptz("created_at").notNull().defaultNow();

export const articleStatus = pgEnum("article_status", [
  "pending",
  "processing",
  "done",
  "failed",
]);

export const contentSource = pgEnum("content_source", ["article", "rss"]);

// 기사와 요약. 모든 사용자가 공유하므로 사용자 데이터를 넣지 않습니다.
export const articles = pgTable(
  "articles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // 추적용 파라미터와 # 뒷부분을 제거한 URL
    url: text("url").notNull().unique(),
    source: text("source", { enum: ["techcrunch", "theverge"] }).notNull(),
    originalTitle: text("original_title").notNull(),
    // 원문 기사의 작성자. 피드에 없으면 NULL입니다.
    author: text("author"),
    titleKo: text("title_ko"),
    summaryKo: text("summary_ko"),
    rssContent: text("rss_content"),
    // 요약에 사용한 내용: 원문 본문 또는 RSS
    contentSource: contentSource("content_source"),
    // 최신순 정렬 기준. 피드에 날짜가 없으면 수집 시각을 넣습니다.
    publishedAt: timestamptz("published_at").notNull(),
    status: articleStatus("status").notNull().default("pending"),
    processingStartedAt: timestamptz("processing_started_at"),
    createdAt: createdAt(),
  },
  (table) => [
    check(
      "articles_done_has_summary",
      sql`${table.status} <> 'done' or (${table.titleKo} is not null and ${table.summaryKo} is not null and ${table.contentSource} is not null)`,
    ),
  ],
);

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: createdAt(),
  },
  (table) => [
    unique("categories_user_id_name_unique").on(table.userId, table.name),
    // user_articles의 복합 FK가 참조합니다.
    unique("categories_user_id_id_unique").on(table.userId, table.id),
    check("categories_name_not_blank", sql`btrim(${table.name}) <> ''`),
  ],
);

// 사용자별 뉴스 목록.
// classified_at이 NULL이면 분류 전, 값이 있고 category_id가 NULL이면 '미분류'입니다.
export const userArticles = pgTable(
  "user_articles",
  {
    userId: text("user_id").notNull(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id"),
    classifiedAt: timestamptz("classified_at"),
    classificationStartedAt: timestamptz("classification_started_at"),
    notionPageUrl: text("notion_page_url"),
    notionSaveStartedAt: timestamptz("notion_save_started_at"),
    createdAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.articleId] }),
    // (user_id, category_id)로 참조해 다른 사용자의 카테고리를 지정할 수 없게 합니다.
    //
    // 주의: 카테고리를 삭제하면 category_id만 NULL이 되어야 합니다. Drizzle은 이를
    // 표현하지 못해 마이그레이션 SQL을 `ON DELETE set null ("category_id")`로 직접
    // 고쳤습니다. 이 FK를 다시 생성하는 마이그레이션도 똑같이 고쳐야 합니다.
    foreignKey({
      name: "user_articles_category_fk",
      columns: [table.userId, table.categoryId],
      foreignColumns: [categories.userId, categories.id],
    }).onDelete("set null"),
    index("user_articles_article_id_idx").on(table.articleId),
    index("user_articles_user_id_category_id_idx").on(
      table.userId,
      table.categoryId,
    ),
  ],
);

export const userSettings = pgTable("user_settings", {
  userId: text("user_id").primaryKey(),
  categoriesSeededAt: timestamptz("categories_seeded_at"),
});

// 토큰을 지운 뒤에도 database_id를 남길 수 있도록 토큰 컬럼은 NULL을 허용합니다.
export const notionConnections = pgTable("notion_connections", {
  userId: text("user_id").primaryKey(),
  accessTokenEncrypted: text("access_token_encrypted"),
  refreshTokenEncrypted: text("refresh_token_encrypted"),
  expiresAt: timestamptz("expires_at"),
  workspaceId: text("workspace_id"),
  workspaceName: text("workspace_name"),
  databaseId: text("database_id"),
  dataSourceId: text("data_source_id"),
  refreshStartedAt: timestamptz("refresh_started_at"),
  createdAt: createdAt(),
  updatedAt: timestamptz("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const oauthClients = pgTable(
  "oauth_clients",
  {
    issuer: text("issuer").notNull(),
    redirectUri: text("redirect_uri").notNull(),
    clientId: text("client_id").notNull(),
    createdAt: createdAt(),
  },
  (table) => [primaryKey({ columns: [table.issuer, table.redirectUri] })],
);
