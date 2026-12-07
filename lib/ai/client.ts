import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";

/** 모델은 CLAUDE_MODEL로 바꿀 수 있습니다. */
const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";

let client: Anthropic | undefined;

/**
 * 구조화 출력으로 Claude를 한 번 호출합니다.
 * - 도구는 주지 않습니다. 기사 본문은 신뢰할 수 없는 데이터이므로 user 메시지에만 담습니다.
 * - 요청이 거절되면 서버가 대체 모델로 다시 시도합니다(fallbacks: "default").
 * - 거절, 응답 잘림, 결과 해석 실패는 예외로 던집니다. 호출하는 쪽이 실패로 기록합니다.
 * - 이 모델은 생각이 항상 켜져 있어 max_tokens에 생각 분량도 들어가므로 넉넉히 잡아야 합니다.
 */
export async function askStructured<T extends z.ZodType>(params: {
  system: string;
  user: string;
  schema: T;
  maxTokens: number;
}): Promise<z.infer<T>> {
  client ??= new Anthropic({ timeout: 120_000 });

  const response = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: params.maxTokens,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: zodOutputFormat(params.schema) },
    system: params.system,
    messages: [{ role: "user", content: params.user }],
  });

  if (response.stop_reason === "refusal") {
    throw new Error("Claude가 요청을 거절했어요.");
  }
  if (response.stop_reason === "max_tokens") {
    throw new Error("Claude의 응답이 중간에 잘렸어요.");
  }
  if (response.parsed_output == null) {
    throw new Error("Claude의 응답을 해석하지 못했어요.");
  }
  return response.parsed_output;
}
