// 여행 경보 — 서버가 200인데 배열이 아닌 응답({items:[]}, null)을 주면 오류 + 다시 시도.
// 예전: 내 여행이 있으면 alerts.some TypeError로 화면이 깨지고, 없으면 '경보가 없어요'로 잘못 안심시켰음(테스트 41차).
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

test("내 여행 없음 + {items:[]} → '경보 없음'이 아니라 오류", async () => {
  fetchMock.mockResolvedValueOnce(ok({ items: [] }));
  render(<TravelAlertDetailScreen />);
  expect(await screen.findByText(ERR)).toBeTruthy();
  expect(screen.queryByText(/여행 경보가 없어요/)).toBeNull();
});

test("내 여행 있음 + null → 깨지지 않고 오류, 다시 시도하면 정상 응답을 그림", async () => {
  mockTrip = { activeTrip: { city: "osaka" } };
  fetchMock.mockResolvedValueOnce(ok(null));
  render(<TravelAlertDetailScreen />);
  expect(await screen.findByText(ERR)).toBeTruthy();

  fetchMock.mockResolvedValueOnce(ok([]));
  fireEvent.press(screen.getByText("다시 시도"));
  expect(await screen.findByText("지금 일본엔 여행 경보가 없어요")).toBeTruthy();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
