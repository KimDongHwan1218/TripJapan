// 일정 Day 화면(screens/schedules/components/ScheduleViews TripMap) — 제목 날짜 범위(당일치기 한 번만), Day 칩·접근성 이름,
// Day 머리 "N일째 · 날짜 (요일)"·장소 수, 시간 열('다음'·번호 원), 이동 구간("도보 …" — 경로 못 찾은 '-'·좌표 없는 일정 사이는 숨김),
// 지도 핀 번호 = 목록 순번, 누르면 그날 편집, 가볼 곳 사진 줄(사진·일본어 이름 거름, 8개까지). 2026-12-24 오토파일럿(tests-screens-30)
// 지도(ScheduleMap)와 추천 훅(useTaviPick)은 목 — 지도는 받은 props만 확인.
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { Schedule, Trip, TripDay } from "@/contexts/TripContext";
import type { RouteInfo } from "@/hooks/useRouteInfo";
import { TripMap } from "@/screens/schedules/components/ScheduleViews";

const mockMapProps: { current: any } = { current: null };
jest.mock("@/screens/schedules/components/ScheduleMap", () => {
  const R = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: R.forwardRef((props: any, _ref: any) => {
      mockMapProps.current = props;
      return <View testID="schedule-map" />;
    }),
  };
});

const mockPick = { places: [] as any[], openPlace: jest.fn() };
const mockPickRegion: { current: string | undefined } = { current: undefined };
jest.mock("@/screens/home/components/sections/shared", () => ({
  useTaviPick: (region: string) => {
    mockPickRegion.current = region;
    return mockPick;
  },
}));

const trip: Trip = { id: 1, city: "Osaka", start_date: "2030-03-10", end_date: "2030-03-12" };
const day = (id: number, date: string): TripDay => ({ id, trip_id: 1, date });
let nextId = 100;
const sc = (activity: string, over: Partial<Schedule> = {}): Schedule => ({
  id: nextId++,
  trip_day_id: 1,
  activity,
  notes: null,
  time: "",
  place_name: activity,
  latitude: 34.69,
  longitude: 135.5,
  place_id: null,
  ...over,
});

type P = React.ComponentProps<typeof TripMap>;
function setup(over: Partial<P> = {}) {
  const p: P = {
    activeTrip: trip,
    schedulesByDay: [
      { day: day(11, "2030-03-10"), schedules: [] },
      { day: day(12, "2030-03-11"), schedules: [] },
      { day: day(13, "2030-03-12"), schedules: [] },
    ],
    currentDayIndex: 0,
    onSelectDay: jest.fn(),
    mapRef: { current: null },
    mapSchedules: [],
    routeInfo: null,
    categoryLabels: {},
    onEditDay: jest.fn(),
    onPressViewHistory: jest.fn(),
    ...over,
  };
  render(<TripMap {...p} />);
  return p;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockMapProps.current = null;
  mockPick.places = [];
});

describe("TripMap 제목·칩·머리", () => {
  it("제목은 도시 이름 + 시작 – 끝 날짜(월.일)", () => {
    setup();
    expect(screen.getByText(/오사카/)).toBeTruthy();
    expect(screen.getByText("3.10 – 3.12")).toBeTruthy();
  });

  it("당일치기(시작=끝)면 날짜를 한 번만(38회차 CI 437)", () => {
    setup({ activeTrip: { ...trip, end_date: "2030-03-10" }, schedulesByDay: [{ day: day(11, "2030-03-10"), schedules: [] }] });
    // 제목 날짜 + Day 칩 날짜 = 2곳
    expect(screen.getAllByText("3.10")).toHaveLength(2);
    expect(screen.queryByText(/–/)).toBeNull();
  });

  it("끝 날짜가 비어 있어도 시작 날짜만 그림", () => {
    setup({ activeTrip: { ...trip, end_date: "" } });
    expect(screen.getAllByText("3.10")).toHaveLength(2);
    expect(screen.queryByText(/–/)).toBeNull();
  });

  it("Day 칩은 날짜만, 접근성 이름은 'N일째 날짜'", () => {
    setup();
    expect(screen.getByLabelText("1일째 3.10")).toBeTruthy();
    expect(screen.getByLabelText("2일째 3.11")).toBeTruthy();
    expect(screen.getByLabelText("3일째 3.12")).toBeTruthy();
  });

  it("현재 Day 칩만 selected", () => {
    setup({ currentDayIndex: 1 });
    expect(screen.getByLabelText("2일째 3.11").props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByLabelText("1일째 3.10").props.accessibilityState).toMatchObject({ selected: false });
  });

  it("칩을 누르면 그 칸 번호로 onSelectDay", () => {
    const p = setup();
    fireEvent.press(screen.getByLabelText("3일째 3.12"));
    expect(p.onSelectDay).toHaveBeenCalledWith(2);
  });

  it("Day 머리는 'N일째 · 월.일 (요일)' — 2030-03-11은 월요일", () => {
    setup({ currentDayIndex: 1 });
    expect(screen.getByText("2일째 · 3.11 (월)")).toBeTruthy();
  });

  it("장소가 없으면 'N곳'을 안 그리고 '+ 장소 추가'만", () => {
    setup();
    expect(screen.queryByText(/곳$/)).toBeNull();
    expect(screen.getByText("+ 장소 추가")).toBeTruthy();
  });

  it("currentDayIndex가 범위 밖이면 머리·추가 버튼 없이 그려짐(죽지 않음)", () => {
    setup({ currentDayIndex: 9 });
    expect(screen.queryByText(/일째 ·/)).toBeNull();
    expect(screen.queryByText("+ 장소 추가")).toBeNull();
  });

  it("여행기록 아이콘(maestro ci_trip이 찾는 이름)을 누르면 onPressViewHistory", () => {
    const p = setup();
    fireEvent.press(screen.getByLabelText("여행기록"));
    expect(p.onPressViewHistory).toHaveBeenCalledTimes(1);
  });
});

describe("TripMap 일정 줄", () => {
  const past = (schedules: Schedule[]) => [{ day: day(11, "2020-01-01"), schedules }];

  it("장소 수 'N곳'과 이름을 순서대로", () => {
    const a = sc("오사카성"), b = sc("도톤보리");
    setup({ schedulesByDay: past([a, b]) });
    expect(screen.getByText("2곳")).toBeTruthy();
    expect(screen.getByText("오사카성")).toBeTruthy();
    expect(screen.getByText("도톤보리")).toBeTruthy();
  });

  it("시간이 있으면 HH:MM(초는 자름), 없거나 00:00이면 번호 원", () => {
    const a = sc("A", { time: "09:30:00" }), b = sc("B", { time: "00:00:00" }), c = sc("C", { time: "" });
    setup({ schedulesByDay: past([a, b, c]) });
    expect(screen.getByText("09:30")).toBeTruthy();
    expect(screen.queryByText("00:00")).toBeNull();
    expect(screen.getByText("2")).toBeTruthy();
    expect(screen.getByText("3")).toBeTruthy();
  });

  it("종류 라벨은 categoryLabels[일정 id]로", () => {
    const a = sc("A");
    setup({ schedulesByDay: past([a]), categoryLabels: { [a.id]: "관광" } });
    expect(screen.getByText("관광")).toBeTruthy();
  });

  it("줄·지도·'+ 장소 추가'를 누르면 그날(day id, date)로 onEditDay", () => {
    const a = sc("A");
    const p = setup({ schedulesByDay: past([a]) });
    fireEvent.press(screen.getByText("A"));
    fireEvent.press(screen.getByLabelText("지도 크게 보기"));
    fireEvent.press(screen.getByText("+ 장소 추가"));
    expect(p.onEditDay).toHaveBeenCalledTimes(3);
    expect(p.onEditDay).toHaveBeenCalledWith(11, "2020-01-01");
  });

  it("앞으로의 날은 강조 없음('다음' 없음)", () => {
    const a = sc("A", { time: "10:00" }), b = sc("B");
    setup({ schedulesByDay: [{ day: day(11, "2099-01-01"), schedules: [a, b] }] });
    expect(screen.queryByText("다음")).toBeNull();
  });

  describe("오늘", () => {
    beforeEach(() => jest.useFakeTimers({ now: new Date(2030, 2, 10, 12, 0) }));
    afterEach(() => jest.useRealTimers());

    it("지나지 않은 첫 일정이 시간 없는 줄이면 번호 대신 '다음'", () => {
      const a = sc("A", { time: "09:00" }), b = sc("B"), c = sc("C", { time: "18:00" });
      setup({ schedulesByDay: [{ day: day(11, "2030-03-10"), schedules: [a, b, c] }] });
      expect(screen.getByText("다음")).toBeTruthy();
      expect(screen.queryByText("2")).toBeNull();
      expect(screen.getByText("09:00")).toBeTruthy();
      expect(screen.getByText("18:00")).toBeTruthy();
    });

    it("시간이 하나도 없으면 '다음' 강조를 안 함", () => {
      const a = sc("A"), b = sc("B");
      setup({ schedulesByDay: [{ day: day(11, "2030-03-10"), schedules: [a, b] }] });
      expect(screen.queryByText("다음")).toBeNull();
      expect(screen.getByText("1")).toBeTruthy();
    });

    it("다음 갈 곳에 시간이 있으면 '다음' 대신 그 시간", () => {
      const a = sc("A", { time: "09:00" }), b = sc("B", { time: "15:00" });
      setup({ schedulesByDay: [{ day: day(11, "2030-03-10"), schedules: [a, b] }] });
      expect(screen.queryByText("다음")).toBeNull();
      expect(screen.getByText("15:00")).toBeTruthy();
    });
  });
});

describe("TripMap 이동 구간", () => {
  const d = (schedules: Schedule[]) => [{ day: day(11, "2020-01-01"), schedules }];
  const route = (segments: { duration: string; distance: string }[]): RouteInfo => ({ segments: segments as any, polylinePoints: [{ latitude: 1, longitude: 2 }] });

  it("구간 시간·거리를 '도보 15분 · 1.2 km'로 첫 줄에만", () => {
    const a = sc("A"), b = sc("B");
    setup({ schedulesByDay: d([a, b]), mapSchedules: [a, b], routeInfo: route([{ duration: "15분", distance: "1.2 km" }]) });
    expect(screen.getAllByText("도보 15분 · 1.2 km")).toHaveLength(1);
  });

  it("경로를 못 찾은 구간('-')은 숨김", () => {
    const a = sc("A"), b = sc("B");
    setup({ schedulesByDay: d([a, b]), mapSchedules: [a, b], routeInfo: route([{ duration: "-", distance: "-" }]) });
    expect(screen.queryByText(/도보/)).toBeNull();
  });

  it("routeInfo가 없으면 구간 없음", () => {
    const a = sc("A"), b = sc("B");
    setup({ schedulesByDay: d([a, b]), mapSchedules: [a, b], routeInfo: null });
    expect(screen.queryByText(/도보/)).toBeNull();
  });

  it("사이에 좌표 없는 일정이 끼면 지도 구간(A→C)을 A→B 줄에 붙이지 않음", () => {
    const a = sc("A"), b = sc("B", { latitude: null, longitude: null }), c = sc("C");
    setup({ schedulesByDay: d([a, b, c]), mapSchedules: [a, c], routeInfo: route([{ duration: "20분", distance: "2 km" }]) });
    expect(screen.queryByText(/도보/)).toBeNull();
  });

  it("좌표 있는 일정이 연달아 있으면 각 줄에 자기 구간", () => {
    const a = sc("A"), b = sc("B"), c = sc("C");
    setup({
      schedulesByDay: d([a, b, c]),
      mapSchedules: [a, b, c],
      routeInfo: route([{ duration: "5분", distance: "400 m" }, { duration: "12분", distance: "1 km" }]),
    });
    expect(screen.getByText("도보 5분 · 400 m")).toBeTruthy();
    expect(screen.getByText("도보 12분 · 1 km")).toBeTruthy();
  });
});

describe("TripMap 지도 props", () => {
  it("일정·경로·도시·높이 120을 지도에 넘김", () => {
    const a = sc("A");
    const ri: RouteInfo = { segments: [], polylinePoints: [{ latitude: 3, longitude: 4 }] };
    setup({ schedulesByDay: [{ day: day(11, "2020-01-01"), schedules: [a] }], mapSchedules: [a], routeInfo: ri });
    expect(mockMapProps.current.schedules).toEqual([a]);
    expect(mockMapProps.current.routePoints).toEqual(ri.polylinePoints);
    expect(mockMapProps.current.city).toBe("Osaka");
    expect(mockMapProps.current.height).toBe(120);
  });

  it("핀 번호 = 목록 순번(좌표 없는 일정이 끼어도 어긋나지 않음, 17회차)", () => {
    const a = sc("A"), b = sc("B", { latitude: null, longitude: null }), c = sc("C");
    setup({ schedulesByDay: [{ day: day(11, "2020-01-01"), schedules: [a, b, c] }], mapSchedules: [a, c] });
    expect(mockMapProps.current.numberOf(a, 0)).toBe(1);
    expect(mockMapProps.current.numberOf(c, 1)).toBe(3);
  });
});

describe("TripMap 가볼 곳", () => {
  const pl = (id: number, over: Record<string, unknown> = {}) => ({
    id,
    name: `place${id}`,
    name_ko: `가볼곳${id}`,
    category: "attraction",
    thumbnail_url: `https://img.test/${id}.jpg`,
    ...over,
  });

  it("여행 도시로 추천을 받음", () => {
    setup();
    expect(mockPickRegion.current).toBe("Osaka");
  });

  it("추천이 없으면 구역째 숨김", () => {
    setup();
    expect(screen.queryByText("오사카에서 가볼 곳")).toBeNull();
  });

  it("사진 없는 곳·더미 사진·일본어 이름은 거르고, 남은 곳으로 구역 제목", () => {
    mockPick.places = [
      pl(1),
      pl(2, { thumbnail_url: null }),
      pl(3, { thumbnail_url: "https://dummy.image/place_3.jpg" }),
      pl(4, { name_ko: null, name: "大阪城" }),
      pl(5, { name_ko: null, name: "Osaka Castle" }),
    ];
    setup();
    expect(screen.getByText("오사카에서 가볼 곳")).toBeTruthy();
    expect(screen.getByLabelText("가볼곳1")).toBeTruthy();
    expect(screen.queryByLabelText("가볼곳2")).toBeNull();
    expect(screen.queryByLabelText("가볼곳3")).toBeNull();
    expect(screen.queryByLabelText("大阪城")).toBeNull();
    expect(screen.getByLabelText("Osaka Castle")).toBeTruthy();
  });

  it("최대 8곳까지", () => {
    mockPick.places = Array.from({ length: 12 }, (_, i) => pl(i + 1));
    setup();
    expect(screen.getByLabelText("가볼곳8")).toBeTruthy();
    expect(screen.queryByLabelText("가볼곳9")).toBeNull();
  });

  it("누르면 그 장소로 openPlace", () => {
    mockPick.places = [pl(1)];
    setup();
    fireEvent.press(screen.getByLabelText("가볼곳1"));
    expect(mockPick.openPlace).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));
  });
});
