// CommunityContext — 게시판별 첫 쪽 받기(이미 있으면 건너뜀, 실패했으면 다시), '전체'는 기기 저장본을 먼저,
// 다른 게시판은 '전체'에 있는 글을 먼저 / 더 보기(offset·겹침 제거·실패하면 멈추고 '다시 시도') / 새로고침 중 늦게 온 더 보기 버림 /
// 글 지우기·좋아요·댓글 수 반영 / markAllStale. 2026-12-24 오토파일럿(tests-screens-14). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { renderHook, act, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { CommunityProvider, useCommunity, type Post } from "@/contexts/CommunityContext";

jest.mock("@/services/community", () => ({ listPosts: jest.fn() }));
const listPosts = (jest.requireMock("@/services/community") as { listPosts: jest.Mock }).listPosts;

const SAVED_KEY = "@community_all_v1";
const post = (id: number, category = "free"): Post =>
  ({
    id,
    user_id: 1,
    title: `글${id}`,
    content: "",
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
    views: 0,
    category,
    likesCount: 0,
    commentsCount: 0,
    profileId: 1,
    nickname: "닉",
    profile_image_url: "",
  }) as Post;
const range = (from: number, n: number, category?: string) => Array.from({ length: n }, (_, i) => post(from + i, category));
const ids = (list: Post[]) => list.map((p) => p.id);
const wrapper = ({ children }: { children: React.ReactNode }) => <CommunityProvider>{children}</CommunityProvider>;
const setup = () => renderHook(() => useCommunity(), { wrapper });

beforeEach(async () => {
  await AsyncStorage.clear();
  listPosts.mockReset();
});

it("Provider 밖에서 쓰면 알 수 있는 오류", () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  expect(() => renderHook(() => useCommunity())).toThrow("useCommunity must be used within CommunityProvider");
  jest.restoreAllMocks();
});

it("'전체' 첫 진입: 기기 저장본을 먼저 보이고, 받은 첫 쪽으로 바꾼 뒤 저장본도 갱신", async () => {
  await AsyncStorage.setItem(SAVED_KEY, JSON.stringify([post(1)]));
  let resolve!: (v: Post[]) => void;
  listPosts.mockReturnValueOnce(new Promise((r) => (resolve = r)));
  const { result } = setup();
  let p!: Promise<void>;
  act(() => {
    p = result.current.fetchPostsIfNeeded("전체");
  });
  await waitFor(() => expect(result.current.isLoading("전체")).toBe(true));
  expect(ids(result.current.getPosts("전체"))).toEqual([1]);
  expect(listPosts).toHaveBeenCalledWith({ category: undefined, limit: 20, offset: 0 });
  await act(async () => {
    resolve([post(2), post(3)]);
    await p;
  });
  expect(ids(result.current.getPosts("전체"))).toEqual([2, 3]);
  expect(result.current.isLoading("전체")).toBe(false);
  expect(result.current.hasMore("전체")).toBe(false); // 20개 미만 = 끝
  await waitFor(async () => expect(ids(JSON.parse((await AsyncStorage.getItem(SAVED_KEY))!))).toEqual([2, 3]));
});

it("이미 받은 게시판은 다시 받지 않고, 다른 게시판 첫 진입은 '전체'에 있는 그 게시판 글을 먼저", async () => {
  listPosts.mockResolvedValueOnce([post(1, "free"), post(2, "review")]);
  const { result } = setup();
  await act(async () => {
    await result.current.fetchPostsIfNeeded("전체");
  });
  await act(async () => {
    await result.current.fetchPostsIfNeeded("전체");
  });
  expect(listPosts).toHaveBeenCalledTimes(1);

  let resolve!: (v: Post[]) => void;
  listPosts.mockReturnValueOnce(new Promise((r) => (resolve = r)));
  let p!: Promise<void>;
  act(() => {
    p = result.current.fetchPostsIfNeeded("review");
  });
  await waitFor(() => expect(ids(result.current.getPosts("review"))).toEqual([2]));
  expect(listPosts).toHaveBeenLastCalledWith({ category: "review", limit: 20, offset: 0 });
  await act(async () => {
    resolve([post(2, "review"), post(5, "review")]);
    await p;
  });
  expect(ids(result.current.getPosts("review"))).toEqual([2, 5]);
});

it("첫 쪽 실패(응답 없음·throw)면 오류 문구, 다음 진입 때 목록이 있어도 다시 받음", async () => {
  listPosts.mockResolvedValueOnce([post(1)]);
  const { result } = setup();
  await act(async () => {
    await result.current.fetchPostsIfNeeded("전체");
  });
  listPosts.mockResolvedValueOnce(null); // 배열이 아닌 응답 = 실패
  await act(async () => {
    await result.current.refreshPosts("전체");
  });
  expect(result.current.getError("전체")).toBe("게시글을 불러오지 못했어요.");
  expect(ids(result.current.getPosts("전체"))).toEqual([1]); // 실패해도 보던 목록은 유지
  listPosts.mockResolvedValueOnce([post(1), post(2)]);
  await act(async () => {
    await result.current.fetchPostsIfNeeded("전체");
  });
  expect(result.current.getError("전체")).toBeNull();
  expect(ids(result.current.getPosts("전체"))).toEqual([1, 2]);
});

it("더 보기: offset으로 다음 쪽, 겹친 글은 한 번만, 20개 미만이면 끝", async () => {
  listPosts.mockResolvedValueOnce(range(1, 20));
  const { result } = setup();
  await act(async () => {
    await result.current.fetchPostsIfNeeded("free");
  });
  expect(result.current.hasMore("free")).toBe(true);
  listPosts.mockResolvedValueOnce([post(20), post(21)]);
  await act(async () => {
    await result.current.loadMorePosts("free");
  });
  expect(listPosts).toHaveBeenLastCalledWith({ category: "free", limit: 20, offset: 20 });
  expect(ids(result.current.getPosts("free"))).toEqual([...ids(range(1, 20)), 21]);
  expect(result.current.hasMore("free")).toBe(false);
  await act(async () => {
    await result.current.loadMorePosts("free"); // 끝이면 더 묻지 않음
  });
  expect(listPosts).toHaveBeenCalledTimes(2);
});

it("더 보기 중 두 번째 호출은 무시(같은 쪽 두 번 받기 방지)", async () => {
  listPosts.mockResolvedValueOnce(range(1, 20));
  const { result } = setup();
  await act(async () => {
    await result.current.fetchPostsIfNeeded("free");
  });
  let resolve!: (v: Post[]) => void;
  listPosts.mockReturnValueOnce(new Promise((r) => (resolve = r)));
  await act(async () => {
    const a = result.current.loadMorePosts("free");
    const b = result.current.loadMorePosts("free");
    resolve(range(21, 20));
    await Promise.all([a, b]);
  });
  expect(listPosts).toHaveBeenCalledTimes(2);
  expect(result.current.getPosts("free")).toHaveLength(40);
});

it("더 보기 실패면 멈추고 moreFailed, retry로만 다시 엶", async () => {
  listPosts.mockResolvedValueOnce(range(1, 20));
  const { result } = setup();
  await act(async () => {
    await result.current.fetchPostsIfNeeded("free");
  });
  listPosts.mockRejectedValueOnce(new Error("network"));
  await act(async () => {
    await result.current.loadMorePosts("free");
  });
  expect(result.current.loadMoreFailed("free")).toBe(true);
  expect(result.current.hasMore("free")).toBe(false);
  await act(async () => {
    await result.current.loadMorePosts("free"); // 목록 끝 닿기 — 다시 요청하지 않음
  });
  expect(listPosts).toHaveBeenCalledTimes(2);
  listPosts.mockResolvedValueOnce(range(21, 5));
  await act(async () => {
    await result.current.loadMorePosts("free", true);
  });
  expect(result.current.loadMoreFailed("free")).toBe(false);
  expect(result.current.getPosts("free")).toHaveLength(25);
});

it("더 보기 도중 새로고침이 먼저 끝나면 늦게 온 더 보기 응답은 버림", async () => {
  listPosts.mockResolvedValueOnce(range(1, 20));
  const { result } = setup();
  await act(async () => {
    await result.current.fetchPostsIfNeeded("free");
  });
  let resolveMore!: (v: Post[]) => void;
  listPosts.mockReturnValueOnce(new Promise((r) => (resolveMore = r)));
  let more!: Promise<void>;
  act(() => {
    more = result.current.loadMorePosts("free");
  });
  listPosts.mockResolvedValueOnce([post(100), post(101)]);
  await act(async () => {
    await result.current.refreshPosts("free");
  });
  await act(async () => {
    resolveMore(range(21, 20));
    await more;
  });
  expect(ids(result.current.getPosts("free"))).toEqual([100, 101]);
});

it("removePost는 모든 게시판과 기기 저장본에서 빼고 offset을 하나 줄임", async () => {
  listPosts.mockResolvedValueOnce(range(1, 20, "free")).mockResolvedValueOnce(range(1, 20, "free"));
  const { result } = setup();
  await act(async () => {
    await result.current.fetchPostsIfNeeded("전체");
    await result.current.fetchPostsIfNeeded("free");
  });
  await waitFor(async () => expect(await AsyncStorage.getItem(SAVED_KEY)).not.toBeNull());
  act(() => result.current.removePost(5));
  expect(ids(result.current.getPosts("전체"))).not.toContain(5);
  expect(ids(result.current.getPosts("free"))).not.toContain(5);
  expect(result.current.findPost(5)).toBeUndefined();
  await waitFor(async () => expect(ids(JSON.parse((await AsyncStorage.getItem(SAVED_KEY))!))).not.toContain(5));
  listPosts.mockResolvedValueOnce([]);
  await act(async () => {
    await result.current.loadMorePosts("free");
  });
  expect(listPosts).toHaveBeenLastCalledWith({ category: "free", limit: 20, offset: 19 });
});

it("patchPostCounts는 받아 둔 모든 목록의 숫자를 바꾸고, 바뀐 게 없으면 상태를 그대로 둠", async () => {
  listPosts.mockResolvedValueOnce([post(1), post(2)]);
  const { result } = setup();
  await act(async () => {
    await result.current.fetchPostsIfNeeded("전체");
  });
  act(() => result.current.patchPostCounts(1, { likesCount: 3, commentsCount: 2 }));
  expect(result.current.findPost(1)).toMatchObject({ likesCount: 3, commentsCount: 2 });
  const before = result.current.getPosts;
  act(() => result.current.patchPostCounts(1, { likesCount: 3 }));
  expect(result.current.getPosts).toBe(before);
});

it("markAllStale 뒤엔 받아 둔 게시판도 다음 진입 때 새로 받음", async () => {
  listPosts.mockResolvedValueOnce([post(1)]);
  const { result } = setup();
  await act(async () => {
    await result.current.fetchPostsIfNeeded("free");
  });
  act(() => result.current.markAllStale());
  listPosts.mockResolvedValueOnce([post(9), post(1)]);
  await act(async () => {
    await result.current.fetchPostsIfNeeded("free");
  });
  expect(listPosts).toHaveBeenCalledTimes(2);
  expect(ids(result.current.getPosts("free"))).toEqual([9, 1]);
});

it("받는 중에 다시 불러도 첫 쪽을 또 보내지 않고, 앞 응답을 그대로 씀(니루톡 코드 리뷰 3번)", async () => {
  let resolve!: (v: Post[]) => void;
  listPosts.mockReturnValueOnce(new Promise((r) => (resolve = r)));
  const { result } = setup();
  let p!: Promise<void>;
  act(() => {
    p = result.current.fetchPostsIfNeeded("전체");
  });
  await waitFor(() => expect(result.current.isLoading("전체")).toBe(true));
  await act(async () => {
    await result.current.fetchPostsIfNeeded("전체");
  });
  expect(listPosts).toHaveBeenCalledTimes(1);
  await act(async () => {
    resolve([post(5)]);
    await p;
  });
  expect(ids(result.current.getPosts("전체"))).toEqual([5]);
});

it("새로고침으로 받은 게시판은 '옛것' 표시가 지워져 다음 fetchPostsIfNeeded가 다시 받지 않음(리뷰 4번)", async () => {
  listPosts.mockResolvedValue([post(1)]);
  const { result } = setup();
  await act(async () => {
    await result.current.fetchPostsIfNeeded("free");
  });
  act(() => result.current.markAllStale());
  await act(async () => {
    await result.current.refreshPosts("free");
  });
  const before = listPosts.mock.calls.length;
  await act(async () => {
    await result.current.fetchPostsIfNeeded("free");
  });
  expect(listPosts.mock.calls.length).toBe(before);
});
