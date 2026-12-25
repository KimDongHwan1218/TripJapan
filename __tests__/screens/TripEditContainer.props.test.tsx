// 일정 편집 container(TripEditScreen.container)가 view에 넘기는 값과 콜백 — view는 목으로 props만 받음.
// 기존 TripEditScreen.test.tsx(실제 view + fetch 목)가 안 본 것: 저장한 곳(이 도시·좌표·애니 성지 제외), 좌표 없는 일정이 낀 이동 구간 줄 맞춤,
// '추가' 두 번 눌러도 한 번만(exclusive), 지우는 중 같은 일정 다시 삭제 무시, 순서 저장 실패 토스트, POI(일본어 이름 숨김·상세로 보충),
// 지도 누르기(역지오코딩 이름, 그새 다른 곳 고르면 무시), 시간 없음 = "00:00", 구글 자동완성 바로 추가 실패.
// 2026-12-25 오토파일럿(tests-screens-39). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { Alert } from "react-native";
import { render, act } from "@testing-library/react-native";
import TripEditContainer from "@/screens/schedules/TripEditScreen.container";
import type { Trip, TripDay, Schedule } from "@/contexts/TripContext";
import type { Place } from "@/screens/schedules/hooks/usePlaceSearch";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: { tripDayId: 11 } }),
}));

let mockProps: any = null;
jest.mock("@/screens/schedules/TripEditScreen.view.search", () => ({
  __esModule: true,
  default: (p: unknown) => {
    mockProps = p;
    return null;
  },
}));

let mockRoute: { segments: { distance: string; duration: string }[] } | null = null;
jest.mock("@/hooks/useRouteInfo", () => ({ useRouteInfo: () => mockRoute }));

const mockSearch = {
  results: [] as Place[],
  searching: false,
  search: jest.fn(),
  clear: jest.fn(),
  resolvePlace: jest.fn(async (p: Place) => p as Place | null),
};
const mockPoiDetails = jest.fn();
const mockReverse = jest.fn();
jest.mock("@/screens/schedules/hooks/usePlaceSearch", () => ({
  usePlaceSearch: () => mockSearch,
  poiDetails: (...a: unknown[]) => mockPoiDetails(...a),
  reverseGeocode: (...a: unknown[]) => mockReverse(...a),
}));

const mockToast = jest.fn();
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockToast }) }));
const mockFav = { favorites: [] as unknown[] };
jest.mock("@/contexts/FavoritesContext", () => ({ useFavorites: () => mockFav }));

const day: TripDay = { id: 11, trip_id: 1, date: "2027-01-10" };
const sched = (id: number, activity: string, extra: Partial<Schedule> = {}): Schedule => ({
  id, trip_day_id: 11, activity, notes: null, time: "00:00", place_name: activity, latitude: 35.68, longitude: 139.76, place_id: null, sort_order: id, ...extra,
});
const mockTrip = {
  activeTrip: { id: 1, city: "Tokyo" } as unknown as Trip,
  tripDays: [day] as TripDay[],
  schedules: [] as Schedule[],
  addSchedule: jest.fn((..._a: unknown[]) => Promise.resolve()),
  updateSchedule: jest.fn((..._a: unknown[]) => Promise.resolve()),
  deleteSchedule: jest.fn((..._a: unknown[]) => Promise.resolve()),
  reorderSchedules: jest.fn((..._a: unknown[]) => Promise.resolve()),
};
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => mockTrip }));

const place = (id: number | string, name: string, extra: Partial<Place> = {}): Place => ({
  id, name, address: `${name} 주소`, latitude: 35.7, longitude: 139.7, thumbnail_url: null, source: "tabi", ...extra,
});
const flush = () => act(async () => {});

let alertSpy: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  mockProps = null;
  mockRoute = null;
  mockTrip.schedules = [];
  mockFav.favorites = [];
  mockSearch.resolvePlace.mockImplementation(async (p: Place) => p);
  alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
});
afterEach(() => alertSpy.mockRestore());

describe("저장한 곳·이동 구간", () => {
  test("저장한 곳은 이 여행 도시(도쿄) 근처·좌표 있는 곳만, 애니 성지(title_id)는 빼고 Place 모양으로", () => {
    mockFav.favorites = [
      { id: 1, name: "도쿄타워", address: "미나토", thumbnail_url: "", latitude: 35.6586, longitude: 139.7454, category: "관광" },
      { id: 2, name: "도톤보리", address: "오사카", thumbnail_url: "x.jpg", latitude: 34.6687, longitude: 135.5013, category: "관광" },
      { id: 3, name: "좌표 없음", address: "", thumbnail_url: "", latitude: null, longitude: null, category: null },
      { id: 4, name: "성지 계단", address: "신주쿠", thumbnail_url: "", latitude: 35.69, longitude: 139.72, category: null, title_id: "t9" },
    ];
    render(<TripEditContainer />);
    expect(mockProps.saved).toEqual([
      { id: 1, name: "도쿄타워", latitude: 35.6586, longitude: 139.7454, address: "미나토", category: "관광", thumbnail_url: null, source: "tabi" },
    ]);
    expect(mockProps.cityKey).toBe("Tokyo");
    expect(mockProps.mapRegion).toEqual(expect.objectContaining({ latitude: expect.any(Number), longitudeDelta: expect.any(Number) }));
  });

  test("좌표 없는 일정이 끼면 구간 글자를 목록 줄 번호에 맞춰 다시 줄 세움(밀리지 않음)", () => {
    mockTrip.schedules = [
      sched(1, "A"),
      sched(2, "좌표없음", { latitude: null, longitude: null }),
      sched(3, "B"),
      sched(4, "C"),
    ];
    mockRoute = { segments: [{ distance: "1 km", duration: "10분" }, { distance: "2 km", duration: "20분" }] };
    render(<TripEditContainer />);
    // A→좌표없음, 좌표없음→B는 구간 없음, B→C가 두 번째 구간, 마지막 줄은 undefined
    expect(mockProps.segments).toEqual([undefined, undefined, { distance: "2 km", duration: "20분" }, undefined]);
  });

  test("경로 정보가 없으면 segments도 undefined", () => {
    mockTrip.schedules = [sched(1, "A"), sched(2, "B")];
    render(<TripEditContainer />);
    expect(mockProps.segments).toBeUndefined();
  });
});

describe("추가·삭제·순서", () => {
  test("'추가'를 응답 전에 두 번 눌러도 addSchedule은 한 번, 두 번째는 false", async () => {
    let release!: () => void;
    mockTrip.addSchedule.mockImplementationOnce(() => new Promise<void>((r) => (release = r)));
    render(<TripEditContainer />);
    let first!: Promise<void>;
    let second!: Promise<void>;
    act(() => {
      first = mockProps.onQuickAdd(place(42, "스시"));
      second = mockProps.onQuickAdd(place(42, "스시")).catch((e: Error) => e.message);
    });
    await flush();
    expect(await second).toBe("add failed");
    expect(mockTrip.addSchedule).toHaveBeenCalledTimes(1);
    await act(async () => {
      release();
      await first;
    });
    expect(mockTrip.addSchedule).toHaveBeenCalledWith(11, expect.objectContaining({ activity: "스시", place_id: 42, notes: "스시 주소" }));
    expect(mockToast).toHaveBeenCalledWith("스시을(를) Day 1에 추가했어요", "success");
  });

  test("지우는 중인 일정을 또 지우면 무시(DELETE 한 번), 끝나면 다시 지울 수 있음", async () => {
    let release!: () => void;
    mockTrip.deleteSchedule.mockImplementationOnce(() => new Promise<void>((r) => (release = r)));
    mockTrip.schedules = [sched(5, "A")];
    render(<TripEditContainer />);
    let p1!: Promise<void>;
    act(() => {
      p1 = mockProps.onDelete(5);
      mockProps.onDelete(5);
    });
    expect(mockTrip.deleteSchedule).toHaveBeenCalledTimes(1);
    await act(async () => {
      release();
      await p1;
    });
    await act(async () => {
      await mockProps.onDelete(5);
    });
    expect(mockTrip.deleteSchedule).toHaveBeenCalledTimes(2);
    expect(alertSpy).not.toHaveBeenCalled();
  });

  test("순서 저장(reorderSchedules)이 실패하면 '순서를 저장하지 못했어요' 토스트, 보낸 id 순서 그대로", async () => {
    mockTrip.reorderSchedules.mockImplementationOnce(() => Promise.reject(new Error("500")));
    mockTrip.schedules = [sched(1, "A"), sched(2, "B")];
    render(<TripEditContainer />);
    act(() => mockProps.onReorder([sched(2, "B"), sched(1, "A")]));
    await flush();
    expect(mockTrip.reorderSchedules).toHaveBeenCalledWith(11, [2, 1]);
    expect(mockToast).toHaveBeenCalledWith("순서를 저장하지 못했어요");
  });

  test("시간 없음(null)은 '00:00'으로 저장, 이름 바꾸기는 activity·place_name 둘 다, 실패하면 토스트", async () => {
    render(<TripEditContainer />);
    await act(async () => {
      await mockProps.onSetTime(7, null);
    });
    expect(mockTrip.updateSchedule).toHaveBeenCalledWith(7, { time: "00:00" });
    mockTrip.updateSchedule.mockImplementationOnce(() => Promise.reject(new Error("x")));
    await act(async () => {
      await mockProps.onRename(7, "하라주쿠");
    });
    expect(mockTrip.updateSchedule).toHaveBeenLastCalledWith(7, { activity: "하라주쿠", place_name: "하라주쿠" });
    expect(mockToast).toHaveBeenCalledWith("이름을 바꾸지 못했어요", "error");
  });

  test("구글 자동완성(gpred-) 바로 추가에서 좌표를 못 받으면 Alert + throw, addSchedule 없음", async () => {
    mockSearch.resolvePlace.mockResolvedValueOnce(null);
    render(<TripEditContainer />);
    let msg = "";
    await act(async () => {
      await mockProps.onQuickAdd(place("gpred-abc", "이치란", { latitude: undefined as unknown as number })).catch((e: Error) => (msg = e.message));
    });
    expect(msg).toBe("add failed");
    expect(alertSpy).toHaveBeenCalledWith("장소 정보를 불러오지 못했어요", "잠시 후 다시 시도해주세요.");
    expect(mockTrip.addSchedule).not.toHaveBeenCalled();
  });
});

describe("지도 POI·지도 누르기", () => {
  test("POI 이름이 일본어면 '선택한 위치', 둘째 줄(원어)은 버리고, 상세가 오면 이름·주소를 채움 + 검색 지움", async () => {
    let resolve!: (v: { name: string; address: string }) => void;
    mockPoiDetails.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    render(<TripEditContainer />);
    act(() => mockProps.onPoiClick({ coordinate: { latitude: 35.1, longitude: 139.1 }, name: "東京タワー", placeId: "P1" }));
    expect(mockSearch.clear).toHaveBeenCalled();
    expect(mockProps.query).toBe("");
    expect(mockProps.selectedPlace).toEqual(expect.objectContaining({ id: "poi-P1", name: "선택한 위치", latitude: 35.1 }));
    await act(async () => resolve({ name: "도쿄 타워", address: "미나토구" }));
    expect(mockProps.selectedPlace).toEqual(expect.objectContaining({ id: "poi-P1", name: "도쿄 타워", address: "미나토구" }));
  });

  test("POI 이름이 '한글\\n원어' 두 줄이면 첫 줄만", () => {
    mockPoiDetails.mockResolvedValueOnce(null);
    render(<TripEditContainer />);
    act(() => mockProps.onPoiClick({ coordinate: { latitude: 35.1, longitude: 139.1 }, name: "도쿄 타워\n東京タワー", placeId: "P2" }));
    expect(mockProps.selectedPlace.name).toBe("도쿄 타워");
  });

  test("POI 상세가 늦게 왔는데 그새 다른 POI를 골랐으면 덮지 않음", async () => {
    let resolveOld!: (v: { name: string; address: string }) => void;
    mockPoiDetails.mockReturnValueOnce(new Promise((r) => (resolveOld = r))).mockResolvedValueOnce(null);
    render(<TripEditContainer />);
    act(() => mockProps.onPoiClick({ coordinate: { latitude: 35.1, longitude: 139.1 }, name: "가게1", placeId: "A" }));
    act(() => mockProps.onPoiClick({ coordinate: { latitude: 35.2, longitude: 139.2 }, name: "가게2", placeId: "B" }));
    await act(async () => resolveOld({ name: "옛 가게", address: "x" }));
    expect(mockProps.selectedPlace).toEqual(expect.objectContaining({ id: "poi-B", name: "가게2" }));
  });

  test("지도를 누르면 '선택한 위치' → 역지오코딩 이름·주소·id로 바뀜", async () => {
    mockReverse.mockResolvedValueOnce({ placeId: "G1", name: "시부야역", address: "시부야구" });
    render(<TripEditContainer />);
    act(() => mockProps.onMapLongPress({ latitude: 35.658, longitude: 139.701 }));
    expect(mockProps.selectedPlace).toEqual(expect.objectContaining({ id: "tap-35.658-139.701", name: "선택한 위치" }));
    await flush();
    expect(mockReverse).toHaveBeenCalledWith(35.658, 139.701);
    expect(mockProps.selectedPlace).toEqual(expect.objectContaining({ id: "G1", name: "시부야역", address: "시부야구", latitude: 35.658 }));
  });

  test("역지오코딩이 늦게 왔는데 그새 다른 곳을 눌렀으면 무시", async () => {
    let resolveOld!: (v: unknown) => void;
    mockReverse.mockReturnValueOnce(new Promise((r) => (resolveOld = r))).mockResolvedValueOnce(null);
    render(<TripEditContainer />);
    act(() => mockProps.onMapLongPress({ latitude: 35.1, longitude: 139.1 }));
    act(() => mockProps.onMapLongPress({ latitude: 35.2, longitude: 139.2 }));
    await act(async () => resolveOld({ placeId: "OLD", name: "옛 자리", address: "" }));
    expect(mockProps.selectedPlace).toEqual(expect.objectContaining({ name: "선택한 위치", latitude: 35.2 }));
  });

  test("완료(onDone)는 뒤로, 검색 지우기는 선택·검색어·결과를 비움", () => {
    render(<TripEditContainer />);
    act(() => mockProps.onChangeQuery("스시"));
    expect(mockSearch.search).toHaveBeenCalledWith("스시");
    act(() => mockProps.onChangeQuery("스"));
    expect(mockSearch.clear).toHaveBeenCalledTimes(1);
    act(() => mockProps.onClearSearch());
    expect(mockProps.query).toBe("");
    expect(mockProps.selectedPlace).toBeNull();
    mockProps.onDone();
    expect(mockNav.goBack).toHaveBeenCalled();
  });
});
