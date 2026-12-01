import "server-only";

import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL이 설정되지 않았습니다. .env.local을 확인하세요.");
}

// HTTP 드라이버라 db.transaction()은 쓸 수 없습니다.
// 여러 쿼리를 한 트랜잭션으로 실행할 때는 db.batch()를 씁니다.
export const db = drizzle({ client: neon(databaseUrl) });
