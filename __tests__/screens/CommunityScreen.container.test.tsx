// 니루톡 첫 화면 container 직접 테스트(36차) — view는 props만 받아 두는 가짜로 바꾸고, 탭(질문 먼저·사진 탭은 "전체"),
// 첫 진입·포커스 때 받기(글 작성/수정 뒤 새로고침·setParams 지우기), 당겨서 새로고침 refreshing, 더 불러오기·다시 시도,
// 실패·로딩 값 전달, 이동(상세·작성자·게시판·검색·글쓰기 기본 게시판)이 어떻게 넘어가는지 본다.
// 진짜 CommunityProvider + fetch로 그리는 테스트는 CommunityScreen.test.tsx(6차)
import React from "react";
import { render, act } from "@testing-library/react-native";

const mockNavigate = jest.fn();
const mockSetParams = jest.fn();
let mockParams: Record<string, unknown> | undefined = undefined;
let mockFocus: (() => void) | null = null;
// 진짜 useNavigation처럼 같은 객체를 돌려줌(매번 새 객체면 navigation에 걸린 useCallback이 매번 새로 만들어짐)
const mockNavObj = { navigate: (...a: unknown[]) => mockNavigate(...a), goBack: jest.fn(), setParams: (...a: unknown[]) => mockSetParams(...a) };
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    useNavigation: () => mockNavObj,
    useRoute: () => ({ params: mockParams }),
    // 포커스 = 콜백이 바뀔 때마다 한 번(진짜와 같게 만들어진 뒤 실행). 테스트에서 mockFocus()로 '돌아옴'을 흉내
    useFocusEffect: (cb: () => void) => {
      mockFocus = cb;
      R.useEffect(() => {
        cb();
      }, [cb]);
    },
  };
});

let mockLast: any = null;
const mockScrollToOffset = jest.fn();
jest.mock("@/screens/community/CommunityScreen.view", () => {
  const R = jest.requireActual("react");
  return {
    __esModule: true,
    default: (props: any) => {
      mockLast = props;
      // flatListRef에 가짜 목록을 물려 탭 바꿀 때 맨 위로 올리는지 본다
      R.useImperativeHandle(props.flatListRef, () => ({ scrollToOffset: mockScrollToOffset }));
      return null;
    },
  };
});

let mockEvents: any[] = [];
jest.mock("@/screens/community/hooks/useEventBoards", () => ({ useEventBoards: () => mockEvents }));

type P = { id: number; category: string; image_urls?: string[] };
let mockStore: Record<string, P[]> = {};
const mockCommunity = {
  getPosts: jest.fn((c: string) => mockStore[c] ?? []),
  fetchPostsIfNeeded: jest.fn(),
  refreshPosts: jest.fn(() => Promise.resolve()),
  loadMorePosts: jest.fn(),
  isLoading: jest.fn((_c: string) => false),
  isLoadingMore: jest.fn((_c: string) => false),
  hasMore: jest.fn((_c: string) => true),
  getError: jest.fn((_c: string) => null as string | null),
  loadMoreFailed: jest.fn((_c: string) => false),
};
jest.mock("@/contexts/CommunityContext", () => ({ useCommunity: () => mockCommunity }));

import CommunityScreenContainer from "@/screens/community/CommunityScreen.container";

beforeEach(() => {
  jest.clearAllMocks();
  mockLast = null;
  mockFocus = null;
  mockParams = undefined;
  mockEvents = [];
  mockStore = {};
  mockCommunity.refreshPosts.mockImplementation(() => Promise.resolve());
  mockCommunity.hasMore.mockImplementation(() => true);
  mockCommunity.isLoading.mockImplementation(() => false);
  mockCommunity.isLoadingMore.mockImplementation(() => false);
  mockCommunity.getError.mockImplementation(() => null);
  mockCommunity.loadMoreFailed.mockImplementation(() => false);
});

const changeTab = async (t: string) => {
  await act(async () => mockLast.onChangeTab(t));
};

describe("CommunityScreen.container — 탭과 받기", () => {
  test("첫 탭은 질문(시안 C) — 질문 게시판을 받음", () => {
    render(<CommunityScreenContainer />);
    expect(mockLast.tab).toBe("question");
    expect(mockCommunity.fetchPostsIfNeeded).toHaveBeenCalledWith("question");
    expect(mockCommunity.getPosts).toHaveBeenCalledWith("question");
  });

  test("받아 둔 글이 없으면 첫 진입에 effect만 받음(포커스는 건너뜀) — 한 번", () => {
    render(<CommunityScreenContainer />);
    expect(mockCommunity.fetchPostsIfNeeded).toHaveBeenCalledTimes(1);
  });

  test("받아 둔 글이 있으면 포커스도 fetchPostsIfNeeded(옛것 표시 확인)", () => {
    mockStore = { question: [{ id: 1, category: "question" }] };
    render(<CommunityScreenContainer />);
    expect(mockCommunity.fetchPostsIfNeeded).toHaveBeenCalledTimes(2);
    expect(mockCommunity.fetchPostsIfNeeded.mock.calls.every(([c]) => c === "question")).toBe(true);
  });

  test("돌아올 때(포커스) 최신 함수로 다시 확인 — 처음 만든 콜백의 옛 함수가 아님", () => {
    mockStore = { question: [{ id: 1, category: "question" }] };
    const { rerender } = render(<CommunityScreenContainer />);
    const old = mockCommunity.fetchPostsIfNeeded;
    const newer = jest.fn();
    mockCommunity.fetchPostsIfNeeded = newer;
    try {
      rerender(<CommunityScreenContainer />);
      act(() => mockFocus!());
      expect(newer).toHaveBeenCalledWith("question");
    } finally {
      mockCommunity.fetchPostsIfNeeded = old;
    }
  });

  test("다른 게시판 탭으로 바꾸면 그 게시판을 받고 목록을 맨 위로", async () => {
    render(<CommunityScreenContainer />);
    await changeTab("food");
    expect(mockLast.tab).toBe("food");
    expect(mockCommunity.fetchPostsIfNeeded).toHaveBeenLastCalledWith("food");
    expect(mockScrollToOffset).toHaveBeenCalledWith({ offset: 0, animated: false });
  });

  test('사진 탭은 "전체" 목록을 받음', async () => {
    render(<CommunityScreenContainer />);
    await changeTab("photo");
    expect(mockCommunity.fetchPostsIfNeeded).toHaveBeenLastCalledWith("전체");
    expect(mockCommunity.isLoading).toHaveBeenLastCalledWith("전체");
  });

  test("사진 탭은 사진 있는 글만 넘김(빈 배열·없음은 뺌)", async () => {
    mockStore = {
      전체: [
        { id: 1, category: "free", image_urls: ["a.jpg"] },
        { id: 2, category: "free", image_urls: [] },
        { id: 3, category: "question" },
        { id: 4, category: "food", image_urls: ["b.jpg", "c.jpg"] },
      ],
    };
    render(<CommunityScreenContainer />);
    await changeTab("photo");
    expect(mockLast.posts.map((p: P) => p.id)).toEqual([1, 4]);
  });

  test("게시판 탭은 사진 유무와 상관없이 그 게시판 글 전부", () => {
    mockStore = { question: [{ id: 1, category: "question" }, { id: 2, category: "question", image_urls: ["x"] }] };
    render(<CommunityScreenContainer />);
    expect(mockLast.posts.map((p: P) => p.id)).toEqual([1, 2]);
  });

  test("같은 탭을 다시 눌러도 다시 받지 않음(맨 위로만)", async () => {
    render(<CommunityScreenContainer />);
    const before = mockCommunity.fetchPostsIfNeeded.mock.calls.length;
    await changeTab("question");
    expect(mockCommunity.fetchPostsIfNeeded.mock.calls.length).toBe(before);
    expect(mockScrollToOffset).toHaveBeenCalledTimes(1);
  });
});

describe("CommunityScreen.container — 글 작성·수정 뒤 돌아옴", () => {
  test("fromCreate면 '전체'와 지금 게시판을 새로 받고 params를 지움", () => {
    mockParams = { fromCreate: true };
    render(<CommunityScreenContainer />);
    expect(mockCommunity.refreshPosts).toHaveBeenCalledWith("전체");
    expect(mockCommunity.refreshPosts).toHaveBeenCalledWith("question");
    expect(mockSetParams).toHaveBeenCalledWith({ fromCreate: undefined, fromEdit: undefined });
  });

  test("fromEdit도 같게 새로 받음", () => {
    mockParams = { fromEdit: true };
    render(<CommunityScreenContainer />);
    expect(mockCommunity.refreshPosts).toHaveBeenCalledTimes(2);
    expect(mockSetParams).toHaveBeenCalledTimes(1);
  });

  test("사진 탭에서 돌아오면 '전체'만 한 번 새로 받음(같은 목록 두 번 받지 않음)", async () => {
    const { rerender } = render(<CommunityScreenContainer />);
    await changeTab("photo");
    mockCommunity.refreshPosts.mockClear();
    // params가 바뀌면 포커스 콜백이 새로 만들어져 다시 돎(진짜 화면에서 돌아올 때와 같은 경로)
    mockParams = { fromCreate: true };
    rerender(<CommunityScreenContainer />);
    expect(mockCommunity.refreshPosts).toHaveBeenCalledTimes(1);
    expect(mockCommunity.refreshPosts).toHaveBeenCalledWith("전체");
  });

  test("params 없이 돌아오면 새로고침 없음·setParams 없음", () => {
    render(<CommunityScreenContainer />);
    expect(mockCommunity.refreshPosts).not.toHaveBeenCalled();
    expect(mockSetParams).not.toHaveBeenCalled();
  });
});

describe("CommunityScreen.container — 상태 값 전달", () => {
  test("받는 중이면 loading=true", () => {
    mockCommunity.isLoading.mockImplementation((c) => c === "question");
    render(<CommunityScreenContainer />);
    expect(mockLast.loading).toBe(true);
  });

  test.each(["게시글을 불러오지 못했어요.", null])("실패 문구 %p를 그대로 error로", (err) => {
    mockCommunity.getError.mockImplementation(() => err);
    render(<CommunityScreenContainer />);
    expect(mockLast.error).toBe(err);
  });

  test("다음 쪽 받는 중·다음 쪽 실패 표시", () => {
    mockCommunity.isLoadingMore.mockImplementation(() => true);
    mockCommunity.loadMoreFailed.mockImplementation(() => true);
    render(<CommunityScreenContainer />);
    expect(mockLast.loadingMore).toBe(true);
    expect(mockLast.loadMoreFailed).toBe(true);
  });

  test("이벤트 게시판 목록을 그대로 넘김", () => {
    mockEvents = [{ key: "event_1", title: "겨울 사진전" }];
    render(<CommunityScreenContainer />);
    expect(mockLast.events).toBe(mockEvents);
  });
});

describe("CommunityScreen.container — 새로고침·더 불러오기", () => {
  test("당겨서 새로고침: 받는 동안 refreshing=true, 끝나면 false", async () => {
    let done!: () => void;
    mockCommunity.refreshPosts.mockImplementation(() => new Promise<void>((r) => (done = r)));
    render(<CommunityScreenContainer />);
    let p!: Promise<void>;
    act(() => {
      p = mockLast.onRefresh();
    });
    expect(mockLast.refreshing).toBe(true);
    expect(mockCommunity.refreshPosts).toHaveBeenCalledWith("question");
    await act(async () => {
      done();
      await p;
    });
    expect(mockLast.refreshing).toBe(false);
  });

  test("사진 탭에서 새로고침하면 '전체'", async () => {
    render(<CommunityScreenContainer />);
    await changeTab("photo");
    await act(async () => mockLast.onRefresh());
    expect(mockCommunity.refreshPosts).toHaveBeenLastCalledWith("전체");
  });

  test("목록 끝: 더 있으면 loadMorePosts(게시판)", () => {
    render(<CommunityScreenContainer />);
    mockLast.onLoadMore();
    expect(mockCommunity.loadMorePosts).toHaveBeenCalledWith("question");
  });

  test("목록 끝: 더 없으면 안 부름", () => {
    mockCommunity.hasMore.mockImplementation(() => false);
    render(<CommunityScreenContainer />);
    mockLast.onLoadMore();
    expect(mockCommunity.loadMorePosts).not.toHaveBeenCalled();
  });

  test("끝 '다시 시도'는 retry=true로(닫힌 hasMore를 다시 엶)", () => {
    mockCommunity.hasMore.mockImplementation(() => false);
    render(<CommunityScreenContainer />);
    mockLast.onRetryMore();
    expect(mockCommunity.loadMorePosts).toHaveBeenCalledWith("question", true);
  });
});

describe("CommunityScreen.container — 이동", () => {
  test("글 → 상세(postId)", () => {
    render(<CommunityScreenContainer />);
    mockLast.onPressPost(42);
    expect(mockNavigate).toHaveBeenCalledWith("PostDetailScreen", { postId: 42 });
  });

  test("글 열기 함수는 다시 그려도 같은 함수(사진 탭 memo 유지)", () => {
    const { rerender } = render(<CommunityScreenContainer />);
    const first = mockLast.onPressPost;
    rerender(<CommunityScreenContainer />);
    expect(mockLast.onPressPost).toBe(first);
  });

  test("작성자 → 프로필(userId)", () => {
    render(<CommunityScreenContainer />);
    mockLast.onPressAuthor(7);
    expect(mockNavigate).toHaveBeenCalledWith("ProfileScreen", { userId: 7 });
  });

  test("게시판(이벤트) → BoardScreen에 board 그대로", () => {
    render(<CommunityScreenContainer />);
    const board = { key: "event_1", label: "겨울 사진전", event: { description: null, endsAt: null, requireImage: true } };
    mockLast.onPressBoard(board);
    expect(mockNavigate).toHaveBeenCalledWith("BoardScreen", { board });
  });

  test("검색 → PostSearchScreen", () => {
    render(<CommunityScreenContainer />);
    mockLast.onPressSearch();
    expect(mockNavigate).toHaveBeenCalledWith("PostSearchScreen");
  });

  test("글쓰기: 게시판 탭이면 그 게시판", async () => {
    render(<CommunityScreenContainer />);
    await changeTab("shopping");
    mockLast.onPressWrite();
    expect(mockNavigate).toHaveBeenCalledWith("PostCreateScreen", { boardType: "shopping" });
  });

  test("글쓰기: 사진 탭이면 질문 게시판이 기본", async () => {
    render(<CommunityScreenContainer />);
    await changeTab("photo");
    mockLast.onPressWrite();
    expect(mockNavigate).toHaveBeenCalledWith("PostCreateScreen", { boardType: "question" });
  });
});
