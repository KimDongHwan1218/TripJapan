// 지난 여행 보기 — 한 파일 화면. 기존 PastTripScreen.test(5차)는 fetch 목으로 로딩·오류·리뷰 쓰기만 봄.
// 여기서는 지도(ScheduleMap)·새 여행 모달(AddTripModal)에 넘기는 값, 머리 줄(기간·박수), 겹친 요청(토큰 바뀜) 늦은 응답 무시,
// 화면에 다시 올 때 리뷰 여부 다시 받기·늦은 응답 무시, 토큰 없을 때, 리뷰 버튼이 안 보이는 장소를 직접 본다.
// 2026-12-25 오토파일럿(tests-screens-41). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react-native";
import PastTripScreen from "@/screens/schedules/PastTripScreen";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
let mockParams = { tripId: 7, city: "Osaka", start_date: "2026-11-14", end_date: "2026-11-16" };
let mockFocusCb: (() => void) | null = null;
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => mockNav,
    useRoute: () => ({ params: mockParams }),
    // 처음 그릴 때 한 번 + 테스트에서 mockFocusCb()로 '다시 화면에 옴'
    useFocusEffect: (cb: () => void) => {
      mockFocusCb = cb;
      R.useEffect(cb, [cb]);
    },
  };
});
let mockToken: string | null = "tok";
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: 1 }, accessToken: mockToken }) }));

let mockMapProps: Record<string, any> | null = null;
jest.mock("@/screens/schedules/components/ScheduleMap", () => (p: Record<string, any>) => {
  mockMapProps = p;
  return null;
});
let mockModalProps: Record<string, any> = {};
jest.mock("@/screens/schedules/components/AddTripModal", () => (p: Record<string, any>) => {
  mockModalProps = p;
  return null;
});

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = (status: number) => ({ ok: false, status, json: async () => ({ error: "x" }) });
const fetchMock = jest.fn();
const FULL = "https://api.test/trips/7/full";
const VISITED = "https://api.test/trips/7/visited-places";
const ERR = "여행 정보를 불러오지 못했어요";

const sched = (id: number, dayId: number, activity: string, over: Record<string, unknown> = {}) => ({
  id, trip_day_id: dayId, activity, place_id: id * 10, place_name: activity, notes: null, time: null, sort_order: null,
  latitude: 34.69, longitude: 135.5, ...over,
});
const FULL_BODY = {
  trip: { id: 7, city: "Osaka" },
  trip_days: [{ id: 1, date: "2026-11-14" }, { id: 2, date: "2026-11-15" }],
  schedules: [
    sched(12, 1, "도톤보리", { sort_order: 2 }),
    sched(11, 1, "오사카성", { sort_order: 1 }),
    sched(21, 2, "좌표 없는 카페", { sort_order: 1, latitude: null, longitude: null }),
    sched(22, 2, "우메다", { sort_order: 2 }),
  ],
};
function route(fullRes: unknown, visitedRes: unknown = ok([])) {
  fetchMock.mockImplementation((url: string) => Promise.resolve(url === FULL ? fullRes : url === VISITED ? visitedRes : fail(404)));
}
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  mockParams = { tripId: 7, city: "Osaka", start_date: "2026-11-14", end_date: "2026-11-16" };
  mockToken = "tok";
  mockMapProps = null;
  mockModalProps = {};
  mockFocusCb = null;
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => (console.error as jest.Mock).mockRestore());

describe("머리 줄", () => {
  test("같은 해면 끝 날짜 연도 생략 + 2박3일 + 장소 수(다 받은 뒤)", async () => {
    route(ok(FULL_BODY));
    render(<PastTripScreen />);
    expect(screen.getByText("2026.11.14 – 11.16 · 2박3일")).toBeTruthy();
    expect(await screen.findByText("2026.11.14 – 11.16 · 2박3일 · 장소 4곳")).toBeTruthy();
  });

  test("시작·끝이 같은 날이면 '당일치기'", async () => {
    mockParams = { ...mockParams, start_date: "2026-11-14", end_date: "2026-11-14" };
    route(ok({ ...FULL_BODY, schedules: [] }));
    render(<PastTripScreen />);
    expect(await screen.findByText("2026.11.14 – 11.14 · 당일치기 · 장소 0곳")).toBeTruthy();
  });
});

describe("지도(ScheduleMap)에 넘기는 값", () => {
  test("처음엔 '전체' — 모든 일차 일정을 일차·순서대로, 번호 함수 없음, 도시·높이 200", async () => {
    route(ok(FULL_BODY));
    render(<PastTripScreen />);
    await screen.findByText("오사카성");
    expect(["전체", "1일차", "2일차"].every((t) => screen.getByText(t))).toBe(true);
    expect(mockMapProps!.schedules.map((s: { id: number }) => s.id)).toEqual([11, 12, 21, 22]);
    expect(mockMapProps!.numberOf).toBeUndefined();
    expect(mockMapProps!.city).toBe("Osaka");
    expect(mockMapProps!.height).toBe(200);
  });

  test("'2일차'를 누르면 그날 일정만, 핀 번호는 목록 번호(좌표 없는 일정도 셈) → '전체'로 돌아옴", async () => {
    route(ok(FULL_BODY));
    render(<PastTripScreen />);
    await screen.findByText("오사카성");
    fireEvent.press(screen.getByText("2일차"));
    expect(mockMapProps!.schedules.map((s: { id: number }) => s.id)).toEqual([21, 22]);
    const num = mockMapProps!.numberOf;
    expect(num({ id: 22 }, 0)).toBe(2); // 지도엔 첫 핀이어도 목록에선 두 번째
    expect(num({ id: 999 }, 4)).toBe(5); // 모르는 일정이면 지도 순서+1
    fireEvent.press(screen.getByText("전체"));
    expect(mockMapProps!.schedules).toHaveLength(4);
    expect(mockMapProps!.numberOf).toBeUndefined();
  });

  test("좌표 있는 일정이 하나도 없으면 지도·일차 칩 없음", async () => {
    route(ok({ ...FULL_BODY, schedules: [sched(21, 2, "좌표 없는 카페", { latitude: null, longitude: null })] }));
    render(<PastTripScreen />);
    await screen.findByText("좌표 없는 카페");
    expect(mockMapProps).toBeNull();
    expect(screen.queryByText("전체")).toBeNull();
  });
});

describe("새 여행 모달(AddTripModal)", () => {
  test("처음엔 닫힘, '이 일정으로 새 여행' → 열림 + copyFrom(서버 여행 도시·기간·장소 수), onClose면 닫힘", async () => {
    // 경로 params 도시보다 서버가 준 여행 도시를 씀
    route(ok({ ...FULL_BODY, trip: { id: 7, city: "Kyoto" } }));
    render(<PastTripScreen />);
    await screen.findByText("오사카성");
    expect(mockModalProps.visible).toBe(false);
    fireEvent.press(screen.getByText("이 일정으로 새 여행"));
    expect(mockModalProps.visible).toBe(true);
    expect(mockModalProps.copyFrom).toEqual({ id: 7, city: "Kyoto", start_date: "2026-11-14", end_date: "2026-11-16", placeCount: 4 });
    act(() => mockModalProps.onClose(true));
    expect(mockModalProps.visible).toBe(false);
  });

  test("받기 전엔 copyFrom 도시는 params 도시, 장소 0곳", () => {
    fetchMock.mockImplementation(() => new Promise(() => {}));
    render(<PastTripScreen />);
    expect(mockModalProps.copyFrom).toEqual({ id: 7, city: "Osaka", start_date: "2026-11-14", end_date: "2026-11-16", placeCount: 0 });
  });
});

describe("요청 갈래", () => {
  test("토큰이 바뀌어 다시 받는 중 옛 요청(401)이 늦게 와도 오류로 덮지 않음", async () => {
    const pending: Record<string, (v: unknown) => void> = {};
    fetchMock.mockImplementation((url: string, init?: { headers?: Record<string, string> }) => {
      if (url !== FULL) return Promise.resolve(ok([]));
      return new Promise((r) => (pending[init?.headers?.Authorization ?? "none"] = r));
    });
    const r = render(<PastTripScreen />);
    mockToken = "new";
    r.rerender(<PastTripScreen />);
    expect(Object.keys(pending).sort()).toEqual(["Bearer new", "Bearer tok"]);
    await act(async () => pending["Bearer new"](ok(FULL_BODY)));
    expect(screen.getByText("오사카성")).toBeTruthy();
    await act(async () => pending["Bearer tok"](fail(401)));
    expect(screen.queryByText(ERR)).toBeNull();
    expect(screen.getByText("오사카성")).toBeTruthy();
  });

  test("토큰이 없으면 /full은 헤더 없이, 리뷰 여부(visited-places)는 요청 안 함", async () => {
    mockToken = null;
    route(ok(FULL_BODY));
    render(<PastTripScreen />);
    await screen.findByText("오사카성");
    expect(fetchMock).toHaveBeenCalledWith(FULL, { headers: undefined });
    expect(fetchMock.mock.calls.some(([u]) => u === VISITED)).toBe(false);
    expect(screen.getAllByText("리뷰 쓰기")).toHaveLength(4);
  });

  test("네트워크 오류(reject)도 오류 화면, 다시 시도 버튼이 다시 받음", async () => {
    fetchMock.mockImplementation((url: string) => (url === FULL ? Promise.reject(new Error("offline")) : Promise.resolve(ok([]))));
    render(<PastTripScreen />);
    expect(await screen.findByText(ERR)).toBeTruthy();
    route(ok(FULL_BODY));
    fireEvent.press(screen.getByText("다시 시도"));
    expect(await screen.findByText("오사카성")).toBeTruthy();
  });

  test("화면에 다시 오면 리뷰 여부를 다시 받아 '작성 완료', 앞선 요청이 늦게 와도 무시", async () => {
    route(ok(FULL_BODY), ok([]));
    render(<PastTripScreen />);
    await screen.findByText("오사카성");
    await flush();
    expect(screen.queryByText("작성 완료")).toBeNull();

    // 두 번 연달아 다시 옴: 첫 요청(빈 목록)이 두 번째(오사카성 리뷰함)보다 늦게 끝남
    const resolvers: ((v: unknown) => void)[] = [];
    fetchMock.mockImplementation((url: string) => (url === VISITED ? new Promise((r) => resolvers.push(r)) : Promise.resolve(ok(FULL_BODY))));
    act(() => mockFocusCb!());
    act(() => mockFocusCb!());
    await act(async () => resolvers[1](ok([{ id: 110, reviewed: true }, { id: "120", reviewed: false }])));
    expect(screen.getByText("작성 완료")).toBeTruthy();
    await act(async () => resolvers[0](ok([])));
    expect(screen.getByText("작성 완료")).toBeTruthy();
    expect(screen.getAllByText("리뷰 쓰기")).toHaveLength(3);
  });

  test("리뷰 여부가 배열이 아니면 무시(버튼 그대로)", async () => {
    route(ok(FULL_BODY), ok({ items: [{ id: 110, reviewed: true }] }));
    render(<PastTripScreen />);
    await screen.findByText("오사카성");
    await flush();
    expect(screen.queryByText("작성 완료")).toBeNull();
    expect(screen.getAllByText("리뷰 쓰기")).toHaveLength(4);
  });
});

describe("장소 줄", () => {
  test("place_id 없거나 숫자가 아니면 리뷰 버튼 없음, 한국어 메모는 부제, 리뷰 쓰기 장소 이름은 place_name 먼저", async () => {
    route(
      ok({
        ...FULL_BODY,
        trip_days: [{ id: 1, date: "2026-11-14" }],
        schedules: [
          sched(11, 1, "점심", { sort_order: 1, place_name: "이치란 라멘", notes: null }),
          sched(12, 1, "산책", { sort_order: 2, place_id: null, notes: "강변 걷기" }),
          sched(13, 1, "이상한 곳", { sort_order: 3, place_id: "abc" }),
        ],
      })
    );
    render(<PastTripScreen />);
    await screen.findByText("점심");
    expect(screen.getByText("이치란 라멘")).toBeTruthy(); // 부제(place_name ≠ activity)
    expect(screen.getByText("강변 걷기")).toBeTruthy(); // 부제(한국어 메모)
    expect(screen.getAllByText("리뷰 쓰기")).toHaveLength(1);
    fireEvent.press(screen.getByLabelText("점심 리뷰 쓰기"));
    expect(mockNav.navigate).toHaveBeenCalledWith("ReviewWrite", { placeId: 110, placeName: "이치란 라멘" });
    expect(screen.getByText(/^1일차 · /)).toBeTruthy();
  });

  test("뒤로 → goBack", async () => {
    route(ok(FULL_BODY));
    render(<PastTripScreen />);
    await screen.findByText("오사카성");
    fireEvent.press(screen.getByLabelText(/뒤로/));
    expect(mockNav.goBack).toHaveBeenCalled();
  });
});
