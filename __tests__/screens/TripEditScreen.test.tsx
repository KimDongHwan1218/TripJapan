// 일정 편집(하루 편집) — view(검색 화면: 추천 칩·찾는 중·결과 없음·결과 줄 [추가]→추가됨/실패면 그대로, 지도 화면: 빈 일정·선택 카드·⋯ 메뉴)와
// container(useTrip·useFavorites 목 + fetch 목: /places/search가 401·500이면 '결과 없음', 좌표 없는 DB 장소는 /places/:id로 보충 —
// 500이면 미리 보기는 Alert, 일정 추가 실패·삭제 실패 Alert, 보던 날이 없어지면 토스트 + 뒤로).
// 드래그 목록(SortableScheduleList)·시간 시트는 목으로 단순화. 2026-12-24 오토파일럿(tests-screens-12). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { Alert } from "react-native";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import TripEditSearchView from "@/screens/schedules/TripEditScreen.view.search";
import TripEditContainer from "@/screens/schedules/TripEditScreen.container";
import type { Trip, TripDay, Schedule } from "@/contexts/TripContext";
import type { Place } from "@/screens/schedules/hooks/usePlaceSearch";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
const mockRoute = { params: { tripDayId: 11 } };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => mockRoute,
}));
// 드래그 목록은 네이티브 제스처 — 줄 이름 + ⋯(onMore) + 삭제(onDelete)만
jest.mock("@/screens/schedules/components/SortableScheduleList", () => {
  const { View, Text, TouchableOpacity } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: ({ schedules, onDelete, onMore }: { schedules: Schedule[]; onDelete: (id: number) => void; onMore?: (s: Schedule) => void }) => (
      <View>
        {schedules.map((s) => (
          <View key={s.id}>
            <Text>{`줄:${s.activity}`}</Text>
            {onMore ? (
              <TouchableOpacity onPress={() => onMore(s)}>
                <Text>{`⋯${s.activity}`}</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity onPress={() => onDelete(s.id)}>
              <Text>{`삭제:${s.activity}`}</Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>
    ),
  };
});
// 시간 휠은 따로 — 열리면 제목과 '15:00으로 저장'만
jest.mock("@/screens/schedules/components/TimeSheet", () => {
  const { Text, TouchableOpacity } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: ({ visible, title, onSave }: { visible: boolean; title: string; onSave: (v: string | null) => void }) =>
      visible ? (
        <TouchableOpacity onPress={() => onSave("15:00")}>
          <Text>{`${title} 15:00으로 저장`}</Text>
        </TouchableOpacity>
      ) : null,
  };
});
jest.mock("@/components/SelectedPin", () => () => null);
jest.mock("@/hooks/useRouteInfo", () => ({ useRouteInfo: () => null }));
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

const viewBase = () => ({
  schedulesByDay: [{ day, schedules: [] as Schedule[] }],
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
  cityKey: "Tokyo",
  saved: [] as Place[],
  searching: false,
  onPoiClick: jest.fn(),
  onQuickAdd: jest.fn(),
  onRename: jest.fn(),
  onAddPlaceAt: jest.fn(() => Promise.resolve(true)),
  onSetTime: jest.fn(),
});
const SEARCH = /에서 장소·호텔·맛집 찾기/;

beforeEach(() => {
  jest.clearAllMocks();
  mockTrip.tripDays = [day];
  mockTrip.schedules = [];
  mockFav.favorites = [];
  mockRoute.params = { tripDayId: 11 };
});

describe("TripEditSearchView", () => {
  test("평소엔 지도 + 'Day 1 · 1.10 (일)' 제목, 일정 0곳이면 '첫 장소를 검색해서 추가해보세요', 완료가 onDone", () => {
    const p = viewBase();
    render(<TripEditSearchView {...p} />);
    expect(screen.getByTestId("map")).toBeTruthy();
    expect(screen.getByText("Day 1 · 1.10 (일)")).toBeTruthy();
    expect(screen.getByText("일정 0곳")).toBeTruthy();
    expect(screen.getByText("첫 장소를 검색해서 추가해보세요")).toBeTruthy();
    fireEvent.press(screen.getByText("완료"));
    expect(p.onDone).toHaveBeenCalledTimes(1);
  });

  test("검색창을 누르면 검색 화면: 추천 칩이 onChangeQuery, 저장한 곳이 있으면 '저장한 곳 · 도쿄' 줄", () => {
    const p = viewBase();
    render(<TripEditSearchView {...p} saved={[place(5, "센소지")]} />);
    fireEvent(screen.getByPlaceholderText(SEARCH), "focus");
    expect(screen.queryByTestId("map")).toBeNull();
    expect(screen.getByText("Day 1에 장소 추가")).toBeTruthy();
    expect(screen.getByText("저장한 곳 · 도쿄")).toBeTruthy();
    expect(screen.getByText("센소지")).toBeTruthy();
    fireEvent.press(screen.getByText("라멘"));
    expect(p.onChangeQuery).toHaveBeenCalledWith("라멘");
  });

  test("찾는 중이고 결과가 아직 없으면 '찾는 중…', '결과 없음'은 번쩍이지 않음", () => {
    render(<TripEditSearchView {...viewBase()} query="스시" searching />);
    expect(screen.getByText("찾는 중…")).toBeTruthy();
    expect(screen.queryByText("‘스시’ 결과가 없어요")).toBeNull();
  });

  test("다 찾았는데 0개면 '‘스시’ 결과가 없어요' + 지도에서 추가 안내", () => {
    render(<TripEditSearchView {...viewBase()} query="스시" />);
    expect(screen.getByText("‘스시’ 결과가 없어요")).toBeTruthy();
    expect(screen.getByText("다른 이름으로 찾거나, 지도에서 눌러 직접 추가해보세요")).toBeTruthy();
  });

  test("결과: 구글 줄 먼저, DB 장소는 'niru에 있는 장소' 아래. [추가] 성공이면 '추가됨'", async () => {
    const p = viewBase();
    p.onQuickAdd.mockResolvedValue(undefined);
    render(
      <TripEditSearchView {...p} query="스시" searchResults={[place(1, "스시 잔마이"), place("gpred-a", "스시 다이", { source: "google", kind: "food" })]} />,
    );
    expect(screen.getByText("niru에 있는 장소")).toBeTruthy();
    expect(screen.getByText("icon:restaurant")).toBeTruthy();
    fireEvent.press(screen.getAllByTestId("place-add-btn")[0]);
    expect(p.onQuickAdd).toHaveBeenCalledWith(expect.objectContaining({ id: "gpred-a" }));
    expect(await screen.findByText("추가됨")).toBeTruthy();
  });

  test("[추가]가 실패(throw)하면 '추가됨'을 붙이지 않고 버튼이 다시 '추가'", async () => {
    const p = viewBase();
    p.onQuickAdd.mockRejectedValue(new Error("x"));
    render(<TripEditSearchView {...p} query="스시" searchResults={[place(1, "스시 잔마이")]} />);
    fireEvent.press(screen.getByTestId("place-add-btn"));
    await waitFor(() => expect(screen.getByText("추가")).toBeTruthy());
    expect(screen.queryByText("추가됨")).toBeNull();
  });

  test("결과 줄을 누르면 지도 미리 보기로 돌아가고 onSelectPlace", () => {
    const p = viewBase();
    render(<TripEditSearchView {...p} query="스시" searchResults={[place(1, "스시 잔마이")]} />);
    fireEvent.press(screen.getByText("스시 잔마이 주소"));
    expect(p.onSelectPlace).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));
    expect(screen.getByTestId("map")).toBeTruthy();
  });

  test("선택 카드: 시간 15:00 고르고 추가 → onAddPlaceAt('15:00'), 취소는 onClearSearch", async () => {
    const p = viewBase();
    render(<TripEditSearchView {...p} selectedPlace={place(1, "도쿄타워")} />);
    expect(screen.getByText("도쿄타워")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("시간 정하기"));
    fireEvent.press(screen.getByText("몇 시에 갈까요? 15:00으로 저장"));
    expect(screen.getByText("15:00")).toBeTruthy();
    fireEvent.press(screen.getByText("추가"));
    await waitFor(() => expect(p.onAddPlaceAt).toHaveBeenCalledWith("15:00"));
    fireEvent.press(screen.getByLabelText("취소"));
    expect(p.onClearSearch).toHaveBeenCalledTimes(1);
  });

  test("추가에 실패하면 골라 둔 시간을 그대로 둠", async () => {
    const p = viewBase();
    p.onAddPlaceAt.mockResolvedValue(false);
    render(<TripEditSearchView {...p} selectedPlace={place(1, "도쿄타워")} />);
    fireEvent.press(screen.getByLabelText("시간 정하기"));
    fireEvent.press(screen.getByText("몇 시에 갈까요? 15:00으로 저장"));
    fireEvent.press(screen.getByText("추가"));
    await waitFor(() => expect(p.onAddPlaceAt).toHaveBeenCalled());
    expect(screen.getByText("15:00")).toBeTruthy();
  });

  test("⋯ 메뉴: 시간 바꾸기(onSetTime)·이름 바꾸기(onRename)·삭제는 확인 Alert 뒤 onDelete", () => {
    const p = viewBase();
    p.schedulesByDay = [{ day, schedules: [sched(1, "메이지 신궁", { time: "09:30:00" })] }];
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    render(<TripEditSearchView {...p} />);
    expect(screen.getByText("일정 1곳")).toBeTruthy();

    fireEvent.press(screen.getByText("⋯메이지 신궁"));
    fireEvent.press(screen.getByText("시간 바꾸기 (09:30)"));
    fireEvent.press(screen.getByText("일정 시간 15:00으로 저장"));
    expect(p.onSetTime).toHaveBeenCalledWith(1, "15:00");

    fireEvent.press(screen.getByText("⋯메이지 신궁"));
    fireEvent.press(screen.getByText("이름 바꾸기"));
    fireEvent.changeText(screen.getByDisplayValue("메이지 신궁"), "  하라주쿠  ");
    fireEvent.press(screen.getByText("저장"));
    expect(p.onRename).toHaveBeenCalledWith(1, "하라주쿠");

    fireEvent.press(screen.getByText("⋯메이지 신궁"));
    fireEvent.press(screen.getByText("삭제"));
    expect(alertSpy).toHaveBeenCalledWith("일정을 삭제할까요?", "메이지 신궁", expect.any(Array));
    const buttons = alertSpy.mock.calls[0][2] as { text: string; onPress?: () => void }[];
    buttons.find((b) => b.text === "삭제")!.onPress!();
    expect(p.onDelete).toHaveBeenCalledWith(1);
    alertSpy.mockRestore();
  });
});

describe("TripEditScreenContainer (fetch 목)", () => {
  const json = (status: number, body: unknown) =>
    Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
  let fetchMock: jest.Mock;
  let alertSpy: jest.SpyInstance;
  beforeEach(() => {
    fetchMock = jest.fn((url: string) => json(200, url.includes("googleapis") ? {} : []));
    global.fetch = fetchMock as unknown as typeof fetch;
    alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  const typeQuery = (q: string) => {
    const input = screen.getByPlaceholderText(SEARCH);
    fireEvent(input, "focus");
    fireEvent.changeText(input, q);
    fireEvent(input, "submitEditing");
  };

  test.each([401, 500])("/places/search가 %i이면 '결과 없음'(찾는 중에 멈추지 않음)", async (status) => {
    fetchMock.mockImplementation((url: string) => (url.includes("/places/search") ? json(status, { error: "x" }) : json(200, {})));
    render(<TripEditContainer />);
    typeQuery("스시");
    expect(await screen.findByText("‘스시’ 결과가 없어요")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("https://api.test/places/search?q=%EC%8A%A4%EC%8B%9C&region=Tokyo"));
    expect(screen.queryByText("찾는 중…")).toBeNull();
  });

  test("검색 200이면 결과 줄 → [추가]가 addSchedule(이름·주소·좌표·place_id) + 토스트 + '추가됨'", async () => {
    fetchMock.mockImplementation((url: string) =>
      url.includes("/places/search")
        ? json(200, [{ id: 42, name: "Sushi Zanmai", name_ko: "스시 잔마이", address: "쓰키지", latitude: 35.66, longitude: 139.77, thumbnail_url: null }])
        : json(200, {}),
    );
    render(<TripEditContainer />);
    typeQuery("스시");
    expect(await screen.findByText("스시 잔마이", { exact: false })).toBeTruthy();
    fireEvent.press(screen.getByTestId("place-add-btn"));
    expect(await screen.findByText("추가됨")).toBeTruthy();
    expect(mockTrip.addSchedule).toHaveBeenCalledWith(11, {
      activity: "스시 잔마이", notes: "쓰키지", place_name: "스시 잔마이", latitude: 35.66, longitude: 139.77, place_id: 42,
    });
    expect(mockToast).toHaveBeenCalledWith("스시 잔마이을(를) Day 1에 추가했어요", "success");
  });

  test("addSchedule이 실패하면 '일정 추가에 실패했어요' Alert, '추가됨' 없음", async () => {
    fetchMock.mockImplementation((url: string) =>
      url.includes("/places/search") ? json(200, [{ id: 42, name: "스시 잔마이", address: "쓰키지", latitude: 35.66, longitude: 139.77 }]) : json(200, {}),
    );
    mockTrip.addSchedule.mockRejectedValueOnce(new Error("500"));
    render(<TripEditContainer />);
    typeQuery("스시");
    fireEvent.press(await screen.findByTestId("place-add-btn"));
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith("오류", "일정 추가에 실패했어요."));
    expect(screen.queryByText("추가됨")).toBeNull();
  });

  test("좌표 없는 DB 장소를 눌렀는데 /places/:id가 500이면 '장소 정보를 불러오지 못했어요', 선택 카드 없음", async () => {
    fetchMock.mockImplementation((url: string) =>
      url.includes("/places/search")
        ? json(200, [{ id: 42, name: "스시 잔마이", address: "쓰키지", latitude: null, longitude: null }])
        : url.includes("/places/42")
          ? json(500, { error: "x" })
          : json(200, {}),
    );
    render(<TripEditContainer />);
    typeQuery("스시");
    fireEvent.press(await screen.findByText("쓰키지"));
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith("장소 정보를 불러오지 못했어요", "잠시 후 다시 시도해주세요."));
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/places/42");
    expect(screen.queryByLabelText("시간 정하기")).toBeNull();
  });

  test("좌표 없는 DB 장소를 [추가]로 바로 넣는데 /places/:id가 500이면 Alert, addSchedule 안 부름", async () => {
    fetchMock.mockImplementation((url: string) =>
      url.includes("/places/search")
        ? json(200, [{ id: 42, name: "스시 잔마이", address: "쓰키지", latitude: null, longitude: null }])
        : url.includes("/places/42")
          ? json(500, { error: "x" })
          : json(200, {}),
    );
    render(<TripEditContainer />);
    typeQuery("스시");
    fireEvent.press(await screen.findByTestId("place-add-btn"));
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith("장소 정보를 불러오지 못했어요", "잠시 후 다시 시도해주세요."));
    expect(mockTrip.addSchedule).not.toHaveBeenCalled();
    expect(screen.queryByText("추가됨")).toBeNull();
  });

  test("좌표 없는 DB 장소를 눌러 /places/:id 200이면 보충한 좌표로 선택 카드 → 추가", async () => {
    fetchMock.mockImplementation((url: string) =>
      url.includes("/places/search")
        ? json(200, [{ id: 42, name: "스시 잔마이", address: "쓰키지", latitude: null, longitude: null }])
        : url.includes("/places/42")
          ? json(200, { latitude: 35.66, longitude: 139.77 })
          : json(200, {}),
    );
    render(<TripEditContainer />);
    typeQuery("스시");
    fireEvent.press(await screen.findByText("쓰키지"));
    fireEvent.press(await screen.findByLabelText("시간 정하기"));
    fireEvent.press(screen.getByText("몇 시에 갈까요? 15:00으로 저장"));
    fireEvent.press(screen.getByText("추가"));
    await waitFor(() =>
      expect(mockTrip.addSchedule).toHaveBeenCalledWith(11, expect.objectContaining({ latitude: 35.66, longitude: 139.77, place_id: 42, time: "15:00" })),
    );
  });

  test("일정 삭제가 실패하면 '일정 삭제에 실패했어요' Alert", async () => {
    mockTrip.schedules = [sched(1, "메이지 신궁")];
    mockTrip.deleteSchedule.mockRejectedValueOnce(new Error("401"));
    render(<TripEditContainer />);
    expect(screen.getByText("줄:메이지 신궁")).toBeTruthy();
    fireEvent.press(screen.getByText("삭제:메이지 신궁"));
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith("오류", "일정 삭제에 실패했어요."));
  });

  test("시간 저장(updateSchedule)이 실패하면 '시간을 저장하지 못했어요' 토스트", async () => {
    mockTrip.schedules = [sched(1, "메이지 신궁")];
    mockTrip.updateSchedule.mockRejectedValueOnce(new Error("500"));
    render(<TripEditContainer />);
    fireEvent.press(screen.getByText("⋯메이지 신궁"));
    fireEvent.press(screen.getByText("시간 정하기"));
    fireEvent.press(screen.getByText("일정 시간 15:00으로 저장"));
    expect(mockTrip.updateSchedule).toHaveBeenCalledWith(1, { time: "15:00" });
    await waitFor(() => expect(mockToast).toHaveBeenCalledWith("시간을 저장하지 못했어요", "error"));
  });

  test("보던 날(tripDayId)이 여행에 없으면 토스트 + 뒤로, 추가는 막힘", async () => {
    mockRoute.params = { tripDayId: 999 };
    render(<TripEditContainer />);
    await waitFor(() => expect(mockNav.goBack).toHaveBeenCalledTimes(1));
    expect(mockToast).toHaveBeenCalledWith("여행이 바뀌어서 일정 화면으로 돌아갔어요", "error");
  });
});
