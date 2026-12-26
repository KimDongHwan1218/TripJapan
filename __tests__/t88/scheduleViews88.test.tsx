// 88차: 일정 탭 Day 화면(TripMap)과 여행 없을 때 화면(EmptyTrip) — screens/schedules/components/ScheduleViews.tsx
import React from "react";
import { Text as RNText } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { EmptyTrip, TripMap, type VisitedPlace } from "@/screens/schedules/components/ScheduleViews";
import { CITY_META } from "@/constants/cities";
import type { Schedule, Trip, TripDay } from "@/contexts/TripContext";

// 작은 지도는 받은 props만 확인(위치 권한·지도 계산은 범위 밖)
const mockMapProps: Record<string, any>[] = [];
jest.mock("@/screens/schedules/components/ScheduleMap", () => {
  const R = jest.requireActual("react");
  const { Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: R.forwardRef((props: Record<string, any>, _ref: unknown) => {
      mockMapProps.push(props);
      return <Text>{`map:${props.schedules.length}`}</Text>;
    }),
  };
});
let mockPlaces: any[] = [];
const mockOpenPlace = jest.fn();
jest.mock("@/screens/home/components/sections/shared", () => ({
  ...jest.requireActual("@/screens/home/components/sections/shared"),
  useTaviPick: () => ({ places: mockPlaces, openPlace: mockOpenPlace }),
}));

const JA = /[\u3040-\u30ff]/;

const trip = (over: Partial<Trip> = {}): Trip => ({ id: 1, city: "Tokyo", start_date: "2030-01-07", end_date: "2030-01-09", ...over });
const day = (id: number, date: string): TripDay => ({ id, trip_id: 1, date });
const sc = (id: number, over: Partial<Schedule> = {}): Schedule => ({
  id,
  trip_day_id: 10,
  activity: `장소${id}`,
  notes: null,
  time: "",
  place_name: `장소${id}`,
  latitude: 35.6,
  longitude: 139.7,
  place_id: null,
  ...over,
});

function renderMap(over: Partial<React.ComponentProps<typeof TripMap>> = {}) {
  const props: React.ComponentProps<typeof TripMap> = {
    activeTrip: trip(),
    schedulesByDay: [
      { day: day(10, "2030-01-07"), schedules: [sc(1, { time: "09:30:00" }), sc(2)] },
      { day: day(11, "2030-01-08"), schedules: [] },
    ],
    currentDayIndex: 0,
    onSelectDay: jest.fn(),
    mapRef: { current: null },
    mapSchedules: [sc(1, { time: "09:30:00" }), sc(2)],
    routeInfo: null,
    categoryLabels: {},
    onEditDay: jest.fn(),
    onPressViewHistory: jest.fn(),
    ...over,
  };
  render(<TripMap {...props} />);
  return props;
}

beforeEach(() => {
  mockMapProps.length = 0;
  mockPlaces = [];
  mockOpenPlace.mockClear();
});

describe("TripMap(일정 Day 화면)", () => {
  it("제목은 도시 한국어 이름 + 시작–끝 날짜", () => {
    renderMap();
    expect(screen.getByText(`${CITY_META.Tokyo.label.ko} 1.7 – 1.9`)).toBeTruthy();
  });

  it("당일치기(시작=끝)는 날짜 한 번만", () => {
    renderMap({ activeTrip: trip({ end_date: "2030-01-07" }) });
    expect(screen.getByText(`${CITY_META.Tokyo.label.ko} 1.7`)).toBeTruthy();
  });

  it("Day 칩은 날짜만 보이고 접근성 이름은 'n일째 날짜', 누르면 onSelectDay(idx)", () => {
    const p = renderMap();
    expect(screen.getByLabelText("1일째 1.7")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("2일째 1.8"));
    expect(p.onSelectDay).toHaveBeenCalledWith(1);
  });

  it("Day 머리 '1일째 · 1.7 (월)'와 장소 수", () => {
    renderMap();
    expect(screen.getByText("1일째 · 1.7 (월)")).toBeTruthy();
    expect(screen.getByText("2곳")).toBeTruthy();
  });

  it("장소가 없는 날은 'n곳'을 안 그림", () => {
    renderMap({ currentDayIndex: 1 });
    expect(screen.getByText("2일째 · 1.8 (화)")).toBeTruthy();
    expect(screen.queryByText(/곳$/)).toBeNull();
  });

  it("시간이 있으면 HH:MM, 없으면 목록 순번 원", () => {
    renderMap();
    expect(screen.getByText("09:30")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
    expect(screen.queryByText("09:30:00")).toBeNull();
  });

  it("00:00으로 시작하는 시간은 '시간 없음'으로 봄 → 번호 원", () => {
    renderMap({ schedulesByDay: [{ day: day(10, "2030-01-07"), schedules: [sc(1, { time: "00:00:00" })] }] });
    expect(screen.queryByText("00:00")).toBeNull();
    expect(screen.getByText("1")).toBeTruthy();
  });

  it("종류 라벨(categoryLabels)이 있으면 칩으로", () => {
    renderMap({ categoryLabels: { 1: "관광" } });
    expect(screen.getByText("관광")).toBeTruthy();
  });

  it("구간 시간은 '도보 15분 · 1.2 km'(다음 줄이 지도 순서와 같을 때)", () => {
    renderMap({ routeInfo: { segments: [{ duration: "15분", distance: "1.2 km" }], polylinePoints: [] } });
    expect(screen.getByText("도보 15분 · 1.2 km")).toBeTruthy();
  });

  it("경로 못 찾은 구간('-')은 안 보임", () => {
    renderMap({ routeInfo: { segments: [{ duration: "-", distance: "-" }], polylinePoints: [] } });
    expect(screen.queryByText(/^도보/)).toBeNull();
  });

  it("좌표 없는 일정이 끼면(지도 순서 ≠ 목록 순서) 구간을 안 붙임", () => {
    renderMap({
      schedulesByDay: [{ day: day(10, "2030-01-07"), schedules: [sc(1), sc(3, { latitude: null, longitude: null }), sc(2)] }],
      mapSchedules: [sc(1), sc(2)],
      routeInfo: { segments: [{ duration: "15분", distance: "1.2 km" }], polylinePoints: [] },
    });
    expect(screen.queryByText(/^도보/)).toBeNull();
  });

  it("줄·지도·'+ 장소 추가'를 누르면 onEditDay(그날 id, 날짜)", () => {
    const p = renderMap();
    fireEvent.press(screen.getByText("장소1"));
    fireEvent.press(screen.getByLabelText("지도 크게 보기"));
    fireEvent.press(screen.getByText("+ 장소 추가"));
    expect(p.onEditDay).toHaveBeenCalledTimes(3);
    expect(p.onEditDay).toHaveBeenCalledWith(10, "2030-01-07");
  });

  it("여행기록 아이콘 → onPressViewHistory", () => {
    const p = renderMap();
    fireEvent.press(screen.getByLabelText("여행기록"));
    expect(p.onPressViewHistory).toHaveBeenCalledTimes(1);
  });

  it("지도에는 mapSchedules·도시·높이 120·목록 순번 함수가 넘어감", () => {
    renderMap();
    const last = mockMapProps[mockMapProps.length - 1];
    expect(last.city).toBe("Tokyo");
    expect(last.height).toBe(120);
    expect(last.schedules).toHaveLength(2);
    expect(last.numberOf(sc(2))).toBe(2);
    expect(last.numberOf(sc(99))).toBe(0);
  });

  it("지난 날은 시간 있는 줄도 그대로 시간, '다음' 표시 없음", () => {
    renderMap({ schedulesByDay: [{ day: day(10, "2020-03-02"), schedules: [sc(1, { time: "09:30:00" })] }] });
    expect(screen.getByText("09:30")).toBeTruthy();
    expect(screen.queryByText("다음")).toBeNull();
  });

  it("가볼 곳: 진짜 https 사진만, 일본어 이름·더미 사진은 거름", () => {
    mockPlaces = [
      { id: 1, name: "센소지", thumbnail_url: "https://example.com/a.jpg", category: "관광" },
      { id: 2, name: "더미", thumbnail_url: "https://dummy.image/place_2.jpg", category: "관광" },
      { id: 3, name: "浅草寺", name_ko: "", thumbnail_url: "https://example.com/b.jpg", category: "관광" },
      { id: 4, name: "x", name_ko: "도쿄타워", thumbnail_url: "https://example.com/c.jpg", category: "관광" },
    ];
    renderMap();
    expect(screen.getByText(`${CITY_META.Tokyo.label.ko}에서 가볼 곳`)).toBeTruthy();
    expect(screen.getByLabelText("센소지")).toBeTruthy();
    expect(screen.getByLabelText("도쿄타워")).toBeTruthy();
    expect(screen.queryByLabelText("더미")).toBeNull();
    expect(screen.queryByText("浅草寺")).toBeNull();
    fireEvent.press(screen.getByLabelText("센소지"));
    expect(mockOpenPlace).toHaveBeenCalledWith(mockPlaces[0]);
  });

  it("가볼 곳 후보가 없으면 구역째 숨김", () => {
    renderMap();
    expect(screen.queryByText(/에서 가볼 곳$/)).toBeNull();
  });

  it("schedulesByDay가 비면 Day 머리·'+ 장소 추가' 없음", () => {
    renderMap({ schedulesByDay: [] });
    expect(screen.queryByText("+ 장소 추가")).toBeNull();
    expect(screen.queryByText(/일째/)).toBeNull();
  });
});

const vp = (id: number, reviewed = false): VisitedPlace => ({ id, name: `다녀온${id}`, address: "도쿄 신주쿠", category: "관광", thumbnail_url: null, reviewed });

function renderEmpty(over: Partial<React.ComponentProps<typeof EmptyTrip>> = {}) {
  const props: React.ComponentProps<typeof EmptyTrip> = {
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
  render(<EmptyTrip {...props} />);
  return props;
}

describe("EmptyTrip(여행 없을 때)", () => {
  it("처음엔 '어디로 떠날까요?'와 6개 도시, 누르면 onPressCity", () => {
    const p = renderEmpty();
    expect(screen.getByText("어디로\n떠날까요?")).toBeTruthy();
    for (const c of ["Tokyo", "Osaka", "Kyoto", "Fukuoka", "Sapporo", "Okinawa"] as const) {
      expect(screen.getByText(CITY_META[c].label.ko)).toBeTruthy();
    }
    fireEvent.press(screen.getByText(CITY_META.Osaka.label.ko));
    expect(p.onPressCity).toHaveBeenCalledWith("Osaka");
  });

  it("'다른 도시' 설명의 개수 = CITY_META 수 - 6, 누르면 onPressOtherCity", () => {
    const p = renderEmpty();
    const n = Object.keys(CITY_META).length - 6;
    expect(screen.getByText(`나고야·나라·요코하마 등 ${n}곳`)).toBeTruthy();
    fireEvent.press(screen.getByText("다른 도시"));
    expect(p.onPressOtherCity).toHaveBeenCalledTimes(1);
  });

  it("여행기록 줄은 hasTrips일 때만", () => {
    renderEmpty();
    expect(screen.queryByText("여행기록")).toBeNull();
    screen.unmount();
    const p = renderEmpty({ hasTrips: true });
    fireEvent.press(screen.getByText("여행기록"));
    expect(p.onPressViewHistory).toHaveBeenCalledTimes(1);
  });

  it("끝난 여행이 있어도 다녀온 곳 0곳·로딩·오류 아니면 정리 구역 숨김, 제목은 '다음엔'", () => {
    renderEmpty({ recentlyEndedTrip: trip() });
    expect(screen.queryByText(/여행은 어떠셨나요/)).toBeNull();
    expect(screen.getByText("다음엔 어디로\n떠날까요?")).toBeTruthy();
  });

  it("다녀온 곳 목록: 리뷰 n/m곳, 주소, 작성 완료/리뷰 쓰기", () => {
    const p = renderEmpty({ recentlyEndedTrip: trip(), visitedPlaces: [vp(1, true), vp(2)] });
    expect(screen.getByText(`${CITY_META.Tokyo.label.ko} 여행은 어떠셨나요?`)).toBeTruthy();
    expect(screen.getByText("리뷰 1/2곳")).toBeTruthy();
    expect(screen.getByText("작성 완료")).toBeTruthy();
    fireEvent.press(screen.getByText("리뷰 쓰기"));
    expect(p.onWriteVisitedReview).toHaveBeenCalledWith(vp(2));
  });

  it("리뷰가 하나라도 있으면 '리뷰 모아 여행후기로 올리기'", () => {
    const p = renderEmpty({ recentlyEndedTrip: trip(), visitedPlaces: [vp(1, true)] });
    fireEvent.press(screen.getByText("리뷰 모아 여행후기로 올리기"));
    expect(p.onPublishTripReview).toHaveBeenCalledTimes(1);
  });

  it("리뷰 0개면 올리기 버튼 없음", () => {
    renderEmpty({ recentlyEndedTrip: trip(), visitedPlaces: [vp(1)] });
    expect(screen.queryByText("리뷰 모아 여행후기로 올리기")).toBeNull();
  });

  it("처음 로딩 중(목록 빔)이면 스피너", () => {
    renderEmpty({ recentlyEndedTrip: trip(), visitedPlacesLoading: true });
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    expect(screen.queryByText(/^리뷰 \d/)).toBeNull();
  });

  it("목록이 있으면 다시 받는 중에도 스피너 없이 목록 유지", () => {
    renderEmpty({ recentlyEndedTrip: trip(), visitedPlaces: [vp(1)], visitedPlacesLoading: true });
    expect(screen.queryByLabelText("불러오는 중")).toBeNull();
    expect(screen.getByText("다녀온1")).toBeTruthy();
  });

  it("오류면 안내 + 다시 시도 → onRetryVisitedPlaces", () => {
    const p = renderEmpty({ recentlyEndedTrip: trip(), visitedPlacesError: true });
    expect(screen.getByText("다녀온 곳을 불러오지 못했어요")).toBeTruthy();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(p.onRetryVisitedPlaces).toHaveBeenCalledTimes(1);
  });

  it("화면에 일본어 글자가 없음(도시 이름 포함)", () => {
    renderEmpty({ hasTrips: true, recentlyEndedTrip: trip({ city: "Osaka" }), visitedPlaces: [vp(1, true)] });
    const texts = screen.UNSAFE_getAllByType(RNText).map((t) => [].concat(t.props.children).join(""));
    expect(texts.filter((s) => JA.test(s))).toEqual([]);
  });
});
