// 글 상세 훅(screens/community/hooks/usePostDetail) — 로딩(목록에서 받은 글이면 바로), 잘못된 id, 글 500, 댓글만 실패,
// 조회수는 앱을 켠 동안 글마다 한 번(실패하면 다음에 다시), 좋아요: 내 여부를 모르면 누르지 않고 다시 받기,
// 실패면 되돌리기, 숫자 받기만 실패하면 누른 값 유지, 댓글: 빈 입력 무시·내 닉네임 채우기·실패 알림,
// 지운 댓글은 늦게 온 목록에서도 되살아나지 않음, 목록 숫자 반영(patchPostCounts)은 댓글을 받은 뒤에만.
// 2026-12-24 오토파일럿(tests-screens-22). 공통 목은 __tests__/jest.setup.tsx
import { Alert } from "react-native";
import { renderHook, act, waitFor } from "@testing-library/react-native";

jest.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ accessToken: "tok", user: { id: 7, nickname: "나", profile_image: null }, refreshAccessToken: async () => null }),
}));
let mockSeed: Record<string, unknown> | undefined;
const mockPatch = jest.fn();
jest.mock("@/contexts/CommunityContext", () => ({ useCommunity: () => ({ findPost: () => mockSeed, patchPostCounts: mockPatch }) }));

import { usePostDetail } from "@/screens/community/hooks/usePostDetail";

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = (status: number) => ({ ok: false, status, json: async () => ({ error: "x" }) });
type Routes = { post?: unknown; comments?: unknown; likes?: unknown; toggle?: unknown; comment?: unknown; view?: unknown };
const fetchMock = jest.fn();
function route(r: Routes) {
  fetchMock.mockImplementation(async (u: string) => {
    const pick = (v: unknown) => (v instanceof Error ? Promise.reject(v) : v);
    if (u.endsWith("/view")) return pick(r.view ?? ok({}));
    if (u.includes("/comments") && !u.includes("/posts/")) return pick(r.comment ?? ok({}));
    if (u.includes("/comments")) return pick(r.comments ?? ok([]));
    if (u.includes("/likes-count")) return pick(r.likes ?? ok({ count: 0, liked: false }));
    if (u.includes("/like-toggle")) return pick(r.toggle ?? ok({ liked: true }));
    return pick(r.post ?? ok({ id: 1, user_id: 1, title: "t" }));
  });
}
const urls = () => fetchMock.mock.calls.map((c) => String(c[0]));
let pid = 100; // 조회수 기록이 모듈에 남으므로 테스트마다 다른 글
const onInvalid = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  mockSeed = undefined;
  pid++;
  global.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});

it("목록에 없던 글: 로딩 → 글·사진(image_url 하나)·댓글·좋아요(내 여부 포함)", async () => {
  route({ post: ok({ id: pid, user_id: 1, image_url: "https://x/a.jpg", image_urls: [] }), comments: ok([{ id: 1, post_id: pid }]), likes: ok({ count: 3, liked: true }) });
  const { result } = renderHook(() => usePostDetail(pid, onInvalid, 7));
  expect(result.current.loading).toBe(true);
  expect(result.current.post).toBeNull();
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.images).toEqual(["https://x/a.jpg"]);
  expect(result.current.comments).toHaveLength(1);
  expect(result.current.commentsLoaded).toBe(true);
  expect(result.current.likesCount).toBe(3);
  expect(result.current.liked).toBe(true);
  expect(urls()).toContain(`https://api.test/community/posts/${pid}/likes-count?user_id=7`);
  expect(mockPatch).toHaveBeenLastCalledWith(pid, { likesCount: 3, commentsCount: 1 });
});

it("목록에서 받은 글이면 로딩 없이 바로, 댓글 받기 전엔 댓글 수를 목록에 덮지 않음", () => {
  mockSeed = { id: pid, title: "seed", image_urls: ["https://x/s.jpg"], likesCount: 4 };
  fetchMock.mockImplementation(() => new Promise(() => {}));
  const { result } = renderHook(() => usePostDetail(pid, onInvalid, 7));
  expect(result.current.loading).toBe(false);
  expect(result.current.post).toMatchObject({ title: "seed" });
  expect(result.current.images).toEqual(["https://x/s.jpg"]);
  expect(result.current.commentsLoaded).toBe(false);
  expect(mockPatch).toHaveBeenCalledWith(pid, { likesCount: 4 });
});

it("잘못된 id(NaN·0)면 알림 + onInvalidId, 요청 없음", () => {
  renderHook(() => usePostDetail(NaN, onInvalid));
  renderHook(() => usePostDetail(0, onInvalid));
  expect(onInvalid).toHaveBeenCalledTimes(2);
  expect(Alert.alert).toHaveBeenCalledWith("잘못된 접근", expect.any(String));
  expect(fetchMock).not.toHaveBeenCalled();
});

it("글이 500이면 오류 알림, 로딩 끝, 글 없음", async () => {
  route({ post: fail(500) });
  const { result } = renderHook(() => usePostDetail(pid, onInvalid, 7));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.post).toBeNull();
  expect(Alert.alert).toHaveBeenCalledWith("오류", "게시글을 불러오는 중 오류가 생겼어요.");
});

it("네트워크 오류여도 같은 알림(영어 없음)", async () => {
  route({ post: new TypeError("Network request failed") });
  const { result } = renderHook(() => usePostDetail(pid, onInvalid, 7));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(Alert.alert).toHaveBeenCalledWith("오류", "게시글을 불러오는 중 오류가 생겼어요.");
});

it("조회수는 같은 글을 두 번 열어도 한 번, 실패하면 다음에 다시 셈", async () => {
  route({ view: new Error("net") });
  const a = renderHook(() => usePostDetail(pid, onInvalid, 7));
  await waitFor(() => expect(a.result.current.loading).toBe(false));
  a.unmount();
  route({});
  const b = renderHook(() => usePostDetail(pid, onInvalid, 7));
  await waitFor(() => expect(b.result.current.loading).toBe(false));
  b.unmount();
  const c = renderHook(() => usePostDetail(pid, onInvalid, 7));
  await waitFor(() => expect(c.result.current.loading).toBe(false));
  expect(urls().filter((u) => u.endsWith(`/posts/${pid}/view`))).toHaveLength(2);
});

it("좋아요 수 받기가 실패하면 글의 likes_count로, 하트는 누르지 않고 다시 받기만", async () => {
  route({ post: ok({ id: pid, user_id: 1, likes_count: 9 }), likes: fail(500) });
  const { result } = renderHook(() => usePostDetail(pid, onInvalid, 7));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.likesCount).toBe(9);
  const before = urls().filter((u) => u.includes(`/posts/${pid}/likes-count`)).length;
  await act(async () => {
    await result.current.toggleLike();
  });
  expect(urls().some((u) => u.includes("/like-toggle"))).toBe(false);
  expect(result.current.liked).toBe(false);
  await waitFor(() => expect(urls().filter((u) => u.includes(`/posts/${pid}/likes-count`)).length).toBe(before + 1));
});

it("좋아요 누르기가 500이면 하트·숫자를 되돌림", async () => {
  route({ likes: ok({ count: 2, liked: false }), toggle: fail(500) });
  const { result } = renderHook(() => usePostDetail(pid, onInvalid, 7));
  await waitFor(() => expect(result.current.likesCount).toBe(2));
  await act(async () => {
    await result.current.toggleLike();
  });
  expect(result.current.liked).toBe(false);
  expect(result.current.likesCount).toBe(2);
  const call = fetchMock.mock.calls.find((c) => String(c[0]).includes("/like-toggle"));
  expect(call[1].headers.Authorization).toBe("Bearer tok");
});

it("좋아요 저장은 됐는데 숫자 받기가 끊기면 누른 값(+1) 유지", async () => {
  let n = 0;
  route({ likes: ok({ count: 2, liked: false }) });
  const base = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation(async (u: string, init?: RequestInit) => {
    if (u.includes("/likes-count") && ++n > 1) throw new TypeError("Network request failed");
    return base(u, init);
  });
  const { result } = renderHook(() => usePostDetail(pid, onInvalid, 7));
  await waitFor(() => expect(result.current.likesCount).toBe(2));
  await act(async () => {
    await result.current.toggleLike();
  });
  expect(result.current.liked).toBe(true);
  expect(result.current.likesCount).toBe(3);
});

it("비로그인(userId 없음)이면 liked가 안 와도 하트를 누를 수 있음, 0 아래로는 안 내려감", async () => {
  route({ likes: ok({ count: 0 }), toggle: ok({ liked: false }) });
  const { result } = renderHook(() => usePostDetail(pid, onInvalid));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(urls()).toContain(`https://api.test/community/posts/${pid}/likes-count`);
  await act(async () => {
    await result.current.toggleLike();
  });
  expect(urls().some((u) => u.includes("/like-toggle"))).toBe(true);
  expect(result.current.likesCount).toBeGreaterThanOrEqual(0);
});

it("댓글: 공백뿐이면 요청 없음, 쓰면 내 닉네임으로 붙고 onSuccess, 실패면 알림", async () => {
  route({ comment: ok({ id: 50, post_id: pid, content: "안녕" }) });
  const { result } = renderHook(() => usePostDetail(pid, onInvalid, 7));
  await waitFor(() => expect(result.current.loading).toBe(false));
  const done = jest.fn();
  await act(async () => {
    await result.current.submitComment("   ", done);
  });
  expect(urls().some((u) => u.endsWith("/community/comments"))).toBe(false);
  await act(async () => {
    await result.current.submitComment(" 안녕 ", done);
  });
  expect(done).toHaveBeenCalledTimes(1);
  expect(result.current.comments[result.current.comments.length - 1]).toMatchObject({ id: 50, nickname: "나" });
  expect(result.current.submittingComment).toBe(false);

  route({ comment: fail(500) });
  await act(async () => {
    await result.current.submitComment("또", done);
  });
  expect(Alert.alert).toHaveBeenCalledWith("오류", "댓글 작성에 실패했어요.");
  expect(done).toHaveBeenCalledTimes(1);
});

it("지운 댓글은 다시 불러온 목록에 남아 있어도 되살아나지 않고, 방금 쓴 댓글은 늦은 목록에 없어도 남음", async () => {
  route({ comments: ok([{ id: 1, post_id: pid }, { id: 2, post_id: pid }]), comment: ok({ id: 3, post_id: pid }) });
  const { result } = renderHook(() => usePostDetail(pid, onInvalid, 7));
  await waitFor(() => expect(result.current.comments).toHaveLength(2));
  act(() => result.current.removeComment(1));
  await act(async () => {
    await result.current.submitComment("새 댓글", jest.fn());
  });
  await act(async () => {
    await result.current.reload();
  });
  expect(result.current.comments.map((c) => c.id).sort()).toEqual([2, 3]);
});

it("댓글만 500이면 글은 보이고 댓글은 '받지 못함'(commentsLoaded=false), 알림 없음", async () => {
  route({ comments: fail(500) });
  const { result } = renderHook(() => usePostDetail(pid, onInvalid, 7));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.post).not.toBeNull();
  expect(result.current.commentsLoaded).toBe(false);
  expect(Alert.alert).not.toHaveBeenCalled();
  expect(mockPatch).not.toHaveBeenCalledWith(pid, expect.objectContaining({ commentsCount: 0 }));
});
