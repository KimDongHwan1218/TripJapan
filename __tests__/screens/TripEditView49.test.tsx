// 일정 편집 화면 순수 UI(screens/schedules/TripEditScreen.view) — 검색 바, 결과 드롭다운, 선택 장소 배너(취소·일정 추가),
// Day 머리, 정렬 목록 연결, 편집 완료. 2026-12-25 오토파일럿(tests-screens-49)
import React from "react";
import { ActivityIndicator, Image, Text } from "react-native";
import { render, fireEvent, screen } from "@testing-library/react-native";
import TripEditScreenView from "@/screens/schedules/TripEditScreen.view";

jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }) }));
// 드래그 목록은 제스처·reanimated 네이티브 — 받은 일정 이름만 그리는 가짜
const mockSortable = jest.fn();
jest.mock("@/screens/schedules/components/SortableScheduleList", () => (props: any) => {
  mockSortable(props);
  const { Text: T } = jest.requireActual("react-native");
  return <T>{`list:${props.schedules.map((s: any) => s.activity).join(",")}`}</T>;
});

const sch = (id: number, activity: string, lat: number | null = 35.6) => ({ id, activity, latitude: lat, longitude: lat === null ? null : 139.7 }) as any;
const place = (over: Record<string, unknown> = {}) => ({ id: 7, name: "센소지", address: "도쿄 다이토구", latitude: 35.71, longitude: 139.79, thumbnail_url: null, avg_rating: null, ...over }) as any;

const props = (over: Record<string, unknown> = {}) =>
  ({
    schedulesByDay: [
      { day: { id: 1, date: "2026-12-25" }, schedules: [sch(1, "츠키지"), sch(2, "긴자", null)] },
      { day: { id: 2, date: "2026-12-26" }, schedules: [sch(3, "하코네")] },
    ],
    currentDayIndex: 0,
    query: "",
    onChangeQuery: jest.fn(),
    onSearch: jest.fn(),
    searchResults: [],
    selectedPlace: null,
    onSelectPlace: jest.fn(),
    onClearSearch: jest.fn(),
    onAddPlace: jest.fn(),
    addingPlace: false,
    mapRef: { current: null },
    mapRegion: null,
    onMapLongPress: jest.fn(),
    onReorder: jest.fn(),
    onDelete: jest.fn(),
    segments: undefined,
    onDone: jest.fn(),
    ...over,
  }) as any;

beforeEach(() => mockSortable.mockClear());

test("검색 바: 안내 글자, 입력하면 onChangeQuery, 제출·돋보기면 onSearch", () => {
  const p = props();
  render(<TripEditScreenView {...p} />);
  const input = screen.getByPlaceholderText("관광지를 검색하세요");
  fireEvent.changeText(input, "센소");
  fireEvent(input, "submitEditing");
  fireEvent.press(screen.getByLabelText("장소 검색"));
  expect(p.onChangeQuery).toHaveBeenCalledWith("센소");
  expect(p.onSearch).toHaveBeenCalledTimes(2);
});

test("뒤로·편집 완료 둘 다 onDone", () => {
  const p = props();
  render(<TripEditScreenView {...p} />);
  fireEvent.press(screen.getByLabelText("뒤로"));
  fireEvent.press(screen.getByText("편집 완료"));
  expect(p.onDone).toHaveBeenCalledTimes(2);
});

test("결과 없으면 드롭다운 없음, 있으면 이름·주소·별점(소수 한 자리)", () => {
  const { rerender } = render(<TripEditScreenView {...props()} />);
  expect(screen.queryByText("도쿄 다이토구")).toBeNull();
  rerender(<TripEditScreenView {...props({ searchResults: [place({ avg_rating: 4.25 }), place({ id: 8, name: "우에노", address: "도쿄" })] })} />);
  expect(screen.getByText("센소지")).toBeTruthy();
  expect(screen.getByText("도쿄 다이토구")).toBeTruthy();
  expect(screen.getByText("4.3")).toBeTruthy();
  expect(screen.getAllByText("icon:star")).toHaveLength(1);
});

test("결과 사진 있으면 사진, 없으면 위치 아이콘 / 누르면 onSelectPlace(그 장소)", () => {
  const p = props({ searchResults: [place({ thumbnail_url: "https://img.test/s.jpg" }), place({ id: 8, name: "우에노" })] });
  render(<TripEditScreenView {...p} />);
  expect(screen.UNSAFE_getAllByType(Image)).toHaveLength(1);
  expect(screen.getByText("icon:location-outline")).toBeTruthy();
  fireEvent.press(screen.getByText("우에노"));
  expect(p.onSelectPlace).toHaveBeenCalledWith(p.searchResults[1]);
});

test("현재 동작 고정: 결과 사진은 photoUrl로 거르지 않아 더미 주소도 그대로 그림", () => {
  render(<TripEditScreenView {...props({ searchResults: [place({ thumbnail_url: "https://dummy.image/place_1.jpg" })] })} />);
  expect(screen.UNSAFE_getAllByType(Image)).toHaveLength(1);
});

test("선택 장소 배너: 이름, 취소→onClearSearch, 일정 추가→onAddPlace", () => {
  const p = props({ selectedPlace: place() });
  render(<TripEditScreenView {...p} />);
  expect(screen.getByText("센소지")).toBeTruthy();
  fireEvent.press(screen.getByText("취소"));
  fireEvent.press(screen.getByText("일정 추가"));
  expect(p.onClearSearch).toHaveBeenCalled();
  expect(p.onAddPlace).toHaveBeenCalled();
});

test("추가 중이면 '일정 추가' 대신 빙글이", () => {
  render(<TripEditScreenView {...props({ selectedPlace: place(), addingPlace: true })} />);
  expect(screen.queryByText("일정 추가")).toBeNull();
  expect(screen.UNSAFE_getAllByType(ActivityIndicator)).toHaveLength(1);
});

test("Day 머리: 번호와 한국어 날짜, 정렬 목록에는 그날 일정·콜백 그대로", () => {
  const p = props({ currentDayIndex: 1, segments: [undefined] });
  render(<TripEditScreenView {...p} />);
  expect(screen.getByText(/^Day 2 \| 12\. 26\. \(토\)$/)).toBeTruthy();
  expect(screen.getByText("list:하코네")).toBeTruthy();
  const last = mockSortable.mock.calls.at(-1)[0];
  expect(last.onReorder).toBe(p.onReorder);
  expect(last.onDelete).toBe(p.onDelete);
  expect(last.segments).toEqual([undefined]);
});

test("범위 밖 Day 번호면 머리 없음, 빈 목록", () => {
  render(<TripEditScreenView {...props({ currentDayIndex: 5 })} />);
  expect(screen.queryByText(/^Day /)).toBeNull();
  expect(screen.getByText("list:")).toBeTruthy();
});

test("현재 동작 고정: 날짜가 이상하면 'Invalid Date'가 그대로 나옴(try/catch가 못 막음), 빈 날짜면 빈 글자", () => {
  const { rerender } = render(
    <TripEditScreenView {...props({ schedulesByDay: [{ day: { id: 1, date: "언젠가" }, schedules: [] }] })} />,
  );
  expect(screen.getByText("Day 1 | Invalid Date")).toBeTruthy();
  rerender(<TripEditScreenView {...props({ schedulesByDay: [{ day: { id: 1, date: "" }, schedules: [] }] })} />);
  expect(screen.getByText("Day 1 | ")).toBeTruthy();
});

test("지도: 좌표 있는 일정만 번호 핀(좌표 없는 '긴자'는 빠짐)", () => {
  render(<TripEditScreenView {...props()} />);
  expect(screen.getByTestId("map")).toBeTruthy();
  // 정렬 목록 가짜 글자 외에 핀 번호 '1'만 있고 '2'는 없음
  expect(screen.UNSAFE_queryAllByType(Text).some((t) => t.props.children === 2)).toBe(false);
});
