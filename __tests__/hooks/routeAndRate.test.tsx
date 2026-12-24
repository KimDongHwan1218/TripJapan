// 15차 — 화면 훅: useRouteInfo(구글 경로·폴리라인 해독·늦은 응답 무시), useExchangeRate(영업일 두 날 비교·1시간 캐시·실패/다시 시도)
import { renderHook, act, waitFor } from "@testing-library/react-native";

jest.mock("expo-constants", () => ({ __esModule: true, default: { expoConfig: { extra: { MAPS_PLATFORM_API_KEY: "k" } } } }));

const realFetch = global.fetch;
let fetchMock: jest.Mock;
const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });

// 두 훅 모두 모듈 캐시가 있음 — resetModules는 React 사본이 갈라져서 못 씀.
// 경로는 테스트마다 좌표를 조금씩 옮기고(n), 환율은 테스트마다 시계를 2시간씩 옮겨 캐시를 피함
let n = 0;
let clock = new Date("2026-12-24T00:10:00+09:00").getTime();
beforeEach(() => {
  n += 1;
  clock += 2 * 60 * 60 * 1000;
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());
afterAll(() => {
  global.fetch = realFetch;
});

describe("useRouteInfo", () => {
  // 구글 문서의 예시 폴리라인 → (38.5,-120.2) (40.7,-120.95) (43.252,-126.453)
  const POLY = "_p~iF~ps|U_ulLnnqC_mqNvxq`@";
  let A: { latitude: number; longitude: number }, B: typeof A, C: typeof A;
  beforeEach(() => {
    A = { latitude: 35.68 + n / 1000, longitude: 139.76 };
    B = { latitude: 35.69 + n / 1000, longitude: 139.7 };
    C = { latitude: 35.71 + n / 1000, longitude: 139.8 };
  });
  const leg = (d: string, t: string) => ({ distance: { text: d }, duration: { text: t } });

  const load = () => require("@/hooks/useRouteInfo") as typeof import("@/hooks/useRouteInfo");

  it("좌표가 2개 미만이면 요청 없이 null", () => {
    const { useRouteInfo } = load();
    const { result } = renderHook(() => useRouteInfo([A]));
    expect(result.current).toBeNull();
    renderHook(() => useRouteInfo([]));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("도보: 경유지를 넣어 한 번에 묻고, 구간·폴리라인을 해독", async () => {
    fetchMock.mockResolvedValueOnce(ok({ status: "OK", routes: [{ legs: [leg("1.2 km", "15분"), leg("800 m", "10분")], overview_polyline: { points: POLY } }] }));
    const { useRouteInfo } = load();
    const { result } = renderHook(() => useRouteInfo([A, B, C]));
    await waitFor(() => expect(result.current).not.toBeNull());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const url = fetchMock.mock.calls[0][0] as string;
    expect(url).toContain("mode=walking");
    expect(url).toContain(`waypoints=${B.latitude},${B.longitude}`);
    expect(url).toContain("language=ko");
    expect(result.current!.segments).toEqual([{ distance: "1.2 km", duration: "15분" }, { distance: "800 m", duration: "10분" }]);
    const pts = result.current!.polylinePoints;
    expect(pts).toHaveLength(3);
    expect(pts[0]).toEqual({ latitude: 38.5, longitude: -120.2 });
    expect(pts[1].latitude).toBeCloseTo(40.7, 5);
    expect(pts[1].longitude).toBeCloseTo(-120.95, 5);
    expect(pts[2].latitude).toBeCloseTo(43.252, 5);
    expect(pts[2].longitude).toBeCloseTo(-126.453, 5);
  });

  it("같은 좌표·같은 수단은 캐시로 다시 묻지 않음", async () => {
    fetchMock.mockResolvedValue(ok({ status: "OK", routes: [{ legs: [leg("1 km", "12분")], overview_polyline: { points: "" } }] }));
    const { useRouteInfo } = load();
    const first = renderHook(() => useRouteInfo([A, B]));
    await waitFor(() => expect(first.result.current).not.toBeNull());
    const second = renderHook(() => useRouteInfo([A, B]));
    expect(second.result.current?.segments).toEqual([{ distance: "1 km", duration: "12분" }]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("도보 응답이 OK가 아니면(ZERO_RESULTS) null, 캐시하지 않음", async () => {
    fetchMock.mockResolvedValue(ok({ status: "ZERO_RESULTS", routes: [] }));
    const { useRouteInfo } = load();
    const { result, unmount } = renderHook(() => useRouteInfo([A, B]));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(result.current).toBeNull();
    unmount();
    renderHook(() => useRouteInfo([A, B]));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("대중교통: 구간마다 따로 묻고, 실패한 구간은 '-'로 채움", async () => {
    fetchMock
      .mockResolvedValueOnce(ok({ status: "OK", routes: [{ legs: [leg("5 km", "20분")], overview_polyline: { points: POLY } }] }))
      .mockResolvedValueOnce(ok({ status: "NOT_FOUND" }));
    const { useRouteInfo } = load();
    const { result } = renderHook(() => useRouteInfo([A, B, C], "transit"));
    await waitFor(() => expect(result.current).not.toBeNull());
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toContain("departure_time=");
    expect(result.current!.segments).toEqual([{ distance: "5 km", duration: "20분" }, { distance: "-", duration: "-" }]);
    expect(result.current!.polylinePoints).toHaveLength(3);
  });

  it("네트워크 오류면 null", async () => {
    fetchMock.mockRejectedValue(new Error("Network request failed"));
    const { useRouteInfo } = load();
    const { result } = renderHook(() => useRouteInfo([A, B]));
    await waitFor(() => expect(console.error).toHaveBeenCalled());
    expect(result.current).toBeNull();
  });

  it("Day를 바꾼 뒤 늦게 온 이전 경로는 화면에 안 덮임", async () => {
    let resolveOld!: (v: unknown) => void;
    fetchMock
      .mockImplementationOnce(() => new Promise((r) => (resolveOld = r)))
      .mockResolvedValueOnce(ok({ status: "OK", routes: [{ legs: [leg("새", "1분")], overview_polyline: { points: "" } }] }));
    const { useRouteInfo } = load();
    const { result, rerender } = renderHook(({ c }: { c: (typeof A)[] }) => useRouteInfo(c), { initialProps: { c: [A, B] } });
    rerender({ c: [B, C] });
    await waitFor(() => expect(result.current?.segments[0].distance).toBe("새"));
    await act(async () => {
      resolveOld(ok({ status: "OK", routes: [{ legs: [leg("옛", "9분")], overview_polyline: { points: "" } }] }));
    });
    expect(result.current?.segments[0].distance).toBe("새");
  });
});

describe("useExchangeRate", () => {
  const load = () => require("@/screens/home/hooks/useExchangeRate") as typeof import("@/screens/home/hooks/useExchangeRate");
  let now: jest.SpyInstance;
  beforeEach(() => {
    now = jest.spyOn(Date, "now").mockReturnValue(clock);
  });
  const rates = (pairs: [string, number][]) => ok({ rates: Object.fromEntries(pairs.map(([d, v]) => [d, { KRW: v }])) });

  it("마지막 두 영업일을 비교(날짜 순서가 섞여 와도), 100엔 기준·변동폭 소수 둘째 자리", async () => {
    // 주말을 낀 범위 — 키 순서가 뒤섞여 와도 정렬해서 비교
    fetchMock.mockResolvedValueOnce(rates([["2026-12-22", 9.4567], ["2026-12-19", 9.3], ["2026-12-23", 9.5012]]));
    const { useExchangeRate } = load();
    const { result } = renderHook(() => useExchangeRate());
    await waitFor(() => expect(result.current.exchangeRate).not.toBeNull());
    expect(fetchMock.mock.calls[0][0]).toMatch(/^https:\/\/api\.frankfurter\.app\/\d{4}-\d{2}-\d{2}\.\.\?from=JPY&to=KRW$/);
    expect(result.current.exchangeRate).toBeCloseTo(950.12, 6);
    expect(result.current.exchangeRateDiff).toBe(4.45);
    expect(result.current.history.map((h) => h.date)).toEqual(["2026-12-19", "2026-12-22", "2026-12-23"]);
    expect(result.current.failed).toBe(false);
  });

  it("하루치만 오면 변동폭 null", async () => {
    fetchMock.mockResolvedValueOnce(rates([["2026-12-23", 9.5]]));
    const { useExchangeRate } = load();
    const { result } = renderHook(() => useExchangeRate());
    await waitFor(() => expect(result.current.exchangeRate).toBe(950));
    expect(result.current.exchangeRateDiff).toBeNull();
  });

  it("빈 응답·HTTP 오류는 failed, 다시 시도로 회복", async () => {
    fetchMock.mockResolvedValueOnce(ok({ rates: {} }));
    const { useExchangeRate } = load();
    const { result } = renderHook(() => useExchangeRate());
    await waitFor(() => expect(result.current.failed).toBe(true));
    expect(result.current.exchangeRate).toBeNull();

    fetchMock.mockResolvedValueOnce({ ok: false, status: 503, json: async () => ({}) });
    act(() => result.current.retry());
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.failed).toBe(true));

    fetchMock.mockResolvedValueOnce(rates([["2026-12-22", 9], ["2026-12-23", 9.1]]));
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.exchangeRate).toBeCloseTo(910, 6));
    expect(result.current.failed).toBe(false);
    expect(result.current.exchangeRateDiff).toBe(10);
  });

  it("1시간 안엔 캐시(두 화면이 같이 열어도 한 번), 지나면 refreshIfStale로 다시 받음", async () => {
    const t0 = clock;
    fetchMock.mockResolvedValue(rates([["2026-12-22", 9], ["2026-12-23", 9.2]]));
    const { useExchangeRate } = load();
    const home = renderHook(() => useExchangeRate());
    const detail = renderHook(() => useExchangeRate()); // 받는 중 요청을 같이 기다림
    await waitFor(() => expect(home.result.current.exchangeRate).not.toBeNull());
    await waitFor(() => expect(detail.result.current.exchangeRate).not.toBeNull());
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // 캐시 안: 새로 연 화면은 첫 렌더부터 값이 있고 요청 없음
    const third = renderHook(() => useExchangeRate());
    expect(third.result.current.exchangeRate).toBeCloseTo(920, 6);
    act(() => home.result.current.refreshIfStale());
    await act(async () => {});
    expect(fetchMock).toHaveBeenCalledTimes(1);

    now.mockReturnValue(t0 + 60 * 60 * 1000);
    act(() => home.result.current.refreshIfStale());
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });
});
