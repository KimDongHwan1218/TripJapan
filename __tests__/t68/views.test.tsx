// 화면 테스트 68차 — 일정 Day 화면(TripMap)·일정 빈 화면(EmptyTrip)·시간 휠·사진 격자 — 로딩·빈·오류·경계값.
// 지도(ScheduleMap)·추천 훅(useTaviPick)·크게 보기(ImageLightbox)는 목 — 받은 props만 본다. 코드 동작 변경 없음. 2026-12-25 오토파일럿(tests-screens-68)
import React from "react";
import { FlatList } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { CITY_META } from "@/constants/cities";
import type { Schedule, Trip, TripDay } from "@/contexts/TripContext";
import { EmptyTrip, TripMap, type VisitedPlace } from "@/screens/schedules/components/ScheduleViews";
import TimeWheelPicker from "@/screens/schedules/components/TimeWheelPicker";
import ImageGrid from "@/components/ui/ImageGrid";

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
jest.mock("@/screens/home/components/sections/shared", () => ({ useTaviPick: () => mockPick }));

const mockLightbox: { current: any } = { current: null };
jest.mock("@/components/ui/ImageLightbox", () => ({
  __esModule: true,
  default: (props: any) => {
    mockLightbox.current = props;
    return null;
  },
}));

beforeEach(() => {
  mockMapProps.current = null;
  mockPick.places = [];
  mockPick.openPlace.mockReset();
  mockLightbox.current = null;
});

// ───────────────────────── TripMap ─────────────────────────
const trip: Trip = { id: 1, city: "Osaka", start_date: "2030-03-10", end_date: "2030-03-12" } as Trip;
const day = (id: number, date: string): TripDay => ({ id, trip_id: 1, date }) as TripDay;
let nextId = 1000;
const sc = (activity: string, over: Partial<Schedule> = {}): Schedule =>
  ({ id: nextId++, trip_day_id: 1, activity, notes: null, time: "", place_name: activity, latitude: 34.69, longitude: 135.5, place_id: null, ...over }) as Schedule;

type MP = React.ComponentProps<typeof TripMap>;
function setupMap(over: Partial<MP> = {}) {
  const p: MP = {
    activeTrip: trip,
    schedulesByDay: [
      { day: day(11, "2030-03-10"), schedules: [] },
      { day: day(12, "2030-03-11"), schedules: [] },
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

describe("TripMap — 빈 날·경계", () => {
  it("일정이 없는 날: 장소 수 없이 Day 머리와 '+ 장소 추가'만", () => {
    setupMap();
    expect(screen.getByText(/1일째 · 3\.10/)).toBeTruthy();
    expect(screen.queryByText(/곳$/)).toBeNull();
    expect(screen.getByText("+ 장소 추가")).toBeTruthy();
  });

  it("일차 목록이 비면(currentDayIndex 범위 밖) Day 머리·추가 버튼을 숨기고 지도엔 빈 일정", () => {
    setupMap({ schedulesByDay: [], currentDayIndex: 0 });
    expect(screen.queryByText(/일째/)).toBeNull();
    expect(screen.queryByText("+ 장소 추가")).toBeNull();
    expect(mockMapProps.current.schedules).toEqual([]);
  });

  it("범위 밖 일차에서 지도를 눌러도 편집으로 가지 않음", () => {
    const p = setupMap({ currentDayIndex: 5 });
    fireEvent.press(screen.getByLabelText("지도 크게 보기"));
    expect(p.onEditDay).not.toHaveBeenCalled();
  });

  it("end_date가 비면 시작 날짜만", () => {
    setupMap({ activeTrip: { ...trip, end_date: "" } as Trip });
    expect(screen.queryByText(/ – /)).toBeNull();
  });

  it("두 번째 칩을 누르면 onSelectDay(1)", () => {
    const p = setupMap();
    fireEvent.press(screen.getByLabelText("2일째 3.11"));
    expect(p.onSelectDay).toHaveBeenCalledWith(1);
  });

});

describe("TripMap — 시간 열·이동 구간", () => {
  it("'00:00'으로 시작하는 시간은 시간 없음으로 보고 번호 원", () => {
    const a = sc("오사카성", { time: "00:00:00" });
    setupMap({ schedulesByDay: [{ day: day(11, "2030-03-10"), schedules: [a] }] });
    expect(screen.queryByText("00:00")).toBeNull();
    expect(screen.getByText("1")).toBeTruthy();
  });

  it("초가 붙은 시간은 HH:MM까지만", () => {
    const a = sc("도톤보리", { time: "18:30:00" });
    setupMap({ schedulesByDay: [{ day: day(11, "2030-03-10"), schedules: [a] }] });
    expect(screen.getByText("18:30")).toBeTruthy();
  });

  it("경로 구간 duration이 '-'면 이동 줄을 숨김", () => {
    const a = sc("A");
    const b = sc("B");
    setupMap({
      schedulesByDay: [{ day: day(11, "2030-03-10"), schedules: [a, b] }],
      mapSchedules: [a, b],
      routeInfo: { segments: [{ duration: "-", distance: "-" }] } as any,
    });
    expect(screen.queryByText(/도보/)).toBeNull();
  });

  it("마지막 줄엔 이동 구간을 붙이지 않음(구간 1개 → 도보 1번)", () => {
    const a = sc("A");
    const b = sc("B");
    setupMap({
      schedulesByDay: [{ day: day(11, "2030-03-10"), schedules: [a, b] }],
      mapSchedules: [a, b],
      routeInfo: { segments: [{ duration: "10분", distance: "800 m" }, { duration: "99분", distance: "9 km" }] } as any,
    });
    expect(screen.getAllByText(/도보/)).toHaveLength(1);
    expect(screen.getByText("도보 10분 · 800 m")).toBeTruthy();
  });

  it("오늘이고 시간이 있는 일정: 지난 것 뒤 첫 일정에 시간이 그대로, 시간 없는 첫 미래 칸은 '다음'", () => {
    jest.useFakeTimers({ now: new Date(2030, 2, 10, 12, 0, 0) });
    try {
      const a = sc("아침", { time: "08:00:00" });
      const b = sc("점심없음", { time: "" });
      setupMap({ schedulesByDay: [{ day: day(11, "2030-03-10"), schedules: [a, b] }] });
      expect(screen.getByText("08:00")).toBeTruthy();
      expect(screen.getByText("다음")).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });

  it("오늘이어도 시간이 하나도 없으면 '다음' 강조 없음", () => {
    jest.useFakeTimers({ now: new Date(2030, 2, 10, 12, 0, 0) });
    try {
      setupMap({ schedulesByDay: [{ day: day(11, "2030-03-10"), schedules: [sc("A"), sc("B")] }] });
      expect(screen.queryByText("다음")).toBeNull();
      expect(screen.getByText("2")).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });

  it("줄을 누르면 그날 편집(onEditDay(dayId, date))", () => {
    const a = sc("A");
    const p = setupMap({ schedulesByDay: [{ day: day(77, "2030-03-10"), schedules: [a] }] });
    fireEvent.press(screen.getByText("A"));
    expect(p.onEditDay).toHaveBeenCalledWith(77, "2030-03-10");
  });
});

describe("TripMap — 가볼 곳 사진 줄", () => {
  it("추천이 없으면 구역째 숨김", () => {
    setupMap();
    expect(screen.queryByText(/에서 가볼 곳/)).toBeNull();
  });

  it("http(비 https) 사진·이름 일본어는 거르고 나머지만, 모두 걸리면 숨김", () => {
    mockPick.places = [
      { id: 1, name: "A", name_ko: "", thumbnail_url: "http://x.test/a.jpg", category: null },
      { id: 2, name: "大阪城", name_ko: "", thumbnail_url: "https://x.test/b.jpg", category: null },
    ];
    setupMap();
    expect(screen.queryByText(/에서 가볼 곳/)).toBeNull();
  });

  it("name_ko가 한국어면 원래 이름이 일본어여도 보임, 누르면 openPlace", () => {
    const pl = { id: 3, name: "大阪城", name_ko: "오사카성", thumbnail_url: "https://x.test/c.jpg", category: null };
    mockPick.places = [pl];
    setupMap();
    expect(screen.getByText(/오사카에서 가볼 곳/)).toBeTruthy();
    fireEvent.press(screen.getByText("오사카성"));
    expect(mockPick.openPlace).toHaveBeenCalledWith(pl);
  });
});

// ───────────────────────── EmptyTrip ─────────────────────────
const ended = { id: 2, city: "Fukuoka", start_date: "2026-12-10", end_date: "2026-12-14" } as unknown as Trip;
const vp = (id: number, reviewed: boolean, over: Partial<VisitedPlace> = {}): VisitedPlace => ({
  id,
  name: `장소${id}`,
  address: "후쿠오카 하카타구",
  category: null,
  thumbnail_url: null,
  reviewed,
  ...over,
});
type EP = React.ComponentProps<typeof EmptyTrip>;
function setupEmpty(over: Partial<EP> = {}) {
  const p: EP = {
    onPressCity: jest.fn(),
    onPressOtherCity: jest.fn(),
    onPressViewHistory: jest.fn(),
    hasTrips: false,
    recentlyEndedTrip: null,
    visitedPlaces: [],
    visitedPlacesLoading: false,
    visitedPlacesError: false,
    onRetryVisitedPlaces: jest.fn(),
    onWriteVisitedReview: jest.fn(),
    onPublishTripReview: jest.fn(),
    ...over,
  };
  render(<EmptyTrip {...p} />);
  return p;
}

describe("EmptyTrip — 다녀온 여행 구역", () => {
  it("여행이 하나도 없으면 '어디로 떠날까요?', 여행기록 줄 없음", () => {
    setupEmpty();
    expect(screen.getByText("어디로\n떠날까요?")).toBeTruthy();
    expect(screen.queryByText("여행기록")).toBeNull();
  });

  it("끝난 여행이 있어도 다녀온 곳 0곳·로딩/오류 아님이면 구역 숨김, 제목은 '다음엔'", () => {
    setupEmpty({ recentlyEndedTrip: ended });
    expect(screen.queryByText(/여행은 어떠셨나요/)).toBeNull();
    expect(screen.getByText("다음엔 어디로\n떠날까요?")).toBeTruthy();
  });

  it("로딩 중이고 목록이 비면 질문 제목은 보이고 리뷰 개수 줄은 없음", () => {
    setupEmpty({ recentlyEndedTrip: ended, visitedPlacesLoading: true });
    expect(screen.getByText("후쿠오카 여행은 어떠셨나요?")).toBeTruthy();
    expect(screen.queryByText(/리뷰 \d+\//)).toBeNull();
  });

  it("로딩 중이어도 이미 받은 목록이 있으면 목록을 그대로", () => {
    setupEmpty({ recentlyEndedTrip: ended, visitedPlacesLoading: true, visitedPlaces: [vp(1, false)] });
    expect(screen.getByText("장소1")).toBeTruthy();
  });

  it("오류면 목록 대신 안내와 다시 시도", () => {
    const p = setupEmpty({ recentlyEndedTrip: ended, visitedPlacesError: true, visitedPlaces: [vp(1, false)] });
    expect(screen.queryByText("장소1")).toBeNull();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(p.onRetryVisitedPlaces).toHaveBeenCalled();
  });

  it("리뷰 0곳이면 '여행후기로 올리기' 버튼 없음, 리뷰 쓰기 누르면 그 장소", () => {
    const pl = vp(5, false);
    const p = setupEmpty({ recentlyEndedTrip: ended, visitedPlaces: [pl] });
    expect(screen.getByText("리뷰 0/1곳")).toBeTruthy();
    expect(screen.queryByText("리뷰 모아 여행후기로 올리기")).toBeNull();
    fireEvent.press(screen.getByText("리뷰 쓰기"));
    expect(p.onWriteVisitedReview).toHaveBeenCalledWith(pl);
  });

  it("리뷰 다 쓴 곳은 '작성 완료', 1곳 이상이면 여행후기 버튼", () => {
    const p = setupEmpty({ recentlyEndedTrip: ended, visitedPlaces: [vp(1, true), vp(2, false)] });
    expect(screen.getByText("리뷰 1/2곳")).toBeTruthy();
    expect(screen.getByText("작성 완료")).toBeTruthy();
    fireEvent.press(screen.getByText("리뷰 모아 여행후기로 올리기"));
    expect(p.onPublishTripReview).toHaveBeenCalled();
  });

  it("오류여도 리뷰한 곳이 있으면 여행후기 버튼은 남음", () => {
    setupEmpty({ recentlyEndedTrip: ended, visitedPlacesError: true, visitedPlaces: [vp(1, true)] });
    expect(screen.getByText("리뷰 모아 여행후기로 올리기")).toBeTruthy();
  });
});

describe("EmptyTrip — 도시 고르기", () => {
  it("도시 사진 6개와 '다른 도시' 개수(전체 - 6)", () => {
    setupEmpty();
    expect(screen.getByText(`나고야·나라·요코하마 등 ${Object.keys(CITY_META).length - 6}곳`)).toBeTruthy();
  });

  it("도시 사진을 누르면 그 도시 코드", () => {
    const p = setupEmpty();
    fireEvent.press(screen.getByText(CITY_META.Sapporo.label.ko));
    expect(p.onPressCity).toHaveBeenCalledWith("Sapporo");
  });

  it("다른 도시 → onPressOtherCity, 여행이 있으면 여행기록 줄", () => {
    const p = setupEmpty({ hasTrips: true });
    fireEvent.press(screen.getByText("다른 도시"));
    fireEvent.press(screen.getByText("여행기록"));
    expect(p.onPressOtherCity).toHaveBeenCalled();
    expect(p.onPressViewHistory).toHaveBeenCalled();
  });
});

// ───────────────────────── TimeWheelPicker ─────────────────────────
function wheels() {
  const lists = screen.UNSAFE_getAllByType(FlatList);
  return { hour: lists[0], minute: lists[1] };
}
const scrollEnd = (list: any, y: number) => act(() => list.props.onMomentumScrollEnd({ nativeEvent: { contentOffset: { y } } }));

describe("TimeWheelPicker", () => {
  it("시 24칸, 분 10분 단위 6칸", () => {
    render(<TimeWheelPicker value="09:30" onChange={jest.fn()} />);
    const { hour, minute } = wheels();
    expect(hour.props.data).toHaveLength(24);
    expect(hour.props.data[0]).toBe("00");
    expect(hour.props.data[23]).toBe("23");
    expect(minute.props.data).toEqual(["00", "10", "20", "30", "40", "50"]);
  });

  it("10분 단위가 아닌 분(15)은 목록에 끼워 정렬", () => {
    render(<TimeWheelPicker value="09:15" onChange={jest.fn()} />);
    expect(wheels().minute.props.data).toEqual(["00", "10", "15", "20", "30", "40", "50"]);
  });

  it("두 자리가 아닌 분('5')은 끼워 넣지 않음", () => {
    render(<TimeWheelPicker value="09:5" onChange={jest.fn()} />);
    expect(wheels().minute.props.data).toHaveLength(6);
  });

  it("시 휠을 멈추면 반올림한 칸의 시와 현재 분", () => {
    const onChange = jest.fn();
    render(<TimeWheelPicker value="09:30" onChange={onChange} />);
    scrollEnd(wheels().hour, 44 * 13 + 20);
    expect(onChange).toHaveBeenCalledWith("13:30");
  });

  it("분 휠을 멈추면 현재 시와 그 칸의 분", () => {
    const onChange = jest.fn();
    render(<TimeWheelPicker value="09:30" onChange={onChange} />);
    scrollEnd(wheels().minute, 44 * 5);
    expect(onChange).toHaveBeenCalledWith("09:50");
  });

  it("끼워 넣은 분이 있으면 분 칸 번호가 그만큼 밀림(15 사이 끼움 → 3번째 칸은 20)", () => {
    const onChange = jest.fn();
    render(<TimeWheelPicker value="09:15" onChange={onChange} />);
    scrollEnd(wheels().minute, 44 * 3);
    expect(onChange).toHaveBeenCalledWith("09:20");
  });

  it("경계: 휠이 마지막 칸을 넘으면 undefined가 그대로 들어감(의심점)", () => {
    const onChange = jest.fn();
    render(<TimeWheelPicker value="09:30" onChange={onChange} />);
    scrollEnd(wheels().hour, 44 * 30);
    expect(onChange).toHaveBeenCalledWith("undefined:30");
  });

  it("빈 값('')이어도 그리고, 분 휠 멈추면 시 없이 ':00'(의심점)", () => {
    const onChange = jest.fn();
    render(<TimeWheelPicker value="" onChange={onChange} />);
    scrollEnd(wheels().minute, 0);
    expect(onChange).toHaveBeenCalledWith(":00");
  });
});

// ───────────────────────── ImageGrid ─────────────────────────
const layout = (w: number) => fireEvent(screen.UNSAFE_root.findAll((n: any) => typeof n.props.onLayout === "function")[0], "layout", { nativeEvent: { layout: { width: w, height: 0 } } });

describe("ImageGrid", () => {
  it("사진이 없으면 아무것도 그리지 않음", () => {
    const { toJSON } = render(<ImageGrid images={[]} />);
    expect(toJSON()).toBeNull();
  });

  it("1장: 폭을 몰라도 바로 보이고 누르면 크게 보기 0번", () => {
    render(<ImageGrid images={["https://x.test/1.jpg"]} />);
    expect(mockLightbox.current.visible).toBe(false);
    fireEvent.press(screen.getByLabelText("사진 크게 보기"));
    expect(mockLightbox.current.visible).toBe(true);
    expect(mockLightbox.current.initialIndex).toBe(0);
  });

  it("빈 주소(서명 주소를 뺀 자리) 1장은 눌러도 크게 보기 안 열림", () => {
    render(<ImageGrid images={[""]} />);
    fireEvent.press(screen.getByLabelText("사진 크게 보기"));
    expect(mockLightbox.current.visible).toBe(false);
  });

  it("2장: 폭이 0이면 아직 안 그림, 폭을 알면 두 칸", () => {
    render(<ImageGrid images={["https://x.test/1.jpg", "https://x.test/2.jpg"]} />);
    expect(screen.queryByLabelText("사진 2장째 크게 보기")).toBeNull();
    layout(204);
    fireEvent.press(screen.getByLabelText("사진 2장째 크게 보기"));
    expect(mockLightbox.current.initialIndex).toBe(1);
  });

  it("3장 이상 + 폭: 큰 칸 1장째, 나머지 '+N' 표시", () => {
    render(<ImageGrid images={["https://a/1", "https://a/2", "https://a/3", "https://a/4", "https://a/5"]} />);
    layout(300);
    expect(screen.getByLabelText("사진 1장째 크게 보기")).toBeTruthy();
    expect(screen.getByText("+2")).toBeTruthy();
  });

  it("정확히 3장이면 '+N' 없음", () => {
    render(<ImageGrid images={["https://a/1", "https://a/2", "https://a/3"]} />);
    layout(300);
    expect(screen.queryByText(/^\+\d/)).toBeNull();
  });

  it("크게 보기엔 빈 주소까지 원래 배열 그대로 넘김", () => {
    const imgs = ["https://a/1", "", "https://a/3"];
    render(<ImageGrid images={imgs} />);
    expect(mockLightbox.current.images).toBe(imgs);
  });
});
