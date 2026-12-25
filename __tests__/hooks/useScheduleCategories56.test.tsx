// 일정 줄 장소 종류 훅 useScheduleCategories — fetch 목으로 200·404·500·401·네트워크 실패, 5초 뒤 다시 시도(최대 3번),
// 같은 장소 중복 요청 없음, place_id 없음·숫자 id, 언마운트 뒤 재시도 없음.
// 모듈 캐시가 테스트끼리 남음 → 테스트마다 다른 place_id를 씀. 2026-12-25 오토파일럿 화면 테스트 56차
import { renderHook, act } from "@testing-library/react-native";
import { useScheduleCategories } from "@/screens/schedules/hooks/useScheduleCategories";
import type { Schedule } from "@/contexts/TripContext";

const fetchMock = jest.fn();
const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = (status: number) => ({ ok: false, status, json: async () => ({}) });
const sc = (id: number, place_id: string | number | null): Schedule => ({ id, trip_day_id: 1, place_id, activity: "a" }) as unknown as Schedule;

async function flush() {
  await act(async () => {});
  await act(async () => {});
}
async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
  await flush();
}

beforeEach(() => {
  jest.useFakeTimers();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});
afterEach(() => jest.useRealTimers());

test("200이면 장소 상세의 category를 돌려줌, 주소는 /places/:id", async () => {
  fetchMock.mockResolvedValue(ok({ category: "attraction" }));
  const s = sc(1, "p-ok");
  const { result } = renderHook(() => useScheduleCategories([s]));
  expect(result.current(s)).toBeNull(); // 받기 전
  await flush();
  expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/places\/p-ok$/));
  expect(result.current(s)).toBe("attraction");
});

test("category가 없는 응답이면 null, 다시 받지 않음", async () => {
  fetchMock.mockResolvedValue(ok({ name: "x" }));
  const s = sc(1, "p-nocat");
  const { result } = renderHook(() => useScheduleCategories([s]));
  await flush();
  expect(result.current(s)).toBeNull();
  await advance(6000);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test("404면 '종류 없음'으로 굳히고 다시 시도하지 않음", async () => {
  fetchMock.mockResolvedValue(fail(404));
  const s = sc(1, "p-404");
  renderHook(() => useScheduleCategories([s]));
  await flush();
  await advance(20000);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test("500이면 캐시에 넣지 않고 5초 뒤 다시 받음 → 성공하면 종류", async () => {
  fetchMock.mockResolvedValueOnce(fail(500)).mockResolvedValueOnce(ok({ category: "cafe" }));
  const s = sc(1, "p-500");
  const { result } = renderHook(() => useScheduleCategories([s]));
  await flush();
  expect(result.current(s)).toBeNull();
  await advance(4999);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  await advance(1);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(result.current(s)).toBe("cafe");
});

test("401도 404가 아니라서 다시 시도 대상", async () => {
  fetchMock.mockResolvedValueOnce(fail(401)).mockResolvedValueOnce(ok({ category: "food" }));
  const s = sc(1, "p-401");
  const { result } = renderHook(() => useScheduleCategories([s]));
  await flush();
  await advance(5000);
  expect(result.current(s)).toBe("food");
});

test("네트워크 실패가 계속되면 처음 + 3번까지만(모두 4번) 받음", async () => {
  fetchMock.mockRejectedValue(new Error("Network request failed"));
  const s = sc(1, "p-net");
  const { result } = renderHook(() => useScheduleCategories([s]));
  await flush();
  for (let i = 0; i < 5; i++) await advance(5000);
  expect(fetchMock).toHaveBeenCalledTimes(4);
  expect(result.current(s)).toBeNull();
});

test("같은 장소가 두 일정에 있어도 요청은 한 번, 숫자 place_id는 문자열로", async () => {
  fetchMock.mockResolvedValue(ok({ category: "shopping" }));
  const a = sc(1, 777001);
  const b = sc(2, "777001");
  const { result } = renderHook(() => useScheduleCategories([a, b]));
  await flush();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(result.current(a)).toBe("shopping");
  expect(result.current(b)).toBe("shopping");
});

test("place_id가 없거나 일정이 undefined면 요청 없이 null", async () => {
  const s = sc(1, null);
  const { result, rerender } = renderHook(({ list }: { list: Schedule[] | undefined }) => useScheduleCategories(list), {
    initialProps: { list: undefined as Schedule[] | undefined },
  });
  rerender({ list: [s] });
  await flush();
  expect(fetchMock).not.toHaveBeenCalled();
  expect(result.current(s)).toBeNull();
});

test("실패 뒤 다시 시도 전에 화면을 떠나면 더 받지 않음", async () => {
  fetchMock.mockResolvedValue(fail(503));
  const s = sc(1, "p-unmount");
  const { unmount } = renderHook(() => useScheduleCategories([s]));
  await flush();
  unmount();
  await advance(20000);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test("이미 받은 장소는 새 훅에서도 요청 없이 바로", async () => {
  fetchMock.mockResolvedValue(ok({ category: "attraction" }));
  const s = sc(1, "p-shared");
  const first = renderHook(() => useScheduleCategories([s]));
  await flush();
  first.unmount();
  fetchMock.mockClear();
  const { result } = renderHook(() => useScheduleCategories([s]));
  expect(result.current(s)).toBe("attraction");
  await flush();
  expect(fetchMock).not.toHaveBeenCalled();
});
