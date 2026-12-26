// 니루톡 글 상세 — view(받는 중·실패·다시 시도·실패 땐 댓글 입력·더보기 숨김)와 container(fetch 목: 글 API가 401·500이면 실패 화면,
// 다시 시도하면 다시 받아 글을 그림 / 댓글만 실패하면 글은 보여 줌). 2026-12-24 오토파일럿, 공통 목은 jest.setup.tsx
import React from "react";
import { Alert } from "react-native";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";
import PostDetailView from "@/screens/community/redesign/TaviTalkPostDetailView";
import type { PostDetail } from "@/contexts/CommunityContext";
import PostDetailContainer from "@/screens/community/redesign/TaviTalkPostDetailContainer";

const mockNav = { goBack: jest.fn(), navigate: jest.fn(), addListener: jest.fn(() => () => {}) };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: { postId: 42 } }),
}));
jest.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { id: 1 }, accessToken: "tok", refreshAccessToken: jest.fn() }),
}));
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: jest.fn() }) }));
// 목록에서 받은 글이 없음(seed 없음) → 처음엔 로딩부터
jest.mock("@/contexts/CommunityContext", () => ({
  useCommunity: () => ({ findPost: () => undefined, patchPostCounts: () => {}, removePost: () => {} }),
}));

const post: PostDetail = { id: 42, user_id: 2, title: "오사카 3박 후기", content: "도톤보리 최고", category: "free", nickname: "여행자" };
const viewBase = {
  post: null as PostDetail | null,
  images: [] as string[],
  comments: [],
  likesCount: null,
  liked: false,
  commentsLoaded: false,
  loading: false,
  onRetry: jest.fn(),
  isMyPost: false,
  input: "",
  submittingComment: false,
  onInputChange: jest.fn(),
  onSubmitComment: jest.fn(),
  onToggleLike: jest.fn(),
  onGoBack: jest.fn(),
  onEdit: jest.fn(),
  onDelete: jest.fn(),
  onDeleteComment: jest.fn(),
  onReport: jest.fn(),
};

beforeEach(() => jest.clearAllMocks());

describe("TaviTalkPostDetailView", () => {
  test("받는 중이면 로딩 표시, 실패 문구·더보기 없음", () => {
    render(<PostDetailView {...viewBase} loading />);
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    expect(screen.queryByText("글을 불러오지 못했어요")).toBeNull();
    expect(screen.queryByLabelText("신고")).toBeNull();
  });

  test("실패면 안내 + '다시 시도'가 onRetry, 댓글 입력칸은 숨김", () => {
    render(<PostDetailView {...viewBase} />);
    expect(screen.getByText("글을 불러오지 못했어요")).toBeTruthy();
    expect(screen.queryByPlaceholderText("댓글 달기")).toBeNull();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(viewBase.onRetry).toHaveBeenCalledTimes(1);
  });

  test("글이 있으면 제목·본문을 그림", () => {
    render(<PostDetailView {...viewBase} post={post} commentsLoaded />);
    expect(screen.getByText("오사카 3박 후기")).toBeTruthy();
    expect(screen.getByText("도톤보리 최고")).toBeTruthy();
    expect(screen.queryByText("글을 불러오지 못했어요")).toBeNull();
  });
});

describe("TaviTalkPostDetailContainer (fetch 목)", () => {
  const json = (status: number, body: unknown) =>
    Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
  let fetchMock: jest.Mock;
  let postStatus = 200;
  let commentStatus = 200;
  beforeEach(() => {
    postStatus = 200;
    commentStatus = 200;
    fetchMock = jest.fn((url: string) => {
      if (url.endsWith("/view")) return json(200, {});
      if (url.endsWith("/comments")) return json(commentStatus, commentStatus === 200 ? [] : null);
      if (url.includes("/likes-count")) return json(200, { count: 3, liked: false });
      return json(postStatus, postStatus === 200 ? post : { error: "x" });
    });
    global.fetch = fetchMock as unknown as typeof fetch;
    jest.spyOn(console, "error").mockImplementation(() => {});
    jest.spyOn(Alert, "alert").mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  test.each([401, 500])("글 API가 %i이면 실패 화면, 다시 시도하면 다시 받아 글을 그림", async (status) => {
    postStatus = status;
    render(<PostDetailContainer />);
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    expect(await screen.findByText("글을 불러오지 못했어요")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/community/posts/42", expect.anything());

    postStatus = 200;
    await act(async () => fireEvent.press(screen.getByText("다시 시도")));
    expect(await screen.findByText("오사카 3박 후기")).toBeTruthy();
    expect(fetchMock.mock.calls.filter(([u]) => String(u) === "https://api.test/community/posts/42")).toHaveLength(2);
  });

  test("댓글만 500이면 글은 보여 주고 오류 창은 안 띄움", async () => {
    commentStatus = 500;
    render(<PostDetailContainer />);
    expect(await screen.findByText("오사카 3박 후기")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText("글을 불러오지 못했어요")).toBeNull());
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  // 코드 리뷰 6번: 예전엔 댓글 한 글자마다 focus 구독을 다시 붙였고, 프로필·사진 보기에서 돌아와도 글을 다시 받았음
  test("댓글을 쳐도 focus 구독은 한 번, 1분 안에 돌아오면 다시 안 받고 1분 지나면 다시 받음", async () => {
    render(<PostDetailContainer />);
    expect(await screen.findByText("오사카 3박 후기")).toBeTruthy();
    fireEvent.changeText(screen.getByPlaceholderText("댓글 달기"), "좋");
    fireEvent.changeText(screen.getByPlaceholderText("댓글 달기"), "좋아요");
    expect(mockNav.addListener).toHaveBeenCalledTimes(1);

    const onFocus = (mockNav.addListener.mock.calls as unknown as [string, () => void][])[0][1];
    const postCalls = () => fetchMock.mock.calls.filter(([u]) => String(u) === "https://api.test/community/posts/42").length;
    await act(async () => onFocus()); // 첫 진입
    await act(async () => onFocus()); // 프로필에서 바로 돌아옴
    expect(postCalls()).toBe(1);

    const now = Date.now();
    jest.spyOn(Date, "now").mockReturnValue(now + 61_000);
    await act(async () => onFocus());
    expect(postCalls()).toBe(2);
  });
});
