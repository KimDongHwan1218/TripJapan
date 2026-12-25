// 니루톡 글 상세 — view(받는 중·실패·다시 시도·실패 땐 댓글 입력·더보기 숨김)와 container(fetch 목: 글 API가 401·500이면 실패 화면,
// 다시 시도하면 다시 받아 글을 그림 / 댓글만 실패하면 글은 보여 줌). 2026-12-24 오토파일럿, 공통 목은 jest.setup.tsx
import React from "react";
import { Alert } from "react-native";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";
import PostDetailView, { type PostType } from "@/screens/community/redesign/TaviTalkPostDetailView";
import PostDetailContainer from "@/screens/community/redesign/TaviTalkPostDetailContainer";
import AsyncStorage from "@react-native-async-storage/async-storage";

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

const post: PostType = { id: 42, user_id: 2, title: "오사카 3박 후기", content: "도톤보리 최고", category: "free", nickname: "여행자" };
const viewBase = {
  post: null as PostType | null,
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
  test("글쓴이 사진이 실패해도 주소가 바뀌면 새 사진을 다시 그림(예전엔 회색 원에 머묾)", () => {
    const { Image } = require("react-native");
    const a = { ...post, profile_image_url: "https://img.test/a.jpg" };
    const view = render(<PostDetailView {...viewBase} post={a} />);
    const first = view.UNSAFE_getAllByType(Image).find((i: any) => i.props.source?.uri === "https://img.test/a.jpg");
    expect(first).toBeTruthy();
    act(() => first!.props.onError());
    expect(view.UNSAFE_queryAllByType(Image).some((i: any) => i.props.source?.uri === "https://img.test/a.jpg")).toBe(false);
    view.rerender(<PostDetailView {...viewBase} post={{ ...a, profile_image_url: "https://img.test/b.jpg" }} />);
    expect(view.UNSAFE_getAllByType(Image).some((i: any) => i.props.source?.uri === "https://img.test/b.jpg")).toBe(true);
  });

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

  // 좋아요 수·내 좋아요 여부(likes-count)에 토큰을 붙임 — 서버가 user_id 쿼리만 믿어 로그인 없이 남의 좋아요 여부가 보였음.
  // user_id는 서버가 토큰 기준으로 바뀌기 전까지(서버 결재 #502) 같이 보냄
  const likesCall = () => fetchMock.mock.calls.find(([u]) => String(u).includes("/likes-count"));

  test("로그인했으면 likes-count에 Bearer 토큰과 user_id를 같이 보냄", async () => {
    await AsyncStorage.setItem("accessToken", "saved-tok");
    render(<PostDetailContainer />);
    expect(await screen.findByText("오사카 3박 후기")).toBeTruthy();
    await waitFor(() => expect(likesCall()).toBeTruthy());
    const [url, init] = likesCall()!;
    expect(url).toBe("https://api.test/community/posts/42/likes-count?user_id=1");
    expect((init as RequestInit).headers).toEqual(expect.objectContaining({ Authorization: "Bearer saved-tok" }));
    await AsyncStorage.removeItem("accessToken");
  });

  test("저장된 토큰이 없으면 likes-count에 Authorization을 안 붙임", async () => {
    await AsyncStorage.removeItem("accessToken");
    render(<PostDetailContainer />);
    expect(await screen.findByText("오사카 3박 후기")).toBeTruthy();
    await waitFor(() => expect(likesCall()).toBeTruthy());
    const headers = ((likesCall()![1] ?? {}) as RequestInit).headers as Record<string, string> | undefined;
    expect(headers?.Authorization).toBeUndefined();
  });
});
