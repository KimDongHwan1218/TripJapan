// 타비톡 게시판 이름(짧은 이름 getCategoryShort·BOARDS·CATEGORY_LABELS) — 테스트 27차
import { BOARDS, CATEGORY_LABELS, getCategoryShort, getCategoryLabel, registerEventBoards } from "@/screens/community/utils/postSelectors";

describe("BOARDS·CATEGORY_LABELS", () => {
  it("게시판 여섯 개, key가 겹치지 않음", () => {
    expect(BOARDS).toHaveLength(6);
    expect(new Set(BOARDS.map((b) => b.key)).size).toBe(6);
  });
  it("BOARDS의 긴 이름은 CATEGORY_LABELS와 같음(두 표가 따로 놀지 않음)", () => {
    for (const b of BOARDS) expect(CATEGORY_LABELS[b.key]).toBe(b.label);
  });
  it("짧은 이름은 한 줄에 들어가게 두 글자", () => {
    for (const b of BOARDS) expect(b.short.length).toBe(2);
  });
});

describe("getCategoryShort", () => {
  it("일반 게시판은 짧은 이름", () => {
    expect(getCategoryShort("question")).toBe("질문");
    expect(getCategoryShort("shopping")).toBe("쇼핑");
  });
  it("null·undefined·빈 값은 빈 문자열", () => {
    expect(getCategoryShort(null)).toBe("");
    expect(getCategoryShort(undefined)).toBe("");
    expect(getCategoryShort("")).toBe("");
  });
  it("등록 안 된 이벤트 게시판은 '이벤트'", () => {
    expect(getCategoryShort("event_unknown_27")).toBe("이벤트");
  });
  it("등록된 이벤트 게시판은 그 제목", () => {
    registerEventBoards([{ key: "event_t27", title: "겨울 사진전" }]);
    expect(getCategoryShort("event_t27")).toBe("겨울 사진전");
    expect(getCategoryLabel("event_t27")).toBe("겨울 사진전");
  });
  it("모르는 key는 받은 그대로", () => {
    expect(getCategoryShort("mystery")).toBe("mystery");
  });
});
