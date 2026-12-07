/** 노션 'AI 뉴스 북마크' 데이터베이스에 만들 페이지의 내용 */
export type NewsPageInput = {
  titleKo: string;
  summaryKo: string;
  originalTitle: string;
  url: string;
  publishedAt: Date;
  /** 분류 전이거나 '미분류'면 null */
  categoryName: string | null;
};

/** 노션 rich_text 한 덩어리의 최대 글자 수 */
const RICH_TEXT_MAX = 2000;

function clip(text: string, max = RICH_TEXT_MAX): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function richText(content: string, link?: string) {
  return [
    {
      type: "text",
      text: { content: clip(content), ...(link ? { link: { url: link } } : {}) },
    },
  ];
}

/**
 * 노션 선택(select) 옵션 이름. 쉼표를 쓸 수 없고 100자까지입니다.
 * 이름이 비면 null입니다.
 */
export function toSelectName(name: string | null): string | null {
  const cleaned = name?.replace(/,/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);
  return cleaned ? cleaned : null;
}

/**
 * `POST /v1/pages` 요청 본문을 만듭니다. 데이터베이스 속성은 제목, 요약, 출처(원문 URL),
 * 카테고리, 날짜이고, 본문에는 요약과 원문 링크를 넣습니다(NOTION-4).
 * 선택 옵션이 없으면 노션이 새로 만들어 주므로 카테고리를 미리 등록할 필요가 없습니다.
 */
export function buildPageBody(databaseId: string, input: NewsPageInput) {
  const category = toSelectName(input.categoryName);

  return {
    parent: { database_id: databaseId },
    properties: {
      제목: { title: richText(input.titleKo) },
      요약: { rich_text: richText(input.summaryKo) },
      출처: { url: input.url },
      카테고리: { select: category ? { name: category } : null },
      날짜: { date: { start: input.publishedAt.toISOString() } },
    },
    children: [
      {
        object: "block",
        type: "paragraph",
        paragraph: { rich_text: richText(input.summaryKo) },
      },
      {
        object: "block",
        type: "paragraph",
        paragraph: {
          rich_text: [
            ...richText("원문: "),
            ...richText(input.originalTitle, input.url),
          ],
        },
      },
    ],
  };
}
