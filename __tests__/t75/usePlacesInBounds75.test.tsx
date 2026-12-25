// 75차: usePlacesInBounds — 영역 조회·캐시·겹친 요청 합치기·실패 처리·종류 바뀜 비우기·미리 받기
import { renderHook, waitFor, act } from "@testing-library/react-native";

const mockYt = jest.fn();
jest.mock("@/screens/search/hooks/usePlaces", () => ({ fetchYoutuberPlaces: (...a: unknown[]) => mockYt(...a) }));

import { usePlacesInBounds, toBounds, categoryStartRegion, prefetchCategoryMaps, type Bounds } from "@/screens/search/hooks/usePlacesInBounds";
import { cityRegion } from "@/constants/cities";

const mockFetch = jest.fn();
(global as unknown as { fetch: jest.Mock }).fetch = mockFetch;
const ok = (data: unknown) => ({ ok: true, status: 200, json: async () => data });

// 모듈 캐시가 테스트끼리 섞이지 않게 테스트마다 다른 영역
let n = 0;
const box = (): Bounds => {
  n += 1;
  return { minLat: n, maxLat: n + 0.5, minLng: 100 + n, maxLng: 100.5 + n };
};

beforeEach(() => {
  mockFetch.mockReset();
  mockYt.mockReset();
  mockYt.mockResolvedValue([]);
});

describe("toBounds / categoryStartRegion", () => {
  it("toBounds는 중심±델타/2", () => {
    expect(toBounds({ latitude: 35, longitude: 139, latitudeDelta: 2, longitudeDelta: 4 })).toEqual({ minLat: 34, maxLat: 36, minLng: 137, maxLng: 141 });
  });
  it("모르는 도시·null은 기본 도시(도쿄) 영역", () => {
    expect(categoryStartRegion("Atlantis")).toEqual(cityRegion("Tokyo", 0.6));
    expect(categoryStartRegion(null)).toEqual(cityRegion("Tokyo", 0.6));
    expect(categoryStartRegion("Osaka")).toEqual(cityRegion("Osaka", 0.6));
  });
});

describe("usePlacesInBounds", () => {
  it("bounds가 null이면 아무것도 안 부름", () => {
    const { result } = renderHook(() => usePlacesInBounds(null, "관광", ""));
    expect(mockFetch).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ places: [], loading: false, error: false });
  });

  it("서버 결과 + 영역 안 유튜버 추천을 앞에 붙임, 영역 밖·좌표 없는 유튜버는 뺌", async () => {
    const b = box();
    mockFetch.mockResolvedValue(ok([{ id: 1, name: "s", thumbnail_url: null }]));
    mockYt.mockResolvedValue([
      { id: "in", latitude: b.minLat + 0.1, longitude: b.minLng + 0.1 },
      { id: "out", latitude: b.maxLat + 5, longitude: b.minLng },
      { id: "nocoord", latitude: null, longitude: null },
    ]);
    const { result } = renderHook(() => usePlacesInBounds(b, "맛집", "라멘"));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.places.map((p) => p.id)).toEqual(["in", 1]);
    const url = mockFetch.mock.calls[0][0] as string;
    expect(url).toContain("limit=150");
    expect(url).toContain("category=");
    expect(url).toContain("keyword=");
  });

  it("종류·검색어가 비면 URL에 category·keyword를 안 넣음", async () => {
    mockFetch.mockResolvedValue(ok([{ id: 1 }]));
    const b = box();
    const { result } = renderHook(() => usePlacesInBounds(b, "", ""));
    await waitFor(() => expect(result.current.places).toHaveLength(1));
    const url = mockFetch.mock.calls[0][0] as string;
    expect(url).not.toContain("category=");
    expect(url).not.toContain("keyword=");
  });

  it("유튜버 조회가 실패해도 서버 결과는 보임", async () => {
    mockFetch.mockResolvedValue(ok([{ id: 5 }]));
    mockYt.mockRejectedValue(new Error("sb"));
    const b = box();
    const { result } = renderHook(() => usePlacesInBounds(b, "관광", ""));
    await waitFor(() => expect(result.current.places.map((p) => p.id)).toEqual([5]));
    expect(result.current.error).toBe(false);
  });

  it("서버 실패면 error=true·빈 목록, retry로 다시 받음", async () => {
    const b = box();
    mockFetch.mockResolvedValueOnce({ ok: false, status: 503, json: async () => ({}) });
    const { result } = renderHook(() => usePlacesInBounds(b, "관광", ""));
    await waitFor(() => expect(result.current.error).toBe(true));
    expect(result.current.places).toEqual([]);
    mockFetch.mockResolvedValueOnce(ok([{ id: 9 }]));
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.places.map((p) => p.id)).toEqual([9]));
    expect(result.current.error).toBe(false);
  });

  it("빈 결과는 캐시하지 않아 다음 마운트에서 다시 부름", async () => {
    const b = box();
    mockFetch.mockResolvedValue(ok([]));
    const first = renderHook(() => usePlacesInBounds(b, "관광", ""));
    await waitFor(() => expect(first.result.current.loading).toBe(false));
    first.unmount();
    const second = renderHook(() => usePlacesInBounds(b, "관광", ""));
    await waitFor(() => expect(second.result.current.loading).toBe(false));
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it("받아 둔 결과(5분 안)는 첫 렌더부터 보이고 다시 부르지 않음", async () => {
    const b = box();
    mockFetch.mockResolvedValue(ok([{ id: 1 }]));
    const first = renderHook(() => usePlacesInBounds(b, "카페", ""));
    await waitFor(() => expect(first.result.current.places).toHaveLength(1));
    first.unmount();
    const second = renderHook(() => usePlacesInBounds(b, "카페", ""));
    expect(second.result.current.places).toHaveLength(1);
    expect(second.result.current.loading).toBe(false);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("[현재 동작 기록] api 응답이 배열이 아니면 유튜버만 남고 오류로 보지 않음", async () => {
    mockFetch.mockResolvedValue(ok({ items: [{ id: 1 }] }));
    const b = box();
    const { result } = renderHook(() => usePlacesInBounds(b, "관광", ""));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.places).toEqual([]);
    expect(result.current.error).toBe(false);
  });

  it("종류가 바뀌면 받는 동안 이전 종류 핀을 지움", async () => {
    const b = box();
    mockFetch.mockResolvedValueOnce(ok([{ id: "관광1" }]));
    const { result, rerender } = renderHook(({ c }: { c: string }) => usePlacesInBounds(b, c, ""), { initialProps: { c: "관광" } });
    await waitFor(() => expect(result.current.places).toHaveLength(1));
    mockFetch.mockReturnValueOnce(new Promise(() => {}));
    rerender({ c: "맛집" });
    expect(result.current.places).toEqual([]);
    expect(result.current.loading).toBe(true);
  });

  it("영역만 바뀌면 받는 동안 이전 핀을 둠", async () => {
    mockFetch.mockResolvedValueOnce(ok([{ id: "old" }]));
    const { result, rerender } = renderHook(({ b }: { b: Bounds }) => usePlacesInBounds(b, "관광", ""), { initialProps: { b: box() } });
    await waitFor(() => expect(result.current.places).toHaveLength(1));
    mockFetch.mockReturnValueOnce(new Promise(() => {}));
    rerender({ b: box() });
    expect(result.current.places.map((p) => p.id)).toEqual(["old"]);
  });
});

describe("prefetchCategoryMaps", () => {
  it("종류마다 차례로 받고, 하나가 실패해도 다음 것을 받음", async () => {
    mockFetch.mockRejectedValueOnce(new Error("sleep")).mockResolvedValueOnce(ok([{ id: 1 }]));
    await expect(prefetchCategoryMaps("Fukuoka", ["관광", "맛집"])).resolves.toBeUndefined();
    expect(mockFetch).toHaveBeenCalledTimes(2);
    // 미리 받은 맛집 결과는 화면이 바로 씀
    const b = toBounds(categoryStartRegion("Fukuoka"));
    const { result } = renderHook(() => usePlacesInBounds(b, "맛집", ""));
    expect(result.current.places.map((p) => p.id)).toEqual([1]);
  });
});
