// 글쓰기(PostCreateScreen) — container + usePostCreate를 fetch 목으로 통째로: 제목·본문이 비면 [올리기] 막힘,
// 올리면 토큰 붙여 POST → 성공 토스트 + 목록 stale + 니루톡으로, 500이면 알림(서버 message)·화면 그대로, 401이면 토큰 갱신 후 다시 보냄,
// 고치기는 PATCH·게시판 고정, 이벤트 글도 게시판 고정, 쓴 게 있을 때 '후기' 칩은 한 번 물음, 취소는 goBack. 화면에 가나 없음.
// 2026-12-24 오토파일럿(tests-screens-8). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { Alert } from "react-native";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import PostCreateScreen from "@/screens/community/PostCreateScreen";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
let mockParams: Record<string, unknown> = {};
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockParams }),
}));
const mockRefresh = jest.fn();
jest.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { id: "5" }, accessToken: "old-token", refreshAccessToken: mockRefresh }),
}));
const mockToast = jest.fn();
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockToast }) }));
const mockStale = jest.fn();
jest.mock("@/contexts/CommunityContext", () => ({ useCommunity: () => ({ markAllStale: mockStale }) }));
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn(), MediaTypeOptions: { Images: "Images" } }));
// '후기' 칩이 바꾸는 여행후기 화면은 따로 — 여기선 바뀌었는지만
jest.mock("@/screens/community/TripReviewComposeScreen", () => {
  const { Text } = jest.requireActual("react-native");
  return () => <Text>여행후기 작성 화면</Text>;
});

const KANA = /[\u3040-\u30ff]/;
const res = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body });
const fetchMock = jest.fn();
let alertSpy: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  mockParams = { boardType: "food" };
});
afterEach(() => alertSpy.mockRestore());

const fill = () => {
  fireEvent.changeText(screen.getByPlaceholderText("제목"), "  오사카 라멘  ");
  fireEvent.changeText(screen.getByPlaceholderText("여행 이야기나 궁금한 것을 적어 주세요"), "도톤보리 근처 추천해요");
};
const submitDisabled = () => {
  // Button은 disabled를 접근성 상태로 내보냄
  const btn = screen.getByRole("button", { name: "올리기" });
  return !!btn.props.accessibilityState?.disabled;
};

describe("PostCreateScreen", () => {
  test("제목·본문이 비면 올리기 막힘, 가나 없음, 취소는 goBack", () => {
    render(<PostCreateScreen />);
    expect(screen.getByText("글쓰기")).toBeTruthy();
    expect(screen.getByText("0/10")).toBeTruthy();
    expect(submitDisabled()).toBe(true);
    // 제목 글자 수는 쓰기 시작해야 보임(n/60)
    expect(screen.queryByText(/\/60$/)).toBeNull();
    fireEvent.changeText(screen.getByPlaceholderText("제목"), "제목만");
    expect(screen.getByText("3/60")).toBeTruthy();
    expect(submitDisabled()).toBe(true);
    expect(screen.queryAllByText(KANA)).toHaveLength(0);
    fireEvent.press(screen.getByLabelText("취소"));
    expect(mockNav.goBack).toHaveBeenCalled();
  });

  test("올리기 → 토큰 붙여 POST(앞뒤 공백 정리) → 토스트·stale·니루톡으로", async () => {
    render(<PostCreateScreen />);
    fill();
    expect(submitDisabled()).toBe(false);
    fetchMock.mockResolvedValueOnce(res(201, { id: 9, title: "오사카 라멘" }));
    fireEvent.press(screen.getByText("올리기"));
    await waitFor(() => expect(mockNav.navigate).toHaveBeenCalledWith("CommunityScreen", { newPost: { id: 9, title: "오사카 라멘" }, fromCreate: true }));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.test/community/posts");
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer old-token");
    expect(JSON.parse(init.body)).toEqual({ user_id: 5, category: "food", title: "오사카 라멘", content: "도톤보리 근처 추천해요", image_urls: [] });
    expect(mockStale).toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith("게시글이 등록됐어요.", "success");
  });

  test("500이면 서버 message로 알림, 이동·토스트 없음", async () => {
    render(<PostCreateScreen />);
    fill();
    fetchMock.mockResolvedValueOnce(res(500, { message: "잠시 후 다시 시도해 주세요." }));
    fireEvent.press(screen.getByText("올리기"));
    await waitFor(() => expect(alertSpy).toHaveBeenCalled());
    expect(alertSpy.mock.calls[0][0]).toBe("글을 올리지 못했어요");
    expect(mockNav.navigate).not.toHaveBeenCalled();
    expect(mockToast).not.toHaveBeenCalled();
    // 제목·본문은 그대로 남아 다시 누를 수 있음
    expect(screen.getByDisplayValue("도톤보리 근처 추천해요")).toBeTruthy();
    await waitFor(() => expect(submitDisabled()).toBe(false));
  });

  test("401이면 토큰을 한 번 갱신해 새 토큰으로 다시 보냄", async () => {
    mockRefresh.mockResolvedValueOnce("new-token");
    render(<PostCreateScreen />);
    fill();
    fetchMock.mockResolvedValueOnce(res(401, { message: "만료" })).mockResolvedValueOnce(res(201, { id: 10 }));
    fireEvent.press(screen.getByText("올리기"));
    await waitFor(() => expect(mockNav.navigate).toHaveBeenCalled());
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe("Bearer new-token");
    expect(alertSpy).not.toHaveBeenCalled();
  });

  test("고치기: 게시판 고정·PATCH → 토스트 후 goBack", async () => {
    mockParams = { boardType: "food", editPost: { id: 3, title: "옛 제목", content: "옛 본문", image_urls: [] } };
    render(<PostCreateScreen />);
    expect(screen.getByText("글 고치기")).toBeTruthy();
    expect(screen.getByText("맛집 추천")).toBeTruthy(); // 고정 표시는 긴 이름
    expect(screen.queryByText("후기")).toBeNull(); // 칩 없음
    fetchMock.mockResolvedValueOnce(res(200, { id: 3 }));
    fireEvent.press(screen.getByText("고친 내용 저장"));
    await waitFor(() => expect(mockNav.goBack).toHaveBeenCalled());
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/community/posts/3");
    expect(fetchMock.mock.calls[0][1].method).toBe("PATCH");
    expect(mockToast).toHaveBeenCalledWith("게시글이 수정됐어요.", "success");
  });

  test("이벤트 글은 게시판 칩 없이 고정", () => {
    mockParams = { boardType: "event_snow" };
    render(<PostCreateScreen />);
    expect(screen.queryByText("자유")).toBeNull();
    expect(screen.queryByText("질문")).toBeNull();
  });

  test("'후기' 칩: 비어 있으면 바로 여행후기 화면, 쓴 게 있으면 먼저 물음", () => {
    const { unmount } = render(<PostCreateScreen />);
    fill();
    fireEvent.press(screen.getByText("후기"));
    expect(alertSpy.mock.calls[0][0]).toBe("여행후기로 바꿀까요?");
    expect(screen.queryByText("여행후기 작성 화면")).toBeNull();
    unmount();

    render(<PostCreateScreen />);
    fireEvent.press(screen.getByText("후기"));
    expect(screen.getByText("여행후기 작성 화면")).toBeTruthy();
  });
});
