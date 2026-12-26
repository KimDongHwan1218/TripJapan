// 니루톡 글 상세 훅(usePostDetail) — 세 요청(글·댓글·좋아요 수) 조합, 401·500, 좋아요 낙관적 반영·되돌림, 댓글 쓰기, 늦은 응답.
// container 테스트(PostDetailScreen.test.tsx)는 글 실패·다시 시도까지라 훅 경계를 보충(테스트 94차, 2026-12-26 오토파일럿). 공통 목은 jest.setup.tsx
import { Alert } from "react-native";
import { renderHook, act, waitFor } from "@testing-library/react-native";
import { usePostDetail } from "@/screens/community/hooks/usePostDetail";

const mockRefresh = jest.fn<Promise<string | null>, []>(() => Promise.resolve(null));
let mockAuth: { accessToken: string | null; user: { nickname?: string; profile_image?: string } | null } = {
  accessToken: "tok",
  user: { nickname: "나", profile_image: "me.png" },
};
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ ...mockAuth, refreshAccessToken: mockRefresh }) }));
const mockPatch = jest.fn();
let mockSeed: Record<string, unknown> | undefined;
jest.mock("@/contexts/CommunityContext", () => ({
  useCommunity: () => ({ findPost: () => mockSeed, patchPostCounts: mockPatch }),
}));

const res = (status: number, body: unknown) =>
  ({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) }) as Response;
function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((a) => (resolve = a));
  return { promise, resolve };
}

// 주소별 응답 — 테스트마다 덮어씀
type Route = (url: string, init?: RequestInit) => Promise<Response> | Response;
let routes: Record<string, Route>;
let fetchMock: jest.Mock;
const kind = (url: string, init?: RequestInit) => {
  if (url.endsWith("/view")) return "view";
  if (url.includes("/likes-count")) return "likes";
  if (url.endsWith("/like-toggle")) return "toggle";
  if (url.endsWith("/community/comments")) return "commentPost";
  if (url.endsWith("/comments")) return "comments";
  if (init?.method === undefined || init.method === "GET") return "post";
  return "other";
};
let nextPostId = 1000;

let alertSpy: jest.SpyInstance;
let errSpy: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  mockSeed = undefined;
  mockAuth = { accessToken: "tok", user: { nickname: "나", profile_image: "me.png" } };
  routes = {
    view: () => res(200, {}),
    post: (url) => res(200, { id: Number(url.split("/posts/")[1]), user_id: 2, title: "제목", likes_count: 9 }),
    comments: () => res(200, [{ id: 1, post_id: 1, content: "첫 댓글" }]),
    likes: () => res(200, { count: 3, liked: false }),
    toggle: () => res(200, { liked: true }),
    commentPost: () => res(201, { id: 77, post_id: 1, content: "새 댓글" }),
  };
  fetchMock = jest.fn((url: string, init?: RequestInit) => Promise.resolve(routes[kind(url, init)](url, init)));
  global.fetch = fetchMock as unknown as typeof fetch;
  alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  alertSpy.mockRestore();
  errSpy.mockRestore();
});

// 조회수는 앱을 켠 동안 글마다 한 번이라(모듈 Set) 테스트마다 새 글 번호
// userId null = 비로그인(undefined를 넘기면 기본값 1이 되므로 null로 받음)
const setup = (userId: number | null = 1, onInvalid = jest.fn()) => {
  const id = ++nextPostId;
  const hook = renderHook(() => usePostDetail(id, onInvalid, userId ?? undefined));
  return { id, onInvalid, ...hook };
};
const calls = (k: string) => fetchMock.mock.calls.filter((c) => kind(c[0], c[1]) === k);

describe("usePostDetail — 불러오기", () => {
  test("목록에 없는 글이면 loading부터, 받으면 글·댓글·좋아요 수", async () => {
    const { result } = setup();
    expect(result.current.loading).toBe(true);
    expect(result.current.post).toBeNull();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.post?.title).toBe("제목");
    expect(result.current.comments).toHaveLength(1);
    expect(result.current.commentsLoaded).toBe(true);
    expect(result.current.likesCount).toBe(3);
  });

  test("목록에서 받은 글(seed)이면 바로 그리고 loading=false", () => {
    mockSeed = { id: 1, title: "목록 제목", image_urls: ["a.jpg"], likesCount: 5 };
    const { result } = setup();
    expect(result.current.loading).toBe(false);
    expect(result.current.post?.title).toBe("목록 제목");
    expect(result.current.images).toEqual(["a.jpg"]);
    expect(result.current.likesCount).toBe(5);
    expect(result.current.commentsLoaded).toBe(false);
  });

  test("글 번호가 NaN이면 '잘못된 접근' 창 + onInvalidId, 요청 없음", () => {
    const onInvalid = jest.fn();
    renderHook(() => usePostDetail(NaN, onInvalid, 1));
    expect(alertSpy).toHaveBeenCalledWith("잘못된 접근", "게시글을 찾지 못했어요.");
    expect(onInvalid).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("조회수 POST는 같은 글을 다시 열어도 한 번만", async () => {
    const id = ++nextPostId;
    const a = renderHook(() => usePostDetail(id, jest.fn(), 1));
    await waitFor(() => expect(a.result.current.loading).toBe(false));
    a.unmount();
    const b = renderHook(() => usePostDetail(id, jest.fn(), 1));
    await waitFor(() => expect(b.result.current.loading).toBe(false));
    expect(calls("view")).toHaveLength(1);
    expect(calls("view")[0][1]).toEqual({ method: "POST" });
  });

  test("좋아요 수 주소에 user_id, 비로그인이면 user_id 없음", async () => {
    const one = setup(5);
    await waitFor(() => expect(one.result.current.loading).toBe(false));
    expect(calls("likes")[0][0]).toMatch(/likes-count\?user_id=5$/);
    fetchMock.mockClear();
    const two = setup(null);
    await waitFor(() => expect(two.result.current.loading).toBe(false));
    expect(calls("likes")[0][0]).toMatch(/likes-count$/);
  });

  test("image_urls가 비면 image_url 한 장으로, 둘 다 없으면 빈 배열", async () => {
    routes.post = () => res(200, { id: 1, user_id: 2, image_urls: [], image_url: "one.jpg" });
    const a = setup();
    await waitFor(() => expect(a.result.current.images).toEqual(["one.jpg"]));
    routes.post = () => res(200, { id: 1, user_id: 2, image_urls: null, image_url: "" });
    const b = setup();
    await waitFor(() => expect(b.result.current.loading).toBe(false));
    expect(b.result.current.images).toEqual([]);
  });

  test("글 500이면 '오류' 창, post는 null(실패 화면)", async () => {
    routes.post = () => res(500, {});
    const { result } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.post).toBeNull();
    expect(alertSpy).toHaveBeenCalledWith("오류", "게시글을 불러오는 중 오류가 생겼어요.");
  });

  test("글 401이어도 토큰 갱신 없이 실패(읽기 요청은 sessionFetch)", async () => {
    routes.post = () => res(401, {});
    const { result } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockRefresh).not.toHaveBeenCalled();
    expect(result.current.post).toBeNull();
    expect(calls("post")).toHaveLength(1);
  });

  test("댓글만 실패하면 글은 보이고 commentsLoaded=false, 오류 창 없음", async () => {
    routes.comments = () => res(500, {});
    const { result } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.post?.title).toBe("제목");
    expect(result.current.commentsLoaded).toBe(false);
    expect(result.current.comments).toEqual([]);
    expect(alertSpy).not.toHaveBeenCalled();
  });

  test("좋아요 수가 실패하면 글의 likes_count로", async () => {
    routes.likes = () => res(500, {});
    const { result } = setup();
    await waitFor(() => expect(result.current.likesCount).toBe(9));
  });

  test("의심점: 좋아요 수 요청이 네트워크로 끊기면(reject) 글까지 실패 처리", async () => {
    // 의심점: 세 요청을 Promise.all로 묶어서, 글과 댓글은 잘 받았어도 likes-count fetch가 reject되면 catch로 가 '오류' 창이 뜨고
    // post가 null로 남음 → view는 "글을 불러오지 못했어요". HTTP 실패(500)는 likes_count로 넘어가는데 네트워크 끊김만 다르게 처리됨.
    // 사용자 영향: 세 요청이 거의 같은 순간이라 하나만 끊기는 일은 드묾(약한 신호·지하철에서 겪을 수 있음)
    routes.likes = () => Promise.reject(new Error("Network request failed"));
    const { result } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.post).toBeNull();
    expect(alertSpy).toHaveBeenCalledWith("오류", "게시글을 불러오는 중 오류가 생겼어요.");
  });

  test("다시 불러오기가 겹치면 마지막 것만 반영(먼저 보낸 늦은 응답 무시)", async () => {
    const slow = deferred<Response>();
    let n = 0;
    routes.post = () => (++n === 1 ? slow.promise : res(200, { id: 1, user_id: 2, title: "새 제목" }));
    const { result } = setup();
    await act(async () => {
      result.current.reload();
    });
    await waitFor(() => expect(result.current.post?.title).toBe("새 제목"));
    await act(async () => slow.resolve(res(200, { id: 1, user_id: 2, title: "옛 제목" })));
    expect(result.current.post?.title).toBe("새 제목");
    expect(result.current.loading).toBe(false);
  });

  test("받은 댓글 수·좋아요 수를 목록에 반영(patchPostCounts), 받기 전엔 댓글 수를 안 덮음", async () => {
    const { id, result } = setup();
    expect(mockPatch).toHaveBeenLastCalledWith(id, {});
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockPatch).toHaveBeenLastCalledWith(id, { likesCount: 3, commentsCount: 1 });
  });
});

describe("usePostDetail — 좋아요", () => {
  test("누르면 바로 하트·+1, 서버 숫자로 맞춤", async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.likesCount).toBe(3));
    routes.likes = () => res(200, { count: 4 });
    await act(() => result.current.toggleLike());
    expect(result.current.liked).toBe(true);
    expect(result.current.likesCount).toBe(4);
    const t = calls("toggle")[0];
    expect((t[1] as RequestInit).headers).toMatchObject({ Authorization: "Bearer tok" });
  });

  test("토글 500이면 하트·숫자 되돌림", async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.likesCount).toBe(3));
    routes.toggle = () => res(500, {});
    await act(() => result.current.toggleLike());
    expect(result.current.liked).toBe(false);
    expect(result.current.likesCount).toBe(3);
  });

  test("토글 401이면 토큰을 갱신해 다시 보냄", async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.likesCount).toBe(3));
    mockRefresh.mockResolvedValueOnce("tok2");
    let n = 0;
    routes.toggle = () => (++n === 1 ? res(401, {}) : res(200, { liked: true }));
    await act(() => result.current.toggleLike());
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    expect(calls("toggle")).toHaveLength(2);
    expect((calls("toggle")[1][1] as RequestInit).headers).toMatchObject({ Authorization: "Bearer tok2" });
    expect(result.current.liked).toBe(true);
  });

  test("저장은 됐는데 숫자 받기가 실패하면 +1을 그대로 둠", async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.likesCount).toBe(3));
    routes.likes = () => Promise.reject(new Error("net"));
    await act(() => result.current.toggleLike());
    expect(result.current.liked).toBe(true);
    expect(result.current.likesCount).toBe(4);
  });

  test("이미 좋아요한 글 취소는 -1, 0 밑으로 안 내려감", async () => {
    routes.likes = () => res(200, { count: 0, liked: true });
    const { result } = setup();
    await waitFor(() => expect(result.current.liked).toBe(true));
    const slow = deferred<Response>();
    routes.toggle = () => slow.promise;
    act(() => {
      result.current.toggleLike();
    });
    expect(result.current.liked).toBe(false);
    expect(result.current.likesCount).toBe(0);
    await act(async () => slow.resolve(res(200, { liked: false })));
  });

  test("내 좋아요 여부(liked)를 못 받았으면 누르면 다시 불러오기만 하고 토글은 안 보냄", async () => {
    routes.likes = () => res(200, { count: 3 }); // liked 없음
    const { result } = setup(1);
    await waitFor(() => expect(result.current.loading).toBe(false));
    const before = calls("post").length;
    await act(() => result.current.toggleLike());
    expect(calls("toggle")).toHaveLength(0);
    expect(calls("post").length).toBe(before + 1);
    expect(result.current.liked).toBe(false);
  });

  test("다시 불러오는 사이 누른 좋아요를 그 전 불러오기의 늦은 응답이 되돌리지 않음", async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.likesCount).toBe(3));
    const slowLikes = deferred<Response>();
    routes.likes = () => slowLikes.promise;
    act(() => {
      result.current.reload();
    });
    routes.likes = () => res(200, { count: 4 });
    await act(() => result.current.toggleLike());
    expect(result.current.liked).toBe(true);
    await act(async () => slowLikes.resolve(res(200, { count: 3, liked: false })));
    expect(result.current.liked).toBe(true);
    expect(result.current.likesCount).toBe(4);
  });

  test("의심점: 비로그인이면 liked를 아는 것으로 보고 토글을 보내 401 → 하트가 잠깐 찼다 조용히 되돌아감", async () => {
    // 의심점: userId가 없으면 likeKnown = true(!userId)라 토글이 나감. 토큰이 없어 서버가 401 → refresh도 null → 되돌림, 안내 없음.
    // container(TaviTalkPostDetailContainer.tsx onToggleLike={toggleLike})도 로그인 검사가 없어 비로그인 사용자가 하트를 누르면
    // 하트가 깜빡이고 아무 말이 없음 — 신고(handleReport)는 '로그인이 필요해요' 토스트를 띄우는 것과 다름.
    // 다만 지금은 비로그인이면 RootStackNavigator가 MainTabs를 아예 안 띄워(게스트 모드 없음) 사용자는 겪지 않음 — 게스트 모드를 만들면 드러남
    mockAuth = { accessToken: null, user: null };
    routes.toggle = () => res(401, {});
    const { result } = setup(null);
    await waitFor(() => expect(result.current.likesCount).toBe(3));
    await act(() => result.current.toggleLike());
    expect(calls("toggle")).toHaveLength(1);
    expect((calls("toggle")[0][1] as RequestInit).headers).not.toHaveProperty("Authorization");
    expect(result.current.liked).toBe(false);
    expect(result.current.likesCount).toBe(3);
    expect(alertSpy).not.toHaveBeenCalled();
  });
});

describe("usePostDetail — 댓글", () => {
  test("성공하면 앞뒤 공백을 지워 보내고, 내 닉네임·사진으로 채워 끝에 붙임", async () => {
    const { result } = setup(1);
    await waitFor(() => expect(result.current.loading).toBe(false));
    const ok = jest.fn();
    await act(() => result.current.submitComment("  새 댓글  ", ok));
    expect(JSON.parse((calls("commentPost")[0][1] as RequestInit).body as string)).toMatchObject({ content: "새 댓글", user_id: 1 });
    expect(ok).toHaveBeenCalledTimes(1);
    expect(result.current.comments.at(-1)).toMatchObject({ id: 77, nickname: "나", profile_image: "me.png" });
    expect(result.current.submittingComment).toBe(false);
  });

  test("500이면 '댓글 작성에 실패했어요' 창, 목록 그대로, onSuccess 안 부름", async () => {
    routes.commentPost = () => res(500, {});
    const { result } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));
    const ok = jest.fn();
    await act(() => result.current.submitComment("안녕", ok));
    expect(alertSpy).toHaveBeenCalledWith("오류", "댓글 작성에 실패했어요.");
    expect(ok).not.toHaveBeenCalled();
    expect(result.current.comments).toHaveLength(1);
  });

  test("보내는 중 다시 누르면 하나만, 보내는 동안 submittingComment=true", async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));
    const slow = deferred<Response>();
    routes.commentPost = () => slow.promise;
    act(() => {
      result.current.submitComment("a", jest.fn());
      result.current.submitComment("a", jest.fn());
    });
    expect(result.current.submittingComment).toBe(true);
    expect(calls("commentPost")).toHaveLength(1);
    await act(async () => slow.resolve(res(201, { id: 88, post_id: 1, content: "a" })));
    expect(result.current.submittingComment).toBe(false);
  });

  test("지운 댓글은 빠지고, 늦게 온 목록에도 되살아나지 않음", async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.comments).toHaveLength(1));
    act(() => result.current.removeComment(1));
    expect(result.current.comments).toHaveLength(0);
    await act(() => result.current.reload());
    expect(result.current.comments).toHaveLength(0);
  });

  test("받는 중 쓴 댓글이 늦게 온 (그 댓글 없는) 목록에 덮여 사라지지 않음", async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));
    const slow = deferred<Response>();
    routes.comments = () => slow.promise;
    act(() => {
      result.current.reload();
    });
    await act(() => result.current.submitComment("새 댓글", jest.fn()));
    await act(async () => slow.resolve(res(200, [{ id: 1, post_id: 1, content: "첫 댓글" }])));
    expect(result.current.comments.map((c) => c.id)).toEqual([1, 77]);
  });

  test("의심점: 받는 중 화면을 떠나도 늦게 실패하면 '오류' 창이 뜸", async () => {
    // 의심점: loadAll엔 '화면이 살아 있나' 검사가 없음(seq는 다시 불러오기끼리만 가림). 잠든 서버(30~60초)에서 글을 열었다가
    // 기다리다 뒤로 나가면, 나중에 글 요청이 실패할 때 다른 화면(니루톡 목록) 위에 "게시글을 불러오는 중 오류가 생겼어요" 창이 뜸 — 사용자가 겪을 수 있음
    const slow = deferred<Response>();
    routes.post = () => slow.promise;
    const { unmount } = setup();
    unmount();
    await act(async () => slow.resolve(res(500, {})));
    expect(alertSpy).toHaveBeenCalledWith("오류", "게시글을 불러오는 중 오류가 생겼어요.");
  });
});
