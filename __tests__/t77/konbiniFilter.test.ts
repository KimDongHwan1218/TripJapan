// 77차 — filterKonbini(편의점 탭 걸러보기) 순수 함수와 KONBINI_ITEMS 묶음 성질
import { filterKonbini, KONBINI_ITEMS, KONBINI_CHAINS, KONBINI_CATEGORIES, type KonbiniItem } from "@/constants/konbini";

const mk = (id: string, chain: KonbiniItem["chain"], category: KonbiniItem["category"], tags: KonbiniItem["tags"] = []): KonbiniItem => ({
  id,
  name: id,
  ja: id,
  chain,
  category,
  desc: "",
  tags,
});

describe("filterKonbini", () => {
  const items = [
    mk("a", "seven", "meal"),
    mk("b", "lawson", "dessert", ["popular"]),
    mk("c", "all", "life"),
    mk("d", "seven", "dessert", ["popular", "only"]),
    mk("e", "all", "meal", ["popular"]),
  ];

  it("any·any는 전부, 인기(popular) 먼저", () => {
    const r = filterKonbini(items, "any", "any");
    expect(r).toHaveLength(5);
    expect(r.slice(0, 3).every((x) => x.tags.includes("popular"))).toBe(true);
    expect(r.slice(3).every((x) => !x.tags.includes("popular"))).toBe(true);
  });

  it("인기끼리·비인기끼리는 원래 순서 유지(안정 정렬)", () => {
    expect(filterKonbini(items, "any", "any").map((x) => x.id)).toEqual(["b", "d", "e", "a", "c"]);
  });

  it("체인 seven은 seven만 — 공통(all) 상품은 섞지 않음", () => {
    expect(filterKonbini(items, "seven", "any").map((x) => x.id)).toEqual(["d", "a"]);
  });

  it("chain 'all'은 공통 상품만", () => {
    expect(filterKonbini(items, "all", "any").map((x) => x.id)).toEqual(["e", "c"]);
  });

  it("분류와 체인을 같이 걸면 둘 다 맞는 것만", () => {
    expect(filterKonbini(items, "seven", "dessert").map((x) => x.id)).toEqual(["d"]);
    expect(filterKonbini(items, "family", "any")).toEqual([]);
  });

  it("받은 배열을 바꾸지 않음", () => {
    const before = items.map((x) => x.id);
    filterKonbini(items, "any", "any");
    expect(items.map((x) => x.id)).toEqual(before);
  });
});

describe("KONBINI_ITEMS 묶음", () => {
  it("세 체인 모두 상품이 하나 이상", () => {
    for (const c of KONBINI_CHAINS) expect(filterKonbini(KONBINI_ITEMS, c.key, "any").length).toBeGreaterThan(0);
  });

  it("체인별 거른 개수의 합 + 공통 = 전체", () => {
    const sum = KONBINI_CHAINS.reduce((n, c) => n + filterKonbini(KONBINI_ITEMS, c.key, "any").length, 0);
    expect(sum + filterKonbini(KONBINI_ITEMS, "all", "any").length).toBe(KONBINI_ITEMS.length);
  });

  it("분류별 거른 개수의 합 = 전체(모든 상품이 표의 분류 하나에 속함)", () => {
    const sum = KONBINI_CATEGORIES.reduce((n, c) => n + filterKonbini(KONBINI_ITEMS, "any", c.key).length, 0);
    expect(sum).toBe(KONBINI_ITEMS.length);
  });

  it("일본어 원문 ja는 모두 빈칸 아님(검색용)", () => {
    for (const it of KONBINI_ITEMS) expect(it.ja.trim().length).toBeGreaterThan(0);
  });
});
