// usePlacesInBounds 결과 캐시 상한 — 예전엔 TTL을 읽을 때만 보고 지우지 않아 키가 앱을 끌 때까지 쌓였음
// (code-review.md 둘러보기 1, 2026-12-24 오토파일럿 explore-cache). 오래된 것부터 버리고, 쓴 것은 뒤로.
jest.mock("@/screens/search/hooks/usePlaces", () => ({ fetchYoutuberPlaces: jest.fn(async () => []) }));
import { prefetchCategoryMaps, placesCacheSize, PLACES_CACHE_MAX } from "@/screens/search/hooks/usePlacesInBounds";

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => ({ ok: true, status: 200, json: async () => [{ id: 1, latitude: 34.7, longitude: 135.5 }] }));
  (global as any).fetch = fetchMock;
});

it("캐시는 상한을 넘지 않고, 가장 오래 안 쓴 키부터 버린다", async () => {
  const cats = Array.from({ length: PLACES_CACHE_MAX + 5 }, (_, i) => `c${i}`);
  await prefetchCategoryMaps("osaka", ["c0"]);
  await prefetchCategoryMaps("osaka", cats.slice(1, PLACES_CACHE_MAX));
  // c0을 다시 써서 뒤로 — 요청 없음
  const n = fetchMock.mock.calls.length;
  await prefetchCategoryMaps("osaka", ["c0"]);
  expect(fetchMock.mock.calls.length).toBe(n);
  await prefetchCategoryMaps("osaka", cats.slice(PLACES_CACHE_MAX));
  expect(placesCacheSize()).toBe(PLACES_CACHE_MAX);
  fetchMock.mockClear();
  // c0은 살아 있고(최근에 씀), c1은 밀려나 다시 받음
  await prefetchCategoryMaps("osaka", ["c0"]);
  expect(fetchMock).not.toHaveBeenCalled();
  await prefetchCategoryMaps("osaka", ["c1"]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
