// 일정 편집 container(TripEditScreen.container) — view·검색 훅·경로 훅을 목으로, view에 넘기는 값과 손잡이만 봄.
// 저장한 곳 거르기(이 도시·좌표·애니 제외), 지도 region, 경로 구간 줄 맞추기(좌표 없는 일정 끼임), 지도 누르기·POI 고르기와
// 늦게 온 주소 응답, 선택 번호(늦게 온 resolve 버림), 추가 두 번 누르기 막기, 삭제 중복 막기, 순서·이름·시간 저장 실패 토스트,
// 구글 자동완성 바로 추가. 2026-12-25 오토파일럿(tests-screens-81)
import React from "react";
import { Alert } from "react-native";
import { render, act } from "@testing-library/react-native";
import TripEditContainer from "@/screens/schedules/TripEditScreen.container";
import type { Schedule, TripDay } from "@/contexts/TripContext";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
let mockRoute = { params: { tripDayId: 11 } };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => mockRoute,
}));

let props: any;
jest.mock("@/screens/schedules/TripEditScreen.view.search", () => ({
  __esModule: true,
  default: (p: any) => {
    props = p;
    return null;
  },
}));

let mockRouteInfo: any = null;
jest.mock("@/hooks/useRouteInfo", () => ({ useRouteInfo: () => mockRouteInfo }));

const mockToast = jest.fn();
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockToast }) }));

const mockSearch = jest.fn();
const mockClear = jest.fn();
const mockResolve = jest.fn();
const mockPoiDetails = jest.fn();
const mockReverse = jest.fn();
jest.mock("@/screens/schedules/hooks/usePlaceSearch", () => ({
  usePlaceSearch: () => ({ results: [], searching: false, search: mockSearch, clear: mockClear, resolvePlace: mockResolve }),
  poiDetails: (...a: any[]) => mockPoiDetails(...a),
  reverseGeocode: (...a: any[]) => mockReverse(...a),
}));

let mockFavorites: any[] = [];
jest.mock("@/contexts/FavoritesContext", () => ({ useFavorites: () => ({ favorites: mockFavorites }) }));

const days: TripDay[] = [
  { id: 11, trip_id: 1, date: "2027-01-10" },
  { id: 12, trip_id: 1, date: "2027-01-11" },
];
const sch = (id: number, dayId: number, lat: number | null, order: number): Schedule => ({
  id,
  trip_day_id: dayId,
  activity: `일정${id}`,
  notes: null,
  time: "00:00",
  place_name: `일정${id}`,
  latitude: lat,
  longitude: lat == null ? null : 139.7,
  place_id: null,
  sort_order: order,
});
const mockTrip = {
  activeTrip: { id: 1, city: "Tokyo", start_date: "2027-01-10", end_date: "2027-01-11" } as any,
  tripDays: days,
  schedules: [] as Schedule[],
  addSchedule: jest.fn(),
  updateSchedule: jest.fn(),
  deleteSchedule: jest.fn(),
  reorderSchedules: jest.fn(),
};
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => mockTrip }));

const fetchMock = jest.fn();
let alertSpy: jest.SpyInstance;

beforeEach(() => {
  props = undefined;
  mockRoute = { params: { tripDayId: 11 } };
  mockRouteInfo = null;
  mockFavorites = [];
  mockTrip.activeTrip = { id: 1, city: "Tokyo", start_date: "2027-01-10", end_date: "2027-01-11" };
  mockTrip.tripDays = days;
  mockTrip.schedules = [];
  for (const f of [mockTrip.addSchedule, mockTrip.updateSchedule, mockTrip.deleteSchedule, mockTrip.reorderSchedules]) f.mockReset();
  mockTrip.addSchedule.mockResolvedValue(undefined);
  mockTrip.updateSchedule.mockResolvedValue(undefined);
  mockTrip.deleteSchedule.mockResolvedValue(undefined);
  mockTrip.reorderSchedules.mockResolvedValue(undefined);
  [mockToast, mockSearch, mockClear, mockResolve, mockPoiDetails, mockReverse, mockNav.goBack].forEach((f) => f.mockReset());
  mockPoiDetails.mockResolvedValue(null);
  mockReverse.mockResolvedValue(null);
  fetchMock.mockReset();
  (global as any).fetch = fetchMock;
  alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
});
afterEach(() => alertSpy.mockRestore());

const flush = () => act(async () => {});

describe("저장한 곳·지도 region", () => {
  test("이 도시(도쿄) 근처·좌표 있음·애니 성지 아님만 saved로, Place 모양으로 바꿈", () => {
    mockFavorites = [
      { id: 1, name: "도쿄역", latitude: 35.68, longitude: 139.76, address: "치요다", category: "attraction", thumbnail_url: "" },
      { id: 2, name: "오사카성", latitude: 34.68, longitude: 135.52, address: "오사카", category: "attraction" },
      { id: 3, name: "좌표없음", latitude: null, longitude: null, address: "", category: null },
      { id: 4, name: "성지", latitude: 35.69, longitude: 139.7, address: "", category: null, title_id: 9 },
    ];
    render(<TripEditContainer />);
    expect(props.saved).toEqual([
      { id: 1, name: "도쿄역", latitude: 35.68, longitude: 139.76, address: "치요다", category: "attraction", thumbnail_url: null, source: "tabi" },
    ]);
    expect(props.cityKey).toBe("Tokyo");
  });

  test("여행이 없으면 saved 빈 배열, cityKey '', mapRegion null", () => {
    mockTrip.activeTrip = null;
    mockFavorites = [{ id: 1, name: "도쿄역", latitude: 35.68, longitude: 139.76, address: "" }];
    render(<TripEditContainer />);
    expect(props.saved).toEqual([]);
    expect(props.cityKey).toBe("");
    expect(props.mapRegion).toBeNull();
  });

  test("mapRegion은 CITY_META 도쿄 가운데·범위", () => {
    render(<TripEditContainer />);
    expect(props.mapRegion).toEqual({ latitude: 35.681236, longitude: 139.767125, latitudeDelta: 0.08, longitudeDelta: 0.08 });
  });

  test("같은 도시면 다시 그려도 mapRegion 객체가 그대로(지도가 튀지 않게)", () => {
    const { rerender } = render(<TripEditContainer />);
    const first = props.mapRegion;
    mockTrip.activeTrip = { ...mockTrip.activeTrip, end_date: "2027-01-12" };
    rerender(<TripEditContainer />);
    expect(props.mapRegion).toBe(first);
  });
});

describe("고른 날·경로 구간", () => {
  test("tripDayId=12면 currentDayIndex 1, 그날 일정만 sort_order 순", () => {
    mockRoute = { params: { tripDayId: 12 } };
    mockTrip.schedules = [sch(1, 11, 35.6, 0), sch(3, 12, 35.6, 1), sch(2, 12, 35.6, 0)];
    render(<TripEditContainer />);
    expect(props.currentDayIndex).toBe(1);
    expect(props.schedulesByDay[1].schedules.map((s: Schedule) => s.id)).toEqual([2, 3]);
  });

  test("경로 정보가 없으면 segments undefined", () => {
    mockTrip.schedules = [sch(1, 11, 35.6, 0), sch(2, 11, 35.7, 1)];
    render(<TripEditContainer />);
    expect(props.segments).toBeUndefined();
  });

  test("좌표 없는 일정이 끼면 그 앞뒤 구간은 비우고, 뒤 구간이 밀리지 않음", () => {
    // 목록: A(좌표) B(없음) C(좌표) D(좌표) → 지도 구간은 A→C(0), C→D(1)
    mockTrip.schedules = [sch(1, 11, 35.6, 0), sch(2, 11, null, 1), sch(3, 11, 35.7, 2), sch(4, 11, 35.8, 3)];
    mockRouteInfo = { segments: [{ k: "A-C" }, { k: "C-D" }] };
    render(<TripEditContainer />);
    expect(props.segments).toEqual([undefined, undefined, { k: "C-D" }, undefined]);
  });

  test("모두 좌표 있으면 구간이 그대로 i → i+1, 마지막 줄은 undefined", () => {
    mockTrip.schedules = [sch(1, 11, 35.6, 0), sch(2, 11, 35.7, 1), sch(3, 11, 35.8, 2)];
    mockRouteInfo = { segments: ["s0", "s1"] };
    render(<TripEditContainer />);
    expect(props.segments).toEqual(["s0", "s1", undefined]);
  });

  test("보던 날이 여행에 없으면 토스트 + 뒤로, onAddPlace는 false", async () => {
    mockRoute = { params: { tripDayId: 999 } };
    render(<TripEditContainer />);
    expect(mockToast).toHaveBeenCalledWith("여행이 바뀌어서 일정 화면으로 돌아갔어요", "error");
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
    act(() => props.onMapLongPress({ latitude: 35.6, longitude: 139.7 }));
    let ok: boolean | undefined;
    await act(async () => {
      ok = await props.onAddPlace();
    });
    expect(ok).toBe(false);
    expect(mockTrip.addSchedule).not.toHaveBeenCalled();
  });

  test("날 목록이 아직 비어 있으면(불러오는 중) 뒤로 가지 않음", () => {
    mockTrip.tripDays = [];
    mockRoute = { params: { tripDayId: 999 } };
    render(<TripEditContainer />);
    expect(mockNav.goBack).not.toHaveBeenCalled();
  });
});

describe("검색어", () => {
  test("2글자부터 검색, 1글자면 결과 지움, 선택은 풀림", () => {
    render(<TripEditContainer />);
    act(() => props.onChangeQuery("스"));
    expect(mockClear).toHaveBeenCalledTimes(1);
    expect(mockSearch).not.toHaveBeenCalled();
    act(() => props.onChangeQuery("스시"));
    expect(mockSearch).toHaveBeenCalledWith("스시");
    expect(props.query).toBe("스시");
  });

  test("onSearch는 2글자 이상일 때만 바로(immediate) 검색", () => {
    render(<TripEditContainer />);
    act(() => props.onChangeQuery("a"));
    act(() => props.onSearch());
    expect(mockSearch).not.toHaveBeenCalled();
    act(() => props.onChangeQuery("ab"));
    mockSearch.mockClear();
    act(() => props.onSearch());
    expect(mockSearch).toHaveBeenCalledWith("ab", { immediate: true });
  });

  test("onClearSearch: 검색어·선택·결과를 비움", () => {
    render(<TripEditContainer />);
    act(() => props.onMapLongPress({ latitude: 35.6, longitude: 139.7 }));
    act(() => props.onChangeQuery("라멘"));
    act(() => props.onClearSearch());
    expect(props.query).toBe("");
    expect(props.selectedPlace).toBeNull();
    expect(mockClear).toHaveBeenCalled();
  });
});

describe("장소 고르기", () => {
  const db = { id: 5, name: "츠키지", latitude: 35.66, longitude: 139.77, address: "주오", thumbnail_url: null };

  test("결과 줄을 고르면 resolvePlace 결과로 선택", async () => {
    mockResolve.mockResolvedValue(db);
    render(<TripEditContainer />);
    await act(async () => {
      await props.onSelectPlace(db);
    });
    expect(props.selectedPlace).toEqual(db);
    expect(alertSpy).not.toHaveBeenCalled();
  });

  test("resolvePlace가 null이면 '장소 정보를 불러오지 못했어요'", async () => {
    mockResolve.mockResolvedValue(null);
    render(<TripEditContainer />);
    await act(async () => {
      await props.onSelectPlace({ ...db, id: "gpred-x" });
    });
    expect(alertSpy).toHaveBeenCalledWith("장소 정보를 불러오지 못했어요", "잠시 후 다시 시도해주세요.");
    expect(props.selectedPlace).toBeNull();
  });

  test("좌표가 비어 있는 DB 장소인데 /places/:id 연결이 끊기면 Alert", async () => {
    mockResolve.mockImplementation(async (p: any) => p);
    fetchMock.mockRejectedValue(new Error("down"));
    render(<TripEditContainer />);
    await act(async () => {
      await props.onSelectPlace({ ...db, latitude: null, longitude: null });
    });
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/places/5");
    expect(alertSpy).toHaveBeenCalledTimes(1);
  });

  test("고르는 중에 검색어를 바꾸면 늦게 온 응답은 버림(선택·Alert 없음)", async () => {
    let resolve!: (p: any) => void;
    mockResolve.mockReturnValue(new Promise((r) => (resolve = r)));
    render(<TripEditContainer />);
    let p!: Promise<void>;
    act(() => {
      p = props.onSelectPlace(db);
    });
    act(() => props.onChangeQuery("다른곳"));
    await act(async () => {
      resolve(db);
      await p;
    });
    expect(props.selectedPlace).toBeNull();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  test("화면을 나간 뒤 늦게 실패해도 Alert를 띄우지 않음", async () => {
    let resolve!: (p: any) => void;
    mockResolve.mockReturnValue(new Promise((r) => (resolve = r)));
    const { unmount } = render(<TripEditContainer />);
    const select = props.onSelectPlace;
    let p!: Promise<void>;
    act(() => {
      p = select(db);
    });
    unmount();
    await act(async () => {
      resolve(null);
      await p;
    });
    expect(alertSpy).not.toHaveBeenCalled();
  });
});

describe("지도 누르기·POI", () => {
  test("지도를 누르면 '선택한 위치'로 바로 선택, 주소가 오면 이름·주소·id를 채움", async () => {
    mockReverse.mockResolvedValue({ placeId: "g-1", name: "시부야역", address: "시부야구" });
    render(<TripEditContainer />);
    act(() => props.onMapLongPress({ latitude: 35.65, longitude: 139.7 }));
    expect(props.selectedPlace).toMatchObject({ id: "tap-35.65-139.7", name: "선택한 위치", latitude: 35.65 });
    await flush();
    expect(props.selectedPlace).toMatchObject({ id: "g-1", name: "시부야역", address: "시부야구" });
    expect(mockReverse).toHaveBeenCalledWith(35.65, 139.7);
  });

  test("주소가 늦게 오는 사이 다른 곳을 누르면 옛 주소로 덮지 않음", async () => {
    let first!: (v: any) => void;
    mockReverse.mockReturnValueOnce(new Promise((r) => (first = r))).mockResolvedValueOnce(null);
    render(<TripEditContainer />);
    act(() => props.onMapLongPress({ latitude: 35.65, longitude: 139.7 }));
    act(() => props.onMapLongPress({ latitude: 35.7, longitude: 139.8 }));
    await act(async () => {
      first({ placeId: "old", name: "옛 곳", address: "" });
    });
    expect(props.selectedPlace).toMatchObject({ name: "선택한 위치", latitude: 35.7 });
  });

  test("POI: '이름\\n원어' 두 줄이면 첫 줄, 상세가 오면 덧붙임", async () => {
    mockPoiDetails.mockResolvedValue({ name: "도쿄 타워", address: "미나토구" });
    render(<TripEditContainer />);
    act(() => props.onPoiClick({ coordinate: { latitude: 35.65, longitude: 139.74 }, name: "도쿄 타워\n東京タワー", placeId: "P1" }));
    expect(props.selectedPlace).toMatchObject({ id: "poi-P1", name: "도쿄 타워" });
    expect(props.query).toBe("");
    await flush();
    expect(props.selectedPlace).toMatchObject({ id: "poi-P1", address: "미나토구" });
  });

  test("POI 이름이 일본어뿐이면 '선택한 위치'(화면에 일본어 안 보이게)", () => {
    render(<TripEditContainer />);
    act(() => props.onPoiClick({ coordinate: { latitude: 35.65, longitude: 139.74 }, name: "東京タワー", placeId: "P2" }));
    expect(props.selectedPlace.name).toBe("선택한 위치");
  });

  test("POI 상세가 늦게 오는 사이 지도를 누르면 그 상세는 버림", async () => {
    let done!: (v: any) => void;
    mockPoiDetails.mockReturnValue(new Promise((r) => (done = r)));
    render(<TripEditContainer />);
    act(() => props.onPoiClick({ coordinate: { latitude: 35.65, longitude: 139.74 }, name: "타워", placeId: "P3" }));
    act(() => props.onMapLongPress({ latitude: 35.7, longitude: 139.8 }));
    await act(async () => {
      done({ name: "타워 상세", address: "주소" });
    });
    expect(props.selectedPlace.name).toBe("선택한 위치");
    expect(props.selectedPlace.address).toBe("");
  });
});

describe("추가", () => {
  test("선택한 곳을 추가: 주소는 notes, 숫자 id만 place_id, 시간이 있으면 time", async () => {
    mockResolve.mockImplementation(async (p: any) => p);
    render(<TripEditContainer />);
    await act(async () => {
      await props.onSelectPlace({ id: 7, name: "아사쿠사", latitude: 35.71, longitude: 139.79, address: "다이토구", thumbnail_url: null });
    });
    let ok: boolean | undefined;
    await act(async () => {
      ok = await props.onAddPlaceAt("15:00");
    });
    expect(ok).toBe(true);
    expect(mockTrip.addSchedule).toHaveBeenCalledWith(11, {
      activity: "아사쿠사",
      notes: "다이토구",
      place_name: "아사쿠사",
      latitude: 35.71,
      longitude: 139.79,
      place_id: 7,
      time: "15:00",
    });
    expect(mockToast).toHaveBeenCalledWith("아사쿠사을(를) Day 1에 추가했어요", "success");
    expect(props.selectedPlace).toBeNull();
  });

  test("지도에서 고른 곳(문자 id·빈 주소)은 place_id null, notes null, time 없음", async () => {
    render(<TripEditContainer />);
    act(() => props.onMapLongPress({ latitude: 35.6, longitude: 139.7 }));
    await act(async () => {
      await props.onAddPlace();
    });
    const body = mockTrip.addSchedule.mock.calls[0][1];
    expect(body.place_id).toBeNull();
    expect(body.notes).toBeNull();
    expect("time" in body).toBe(false);
  });

  test("선택 없이 추가하면 false, 요청 없음", async () => {
    render(<TripEditContainer />);
    let ok: boolean | undefined;
    await act(async () => {
      ok = await props.onAddPlace();
    });
    expect(ok).toBe(false);
    expect(mockTrip.addSchedule).not.toHaveBeenCalled();
  });

  test("추가를 빠르게 두 번 누르면 한 번만 요청", async () => {
    let finish!: () => void;
    mockTrip.addSchedule.mockReturnValue(new Promise<void>((r) => (finish = r)));
    render(<TripEditContainer />);
    act(() => props.onMapLongPress({ latitude: 35.6, longitude: 139.7 }));
    let a!: Promise<boolean>;
    let b!: Promise<boolean>;
    act(() => {
      a = props.onAddPlace();
      b = props.onAddPlace();
    });
    expect(props.addingPlace).toBe(true);
    let second: boolean | undefined;
    await act(async () => {
      finish();
      await a;
      second = await b;
    });
    expect(second).toBe(false);
    expect(mockTrip.addSchedule).toHaveBeenCalledTimes(1);
    expect(props.addingPlace).toBe(false);
  });

  test("추가 실패면 '일정 추가에 실패했어요' Alert, 선택은 그대로", async () => {
    mockTrip.addSchedule.mockRejectedValue(new Error("500"));
    render(<TripEditContainer />);
    act(() => props.onMapLongPress({ latitude: 35.6, longitude: 139.7 }));
    let ok: boolean | undefined;
    await act(async () => {
      ok = await props.onAddPlace();
    });
    expect(ok).toBe(false);
    expect(alertSpy).toHaveBeenCalledWith("오류", "일정 추가에 실패했어요.");
    expect(props.selectedPlace).not.toBeNull();
  });

  test("바로 추가: 구글 자동완성(gpred-)은 resolvePlace로 좌표를 받아 추가", async () => {
    mockResolve.mockResolvedValue({ id: "google-1", name: "이치란", latitude: 35.66, longitude: 139.7, address: "시부야", thumbnail_url: null });
    render(<TripEditContainer />);
    await act(async () => {
      await props.onQuickAdd({ id: "gpred-1", name: "이치란", latitude: 0, longitude: 0, address: "", thumbnail_url: null });
    });
    expect(mockTrip.addSchedule).toHaveBeenCalledWith(11, expect.objectContaining({ activity: "이치란", latitude: 35.66, place_id: null }));
  });

  test("바로 추가: 자동완성 좌표를 못 받으면 Alert + throw(줄에 '추가됨' 안 붙게)", async () => {
    mockResolve.mockResolvedValue(null);
    render(<TripEditContainer />);
    await expect(
      act(async () => {
        await props.onQuickAdd({ id: "gpred-2", name: "x", latitude: 0, longitude: 0, address: "", thumbnail_url: null });
      }),
    ).rejects.toThrow("add failed");
    expect(alertSpy).toHaveBeenCalledWith("장소 정보를 불러오지 못했어요", "잠시 후 다시 시도해주세요.");
    expect(mockTrip.addSchedule).not.toHaveBeenCalled();
  });

  test("바로 추가: 좌표 비는 DB 장소는 /places/:id 200으로 채워 추가", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ latitude: 35.1, longitude: 135.1 }) });
    render(<TripEditContainer />);
    await act(async () => {
      await props.onQuickAdd({ id: 42, name: "가게", address: "", latitude: null, longitude: null });
    });
    expect(mockTrip.addSchedule).toHaveBeenCalledWith(11, expect.objectContaining({ latitude: 35.1, longitude: 135.1, place_id: 42 }));
  });

  // #731(tripedit-quickadd-coords) 이후: 좌표를 못 받으면 넣지 않고 안내(전엔 좌표 없이 추가됐음)
  test("바로 추가: /places/:id 401이면 Alert, 추가하지 않음", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 401, json: async () => ({}) });
    render(<TripEditContainer />);
    // onQuickAdd는 실패를 throw로 알림(view가 '추가됨'을 안 띄우게)
    await act(async () => {
      await expect(props.onQuickAdd({ id: 43, name: "가게2", address: "", latitude: null, longitude: null })).rejects.toThrow("add failed");
    });
    expect(alertSpy).toHaveBeenCalledWith("장소 정보를 불러오지 못했어요", "잠시 후 다시 시도해주세요.");
    expect(mockTrip.addSchedule).not.toHaveBeenCalled();
  });
});

describe("삭제·순서·이름·시간", () => {
  test("같은 일정을 지우는 중에 또 누르면 DELETE는 한 번", async () => {
    let finish!: () => void;
    mockTrip.deleteSchedule.mockReturnValue(new Promise<void>((r) => (finish = r)));
    render(<TripEditContainer />);
    let a!: Promise<void>;
    act(() => {
      a = props.onDelete(5);
      props.onDelete(5);
    });
    await act(async () => {
      finish();
      await a;
    });
    expect(mockTrip.deleteSchedule).toHaveBeenCalledTimes(1);
    // 끝난 뒤엔 다시 지울 수 있음
    mockTrip.deleteSchedule.mockResolvedValue(undefined);
    await act(async () => {
      await props.onDelete(5);
    });
    expect(mockTrip.deleteSchedule).toHaveBeenCalledTimes(2);
  });

  test("삭제 실패면 Alert", async () => {
    mockTrip.deleteSchedule.mockRejectedValue(new Error("x"));
    render(<TripEditContainer />);
    await act(async () => {
      await props.onDelete(5);
    });
    expect(alertSpy).toHaveBeenCalledWith("오류", "일정 삭제에 실패했어요.");
  });

  test("순서 바꾸기: 그날 id로 저장, 실패면 토스트", async () => {
    mockTrip.reorderSchedules.mockRejectedValue(new Error("x"));
    render(<TripEditContainer />);
    act(() => props.onReorder([sch(2, 11, 1, 0), sch(1, 11, 1, 1)]));
    expect(mockTrip.reorderSchedules).toHaveBeenCalledWith(11, [2, 1]);
    await flush();
    expect(mockToast).toHaveBeenCalledWith("순서를 저장하지 못했어요");
  });

  test("이름 바꾸기는 activity·place_name 둘 다, 실패면 오류 토스트", async () => {
    mockTrip.updateSchedule.mockRejectedValue(new Error("x"));
    render(<TripEditContainer />);
    act(() => {
      props.onRename(3, "새 이름");
    });
    expect(mockTrip.updateSchedule).toHaveBeenCalledWith(3, { activity: "새 이름", place_name: "새 이름" });
    await flush();
    expect(mockToast).toHaveBeenCalledWith("이름을 바꾸지 못했어요", "error");
  });

  test("시간 없음(null)은 '00:00'으로 저장", () => {
    render(<TripEditContainer />);
    act(() => {
      props.onSetTime(3, null);
      props.onSetTime(4, "09:30");
    });
    expect(mockTrip.updateSchedule.mock.calls).toEqual([
      [3, { time: "00:00" }],
      [4, { time: "09:30" }],
    ]);
  });

  test("완료는 뒤로", () => {
    render(<TripEditContainer />);
    props.onDone();
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });
});
