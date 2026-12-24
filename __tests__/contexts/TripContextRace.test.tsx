// TripContext 경주·재시도 경로 — 기존 TripContext.test.tsx가 안 다룬 곳:
// 여행 복사, 늦게 온 옛 목록·옛 상세 버리기(만들기·일정 추가·지우기 뒤), 조용히 받기 실패 후 resyncIfFailed,
// 401인데 토큰이 이미 바뀐 경우 바로 다시 받기, 쓰기 401 → 갱신 후 재시도, setActiveTripById.
// 2026-12-24 오토파일럿(tests-screens-17). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { renderHook, act, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import { TripProvider, useTrip, type Trip, type Schedule } from "@/contexts/TripContext";

jest.mock("axios");
const ax = axios as jest.Mocked<typeof axios>;

type AuthMock = { user: { id: string } | null; accessToken: string | null; refreshAccessToken: jest.Mock };
let mockAuth: AuthMock;
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => mockAuth }));

const API = "https://api.test";
const CACHE_KEY = "@trip_cache_v1:u1";
const tripA: Trip = { id: 1, city: "tokyo" as Trip["city"], start_date: "2099-03-01", end_date: "2099-03-03" };
const tripB: Trip = { id: 2, city: "osaka" as Trip["city"], start_date: "2099-05-01", end_date: "2099-05-02" };
const tripC: Trip = { id: 5, city: "kyoto" as Trip["city"], start_date: "2098-01-01", end_date: "2098-01-02" };
const sched = (id: number, sort_order: number | null = id): Schedule => ({
  id,
  trip_day_id: 10,
  activity: `일정${id}`,
  notes: null,
  time: "10:00",
  place_name: "",
  latitude: null,
  longitude: null,
  place_id: null,
  sort_order,
});
const full = (trip: Trip, schedules: Schedule[] = []) => ({
  data: { trip, trip_days: [{ id: 10, trip_id: trip.id, date: trip.start_date }], schedules },
});
const httpError = (status?: number) =>
  Object.assign(new Error(`HTTP ${status}`), status ? { response: { status } } : {});

// 손으로 끝내는 응답(잠든 서버 흉내)
function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

let routes: Record<string, () => unknown>;
const wrapper = ({ children }: { children: React.ReactNode }) => <TripProvider>{children}</TripProvider>;
const setup = () => renderHook(() => useTrip(), { wrapper });
const getCalls = () => ax.get.mock.calls.map(([url]) => String(url).replace(API, ""));

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  mockAuth = { user: { id: "u1" }, accessToken: "tok", refreshAccessToken: jest.fn(async () => null) };
  routes = {
    "/trips": () => ({ data: [tripA, tripB] }),
    "/trips/1/full": () => full(tripA, [sched(100, 0)]),
    "/trips/2/full": () => full(tripB),
  };
  ax.get.mockImplementation(async (url: string) => {
    const route = routes[url.replace(API, "")];
    if (!route) throw httpError(404);
    return route();
  });
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

it("copyTrip: Bearer로 POST /trips/:id/copy, 목록에 넣고 새 여행 상세(복사된 일정)까지 받음", async () => {
  const { result } = setup();
  await waitFor(() => expect(result.current.activeTrip?.id).toBe(1));
  routes["/trips/5/full"] = () => full(tripC, [sched(500)]);
  ax.post.mockResolvedValueOnce({ data: { trip: tripC } });
  await act(async () => {
    await result.current.copyTrip(3, "2098-01-01");
  });
  expect(ax.post).toHaveBeenCalledWith(`${API}/trips/3/copy`, { start_date: "2098-01-01" }, { headers: { Authorization: "Bearer tok" } });
  expect(result.current.trips.map((t) => t.id)).toEqual([1, 2, 5]);
  expect(result.current.activeTrip?.id).toBe(5);
  expect(result.current.schedules.map((s) => s.id)).toEqual([500]);
});

it("setActiveTripById: 고른 여행 상세를 받아 보던 여행으로", async () => {
  const { result } = setup();
  await waitFor(() => expect(result.current.activeTrip?.id).toBe(1));
  await act(async () => {
    await result.current.setActiveTripById(2);
  });
  expect(result.current.activeTrip?.id).toBe(2);
  expect(result.current.activeTripState.status).toBe("success");
});

it("목록 요청 중에 여행을 만들면, 늦게 온 옛 목록이 새 여행을 지우거나 보던 여행을 바꾸지 않음", async () => {
  const list = deferred<{ data: Trip[] }>();
  routes["/trips"] = () => list.promise;
  const { result } = setup();
  await act(async () => {});
  ax.post.mockResolvedValueOnce({ data: { trip: tripC, trip_days: [{ id: 50, trip_id: 5, date: tripC.start_date }] } });
  await act(async () => {
    await result.current.createTrip({ city: tripC.city, start_date: tripC.start_date, end_date: tripC.end_date });
  });
  await act(async () => {
    list.resolve({ data: [tripA, tripB] });
  });
  expect(result.current.trips.map((t) => t.id)).toEqual([5]);
  expect(result.current.activeTrip?.id).toBe(5);
  expect(result.current.tripsState.status).toBe("success");
  expect(getCalls()).not.toContain("/trips/1/full");
});

it("조용히 받는 상세가 보낸 뒤 일정을 추가하면, 늦게 온 옛 상세가 방금 추가한 일정을 지우지 않음 → resync로 다시 받음", async () => {
  await AsyncStorage.setItem(
    CACHE_KEY,
    JSON.stringify({ trips: [tripA], active: { trip: tripA, trip_days: [{ id: 10, trip_id: 1, date: tripA.start_date }], schedules: [sched(100, 0)] } })
  );
  const detail = deferred<ReturnType<typeof full>>();
  let calls = 0;
  routes["/trips/1/full"] = () => (++calls === 1 ? detail.promise : full(tripA, [sched(100, 0), sched(200, 1)]));
  const { result } = setup();
  await waitFor(() => expect(result.current.activeTrip?.id).toBe(1));
  ax.post.mockResolvedValueOnce({ data: sched(200, 1) });
  await act(async () => {
    await result.current.addSchedule(10, { activity: "새 장소" });
  });
  await act(async () => {
    detail.resolve(full(tripA, [sched(100, 0)]));
  });
  expect(result.current.schedules.map((s) => s.id)).toEqual([100, 200]);
  // 버린 응답은 '다시 받을 것'으로 표시 — resyncIfFailed가 다시 받음
  await act(async () => {
    result.current.resyncIfFailed();
  });
  await waitFor(() => expect(calls).toBe(2));
  expect(result.current.schedules.map((s) => s.id)).toEqual([100, 200]);
});

describe("resyncIfFailed", () => {
  const seedCache = () =>
    AsyncStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ trips: [tripA], active: { trip: tripA, trip_days: [], schedules: [sched(100, 0)] } })
    );

  it("오프라인(응답 없음)으로 조용히 받기가 실패하면 저장본 유지, resync 때 다시 받아 새 일정 반영", async () => {
    await seedCache();
    let online = false;
    routes["/trips"] = () => {
      if (!online) throw httpError();
      return { data: [tripA, tripB] };
    };
    routes["/trips/1/full"] = () => {
      if (!online) throw httpError();
      return full(tripA, [sched(100, 0), sched(300, 1)]);
    };
    const { result } = setup();
    await waitFor(() => expect(getCalls()).toEqual(["/trips", "/trips/1/full"]));
    await act(async () => {});
    expect(result.current.activeTripState.status).toBe("success");
    expect(result.current.schedules.map((s) => s.id)).toEqual([100]);

    online = true;
    await act(async () => {
      result.current.resyncIfFailed();
    });
    await waitFor(() => expect(result.current.schedules.map((s) => s.id)).toEqual([100, 300]));
    expect(result.current.trips.map((t) => t.id)).toEqual([1, 2]);
    // 성공한 뒤엔 다시 불러도 요청 없음
    const n = ax.get.mock.calls.length;
    await act(async () => {
      result.current.resyncIfFailed();
    });
    expect(ax.get.mock.calls.length).toBe(n);
  });

  it("404(다른 기기에서 지운 여행) 같은 실패는 다시 받아도 같아서 resync 안 함", async () => {
    await seedCache();
    routes["/trips/1/full"] = () => {
      throw httpError(404);
    };
    routes["/trips"] = () => {
      throw httpError(403);
    };
    const { result } = setup();
    await waitFor(() => expect(getCalls()).toHaveLength(2));
    await act(async () => {});
    const n = ax.get.mock.calls.length;
    await act(async () => {
      result.current.resyncIfFailed();
    });
    expect(ax.get.mock.calls.length).toBe(n);
  });
});

it("예정 여행 B 상세를 받는 중에 B를 지우면, 늦게 온 B 상세가 지운 여행을 되살리지 않음", async () => {
  const { result } = setup();
  await waitFor(() => expect(result.current.activeTrip?.id).toBe(1));
  const detailB = deferred<ReturnType<typeof full>>();
  routes["/trips/2/full"] = () => detailB.promise;
  let pending!: Promise<void>;
  act(() => {
    pending = result.current.setActiveTripById(2);
  });
  await waitFor(() => expect(result.current.activeTripState.status).toBe("loading"));
  ax.delete.mockResolvedValueOnce({ data: {} });
  await act(async () => {
    await result.current.deleteTrip(2);
  });
  expect(result.current.activeTripState).toEqual({ status: "success", data: tripA });
  await act(async () => {
    detailB.resolve(full(tripB));
    await pending;
  });
  expect(result.current.activeTrip?.id).toBe(1);
  expect(result.current.trips.map((t) => t.id)).toEqual([1]);
});

it("목록 401인데 그사이 토큰이 이미 바뀌었으면 새 토큰으로 바로 다시 받음(error로 멈추지 않음)", async () => {
  const first = deferred<never>();
  let n = 0;
  routes["/trips"] = () => (++n === 1 ? first.promise : { data: [tripA] });
  const { result, rerender } = setup();
  await act(async () => {});
  mockAuth = { ...mockAuth, accessToken: "tok2" };
  rerender({});
  await act(async () => {
    first.reject(httpError(401));
  });
  await waitFor(() => expect(result.current.tripsState.status).toBe("success"));
  expect(n).toBe(2);
  const lastHeaders = ax.get.mock.calls.filter(([u]) => String(u).endsWith("/trips")).pop()?.[1];
  expect(lastHeaders).toEqual({ headers: { Authorization: "Bearer tok2" } });
  expect(result.current.activeTrip?.id).toBe(1);
});

it("비로그인으로 loadTrips를 부르면 서버에 안 묻고 idle·빈 목록", async () => {
  mockAuth = { user: null, accessToken: null, refreshAccessToken: jest.fn() };
  const { result } = setup();
  await act(async () => {
    await result.current.loadTrips();
  });
  expect(result.current.tripsState).toEqual({ status: "idle", data: null });
  expect(ax.get).not.toHaveBeenCalled();
});

describe("쓰기 401 → 토큰 갱신 후 한 번 더", () => {
  it("일정 삭제: 갱신한 새 토큰으로 다시 보내 성공", async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.schedules).toHaveLength(1));
    mockAuth.refreshAccessToken.mockResolvedValueOnce("fresh");
    ax.delete.mockRejectedValueOnce(httpError(401)).mockResolvedValueOnce({ data: {} });
    await act(async () => {
      await result.current.deleteSchedule(100);
    });
    expect(ax.delete).toHaveBeenLastCalledWith(`${API}/schedules/100`, { headers: { Authorization: "Bearer fresh" } });
    expect(result.current.schedules).toEqual([]);
  });

  it("갱신이 같은 토큰을 돌려주면(새 토큰 없음) '로그인이 만료됐어요'로 throw, 일정 그대로", async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.schedules).toHaveLength(1));
    mockAuth.refreshAccessToken.mockResolvedValueOnce("tok");
    ax.patch.mockRejectedValueOnce(httpError(401));
    await act(async () => {
      await expect(result.current.updateSchedule(100, { time: "11:00" })).rejects.toThrow("로그인이 만료됐어요");
    });
    expect(ax.patch).toHaveBeenCalledTimes(1);
    expect(result.current.schedules[0].time).toBe("10:00");
  });
});
