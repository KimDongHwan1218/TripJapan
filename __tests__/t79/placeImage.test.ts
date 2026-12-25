// 79차 — utils/placeImage: 위키미디어 공용 사진 주소에서 작가·라이선스 찾기, 장소에 출처 붙이기
import { commonsCredit, withPlaceImage } from "@/utils/placeImage";

const CREDITS = require("@/data/commonsCredits.json") as Record<string, [string, string]>;
const FP = "https://commons.wikimedia.org/wiki/Special:FilePath/";

describe("commonsCredit", () => {
  it("밑줄 파일명은 공백으로 바꿔 찾는다", () => {
    const c = commonsCredit(`${FP}Bridgestone_Museum.jpg`);
    expect(c).toEqual({
      author: CREDITS["Bridgestone Museum.jpg"][0],
      license: CREDITS["Bridgestone Museum.jpg"][1],
      pageUrl: "https://commons.wikimedia.org/wiki/File:Bridgestone_Museum.jpg",
    });
  });

  it("퍼센트 인코딩된 파일명도 풀어서 찾고, pageUrl에는 인코딩된 그대로 둔다", () => {
    const name = "Daimyōtokei Museum02.jpg";
    const enc = encodeURIComponent(name.replace(/ /g, "_"));
    const c = commonsCredit(`${FP}${enc}`);
    expect(c?.author).toBe(CREDITS[name][0]);
    expect(c?.pageUrl).toBe(`https://commons.wikimedia.org/wiki/File:${enc}`);
  });

  it("쿼리·해시는 파일명에서 뺀다", () => {
    expect(commonsCredit(`${FP}Bridgestone_Museum.jpg?width=800`)?.author).toBe(CREDITS["Bridgestone Museum.jpg"][0]);
    expect(commonsCredit(`${FP}Bridgestone_Museum.jpg#x`)).not.toBeNull();
  });

  it("표에 없는 파일은 null", () => {
    expect(commonsCredit(`${FP}No_Such_File_xyz.jpg`)).toBeNull();
  });

  it("잘못된 퍼센트 인코딩은 던지지 않고 null", () => {
    expect(commonsCredit(`${FP}%E0%A4%A.jpg`)).toBeNull();
  });

  it.each([
    ["undefined", undefined],
    ["null", null],
    ["빈 문자열", ""],
    ["upload 주소", "https://upload.wikimedia.org/wikipedia/commons/Bridgestone_Museum.jpg"],
    ["http 공용 주소", "http://commons.wikimedia.org/wiki/Special:FilePath/Bridgestone_Museum.jpg"],
    ["File: 페이지 주소", "https://commons.wikimedia.org/wiki/File:Bridgestone_Museum.jpg"],
    ["FilePath 뒤가 빈 값", FP],
  ])("공용 FilePath가 아니면 null — %s", (_l, v) => {
    expect(commonsCredit(v as string | null | undefined)).toBeNull();
  });

  it("text 필드는 넣지 않는다(핫페퍼 문구 전용)", () => {
    expect(commonsCredit(`${FP}Bridgestone_Museum.jpg`)).not.toHaveProperty("text");
  });
});

describe("commonsCredits.json 정합성", () => {
  it("모든 항목이 [작가, 라이선스] 두 칸이고 빈 칸이 없다", () => {
    const bad = Object.entries(CREDITS).filter(
      ([, v]) => !Array.isArray(v) || v.length !== 2 || !String(v[0]).trim() || !String(v[1]).trim(),
    );
    expect(bad).toEqual([]);
  });

  it("파일명에 밑줄이 없다(찾을 때 밑줄을 공백으로 바꾸므로 밑줄 키는 영영 못 찾음)", () => {
    expect(Object.keys(CREDITS).filter((k) => k.includes("_"))).toEqual([]);
  });
});

describe("withPlaceImage", () => {
  it("공용 사진이면 photo_credit을 붙이고 나머지 값은 그대로", () => {
    const p = { id: 1, name: "a", thumbnail_url: `${FP}Bridgestone_Museum.jpg` };
    const r = withPlaceImage(p);
    expect(r).toMatchObject(p);
    expect(r.photo_credit?.license).toBe(CREDITS["Bridgestone Museum.jpg"][1]);
    expect(r).not.toBe(p);
  });

  it("공용 사진이 아니면 같은 객체를 그대로 돌려준다", () => {
    const p = { id: 2, thumbnail_url: "https://a.com/x.jpg" };
    expect(withPlaceImage(p)).toBe(p);
  });

  it("thumbnail_url이 없거나 null이어도 그대로", () => {
    const p = { id: 3, thumbnail_url: null };
    expect(withPlaceImage(p)).toBe(p);
    const q: { id: number; thumbnail_url?: string } = { id: 4 };
    expect(withPlaceImage(q)).toBe(q);
  });

  it("(현재 동작) null이 들어오면 던지지 않고 null을 돌려준다", () => {
    expect(withPlaceImage(null as unknown as { thumbnail_url?: string })).toBeNull();
  });
});
