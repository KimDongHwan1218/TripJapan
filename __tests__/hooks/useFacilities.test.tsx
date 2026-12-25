// 편의시설 목록 훅 useFacilities(종류 + 지도 가운데 → /places/facilities) — FacilityScreen 테스트는 화면을 통째로 보고,
// 27차는 useFacilityKinds만 직접 봤음. 목록 훅을 직접 부른 테스트는 master와 tests-screens-1~32 어디에도 없었음.
// 종류·가운데 없으면 안 받음, 300ms 디바운스(지도 끌기 중 요청 한 번), 500·401·네트워크 실패 → error, 다시 시도, 받기 시작하면 이전 실패를 지움,
// 캐시(종류|좌표 소수 3자리|반경) 즉시 표시·실패 지움, 종류 바꾸면 목록 비움, 언마운트 뒤 응답 무시.
// 모듈 캐시가 테스트끼리 남음 → 테스트마다 다른 종류 key를 씀. 테스트 33차(2026-12-25 오토파일럿)
import { renderHook, act } from "@testing-library/react-native";
import { useFacilities, type Facility, type MapCenter } from "@/screens/search/hooks/useFacilities";

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = (status: number) => ({ ok: false, status, json: async () => ({ error: "x" }) });
const fetchMock = jest.fn();
const row = (id: number, name: string): Facility => ({
  id, name, name_ko: name, address: "도쿄도", description: "", latitude: 35.68, longitude: 139.76, distance_m: id * 100,
});
const TOKYO: MapCenter = { lat: 35.681236, lng: 139.767125, radius: 1000 };

// 디바운스(300ms) 넘기고 fetch → json → setState까지 흘려보냄
async function flush(ms = 300) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
  await act(async () => {});
}

beforeEach(() => {
  jest.useFakeTimers();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test("종류가 null이거나 가운데가 null이면 요청하지 않고 빈 목록·로딩 아님", async () => {
  const { result, rerender } = renderHook(({ k, c }: { k: string | null; c: MapCenter | null }) => useFacilities(k, c), {
    initialProps: { k: null as string | null, c: TOKYO as MapCenter | null },
  });
  await flush(1000);
  rerender({ k: "locker-none", c: null });
  await flush(1000);
  expect(fetchMock).not.toHaveBeenCalled();
  expect(result.current).toMatchObject({ items: [], loading: false, error: false });
});

test("300ms 디바운스 뒤 한 번 받아 목록, 주소에 종류·좌표·반경", async () => {
  fetchMock.mockResolvedValueOnce(ok([row(1, "도쿄역 코인락커")]));
  const { result } = renderHook(() => useFacilities("locker-a", TOKYO));
  expect(result.current.loading).toBe(true);
  await act(async () => {
    jest.advanceTimersByTime(299);
  });
  expect(fetchMock).not.toHaveBeenCalled();
  await flush(1);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/places/facilities?kind=locker-a&lat=35.681236&lng=139.767125&radius=1000");
  expect(result.current.items.map((f) => f.name)).toEqual(["도쿄역 코인락커"]);
  expect(result.current.loading).toBe(false);
  expect(result.current.error).toBe(false);
});

test("지도를 계속 움직이면(300ms 안에 가운데가 바뀜) 마지막 가운데로 한 번만 받음", async () => {
  fetchMock.mockResolvedValue(ok([row(2, "충전 스폿")]));
  const { rerender } = renderHook(({ c }: { c: MapCenter }) => useFacilities("charging-drag", c), { initialProps: { c: TOKYO } });
  await act(async () => {
    jest.advanceTimersByTime(200);
  });
  rerender({ c: { ...TOKYO, lat: 35.69 } });
  await act(async () => {
    jest.advanceTimersByTime(200);
  });
  rerender({ c: { ...TOKYO, lat: 35.7 } });
  await flush(300);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock.mock.calls[0][0]).toContain("lat=35.7&");
});

test.each([
  ["500", () => Promise.resolve(fail(500))],
  ["401", () => Promise.resolve(fail(401))],
  ["네트워크 오류", () => Promise.reject(new TypeError("Network request failed"))],
])("%s면 error=true·로딩 끝·목록 비어 있음", async (_name, impl) => {
  fetchMock.mockImplementationOnce(impl);
  const { result } = renderHook(() => useFacilities(`locker-fail-${_name}`, TOKYO));
  await flush();
  expect(result.current).toMatchObject({ items: [], loading: false, error: true });
});

test("다시 시도: 실패 → retry → 받기 시작하자마자 error가 풀리고(로딩 중) → 성공하면 목록", async () => {
  fetchMock.mockResolvedValueOnce(fail(500));
  const { result } = renderHook(() => useFacilities("locker-retry", TOKYO));
  await flush();
  expect(result.current.error).toBe(true);

  fetchMock.mockResolvedValueOnce(ok([row(3, "신주쿠 락커")]));
  act(() => result.current.retry());
  expect(result.current.error).toBe(false);
  expect(result.current.loading).toBe(true);
  await flush();
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(result.current.items.map((f) => f.name)).toEqual(["신주쿠 락커"]);
});

test("다시 시도도 실패하면 다시 error", async () => {
  fetchMock.mockResolvedValue(fail(500));
  const { result } = renderHook(() => useFacilities("locker-retry-fail", TOKYO));
  await flush();
  act(() => result.current.retry());
  await flush();
  expect(result.current.error).toBe(true);
  expect(result.current.loading).toBe(false);
});

test("같은 종류·좌표(소수 3자리 같음)·반경이면 캐시에서 바로(요청·디바운스 없음)", async () => {
  fetchMock.mockResolvedValueOnce(ok([row(4, "우에노 락커")]));
  const first = renderHook(() => useFacilities("locker-cache", TOKYO));
  await flush();
  first.unmount();

  const near = { ...TOKYO, lat: 35.6814, lng: 139.7672 }; // toFixed(3)가 같음
  const { result } = renderHook(() => useFacilities("locker-cache", near));
  expect(result.current.items.map((f) => f.name)).toEqual(["우에노 락커"]);
  expect(result.current.loading).toBe(false);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test("반경이 다르면 캐시를 쓰지 않고 새로 받음", async () => {
  fetchMock.mockResolvedValue(ok([row(5, "A")]));
  const { rerender } = renderHook(({ c }: { c: MapCenter }) => useFacilities("locker-radius", c), { initialProps: { c: TOKYO } });
  await flush();
  rerender({ c: { ...TOKYO, radius: 3000 } });
  await flush();
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(fetchMock.mock.calls[1][0]).toContain("radius=3000");
});

test("실패 뒤 캐시된 곳으로 옮기면 error가 풀리고 캐시 목록", async () => {
  const OSAKA: MapCenter = { lat: 34.7025, lng: 135.4959, radius: 1000 };
  fetchMock.mockResolvedValueOnce(ok([row(6, "오사카역 락커")]));
  const { result, rerender } = renderHook(({ c }: { c: MapCenter }) => useFacilities("locker-recover", c), { initialProps: { c: OSAKA } });
  await flush();
  fetchMock.mockResolvedValueOnce(fail(500));
  rerender({ c: TOKYO });
  await flush();
  expect(result.current.error).toBe(true);
  rerender({ c: { ...OSAKA } });
  await act(async () => {});
  expect(result.current.error).toBe(false);
  expect(result.current.items.map((f) => f.name)).toEqual(["오사카역 락커"]);
});

test("종류를 바꾸면 이전 종류 목록을 바로 비우고 새 종류로 받음", async () => {
  fetchMock.mockResolvedValueOnce(ok([row(7, "락커 1")]));
  const { result, rerender } = renderHook(({ k }: { k: string }) => useFacilities(k, TOKYO), { initialProps: { k: "locker-switch" } });
  await flush();
  expect(result.current.items).toHaveLength(1);

  fetchMock.mockResolvedValueOnce(ok([row(8, "충전 1"), row(9, "충전 2")]));
  rerender({ k: "charging-switch" });
  expect(result.current.items).toEqual([]);
  expect(result.current.loading).toBe(true);
  await flush();
  expect(fetchMock.mock.calls[1][0]).toContain("kind=charging-switch");
  expect(result.current.items.map((f) => f.name)).toEqual(["충전 1", "충전 2"]);
});

test("디바운스 중에 언마운트하면 요청하지 않음", async () => {
  const { unmount } = renderHook(() => useFacilities("locker-unmount", TOKYO));
  unmount();
  await flush(1000);
  expect(fetchMock).not.toHaveBeenCalled();
});

test("응답이 오기 전에 가운데가 바뀌면 늦게 온 옛 응답은 목록을 덮지 않음", async () => {
  let resolveOld!: (v: unknown) => void;
  fetchMock.mockImplementationOnce(() => new Promise((r) => (resolveOld = r)));
  fetchMock.mockResolvedValueOnce(ok([row(10, "새 위치 락커")]));
  const { result, rerender } = renderHook(({ c }: { c: MapCenter }) => useFacilities("locker-race", c), { initialProps: { c: TOKYO } });
  await flush();
  rerender({ c: { ...TOKYO, lat: 35.71 } });
  await flush();
  expect(result.current.items.map((f) => f.name)).toEqual(["새 위치 락커"]);
  await act(async () => {
    resolveOld(ok([row(11, "옛 위치 락커")]));
  });
  expect(result.current.items.map((f) => f.name)).toEqual(["새 위치 락커"]);
});
