// 여행 경보 — 한 파일 화면이라 fetch 목으로 통째로: 받는 동안 로딩(목록 없음), 500·401이면 오류 + 다시 시도 → 다시 받아 그림,
// 0건이면 '경보가 없어요' + 영사콜센터, 1건이면 바로 펼침, 내 여행 도시가 본문에 나오면 알림 한 줄.
// 2026-12-24 오토파일럿(tests-screens-5). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import TravelAlertDetailScreen from "@/screens/home/TravelAlertDetailScreen";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
}));
let mockTrip: { activeTrip: { city: string } | null } = { activeTrip: null };
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => mockTrip }));

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = (status: number) => ({ ok: false, status, json: async () => ({ error: "x" }) });
const fetchMock = jest.fn();
const ERR = "여행 경보를 불러오지 못했어요";

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  mockTrip = { activeTrip: null };
  global.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => (console.error as jest.Mock).mockRestore());

test("받는 동안엔 상태 줄도 오류도 없음(로딩)", async () => {
  let resolve: (v: unknown) => void = () => {};
  fetchMock.mockReturnValueOnce(new Promise((r) => (resolve = r)));
  render(<TravelAlertDetailScreen />);
  expect(screen.queryByText(/여행 경보가 없어요/)).toBeNull();
  expect(screen.queryByText(ERR)).toBeNull();
  expect(fetchMock).toHaveBeenCalledWith("https://api.test/travel-alerts/japan");
  resolve(ok([]));
  expect(await screen.findByText("지금 일본엔 여행 경보가 없어요")).toBeTruthy();
});

test("500이면 오류 + 다시 시도 → 다시 받아 경보를 그림(하나뿐이면 바로 펼침)", async () => {
  fetchMock.mockResolvedValueOnce(fail(500));
  render(<TravelAlertDetailScreen />);
  expect(await screen.findByText(ERR)).toBeTruthy();
  expect(screen.queryByText("외교부 영사콜센터")).toBeNull();

  fetchMock.mockResolvedValueOnce(ok([{ id: "a1", title: "후쿠시마 원전 반경 특별여행주의보", date: "2026.12.01", content: "원전 반경 30km 이내 방문 자제" }]));
  fireEvent.press(screen.getByText("다시 시도"));
  expect(await screen.findByText("일본에 여행 경보 1건이 있어요")).toBeTruthy();
  expect(screen.getByText("원전 반경 30km 이내 방문 자제")).toBeTruthy();
  expect(screen.getByText("대개 일부 지역만이에요. 아래에서 지역을 확인해 주세요.")).toBeTruthy();
  expect(screen.queryByText(ERR)).toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test("401도 오류 화면", async () => {
  fetchMock.mockResolvedValueOnce(fail(401));
  render(<TravelAlertDetailScreen />);
  expect(await screen.findByText(ERR)).toBeTruthy();
});

test("0건이면 '경보가 없어요' + 영사콜센터만", async () => {
  fetchMock.mockResolvedValueOnce(ok([]));
  render(<TravelAlertDetailScreen />);
  expect(await screen.findByText("지금 일본엔 여행 경보가 없어요")).toBeTruthy();
  expect(screen.getByText("외교부 영사콜센터")).toBeTruthy();
  expect(screen.queryByText("발령 중인 경보")).toBeNull();
});

test("여러 건이면 접혀 있고 누르면 펼침, 내 도시가 본문에 있으면 알림 한 줄", async () => {
  mockTrip = { activeTrip: { city: "Tokyo" } };
  fetchMock.mockResolvedValueOnce(
    ok([
      { id: "a1", title: "경보 하나", date: "", content: "도쿄 일부 지역 주의" },
      { id: "a2", title: "경보 둘", date: "", content: "오키나와 태풍" },
    ])
  );
  render(<TravelAlertDetailScreen />);
  expect(await screen.findByText("일본에 여행 경보 2건이 있어요")).toBeTruthy();
  expect(screen.getByText(/내 여행 도시 도쿄가 경보 내용에 있어요/)).toBeTruthy();
  expect(screen.queryByText("도쿄 일부 지역 주의")).toBeNull();
  fireEvent.press(screen.getByText("경보 하나"));
  expect(screen.getByText("도쿄 일부 지역 주의")).toBeTruthy();
});
