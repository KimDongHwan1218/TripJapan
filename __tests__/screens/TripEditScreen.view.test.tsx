// 일정 편집 view 직접 테스트(35차) — props만으로: 검색창 입력·검색, 결과 목록(별점·사진 없음), 고른 장소 배너(취소·일정 추가·추가 중),
// Day 머리줄, 좌표 있는 일정만 번호 마커, 정렬 목록에 넘기는 값, 지도 길게 누르기, 편집 완료·뒤로. 지도·정렬 목록은 가짜.
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";

// BackButton(kit)이 useNavigation을 부름 — onPress를 넘기니 navigation은 쓰지 않지만 컨테이너 없이 그리려고
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: jest.fn() }),
}));
jest.mock("react-native-maps", () => {
  const R = jest.requireActual("react");
  const { View, Text } = jest.requireActual("react-native");
  const MapView = R.forwardRef((props: any, _ref: unknown) => (
    <View testID="map" onLongPress={props.onLongPress}>
      {props.children}
    </View>
  ));
  const Marker = (props: any) => (
    <View testID="search-marker">
      <Text>{`marker:${props.coordinate?.latitude},${props.coordinate?.longitude}`}</Text>
      {props.children}
    </View>
  );
  return { __esModule: true, default: MapView, Marker };
});
jest.mock("@/components/NumberMarker", () => {
  const { Text } = jest.requireActual("react-native");
  return { __esModule: true, default: (p: any) => <Text>{`pin${p.n}:${p.title}`}</Text> };
});
let mockList: any = null;
jest.mock("@/screens/schedules/components/SortableScheduleList", () => ({
  __esModule: true,
  default: (props: any) => {
    mockList = props;
    return null;
  },
}));

import TripEditScreenView from "@/screens/schedules/TripEditScreen.view";

const sch = (id: number, activity: string, lat: number | null, lng: number | null) => ({
  id,
  activity,
  latitude: lat,
  longitude: lng,
  start_time: null,
});
const DAYS = [
  { day: { id: 1, date: "2026-12-05" }, schedules: [sch(11, "센소지", 35.71, 139.79), sch(12, "메모", null, null), sch(13, "스카이트리", 35.71, 139.81)] },
  { day: { id: 2, date: "2026-12-06" }, schedules: [sch(21, "시부야", 35.66, 139.7)] },
];
const PLACE = { id: 7, name: "도쿄타워", address: "미나토구", latitude: 35.65, longitude: 139.74, thumbnail_url: null, avg_rating: 4.25 };

const make = (over: Record<string, unknown> = {}) => {
  const p = {
    schedulesByDay: DAYS as any,
    currentDayIndex: 0,
    query: "",
    onChangeQuery: jest.fn(),
    onSearch: jest.fn(),
    searchResults: [] as any[],
    selectedPlace: null as any,
    onSelectPlace: jest.fn(),
    onClearSearch: jest.fn(),
    onAddPlace: jest.fn(),
    addingPlace: false,
    mapRef: { current: null },
    mapRegion: null,
    onMapLongPress: jest.fn(),
    onReorder: jest.fn(),
    onDelete: jest.fn(),
    segments: undefined as any,
    onDone: jest.fn(),
    ...over,
  };
  render(<TripEditScreenView {...(p as any)} />);
  return p;
};

beforeEach(() => {
  mockList = null;
});

describe("TripEditScreen.view", () => {
  test("검색창 — 입력은 onChangeQuery, 제출·돋보기는 onSearch", () => {
    const p = make({ query: "타워" });
    const input = screen.getByPlaceholderText("관광지를 검색하세요");
    expect(input.props.value).toBe("타워");
    fireEvent.changeText(input, "도쿄");
    expect(p.onChangeQuery).toHaveBeenCalledWith("도쿄");
    fireEvent(input, "submitEditing");
    fireEvent.press(screen.getByLabelText("장소 검색"));
    expect(p.onSearch).toHaveBeenCalledTimes(2);
  });

  test("검색 결과 — 이름·주소·별점(소수 1자리), 누르면 onSelectPlace", () => {
    const p = make({ searchResults: [PLACE, { ...PLACE, id: 8, name: "황거", avg_rating: null }] });
    expect(screen.getByText("도쿄타워")).toBeTruthy();
    expect(screen.getAllByText("미나토구")).toHaveLength(2);
    expect(screen.getByText("4.3")).toBeTruthy();
    expect(screen.getAllByText("icon:star")).toHaveLength(1);
    fireEvent.press(screen.getByText("황거"));
    expect(p.onSelectPlace).toHaveBeenCalledWith(expect.objectContaining({ id: 8 }));
  });

  test("사진 없는 결과는 위치 아이콘 자리표시", () => {
    make({ searchResults: [PLACE] });
    expect(screen.getByText("icon:location-outline")).toBeTruthy();
  });

  test("결과가 없으면 목록 없음", () => {
    make();
    expect(screen.queryByText("도쿄타워")).toBeNull();
  });

  test("고른 장소 — 배너 이름·지도 점, 취소·일정 추가", () => {
    const p = make({ selectedPlace: PLACE });
    expect(screen.getByText("도쿄타워")).toBeTruthy();
    expect(screen.getByText("marker:35.65,139.74")).toBeTruthy();
    fireEvent.press(screen.getByText("취소"));
    expect(p.onClearSearch).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByText("일정 추가"));
    expect(p.onAddPlace).toHaveBeenCalledTimes(1);
  });

  test("추가 중엔 '일정 추가' 글자 대신 도는 표시", () => {
    make({ selectedPlace: PLACE, addingPlace: true });
    expect(screen.queryByText("일정 추가")).toBeNull();
    expect(screen.getByText("취소")).toBeTruthy();
  });

  test("고른 장소가 없으면 배너·검색 점 없음", () => {
    make();
    expect(screen.queryByText("취소")).toBeNull();
    expect(screen.queryByTestId("search-marker")).toBeNull();
  });

  test("Day 머리줄 — 번호와 날짜", () => {
    make({ currentDayIndex: 1 });
    expect(screen.getByText(/^Day 2 \| /)).toBeTruthy();
    expect(screen.getByText(/12\. ?6/)).toBeTruthy();
  });

  test("좌표 있는 일정만 1부터 번호 마커", () => {
    make();
    expect(screen.getByText("pin1:센소지")).toBeTruthy();
    expect(screen.getByText("pin2:스카이트리")).toBeTruthy();
    expect(screen.queryByText(/pin\d:메모/)).toBeNull();
  });

  test("정렬 목록에 지금 날 일정·구간·재정렬·삭제를 넘김", () => {
    const segs = [{ mode: "walk", minutes: 5 }];
    const p = make({ currentDayIndex: 1, segments: segs });
    expect(mockList.schedules.map((s: any) => s.id)).toEqual([21]);
    expect(mockList.segments).toBe(segs);
    mockList.onReorder([]);
    expect(p.onReorder).toHaveBeenCalledWith([]);
    mockList.onDelete(21);
    expect(p.onDelete).toHaveBeenCalledWith(21);
  });

  test("날짜가 범위를 벗어나면 머리줄 없이 빈 목록", () => {
    make({ currentDayIndex: 5 });
    expect(screen.queryByText(/^Day /)).toBeNull();
    expect(mockList.schedules).toEqual([]);
  });

  test("지도를 길게 누르면 좌표를 넘김", () => {
    const p = make();
    fireEvent(screen.getByTestId("map"), "longPress", { nativeEvent: { coordinate: { latitude: 35.6, longitude: 139.7 } } });
    expect(p.onMapLongPress).toHaveBeenCalledWith({ latitude: 35.6, longitude: 139.7 });
  });

  test("편집 완료·뒤로 둘 다 onDone", () => {
    const p = make();
    fireEvent.press(screen.getByText("편집 완료"));
    fireEvent.press(screen.getByLabelText("뒤로"));
    expect(p.onDone).toHaveBeenCalledTimes(2);
  });
});
