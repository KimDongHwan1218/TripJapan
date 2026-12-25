// 화면 테스트 74차 — 데이터 훅(useWeather·useYoutuberPicks·useAnimeTitles·useAnimeSpots/firstUrl·useMyLocation·useReturnToTab).
// 로딩·실패·도시 바뀜·다시 시도·권한 거절·폰 뒤로 버튼 같은 갈래 위주.
import { renderHook, act, waitFor } from "@testing-library/react-native";
import { BackHandler } from "react-native";
import * as Location from "expo-location";
import { useWeather } from "@/screens/home/hooks/useWeather";
import { useYoutuberPicks } from "@/screens/home/hooks/useYoutuberPicks";
import { useAnimeTitles } from "@/screens/search/hooks/useAnimeTitles";
import { useAnimeSpots, fetchAnimeSpots, firstUrl } from "@/screens/search/hooks/useAnimeSpots";
import { useMyLocation } from "@/hooks/useMyLocation";
import { useReturnToTab } from "@/hooks/useReturnToTab";
import { invalidateCachedQuery } from "@/hooks/useCachedQuery";
import { fetchWeather } from "@/utils/weatherApi";
import { fetchYoutuberPlaces } from "@/screens/search/hooks/usePlaces";
import { CITY_META } from "@/constants/cities";

jest.mock("@/utils/weatherApi", () => ({ fetchWeather: jest.fn() }));
jest.mock("@/screens/search/hooks/usePlaces", () => ({ fetchYoutuberPlaces: jest.fn() }));
jest.mock("expo-location", () => ({
  requestForegroundPermissionsAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  Accuracy: { Balanced: 3 },
}));
const mockNav = { getParent: jest.fn(), dispatch: jest.fn() };
let mockParams: Record<string, unknown> | undefined;
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    StackActions: { pop: () => ({ type: "POP" }) },
    useNavigation: () => mockNav,
    useRoute: () => ({ params: mockParams }),
    useFocusEffect: (cb: () => void | (() => void)) => R.useEffect(cb, [cb]),
  };
});

const weatherMock = fetchWeather as jest.Mock;
const ytMock = fetchYoutuberPlaces as jest.Mock;
const loc = Location as jest.Mocked<typeof Location>;
let fetchMock: jest.Mock;
const realFetch = global.fetch;
const res = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body }) as unknown as Response;
const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((r, j) => ((resolve = r), (reject = j)));
  return { promise, resolve, reject };
};

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
  invalidateCachedQuery();
  jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterAll(() => {
  global.fetch = realFetch;
});

describe("useWeather", () => {
  const data = (t: number, c = 1) => ({ current: { temperature_2m: t, weather_code: c } });

  it("도시 좌표(CITY_META)로 받아 기온·날씨 코드를 채운다", async () => {
    weatherMock.mockResolvedValue(data(12.3, 3));
    const { result } = renderHook(() => useWeather("Osaka"));
    expect(result.current.temperature).toBeNull();
    await waitFor(() => expect(result.current.temperature).toBe(12.3));
    expect(result.current.weatherCode).toBe(3);
    expect(weatherMock).toHaveBeenCalledWith({
      lat: CITY_META.Osaka.center.lat,
      lon: CITY_META.Osaka.center.lng,
      current: "temperature_2m,weather_code",
    });
  });

  it("모르는 도시는 도쿄 좌표로", async () => {
    weatherMock.mockResolvedValue(data(1));
    renderHook(() => useWeather("Atlantis"));
    await waitFor(() => expect(weatherMock).toHaveBeenCalled());
    expect(weatherMock.mock.calls[0][0]).toMatchObject({ lat: CITY_META.Tokyo.center.lat, lon: CITY_META.Tokyo.center.lng });
  });

  it("실패하면 failed, 응답 모양이 깨져도 failed", async () => {
    weatherMock.mockRejectedValueOnce(new Error("x"));
    const a = renderHook(() => useWeather("Tokyo"));
    await waitFor(() => expect(a.result.current.failed).toBe(true));
    weatherMock.mockResolvedValueOnce({});
    const b = renderHook(() => useWeather("Tokyo"));
    await waitFor(() => expect(b.result.current.failed).toBe(true));
    expect(b.result.current.temperature).toBeNull();
  });

  it("도시가 바뀌면 이전 도시 값을 바로 지운다", async () => {
    weatherMock.mockResolvedValueOnce(data(5));
    const next = deferred<unknown>();
    weatherMock.mockReturnValueOnce(next.promise);
    const { result, rerender } = renderHook(({ c }: { c: string }) => useWeather(c), { initialProps: { c: "Tokyo" } });
    await waitFor(() => expect(result.current.temperature).toBe(5));
    rerender({ c: "Osaka" });
    expect(result.current.temperature).toBeNull();
    expect(result.current.weatherCode).toBeNull();
    await act(async () => next.resolve(data(9)));
    expect(result.current.temperature).toBe(9);
  });

  it("늦게 온 이전 도시 응답은 무시한다", async () => {
    const first = deferred<unknown>();
    weatherMock.mockReturnValueOnce(first.promise).mockResolvedValueOnce(data(20));
    const { result, rerender } = renderHook(({ c }: { c: string }) => useWeather(c), { initialProps: { c: "Tokyo" } });
    rerender({ c: "Osaka" });
    await waitFor(() => expect(result.current.temperature).toBe(20));
    await act(async () => first.resolve(data(-3)));
    expect(result.current.temperature).toBe(20);
  });

  it("refreshIfStale: 막 받았으면 다시 받지 않고, 실패했으면 바로 다시", async () => {
    weatherMock.mockResolvedValueOnce(data(5));
    const a = renderHook(() => useWeather("Tokyo"));
    await waitFor(() => expect(a.result.current.temperature).toBe(5));
    act(() => a.result.current.refreshIfStale());
    expect(weatherMock).toHaveBeenCalledTimes(1);
    a.unmount();

    weatherMock.mockRejectedValueOnce(new Error("x")).mockResolvedValueOnce(data(7));
    const b = renderHook(() => useWeather("Tokyo"));
    await waitFor(() => expect(b.result.current.failed).toBe(true));
    act(() => b.result.current.refreshIfStale());
    await waitFor(() => expect(b.result.current.temperature).toBe(7));
    expect(b.result.current.failed).toBe(false);
  });

  it("refreshIfStale: 30분이 지나면 같은 도시도 다시 받고 옛 값은 새 값이 올 때까지 둔다", async () => {
    const now = jest.spyOn(Date, "now").mockReturnValue(1_000_000);
    weatherMock.mockResolvedValueOnce(data(5));
    const next = deferred<unknown>();
    weatherMock.mockReturnValueOnce(next.promise);
    const { result } = renderHook(() => useWeather("Tokyo"));
    await waitFor(() => expect(result.current.temperature).toBe(5));
    now.mockReturnValue(1_000_000 + 30 * 60 * 1000);
    act(() => result.current.refreshIfStale());
    expect(weatherMock).toHaveBeenCalledTimes(2);
    expect(result.current.temperature).toBe(5);
    await act(async () => next.resolve(data(6)));
    expect(result.current.temperature).toBe(6);
    now.mockRestore();
  });
});

describe("useYoutuberPicks", () => {
  const pl = (id: number, name: string, thumb = "", name_ko: string | null = null) => ({ id, name, name_ko, thumbnail_url: thumb });

  it("일본어 이름은 빼고 사진 있는 곳 먼저, 최대 8개", async () => {
    const rows = [
      pl(1, "카페A"),
      pl(2, "東京タワー"),
      pl(3, "東京", "", "도쿄 타워"),
      pl(4, "라멘", "https://img.test/a.jpg"),
      pl(5, "더미", "https://dummy.image/p.jpg"),
      ...Array.from({ length: 8 }, (_, i) => pl(10 + i, `가게${i}`)),
    ];
    ytMock.mockResolvedValue(rows);
    const { result } = renderHook(() => useYoutuberPicks("Tokyo"));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(ytMock).toHaveBeenCalledWith("", "", "Tokyo");
    expect(result.current.places).toHaveLength(8);
    expect(result.current.places[0].id).toBe(4);
    expect(result.current.places.map((p) => p.id)).not.toContain(2);
    expect(result.current.places.map((p) => p.id)).toContain(3);
  });

  it("실패하면 빈 목록으로 로딩 끝(줄 숨김)", async () => {
    ytMock.mockRejectedValue(new Error("x"));
    const { result } = renderHook(() => useYoutuberPicks());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.places).toEqual([]);
    expect(ytMock).toHaveBeenCalledWith("", "", "");
  });

  it("지역이 바뀌면 다시 받고, 늦게 온 옛 지역 응답은 무시", async () => {
    const first = deferred<unknown[]>();
    ytMock.mockReturnValueOnce(first.promise).mockResolvedValueOnce([pl(9, "오사카집")]);
    const { result, rerender } = renderHook(({ r }: { r: string }) => useYoutuberPicks(r), { initialProps: { r: "Tokyo" } });
    rerender({ r: "Osaka" });
    await waitFor(() => expect(result.current.places.map((p) => p.id)).toEqual([9]));
    await act(async () => first.resolve([pl(1, "도쿄집")]));
    expect(result.current.places.map((p) => p.id)).toEqual([9]);
  });
});

describe("useAnimeTitles", () => {
  it("skip이면 요청하지 않는다", () => {
    const { result } = renderHook(() => useAnimeTitles(true));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ titles: [], loading: false });
  });

  it("작품 목록을 받는다", async () => {
    fetchMock.mockResolvedValue(res([{ id: 1, title: "너의 이름은", cover_image_url: null, spot_count: 3 }]));
    const { result } = renderHook(() => useAnimeTitles(false));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.titles).toHaveLength(1));
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/anime-pilgrimage/titles");
  });

  it("서버 오류는 빈 목록이 아니라 error(콜드스타트 502를 '없어요'로 보이지 않게)", async () => {
    fetchMock.mockResolvedValue(res({}, 502));
    const { result } = renderHook(() => useAnimeTitles(false));
    await waitFor(() => expect(result.current.error).toBe("작품 목록 502"));
    expect(result.current.titles).toEqual([]);
  });

  it("배열 아닌 응답은 빈 목록", async () => {
    fetchMock.mockResolvedValue(res({ titles: [] }));
    const { result } = renderHook(() => useAnimeTitles(false));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.titles).toEqual([]);
    expect(result.current.error).toBeNull();
  });
});

describe("firstUrl·fetchAnimeSpots·useAnimeSpots", () => {
  it.each([
    [null, null],
    [undefined, null],
    ["", null],
    ["출처 없음", null],
    ["https://a.jp/19-4/ ; https://a.jp/19-58/", "https://a.jp/19-4/"],
    ["메모 http://b.jp/x", "http://b.jp/x"],
    ["ftp://c.jp, https://d.jp", "https://d.jp"],
    ["https://e.jp|https://f.jp", "https://e.jp"],
  ])("firstUrl(%p) = %p", (v, want) => {
    expect(firstUrl(v)).toBe(want);
  });

  it("성지 주소를 첫 주소로 정리하고 표지를 꺼낸다", async () => {
    fetchMock.mockResolvedValue(
      res({ title: { cover_image_url: "https://c.jpg" }, spots: [{ id: 1, source_url: "https://a ; https://b", cross_check_url: null }] }),
    );
    const r = await fetchAnimeSpots(5);
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/anime-pilgrimage/titles/5/spots");
    expect(r.cover).toBe("https://c.jpg");
    expect(r.spots[0]).toMatchObject({ source_url: "https://a", cross_check_url: null });
  });

  it("spots·title이 없으면 빈 목록·빈 표지", async () => {
    fetchMock.mockResolvedValue(res(null));
    expect(await fetchAnimeSpots("x")).toEqual({ spots: [], cover: "" });
  });

  it("!ok면 던진다", async () => {
    fetchMock.mockResolvedValue(res({}, 500));
    await expect(fetchAnimeSpots(1)).rejects.toThrow("성지 목록 500");
  });

  it("같은 작품을 다시 열면 캐시로 바로 보인다", async () => {
    fetchMock.mockResolvedValue(res({ spots: [{ id: 1 }] }));
    const a = renderHook(() => useAnimeSpots(3));
    await waitFor(() => expect(a.result.current.data?.spots).toHaveLength(1));
    a.unmount();
    const b = renderHook(() => useAnimeSpots(3));
    expect(b.result.current.loading).toBe(false);
    expect(b.result.current.data?.spots).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("useMyLocation", () => {
  it("enabled=false면 권한도 묻지 않는다", () => {
    const { result } = renderHook(() => useMyLocation(false));
    expect(loc.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    expect(result.current).toBeNull();
  });

  it("권한이 없으면 null", async () => {
    loc.requestForegroundPermissionsAsync.mockResolvedValue({ status: "denied" } as never);
    const { result } = renderHook(() => useMyLocation());
    await act(async () => {});
    expect(loc.getLastKnownPositionAsync).not.toHaveBeenCalled();
    expect(result.current).toBeNull();
  });

  it("마지막 위치가 있으면 그걸 소수 넷째 자리로 반올림", async () => {
    loc.requestForegroundPermissionsAsync.mockResolvedValue({ status: "granted" } as never);
    loc.getLastKnownPositionAsync.mockResolvedValue({ coords: { latitude: 35.681236, longitude: 139.767125 } } as never);
    const { result } = renderHook(() => useMyLocation());
    await waitFor(() => expect(result.current).toEqual({ latitude: 35.6812, longitude: 139.7671 }));
    expect(loc.getCurrentPositionAsync).not.toHaveBeenCalled();
    expect(loc.getLastKnownPositionAsync).toHaveBeenCalledWith({ maxAge: 300000 });
  });

  it("마지막 위치가 없으면 현재 위치를 받는다", async () => {
    loc.requestForegroundPermissionsAsync.mockResolvedValue({ status: "granted" } as never);
    loc.getLastKnownPositionAsync.mockResolvedValue(null);
    loc.getCurrentPositionAsync.mockResolvedValue({ coords: { latitude: 1.00005, longitude: 2 } } as never);
    const { result } = renderHook(() => useMyLocation());
    await waitFor(() => expect(result.current).not.toBeNull());
    expect(loc.getCurrentPositionAsync).toHaveBeenCalledWith({ accuracy: 3 });
    expect(result.current?.longitude).toBe(2);
  });

  it("위치 받기가 실패해도 오류 없이 null", async () => {
    loc.requestForegroundPermissionsAsync.mockRejectedValue(new Error("x"));
    const { result } = renderHook(() => useMyLocation());
    await act(async () => {});
    expect(result.current).toBeNull();
  });

  it("받기 전에 화면을 떠나면 setState 하지 않는다", async () => {
    const perm = deferred<unknown>();
    loc.requestForegroundPermissionsAsync.mockReturnValue(perm.promise as never);
    loc.getLastKnownPositionAsync.mockResolvedValue({ coords: { latitude: 1, longitude: 2 } } as never);
    const { result, unmount } = renderHook(() => useMyLocation());
    unmount();
    await act(async () => perm.resolve({ status: "granted" }));
    expect(result.current).toBeNull();
  });
});

describe("useReturnToTab", () => {
  let remove: jest.Mock;
  let handler: (() => boolean) | null;
  const parent = { navigate: jest.fn() };
  beforeEach(() => {
    remove = jest.fn();
    handler = null;
    mockNav.getParent.mockReturnValue(parent);
    jest.spyOn(BackHandler, "addEventListener").mockImplementation(((_e: string, h: () => boolean) => {
      handler = h;
      return { remove };
    }) as never);
  });

  it("returnTo가 없으면 null이고 뒤로 버튼도 가로채지 않는다", () => {
    mockParams = undefined;
    const { result } = renderHook(() => useReturnToTab());
    expect(result.current).toBeNull();
    expect(BackHandler.addEventListener).not.toHaveBeenCalled();
  });

  it("returnTo가 있으면 이 화면을 빼고 그 탭으로", () => {
    mockParams = { returnTo: "내 정보" };
    const { result } = renderHook(() => useReturnToTab());
    act(() => result.current?.());
    expect(mockNav.dispatch).toHaveBeenCalledWith({ type: "POP" });
    expect(parent.navigate).toHaveBeenCalledWith("내 정보");
  });

  it("폰 뒤로 버튼도 같은 동작이고 true로 기본 동작을 막는다", () => {
    mockParams = { returnTo: "내 정보" };
    const { unmount } = renderHook(() => useReturnToTab());
    expect(handler).not.toBeNull();
    let handled = false;
    act(() => {
      handled = handler!();
    });
    expect(handled).toBe(true);
    expect(parent.navigate).toHaveBeenCalledWith("내 정보");
    unmount();
    expect(remove).toHaveBeenCalled();
  });

  it("enabled=false면 뒤로 버튼은 가로채지 않되 함수는 돌려준다", () => {
    mockParams = { returnTo: "홈" };
    const { result } = renderHook(() => useReturnToTab(false));
    expect(BackHandler.addEventListener).not.toHaveBeenCalled();
    expect(typeof result.current).toBe("function");
  });

  it("부모 내비게이터가 없어도 pop만 하고 오류 없음", () => {
    mockParams = { returnTo: "홈" };
    mockNav.getParent.mockReturnValue(undefined);
    const { result } = renderHook(() => useReturnToTab());
    expect(() => act(() => result.current?.())).not.toThrow();
    expect(mockNav.dispatch).toHaveBeenCalled();
  });
});
