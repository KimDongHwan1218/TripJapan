// 띠배너 서버 항목 → 앱 항목 바꾸기와 상수로 돌아가기(관리자 사이트에서 넣고 빼기, 사용자 #284 후속)
import { fetchStripBanners, mapRemoteStripBanners, pickStripBanners } from "@/services/stripBanners";
import { filterStripBanners, stripBannersFor } from "@/constants/stripBanners";

const remote = [
  { id: 1, kind: "event", title: "겨울 사진 이벤트", subtitle: "니루톡에 올려요", image_url: "https://x.jp/a.jpg", target: { tab: "타비톡" } },
  { id: 2, kind: "ad", ad_category: "restaurant", title: "라멘 쿠폰", target: { url: "https://ad.example" } },
  { id: 3, kind: "content", title: "애니 특집", icon: "film-outline", tone: "teal", target: { tab: "검색", screen: "AnimePilgrimageList", params: { a: 1 } } },
  { id: 4, kind: "ad", title: "분류 없는 광고", target: { url: "https://ad.example" } }, // 버림
  { id: 5, kind: "content", title: "", target: { tab: "홈" } }, // 제목 없음 → 버림
  { id: 6, kind: "content", title: "갈 곳 없음", target: { url: "javascript:alert(1)" } }, // 버림
  { id: 7, kind: "weird", title: "모르는 종류", tone: "neon", target: { tab: "홈" } }, // content로, 색은 버림
];

describe("mapRemoteStripBanners", () => {
  it("서버 모양을 StripBannerItem으로, 틀린 항목은 버림", () => {
    const out = mapRemoteStripBanners(remote);
    expect(out.map((i) => i.id)).toEqual(["remote-1", "remote-2", "remote-3", "remote-7"]);
    expect(out[0]).toEqual({
      id: "remote-1", kind: "event", title: "겨울 사진 이벤트", subtitle: "니루톡에 올려요",
      image: { uri: "https://x.jp/a.jpg" }, target: { tab: "타비톡" },
    });
    expect(out[1]).toMatchObject({ kind: "ad", adCategory: "restaurant", target: { url: "https://ad.example" } });
    expect(out[2]).toMatchObject({ icon: "film-outline", tone: "teal", target: { tab: "검색", screen: "AnimePilgrimageList", params: { a: 1 } } });
    expect(out[3].kind).toBe("content");
    expect(out[3].tone).toBeUndefined();
  });

  it("사진은 그려질 수 있는 https 주소만 — http·더미·빈 값은 사진 없이, 공백은 다듬고 위키미디어는 User-Agent", () => {
    const row = (id: number, image_url: unknown) => ({ id, kind: "content", title: "띠", image_url, target: { tab: "홈" } });
    const out = mapRemoteStripBanners([
      row(1, "http://x.jp/a.jpg"),
      row(2, "https://dummy.image/place_1.jpg"),
      row(3, "  "),
      row(4, " https://x.jp/b.jpg "),
      row(5, "https://upload.wikimedia.org/c.jpg"),
    ]);
    expect(out.map((i) => i.image)).toEqual([
      undefined,
      undefined,
      undefined,
      { uri: "https://x.jp/b.jpg" },
      { uri: "https://upload.wikimedia.org/c.jpg", headers: { "User-Agent": expect.stringContaining("niru") } },
    ]);
  });

  it("배열이 아니면 빈 목록", () => {
    expect(mapRemoteStripBanners(null)).toEqual([]);
    expect(mapRemoteStripBanners({ message: "x" })).toEqual([]);
  });

  it("서버 항목에도 핫페퍼 옆 음식점 광고 거르기", () => {
    const out = filterStripBanners(mapRemoteStripBanners(remote), { nearHotpepper: true });
    expect(out.find((i) => i.adCategory === "restaurant")).toBeUndefined();
    expect(out).toHaveLength(3);
  });
});

describe("pickStripBanners — 비었거나 없으면 상수", () => {
  const fallback = stripBannersFor("home", new Date("2026-12-24"));
  it("받은 게 있으면 그것", () => {
    const got = mapRemoteStripBanners(remote);
    expect(pickStripBanners(got, fallback)).toBe(got);
  });
  it("빈 배열·null이면 상수", () => {
    expect(pickStripBanners([], fallback)).toBe(fallback);
    expect(pickStripBanners(null, fallback)).toBe(fallback);
  });
});

describe("fetchStripBanners", () => {
  const orig = global.fetch;
  afterEach(() => {
    global.fetch = orig;
  });

  it("자리 이름으로 부르고 바꿔서 돌려줌", async () => {
    const f = jest.fn().mockResolvedValue({ ok: true, json: async () => remote.slice(0, 1) });
    global.fetch = f as any;
    const out = await fetchStripBanners("explore");
    expect(f.mock.calls[0][0]).toMatch(/\/strip-banners\?placement=explore$/);
    expect(out).toHaveLength(1);
  });

  it("서버 오류면 throw → 부르는 쪽이 상수로", async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 500, json: async () => ({}) }) as any;
    await expect(fetchStripBanners("home")).rejects.toThrow("500");
  });
});
