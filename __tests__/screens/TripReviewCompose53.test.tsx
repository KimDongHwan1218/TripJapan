// 여행후기 작성(TripReviewComposeScreen) 세부 갈래 — 10차 기본 테스트에 이어서:
// 7일 경계(끝난 지 6일 칩 있음·7일 없음·오늘 끝나는 여행 없음), CITY_META에 없는 도시는 그대로, 여행 목록 받는 중·실패여도
// 쓸 수 있는 여행이 있으면 칩, 칩을 빨리 바꾸면 먼저 고른 여행의 늦은 응답은 버림, 같은 칩 다시 누르면 다시 안 받음,
// 200인데 배열 아니면 빈 안내, 받는 중엔 머리글에 개수 없음, 리뷰한 장소는 '완료'(리뷰쓰기 없음), 사진 있으면 그 주소로,
// 게시 본문 전체 칸, 두 번 눌러도 POST 하나, 영어·본문 없는 실패는 기본 문구, 실패 뒤 다시 누르면 다시 보냄.
// 2026-12-25 오토파일럿(tests-screens-53). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { Image } from "react-native";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";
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
  useAuth: () => ({ user: { id: "5" }, accessToken: "tok", refreshAccessToken: mockRefresh }),
}));
const mockToast = jest.fn();
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockToast }) }));
const mockStale = jest.fn();
jest.mock("@/contexts/CommunityContext", () => ({ useCommunity: () => ({ markAllStale: mockStale }) }));
let mockTrip: { trips: unknown[]; tripsState: { status: string } } = { trips: [], tripsState: { status: "success" } };
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => ({ ...mockTrip, loadTrips: jest.fn() }) }));

const res = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body });
const fetchMock = jest.fn();
const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const md = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getMonth() + 1}.${d.getDate()}`;
};
const osaka = { id: 11, city: "Osaka", start_date: day(-5), end_date: day(-2) };
const kyoto = { id: 12, city: "Kyoto", start_date: day(-4), end_date: day(-3) };
const PLACES = [
  { id: 1, name: "도톤보리", address: "", category: null, thumbnail_url: "https://img.test/a.jpg", reviewed: true },
  { id: 2, name: "오사카성", address: "", category: null, thumbnail_url: null, reviewed: false },
];
const submitBtn = () => screen.getByRole("button", { name: /여행후기 게시하기|리뷰를 먼저 작성해주세요/ });
const osakaChip = () => screen.getByText(`오사카 ${md(-5)}–${md(-2)}`);
const postCalls = () => fetchMock.mock.calls.filter(([, init]) => init?.method === "POST");

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  mockTrip = { trips: [osaka], tripsState: { status: "success" } };
});

describe("여행 칩", () => {
  test("끝난 지 6일 된 여행은 칩, 7일 된 여행과 오늘 끝나는 여행은 없음", () => {
    mockTrip = {
      trips: [
        { id: 21, city: "Tokyo", start_date: day(-8), end_date: day(-6) },
        { id: 22, city: "Nara", start_date: day(-9), end_date: day(-7) },
        { id: 23, city: "Kobe", start_date: day(-2), end_date: day(0) },
      ],
      tripsState: { status: "success" },
    };
    render(<TripReviewComposeScreen />);
    expect(screen.getByText(`도쿄 ${md(-8)}–${md(-6)}`)).toBeTruthy();
    expect(screen.queryByText(/^나라 /)).toBeNull();
    expect(screen.queryByText(/^고베 /)).toBeNull();
    expect(screen.getAllByText(/–/)).toHaveLength(1);
  });

  test("CITY_META에 없는 도시 key는 그대로 보임", () => {
    mockTrip = { trips: [{ id: 31, city: "Atlantis", start_date: day(-3), end_date: day(-1) }], tripsState: { status: "success" } };
    render(<TripReviewComposeScreen />);
    expect(screen.getByText(`Atlantis ${md(-3)}–${md(-1)}`)).toBeTruthy();
  });

  test("여행 목록 상태가 loading·error여도 쓸 수 있는 여행이 있으면 칩(로딩·실패 안내 없음)", () => {
    mockTrip = { trips: [osaka], tripsState: { status: "loading" } };
    const { rerender } = render(<TripReviewComposeScreen />);
    expect(osakaChip()).toBeTruthy();
    mockTrip = { trips: [osaka], tripsState: { status: "error" } };
    rerender(<TripReviewComposeScreen />);
    expect(osakaChip()).toBeTruthy();
    expect(screen.queryByText("여행 목록을 불러오지 못했어요")).toBeNull();
  });

  test("칩을 빨리 바꾸면 먼저 고른 여행의 늦은 응답은 버리고 나중 여행 장소만", async () => {
    mockTrip = { trips: [osaka, kyoto], tripsState: { status: "success" } };
    let resolveA!: (v: unknown) => void;
    fetchMock
      .mockReturnValueOnce(new Promise((r) => (resolveA = r)))
      .mockResolvedValueOnce(res(200, [{ id: 9, name: "기요미즈데라", address: "", category: null, thumbnail_url: null, reviewed: true }]));
    render(<TripReviewComposeScreen />);
    fireEvent.press(osakaChip());
    fireEvent.press(screen.getByText(`교토 ${md(-4)}–${md(-3)}`));
    expect(await screen.findByText("기요미즈데라")).toBeTruthy();
    await act(async () => resolveA(res(200, PLACES)));
    expect(screen.queryByText("도톤보리")).toBeNull();
    expect(screen.getByText("방문한 장소 리뷰 1/1")).toBeTruthy();
    expect(fetchMock.mock.calls[1][0]).toBe("https://api.test/trips/12/visited-places");
  });

  test("이미 고른 칩을 다시 눌러도 다시 받지 않음", async () => {
    fetchMock.mockResolvedValue(res(200, PLACES));
    render(<TripReviewComposeScreen />);
    fireEvent.press(osakaChip());
    await screen.findByText("도톤보리");
    fireEvent.press(osakaChip());
    await act(async () => {});
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("방문 장소", () => {
  test("받는 중엔 머리글에 개수 없이 '방문한 장소 리뷰', 빈 안내도 없음", async () => {
    fetchMock.mockReturnValueOnce(new Promise(() => {}));
    render(<TripReviewComposeScreen />);
    fireEvent.press(osakaChip());
    expect(await screen.findByText("방문한 장소 리뷰")).toBeTruthy();
    expect(screen.queryByText("일정에 등록된 장소가 없어요")).toBeNull();
  });

  test("200인데 배열이 아니면 '일정에 등록된 장소가 없어요'(실패 안내 아님)", async () => {
    fetchMock.mockResolvedValueOnce(res(200, { places: PLACES }));
    render(<TripReviewComposeScreen />);
    fireEvent.press(osakaChip());
    expect(await screen.findByText("일정에 등록된 장소가 없어요")).toBeTruthy();
    expect(screen.queryByText(/눌러서 다시 시도/)).toBeNull();
  });

  test("fetch reject도 '눌러서 다시 시도'", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
    render(<TripReviewComposeScreen />);
    fireEvent.press(osakaChip());
    expect(await screen.findByText("장소를 불러오지 못했어요. 눌러서 다시 시도")).toBeTruthy();
  });

  test("리뷰한 장소는 '완료'(리뷰쓰기 없음), 사진 있으면 그 주소로 Image, 리뷰쓰기는 안 한 곳만", async () => {
    fetchMock.mockResolvedValueOnce(res(200, PLACES));
    render(<TripReviewComposeScreen />);
    fireEvent.press(osakaChip());
    await screen.findByText("도톤보리");
    expect(screen.getAllByText("완료")).toHaveLength(1);
    expect(screen.getAllByText("리뷰쓰기")).toHaveLength(1);
    const imgs = screen.UNSAFE_getAllByType(Image);
    expect(imgs).toHaveLength(1);
    expect(imgs[0].props.source).toEqual({ uri: "https://img.test/a.jpg" });
  });
});

describe("게시", () => {
  const ready = async () => {
    render(<TripReviewComposeScreen />);
    fireEvent.press(osakaChip());
    await screen.findByText("여행후기 게시하기 (1)");
  };

  test("게시 본문: user_id 숫자·title null·content ''·image_urls []·trip_id·is_itinerary_public false, 토큰·JSON 헤더", async () => {
    fetchMock.mockResolvedValueOnce(res(200, PLACES)).mockResolvedValueOnce(res(201, { id: 1 }));
    await ready();
    fireEvent.press(submitBtn());
    await waitFor(() => expect(postCalls()).toHaveLength(1));
    const [, init] = postCalls()[0];
    expect(JSON.parse(init.body)).toEqual({
      user_id: 5,
      category: "review",
      title: null,
      content: "",
      image_urls: [],
      trip_id: 11,
      is_itinerary_public: false,
    });
    expect(init.headers).toEqual({ "Content-Type": "application/json", Authorization: "Bearer tok" });
  });

  test("게시를 빠르게 두 번 눌러도 POST 하나", async () => {
    let resolvePost!: (v: unknown) => void;
    fetchMock.mockResolvedValueOnce(res(200, PLACES)).mockReturnValueOnce(new Promise((r) => (resolvePost = r)));
    await ready();
    const btn = submitBtn(); // 보내는 중엔 버튼 글자가 로딩으로 바뀌어 이름으로 못 찾음 — 같은 버튼을 두 번
    fireEvent.press(btn);
    fireEvent.press(btn);
    await act(async () => resolvePost(res(201, {})));
    await waitFor(() => expect(mockNav.navigate).toHaveBeenCalledWith("CommunityScreen", { fromCreate: true }));
    expect(postCalls()).toHaveLength(1);
  });

  test("실패 메시지가 영어면 기본 문구, 본문이 JSON이 아니어도 기본 문구", async () => {
    fetchMock
      .mockResolvedValueOnce(res(200, PLACES))
      .mockResolvedValueOnce(res(500, { message: "Internal Server Error" }))
      .mockResolvedValueOnce({ ok: false, status: 502, json: async () => { throw new SyntaxError("JSON Parse error"); } });
    await ready();
    fireEvent.press(submitBtn());
    await waitFor(() => expect(mockToast).toHaveBeenCalledWith("여행후기 게시에 실패했어요.", "error"));
    fireEvent.press(submitBtn());
    await waitFor(() => expect(mockToast).toHaveBeenCalledTimes(2));
    expect(mockToast).toHaveBeenLastCalledWith("여행후기 게시에 실패했어요.", "error");
    expect(postCalls()).toHaveLength(2);
  });

  test("실패 뒤 다시 누르면 다시 보내 성공", async () => {
    fetchMock
      .mockResolvedValueOnce(res(200, PLACES))
      .mockRejectedValueOnce(new TypeError("Network request failed"))
      .mockResolvedValueOnce(res(201, {}));
    await ready();
    fireEvent.press(submitBtn());
    await waitFor(() => expect(mockToast).toHaveBeenCalledWith("여행후기 게시에 실패했어요.", "error"));
    fireEvent.press(submitBtn());
    await waitFor(() => expect(mockToast).toHaveBeenCalledWith("여행후기가 등록됐어요.", "success"));
    expect(mockStale).toHaveBeenCalledTimes(1);
  });
});
