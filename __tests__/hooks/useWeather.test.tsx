// 홈 날씨 — useWeather(도시 좌표·실패·다시 받기 조건)와 utils/weatherApi(우리 서버 → Open-Meteo 직접 호출 대체).
// 지켜야 할 과거 버그: TripCity에 없는 도시는 조용히 도쿄로(좌표는 CITY_META 단일 출처), 도시가 바뀌면 이전 도시 기온을 지움(2026-12-04),
// 실패했으면 탭에 돌아올 때 30분을 기다리지 않고 바로 다시 받음(버그 찾기 22차), 서버가 자거나 끊기면 Open-Meteo로 한 번 더(2026-11-14 KT).
// 2026-12-24 오토파일럿(tests-screens-19). 공통 목은 __tests__/jest.setup.tsx
import { renderHook, act, waitFor } from "@testing-library/react-native";
import { CITY_META } from "@/constants/cities";
import { useWeather } from "@/screens/home/hooks/useWeather";

// useWeather 쪽만 가짜 — 아래 fetchWeather 블록은 jest.requireActual로 진짜를 씀
const mockFetchWeather = jest.fn();
jest.mock("@/utils/weatherApi", () => ({ fetchWeather: (q: unknown) => mockFetchWeather(q) }));

describe("useWeather", () => {
  type Resolver = { resolve: (v: unknown) => void; reject: (e: unknown) => void; q: any };
  let pending: Resolver[] = [];
  const fetchWeather = mockFetchWeather;

  beforeEach(() => {
    pending = [];
    fetchWeather.mockReset();
    fetchWeather.mockImplementation((q: any) => new Promise((resolve, reject) => pending.push({ resolve, reject, q })));
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  const load = () => useWeather;
  const body = (t: number, c: number) => ({ current: { temperature_2m: t, weather_code: c } });

  it("도시 좌표는 CITY_META에서 가져오고, 응답이 오면 기온·날씨 코드를 채운다", async () => {
    const useWeather = load();
    const { result } = renderHook(() => useWeather("Osaka"));
    expect(result.current.temperature).toBeNull();
    expect(pending[0].q).toEqual({ lat: CITY_META.Osaka.center.lat, lon: CITY_META.Osaka.center.lng, current: "temperature_2m,weather_code" });
    await act(async () => pending[0].resolve(body(12.5, 3)));
    expect(result.current.temperature).toBe(12.5);
    expect(result.current.weatherCode).toBe(3);
    expect(result.current.failed).toBe(false);
  });

  it("모르는 도시 이름이면 도쿄 좌표로 받는다(앱이 멈추지 않게)", () => {
    const useWeather = load();
    renderHook(() => useWeather("Atlantis"));
    expect(pending[0].q.lat).toBe(CITY_META.Tokyo.center.lat);
    expect(pending[0].q.lon).toBe(CITY_META.Tokyo.center.lng);
  });

  it("실패하면 failed=true, refreshIfStale이 바로 다시 받고 성공하면 failed가 풀린다", async () => {
    const useWeather = load();
    const { result } = renderHook(() => useWeather("Tokyo"));
    await act(async () => pending[0].reject(new Error("timeout")));
    expect(result.current.failed).toBe(true);
    act(() => result.current.refreshIfStale());
    expect(fetchWeather).toHaveBeenCalledTimes(2);
    expect(result.current.failed).toBe(false); // 다시 받는 동안은 실패 문구를 내림
    await act(async () => pending[1].resolve(body(5, 0)));
    expect(result.current.temperature).toBe(5);
  });

  it("받은 지 30분이 안 됐으면 refreshIfStale은 요청하지 않고, 30분이 지나면 다시 받는다", async () => {
    let now = 1_000_000;
    jest.spyOn(Date, "now").mockImplementation(() => now);
    const useWeather = load();
    const { result } = renderHook(() => useWeather("Tokyo"));
    await act(async () => pending[0].resolve(body(10, 1)));
    now += 29 * 60 * 1000;
    act(() => result.current.refreshIfStale());
    expect(fetchWeather).toHaveBeenCalledTimes(1);
    now += 60 * 1000;
    act(() => result.current.refreshIfStale());
    expect(fetchWeather).toHaveBeenCalledTimes(2);
    // 같은 도시 새로고침 — 새 값이 올 때까지 옛 기온을 그대로 둠(깜빡이지 않게)
    expect(result.current.temperature).toBe(10);
  });

  it("도시가 바뀌면 새 응답 전에 이전 도시 기온을 지운다", async () => {
    const useWeather = load();
    const { result, rerender } = renderHook(({ c }: { c: string }) => useWeather(c), { initialProps: { c: "Tokyo" } });
    await act(async () => pending[0].resolve(body(8, 2)));
    expect(result.current.temperature).toBe(8);
    rerender({ c: "Osaka" });
    expect(result.current.temperature).toBeNull();
    expect(result.current.weatherCode).toBeNull();
    await act(async () => pending[1].resolve(body(11, 0)));
    expect(result.current.temperature).toBe(11);
  });

  it("도시가 바뀐 뒤 늦게 온 이전 도시 응답은 무시한다", async () => {
    const useWeather = load();
    const { result, rerender } = renderHook(({ c }: { c: string }) => useWeather(c), { initialProps: { c: "Tokyo" } });
    rerender({ c: "Osaka" });
    await act(async () => pending[1].resolve(body(11, 0)));
    await act(async () => pending[0].resolve(body(-3, 71))); // 도쿄 응답이 늦게
    expect(result.current.temperature).toBe(11);
    expect(result.current.weatherCode).toBe(0);
  });
});

describe("fetchWeather(utils/weatherApi)", () => {
  const { fetchWeather } = jest.requireActual("@/utils/weatherApi") as typeof import("@/utils/weatherApi");
  let calls: string[] = [];

  beforeEach(() => {
    calls = [];
  });
  afterEach(() => jest.useRealTimers());

  it("우리 서버 /weather를 먼저 부르고 쿼리를 그대로 넘긴다", async () => {
    (global as any).fetch = jest.fn(async (url: string) => {
      calls.push(url);
      return { ok: true, json: async () => ({ from: "server" }) };
    });
    const r = await fetchWeather({ lat: 35.1, lon: 139.2, daily: "temperature_2m_max", forecastDays: 7 });
    expect(r).toEqual({ from: "server" });
    expect(calls).toHaveLength(1);
    const u = new URL(calls[0]);
    expect(u.origin + u.pathname).toBe("https://api.test/weather");
    expect(u.searchParams.get("lat")).toBe("35.1");
    expect(u.searchParams.get("lon")).toBe("139.2");
    expect(u.searchParams.get("daily")).toBe("temperature_2m_max");
    expect(u.searchParams.get("forecast_days")).toBe("7");
    expect(u.searchParams.has("current")).toBe(false); // 안 넘긴 값은 붙이지 않음
  });

  it("서버가 !ok(콜드스타트 502)면 Open-Meteo를 직접 부른다(도쿄 시간대)", async () => {
    (global as any).fetch = jest.fn(async (url: string) => {
      calls.push(url);
      if (url.startsWith("https://api.test")) return { ok: false, status: 502, json: async () => ({}) };
      return { ok: true, json: async () => ({ from: "open-meteo" }) };
    });
    const r = await fetchWeather({ lat: 34.7, lon: 135.5, current: "temperature_2m" });
    expect(r).toEqual({ from: "open-meteo" });
    expect(calls).toHaveLength(2);
    const u = new URL(calls[1]);
    expect(u.host).toBe("api.open-meteo.com");
    expect(u.searchParams.get("latitude")).toBe("34.7");
    expect(u.searchParams.get("longitude")).toBe("135.5");
    expect(u.searchParams.get("timezone")).toBe("Asia/Tokyo");
    expect(u.searchParams.get("current")).toBe("temperature_2m");
  });

  it("둘 다 실패하면 오류를 던진다(화면이 '불러오지 못했어요'를 보이게)", async () => {
    (global as any).fetch = jest.fn(async () => ({ ok: false, status: 500, json: async () => ({}) }));
    await expect(fetchWeather({ lat: 1, lon: 2 })).rejects.toThrow("HTTP 500");
  });

  it("서버가 40초 안에 답이 없으면 끊고 Open-Meteo로 넘어간다", async () => {
    jest.useFakeTimers();
    (global as any).fetch = jest.fn((url: string, init: { signal: AbortSignal }) => {
      calls.push(url);
      if (url.startsWith("https://api.open-meteo.com")) return Promise.resolve({ ok: true, json: async () => ({ ok: 1 }) });
      // 응답 없이 끊긴 연결(2026-11-14 KT) — abort될 때만 끝남
      return new Promise((_, reject) => init.signal.addEventListener("abort", () => reject(new Error("aborted"))));
    });
    const p = fetchWeather({ lat: 1, lon: 2 });
    await jest.advanceTimersByTimeAsync(39_999);
    expect(calls).toHaveLength(1);
    await jest.advanceTimersByTimeAsync(1);
    await expect(p).resolves.toEqual({ ok: 1 });
    expect(calls).toHaveLength(2);
  });
});
