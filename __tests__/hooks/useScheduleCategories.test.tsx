// 일정 줄의 장소 종류 훅 — 장소마다 한 번만 받기, 404는 '종류 없음'으로 굳히고 5xx·네트워크 실패는 5초 뒤 다시(최대 3번)
// 테스트 23차: 테스트가 없던 곳
import { renderHook, waitFor, act } from "@testing-library/react-native";
import { useScheduleCategories } from "@/screens/schedules/hooks/useScheduleCategories";

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const status = (s: number) => ({ ok: false, status: s, json: async () => ({}) });
const sch = (place_id: string | number | null, id = Math.random()) => ({ id, place_id }) as any;

// 훅의 모듈 캐시(Map)가 테스트 사이에 이어지므로 테스트마다 다른 place_id를 씀
afterEach(() => jest.useRealTimers());

it("장소마다 한 번씩 받아 종류를 돌려준다(같은 장소 두 줄이어도 한 번)", async () => {
  (global as any).fetch = jest.fn(async (url: string) => ok({ category: url.endsWith("/1") ? "attraction" : "restaurant" }));
  const list = [sch(1), sch(1), sch("2"), sch(null)];
  const { result } = renderHook(() => useScheduleCategories(list));
  await waitFor(() => expect(result.current(list[0])).toBe("attraction"));
  expect(result.current(list[2])).toBe("restaurant");
  expect(result.current(list[3])).toBeNull();
  expect((global as any).fetch).toHaveBeenCalledTimes(2);
  expect((global as any).fetch).toHaveBeenCalledWith("https://api.test/places/1");
});

it("받은 장소는 다시 그려도(다른 화면에서도) 다시 묻지 않는다", async () => {
  (global as any).fetch = jest.fn(async () => ok({ category: "cafe" }));
  const list = [sch(5)];
  const a = renderHook(() => useScheduleCategories(list));
  await waitFor(() => expect(a.result.current(list[0])).toBe("cafe"));
  const b = renderHook(() => useScheduleCategories([sch(5)]));
  expect(b.result.current(list[0])).toBe("cafe");
  expect((global as any).fetch).toHaveBeenCalledTimes(1);
});

it("404면 종류 없음(null)으로 굳히고 다시 묻지 않는다", async () => {
  jest.useFakeTimers();
  (global as any).fetch = jest.fn(async () => status(404));
  const list = [sch(9)];
  const { result } = renderHook(() => useScheduleCategories(list));
  await act(async () => {});
  expect(result.current(list[0])).toBeNull();
  await act(async () => {
    jest.advanceTimersByTime(20000);
  });
  expect((global as any).fetch).toHaveBeenCalledTimes(1);
});

it("500이면 캐시하지 않고 5초 뒤 다시 받아 채운다", async () => {
  jest.useFakeTimers();
  (global as any).fetch = jest.fn().mockResolvedValueOnce(status(500)).mockResolvedValue(ok({ category: "shopping" }));
  const list = [sch(3)];
  const { result } = renderHook(() => useScheduleCategories(list));
  await act(async () => {});
  expect(result.current(list[0])).toBeNull();
  await act(async () => {
    jest.advanceTimersByTime(5000);
  });
  await act(async () => {});
  expect((global as any).fetch).toHaveBeenCalledTimes(2);
  expect(result.current(list[0])).toBe("shopping");
});

it("네트워크가 계속 실패하면 처음 + 3번까지만 다시 시도한다", async () => {
  jest.useFakeTimers();
  (global as any).fetch = jest.fn(async () => {
    throw new Error("offline");
  });
  const list = [sch(4)];
  renderHook(() => useScheduleCategories(list));
  for (let i = 0; i < 6; i++) {
    await act(async () => {});
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
  }
  expect((global as any).fetch).toHaveBeenCalledTimes(4);
});

it("일정이 없거나 place_id가 없으면 요청하지 않는다", () => {
  (global as any).fetch = jest.fn();
  renderHook(() => useScheduleCategories(undefined));
  renderHook(() => useScheduleCategories([sch(null)]));
  expect((global as any).fetch).not.toHaveBeenCalled();
});
