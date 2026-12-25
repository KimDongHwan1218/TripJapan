// 화면 테스트 57차 — 내가 쓴 글 훅(useMyPosts: 쪽 넘기기·남의 글 거르기·중복·401/500)과 컨테이너(두 번째 포커스부터 새로고침),
// 게시판 컨테이너(BoardScreen: 게시판 이름·전체·글쓰기 대상), 애니 작품 목록 훅(useAnimeTitles: 500·401·배열 아님·skip),
// 최근 본 곳(RecentPlaces: 없으면 안 그림). fetch 목. 2026-12-25 오토파일럿(tests-screens-57)
import React from "react";
import { render, renderHook, screen, fireEvent, waitFor, act } from "@testing-library/react-native";

// 내비게이션 — useFocusEffect는 콜백을 기억해 두고 테스트에서 포커스를 흉내 냄
const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
let mockParams: any = {};
let mockFocus: (() => void) | null = null;
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    useNavigation: () => ({ navigate: mockNavigate, goBack: mockGoBack }),
    useRoute: () => ({ params: mockParams }),
    useFocusEffect: (cb: () => void) => {
      mockFocus = cb;
      R.useEffect(() => cb(), [cb]);
    },
  };
});
let mockUser: any = { id: "u1" };
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock("@/hooks/useReturnToTab", () => ({ useReturnToTab: () => null }));

const mockCommunity: any = {};
jest.mock("@/contexts/CommunityContext", () => ({ useCommunity: () => mockCommunity }));
// 게시판 view는 받은 props만 보면 되니 가짜로
const mockBoardProps: any[] = [];
jest.mock("@/screens/community/BoardScreen.view", () => (p: any) => {
  mockBoardProps.push(p);
  return null;
});

let mockRecent: any[] = [];
const mockClear = jest.fn();
jest.mock("@/hooks/useRecentPlaces", () => ({ useRecentPlaces: () => ({ recent: mockRecent, clear: mockClear }) }));

import { useMyPosts } from "@/screens/community/hooks/useMyPosts";
import MyPostsScreenContainer from "@/screens/community/MyPostsScreen.container";
import BoardScreenContainer from "@/screens/community/BoardScreen.container";
import { useAnimeTitles } from "@/screens/search/hooks/useAnimeTitles";
import { invalidateCachedQuery } from "@/hooks/useCachedQuery";
import RecentPlaces from "@/screens/search/components/RecentPlaces";

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as Response;
const fail = (status: number) => ({ ok: false, status, json: async () => ({ error: "x" }) }) as Response;
const post = (id: number, user_id: string | number = "u1") => ({ id, user_id, title: `글${id}`, content: "", category: "free", created_at: "2026-12-01T00:00:00Z" });

let fetchMock: jest.Mock;
beforeEach(() => {
  fetchMock = jest.fn();
  (global as any).fetch = fetchMock;
  mockNavigate.mockReset();
  mockGoBack.mockReset();
  mockUser = { id: "u1" };
  mockFocus = null;
});

describe("useMyPosts", () => {
  it("userId가 없으면 받지 않음", () => {
    const { result } = renderHook(() => useMyPosts(undefined));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.loading).toBe(false);
  });

  it("200 — 남의 글은 거르고 likes_count → likesCount", async () => {
    fetchMock.mockResolvedValue(ok([{ ...post(1), likes_count: 3 }, post(2, "u2"), post(3, 1)]));
    const { result } = renderHook(() => useMyPosts("u1"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.posts.map((p) => p.id)).toEqual([1]);
    expect(result.current.posts[0].likesCount).toBe(3);
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/community/posts?user_id=u1&limit=100&offset=0");
  });

  it("숫자 user_id도 문자열로 비교", async () => {
    fetchMock.mockResolvedValue(ok([post(1, 42)]));
    const { result } = renderHook(() => useMyPosts("42"));
    await waitFor(() => expect(result.current.posts).toHaveLength(1));
  });

  it("100개 꽉 찬 쪽이면 다음 쪽까지, 쪽 경계 중복 글은 한 번만", async () => {
    const first = Array.from({ length: 100 }, (_, i) => post(i + 1));
    fetchMock.mockResolvedValueOnce(ok(first)).mockResolvedValueOnce(ok([post(100), post(101)]));
    const { result } = renderHook(() => useMyPosts("u1"));
    await waitFor(() => expect(result.current.posts).toHaveLength(101));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toContain("offset=100");
  });

  it("배열이 아닌 응답이면 거기서 멈추고 빈 목록(오류 아님)", async () => {
    fetchMock.mockResolvedValue(ok({ posts: [] }));
    const { result } = renderHook(() => useMyPosts("u1"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.posts).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it.each([401, 500])("%i이면 오류 문구, 다시 시도(refresh)로 회복", async (status) => {
    fetchMock.mockResolvedValueOnce(fail(status));
    const { result } = renderHook(() => useMyPosts("u1"));
    await waitFor(() => expect(result.current.error).toBe("게시글을 불러오지 못했어요."));
    expect(result.current.loading).toBe(false);
    fetchMock.mockResolvedValueOnce(ok([post(5)]));
    await act(async () => {
      await result.current.refresh();
    });
    expect(result.current.error).toBeNull();
    expect(result.current.posts.map((p) => p.id)).toEqual([5]);
  });

  it("네트워크 실패도 같은 오류 문구", async () => {
    fetchMock.mockRejectedValue(new TypeError("Network request failed"));
    const { result } = renderHook(() => useMyPosts("u1"));
    await waitFor(() => expect(result.current.error).toBe("게시글을 불러오지 못했어요."));
  });

  it("늦게 온 첫 응답은 나중 요청 결과를 덮지 않음", async () => {
    let resolveFirst!: (r: Response) => void;
    fetchMock.mockImplementationOnce(() => new Promise<Response>((r) => (resolveFirst = r))).mockResolvedValueOnce(ok([post(2)]));
    const { result } = renderHook(() => useMyPosts("u1"));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await act(async () => {
      await result.current.refresh();
    });
    expect(result.current.posts.map((p) => p.id)).toEqual([2]);
    await act(async () => {
      resolveFirst(ok([post(1), post(2)]));
    });
    expect(result.current.posts.map((p) => p.id)).toEqual([2]);
    expect(result.current.loading).toBe(false);
  });
});

describe("MyPostsScreen.container", () => {
  it("처음엔 한 번만 받고, 두 번째 포커스부터 새로고침", async () => {
    fetchMock.mockResolvedValue(ok([post(1)]));
    render(<MyPostsScreenContainer />);
    expect(await screen.findByText("글1")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(async () => {
      mockFocus?.();
    });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });

  it("500 → 오류 화면, 다시 시도로 목록", async () => {
    fetchMock.mockResolvedValueOnce(fail(500)).mockResolvedValueOnce(ok([post(9)]));
    render(<MyPostsScreenContainer />);
    expect(await screen.findByText("불러오지 못했어요")).toBeTruthy();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(await screen.findByText("글9")).toBeTruthy();
  });

  it("글이 없으면 빈 화면 문구", async () => {
    fetchMock.mockResolvedValue(ok([]));
    render(<MyPostsScreenContainer />);
    expect(await screen.findByText("아직 쓴 글이 없어요")).toBeTruthy();
  });
});

describe("BoardScreen.container", () => {
  beforeEach(() => {
    mockBoardProps.length = 0;
    Object.assign(mockCommunity, {
      getPosts: jest.fn(() => []),
      isLoading: jest.fn(() => false),
      isLoadingMore: jest.fn(() => false),
      refreshPosts: jest.fn(async () => {}),
      loadMorePosts: jest.fn(),
      fetchPostsIfNeeded: jest.fn(),
      getError: jest.fn(() => null),
      loadMoreFailed: jest.fn(() => false),
    });
  });
  const last = () => mockBoardProps[mockBoardProps.length - 1];

  it("'all' 게시판은 '전체'로 받고, 글쓰기는 자유 게시판으로", () => {
    mockParams = { board: { key: "all", title: "전체" } };
    render(<BoardScreenContainer />);
    expect(mockCommunity.fetchPostsIfNeeded).toHaveBeenCalledWith("전체");
    expect(mockCommunity.getPosts).toHaveBeenCalledWith("전체");
    last().onPressCreate();
    expect(mockNavigate).toHaveBeenCalledWith("PostCreateScreen", { boardType: "free" });
  });

  it("게시판 이름 그대로 받고, 오류·더 보기 실패를 view에 넘김", () => {
    mockParams = { board: { key: "맛집", title: "맛집" } };
    mockCommunity.getError.mockReturnValue("불러오지 못했어요");
    mockCommunity.loadMoreFailed.mockReturnValue(true);
    render(<BoardScreenContainer />);
    expect(mockCommunity.fetchPostsIfNeeded).toHaveBeenCalledWith("맛집");
    expect(last().error).toBe("불러오지 못했어요");
    expect(last().loadMoreFailed).toBe(true);
    last().onRetryMore();
    expect(mockCommunity.loadMorePosts).toHaveBeenCalledWith("맛집", true);
    last().onLoadMore();
    expect(mockCommunity.loadMorePosts).toHaveBeenLastCalledWith("맛집");
    last().onPressCreate();
    expect(mockNavigate).toHaveBeenCalledWith("PostCreateScreen", { boardType: "맛집" });
  });

  it("당겨서 새로고침 — 도는 동안 refreshing true, 끝나면 false", async () => {
    mockParams = { board: { key: "free", title: "자유" } };
    let done!: () => void;
    mockCommunity.refreshPosts.mockImplementation(() => new Promise<void>((r) => (done = r)));
    render(<BoardScreenContainer />);
    act(() => {
      last().onRefresh();
    });
    expect(last().refreshing).toBe(true);
    await act(async () => done());
    expect(last().refreshing).toBe(false);
    expect(mockCommunity.refreshPosts).toHaveBeenCalledWith("free");
  });

  it("글 누르면 상세, 뒤로는 goBack", () => {
    mockParams = { board: { key: "free", title: "자유" } };
    render(<BoardScreenContainer />);
    last().onPressPost(12);
    expect(mockNavigate).toHaveBeenCalledWith("PostDetailScreen", { postId: 12 });
    last().onGoBack();
    expect(mockGoBack).toHaveBeenCalled();
  });
});

describe("useAnimeTitles", () => {
  beforeEach(() => invalidateCachedQuery("anime-titles"));

  it("200 — 작품 목록", async () => {
    fetchMock.mockResolvedValue(ok([{ id: 1, title: "너의 이름은", cover_image_url: null, spot_count: 12 }]));
    const { result } = renderHook(() => useAnimeTitles(false));
    await waitFor(() => expect(result.current.titles).toHaveLength(1));
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/anime-pilgrimage/titles");
    expect(result.current.error).toBeFalsy();
  });

  it("배열이 아닌 응답은 빈 목록", async () => {
    fetchMock.mockResolvedValue(ok({ titles: [] }));
    const { result } = renderHook(() => useAnimeTitles(false));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.titles).toEqual([]);
  });

  it.each([500, 401, 502])("%i이면 '없어요'가 아니라 오류", async (status) => {
    fetchMock.mockResolvedValue(fail(status));
    const { result } = renderHook(() => useAnimeTitles(false));
    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect(result.current.titles).toEqual([]);
  });

  it("skip이면 받지 않음", () => {
    const { result } = renderHook(() => useAnimeTitles(true));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.titles).toEqual([]);
  });
});

describe("RecentPlaces", () => {
  beforeEach(() => mockClear.mockReset());

  it("본 곳이 없으면 아무것도 안 그림", () => {
    mockRecent = [];
    render(<RecentPlaces onOpen={jest.fn()} />);
    expect(screen.queryByText("최근 본 곳")).toBeNull();
  });

  it("본 곳 목록 — 누르면 onOpen, 지우기는 clear", () => {
    mockRecent = [
      { placeId: 1, name: "센소지", category: "관광", thumbnail_url: null },
      { placeId: 1, source: "youtuber", name: "이치란", category: "맛집", thumbnail_url: null },
    ];
    const onOpen = jest.fn();
    render(<RecentPlaces onOpen={onOpen} />);
    expect(screen.getByText("최근 본 곳")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("이치란 다시 보기"));
    expect(onOpen).toHaveBeenCalledWith(mockRecent[1]);
    fireEvent.press(screen.getByText("지우기"));
    expect(mockClear).toHaveBeenCalled();
  });
});
