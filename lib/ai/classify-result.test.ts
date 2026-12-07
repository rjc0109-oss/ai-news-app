import { describe, expect, it } from "vitest";
import { resolveClassification } from "./classify-result";

describe("resolveClassification", () => {
  it("번호(1부터)를 위치(0부터)로 바꾼다", () => {
    const result = resolveClassification(
      [
        { article: 1, category: 2 },
        { article: 2, category: 1 },
      ],
      2,
      3,
    );
    expect(result).toEqual([
      { articleIndex: 0, categoryIndex: 1 },
      { articleIndex: 1, categoryIndex: 0 },
    ]);
  });

  it("category가 null이면 '미분류'로 받아들인다", () => {
    expect(resolveClassification([{ article: 1, category: null }], 1, 3)).toEqual([
      { articleIndex: 0, categoryIndex: null },
    ]);
  });

  it("범위 밖 카테고리 번호는 추측하지 않고 버린다", () => {
    const result = resolveClassification(
      [
        { article: 1, category: 4 },
        { article: 2, category: 0 },
        { article: 3, category: -1 },
        { article: 4, category: 1 },
      ],
      4,
      3,
    );
    expect(result).toEqual([{ articleIndex: 3, categoryIndex: 0 }]);
  });

  it("범위 밖 기사 번호는 버린다", () => {
    const result = resolveClassification(
      [
        { article: 0, category: 1 },
        { article: 3, category: 1 },
        { article: 2, category: 1 },
      ],
      2,
      3,
    );
    expect(result).toEqual([{ articleIndex: 1, categoryIndex: 0 }]);
  });

  it("같은 기사가 두 번 나오면 둘 다 버린다", () => {
    const result = resolveClassification(
      [
        { article: 1, category: 1 },
        { article: 1, category: 2 },
        { article: 2, category: 3 },
      ],
      2,
      3,
    );
    expect(result).toEqual([{ articleIndex: 1, categoryIndex: 2 }]);
  });

  it("응답에서 빠진 기사는 결과에 없다(분류 전으로 남는다)", () => {
    expect(resolveClassification([{ article: 2, category: 1 }], 3, 3)).toEqual([
      { articleIndex: 1, categoryIndex: 0 },
    ]);
  });

  it("카테고리가 하나도 없으면 null만 받아들인다", () => {
    const result = resolveClassification(
      [
        { article: 1, category: 1 },
        { article: 2, category: null },
      ],
      2,
      0,
    );
    expect(result).toEqual([{ articleIndex: 1, categoryIndex: null }]);
  });
});
