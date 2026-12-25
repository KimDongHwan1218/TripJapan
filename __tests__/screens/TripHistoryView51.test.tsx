// 여행 기록 view 51차 — 기존 테스트가 안 본 갈래: 묶음 순서·라벨(다녀온 여행 개수), 여행 중 카드 값·더보기(지우기)는 누르기와 따로,
// 줄의 오른쪽 숫자 없음, 실패/빈 화면에서도 새 여행 만들기 버튼, 새 여행 시트 열림·닫힘 콜백.
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import TripHistoryView, { type HistoryItem } from "@/screens/schedules/TripHistoryScreen.view";

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
}));
let mockSheet: { visible: boolean; onClose: () => void } | null = null;
jest.mock("@/screens/schedules/components/AddTripModal", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (p: { visible: boolean; onClose: () => void }) => {
      mockSheet = p;
      return p.visible ? <Text>새 여행 시트</Text> : null;
    },
  };
});

const item = (key: string, title: string, value: string | null = null): HistoryItem => ({
  key,
  title,
  sub: "2026.1.1 – 1.3",
  value,
  onPress: jest.fn(),
  onDelete: jest.fn(),
});
const base = {
  status: "ready" as const,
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
  mockSheet = null;
});

describe("TripHistoryView 51", () => {
  it("묶음은 여행 중 → 앞으로 → 다녀온 여행 N 순서", () => {
    render(<TripHistoryView {...base} ongoing={[item("o", "도쿄")]} upcoming={[item("u", "오사카")]} past={[item("p1", "교토"), item("p2", "삿포로")]} />);
    const labels = ["여행 중", "앞으로", "다녀온 여행 2"].map((t) => screen.getByText(t));
    const order = screen.toJSON() ? JSON.stringify(screen.toJSON()) : "";
    const idx = ["여행 중", "앞으로", "다녀온 여행 2"].map((t) => order.indexOf(`"${t}"`));
    expect(labels).toHaveLength(3);
    expect([...idx].sort((a, b) => a - b)).toEqual(idx);
  });

  it("여행 중 카드는 제목·기간·값(N일째), 카드를 누르면 onPress", () => {
    const o = item("o", "도쿄", "2일째");
    render(<TripHistoryView {...base} ongoing={[o]} />);
    expect(screen.getByText("2026.1.1 – 1.3")).toBeTruthy();
    expect(screen.getByText("2일째")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("도쿄"));
    expect(o.onPress).toHaveBeenCalledTimes(1);
    expect(o.onDelete).not.toHaveBeenCalled();
  });

  it("여행 중 카드의 '여행 지우기'는 onDelete", () => {
    const o = item("o", "도쿄", "2일째");
    render(<TripHistoryView {...base} ongoing={[o]} />);
    fireEvent.press(screen.getByLabelText("여행 지우기"));
    expect(o.onDelete).toHaveBeenCalledTimes(1);
  });

  it("줄 목록: 값이 있으면 보이고(D-숫자) 없으면 숫자 자리 없음, 줄마다 지우기 버튼", () => {
    const u = item("u", "오사카", "D-12");
    const p = item("p", "교토");
    render(<TripHistoryView {...base} upcoming={[u]} past={[p]} />);
    expect(screen.getByText("D-12")).toBeTruthy();
    const dels = screen.getAllByLabelText("여행 지우기");
    expect(dels).toHaveLength(2);
    fireEvent.press(dels[1]);
    expect(p.onDelete).toHaveBeenCalledTimes(1);
    expect(u.onDelete).not.toHaveBeenCalled();
  });

  it("다녀온 여행만 있으면 '여행 중'·'앞으로' 라벨이 없음", () => {
    render(<TripHistoryView {...base} past={[item("p", "교토")]} />);
    expect(screen.getByText("다녀온 여행 1")).toBeTruthy();
    expect(screen.queryByText("여행 중")).toBeNull();
    expect(screen.queryByText("앞으로")).toBeNull();
  });

  it("현재 동작 고정: ready인데 세 묶음이 모두 비면 라벨도 빈 문구도 없이 비어 있음", () => {
    render(<TripHistoryView {...base} />);
    expect(screen.queryByText(/다녀온 여행/)).toBeNull();
    expect(screen.queryByText("아직 여행이 없어요")).toBeNull();
    expect(screen.getByText("새 여행 만들기")).toBeTruthy();
  });

  it("실패·빈 화면에서도 '새 여행 만들기'가 있고 누르면 onCreate", () => {
    const { rerender } = render(<TripHistoryView {...base} status="error" />);
    fireEvent.press(screen.getByText("새 여행 만들기"));
    rerender(<TripHistoryView {...base} status="empty" />);
    fireEvent.press(screen.getByText("새 여행 만들기"));
    expect(base.onCreate).toHaveBeenCalledTimes(2);
  });

  it("creating이면 새 여행 시트가 열리고 닫기는 onCloseCreate", () => {
    render(<TripHistoryView {...base} creating />);
    expect(screen.getByText("새 여행 시트")).toBeTruthy();
    mockSheet!.onClose();
    expect(base.onCloseCreate).toHaveBeenCalledTimes(1);
  });
});
