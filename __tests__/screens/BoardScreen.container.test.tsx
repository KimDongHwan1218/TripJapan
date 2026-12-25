// 게시판 container 직접 테스트(35차) — view는 props만 받아 두는 가짜로 바꾸고, "전체" 게시판 이름 바꾸기·
// 화면에 돌아올 때 fetchPostsIfNeeded·당겨서 새로고침·더 불러오기/다시 시도·글쓰기 게시판 기본값이 어떻게 넘어가는지 본다.
import React from "react";
import { render, act } from "@testing-library/react-native";

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
let mockParams: Record<string, unknown> = { board: { key: "free", label: "자유" } };
let mockFocus: (() => void) | null = null;
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    useNavigation: () => ({ navigate: mockNavigate, goBack: mockGoBack }),
    useRoute: () => ({ params: mockParams }),
    useFocusEffect: (cb: () => void) => {
      mockFocus = cb;
      R.useEffect(() => {
        cb();
      }, [cb]);
    },
  };
});

let mockLast: any = null;
jest.mock("@/screens/community/BoardScreen.view", () => ({
  __esModule: true,
  default: (props: any) => {
    mockLast = props;
    return null;
  },
}));

const mockCommunity = {
  getPosts: jest.fn((c: string) => [{ id: 1, category: c }]),
  isLoading: jest.fn(() => false),
  isLoadingMore: jest.fn(() => false),
  refreshPosts: jest.fn(),
  loadMorePosts: jest.fn(),
  fetchPostsIfNeeded: jest.fn(),
  getError: jest.fn(() => null as string | null),
  loadMoreFailed: jest.fn(() => false),
};
jest.mock("@/contexts/CommunityContext", () => ({ useCommunity: () => mockCommunity }));

import BoardScreenContainer from "@/screens/community/BoardScreen.container";

beforeEach(() => {
  jest.clearAllMocks();
  mockLast = null;
  mockFocus = null;
  mockParams = { board: { key: "free", label: "자유" } };
});

describe("BoardScreen.container", () => {
  test("게시판 key가 그대로 카테고리 — getPosts·isLoading·getError에 같은 이름", () => {
    render(<BoardScreenContainer />);
    expect(mockCommunity.getPosts).toHaveBeenCalledWith("free");
    expect(mockCommunity.isLoading).toHaveBeenCalledWith("free");
    expect(mockCommunity.getError).toHaveBeenCalledWith("free");
    expect(mockLast.posts).toEqual([{ id: 1, category: "free" }]);
    expect(mockLast.board).toEqual({ key: "free", label: "자유" });
  });

  test('board.key "all"이면 "전체" 목록을 씀', () => {
    mockParams = { board: { key: "all", label: "실시간" } };
    render(<BoardScreenContainer />);
    expect(mockCommunity.getPosts).toHaveBeenCalledWith("전체");
    expect(mockCommunity.fetchPostsIfNeeded).toHaveBeenCalledWith("전체");
  });

  test("처음 열 때 fetchPostsIfNeeded를 한 번 부름", () => {
    render(<BoardScreenContainer />);
    expect(mockCommunity.fetchPostsIfNeeded).toHaveBeenCalledTimes(1);
    expect(mockCommunity.fetchPostsIfNeeded).toHaveBeenCalledWith("free");
  });

  test("다시 돌아올 때(포커스) 최신 fetchPostsIfNeeded로 또 확인", () => {
    const { rerender } = render(<BoardScreenContainer />);
    const newer = jest.fn();
    const old = mockCommunity.fetchPostsIfNeeded;
    mockCommunity.fetchPostsIfNeeded = newer;
    rerender(<BoardScreenContainer />);
    act(() => mockFocus?.());
    expect(newer).toHaveBeenCalledWith("free");
    mockCommunity.fetchPostsIfNeeded = old;
  });

  test("로딩·더 불러오는 중·오류·더 불러오기 실패를 그대로 넘김", () => {
    mockCommunity.isLoading.mockReturnValueOnce(true);
    mockCommunity.isLoadingMore.mockReturnValueOnce(true);
    mockCommunity.getError.mockReturnValueOnce("서버 오류");
    mockCommunity.loadMoreFailed.mockReturnValueOnce(true);
    render(<BoardScreenContainer />);
    expect(mockLast.loading).toBe(true);
    expect(mockLast.loadingMore).toBe(true);
    expect(mockLast.error).toBe("서버 오류");
    expect(mockLast.loadMoreFailed).toBe(true);
    expect(mockLast.refreshing).toBe(false);
  });

  test("당겨서 새로고침 — 도는 동안 refreshing true, 끝나면 false", async () => {
    let resolve!: () => void;
    mockCommunity.refreshPosts.mockImplementationOnce(() => new Promise<void>((r) => (resolve = r)));
    render(<BoardScreenContainer />);
    let p!: Promise<void>;
    act(() => {
      p = mockLast.onRefresh();
    });
    expect(mockLast.refreshing).toBe(true);
    expect(mockCommunity.refreshPosts).toHaveBeenCalledWith("free");
    await act(async () => {
      resolve();
      await p;
    });
    expect(mockLast.refreshing).toBe(false);
  });

  test("끝까지 내리면 loadMorePosts(카테고리), 다시 시도는 강제(true)", () => {
    render(<BoardScreenContainer />);
    mockLast.onLoadMore();
    expect(mockCommunity.loadMorePosts).toHaveBeenLastCalledWith("free");
    mockLast.onRetryMore();
    expect(mockCommunity.loadMorePosts).toHaveBeenLastCalledWith("free", true);
  });

  test("글을 누르면 PostDetailScreen(postId)", () => {
    render(<BoardScreenContainer />);
    mockLast.onPressPost(42);
    expect(mockNavigate).toHaveBeenCalledWith("PostDetailScreen", { postId: 42 });
  });

  test("글쓰기 — 게시판 그대로, 전체 게시판에선 free", () => {
    render(<BoardScreenContainer />);
    mockLast.onPressCreate();
    expect(mockNavigate).toHaveBeenLastCalledWith("PostCreateScreen", { boardType: "free" });
    mockParams = { board: { key: "qna", label: "질문" } };
    render(<BoardScreenContainer />);
    mockLast.onPressCreate();
    expect(mockNavigate).toHaveBeenLastCalledWith("PostCreateScreen", { boardType: "qna" });
    mockParams = { board: { key: "all", label: "실시간" } };
    render(<BoardScreenContainer />);
    mockLast.onPressCreate();
    expect(mockNavigate).toHaveBeenLastCalledWith("PostCreateScreen", { boardType: "free" });
  });

  test("뒤로", () => {
    render(<BoardScreenContainer />);
    mockLast.onGoBack();
    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });
});
