// 게시판 container(BoardScreen.container) — useCommunity 목 + view 목(넘긴 props를 잡음)으로:
// 'all' 게시판은 '전체'로 받기, 포커스마다 fetchPostsIfNeeded, 당겨서 새로고침 중 refreshing, 더 보기·다시 시도(force),
// 글쓰기는 게시판 종류(all이면 free), 오류·로딩 값을 그대로 넘김. 2026-12-25 오토파일럿(tests-screens-45)
import React from "react";
import { render, act } from "@testing-library/react-native";
import BoardScreenContainer from "@/screens/community/BoardScreen.container";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
let mockParams: Record<string, unknown> = {};
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    useNavigation: () => mockNav,
    useRoute: () => ({ params: mockParams }),
    useFocusEffect: (cb: () => void) => R.useEffect(cb, [cb]),
  };
});

const mockCommunity = {
  getPosts: jest.fn((_c: string) => [] as unknown[]),
  isLoading: jest.fn((_c: string) => false),
  isLoadingMore: jest.fn((_c: string) => false),
  refreshPosts: jest.fn(async (_c: string) => {}),
  loadMorePosts: jest.fn(),
  fetchPostsIfNeeded: jest.fn(),
  getError: jest.fn((_c: string) => null as string | null),
  loadMoreFailed: jest.fn((_c: string) => false),
};
jest.mock("@/contexts/CommunityContext", () => ({ useCommunity: () => mockCommunity }));

let mockProps: any = null;
jest.mock("@/screens/community/BoardScreen.view", () => ({
  __esModule: true,
  default: (p: any) => {
    mockProps = p;
    return null;
  },
}));

const free = { key: "free", label: "자유" };
beforeEach(() => {
  jest.clearAllMocks();
  mockProps = null;
  mockParams = { board: free };
});

test("게시판 key로 받고(포커스 때 fetchPostsIfNeeded), 그 게시판의 글·로딩·오류를 그대로 넘김", () => {
  const posts = [{ id: 1 }];
  mockCommunity.getPosts.mockReturnValue(posts);
  mockCommunity.isLoading.mockReturnValue(true);
  mockCommunity.getError.mockReturnValue("게시글을 불러오지 못했어요");
  render(<BoardScreenContainer />);
  expect(mockCommunity.fetchPostsIfNeeded).toHaveBeenCalledWith("free");
  expect(mockCommunity.getPosts).toHaveBeenCalledWith("free");
  expect(mockProps.posts).toBe(posts);
  expect(mockProps.loading).toBe(true);
  expect(mockProps.error).toBe("게시글을 불러오지 못했어요");
  expect(mockProps.board).toBe(free);
});

test("'all' 게시판은 '전체' 카테고리로 받음", () => {
  mockParams = { board: { key: "all", label: "실시간" } };
  render(<BoardScreenContainer />);
  expect(mockCommunity.fetchPostsIfNeeded).toHaveBeenCalledWith("전체");
  expect(mockCommunity.isLoadingMore).toHaveBeenCalledWith("전체");
});

test("당겨서 새로고침: 받는 동안 refreshing=true, 끝나면 false", async () => {
  let resolve!: () => void;
  mockCommunity.refreshPosts.mockImplementationOnce(() => new Promise<void>((r) => (resolve = r)));
  render(<BoardScreenContainer />);
  expect(mockProps.refreshing).toBe(false);
  let done!: Promise<void>;
  act(() => {
    done = mockProps.onRefresh();
  });
  expect(mockProps.refreshing).toBe(true);
  expect(mockCommunity.refreshPosts).toHaveBeenCalledWith("free");
  await act(async () => {
    resolve();
    await done;
  });
  expect(mockProps.refreshing).toBe(false);
});

// 의심점: refreshPosts가 throw하면 setRefreshing(false)를 못 해 스피너가 남음(try/finally 없음) — 현재 동작
test("새로고침이 실패(throw)하면 refreshing이 true로 남음(현재 동작)", async () => {
  mockCommunity.refreshPosts.mockImplementationOnce(async () => {
    throw new Error("HTTP 500");
  });
  render(<BoardScreenContainer />);
  await act(async () => {
    await mockProps.onRefresh().catch(() => {});
  });
  expect(mockProps.refreshing).toBe(true);
});

test("더 보기는 그냥, 더 보기 실패 뒤 다시 시도는 force=true", () => {
  mockCommunity.loadMoreFailed.mockReturnValue(true);
  render(<BoardScreenContainer />);
  expect(mockProps.loadMoreFailed).toBe(true);
  mockProps.onLoadMore();
  expect(mockCommunity.loadMorePosts).toHaveBeenLastCalledWith("free");
  mockProps.onRetryMore();
  expect(mockCommunity.loadMorePosts).toHaveBeenLastCalledWith("free", true);
});

test("글쓰기: 게시판 종류 그대로, 'all'이면 free", () => {
  const { unmount } = render(<BoardScreenContainer />);
  mockProps.onPressCreate();
  expect(mockNav.navigate).toHaveBeenLastCalledWith("PostCreateScreen", { boardType: "free" });
  unmount();
  mockParams = { board: { key: "review", label: "후기" } };
  render(<BoardScreenContainer />);
  mockProps.onPressCreate();
  expect(mockNav.navigate).toHaveBeenLastCalledWith("PostCreateScreen", { boardType: "review" });
  mockParams = { board: { key: "all", label: "실시간" } };
});

test("'all'에서 글쓰기는 자유 게시판, 글 누르면 상세, 뒤로는 goBack", () => {
  mockParams = { board: { key: "all", label: "실시간" } };
  render(<BoardScreenContainer />);
  mockProps.onPressCreate();
  expect(mockNav.navigate).toHaveBeenLastCalledWith("PostCreateScreen", { boardType: "free" });
  mockProps.onPressPost(42);
  expect(mockNav.navigate).toHaveBeenLastCalledWith("PostDetailScreen", { postId: 42 });
  mockProps.onGoBack();
  expect(mockNav.goBack).toHaveBeenCalledTimes(1);
});
