// 71차: 환율 훅(useExchangeRate) — 받기 전 빈 값, 변동폭(영업일 하나·반올림), 실패(res.ok·빈 rates·형식 깨짐),
// 다시 시도, 모듈 캐시(1시간 경계)·겹친 요청 묶기·refreshIfStale, 화면 떠난 뒤 무시 위주. 코드 동작은 바꾸지 않음.
import { renderHook, act } from "@testing-library/react-native";
import { useExchangeRate } from "@/screens/home/hooks/useExchangeRate";

let fetchMock: jest.Mock;
let errSpy: jest.SpyInstance;

const HOUR = 60 * 60 * 1000;
const res = (body: any, ok = true, status = ok ? 200 : 500) => ({ ok, status, json: jest.fn(async () => body) });
const rates = (map: Record<string, number>) => ({ rates: Object.fromEntries(Object.entries(map).map(([d, v]) => [d, { KRW: v }])) });

// 모듈 캐시(cached·inflight)는 내보내지 않음 → 테스트마다 시계를 10시간씩 옮겨 캐시를 지나게 하고,
// 끝나지 않는 요청은 afterEach에서 실패로 끝내 inflight를 비움(resetModules는 React가 둘이 돼서 못 씀)
let clock = Date.now();
let t0 = clock;
const hangers: Array<(e: any) => void> = [];
const hang = () => new Promise<any>((_r, j) => hangers.push(j));

beforeEach(() => {
  clock += 10 * HOUR;
  t0 = clock;
  jest.spyOn(Date, "now").mockImplementation(() => clock);
  fetchMock = jest.fn(async () => res(rates({ "2026-12-23": 9.1, "2026-12-24": 9.2 })));
  (global as any).fetch = fetchMock;
  errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(async () => {
  hangers.splice(0).forEach((j) => j(new Error("끝")));
  await act(async () => {});
  jest.restoreAllMocks();
});

const mount = async () => {
  const hook = renderHook(() => useExchangeRate());
  await act(async () => {});
  return hook;
};

describe("받기 전·성공", () => {
  it("받기 전엔 null·빈 history·실패 아님", () => {
    fetchMock.mockReturnValue(hang());
    const { result } = renderHook(() => useExchangeRate());
    expect(result.current.exchangeRate).toBeNull();
    expect(result.current.exchangeRateDiff).toBeNull();
    expect(result.current.history).toEqual([]);
    expect(result.current.failed).toBe(false);
  });

  it("100엔 기준으로 바꾸고 마지막 두 영업일 차이를 변동폭으로", async () => {
    const { result } = await mount();
    expect(result.current.exchangeRate).toBeCloseTo(920);
    expect(result.current.exchangeRateDiff).toBe(10);
    expect(result.current.failed).toBe(false);
  });

  it("frankfurter 7일 범위 주소로 JPY→KRW 요청", async () => {
    await mount();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toMatch(/^https:\/\/api\.frankfurter\.app\/\d{4}-\d{2}-\d{2}\.\.\?from=JPY&to=KRW$/);
  });

  it("날짜 순서가 섞여 와도 정렬해 최신을 고름, history는 오래된 순", async () => {
    fetchMock.mockResolvedValue(res(rates({ "2026-12-24": 9.3, "2026-12-20": 9.0, "2026-12-23": 9.1 })));
    const { result } = await mount();
    expect(result.current.exchangeRate).toBeCloseTo(930);
    expect(result.current.history.map((p) => p.date)).toEqual(["2026-12-20", "2026-12-23", "2026-12-24"]);
    expect(result.current.history[0].rate).toBeCloseTo(900);
  });

  it("영업일이 하나뿐이면 변동폭 null(0 아님)", async () => {
    fetchMock.mockResolvedValue(res(rates({ "2026-12-24": 9.2 })));
    const { result } = await mount();
    expect(result.current.exchangeRate).toBeCloseTo(920);
    expect(result.current.exchangeRateDiff).toBeNull();
    expect(result.current.history).toHaveLength(1);
  });

  it("변동폭은 100엔 기준 소수 둘째 자리 반올림(작은 변동이 0으로 사라지지 않음)", async () => {
    fetchMock.mockResolvedValue(res(rates({ "2026-12-23": 9.12345, "2026-12-24": 9.12456 })));
    const { result } = await mount();
    expect(result.current.exchangeRateDiff).toBe(0.11);
  });

});

describe("실패", () => {
  it("res.ok가 아니면 failed, 값은 비어 있음", async () => {
    fetchMock.mockResolvedValue(res({}, false, 503));
    const { result } = await mount();
    expect(result.current.failed).toBe(true);
    expect(result.current.exchangeRate).toBeNull();
    expect(errSpy).toHaveBeenCalled();
  });

  it("rates가 비면 failed", async () => {
    fetchMock.mockResolvedValue(res({ rates: {} }));
    const { result } = await mount();
    expect(result.current.failed).toBe(true);
  });

  it("rates 칸이 없으면 failed", async () => {
    fetchMock.mockResolvedValue(res({ message: "not found" }));
    const { result } = await mount();
    expect(result.current.failed).toBe(true);
  });

  it("최신 날짜에 KRW가 없으면(형식 깨짐) failed가 아니라 NaN이 들어감(의심점)", async () => {
    fetchMock.mockResolvedValue(res({ rates: { "2026-12-24": {} } }));
    const { result } = await mount();
    // KRW undefined * 100 = NaN → 예외 없이 NaN이 그대로 들어감
    expect(result.current.failed).toBe(false);
    expect(Number.isNaN(result.current.exchangeRate)).toBe(true);
  });

  it("날짜 값 자체가 null이면 예외 → failed", async () => {
    fetchMock.mockResolvedValue(res({ rates: { "2026-12-24": null } }));
    const { result } = await mount();
    expect(result.current.failed).toBe(true);
  });

  it("네트워크 예외면 failed", async () => {
    fetchMock.mockRejectedValue(new TypeError("Network request failed"));
    const { result } = await mount();
    expect(result.current.failed).toBe(true);
  });

  it("실패는 캐시하지 않음 — retry하면 다시 요청해 성공", async () => {
    fetchMock.mockRejectedValueOnce(new Error("x"));
    const { result } = await mount();
    expect(result.current.failed).toBe(true);
    await act(async () => result.current.retry());
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.current.failed).toBe(false);
    expect(result.current.exchangeRate).toBeCloseTo(920);
  });

  it("retry 중엔 failed를 먼저 내림", async () => {
    fetchMock.mockRejectedValueOnce(new Error("x"));
    const { result } = await mount();
    fetchMock.mockReturnValueOnce(hang());
    act(() => result.current.retry());
    expect(result.current.failed).toBe(false);
  });

  it("refreshIfStale은 캐시가 없으면(실패 뒤) 다시 요청", async () => {
    fetchMock.mockRejectedValueOnce(new Error("x"));
    const { result } = await mount();
    await act(async () => result.current.refreshIfStale());
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.current.failed).toBe(false);
  });
});

describe("캐시·겹친 요청", () => {
  it("성공 뒤 새로 마운트하면 첫 그림부터 캐시 값, 요청 없음", async () => {
    await mount();
    const second = renderHook(() => useExchangeRate());
    expect(second.result.current.exchangeRate).toBeCloseTo(920);
    expect(second.result.current.exchangeRateDiff).toBe(10);
    expect(second.result.current.history).toHaveLength(2);
    await act(async () => {});
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("두 화면이 동시에 마운트돼도 요청은 하나", async () => {
    let resolve!: (v: any) => void;
    fetchMock.mockReturnValue(new Promise((r) => (resolve = r)));
    const a = renderHook(() => useExchangeRate());
    const b = renderHook(() => useExchangeRate());
    await act(async () => resolve(res(rates({ "2026-12-24": 9.5 }))));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(a.result.current.exchangeRate).toBeCloseTo(950);
    expect(b.result.current.exchangeRate).toBeCloseTo(950);
  });

  it("캐시 안이면 refreshIfStale은 아무것도 안 함", async () => {
    const { result } = await mount();
    await act(async () => result.current.refreshIfStale());
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("받는 중이면 refreshIfStale은 새 요청을 안 냄", async () => {
    fetchMock.mockReturnValue(hang());
    const { result } = renderHook(() => useExchangeRate());
    await act(async () => result.current.refreshIfStale());
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retry는 캐시 안이면 요청 없이 캐시 값을 씀", async () => {
    const { result } = await mount();
    await act(async () => result.current.retry());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.current.exchangeRate).toBeCloseTo(920);
  });

  it("1시간 직전까지는 캐시, 딱 1시간이 지나면 refreshIfStale로 다시 받음", async () => {
    const { result } = await mount();
    clock = t0 + HOUR - 1;
    await act(async () => result.current.refreshIfStale());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fetchMock.mockResolvedValue(res(rates({ "2026-12-24": 9.2, "2026-12-25": 9.4 })));
    clock = t0 + HOUR;
    await act(async () => result.current.refreshIfStale());
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.current.exchangeRate).toBeCloseTo(940);
    expect(result.current.exchangeRateDiff).toBe(20);
  });

  it("캐시가 지난 뒤 새 마운트는 빈 값에서 시작해 다시 받음", async () => {
    await mount();
    clock = t0 + 2 * HOUR;
    fetchMock.mockReturnValue(hang());
    const second = renderHook(() => useExchangeRate());
    expect(second.result.current.exchangeRate).toBeNull();
    await act(async () => {});
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("새로 받다 실패하면 전에 보이던 값은 남고 failed=true", async () => {
    const { result } = await mount();
    clock = t0 + 2 * HOUR;
    fetchMock.mockRejectedValue(new Error("x"));
    await act(async () => result.current.refreshIfStale());
    expect(result.current.failed).toBe(true);
    expect(result.current.exchangeRate).toBeCloseTo(920);
  });
});

describe("화면 떠남", () => {
  it("받기 전에 언마운트되면 결과를 무시(경고·예외 없음)", async () => {
    let resolve!: (v: any) => void;
    fetchMock.mockReturnValue(new Promise((r) => (resolve = r)));
    const { unmount } = renderHook(() => useExchangeRate());
    unmount();
    await act(async () => resolve(res(rates({ "2026-12-24": 9.2 }))));
    // 결과는 모듈 캐시에는 들어가 다음 화면이 바로 씀
    const next = renderHook(() => useExchangeRate());
    expect(next.result.current.exchangeRate).toBeCloseTo(920);
  });

  it("언마운트 뒤 실패해도 failed를 바꾸지 않음(console.error는 남김)", async () => {
    let reject!: (e: any) => void;
    fetchMock.mockReturnValue(new Promise((_r, j) => (reject = j)));
    const { result, unmount } = renderHook(() => useExchangeRate());
    unmount();
    await act(async () => reject(new Error("x")));
    expect(result.current.failed).toBe(false);
    expect(errSpy).toHaveBeenCalled();
  });
});
