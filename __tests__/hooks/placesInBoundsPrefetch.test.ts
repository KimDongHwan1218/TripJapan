// 검색 지도 영역 계산(toBounds·categoryStartRegion)과 홈 미리 받기(prefetchCategoryMaps: 500은 조용히, 빈 결과는 캐시 안 함) — 테스트 27차
jest.mock("@/screens/search/hooks/usePlaces", () => ({
  fetchYoutuberPlaces: jest.fn(async () => []),
}));
import { toBounds, categoryStartRegion, prefetchCategoryMaps } from "@/screens/search/hooks/usePlacesInBounds";
import { cityRegion } from "@/constants/cities";

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  (global as any).fetch = fetchMock;
});

const ok = (body: unknown) => Promise.resolve({ ok: true, status: 200, json: async () => body });
const fail = (status: number) => Promise.resolve({ ok: false, status, json: async () => ({}) });

describe("toBounds", () => {
  it("중심 ± delta/2", () => {
    expect(toBounds({ latitude: 35, longitude: 139, latitudeDelta: 2, longitudeDelta: 4 })).toEqual({ minLat: 34, maxLat: 36, minLng: 137, maxLng: 141 });
  });
  it("delta 0이면 점 하나(min = max)", () => {
    const b = toBounds({ latitude: 1, longitude: 2, latitudeDelta: 0, longitudeDelta: 0 });
    expect(b.minLat).toBe(b.maxLat);
    expect(b.minLng).toBe(b.maxLng);
  });
});

describe("categoryStartRegion", () => {
  it("알려진 도시는 도시 영역의 0.6배", () => {
    expect(categoryStartRegion("Osaka")).toEqual(cityRegion("Osaka", 0.6));
  });
  it("null·모르는 도시는 기본 도시(도쿄)", () => {
    expect(categoryStartRegion(null)).toEqual(cityRegion("Tokyo", 0.6));
    expect(categoryStartRegion("Seoul")).toEqual(cityRegion("Tokyo", 0.6));
  });
});

describe("prefetchCategoryMaps", () => {
  it("카테고리마다 차례로 /places를 부르고 영역·category를 붙임", async () => {
    fetchMock.mockImplementation(() => ok([{ id: 1, name: "a", latitude: 34.69, longitude: 135.5 }]));
    await prefetchCategoryMaps("Kobe", ["attraction", "cafe"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const urls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(urls[0]).toMatch(/^https:\/\/api\.test\/places\?/);
    expect(urls[0]).toContain("category=attraction");
    expect(urls[1]).toContain("category=cafe");
    expect(urls[0]).toContain("minLat=");
    expect(urls[0]).not.toContain("keyword=");
  });

  it("받은 결과는 캐시 — 같은 도시·카테고리를 다시 미리 받으면 요청 안 함", async () => {
    fetchMock.mockImplementation(() => ok([{ id: 2, name: "b" }]));
    await prefetchCategoryMaps("Nara", ["shopping"]);
    await prefetchCategoryMaps("Nara", ["shopping"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("500이면 throw하지 않고 다음 카테고리로 넘어감", async () => {
    fetchMock.mockImplementationOnce(() => fail(500)).mockImplementationOnce(() => ok([{ id: 3, name: "c" }]));
    await expect(prefetchCategoryMaps("Hakone", ["attraction", "restaurant"])).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("실패는 캐시하지 않음 — 다시 부르면 다시 요청", async () => {
    fetchMock.mockImplementationOnce(() => fail(500)).mockImplementationOnce(() => ok([{ id: 4, name: "d" }]));
    await prefetchCategoryMaps("Otaru", ["cafe"]);
    await prefetchCategoryMaps("Otaru", ["cafe"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("빈 결과(잠든 서버)도 캐시하지 않음", async () => {
    fetchMock.mockImplementation(() => ok([]));
    await prefetchCategoryMaps("Beppu", ["cafe"]);
    await prefetchCategoryMaps("Beppu", ["cafe"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("네트워크 오류(fetch reject)도 조용히", async () => {
    fetchMock.mockImplementation(() => Promise.reject(new Error("network")));
    await expect(prefetchCategoryMaps("Yufuin", ["attraction"])).resolves.toBeUndefined();
  });

  it("카테고리 목록이 비면 요청 없음", async () => {
    await prefetchCategoryMaps("Tokyo", []);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
