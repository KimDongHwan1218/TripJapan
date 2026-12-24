// 여행 기록 — view(로딩·실패·다시 시도·빈 화면·빈 묶음 숨김)와 container(useTrip 목: 목록 실패면 실패 화면 → 다시 시도가 loadTrips,
// 실패해도 받아 둔 여행이 있으면 목록, 여행 중·앞으로·다녀온 여행 나눔과 누르면 가는 곳, 지우기 확인, 날짜 깨진 여행).
// 이 화면은 직접 fetch하지 않음(목록은 TripContext) — 401·500은 tripsState.status "error"로 들어옴. 2026-12-24 오토파일럿.
import React from "react";
import { Alert } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";
import TripHistoryView, { type HistoryItem } from "@/screens/schedules/TripHistoryScreen.view";
import TripHistoryContainer from "@/screens/schedules/TripHistoryScreen.container";
import type { Trip } from "@/contexts/TripContext";

const mockNav = { goBack: jest.fn(), navigate: jest.fn(), getParent: () => null, dispatch: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: {} }),
  useFocusEffect: () => {},
}));
// 새 여행 시트는 따로 테스트할 것 — 여기선 열림 여부만
jest.mock("@/screens/schedules/components/AddTripModal", () => {
  const { Text } = jest.requireActual("react-native");
  return { __esModule: true, default: ({ visible }: { visible: boolean }) => (visible ? <Text>새 여행 시트</Text> : null) };
});
const mockTrip = {
  trips: [] as Trip[],
  tripsState: { status: "success" } as { status: string },
  deleteTrip: jest.fn(() => Promise.resolve()),
  loadTrips: jest.fn(() => Promise.resolve()),
  setActiveTripById: jest.fn(() => Promise.resolve()),
};
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => mockTrip }));

// 오늘 기준 n일 뒤(로컬) "YYYY-MM-DD"
const ymd = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const item = (key: string, title: string): HistoryItem => ({ key, title, sub: "2026.1.1 – 1.3", value: null, onPress: jest.fn(), onDelete: jest.fn() });
const viewBase = {
  status: "ready" as "loading" | "error" | "empty" | "ready",
  ongoing: [] as HistoryItem[],
  upcoming: [] as HistoryItem[],
  past: [] as HistoryItem[],
  creating: false,
  onBack: jest.fn(),
  onRetry: jest.fn(),
  onCreate: jest.fn(),
  onCloseCreate: jest.fn(),
};

beforeEach(() => {
  jest.clearAllMocks();
  mockTrip.trips = [];
  mockTrip.tripsState = { status: "success" };
});

describe("TripHistoryView", () => {
  test("받는 중이면 로딩 표시만, 빈 화면 문구 없음", () => {
    render(<TripHistoryView {...viewBase} status="loading" />);
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    expect(screen.queryByText("아직 여행이 없어요")).toBeNull();
  });

  test("실패면 0건과 다른 안내 + '다시 시도'가 onRetry", () => {
    render(<TripHistoryView {...viewBase} status="error" />);
    expect(screen.getByText("여행을 불러오지 못했어요")).toBeTruthy();
    expect(screen.queryByText("아직 여행이 없어요")).toBeNull();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(viewBase.onRetry).toHaveBeenCalledTimes(1);
  });

  test("비었으면 '아직 여행이 없어요', 새 여행 만들기 버튼은 그대로", () => {
    render(<TripHistoryView {...viewBase} status="empty" />);
    expect(screen.getByText("아직 여행이 없어요")).toBeTruthy();
    fireEvent.press(screen.getByText("새 여행 만들기"));
    expect(viewBase.onCreate).toHaveBeenCalledTimes(1);
  });

  test("빈 묶음은 라벨째 숨기고, 다녀온 여행은 개수를 붙임", () => {
    render(<TripHistoryView {...viewBase} past={[item("1", "도쿄"), item("2", "오사카")]} />);
    expect(screen.getByText("다녀온 여행 2")).toBeTruthy();
    expect(screen.queryByText("여행 중")).toBeNull();
    expect(screen.queryByText("앞으로")).toBeNull();
  });

  test("⋯(여행 지우기)는 그 줄의 onDelete, 줄은 onPress", () => {
    const past = [item("1", "도쿄"), item("2", "오사카")];
    render(<TripHistoryView {...viewBase} past={past} />);
    fireEvent.press(screen.getAllByLabelText("여행 지우기")[1]);
    expect(past[1].onDelete).toHaveBeenCalledTimes(1);
    expect(past[0].onDelete).not.toHaveBeenCalled();
    fireEvent.press(screen.getByText("도쿄"));
    expect(past[0].onPress).toHaveBeenCalledTimes(1);
  });
});

describe("TripHistoryContainer (useTrip 목)", () => {
  test("목록 요청이 실패(401·500 → error)하고 받아 둔 여행이 없으면 실패 화면, 다시 시도가 loadTrips", () => {
    mockTrip.tripsState = { status: "error" };
    render(<TripHistoryContainer />);
    expect(screen.getByText("여행을 불러오지 못했어요")).toBeTruthy();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(mockTrip.loadTrips).toHaveBeenCalledTimes(1);
  });

  test("처음 받는 중이면 로딩, 다 받았는데 0건이면 빈 화면", () => {
    mockTrip.tripsState = { status: "loading" };
    const { rerender } = render(<TripHistoryContainer />);
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    mockTrip.tripsState = { status: "success" };
    rerender(<TripHistoryContainer />);
    expect(screen.getByText("아직 여행이 없어요")).toBeTruthy();
  });

  test("실패해도 받아 둔 여행이 있으면 실패 화면 대신 목록", () => {
    mockTrip.tripsState = { status: "error" };
    mockTrip.trips = [{ id: 1, city: "Tokyo", start_date: ymd(-10), end_date: ymd(-8) }];
    render(<TripHistoryContainer />);
    expect(screen.queryByText("여행을 불러오지 못했어요")).toBeNull();
    expect(screen.getByText("다녀온 여행 1")).toBeTruthy();
  });

  test("여행 중·앞으로·다녀온 여행으로 나누고, 누르면 예정은 일정 화면·지난 여행은 지난 여행 화면", () => {
    mockTrip.trips = [
      { id: 1, city: "Tokyo", start_date: ymd(-30), end_date: ymd(-28) },
      { id: 2, city: "Osaka", start_date: ymd(-1), end_date: ymd(2) },
      { id: 3, city: "Fukuoka", start_date: ymd(5), end_date: ymd(7) },
    ];
    render(<TripHistoryContainer />);
    expect(screen.getByText("여행 중")).toBeTruthy();
    expect(screen.getByText("2일째")).toBeTruthy();
    expect(screen.getByText("앞으로")).toBeTruthy();
    expect(screen.getByText("D-5")).toBeTruthy();
    expect(screen.getByText("다녀온 여행 1")).toBeTruthy();

    fireEvent.press(screen.getByText("후쿠오카"));
    expect(mockTrip.setActiveTripById).toHaveBeenCalledWith(3);
    expect(mockNav.navigate).toHaveBeenCalledWith("SchedulingScreen");

    fireEvent.press(screen.getByText("도쿄"));
    expect(mockNav.navigate).toHaveBeenCalledWith("PastTripScreen", expect.objectContaining({ tripId: 1, city: "Tokyo" }));
  });

  test("지우기는 확인을 거쳐 deleteTrip", () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    mockTrip.trips = [{ id: 9, city: "Tokyo", start_date: ymd(-10), end_date: ymd(-8) }];
    render(<TripHistoryContainer />);
    fireEvent.press(screen.getByLabelText("여행 지우기"));
    expect(mockTrip.deleteTrip).not.toHaveBeenCalled();
    const buttons = alert.mock.calls[0][2] as { text: string; onPress?: () => void }[];
    buttons.find((b) => b.text === "지우기")?.onPress?.();
    expect(mockTrip.deleteTrip).toHaveBeenCalledWith(9);
    alert.mockRestore();
  });

  test("날짜가 깨진 여행은 'NaN' 대신 '날짜 없음', D-숫자 없음", () => {
    mockTrip.trips = [{ id: 4, city: "Tokyo", start_date: "", end_date: "" }];
    render(<TripHistoryContainer />);
    expect(screen.getByText("앞으로")).toBeTruthy();
    expect(screen.getByText("날짜 없음 – 날짜 없음")).toBeTruthy();
    expect(screen.queryByText(/NaN/)).toBeNull();
  });

  // 2026-12-24 list-dense(사용자 #284 국내 앱다움): 줄 목록 날짜 옆에 기간을 한 줄로 — 여기어때·NOL 예약 목록식
  test("다녀온·앞으로 줄은 '연.월.일 – 월.일 · N박 N일', 당일치기는 '당일치기'", () => {
    mockTrip.trips = [
      { id: 1, city: "Tokyo", start_date: "2025-03-01", end_date: "2025-03-03" },
      { id: 2, city: "Osaka", start_date: "2025-05-05", end_date: "2025-05-05" },
    ];
    render(<TripHistoryContainer />);
    expect(screen.getByText("2025.3.1 – 3.3 · 2박 3일")).toBeTruthy();
    expect(screen.getByText("2025.5.5 – 5.5 · 당일치기")).toBeTruthy();
  });
});
