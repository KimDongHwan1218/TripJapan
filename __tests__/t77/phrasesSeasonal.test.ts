// 77차 — 자주 쓰는 문장(constants/phrases)·이맘때 도시(domain/seasonalCities) 데이터 무결성
import { PHRASES, PHRASE_GROUPS } from "@/constants/phrases";
import { seasonalCities } from "@/domain/seasonalCities";
import { CITY_META } from "@/constants/cities";

const KANA = /[\u3040-\u30ff]/;

describe("PHRASES", () => {
  it("상황 칩은 식당·교통·쇼핑·숙소·급할 때 순서", () => {
    expect(PHRASE_GROUPS).toEqual(["식당", "교통", "쇼핑", "숙소", "급할 때"]);
  });

  it("칩 목록과 PHRASES 키가 같은 집합", () => {
    expect(Object.keys(PHRASES).sort()).toEqual([...PHRASE_GROUPS].sort());
  });

  it("상황마다 문장이 4개 이상", () => {
    for (const g of PHRASE_GROUPS) expect(PHRASES[g].length).toBeGreaterThanOrEqual(4);
  });

  it("한국어 문장엔 일본어(가나)가 없고, 일본어 문장엔 한글이 없음", () => {
    for (const g of PHRASE_GROUPS)
      for (const p of PHRASES[g]) {
        expect(p.ko).not.toMatch(KANA);
        expect(p.ja).not.toMatch(/[\uac00-\ud7a3]/);
      }
  });

  it("일본어 문장은 가나를 포함하고 。또는 ？로 끝남", () => {
    for (const g of PHRASE_GROUPS)
      for (const p of PHRASES[g]) {
        expect(p.ja).toMatch(KANA);
        expect(p.ja).toMatch(/[。？]$/);
      }
  });

  it("한국어 문장은 . 또는 ?로 끝나고, 물음표 짝이 맞음(ko ?이면 ja ？)", () => {
    for (const g of PHRASE_GROUPS)
      for (const p of PHRASES[g]) {
        expect(p.ko).toMatch(/[.?]$/);
        expect(p.ko.endsWith("?")).toBe(p.ja.endsWith("？"));
      }
  });

  it("한국어 문장이 전체에서 겹치지 않음, 앞뒤 공백 없음", () => {
    const all = PHRASE_GROUPS.flatMap((g) => PHRASES[g]);
    expect(new Set(all.map((p) => p.ko)).size).toBe(all.length);
    for (const p of all) {
      expect(p.ko.trim()).toBe(p.ko);
      expect(p.ja.trim()).toBe(p.ja);
    }
  });
});

describe("seasonalCities 데이터", () => {
  const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

  it("1~12월 모두 4개씩, 모든 도시가 CITY_META 키", () => {
    for (const m of MONTHS) {
      const list = seasonalCities(m);
      expect(list).toHaveLength(4);
      for (const p of list) expect(CITY_META[p.city]).toBeDefined();
    }
  });

  it("문구 안에 그 도시의 한국어 이름이 들어 있음(사진 아래 한 줄)", () => {
    for (const m of MONTHS) for (const p of seasonalCities(m)) expect(p.title).toContain(CITY_META[p.city].label.ko);
  });

  it("한 달 안에서 도시가 겹치지 않음", () => {
    for (const m of MONTHS) {
      const cities = seasonalCities(m).map((p) => p.city);
      expect(new Set(cities).size).toBe(cities.length);
    }
  });

  it("12월은 1월과 같은 겨울 목록, 범위 밖(0·13·NaN)도 겨울로", () => {
    expect(seasonalCities(12)).toEqual(seasonalCities(1));
    expect(seasonalCities(0)).toEqual(seasonalCities(1));
    expect(seasonalCities(13)).toEqual(seasonalCities(1));
    expect(seasonalCities(NaN)).toEqual(seasonalCities(1));
  });

  it("두 달씩 같은 묶음(3=4, 5=6, 7=8, 9=10), 11월은 단풍만 단독", () => {
    expect(seasonalCities(3)).toBe(seasonalCities(4));
    expect(seasonalCities(5)).toBe(seasonalCities(6));
    expect(seasonalCities(7)).toBe(seasonalCities(8));
    expect(seasonalCities(9)).toBe(seasonalCities(10));
    expect(seasonalCities(11)).not.toBe(seasonalCities(10));
    expect(seasonalCities(11)).not.toBe(seasonalCities(12));
  });
});
