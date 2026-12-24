// 지난 여행 보기 — 한 파일 화면이라 fetch 목으로 통째로: /trips/:id/full에 토큰을 붙이는지(예전에 빠져 늘 401),
// 500·401이면 오류 + 다시 시도 → 다시 받아 일차별 장소, 이미 리뷰 쓴 곳은 '작성 완료', 리뷰 쓰기는 ReviewWrite로,
// 장소가 없으면 '이날은 일정이 없어요'에 '새 여행' 버튼 없음. 2026-12-24 오토파일럿(tests-screens-5). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import PastTripScreen from "@/screens/schedules/PastTripScreen";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
const mockParams = { tripId: 7, city: "Osaka", start_date: "2026-11-14", end_date: "2026-11-16" };
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => mockNav,
    useRoute: () => ({ params: mockParams }),
    // 포커스 이벤트 없이 — 처음 그릴 때 한 번
    useFocusEffect: (cb: () => void) => R.useEffect(cb, [cb]),
  };
});
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: 1 }, accessToken: "tok" }) }));
// 지도·새 여행 모달은 이 테스트의 관심 밖(모달은 TripContext·달력을 씀)
jest.mock("@/screens/schedules/components/ScheduleMap", () => () => null);
jest.mock("@/screens/schedules/components/AddTripModal", () => () => null);

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = (status: number) => ({ ok: false, status, json: async () => ({ error: "x" }) });
const fetchMock = jest.fn();
const ERR = "여행 정보를 불러오지 못했어요";
const FULL = "https://api.test/trips/7/full";
const VISITED = "https://api.test/trips/7/visited-places";

const sched = (id: number, dayId: number, activity: string, place_id: number | null, start_time: string) => ({
  id, trip_day_id: dayId, activity, place_id, place_name: activity, start_time, latitude: null, longitude: null,
});
const full = {
  trip: { id: 7, city: "Osaka" },
  trip_days: [{ id: 1, date: "2026-11-14" }, { id: 2, date: "2026-11-15" }],
  schedules: [sched(11, 1, "오사카성", 100, "10:00"), sched(12, 1, "도톤보리", 200, "18:00")],
};

// 주소별로 응답 — visited-places는 화면에 올 때 따로 감
function route(fullRes: unknown, visitedRes: unknown = ok([])) {
  fetchMock.mockImplementation((url: string) => Promise.resolve(url === FULL ? fullRes : url === VISITED ? visitedRes : fail(404)));
}

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => (console.error as jest.Mock).mockRestore());

test("받는 동안엔 장소 수·목록 없이 머리만(로딩), 요청엔 토큰", async () => {
  let resolve: (v: unknown) => void = () => {};
  fetchMock.mockImplementation((url: string) => (url === FULL ? new Promise((r) => (resolve = r)) : Promise.resolve(ok([]))));
  render(<PastTripScreen />);
  expect(screen.getByText("오사카 여행")).toBeTruthy();
  expect(screen.queryByText(/장소 \d+곳/)).toBeNull();
  expect(screen.queryByText(ERR)).toBeNull();
  expect(fetchMock).toHaveBeenCalledWith(FULL, { headers: { Authorization: "Bearer tok" } });
  resolve(ok(full));
  expect(await screen.findByText("오사카성")).toBeTruthy();
});

test("500이면 오류 + 다시 시도 → 일차별 장소, 리뷰 쓴 곳은 '작성 완료'", async () => {
  route(fail(500), ok([{ id: 200, reviewed: true }]));
  render(<PastTripScreen />);
  expect(await screen.findByText(ERR)).toBeTruthy();
  expect(screen.queryByText("이 일정으로 새 여행")).toBeNull();

  route(ok(full), ok([{ id: 200, reviewed: true }]));
  fireEvent.press(screen.getByText("다시 시도"));
  expect(await screen.findByText("오사카성")).toBeTruthy();
  expect(screen.getByText("도톤보리")).toBeTruthy();
  expect(screen.getByText(/장소 2곳/)).toBeTruthy();
  expect(screen.getByText("작성 완료")).toBeTruthy();
  expect(screen.getAllByText("리뷰 쓰기")).toHaveLength(1);
  expect(screen.getByText("이날은 일정이 없어요")).toBeTruthy(); // 2일차는 비어 있음
  expect(screen.getByText("이 일정으로 새 여행")).toBeTruthy();
  expect(screen.queryByText(ERR)).toBeNull();

  fireEvent.press(screen.getByText("리뷰 쓰기"));
  expect(mockNav.navigate).toHaveBeenCalledWith("ReviewWrite", { placeId: 100, placeName: "오사카성" });
});

test("401도 오류 화면", async () => {
  route(fail(401), fail(401));
  render(<PastTripScreen />);
  expect(await screen.findByText(ERR)).toBeTruthy();
});

test("장소가 하나도 없으면 빈 일차 + '새 여행' 버튼 없음, visited-places 실패는 무시", async () => {
  route(ok({ trip: full.trip, trip_days: [{ id: 1, date: "2026-11-14" }], schedules: [] }), fail(500));
  render(<PastTripScreen />);
  expect(await screen.findByText("이날은 일정이 없어요")).toBeTruthy();
  expect(screen.getByText(/장소 0곳/)).toBeTruthy();
  expect(screen.queryByText("이 일정으로 새 여행")).toBeNull();
  expect(screen.queryByText(ERR)).toBeNull();
});

// 2026-12-24 list-dense(사용자 #284 국내 앱다움): 일차 머리 날짜는 점 표기 "11.14 (토)", 오른쪽에 그날 장소 수, 기간은 "2박 3일"
test("일차 머리는 '1일차 · 11.14 (토)' + 'N곳', 머리 줄 기간은 '2박 3일'", async () => {
  route(ok(full));
  render(<PastTripScreen />);
  expect(await screen.findByText("1일차 · 11.14 (토)")).toBeTruthy();
  expect(screen.getByText("2일차 · 11.15 (일)")).toBeTruthy();
  expect(screen.getByText("2곳")).toBeTruthy(); // 1일차만 — 빈 2일차엔 '0곳'을 붙이지 않음
  expect(screen.queryByText("0곳")).toBeNull();
  expect(screen.getByText(/2박 3일 · 장소 2곳/)).toBeTruthy();
});
