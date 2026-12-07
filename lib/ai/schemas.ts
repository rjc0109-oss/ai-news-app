import { z } from "zod";

/** 번역·요약 결과(공용: 사용자 데이터가 들어가지 않습니다) */
export const SummarySchema = z.object({
  title_ko: z.string(),
  summary_ko: z.string(),
});
export type Summary = z.infer<typeof SummarySchema>;

/**
 * 분류 결과. 기사와 카테고리는 요청에 담아 보낸 번호(1부터)로 가리킵니다.
 * category가 null이면 맞는 카테고리가 없다는 뜻('미분류')입니다.
 */
export const ClassificationSchema = z.object({
  results: z.array(
    z.object({
      article: z.number().int(),
      category: z.number().int().nullable(),
    }),
  ),
});
export type Classification = z.infer<typeof ClassificationSchema>;
