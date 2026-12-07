import { describe, expect, it } from "vitest";
import { buildPageBody, toSelectName } from "./page";

const input = {
  titleKo: "오픈AI, 새 모델 공개",
  summaryKo: "요약입니다.",
  originalTitle: "OpenAI unveils a new model",
  url: "https://techcrunch.com/2026/12/01/openai-new-model/",
  publishedAt: new Date("2026-12-01T03:00:00Z"),
  categoryName: "모델·연구",
};

describe("buildPageBody", () => {
  it("데이터베이스 속성에 맞춰 값을 채운다", () => {
    const body = buildPageBody("db-id", input);
    expect(body.parent).toEqual({ database_id: "db-id" });
    expect(body.properties.제목.title[0].text.content).toBe("오픈AI, 새 모델 공개");
    expect(body.properties.요약.rich_text[0].text.content).toBe("요약입니다.");
    expect(body.properties.출처).toEqual({ url: input.url });
    expect(body.properties.카테고리).toEqual({ select: { name: "모델·연구" } });
    expect(body.properties.날짜).toEqual({ date: { start: "2026-12-01T03:00:00.000Z" } });
  });

  it("본문에 요약과 원문 링크를 넣는다", () => {
    const { children } = buildPageBody("db-id", input);
    expect(children[0].paragraph.rich_text[0].text.content).toBe("요약입니다.");
    const link = children[1].paragraph.rich_text[1].text;
    expect(link.content).toBe("OpenAI unveils a new model");
    expect(link.link).toEqual({ url: input.url });
  });

  it("분류 전이거나 미분류면 카테고리를 비운다", () => {
    const body = buildPageBody("db-id", { ...input, categoryName: null });
    expect(body.properties.카테고리).toEqual({ select: null });
  });

  it("2000자를 넘는 요약은 잘라 낸다", () => {
    const body = buildPageBody("db-id", { ...input, summaryKo: "가".repeat(3000) });
    expect(body.properties.요약.rich_text[0].text.content).toHaveLength(2000);
  });
});

describe("toSelectName", () => {
  it("쉼표를 공백으로 바꾸고 다듬는다", () => {
    expect(toSelectName(" 기업,투자 ")).toBe("기업 투자");
  });

  it("비어 있으면 null이다", () => {
    expect(toSelectName(null)).toBeNull();
    expect(toSelectName(" , ")).toBeNull();
  });
});
