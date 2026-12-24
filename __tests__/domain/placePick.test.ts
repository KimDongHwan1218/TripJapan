// domain/placePick displayablePlaces — 홈 가볼 곳·유튜버 PICK 공통 거르기(일본어 이름 빼기 + 사진 먼저 + 앞 n개, 유튜버 빼기 선택)
import { displayablePlaces } from "@/domain/placePick";

const pl = (id: number, name: string, opts: { name_ko?: string | null; thumbnail_url?: string | null; source?: string } = {}) => ({ id, name, ...opts });
const ids = (list: { id: number }[]) => list.map((x) => x.id);

describe("displayablePlaces", () => {
  test("일본어 이름은 빼고, name_ko가 한국어면 남김", () => {
    const out = displayablePlaces([pl(1, "大阪城", { name_ko: "오사카성" }), pl(2, "なんば"), pl(3, "Dotonbori")], 10);
    expect(ids(out)).toEqual([1, 3]);
  });

  test("사진 있는 곳 먼저, 같은 그룹 안 순서는 그대로 — 더미·http 주소는 사진 없음", () => {
    const out = displayablePlaces(
      [
        pl(1, "a"),
        pl(2, "b", { thumbnail_url: "https://img.example.com/b.jpg" }),
        pl(3, "c", { thumbnail_url: "https://dummy.image/place_3.jpg" }),
        pl(4, "d", { thumbnail_url: "https://img.example.com/d.jpg" }),
        pl(5, "e", { thumbnail_url: "http://img.example.com/e.jpg" }),
      ],
      10,
    );
    expect(ids(out)).toEqual([2, 4, 1, 3, 5]);
  });

  test("앞에서 n개만, 원본 배열은 그대로", () => {
    const src = [pl(1, "a"), pl(2, "b", { thumbnail_url: "https://x.com/b.jpg" }), pl(3, "c")];
    expect(ids(displayablePlaces(src, 2))).toEqual([2, 1]);
    expect(ids(src)).toEqual([1, 2, 3]);
  });

  test("excludeYoutuber면 source=youtuber를 뺌(기본은 남김)", () => {
    const src = [pl(1, "a"), pl(2, "유튜버 라멘", { source: "youtuber" })];
    expect(ids(displayablePlaces(src, 10, { excludeYoutuber: true }))).toEqual([1]);
    expect(ids(displayablePlaces(src, 10))).toEqual([1, 2]);
  });
});
