import { sql } from "drizzle-orm";

/** 이 시각보다 오래 '처리 중'이면 멈춘 작업으로 보고 다시 처리할 수 있게 합니다. */
export const STALE_BEFORE = sql`now() - interval '10 minutes'`;

/** 이 시각보다 오래된 시도 기록은 '이번 수집 전'의 것으로 보고 새 수집 때 다시 시도합니다. */
export const RETRY_BEFORE = sql`now() - interval '1 minute'`;
