// TripContext — 여행 목록·상세 받기(Authorization 헤더, 401·500), 만들기·지우기, 일정 순서 저장 실패 시 되돌림,
// 401이면 토큰 갱신 후 한 번 더, 기기 저장본 먼저 보이기, 로그아웃하면 비우고 저장본 삭제.
// 2026-12-24 오토파일럿(tests-screens-14). 공통 목은 __tests__/jest.setup.tsx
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
// 일정 장소가 바뀌면 둘러보기 지도·목록 캐시를 비우는지(서버가 담은 곳을 내린 순서가 바로 보이게)
const mockClearCaches = jest.fn();
jest.mock("@/hooks/placeCacheBus", () => ({ clearPlaceListCaches: (id?: string) => mockClearCaches(id) }));

const API = "https://api.test";
const CACHE_KEY = "@trip_cache_v1:u1";
// 날짜는 먼 미래·먼 과거 — pickClosestUpcomingTrip이 오늘 기준이라 실행 날짜에 흔들리지 않게
const tripA: Trip = { id: 1, city: "tokyo" as Trip["city"], start_date: "2099-03-01", end_date: "2099-03-03" };
const tripB: Trip = { id: 2, city: "osaka" as Trip["city"], start_date: "2099-05-01", end_date: "2099-05-02" };
const pastTrip: Trip = { id: 3, city: "kyoto" as Trip["city"], start_date: "2001-01-01", end_date: "2001-01-02" };
const sched = (id: number, sort_order: number): Schedule => ({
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
const httpError = (status: number) => Object.assign(new Error(`HTTP ${status}`), { response: { status } });

// GET 주소별 응답 — 값이 함수면 매번 불러서 결과(또는 throw)를 씀
let routes: Record<string, () => unknown>;
const wrapper = ({ children }: { children: React.ReactNode }) => <TripProvider>{children}</TripProvider>;
const setup = () => renderHook(() => useTrip(), { wrapper });
const getCalls = () => ax.get.mock.calls.map(([url]) => String(url).replace(API, ""));

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  mockAuth = { user: { id: "u1" }, accessToken: "tok", refreshAccessToken: jest.fn(async () => null) };
  routes = {
    "/trips": () => ({ data: [tripA, tripB, pastTrip] }),
    "/trips/1/full": () => full(tripA, [sched(100, 0), sched(101, 1)]),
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

it("Provider 밖에서 쓰면 알 수 있는 오류", () => {
  expect(() => renderHook(() => useTrip())).toThrow("useTrip must be used within TripProvider");
});

it("비로그인이면 서버에 묻지 않고 idle", async () => {
  mockAuth = { user: null, accessToken: null, refreshAccessToken: jest.fn() };
  const { result } = setup();
  await act(async () => {});
  expect(result.current.tripsState.status).toBe("idle");
  expect(result.current.trips).toEqual([]);
  expect(ax.get).not.toHaveBeenCalled();
});

it("로그인이면 목록을 Bearer 토큰으로 받고, 가장 가까운 예정 여행 상세까지 받음", async () => {
  const { result } = setup();
  await waitFor(() => expect(result.current.activeTripState.status).toBe("success"));
  expect(getCalls()).toEqual(["/trips", "/trips/1/full"]);
  for (const [, cfg] of ax.get.mock.calls) expect((cfg as any).headers).toEqual({ Authorization: "Bearer tok" });
  expect(result.current.tripsState).toMatchObject({ status: "success", data: [tripA, tripB, pastTrip] });
  expect(result.current.activeTrip).toEqual(tripA);
  expect(result.current.schedules.map((s) => s.id)).toEqual([100, 101]);
});

it("예정 여행이 없으면(전부 끝남) 보던 여행은 null — 끝난 여행을 억지로 잡지 않음", async () => {
  routes["/trips"] = () => ({ data: [pastTrip] });
  const { result } = setup();
  await waitFor(() => expect(result.current.tripsState.status).toBe("success"));
  expect(result.current.activeTrip).toBeNull();
  expect(getCalls()).toEqual(["/trips"]);
});

it("목록 500이면 error 상태와 문구, 다시 불러 성공하면 success", async () => {
  routes["/trips"] = () => {
    throw httpError(500);
  };
  const { result } = setup();
  await waitFor(() => expect(result.current.tripsState.status).toBe("error"));
  expect(result.current.tripsState.error).toBe("여행 목록 로딩 실패");
  routes["/trips"] = () => ({ data: [tripB] });
  await act(async () => {
    await result.current.loadTrips();
  });
  expect(result.current.tripsState.status).toBe("success");
  expect(result.current.activeTrip).toEqual(tripB);
});

it("목록 401이면 error, 그 뒤 토큰이 바뀌면 조용히 다시 받음", async () => {
  routes["/trips"] = () => {
    throw httpError(401);
  };
  const { result, rerender } = setup();
  await waitFor(() => expect(result.current.tripsState.status).toBe("error"));
  routes["/trips"] = () => ({ data: [tripA] });
  mockAuth = { ...mockAuth, accessToken: "tok2" };
  rerender({});
  await waitFor(() => expect(result.current.tripsState.status).toBe("success"));
  expect(result.current.activeTrip).toEqual(tripA);
  const last = ax.get.mock.calls.find(([url]) => url === `${API}/trips/1/full`)!;
  expect((last[1] as any).headers).toEqual({ Authorization: "Bearer tok2" });
});

it("상세 500이면 activeTripState error", async () => {
  routes["/trips/1/full"] = () => {
    throw httpError(500);
  };
  const { result } = setup();
  await waitFor(() => expect(result.current.activeTripState.status).toBe("error"));
  expect(result.current.activeTripState.error).toBe("여행 상세 로딩 실패");
});

it("기기 저장본이 있으면 먼저 보여 주고, 서버 목록으로 조용히 덮어씀(로딩 상태로 안 바꿈)", async () => {
  await AsyncStorage.setItem(
    CACHE_KEY,
    JSON.stringify({ trips: [tripA], active: { trip: tripA, trip_days: [], schedules: [sched(100, 0)] } })
  );
  let resolve!: (v: unknown) => void;
  routes["/trips"] = () => new Promise((r) => (resolve = r));
  const { result } = setup();
  await waitFor(() => expect(result.current.activeTrip).toEqual(tripA));
  expect(result.current.tripsState).toMatchObject({ status: "success", data: [tripA] });
  await act(async () => {
    resolve({ data: [tripA, tripB] });
  });
  await waitFor(() => expect(result.current.trips).toEqual([tripA, tripB]));
  expect(result.current.tripsState.status).toBe("success");
});

describe("createTrip", () => {
  const newTrip: Trip = { id: 9, city: "fukuoka" as Trip["city"], start_date: "2099-01-01", end_date: "2099-01-02" };

  it("Bearer 토큰으로 POST, 목록에 넣고 바로 보던 여행으로", async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.activeTripState.status).toBe("success"));
    ax.post.mockResolvedValueOnce({ data: { trip: newTrip, trip_days: [{ id: 90, trip_id: 9, date: "2099-01-01" }] } });
    const payload = { city: newTrip.city, start_date: newTrip.start_date, end_date: newTrip.end_date };
    let made!: Trip;
    await act(async () => {
      made = await result.current.createTrip(payload);
    });
    expect(made).toEqual(newTrip);
    expect(ax.post).toHaveBeenCalledWith(`${API}/trips`, payload, { headers: { Authorization: "Bearer tok" } });
    expect(result.current.trips.map((t) => t.id)).toEqual([1, 2, 3, 9]);
    expect(result.current.activeTrip).toEqual(newTrip);
    expect(result.current.tripDays.map((d) => d.id)).toEqual([90]);
    expect(result.current.schedules).toEqual([]);
  });

  it("만들기·복사가 성공하면 둘러보기 캐시를 비우고, 실패하면 안 비움", async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.activeTripState.status).toBe("success"));
    mockClearCaches.mockClear();
    ax.post.mockRejectedValueOnce(httpError(500));
    await act(async () => {
      await expect(result.current.createTrip({ city: newTrip.city, start_date: "2099-01-01", end_date: "2099-01-02" })).rejects.toThrow();
    });
    expect(mockClearCaches).not.toHaveBeenCalled();
    ax.post.mockResolvedValueOnce({ data: { trip: newTrip, trip_days: [] } });
    await act(async () => {
      await result.current.createTrip({ city: newTrip.city, start_date: "2099-01-01", end_date: "2099-01-02" });
    });
    expect(mockClearCaches).toHaveBeenCalledWith("u1");
    mockClearCaches.mockClear();
    routes["/trips/9/full"] = () => full(newTrip);
    ax.post.mockResolvedValueOnce({ data: { trip: newTrip } });
    await act(async () => {
      await result.current.copyTrip(3, "2099-01-01");
    });
    expect(mockClearCaches).toHaveBeenCalledWith("u1");
  });

  it("401이면 토큰을 갱신해 새 토큰으로 한 번 더", async () => {
    mockAuth.refreshAccessToken = jest.fn(async () => "fresh");
    const { result } = setup();
    await waitFor(() => expect(result.current.activeTripState.status).toBe("success"));
    ax.post.mockRejectedValueOnce(httpError(401)).mockResolvedValueOnce({ data: { trip: newTrip } });
    await act(async () => {
      await result.current.createTrip({ city: newTrip.city, start_date: "2099-01-01", end_date: "2099-01-02" });
    });
    expect(ax.post.mock.calls.map(([, , cfg]) => (cfg as any).headers.Authorization)).toEqual(["Bearer tok", "Bearer fresh"]);
    expect(result.current.activeTrip).toEqual(newTrip);
  });

  it("401인데 갱신도 안 되면 '로그인이 만료됐어요'로 throw, 목록은 그대로", async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.activeTripState.status).toBe("success"));
    ax.post.mockRejectedValueOnce(httpError(401));
    await act(async () => {
      await expect(
        result.current.createTrip({ city: newTrip.city, start_date: "2099-01-01", end_date: "2099-01-02" })
      ).rejects.toThrow("로그인이 만료됐어요");
    });
    expect(ax.post).toHaveBeenCalledTimes(1);
    expect(result.current.trips.map((t) => t.id)).toEqual([1, 2, 3]);
  });

  it("토큰이 없으면 서버에 묻지 않고 throw", async () => {
    mockAuth = { user: null, accessToken: null, refreshAccessToken: jest.fn() };
    const { result } = setup();
    await act(async () => {});
    await expect(result.current.createTrip({ city: newTrip.city, start_date: "x", end_date: "y" })).rejects.toThrow(
      "로그인이 필요해요."
    );
    expect(ax.post).not.toHaveBeenCalled();
  });
});

describe("deleteTrip", () => {
  it("보던 여행을 지우면 목록에서 빼고 다음 예정 여행 상세를 받음", async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.activeTrip).toEqual(tripA));
    ax.delete.mockResolvedValueOnce({ data: {} });
    await act(async () => {
      await result.current.deleteTrip(1);
    });
    expect(ax.delete).toHaveBeenCalledWith(`${API}/trips/1`, { headers: { Authorization: "Bearer tok" } });
    expect(result.current.trips.map((t) => t.id)).toEqual([2, 3]);
    expect(result.current.activeTrip).toEqual(tripB);
    expect(getCalls().at(-1)).toBe("/trips/2/full");
  });

  it("다른 여행(지난 여행)을 지우면 보던 여행·일정은 그대로", async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.activeTrip).toEqual(tripA));
    ax.delete.mockResolvedValueOnce({ data: {} });
    await act(async () => {
      await result.current.deleteTrip(3);
    });
    expect(result.current.trips.map((t) => t.id)).toEqual([1, 2]);
    expect(result.current.activeTrip).toEqual(tripA);
    expect(result.current.schedules.map((s) => s.id)).toEqual([100, 101]);
  });

  it("서버 실패면 throw하고 목록은 그대로", async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.activeTrip).toEqual(tripA));
    ax.delete.mockRejectedValueOnce(httpError(500));
    await act(async () => {
      await expect(result.current.deleteTrip(1)).rejects.toThrow("HTTP 500");
    });
    expect(result.current.trips.map((t) => t.id)).toEqual([1, 2, 3]);
    expect(result.current.activeTrip).toEqual(tripA);
  });
});

describe("일정", () => {
  const ready = async () => {
    const r = setup();
    await waitFor(() => expect(r.result.current.schedules).toHaveLength(2));
    return r;
  };
  const order = (list: Schedule[]) => list.map((s) => [s.id, s.sort_order]);

  it("순서 저장: 화면을 먼저 바꾸고 서버에 PATCH, 성공하면 유지", async () => {
    const { result } = await ready();
    ax.patch.mockResolvedValueOnce({ data: {} });
    await act(async () => {
      await result.current.reorderSchedules(10, [101, 100]);
    });
    expect(ax.patch).toHaveBeenCalledWith(`${API}/schedules/reorder`, { trip_day_id: 10, ids: [101, 100] }, {
      headers: { Authorization: "Bearer tok" },
    });
    expect(order(result.current.schedules)).toEqual([[100, 1], [101, 0]]);
  });

  it("순서 저장이 실패하면 옮긴 일정의 순서를 되돌리고 throw", async () => {
    const { result } = await ready();
    let reject!: (e: unknown) => void;
    ax.patch.mockReturnValueOnce(new Promise((_, r) => (reject = r)));
    let p!: Promise<void>;
    act(() => {
      p = result.current.reorderSchedules(10, [101, 100]);
      p.catch(() => {});
    });
    // 저장 응답 전에도 화면은 새 순서
    await waitFor(() => expect(order(result.current.schedules)).toEqual([[100, 1], [101, 0]]));
    await act(async () => {
      reject(httpError(500));
      await expect(p).rejects.toThrow("HTTP 500");
    });
    expect(order(result.current.schedules)).toEqual([[100, 0], [101, 1]]);
  });

  it("일정 추가는 POST 응답을 목록 끝에 붙임", async () => {
    const { result } = await ready();
    ax.post.mockResolvedValueOnce({ data: sched(102, 2) });
    await act(async () => {
      await result.current.addSchedule(10, { activity: "라멘" });
    });
    expect(ax.post).toHaveBeenCalledWith(`${API}/schedules`, { trip_day_id: 10, activity: "라멘" }, {
      headers: { Authorization: "Bearer tok" },
    });
    expect(result.current.schedules.map((s) => s.id)).toEqual([100, 101, 102]);
    expect(mockClearCaches).toHaveBeenCalledWith("u1");
  });

  it("일정 추가가 실패하면 둘러보기 캐시를 비우지 않음", async () => {
    const { result } = await ready();
    mockClearCaches.mockClear();
    ax.post.mockRejectedValueOnce(httpError(500));
    await act(async () => {
      await expect(result.current.addSchedule(10, { activity: "라멘" })).rejects.toThrow("HTTP 500");
    });
    expect(mockClearCaches).not.toHaveBeenCalled();
  });

  it("일정 삭제가 성공하면 둘러보기 캐시를 비움", async () => {
    const { result } = await ready();
    mockClearCaches.mockClear();
    ax.delete.mockResolvedValueOnce({ data: {} });
    await act(async () => {
      await result.current.deleteSchedule(100);
    });
    expect(mockClearCaches).toHaveBeenCalledWith("u1");
  });

  it("일정 수정은 응답의 schedule로 바꾸되 순서(sort_order)는 기기 값 유지", async () => {
    const { result } = await ready();
    ax.patch.mockResolvedValueOnce({ data: { message: "ok", schedule: { ...sched(101, 0), activity: "바뀜", sort_order: null } } });
    await act(async () => {
      await result.current.updateSchedule(101, { activity: "바뀜" });
    });
    const s = result.current.schedules.find((x) => x.id === 101)!;
    expect(s.activity).toBe("바뀜");
    expect(s.sort_order).toBe(1);
    expect(mockClearCaches).toHaveBeenCalledWith("u1"); // 장소·좌표를 바꿨을 수 있어 둘러보기 캐시를 비움
  });

  it("일정 삭제가 404면 서버엔 이미 없음 — 화면에서도 빼고 성공", async () => {
    const { result } = await ready();
    ax.delete.mockRejectedValueOnce(httpError(404));
    await act(async () => {
      await result.current.deleteSchedule(100);
    });
    expect(result.current.schedules.map((s) => s.id)).toEqual([101]);
  });

  it("일정 삭제가 500이면 throw하고 목록 그대로", async () => {
    const { result } = await ready();
    mockClearCaches.mockClear();
    ax.delete.mockRejectedValueOnce(httpError(500));
    await act(async () => {
      await expect(result.current.deleteSchedule(100)).rejects.toThrow("HTTP 500");
    });
    expect(result.current.schedules.map((s) => s.id)).toEqual([100, 101]);
    expect(mockClearCaches).not.toHaveBeenCalled();
  });
});

it("로그아웃(토큰 사라짐)하면 여행·일정을 비우고 기기 저장본도 지움", async () => {
  const { result, rerender } = setup();
  await waitFor(() => expect(result.current.activeTrip).toEqual(tripA));
  await waitFor(async () => expect(await AsyncStorage.getItem(CACHE_KEY)).not.toBeNull(), { timeout: 2000 });
  mockAuth = { user: null, accessToken: null, refreshAccessToken: jest.fn() };
  rerender({});
  await waitFor(() => expect(result.current.trips).toEqual([]));
  expect(result.current.activeTrip).toBeNull();
  expect(result.current.schedules).toEqual([]);
  expect(result.current.tripsState.status).toBe("idle");
  await waitFor(async () => expect(await AsyncStorage.getItem(CACHE_KEY)).toBeNull());
});
