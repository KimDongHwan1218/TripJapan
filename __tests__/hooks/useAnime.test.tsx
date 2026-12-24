// 애니 성지 훅 — 작품 목록(useAnimeTitles)·성지 목록(fetchAnimeSpots/useAnimeSpots)·출처 주소 정리(firstUrl)
// 서버 오류(502 등)가 "없어요"로 보이지 않고 error로 오는지. 테스트 23차: 테스트가 없던 곳
import { renderHook, waitFor } from "@testing-library/react-native";
import { invalidateCachedQuery } from "@/hooks/useCachedQuery";
import { useAnimeTitles } from "@/screens/search/hooks/useAnimeTitles";
import { firstUrl, fetchAnimeSpots, useAnimeSpots } from "@/screens/search/hooks/useAnimeSpots";

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const status = (s: number) => ({ ok: false, status: s, json: async () => ({}) });

beforeEach(() => {
  invalidateCachedQuery();
});

describe("firstUrl", () => {
  it("' ; '로 붙은 두 주소에서 첫 http(s) 주소만", () => {
    expect(firstUrl("https://anime-tourism.jp/a/19-4/ ; https://anime-tourism.jp/a/19-58/")).toBe("https://anime-tourism.jp/a/19-4/");
  });
  it("앞에 글자가 있어도 주소를 찾는다", () => {
    expect(firstUrl("출처: http://example.com/x, 기타")).toBe("http://example.com/x");
  });
  it("주소가 없거나 비었으면 null", () => {
    expect(firstUrl("트위터 게시물")).toBeNull();
    expect(firstUrl("")).toBeNull();
    expect(firstUrl(null)).toBeNull();
    expect(firstUrl(undefined)).toBeNull();
  });
});

describe("useAnimeTitles", () => {
  it("작품 목록을 받아 돌려준다", async () => {
    (global as any).fetch = jest.fn(async () => ok([{ id: 1, title: "너의 이름은", cover_image_url: null, spot_count: 3 }]));
    const { result } = renderHook(() => useAnimeTitles(false));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.titles).toHaveLength(1));
    expect(result.current.error).toBeNull();
    expect((global as any).fetch).toHaveBeenCalledWith("https://api.test/anime-pilgrimage/titles");
  });

  it("서버 오류(502)는 빈 목록이 아니라 error로", async () => {
    (global as any).fetch = jest.fn(async () => status(502));
    const { result } = renderHook(() => useAnimeTitles(false));
    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect(result.current.titles).toEqual([]);
  });

  it("배열이 아닌 응답은 빈 목록", async () => {
    (global as any).fetch = jest.fn(async () => ok({ rows: [] }));
    const { result } = renderHook(() => useAnimeTitles(false));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.titles).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it("skip이면 요청하지 않는다", () => {
    (global as any).fetch = jest.fn();
    const { result } = renderHook(() => useAnimeTitles(true));
    expect(result.current.loading).toBe(false);
    expect((global as any).fetch).not.toHaveBeenCalled();
  });
});

describe("fetchAnimeSpots / useAnimeSpots", () => {
  const spot = { id: 1, name: "스가 신사 계단", source_url: "https://a.jp/1 ; https://a.jp/2", cross_check_url: "메모뿐" };

  it("출처 주소를 첫 주소로 정리하고 표지 사진을 꺼낸다", async () => {
    (global as any).fetch = jest.fn(async () => ok({ spots: [spot], title: { cover_image_url: "https://img/c.jpg" } }));
    const r = await fetchAnimeSpots(7);
    expect((global as any).fetch).toHaveBeenCalledWith("https://api.test/anime-pilgrimage/titles/7/spots");
    expect(r.cover).toBe("https://img/c.jpg");
    expect(r.spots[0].source_url).toBe("https://a.jp/1");
    expect(r.spots[0].cross_check_url).toBeNull();
  });

  it("spots·title이 없으면 빈 목록·빈 표지", async () => {
    (global as any).fetch = jest.fn(async () => ok({}));
    expect(await fetchAnimeSpots(1)).toEqual({ spots: [], cover: "" });
  });

  it("서버 오류는 throw — '0곳'으로 보이지 않게", async () => {
    (global as any).fetch = jest.fn(async () => status(500));
    await expect(fetchAnimeSpots(1)).rejects.toThrow("500");
  });

  it("useAnimeSpots: 같은 작품을 다시 열면 캐시로 바로(요청 한 번)", async () => {
    (global as any).fetch = jest.fn(async () => ok({ spots: [spot], title: null }));
    const a = renderHook(() => useAnimeSpots(3));
    await waitFor(() => expect(a.result.current.data?.spots).toHaveLength(1));
    const b = renderHook(() => useAnimeSpots(3));
    expect(b.result.current.loading).toBe(false);
    expect(b.result.current.data?.spots).toHaveLength(1);
    expect((global as any).fetch).toHaveBeenCalledTimes(1);
  });
});
