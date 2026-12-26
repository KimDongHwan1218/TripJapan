// 여행후기 작성(TripReviewComposeScreen) — TripContext 목 + fetch 목: 여행 목록 로딩·오류(다시 시도)·빈(7일 안내),
// 끝난 지 7일 안 여행만 칩, 고르면 토큰 붙여 방문 장소 → 리뷰 수/전체·리뷰쓰기 이동, 500은 '눌러서 다시 시도' → 다시 받음,
// 401은 토큰 갱신 후 다시 보냄, 리뷰가 0이면 게시 막힘, 게시 성공은 토스트·stale·니루톡, 실패는 오류 토스트. 가나 없음.
// 2026-12-24 오토파일럿(tests-screens-10). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import TripReviewComposeScreen from "@/screens/community/TripReviewComposeScreen";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => mockNav,
    useFocusEffect: (cb: () => void) => R.useEffect(cb, [cb]),
  };
});
const mockRefresh = jest.fn();
jest.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { id: "5" }, accessToken: "old-token", refreshAccessToken: mockRefresh }),
}));
const mockToast = jest.fn();
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockToast }) }));
const mockStale = jest.fn();
jest.mock("@/contexts/CommunityContext", () => ({ useCommunity: () => ({ markAllStale: mockStale }) }));
const mockLoadTrips = jest.fn();
let mockTrip: { trips: unknown[]; tripsState: { status: string } } = { trips: [], tripsState: { status: "success" } };
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => ({ ...mockTrip, loadTrips: mockLoadTrips }) }));

const KANA = /[\u3040-\u30ff]/;
const res = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body });
const fetchMock = jest.fn();
const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const recent = { id: 11, city: "Osaka", start_date: day(-5), end_date: day(-2) };
const old = { id: 12, city: "Tokyo", start_date: day(-40), end_date: day(-30) };
const future = { id: 13, city: "Kyoto", start_date: day(10), end_date: day(12) };
const PLACES = [
  { id: 1, name: "도톤보리", address: "", category: null, thumbnail_url: null, reviewed: true },
  { id: 2, name: "오사카성", address: "", category: null, thumbnail_url: null, reviewed: false },
];

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  mockTrip = { trips: [recent, old, future], tripsState: { status: "success" } };
});

const submitBtn = () => screen.getByRole("button", { name: /여행후기 게시하기|리뷰를 먼저 작성해주세요/ });
const isDisabled = () => !!submitBtn().props.accessibilityState?.disabled;
const chipText = /^오사카 \d+\.\d+–\d+\.\d+$/;

describe("TripReviewComposeScreen", () => {
  test("여행 목록 받는 중이면 안내 대신 로딩, 실패면 다시 시도 → loadTrips", () => {
    mockTrip = { trips: [], tripsState: { status: "loading" } };
    const { rerender } = render(<TripReviewComposeScreen />);
    expect(screen.queryByText(/7일 이내에만/)).toBeNull();
    mockTrip = { trips: [], tripsState: { status: "error" } };
    rerender(<TripReviewComposeScreen />);
    expect(screen.getByText("여행 목록을 불러오지 못했어요")).toBeTruthy();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(mockLoadTrips).toHaveBeenCalled();
  });

  test("쓸 수 있는 여행이 없으면 7일 안내 + 게시 막힘, 가나 없음, 취소는 goBack", () => {
    mockTrip = { trips: [old, future], tripsState: { status: "success" } };
    render(<TripReviewComposeScreen />);
    expect(screen.getByText(/7일 이내에만/)).toBeTruthy();
    expect(isDisabled()).toBe(true);
    expect(JSON.stringify(screen.toJSON())).not.toMatch(KANA);
    fireEvent.press(screen.getByLabelText("취소"));
    expect(mockNav.goBack).toHaveBeenCalled();
  });

  test("끝난 지 7일 안 여행만 칩 → 고르면 토큰 붙여 방문 장소, 리뷰 수 1/2·리뷰쓰기 이동", async () => {
    fetchMock.mockResolvedValueOnce(res(200, PLACES));
    render(<TripReviewComposeScreen />);
    expect(screen.getAllByText(/–/).length).toBe(1);
    fireEvent.press(screen.getByText(chipText));
    expect(await screen.findByText("오사카성")).toBeTruthy();
    expect(screen.getByText("방문한 장소 리뷰 1/2")).toBeTruthy();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.test/trips/11/visited-places");
    expect(init.headers.Authorization).toBe("Bearer old-token");
    expect(screen.getByText("여행후기 게시하기 (1)")).toBeTruthy();
    expect(isDisabled()).toBe(false);
    fireEvent.press(screen.getByText("리뷰쓰기"));
    expect(mockNav.navigate).toHaveBeenCalledWith("ReviewWrite", { placeId: 2, placeName: "오사카성", placeThumb: null, placeCategory: null });
  });

  test("방문 장소 500이면 '눌러서 다시 시도'(빈 안내 아님) → 누르면 다시 받음", async () => {
    fetchMock.mockResolvedValueOnce(res(500, {})).mockResolvedValueOnce(res(200, PLACES));
    render(<TripReviewComposeScreen />);
    fireEvent.press(screen.getByText(chipText));
    const retry = await screen.findByText("장소를 불러오지 못했어요. 눌러서 다시 시도");
    expect(screen.queryByText("일정에 등록된 장소가 없어요")).toBeNull();
    expect(isDisabled()).toBe(true);
    fireEvent.press(retry);
    expect(await screen.findByText("도톤보리")).toBeTruthy();
  });

  test("방문 장소 401이면 토큰 갱신 후 다시 보냄", async () => {
    mockRefresh.mockResolvedValueOnce("new-token");
    fetchMock.mockResolvedValueOnce(res(401, {})).mockResolvedValueOnce(res(200, PLACES));
    render(<TripReviewComposeScreen />);
    fireEvent.press(screen.getByText(chipText));
    expect(await screen.findByText("도톤보리")).toBeTruthy();
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe("Bearer new-token");
  });

  test("방문 장소가 비었거나 리뷰가 0이면 게시 막힘", async () => {
    fetchMock.mockResolvedValueOnce(res(200, []));
    render(<TripReviewComposeScreen />);
    fireEvent.press(screen.getByText(chipText));
    expect(await screen.findByText("일정에 등록된 장소가 없어요")).toBeTruthy();
    expect(screen.getByText("리뷰를 먼저 작성해주세요")).toBeTruthy();
    expect(isDisabled()).toBe(true);
  });

  test("게시 성공: POST(review·trip_id) → 토스트·stale·니루톡으로", async () => {
    fetchMock.mockResolvedValueOnce(res(200, PLACES)).mockResolvedValueOnce(res(201, { id: 99 }));
    render(<TripReviewComposeScreen />);
    fireEvent.press(screen.getByText(chipText));
    await screen.findByText("여행후기 게시하기 (1)");
    fireEvent.press(submitBtn());
    await waitFor(() => expect(mockNav.navigate).toHaveBeenCalledWith("CommunityScreen", { fromCreate: true }));
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe("https://api.test/community/posts");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toMatchObject({ user_id: 5, category: "review", trip_id: 11 });
    expect(mockStale).toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith("여행후기가 등록됐어요.", "success");
  });

  test("게시 500이면 서버 메시지로 오류 토스트, 이동 안 함", async () => {
    fetchMock.mockResolvedValueOnce(res(200, PLACES)).mockResolvedValueOnce(res(500, { message: "잠시 후 다시 해 주세요" }));
    render(<TripReviewComposeScreen />);
    fireEvent.press(screen.getByText(chipText));
    await screen.findByText("여행후기 게시하기 (1)");
    fireEvent.press(submitBtn());
    await waitFor(() => expect(mockToast).toHaveBeenCalledWith(expect.any(String), "error"));
    expect(mockNav.navigate).not.toHaveBeenCalledWith("CommunityScreen", expect.anything());
    expect(mockStale).not.toHaveBeenCalled();
  });
  test("방문 장소 이름이 일본어면 '이름 없는 장소'로, 리뷰쓰기에도 사진·종류를 함께 넘김", async () => {
    fetchMock.mockResolvedValueOnce(res(200, [{ id: 3, name: "清水寺", address: "", category: "attraction", thumbnail_url: "https://x.test/k.jpg", reviewed: false }]));
    render(<TripReviewComposeScreen />);
    fireEvent.press(screen.getByText(chipText));
    expect(await screen.findByText("이름 없는 장소")).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toMatch(KANA);
    fireEvent.press(screen.getByText("리뷰쓰기"));
    expect(mockNav.navigate).toHaveBeenCalledWith("ReviewWrite", { placeId: 3, placeName: "이름 없는 장소", placeThumb: "https://x.test/k.jpg", placeCategory: "attraction" });
  });

  test("게시 중에 화면을 떠나면 늦은 성공 응답이 니루톡으로 끌고 가지 않음(토스트는 뜸)", async () => {
    let resolvePost: (v: unknown) => void = () => {};
    fetchMock.mockResolvedValueOnce(res(200, PLACES)).mockImplementationOnce(() => new Promise((r) => (resolvePost = r)));
    const { unmount } = render(<TripReviewComposeScreen />);
    fireEvent.press(screen.getByText(chipText));
    await screen.findByText("여행후기 게시하기 (1)");
    fireEvent.press(submitBtn());
    unmount();
    resolvePost(res(201, { id: 99 }));
    await waitFor(() => expect(mockToast).toHaveBeenCalledWith("여행후기가 등록됐어요.", "success"));
    expect(mockNav.navigate).not.toHaveBeenCalledWith("CommunityScreen", expect.anything());
  });
});
