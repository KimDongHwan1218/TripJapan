// 글 상세 훅(screens/community/hooks/usePostDetail) — useAuth·useCommunity·authFetch·sessionFetch·fetch 목으로:
// 잘못된 id, 조회수 한 번, 글·댓글·좋아요 받기(이미지 고르기·댓글만 실패), 목록 숫자 반영, 댓글 쓰기·지우기,
// 좋아요 낙관 반영·되돌리기·모르면 안 누름. 조회수 집합이 모듈 전역이라 테스트마다 다른 글 id를 씀.
// 2026-12-25 오토파일럿(tests-screens-47)
import { Alert } from "react-native";
import { renderHook, act, waitFor } from "@testing-library/react-native";
import { usePostDetail } from "@/screens/community/hooks/usePostDetail";

const mockRefresh = jest.fn(async () => null);
let mockUser: any = { id: 3, nickname: "나", profile_image: "https://p/me.jpg" };
jest.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ accessToken: "tok", user: mockUser, refreshAccessToken: mockRefresh }),
}));
const mockFindPost = jest.fn();
const mockPatch = jest.fn();
jest.mock("@/contexts/CommunityContext", () => ({
  useCommunity: () => ({ findPost: mockFindPost, patchPostCounts: mockPatch }),
}));
const mockAuthFetch = jest.fn();
jest.mock("@/utils/authFetch", () => ({ authFetch: (...a: unknown[]) => mockAuthFetch(...a) }));
jest.mock("@/utils/sessionFetch", () => ({ sessionFetch: (url: string, init?: RequestInit) => (global as any).fetch(url, init) }));

const ok = (body: unknown = {}) => ({ ok: true, status: 200, json: async () => body }) as unknown as Response;
const fail = (status: number) => ({ ok: false, status, json: async () => ({}) }) as unknown as Response;
let alert: jest.SpyInstance;
let routes: Record<string, () => Response>;
let nextId = 100;

function setRoutes(id: number, over: Partial<Record<"post" | "comments" | "likes", () => Response>> = {}) {
  routes = {
    post: over.post ?? (() => ok({ id, user_id: 9, title: "제목", image_urls: ["https://i/1.jpg"], likes_count: 4 })),
    comments: over.comments ?? (() => ok([{ id: 1, post_id: id, content: "첫 댓글" }])),
    likes: over.likes ?? (() => ok({ count: 5, liked: false })),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockUser = { id: 3, nickname: "나", profile_image: "https://p/me.jpg" };
  alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
  mockFindPost.mockReturnValue(undefined);
  (global as any).fetch = jest.fn(async (url: string) => {
    if (url.endsWith("/view")) return ok();
    if (url.includes("/comments")) return routes.comments();
    if (url.includes("/likes-count")) return routes.likes();
    return routes.post();
  });
});

test("id가 NaN이면 '잘못된 접근' 알림·onInvalidId, 요청 없음", () => {
  const onInvalid = jest.fn();
  renderHook(() => usePostDetail(NaN, onInvalid, 3));
  expect(alert).toHaveBeenCalledWith("잘못된 접근", "게시글을 찾지 못했어요.");
  expect(onInvalid).toHaveBeenCalledTimes(1);
  expect(global.fetch).not.toHaveBeenCalled();
});

test("글·댓글·좋아요를 받아 채움, likes-count에 user_id, 조회수 POST는 한 번만", async () => {
  const id = nextId++;
  setRoutes(id);
  const { result, unmount } = renderHook(() => usePostDetail(id, jest.fn(), 3));
  expect(result.current.loading).toBe(true);
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.post?.title).toBe("제목");
  expect(result.current.images).toEqual(["https://i/1.jpg"]);
  expect(result.current.comments).toHaveLength(1);
  expect(result.current.commentsLoaded).toBe(true);
  expect(result.current.likesCount).toBe(5);
  expect(global.fetch).toHaveBeenCalledWith(`https://api.test/community/posts/${id}/likes-count?user_id=3`);
  expect(global.fetch).toHaveBeenCalledWith(`https://api.test/community/posts/${id}/view`, { method: "POST" });
  expect(mockPatch).toHaveBeenLastCalledWith(id, { likesCount: 5, commentsCount: 1 });
  unmount();

  const views = () => (global.fetch as jest.Mock).mock.calls.filter((c) => String(c[0]).endsWith("/view")).length;
  renderHook(() => usePostDetail(id, jest.fn(), 3));
  await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(7));
  expect(views()).toBe(1);
});

test("목록에서 받은 글이면 바로 그림(loading false), 사진·좋아요 수도 씨앗에서", () => {
  const id = nextId++;
  setRoutes(id);
  mockFindPost.mockReturnValue({ id, title: "목록 글", image_urls: ["https://i/s.jpg"], likesCount: 2 });
  const { result } = renderHook(() => usePostDetail(id, jest.fn(), 3));
  expect(result.current.loading).toBe(false);
  expect(result.current.post?.title).toBe("목록 글");
  expect(result.current.images).toEqual(["https://i/s.jpg"]);
  expect(result.current.likesCount).toBe(2);
});

test("image_urls가 비면 옛 image_url 하나를 씀", async () => {
  const id = nextId++;
  setRoutes(id, { post: () => ok({ id, user_id: 1, image_urls: [], image_url: "https://i/old.jpg" }) });
  const { result } = renderHook(() => usePostDetail(id, jest.fn(), 3));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.images).toEqual(["https://i/old.jpg"]);
});

test("댓글만 실패하면 글은 보이고 commentsLoaded false, 목록 댓글 수는 안 덮음", async () => {
  const id = nextId++;
  setRoutes(id, { comments: () => fail(500) });
  const { result } = renderHook(() => usePostDetail(id, jest.fn(), 3));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.post).not.toBeNull();
  expect(result.current.commentsLoaded).toBe(false);
  expect(alert).not.toHaveBeenCalled();
  for (const c of mockPatch.mock.calls) expect(c[1]).not.toHaveProperty("commentsCount");
});

test("좋아요 수 요청이 실패하면 글의 likes_count를 씀", async () => {
  const id = nextId++;
  setRoutes(id, { likes: () => fail(500) });
  const { result } = renderHook(() => usePostDetail(id, jest.fn(), 3));
  await waitFor(() => expect(result.current.likesCount).toBe(4));
});

test("글 요청이 실패하면 '오류' 알림", async () => {
  const id = nextId++;
  setRoutes(id, { post: () => fail(404) });
  const { result } = renderHook(() => usePostDetail(id, jest.fn(), 3));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(alert).toHaveBeenCalledWith("오류", "게시글을 불러오는 중 오류가 생겼어요.");
});

test("댓글 쓰기: trim해 POST, 응답에 내 닉네임·사진 채워 붙임, onSuccess", async () => {
  const id = nextId++;
  setRoutes(id);
  mockAuthFetch.mockResolvedValue(ok({ id: 50, post_id: id, content: "안녕" }));
  const { result } = renderHook(() => usePostDetail(id, jest.fn(), 3));
  await waitFor(() => expect(result.current.loading).toBe(false));
  const onSuccess = jest.fn();
  await act(async () => result.current.submitComment("  안녕 ", onSuccess));
  expect(JSON.parse(mockAuthFetch.mock.calls[0][1].body)).toEqual({ post_id: id, user_id: 3, content: "안녕" });
  expect(result.current.comments[1]).toMatchObject({ id: 50, nickname: "나", profile_image: "https://p/me.jpg" });
  expect(onSuccess).toHaveBeenCalledTimes(1);
});

test("댓글 공백이면 요청 없음, 실패하면 '댓글 작성에 실패했어요.'", async () => {
  const id = nextId++;
  setRoutes(id);
  const { result } = renderHook(() => usePostDetail(id, jest.fn(), 3));
  await waitFor(() => expect(result.current.loading).toBe(false));
  await act(async () => result.current.submitComment("   ", jest.fn()));
  expect(mockAuthFetch).not.toHaveBeenCalled();
  mockAuthFetch.mockResolvedValue(fail(500));
  const onSuccess = jest.fn();
  await act(async () => result.current.submitComment("x", onSuccess));
  expect(alert).toHaveBeenLastCalledWith("오류", "댓글 작성에 실패했어요.");
  expect(onSuccess).not.toHaveBeenCalled();
  expect(result.current.submittingComment).toBe(false);
});

test("removeComment는 목록에서 빼고, 다시 불러와도 안 살아남", async () => {
  const id = nextId++;
  setRoutes(id);
  const { result } = renderHook(() => usePostDetail(id, jest.fn(), 3));
  await waitFor(() => expect(result.current.comments).toHaveLength(1));
  act(() => result.current.removeComment(1));
  expect(result.current.comments).toHaveLength(0);
  await act(async () => result.current.reload());
  expect(result.current.comments).toHaveLength(0);
});

test("좋아요: 바로 +1, 서버 liked·숫자로 맞춤", async () => {
  const id = nextId++;
  setRoutes(id);
  mockAuthFetch.mockResolvedValue(ok({ liked: true }));
  const { result } = renderHook(() => usePostDetail(id, jest.fn(), 3));
  await waitFor(() => expect(result.current.likesCount).toBe(5));
  routes.likes = () => ok({ count: 9 });
  await act(async () => result.current.toggleLike());
  expect(mockAuthFetch.mock.calls[0][0]).toBe(`https://api.test/community/posts/${id}/like-toggle`);
  expect(result.current.liked).toBe(true);
  expect(result.current.likesCount).toBe(9);
});

test("좋아요 요청이 실패하면 하트·숫자 되돌림", async () => {
  const id = nextId++;
  setRoutes(id);
  mockAuthFetch.mockResolvedValue(fail(500));
  const { result } = renderHook(() => usePostDetail(id, jest.fn(), 3));
  await waitFor(() => expect(result.current.likesCount).toBe(5));
  await act(async () => result.current.toggleLike());
  expect(result.current.liked).toBe(false);
  expect(result.current.likesCount).toBe(5);
});

test("로그인했는데 liked를 못 받으면 좋아요 안 보내고 다시 불러옴", async () => {
  const id = nextId++;
  setRoutes(id, { likes: () => ok({ count: 5 }) });
  const { result } = renderHook(() => usePostDetail(id, jest.fn(), 3));
  await waitFor(() => expect(result.current.loading).toBe(false));
  const before = (global.fetch as jest.Mock).mock.calls.length;
  await act(async () => result.current.toggleLike());
  expect(mockAuthFetch).not.toHaveBeenCalled();
  expect((global.fetch as jest.Mock).mock.calls.length).toBe(before + 3);
});

test("현재 동작 고정: userId 없이(비로그인) 열면 liked 없이도 좋아요를 보냄 — user_id 빠진 본문", async () => {
  const id = nextId++;
  setRoutes(id, { likes: () => ok({ count: 5 }) });
  mockAuthFetch.mockResolvedValue(ok({}));
  const { result } = renderHook(() => usePostDetail(id, jest.fn()));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(global.fetch).toHaveBeenCalledWith(`https://api.test/community/posts/${id}/likes-count`);
  await act(async () => result.current.toggleLike());
  expect(mockAuthFetch).toHaveBeenCalledTimes(1);
  expect(JSON.parse(mockAuthFetch.mock.calls[0][1].body)).toEqual({});
  expect(result.current.liked).toBe(true);
});
