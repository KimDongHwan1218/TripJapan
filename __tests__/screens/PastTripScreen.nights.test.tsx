// 지난 여행 보기 머리 줄 박수 — 끝 날짜가 시작보다 앞이거나 못 읽는 날짜면 '당일치기'로 보였음(2026-12-25 테스트 41차 의심점).
// 그런 경우엔 박수 글자를 빼고 날짜만. 정상(2박3일·같은 날 당일치기)은 그대로.
import React from "react";
import { render, screen } from "@testing-library/react-native";
import PastTripScreen from "@/screens/schedules/PastTripScreen";

let mockParams = { tripId: 7, city: "Osaka", start_date: "2026-11-14", end_date: "2026-11-16" };
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
    useRoute: () => ({ params: mockParams }),
    useFocusEffect: (cb: () => void) => R.useEffect(cb, [cb]),
  };
});
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: 1 }, accessToken: "tok" }) }));
jest.mock("@/screens/schedules/components/ScheduleMap", () => () => null);
jest.mock("@/screens/schedules/components/AddTripModal", () => () => null);

const full = { trip: { id: 7, city: "Osaka" }, trip_days: [], schedules: [] };

beforeEach(() => {
  global.fetch = jest.fn((url: string) =>
    Promise.resolve({ ok: true, status: 200, json: async () => (url.endsWith("/full") ? full : []) })
  ) as unknown as typeof fetch;
});

const head = async (start_date: string, end_date: string) => {
  mockParams = { ...mockParams, start_date, end_date };
  render(<PastTripScreen />);
  return screen.findByText(/장소 0곳$/);
};

test("정상 기간은 그대로 '2박3일', 같은 날은 '당일치기'", async () => {
  expect((await head("2026-11-14", "2026-11-16")).props.children.join("")).toBe("2026.11.14 – 11.16 · 2박3일 · 장소 0곳");
  screen.unmount();
  expect((await head("2026-11-14", "2026-11-14")).props.children.join("")).toBe("2026.11.14 – 11.14 · 당일치기 · 장소 0곳");
});

test("끝 날짜가 시작보다 앞이면 박수 없이 날짜만", async () => {
  expect((await head("2026-11-16", "2026-11-14")).props.children.join("")).toBe("2026.11.16 – 11.14 · 장소 0곳");
  expect(screen.queryByText(/당일치기/)).toBeNull();
});

test("못 읽는 날짜면 '당일치기' 없이 날짜 글자만", async () => {
  await head("2026-11-14", "언젠가");
  expect(screen.queryByText(/당일치기|박\d+일/)).toBeNull();
});
