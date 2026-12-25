// useScheduleCategories — 일정 줄 둘째 줄의 장소 종류(place_id → /places/:id의 category).
// 받은 건 모듈 캐시(다시 안 받음) / 404만 '종류 없음'으로 굳힘 / 5xx·네트워크 실패는 5초 뒤 다시(최대 3번) /
// place_id 없는 일정은 null / 같은 장소는 한 번만. 2026-12-24 오토파일럿(tests-screens-16)
import { renderHook, act, waitFor } from "@testing-library/react-native";
import type { Schedule } from "@/contexts/TripContext";

import { useScheduleCategories } from "@/screens/schedules/hooks/useScheduleCategories";
let calls: string[];
// 모듈 캐시는 테스트끼리 공유됨(isolateModules는 React를 두 벌 불러 훅이 깨짐) → 테스트마다 다른 장소 id
let T = 0;
const pid = (x: string) => `t${T}-${x}`;
let respond: (url: string) => Promise<unknown>;

beforeEach(() => {
  jest.useRealTimers();
  T++;
  calls = [];
  (global as any).fetch = jest.fn((url: string) => {
    calls.push(url);
    return respond(url);
  });
});

const ok = (body: unknown) => Promise.resolve({ ok: true, status: 200, json: async () => body });
const fail = (status: number) => Promise.resolve({ ok: false, status, json: async () => ({}) });
const sch = (id: number, place_id: string | null) => ({ id, place_id, trip_day_id: 1, activity: "a", time: null, notes: null, place_name: null }) as unknown as Schedule;

it("장소마다 한 번 받아 종류를 돌려주고, place_id 없는 일정은 null", async () => {
  respond = (url) => ok({ category: url.endsWith("/" + pid("p1")) ? "attraction" : "restaurant" });
  const list = [sch(1, pid("p1")), sch(2, pid("p2")), sch(3, pid("p1")), sch(4, null)];
  const { result } = renderHook(() => useScheduleCategories(list));
  await waitFor(() => expect(result.current(list[0])).toBe("attraction"));
  expect(result.current(list[1])).toBe("restaurant");
  expect(result.current(list[2])).toBe("attraction");
  expect(result.current(list[3])).toBeNull();
  expect(calls.sort()).toEqual([`https://api.test/places/${pid("p1")}`, `https://api.test/places/${pid("p2")}`]);
});

it("한 번 받은 장소는 다른 화면(새 훅)에서도 다시 묻지 않는다", async () => {
  respond = () => ok({ category: "cafe" });
  const list = [sch(1, pid("p1"))];
  const a = renderHook(() => useScheduleCategories(list));
  await waitFor(() => expect(a.result.current(list[0])).toBe("cafe"));
  a.unmount();
  const b = renderHook(() => useScheduleCategories(list));
  expect(b.result.current(list[0])).toBe("cafe");
  expect(calls).toHaveLength(1);
});

it("404는 '종류 없음'으로 굳혀 다시 묻지 않는다", async () => {
  jest.useFakeTimers();
  respond = () => fail(404);
  const list = [sch(1, pid("gone"))];
  const { result } = renderHook(() => useScheduleCategories(list));
  await act(async () => {});
  expect(result.current(list[0])).toBeNull();
  await act(async () => {
    jest.advanceTimersByTime(20000);
  });
  expect(calls).toHaveLength(1);
});

it("500이면 5초 뒤 다시 묻고, 성공하면 종류가 보인다", async () => {
  jest.useFakeTimers();
  let n = 0;
  respond = () => (++n === 1 ? fail(500) : ok({ category: "shopping" }));
  const list = [sch(1, pid("p1"))];
  const { result } = renderHook(() => useScheduleCategories(list));
  await act(async () => {});
  expect(result.current(list[0])).toBeNull();
  expect(calls).toHaveLength(1);
  await act(async () => {
    jest.advanceTimersByTime(5000);
  });
  await act(async () => {});
  expect(calls).toHaveLength(2);
  expect(result.current(list[0])).toBe("shopping");
});

it("네트워크 실패가 계속되면 최대 3번만 더 묻는다", async () => {
  jest.useFakeTimers();
  respond = () => Promise.reject(new TypeError("Network request failed"));
  const list = [sch(1, pid("p1"))];
  renderHook(() => useScheduleCategories(list));
  for (let i = 0; i < 6; i++) {
    await act(async () => {});
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
  }
  expect(calls).toHaveLength(4); // 처음 1번 + 다시 3번
});

it("다시 시도를 다 쓴 뒤 새 장소가 추가되면, 그 장소는 실패해도 다시 시도 기회가 있다", async () => {
  jest.useFakeTimers();
  // p1은 계속 네트워크 실패, p2는 처음 한 번 500 뒤 성공
  let p2 = 0;
  respond = (url) => (url.endsWith("/" + pid("p1")) ? Promise.reject(new TypeError("x")) : ++p2 === 1 ? fail(500) : ok({ category: "cafe" }));
  const { result, rerender } = renderHook(({ l }: { l: Schedule[] }) => useScheduleCategories(l), { initialProps: { l: [sch(1, pid("p1"))] } });
  for (let i = 0; i < 5; i++) {
    await act(async () => {});
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
  }
  const list = [sch(1, pid("p1")), sch(2, pid("p2"))];
  rerender({ l: list });
  for (let i = 0; i < 3; i++) {
    await act(async () => {});
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
  }
  expect(result.current(list[1])).toBe("cafe");
});

it("언마운트 뒤엔 예약된 다시 시도를 하지 않는다", async () => {
  jest.useFakeTimers();
  respond = () => fail(503);
  const list = [sch(1, pid("p1"))];
  const { unmount } = renderHook(() => useScheduleCategories(list));
  await act(async () => {});
  unmount();
  await act(async () => {
    jest.advanceTimersByTime(20000);
  });
  expect(calls).toHaveLength(1);
});
