// 일정 편집(검색 중심) view 55차 — 12차가 덮지 않은 갈래: 검색어 굵게(대소문자 무시), 종류 아이콘, 1글자는 아직 추천 칩,
// 저장한 곳 20개까지, 추가 중엔 다른 [추가]도 막힘, 닫기(X)·뒤로 키는 검색만 닫음, 제출 = onSearch,
// 지도: 좌표 없는 일정은 번호 핀 없음·마커 누름은 길게 누름으로 안 넘김·POI 누름, 선택 카드 주소 유무·추가 중,
// 빈 일정 줄 누르면 검색 화면, ⋯ 메뉴 시간 라벨(00:00 = 시간 정하기), 이름 바꾸기 공백 막힘·앞뒤 공백 자름, 날 없음 제목.
// 2026-12-25 오토파일럿(tests-screens-55). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { BackHandler } from "react-native";
import { render, screen, fireEvent, act } from "@testing-library/react-native";
import TripEditSearchView from "@/screens/schedules/TripEditScreen.view.search";
import type { TripDay, Schedule } from "@/contexts/TripContext";
import type { Place } from "@/screens/schedules/hooks/usePlaceSearch";

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
}));
jest.mock("@/screens/schedules/components/SortableScheduleList", () => {
  const { View, Text, TouchableOpacity } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: ({ schedules, onMore }: { schedules: Schedule[]; onMore?: (s: Schedule) => void }) => (
      <View>
        {schedules.map((s) => (
          <TouchableOpacity key={s.id} onPress={() => onMore?.(s)}>
            <Text>{`⋯${s.activity}`}</Text>
          </TouchableOpacity>
        ))}
      </View>
    ),
  };
});
jest.mock("@/screens/schedules/components/TimeSheet", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: ({ visible, title, value }: { visible: boolean; title: string; value: string | null }) =>
      visible ? <Text>{`시트:${title}:${value ?? "없음"}`}</Text> : null,
  };
});
jest.mock("@/components/SelectedPin", () => {
  const { Text } = jest.requireActual("react-native");
  return { __esModule: true, default: ({ name }: { name: string }) => <Text>{`핀:${name}`}</Text> };
});
jest.mock("@/components/NumberMarker", () => {
  const { Text } = jest.requireActual("react-native");
  return { __esModule: true, default: ({ n }: { n: number }) => <Text>{`번호:${n}`}</Text> };
});

const day: TripDay = { id: 11, trip_id: 1, date: "2027-01-10" };
const sched = (id: number, activity: string, extra: Partial<Schedule> = {}): Schedule => ({
  id, trip_day_id: 11, activity, notes: null, time: "00:00", place_name: activity, latitude: 35.68, longitude: 139.76, place_id: null, sort_order: id, ...extra,
});
const place = (id: number | string, name: string, extra: Partial<Place> = {}): Place => ({
  id, name, address: `${name} 주소`, latitude: 35.7, longitude: 139.7, thumbnail_url: null, source: "tabi", ...extra,
});
const base = (schedules: Schedule[] = []) => ({
  schedulesByDay: [{ day, schedules }],
  currentDayIndex: 0,
  query: "",
  onChangeQuery: jest.fn(),
  onSearch: jest.fn(),
  searchResults: [] as Place[],
  selectedPlace: null as Place | null,
  onSelectPlace: jest.fn(),
  onClearSearch: jest.fn(),
  onAddPlace: jest.fn(),
  addingPlace: false,
  mapRef: { current: null },
  mapRegion: null,
  onMapLongPress: jest.fn(),
  onReorder: jest.fn(),
  onDelete: jest.fn(),
  onDone: jest.fn(),
  cityKey: "Osaka",
  saved: [] as Place[],
  searching: false,
  onPoiClick: jest.fn(),
  onQuickAdd: jest.fn(),
  onRename: jest.fn(),
  onAddPlaceAt: jest.fn(() => Promise.resolve(true)),
  onSetTime: jest.fn(),
});
const SEARCH = /에서 장소·호텔·맛집 찾기/;

beforeEach(() => jest.clearAllMocks());

describe("검색 화면", () => {
  test("검색어와 같은 부분만 굵은 조각으로(대소문자 무시), 안 맞으면 이름 통째", () => {
    render(<TripEditSearchView {...base()} query="ram" searchResults={[place(1, "Ichiran RAMEN"), place(2, "스시")]} />);
    expect(screen.getByText("RAM")).toBeTruthy();
    expect(screen.getByText("스시")).toBeTruthy();
  });

  test("종류별 아이콘: hotel 침대·station 기차·food 식당·없음 위치", () => {
    const rs = [place(1, "가", { kind: "hotel" }), place(2, "나", { kind: "station" }), place(3, "다", { kind: "food" }), place(4, "라")];
    render(<TripEditSearchView {...base()} query="검색" searchResults={rs} />);
    for (const ic of ["bed", "train", "restaurant", "location"]) expect(screen.getByText(`icon:${ic}`)).toBeTruthy();
  });

  test("검색어 1글자(공백 제외)면 결과가 있어도 아직 추천 칩 화면", () => {
    render(<TripEditSearchView {...base()} query=" 라 " searchResults={[place(1, "라멘집")]} />);
    expect(screen.getByText("이런 걸 찾아보세요")).toBeTruthy();
    expect(screen.queryByText("라멘집")).toBeNull();
  });

  test("저장한 곳은 20개까지만", () => {
    const saved = Array.from({ length: 23 }, (_, i) => place(i + 1, `저장${i + 1}`));
    render(<TripEditSearchView {...base()} saved={saved} />);
    fireEvent(screen.getByPlaceholderText(SEARCH), "focus");
    expect(screen.getByText("저장20")).toBeTruthy();
    expect(screen.queryByText("저장21")).toBeNull();
    expect(screen.getAllByTestId("place-add-btn")).toHaveLength(20);
  });

  test("검색 화면 제목은 'Day N에 장소 추가', 지도 화면 플레이스홀더는 도시 한국어 이름", () => {
    render(<TripEditSearchView {...base()} />);
    expect(screen.getByPlaceholderText("오사카에서 장소·호텔·맛집 찾기")).toBeTruthy();
    fireEvent(screen.getByPlaceholderText(SEARCH), "focus");
    expect(screen.getByText("Day 1에 장소 추가")).toBeTruthy();
  });

  test("추가 중이면 다른 줄 [추가]도 눌리지 않음(한 번에 하나)", async () => {
    let done!: () => void;
    const p = base();
    p.onQuickAdd.mockImplementation(() => new Promise<void>((r) => (done = r)));
    render(<TripEditSearchView {...p} query="카페" searchResults={[place(1, "카페A"), place(2, "카페B")]} />);
    const btns = screen.getAllByTestId("place-add-btn");
    fireEvent.press(btns[0]);
    // 두 번째 줄 버튼은 disabled(누름 시뮬레이션은 줄 누름으로 번져 미리 보기가 되므로 상태만 확인)
    expect(screen.getAllByTestId("place-add-btn")[1].props.accessibilityState?.disabled).toBe(true);
    expect(p.onQuickAdd).toHaveBeenCalledTimes(1);
    await act(async () => done());
    expect(await screen.findByText("추가됨")).toBeTruthy();
    expect(screen.getAllByTestId("place-add-btn")).toHaveLength(1);
  });

  test("구글 결과만 있으면 'niru에 있는 장소' 머리글 없음", () => {
    render(<TripEditSearchView {...base()} query="호텔" searchResults={[place("g1", "호텔A", { source: "google" })]} />);
    expect(screen.getByText("호텔A")).toBeTruthy();
    expect(screen.queryByText("niru에 있는 장소")).toBeNull();
  });

  test("닫기(X)·완료는 검색만 닫음 → onClearSearch, onDone은 안 부름", () => {
    const p = base();
    render(<TripEditSearchView {...p} />);
    fireEvent(screen.getByPlaceholderText(SEARCH), "focus");
    fireEvent.press(screen.getByText("완료"));
    expect(p.onClearSearch).toHaveBeenCalledTimes(1);
    expect(p.onDone).not.toHaveBeenCalled();
    expect(screen.getByTestId("map")).toBeTruthy();
  });

  test("검색 중 하드웨어 뒤로 키는 검색만 닫고 true(이벤트 소비)", () => {
    const listeners: Array<() => boolean> = [];
    const spy = jest.spyOn(BackHandler, "addEventListener").mockImplementation((_e, fn) => {
      listeners.push(fn as () => boolean);
      return { remove: jest.fn() } as unknown as ReturnType<typeof BackHandler.addEventListener>;
    });
    const p = base();
    render(<TripEditSearchView {...p} />);
    expect(listeners).toHaveLength(0);
    fireEvent(screen.getByPlaceholderText(SEARCH), "focus");
    expect(listeners).toHaveLength(1);
    let ret = false;
    act(() => {
      ret = listeners[0]();
    });
    expect(ret).toBe(true);
    expect(p.onClearSearch).toHaveBeenCalledTimes(1);
    expect(p.onDone).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  test("검색창 제출 = onSearch, 입력 = onChangeQuery", () => {
    const p = base();
    render(<TripEditSearchView {...p} />);
    fireEvent(screen.getByPlaceholderText(SEARCH), "submitEditing");
    fireEvent.changeText(screen.getByPlaceholderText(SEARCH), "라멘");
    expect(p.onSearch).toHaveBeenCalledTimes(1);
    expect(p.onChangeQuery).toHaveBeenCalledWith("라멘");
  });
});

describe("지도 화면", () => {
  test("좌표 없는 일정은 번호 핀에서 빠지고 번호는 1부터 다시", () => {
    const list = [sched(1, "가", { latitude: null, longitude: null }), sched(2, "나"), sched(3, "다")];
    render(<TripEditSearchView {...base(list)} />);
    expect(screen.getByText("일정 3곳")).toBeTruthy();
    expect(screen.getByText("번호:1")).toBeTruthy();
    expect(screen.getByText("번호:2")).toBeTruthy();
    expect(screen.queryByText("번호:3")).toBeNull();
  });

  test("지도 누름은 좌표를 넘기고, 마커 누름(action=marker-press)은 무시, POI 누름은 그대로", () => {
    const p = base();
    render(<TripEditSearchView {...p} />);
    const map = screen.getByTestId("map").parent!;
    const coord = { latitude: 34.7, longitude: 135.5 };
    fireEvent(map, "press", { nativeEvent: { coordinate: coord } });
    fireEvent(map, "press", { nativeEvent: { coordinate: coord, action: "marker-press" } });
    expect(p.onMapLongPress).toHaveBeenCalledTimes(1);
    expect(p.onMapLongPress).toHaveBeenCalledWith(coord);
    const poi = { coordinate: coord, name: "오사카성", placeId: "abc" };
    fireEvent(map, "poiClick", { nativeEvent: poi });
    expect(p.onPoiClick).toHaveBeenCalledWith(poi);
  });

  test("선택 카드: 주소가 없으면 주소 줄 없음, 위도가 NaN이면 핀 없이 카드만", () => {
    render(<TripEditSearchView {...base()} selectedPlace={place(1, "이름만", { address: "", latitude: NaN })} />);
    expect(screen.getByText("이름만")).toBeTruthy();
    expect(screen.queryByText("이름만 주소")).toBeNull();
    expect(screen.queryByText("핀:이름만")).toBeNull();
  });

  test("선택 카드 핀·주소, 추가 중이면 '추가' 글자 대신 빙글이", () => {
    render(<TripEditSearchView {...base()} selectedPlace={place(1, "도톤보리")} addingPlace />);
    expect(screen.getByText("핀:도톤보리")).toBeTruthy();
    expect(screen.getByText("도톤보리 주소")).toBeTruthy();
    expect(screen.queryByText("추가")).toBeNull();
  });

  test("선택 카드 시간 버튼 → '몇 시에 갈까요?' 시트(아직 시간 없음)", () => {
    render(<TripEditSearchView {...base()} selectedPlace={place(1, "도톤보리")} />);
    fireEvent.press(screen.getByLabelText("시간 정하기"));
    expect(screen.getByText("시트:몇 시에 갈까요?:없음")).toBeTruthy();
  });

  test("검색어가 남아 있어도 결과 줄로 미리 보는 중이면 지도 화면, 다시 입력하면 검색 화면", () => {
    const p = base();
    const { rerender } = render(<TripEditSearchView {...p} query="스시" searchResults={[place(1, "스시집")]} />);
    fireEvent.press(screen.getByText("스시집"));
    rerender(<TripEditSearchView {...p} query="스시" searchResults={[place(1, "스시집")]} selectedPlace={place(1, "스시집")} />);
    expect(screen.getByTestId("map")).toBeTruthy();
    fireEvent.changeText(screen.getByPlaceholderText(SEARCH), "스시로");
    expect(screen.queryByTestId("map")).toBeNull();
  });

  test("보는 날이 범위 밖이면 제목 '일정 편집'·검색 제목 '장소 추가'(예전엔 앞말 없이 '에 장소 추가')", () => {
    render(<TripEditSearchView {...base()} currentDayIndex={3} />);
    expect(screen.getByText("일정 편집")).toBeTruthy();
    expect(screen.getByText("일정 0곳")).toBeTruthy();
    fireEvent(screen.getByPlaceholderText(SEARCH), "focus");
    expect(screen.getByText("장소 추가")).toBeTruthy();
    expect(screen.queryByText("에 장소 추가")).toBeNull();
  });
});

describe("⋯ 메뉴·이름 바꾸기", () => {
  test("시간이 있으면 '시간 바꾸기 (09:30)' → 일정 시간 시트에 그 값, 00:00이면 '시간 정하기'", () => {
    render(<TripEditSearchView {...base([sched(1, "가", { time: "09:30:00" }), sched(2, "나")])} />);
    fireEvent.press(screen.getByText("⋯가"));
    expect(screen.getByText("가")).toBeTruthy();
    fireEvent.press(screen.getByText("시간 바꾸기 (09:30)"));
    expect(screen.getByText("시트:일정 시간:09:30")).toBeTruthy();
  });

  test("00:00 일정 메뉴는 '시간 정하기', 시트 값 없음", () => {
    render(<TripEditSearchView {...base([sched(2, "나")])} />);
    fireEvent.press(screen.getByText("⋯나"));
    fireEvent.press(screen.getByText("시간 정하기"));
    expect(screen.getByText("시트:일정 시간:없음")).toBeTruthy();
  });

  test("이름 바꾸기: 공백만이면 저장 안 됨, 앞뒤 공백은 잘라서 onRename", () => {
    const p = base([sched(1, "가")]);
    render(<TripEditSearchView {...p} />);
    fireEvent.press(screen.getByText("⋯가"));
    fireEvent.press(screen.getByText("이름 바꾸기"));
    const input = screen.getByDisplayValue("가");
    fireEvent.changeText(input, "   ");
    fireEvent.press(screen.getByText("저장"));
    expect(p.onRename).not.toHaveBeenCalled();
    fireEvent.changeText(input, "  새 이름 ");
    fireEvent.press(screen.getByText("저장"));
    expect(p.onRename).toHaveBeenCalledWith(1, "새 이름");
  });

  test("이름 바꾸기 닫기는 onRename 없이 닫힘", () => {
    const p = base([sched(1, "가")]);
    render(<TripEditSearchView {...p} />);
    fireEvent.press(screen.getByText("⋯가"));
    fireEvent.press(screen.getByText("이름 바꾸기"));
    fireEvent.press(screen.getByText("닫기"));
    expect(p.onRename).not.toHaveBeenCalled();
    expect(screen.queryByDisplayValue("가")).toBeNull();
  });
});
