// useRouteInfo — 일정 지도 경로·구간 시간(구글 Directions).
// 도보는 waypoints로 한 번 / 대중교통은 구간마다(실패 구간은 "-") / 폴리라인 디코드 / 같은 좌표·모드는 캐시 /
// 상태 OK가 아니거나 네트워크 실패면 null / 좌표가 바뀐 뒤 늦게 온 옛 응답은 화면에 안 씀(2026-12-02 코드 리뷰).
// 2026-12-24 오토파일럿(tests-screens-16)
import { renderHook, act, waitFor } from "@testing-library/react-native";
import { useRouteInfo, type TravelMode } from "@/hooks/useRouteInfo";

jest.mock("expo-constants", () => ({ __esModule: true, default: { expoConfig: { extra: { MAPS_PLATFORM_API_KEY: "KEY" } } } }));

// 구글 문서 예제: (38.5,-120.2) (40.7,-120.95) (43.252,-126.453)
const POLY = "_p~iF~ps|U_ulLnnqC_mqNvxq`@";
const DECODED = [
  { latitude: 38.5, longitude: -120.2 },
  { latitude: 40.7, longitude: -120.95 },
  { latitude: 43.252, longitude: -126.453 },
];

let calls: string[];
let respond: (url: string) => Promise<unknown>;
// 모듈 캐시가 테스트끼리 공유됨 → 테스트마다 다른 좌표
let T = 0;
const pts = (n: number) => Array.from({ length: n }, (_, i) => ({ latitude: 35 + T / 100, longitude: 135 + i / 100 }));

beforeEach(() => {
  T++;
  calls = [];
  (global as any).fetch = jest.fn((url: string) => {
    calls.push(url);
    return respond(url);
  });
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const json = (body: unknown) => Promise.resolve({ ok: true, json: async () => body });
const leg = (d: string, t: string) => ({ distance: { text: d }, duration: { text: t } });

it("좌표가 2개 미만이면 묻지 않고 null", () => {
  respond = () => json({});
  const { result } = renderHook(() => useRouteInfo(pts(1)));
  expect(result.current).toBeNull();
  expect(calls).toHaveLength(0);
});

it("도보는 중간 지점을 waypoints로 한 번에 묻고 구간·경로를 돌려준다", async () => {
  respond = () => json({ status: "OK", routes: [{ legs: [leg("1.2 km", "15분"), leg("300 m", "4분")], overview_polyline: { points: POLY } }] });
  const c = pts(3);
  const { result } = renderHook(() => useRouteInfo(c, "walking"));
  await waitFor(() => expect(result.current).not.toBeNull());
  expect(calls).toHaveLength(1);
  expect(calls[0]).toContain("mode=walking");
  expect(calls[0]).toContain(`waypoints=${c[1].latitude},${c[1].longitude}`);
  expect(calls[0]).toContain("language=ko");
  expect(result.current!.segments).toEqual([
    { distance: "1.2 km", duration: "15분" },
    { distance: "300 m", duration: "4분" },
  ]);
  expect(result.current!.polylinePoints).toEqual(DECODED);
});

it("같은 좌표·모드를 다시 열면 캐시로 바로 보이고 다시 묻지 않는다", async () => {
  respond = () => json({ status: "OK", routes: [{ legs: [leg("1 km", "12분")], overview_polyline: { points: POLY } }] });
  const c = pts(2);
  const a = renderHook(() => useRouteInfo(c));
  await waitFor(() => expect(a.result.current).not.toBeNull());
  a.unmount();
  const b = renderHook(() => useRouteInfo(pts(2)));
  await waitFor(() => expect(b.result.current?.segments).toEqual([{ distance: "1 km", duration: "12분" }]));
  expect(calls).toHaveLength(1);
});

it("모드가 다르면 캐시를 따로 쓴다", async () => {
  respond = () => json({ status: "OK", routes: [{ legs: [leg("1 km", "12분")], overview_polyline: { points: POLY } }] });
  const c = pts(2);
  const { result, rerender } = renderHook(({ m }: { m: TravelMode }) => useRouteInfo(c, m), { initialProps: { m: "walking" as TravelMode } });
  await waitFor(() => expect(result.current).not.toBeNull());
  rerender({ m: "transit" });
  await waitFor(() => expect(calls).toHaveLength(2));
  expect(calls[1]).toContain("mode=transit");
  expect(calls[1]).toContain("departure_time=");
});

it("도보 응답이 OK가 아니면(ZERO_RESULTS) null이고 캐시하지 않는다", async () => {
  respond = () => json({ status: "ZERO_RESULTS", routes: [] });
  const c = pts(2);
  const a = renderHook(() => useRouteInfo(c));
  await act(async () => {});
  expect(a.result.current).toBeNull();
  a.unmount();
  renderHook(() => useRouteInfo(pts(2)));
  await act(async () => {});
  expect(calls).toHaveLength(2);
});

it("네트워크 실패면 null", async () => {
  respond = () => Promise.reject(new TypeError("Network request failed"));
  const { result } = renderHook(() => useRouteInfo(pts(2)));
  await act(async () => {});
  expect(result.current).toBeNull();
});

it("대중교통은 구간마다 묻고, 실패한 구간만 '-'로 채운다(구간 수 = 일정 수 - 1 유지)", async () => {
  const c = pts(3);
  respond = (url) =>
    url.includes(`origin=${c[0].latitude},${c[0].longitude}&destination`)
      ? json({ status: "OK", routes: [{ legs: [leg("5 km", "20분")], overview_polyline: { points: POLY } }] })
      : json({ status: "ZERO_RESULTS", routes: [] });
  const { result } = renderHook(() => useRouteInfo(c, "transit"));
  await waitFor(() => expect(result.current).not.toBeNull());
  expect(calls).toHaveLength(2);
  expect(calls.every((u) => !u.includes("waypoints"))).toBe(true);
  expect(result.current!.segments).toEqual([
    { distance: "5 km", duration: "20분" },
    { distance: "-", duration: "-" },
  ]);
  expect(result.current!.polylinePoints).toEqual(DECODED);
});

it("좌표가 바뀌면 이전 경로를 바로 비우고, 늦게 온 옛 응답은 새 화면을 덮지 않는다", async () => {
  const resolvers: ((v: unknown) => void)[] = [];
  respond = () => new Promise((r) => resolvers.push(r));
  const day1 = pts(2);
  const day2 = pts(2).map((p) => ({ ...p, latitude: p.latitude + 1 }));
  const { result, rerender } = renderHook(({ c }: { c: { latitude: number; longitude: number }[] }) => useRouteInfo(c), { initialProps: { c: day1 } });
  rerender({ c: day2 });
  // day2 응답 먼저, day1 응답이 나중에 옴
  await act(async () => {
    resolvers[1]({ ok: true, json: async () => ({ status: "OK", routes: [{ legs: [leg("2 km", "25분")], overview_polyline: { points: POLY } }] }) });
  });
  await waitFor(() => expect(result.current?.segments[0].duration).toBe("25분"));
  await act(async () => {
    resolvers[0]({ ok: true, json: async () => ({ status: "OK", routes: [{ legs: [leg("9 km", "99분")], overview_polyline: { points: POLY } }] }) });
  });
  expect(result.current?.segments[0].duration).toBe("25분");
});
