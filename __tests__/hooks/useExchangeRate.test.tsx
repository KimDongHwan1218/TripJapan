// 환율 훅(screens/home/hooks/useExchangeRate) — Frankfurter fetch 목으로: 100엔 기준 환율·마지막 두 영업일 변동폭·7일 추이,
// 500·빈 응답이면 failed → retry로 다시, 1시간 캐시 안이면 다시 요청하지 않음.
// 모듈 캐시(1시간)가 테스트끼리 섞이지 않게 테스트마다 시계를 2시간씩 앞으로. 2026-12-25 오토파일럿(tests-screens-58)
import { renderHook, waitFor, act } from "@testing-library/react-native";
import { useExchangeRate } from "@/screens/home/hooks/useExchangeRate";

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const rates = {
  rates: {
    "2026-12-22": { KRW: 9.1 },
    "2026-12-23": { KRW: 9.2 },
    "2026-12-24": { KRW: 9.25 },
  },
};

let fetchMock: jest.Mock;
let now = Date.parse("2026-12-25T03:00:00Z");
beforeEach(() => {
  now += 2 * 60 * 60 * 1000;
  jest.spyOn(Date, "now").mockImplementation(() => now);
  jest.spyOn(console, "error").mockImplementation(() => {});
  fetchMock = jest.fn();
  (globalThis as any).fetch = fetchMock;
});
afterEach(() => jest.restoreAllMocks());

test("받으면 100엔 기준 환율·전 영업일 대비 변동폭·오래된 순 추이", async () => {
  fetchMock.mockResolvedValue(ok(rates));
  const { result } = renderHook(() => useExchangeRate());
  await waitFor(() => expect(result.current.exchangeRate).toBeCloseTo(925));
  expect(result.current.exchangeRateDiff).toBeCloseTo(5);
  expect(result.current.history.map((h) => h.date)).toEqual(["2026-12-22", "2026-12-23", "2026-12-24"]);
  expect(result.current.failed).toBe(false);
  expect(fetchMock.mock.calls[0][0]).toMatch(/^https:\/\/api\.frankfurter\.app\/\d{4}-\d{2}-\d{2}\.\.\?from=JPY&to=KRW$/);
});

test("영업일이 하루뿐이면 변동폭은 null", async () => {
  fetchMock.mockResolvedValue(ok({ rates: { "2026-12-24": { KRW: 9 } } }));
  const { result } = renderHook(() => useExchangeRate());
  await waitFor(() => expect(result.current.exchangeRate).toBeCloseTo(900));
  expect(result.current.exchangeRateDiff).toBeNull();
});

test("500이면 failed, retry → 성공하면 풀림", async () => {
  fetchMock.mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({}) }).mockResolvedValueOnce(ok(rates));
  const { result } = renderHook(() => useExchangeRate());
  await waitFor(() => expect(result.current.failed).toBe(true));
  expect(result.current.exchangeRate).toBeNull();
  act(() => result.current.retry());
  await waitFor(() => expect(result.current.exchangeRate).toBeCloseTo(925));
  expect(result.current.failed).toBe(false);
});

test("환율이 비어 오면 failed", async () => {
  fetchMock.mockResolvedValue(ok({ rates: {} }));
  const { result } = renderHook(() => useExchangeRate());
  await waitFor(() => expect(result.current.failed).toBe(true));
});

test("네트워크 오류면 failed", async () => {
  fetchMock.mockRejectedValue(new Error("Network request failed"));
  const { result } = renderHook(() => useExchangeRate());
  await waitFor(() => expect(result.current.failed).toBe(true));
});

test("캐시 안이면 두 번째 훅은 첫 렌더부터 값, 요청 없음 · refreshIfStale도 요청 안 함", async () => {
  fetchMock.mockResolvedValue(ok(rates));
  const first = renderHook(() => useExchangeRate());
  await waitFor(() => expect(first.result.current.exchangeRate).toBeCloseTo(925));
  const second = renderHook(() => useExchangeRate());
  expect(second.result.current.exchangeRate).toBeCloseTo(925);
  act(() => second.result.current.refreshIfStale());
  await waitFor(() => expect(second.result.current.history).toHaveLength(3));
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test("캐시가 지나면 refreshIfStale이 다시 받음", async () => {
  fetchMock.mockResolvedValue(ok(rates));
  const { result } = renderHook(() => useExchangeRate());
  await waitFor(() => expect(result.current.exchangeRate).toBeCloseTo(925));
  now += 61 * 60 * 1000;
  act(() => result.current.refreshIfStale());
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
});
