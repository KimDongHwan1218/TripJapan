// 91차: 애니 성지(firstUrl·fetchAnimeSpots·useAnimeTitles), 홈 유튜버 PICK(useYoutuberPicks),
// 날씨(useWeather), 환율(useExchangeRate), 일정 장소 종류(useScheduleCategories)
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { fetchAnimeSpots, firstUrl } from "@/screens/search/hooks/useAnimeSpots";
import { useAnimeTitles } from "@/screens/search/hooks/useAnimeTitles";
import { useYoutuberPicks } from "@/screens/home/hooks/useYoutuberPicks";
import { useWeather } from "@/screens/home/hooks/useWeather";
import { useExchangeRate } from "@/screens/home/hooks/useExchangeRate";
import { useScheduleCategories } from "@/screens/schedules/hooks/useScheduleCategories";
import { CITY_META } from "@/constants/cities";

jest.mock("@/screens/search/hooks/usePlaces", () => ({ fetchYoutuberPlaces: jest.fn() }));
const { fetchYoutuberPlaces } = jest.requireMock("@/screens/search/hooks/usePlaces");
jest.mock("@/utils/weatherApi", () => ({ fetchWeather: jest.fn() }));
const { fetchWeather } = jest.requireMock("@/utils/weatherApi");

const ok = (body: unknown) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) });
const fail = (status: number) => Promise.resolve({ ok: false, status, json: () => Promise.resolve({}) });
let fetchMock: jest.Mock;
beforeEach(() => {
  fetchMock = jest.fn();
  fetchWeather.mockReset();
  fetchYoutuberPlaces.mockReset();
  (global as any).fetch = fetchMock;
  jest.spyOn(console, "warn").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("firstUrl", () => {
  it("빈 값은 null, 주소 없는 글도 null", () => {
    expect(firstUrl(null)).toBeNull();
    expect(firstUrl("")).toBeNull();
    expect(firstUrl("출처 없음")).toBeNull();
  });
  it("' ; '로 붙은 두 주소 중 첫 http(s)만", () => {
    expect(firstUrl("https://a.jp/19-4/ ; https://a.jp/19-58/")).toBe("https://a.jp/19-4/");
    expect(firstUrl("메모 | HTTP://b.jp/x,https://c.jp")).toBe("HTTP://b.jp/x");
  });
});

describe("fetchAnimeSpots", () => {
  it("성지 주소를 정리하고 표지를 돌려줌", async () => {
    fetchMock.mockReturnValue(
      ok({
        title: { cover_image_url: "https://img/c.jpg" },
        spots: [{ id: 1, source_url: "https://x/1 ; https://x/2", cross_check_url: "없음" }],
      }),
    );
    const r = await fetchAnimeSpots(7);
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/anime-pilgrimage/titles/7/spots");
    expect(r.cover).toBe("https://img/c.jpg");
    expect(r.spots[0]).toMatchObject({ id: 1, source_url: "https://x/1", cross_check_url: null });
  });
  it("spots가 배열이 아니면 빈 목록, 표지 없으면 빈 글자", async () => {
    fetchMock.mockReturnValue(ok({ spots: null }));
    expect(await fetchAnimeSpots("a")).toEqual({ spots: [], cover: "" });
  });
  it("서버 오류는 던짐(0곳으로 보이지 않게)", async () => {
    fetchMock.mockReturnValue(fail(502));
    await expect(fetchAnimeSpots(1)).rejects.toThrow("성지 목록 502");
  });
});

describe("useAnimeTitles", () => {
  it("skip이면 요청 안 하고 빈 목록", async () => {
    const { result } = renderHook(() => useAnimeTitles(true));
    await act(async () => {});
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.titles).toEqual([]);
  });
  it("배열이 아닌 응답은 빈 목록으로", async () => {
    fetchMock.mockReturnValue(ok({ nope: 1 }));
    const { result } = renderHook(() => useAnimeTitles(false));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/anime-pilgrimage/titles");
    expect(result.current.titles).toEqual([]);
  });
});

describe("useYoutuberPicks", () => {
  const pl = (id: number, name: string, thumb: string | null = null, name_ko: string | null = null) =>
    ({ id, name, name_ko, thumbnail_url: thumb }) as any;

  it("일본어 이름은 빼고 사진 있는 곳 먼저, 최대 8개", async () => {
    const rows = [
      pl(1, "라멘집"),
      pl(2, "寿司屋"),
      pl(3, "寿司屋", null, "스시집"),
      pl(4, "카페", "https://img/4.jpg"),
      pl(5, "더미", "https://dummy.image/p.jpg"),
      ...Array.from({ length: 8 }, (_, i) => pl(10 + i, `가게${i}`)),
    ];
    fetchYoutuberPlaces.mockResolvedValue(rows);
    const { result } = renderHook(() => useYoutuberPicks("Osaka"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(fetchYoutuberPlaces).toHaveBeenCalledWith("", "", "Osaka");
    const ids = result.current.places.map((p: any) => p.id);
    expect(ids).toHaveLength(8);
    expect(ids[0]).toBe(4);
    expect(ids).not.toContain(2);
    expect(ids).toContain(3);
  });
  it("실패하면 빈 목록, loading 끝", async () => {
    fetchYoutuberPlaces.mockRejectedValue(new Error("x"));
    const { result } = renderHook(() => useYoutuberPicks());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.places).toEqual([]);
  });
  it("지역이 바뀌면 다시 받음", async () => {
    fetchYoutuberPlaces.mockResolvedValue([]);
    const { rerender } = renderHook(({ r }: { r: string }) => useYoutuberPicks(r), { initialProps: { r: "Tokyo" } });
    await act(async () => {});
    rerender({ r: "Kyoto" });
    await act(async () => {});
    expect(fetchYoutuberPlaces).toHaveBeenLastCalledWith("", "", "Kyoto");
  });
});

describe("useWeather", () => {
  const data = (t: number, c: number) => ({ current: { temperature_2m: t, weather_code: c } });

  it("CITY_META 좌표로 기온·날씨를 받음", async () => {
    fetchWeather.mockResolvedValue(data(12.3, 1));
    const { result } = renderHook(() => useWeather("Osaka"));
    await waitFor(() => expect(result.current.temperature).toBe(12.3));
    expect(result.current.weatherCode).toBe(1);
    const c = CITY_META.Osaka.center;
    expect(fetchWeather).toHaveBeenCalledWith({ lat: c.lat, lon: c.lng, current: "temperature_2m,weather_code" });
  });
  it("모르는 도시는 도쿄 좌표", async () => {
    fetchWeather.mockResolvedValue(data(1, 0));
    renderHook(() => useWeather("Atlantis"));
    await act(async () => {});
    expect(fetchWeather).toHaveBeenCalledWith(expect.objectContaining({ lat: CITY_META.Tokyo.center.lat }));
  });
  it("실패하면 failed, refreshIfStale로 바로 다시 받음", async () => {
    fetchWeather.mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce(data(5, 2));
    const { result } = renderHook(() => useWeather("Tokyo"));
    await waitFor(() => expect(result.current.failed).toBe(true));
    await act(async () => result.current.refreshIfStale());
    await waitFor(() => expect(result.current.temperature).toBe(5));
    expect(result.current.failed).toBe(false);
  });
  it("성공 직후 refreshIfStale은 다시 안 받음, 30분 지나면 받음", async () => {
    const now = jest.spyOn(Date, "now").mockReturnValue(1_000_000);
    fetchWeather.mockResolvedValue(data(3, 0));
    const { result } = renderHook(() => useWeather("Tokyo"));
    await waitFor(() => expect(result.current.temperature).toBe(3));
    await act(async () => result.current.refreshIfStale());
    expect(fetchWeather).toHaveBeenCalledTimes(1);
    now.mockReturnValue(1_000_000 + 30 * 60 * 1000);
    await act(async () => result.current.refreshIfStale());
    expect(fetchWeather).toHaveBeenCalledTimes(2);
  });
  it("도시가 바뀌면 이전 값을 지우고, 실패하면 빈 채로", async () => {
    fetchWeather.mockResolvedValueOnce(data(9, 3)).mockRejectedValueOnce(new Error("x"));
    const { result, rerender } = renderHook(({ c }: { c: string }) => useWeather(c), { initialProps: { c: "Tokyo" } });
    await waitFor(() => expect(result.current.temperature).toBe(9));
    rerender({ c: "Osaka" });
    await waitFor(() => expect(result.current.failed).toBe(true));
    expect(result.current.temperature).toBeNull();
    expect(result.current.weatherCode).toBeNull();
  });
});

describe("useExchangeRate", () => {
  // 모듈 캐시(1시간)가 남으므로 실패 → 성공 → 캐시 순서로
  it("서버 오류면 failed, 값은 null", async () => {
    fetchMock.mockReturnValue(fail(500));
    const { result } = renderHook(() => useExchangeRate());
    await waitFor(() => expect(result.current.failed).toBe(true));
    expect(result.current.exchangeRate).toBeNull();
    expect(fetchMock.mock.calls[0][0]).toMatch(/^https:\/\/api\.frankfurter\.app\/\d{4}-\d{2}-\d{2}\.\.\?from=JPY&to=KRW$/);
  });
  it("환율이 비면 failed", async () => {
    fetchMock.mockReturnValue(ok({ rates: {} }));
    const { result } = renderHook(() => useExchangeRate());
    await waitFor(() => expect(result.current.failed).toBe(true));
  });
  it("retry로 다시 받아 마지막 두 영업일 비교(100엔 기준), history는 오래된 순", async () => {
    fetchMock.mockReturnValueOnce(fail(503)).mockReturnValueOnce(
      ok({ rates: { "2026-12-24": { KRW: 9.3 }, "2026-12-22": { KRW: 9.1 }, "2026-12-23": { KRW: 9.25 } } }),
    );
    const { result } = renderHook(() => useExchangeRate());
    await waitFor(() => expect(result.current.failed).toBe(true));
    await act(async () => result.current.retry());
    await waitFor(() => expect(result.current.exchangeRate).toBeCloseTo(930));
    expect(result.current.failed).toBe(false);
    expect(result.current.exchangeRateDiff).toBeCloseTo(5);
    expect(result.current.history.map((h) => h.date)).toEqual(["2026-12-22", "2026-12-23", "2026-12-24"]);
  });
  it("캐시 안이면 새 화면은 요청 없이 바로 값, refreshIfStale도 안 받음", async () => {
    const { result } = renderHook(() => useExchangeRate());
    expect(result.current.exchangeRate).toBeCloseTo(930);
    await act(async () => result.current.refreshIfStale());
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("useScheduleCategories", () => {
  const s = (place_id: any) => ({ id: String(Math.random()), place_id }) as any;

  it("장소마다 한 번만 받아 종류를 돌려줌, place_id 없으면 null", async () => {
    fetchMock.mockImplementation((url: string) => ok({ category: url.endsWith("/101") ? "cafe" : "attraction" }));
    const list = [s(101), s(102), s(101), s(null)];
    const { result } = renderHook(() => useScheduleCategories(list));
    await waitFor(() => expect(result.current(list[0])).toBe("cafe"));
    expect(result.current(list[1])).toBe("attraction");
    expect(result.current(list[3])).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/places/101");
  });
  it("캐시된 장소는 다시 안 받음(숫자·글자 id 같게)", async () => {
    const { result } = renderHook(() => useScheduleCategories([s("101")]));
    await act(async () => {});
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current(s(101))).toBe("cafe");
  });
  it("404는 '종류 없음'으로 굳혀 다시 안 받음", async () => {
    fetchMock.mockReturnValue(fail(404));
    const { result } = renderHook(() => useScheduleCategories([s(201)]));
    await act(async () => {});
    expect(result.current(s(201))).toBeNull();
    renderHook(() => useScheduleCategories([s(201)]));
    await act(async () => {});
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("5xx는 캐시 안 하고 5초 뒤 다시(성공하면 종류 보임)", async () => {
    jest.useFakeTimers();
    try {
      fetchMock.mockReturnValueOnce(fail(503)).mockReturnValueOnce(ok({ category: "shopping" }));
      const { result } = renderHook(() => useScheduleCategories([s(301)]));
      await act(async () => {});
      expect(result.current(s(301))).toBeNull();
      await act(async () => {
        jest.advanceTimersByTime(5000);
      });
      await act(async () => {});
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(result.current(s(301))).toBe("shopping");
    } finally {
      jest.useRealTimers();
    }
  });
  it("네트워크 실패는 최대 3번만 더 시도", async () => {
    jest.useFakeTimers();
    try {
      fetchMock.mockRejectedValue(new Error("offline"));
      renderHook(() => useScheduleCategories([s(401)]));
      for (let i = 0; i < 6; i++) {
        await act(async () => {});
        await act(async () => {
          jest.advanceTimersByTime(5000);
        });
      }
      expect(fetchMock).toHaveBeenCalledTimes(4);
    } finally {
      jest.useRealTimers();
    }
  });
  it("schedules가 undefined여도 동작", () => {
    const { result } = renderHook(() => useScheduleCategories(undefined));
    expect(result.current(s(null))).toBeNull();
  });
});
