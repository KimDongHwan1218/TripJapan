// 띠배너 서버 항목 바꾸기(services/stripBanners) 세부 규칙 — 제목 다듬기, 주소 모양, 갈 곳 고르기(url이 tab보다 먼저),
// 광고 분류, 색 이름, 받은 것/상수 고르기, 요청 주소. 기본 경우는 stripBanners.test.ts에 있음.
// 2026-12-25 오토파일럿(tests-screens-50). 공통 목은 __tests__/jest.setup.tsx
import { fetchStripBanners, mapRemoteStripBanners, pickStripBanners } from "@/services/stripBanners";
import type { StripBannerItem } from "@/constants/stripBanners";

const one = (r: Record<string, unknown>) => mapRemoteStripBanners([r]);

describe("mapRemoteStripBanners 세부", () => {
  it("제목 앞뒤 공백은 잘라 담고, 공백만 있는 제목·문자 아닌 제목은 버림", () => {
    expect(one({ id: 1, title: "  겨울 이벤트  ", target: { tab: "홈" } })[0].title).toBe("겨울 이벤트");
    expect(one({ id: 2, title: "   ", target: { tab: "홈" } })).toEqual([]);
    expect(one({ id: 3, title: 123, target: { tab: "홈" } })).toEqual([]);
  });

  it("null·숫자 같은 항목은 건너뛰고 나머지는 살림", () => {
    const out = mapRemoteStripBanners([null, 3, "x", { id: 9, title: "살아남음", target: { tab: "홈" } }]);
    expect(out.map((i) => i.id)).toEqual(["remote-9"]);
  });

  it("갈 곳: url과 tab이 같이 있으면 url, 대문자 HTTP도 통과, 문자열·빈 tab이면 버림", () => {
    expect(one({ id: 1, title: "a", target: { url: "https://a.example", tab: "홈" } })[0].target).toEqual({ url: "https://a.example" });
    expect(one({ id: 2, title: "a", target: { url: "HTTP://A.EXAMPLE" } })[0].target).toEqual({ url: "HTTP://A.EXAMPLE" });
    expect(one({ id: 3, title: "a", target: "https://a.example" })).toEqual([]);
    expect(one({ id: 4, title: "a", target: { tab: "" } })).toEqual([]);
    expect(one({ id: 5, title: "a", target: { url: "ftp://a", tab: "검색" } })[0].target).toEqual({ tab: "검색" });
  });

  it("tab 갈 곳: 빈 screen·배열 params·null params는 빼고 담음", () => {
    expect(one({ id: 1, title: "a", target: { tab: "검색", screen: "", params: [1, 2] } })[0].target).toEqual({ tab: "검색" });
    expect(one({ id: 2, title: "a", target: { tab: "검색", screen: "Detail", params: null } })[0].target).toEqual({ tab: "검색", screen: "Detail" });
  });

  it("부제: 빈 글자·문자 아닌 값은 빼고, 사진: http(s)만(상대 경로·ftp는 뺌)", () => {
    const a = one({ id: 1, title: "a", subtitle: "", image_url: "/img/a.jpg", target: { tab: "홈" } })[0];
    expect(a.subtitle).toBeUndefined();
    expect(a.image).toBeUndefined();
    const b = one({ id: 2, title: "a", subtitle: 5, image_url: "ftp://x/a.jpg", target: { tab: "홈" } })[0];
    expect(b.subtitle).toBeUndefined();
    expect(b.image).toBeUndefined();
    expect(one({ id: 3, title: "a", image_url: "http://x/a.jpg", target: { tab: "홈" } })[0].image).toEqual({ uri: "http://x/a.jpg" });
  });

  it("종류가 없으면 content, notice는 그대로", () => {
    expect(one({ id: 1, title: "a", target: { tab: "홈" } })[0].kind).toBe("content");
    expect(one({ id: 2, kind: "notice", title: "a", target: { tab: "홈" } })[0].kind).toBe("notice");
  });

  it("광고 분류: 광고가 아니어도 알맞은 분류면 adCategory를 담고, 모르는 분류는 뺌", () => {
    expect(one({ id: 1, kind: "event", ad_category: "cafe", title: "a", target: { tab: "홈" } })[0].adCategory).toBe("cafe");
    expect(one({ id: 2, kind: "content", ad_category: "bar", title: "a", target: { tab: "홈" } })[0].adCategory).toBeUndefined();
    expect(one({ id: 3, kind: "ad", ad_category: "hotel", title: "a", target: { url: "https://h" } })[0]).toMatchObject({ kind: "ad", adCategory: "hotel" });
    expect(one({ id: 4, kind: "ad", ad_category: "bar", title: "a", target: { url: "https://h" } })).toEqual([]);
  });

  it("현재 동작 고정: 색 이름 검사가 `in`이라 객체 기본 이름(toString·constructor)도 색으로 통과", () => {
    expect(one({ id: 1, title: "a", tone: "toString", target: { tab: "홈" } })[0].tone).toBe("toString");
    expect(one({ id: 2, title: "a", tone: "constructor", target: { tab: "홈" } })[0].tone).toBe("constructor");
    expect(one({ id: 3, title: "a", tone: "green", target: { tab: "홈" } })[0].tone).toBe("green");
  });

  it("현재 동작 고정: id가 없으면 'remote-undefined', 같은 id 두 개도 그대로 둘 다(중복을 안 거름)", () => {
    const out = mapRemoteStripBanners([
      { title: "a", target: { tab: "홈" } },
      { id: 7, title: "b", target: { tab: "홈" } },
      { id: 7, title: "c", target: { tab: "홈" } },
    ]);
    expect(out.map((i) => i.id)).toEqual(["remote-undefined", "remote-7", "remote-7"]);
  });

  it("아이콘: 테스트 목처럼 glyphMap이 없으면 어떤 이름이든 담음, 문자 아닌 값은 뺌", () => {
    expect(one({ id: 1, title: "a", icon: "아무-이름", target: { tab: "홈" } })[0].icon).toBe("아무-이름");
    expect(one({ id: 2, title: "a", icon: 3, target: { tab: "홈" } })[0].icon).toBeUndefined();
  });
});

describe("pickStripBanners·fetchStripBanners 세부", () => {
  const fallback: StripBannerItem[] = [{ id: "c1", kind: "content", title: "상수", target: { tab: "홈" } }];

  it("undefined면 상수, 받은 게 있으면 같은 배열 그대로(복사 안 함)", () => {
    expect(pickStripBanners(undefined, fallback)).toBe(fallback);
    const remote: StripBannerItem[] = [{ id: "remote-1", kind: "event", title: "서버", target: { tab: "홈" } }];
    expect(pickStripBanners(remote, fallback)).toBe(remote);
  });

  it("자리 이름은 주소용으로 감싸고, 200인데 배열이 아니면 빈 목록", async () => {
    const fetchMock = jest.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ items: [] }) });
    global.fetch = fetchMock as unknown as typeof fetch;
    await expect(fetchStripBanners("a b&c" as never)).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/strip-banners?placement=a%20b%26c");
  });

  it("네트워크 자체가 실패하면 그 오류가 그대로 올라감", async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
    await expect(fetchStripBanners("talk")).rejects.toThrow("offline");
  });
});
