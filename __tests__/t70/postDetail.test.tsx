// 70차: 니루톡 글 상세 훅(usePostDetail) — 로딩·빈·오류·경계값(잘못된 id, 목록에서 받은 글로 바로 그리기,
// 사진 칸 우선순위, 댓글·좋아요 받기 실패, 좋아요 여부 모를 때 하트 막기, 연타, 되돌리기) 위주.
// 조회수 기록은 모듈 안 Set이라 테스트마다 다른 글 id를 쓴다. 코드 동작은 바꾸지 않음.
import { Alert } from "react-native";
import { renderHook, act, waitFor } from "@testing-library/react-native";

jest.mock("@/config/env", () => ({ ENV: { API_BASE_URL: "http://api" } }));
jest.mock("@/contexts/AuthContext", () => ({ useAuth: jest.fn() }));
jest.mock("@/contexts/CommunityContext", () => ({ useCommunity: jest.fn() }));
jest.mock("@/utils/authFetch", () => ({ authFetch: jest.fn() }));
jest.mock("@/utils/sessionFetch", () => ({ sessionFetch: jest.fn() }));

import { useAuth } from "@/contexts/AuthContext";
import { useCommunity } from "@/contexts/CommunityContext";
import { authFetch } from "@/utils/authFetch";
import { sessionFetch } from "@/utils/sessionFetch";
import { usePostDetail } from "@/screens/community/hooks/usePostDetail";

const mAuth = useAuth as jest.Mock;
const mCommunity = useCommunity as jest.Mock;
const mAuthFetch = authFetch as jest.Mock;
const mSession = sessionFetch as jest.Mock;

const res = (body: any, ok = true, status = ok ? 200 : 500) => ({ ok, status, json: jest.fn(async () => body) });

let nextId = 1000;
const newId = () => ++nextId;
let findPost: jest.Mock;
let patchPostCounts: jest.Mock;
let fetchMock: jest.Mock;
let alertSpy: jest.SpyInstance;
let errSpy: jest.SpyInstance;

// 글·댓글(sessionFetch)과 좋아요 수(fetch)를 URL로 나눠 돌려줌
function serve(opts: { post?: any; comments?: any; likes?: any; view?: any } = {}) {
  mSession.mockImplementation(async (url: string) => {
    if (url.endsWith("/comments")) return opts.comments ?? res([]);
    return opts.post ?? res({ id: 1, user_id: 9, title: "제목" });
  });
  fetchMock.mockImplementation(async (url: string) => {
    if (url.includes("/view")) return opts.view ?? res({});
    if (url.includes("likes-count")) return opts.likes ?? res({ count: 3, liked: false });
    return res({});
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  findPost = jest.fn(() => undefined);
  patchPostCounts = jest.fn();
  mCommunity.mockReturnValue({ findPost, patchPostCounts });
  mAuth.mockReturnValue({ accessToken: "tok", user: { id: 9, nickname: "나", profile_image: "me.jpg" }, refreshAccessToken: jest.fn() });
  fetchMock = jest.fn();
  (global as any).fetch = fetchMock;
  alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  serve();
});
afterEach(() => {
  alertSpy.mockRestore();
  errSpy.mockRestore();
});

const mount = async (id: number, userId?: number, onInvalid = jest.fn()) => {
  const hook = renderHook(() => usePostDetail(id, onInvalid, userId));
  await act(async () => {});
  return { ...hook, onInvalid };
};

describe("잘못된 글 id", () => {
  it.each([[0], [NaN]])("id=%s면 안내 후 onInvalidId, 아무것도 받지 않음", async (id) => {
    const { onInvalid } = await mount(id);
    expect(alertSpy).toHaveBeenCalledWith("잘못된 접근", "게시글을 찾지 못했어요.");
    expect(onInvalid).toHaveBeenCalledTimes(1);
    expect(mSession).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(patchPostCounts).not.toHaveBeenCalled();
  });
});

describe("조회수", () => {
  it("같은 글은 앱을 켠 동안 한 번만 올림", async () => {
    const id = newId();
    const a = await mount(id);
    a.unmount();
    await mount(id);
    const views = fetchMock.mock.calls.filter(([u]) => u.includes("/view"));
    expect(views).toEqual([[`http://api/community/posts/${id}/view`, { method: "POST" }]]);
  });

  it("조회 기록이 실패하면 다음에 열 때 다시 보냄", async () => {
    const id = newId();
    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes("/view")) throw new Error("net");
      return res({ count: 0, liked: false });
    });
    const a = await mount(id);
    a.unmount();
    await mount(id);
    expect(fetchMock.mock.calls.filter(([u]) => u.includes("/view"))).toHaveLength(2);
  });
});

describe("로딩·목록에서 받은 글", () => {
  it("목록에 없는 글이면 loading으로 시작해 받은 뒤 끝남", async () => {
    const id = newId();
    const { result } = renderHook(() => usePostDetail(id, jest.fn(), 9));
    expect(result.current.loading).toBe(true);
    expect(result.current.post).toBeNull();
    await act(async () => {});
    expect(result.current.loading).toBe(false);
    expect(result.current.post?.title).toBe("제목");
  });

  it("목록에서 받은 글이면 바로 그림(loading 없음, 사진·좋아요 수 그대로)", async () => {
    const id = newId();
    findPost.mockReturnValue({ id, title: "목록 글", image_urls: ["a.jpg"], likesCount: 7 });
    let resolve!: (v: any) => void;
    mSession.mockImplementation((url: string) => (url.endsWith("/comments") ? Promise.resolve(res([])) : new Promise((r) => (resolve = r))));
    const { result } = renderHook(() => usePostDetail(id, jest.fn(), 9));
    expect(result.current.loading).toBe(false);
    expect(result.current.post?.title).toBe("목록 글");
    expect(result.current.images).toEqual(["a.jpg"]);
    expect(result.current.likesCount).toBe(7);
    expect(result.current.commentsLoaded).toBe(false);
    await act(async () => resolve(res({ id, title: "서버 글" })));
    expect(result.current.post?.title).toBe("서버 글");
  });

});

describe("사진 칸 우선순위", () => {
  it.each([
    ["image_urls가 있으면 그것", { image_urls: ["1.jpg", "2.jpg"], image_url: "old.jpg" }, ["1.jpg", "2.jpg"]],
    ["image_urls가 빈 배열이면 image_url", { image_urls: [], image_url: "old.jpg" }, ["old.jpg"]],
    ["image_url이 빈 문자열이면 없음", { image_url: "" }, []],
  ])("%s", async (_l, extra, expected) => {
    serve({ post: res({ id: 1, user_id: 2, ...extra }) });
    const { result } = await mount(newId());
    expect(result.current.images).toEqual(expected);
  });
});

describe("받기 실패", () => {
  it("글을 못 받으면 오류 안내, 글은 비고 loading은 끝남", async () => {
    serve({ post: res(null, false, 404) });
    const { result } = await mount(newId(), 9);
    expect(alertSpy).toHaveBeenCalledWith("오류", "게시글을 불러오는 중 오류가 생겼어요.");
    expect(result.current.post).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  it("글 요청이 네트워크 예외여도 같은 안내", async () => {
    mSession.mockRejectedValue(new Error("offline"));
    const { result } = await mount(newId(), 9);
    expect(alertSpy).toHaveBeenCalledWith("오류", "게시글을 불러오는 중 오류가 생겼어요.");
    expect(result.current.loading).toBe(false);
  });

  it("댓글만 실패하면 글은 보여 주고 댓글은 '받지 못함'(오류 창 없음)", async () => {
    serve({ comments: res(null, false, 503) });
    const { result } = await mount(newId(), 9);
    expect(result.current.post?.title).toBe("제목");
    expect(result.current.comments).toEqual([]);
    expect(result.current.commentsLoaded).toBe(false);
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it("좋아요 수를 못 받으면 상세의 likes_count로", async () => {
    serve({ post: res({ id: 1, user_id: 2, likes_count: 12, likes: 0 }), likes: res(null, false) });
    const { result } = await mount(newId(), 9);
    expect(result.current.likesCount).toBe(12);
  });


  it("좋아요 응답의 count가 숫자가 아니면 0, liked는 그대로 반영", async () => {
    serve({ likes: res({ count: "5", liked: true }) });
    const { result } = await mount(newId(), 9);
    expect(result.current.likesCount).toBe(0);
    expect(result.current.liked).toBe(true);
  });
});

describe("좋아요 수 요청 주소·목록 반영", () => {
  it("userId가 있으면 user_id를 붙이고 없으면 안 붙임", async () => {
    const a = newId();
    await mount(a, 9);
    const b = newId();
    await mount(b);
    const urls = fetchMock.mock.calls.map(([u]) => u).filter((u: string) => u.includes("likes-count"));
    expect(urls).toEqual([`http://api/community/posts/${a}/likes-count?user_id=9`, `http://api/community/posts/${b}/likes-count`]);
  });

  it("받기 전엔 빈 값으로 덮지 않고, 받은 뒤 좋아요·댓글 수를 목록에 반영", async () => {
    const id = newId();
    serve({ comments: res([{ id: 1, post_id: id }, { id: 2, post_id: id }]), likes: res({ count: 4, liked: false }) });
    const { result } = renderHook(() => usePostDetail(id, jest.fn(), 9));
    expect(patchPostCounts).toHaveBeenNthCalledWith(1, id, {});
    await act(async () => {});
    expect(result.current.commentsLoaded).toBe(true);
    expect(patchPostCounts).toHaveBeenLastCalledWith(id, { likesCount: 4, commentsCount: 2 });
  });

  it("댓글을 못 받았으면 commentsCount는 보내지 않음", async () => {
    const id = newId();
    serve({ comments: res(null, false), likes: res({ count: 1, liked: false }) });
    await mount(id, 9);
    expect(patchPostCounts).toHaveBeenLastCalledWith(id, { likesCount: 1 });
  });
});

describe("댓글 쓰기", () => {
  it("공백뿐인 글은 보내지 않음", async () => {
    const txt = "   ";
    const { result } = await mount(newId(), 9);
    const ok = jest.fn();
    await act(() => result.current.submitComment(txt, ok));
    expect(mAuthFetch).not.toHaveBeenCalled();
    expect(ok).not.toHaveBeenCalled();
  });

  it("앞뒤 공백을 떼고 보내고, 서버 행에 내 닉네임·사진을 채워 붙임", async () => {
    const id = newId();
    mAuthFetch.mockResolvedValue(res({ id: 55, post_id: id, content: "안녕" }));
    const { result } = await mount(id, 9);
    const ok = jest.fn();
    await act(() => result.current.submitComment("  안녕  ", ok));
    const [url, init, auth] = mAuthFetch.mock.calls[0];
    expect(url).toBe("http://api/community/comments");
    expect(JSON.parse(init.body)).toEqual({ post_id: id, user_id: 9, content: "안녕" });
    expect(auth).toEqual({ token: "tok" });
    expect(result.current.comments).toEqual([{ id: 55, post_id: id, content: "안녕", nickname: "나", profile_image: "me.jpg" }]);
    expect(ok).toHaveBeenCalledTimes(1);
    expect(result.current.submittingComment).toBe(false);
  });

  it("서버가 닉네임을 주면 그것이 이김, 로그인 정보가 없으면 null", async () => {
    mAuth.mockReturnValue({ accessToken: null, user: null, refreshAccessToken: jest.fn() });
    mAuthFetch.mockResolvedValueOnce(res({ id: 1, nickname: "서버닉" })).mockResolvedValueOnce(res({ id: 2 }));
    const { result } = await mount(newId());
    await act(() => result.current.submitComment("a", jest.fn()));
    await act(() => result.current.submitComment("b", jest.fn()));
    expect(result.current.comments[0]).toMatchObject({ id: 1, nickname: "서버닉", profile_image: null });
    expect(result.current.comments[1]).toMatchObject({ id: 2, nickname: null, profile_image: null });
  });

  it("실패하면 안내만, onSuccess 없음, 버튼은 다시 풀림", async () => {
    mAuthFetch.mockResolvedValue(res(null, false, 500));
    const { result } = await mount(newId(), 9);
    const ok = jest.fn();
    await act(() => result.current.submitComment("글", ok));
    expect(alertSpy).toHaveBeenCalledWith("오류", "댓글 작성에 실패했어요.");
    expect(ok).not.toHaveBeenCalled();
    expect(result.current.submittingComment).toBe(false);
    expect(result.current.comments).toEqual([]);
  });

  it("보내는 중 다시 눌러도 한 번만 보냄", async () => {
    let resolve!: (v: any) => void;
    mAuthFetch.mockImplementation(() => new Promise((r) => (resolve = r)));
    const { result } = await mount(newId(), 9);
    let p1: Promise<void>;
    act(() => {
      p1 = result.current.submitComment("글", jest.fn());
    });
    await act(() => result.current.submitComment("글", jest.fn()));
    expect(mAuthFetch).toHaveBeenCalledTimes(1);
    expect(result.current.submittingComment).toBe(true);
    await act(async () => {
      resolve(res({ id: 3 }));
      await p1;
    });
    expect(result.current.comments).toHaveLength(1);
  });
});

describe("좋아요", () => {
  it("좋아요 여부를 못 받았으면(좋아요 수 실패) 보내지 않고 다시 불러옴", async () => {
    serve({ likes: res(null, false) });
    const { result } = await mount(newId(), 9);
    const before = mSession.mock.calls.length;
    await act(async () => {
      result.current.toggleLike();
    });
    expect(mAuthFetch).not.toHaveBeenCalled();
    expect(mSession.mock.calls.length).toBe(before + 2);
  });

  it("로그인했는데 liked가 안 오면 하트를 막음", async () => {
    serve({ likes: res({ count: 2 }) });
    const { result } = await mount(newId(), 9);
    await act(async () => {
      result.current.toggleLike();
    });
    expect(mAuthFetch).not.toHaveBeenCalled();
    expect(result.current.likesCount).toBe(2);
  });

  it("비로그인(userId 없음)은 liked가 없어도 누를 수 있음", async () => {
    serve({ likes: res({ count: 2 }) });
    mAuthFetch.mockResolvedValue(res({}));
    const { result } = await mount(newId());
    await act(() => result.current.toggleLike());
    expect(mAuthFetch).toHaveBeenCalledTimes(1);
    expect(JSON.parse(mAuthFetch.mock.calls[0][1].body)).toEqual({});
  });

  it("누르면 바로 +1, 서버 liked와 실제 수로 맞춤", async () => {
    const id = newId();
    serve({ likes: res({ count: 3, liked: false }) });
    mAuthFetch.mockResolvedValue(res({ liked: true }));
    const { result } = await mount(id, 9);
    fetchMock.mockResolvedValueOnce(res({ count: 10 }));
    await act(() => result.current.toggleLike());
    expect(mAuthFetch.mock.calls[0][0]).toBe(`http://api/community/posts/${id}/like-toggle`);
    expect(result.current.liked).toBe(true);
    expect(result.current.likesCount).toBe(10);
  });

  it("저장이 실패하면 하트·숫자를 되돌림", async () => {
    serve({ likes: res({ count: 3, liked: true }) });
    mAuthFetch.mockResolvedValue(res(null, false, 500));
    const { result } = await mount(newId(), 9);
    await act(() => result.current.toggleLike());
    expect(result.current.liked).toBe(true);
    expect(result.current.likesCount).toBe(3);
  });

  it("저장은 됐는데 숫자 받기가 실패하면 누른 뒤 숫자를 유지", async () => {
    serve({ likes: res({ count: 3, liked: true }) });
    mAuthFetch.mockResolvedValue(res({ liked: false }));
    const { result } = await mount(newId(), 9);
    fetchMock.mockRejectedValueOnce(new Error("net"));
    await act(() => result.current.toggleLike());
    expect(result.current.liked).toBe(false);
    expect(result.current.likesCount).toBe(2);
  });


  it("0에서 취소해도 음수가 되지 않음", async () => {
    serve({ likes: res({ count: 0, liked: true }) });
    mAuthFetch.mockImplementation(() => new Promise(() => {}));
    const { result } = await mount(newId(), 9);
    act(() => {
      result.current.toggleLike();
    });
    expect(result.current.liked).toBe(false);
    expect(result.current.likesCount).toBe(0);
  });

  it("보내는 중 다시 눌러도 한 번만 보냄", async () => {
    serve({ likes: res({ count: 1, liked: false }) });
    mAuthFetch.mockImplementation(() => new Promise(() => {}));
    const { result } = await mount(newId(), 9);
    act(() => {
      result.current.toggleLike();
    });
    act(() => {
      result.current.toggleLike();
    });
    expect(mAuthFetch).toHaveBeenCalledTimes(1);
    expect(result.current.likesCount).toBe(2);
  });

  it("다시 불러오는 중 누른 좋아요를 늦게 온 응답이 되돌리지 않음", async () => {
    serve({ likes: res({ count: 5, liked: false }) });
    mAuthFetch.mockResolvedValue(res({ liked: true }));
    const { result } = await mount(newId(), 9);
    let resolveLikes!: (v: any) => void;
    fetchMock.mockImplementationOnce(() => new Promise((r) => (resolveLikes = r)));
    let reload: Promise<void>;
    act(() => {
      reload = result.current.reload();
    });
    fetchMock.mockResolvedValueOnce(res({ count: 6 }));
    await act(() => result.current.toggleLike());
    await act(async () => {
      resolveLikes(res({ count: 5, liked: false }));
      await reload;
    });
    expect(result.current.liked).toBe(true);
    expect(result.current.likesCount).toBe(6);
  });
});

describe("댓글 지우기·겹친 불러오기", () => {
  it("지운 댓글은 다시 불러와도 되살아나지 않음", async () => {
    const id = newId();
    serve({ comments: res([{ id: 1, post_id: id }, { id: 2, post_id: id }]) });
    const { result } = await mount(id, 9);
    act(() => result.current.removeComment(1));
    expect(result.current.comments.map((c) => c.id)).toEqual([2]);
    await act(() => result.current.reload());
    expect(result.current.comments.map((c) => c.id)).toEqual([2]);
  });


  it("먼저 보낸 불러오기가 늦게 와도 나중 것을 덮지 않음", async () => {
    const id = newId();
    const { result } = await mount(id, 9);
    let resolveOld!: (v: any) => void;
    mSession.mockImplementationOnce(() => new Promise((r) => (resolveOld = r)));
    let p1: Promise<void>;
    act(() => {
      p1 = result.current.reload();
    });
    serve({ post: res({ id, user_id: 9, title: "새 글" }) });
    await act(() => result.current.reload());
    await act(async () => {
      resolveOld(res({ id, user_id: 9, title: "옛 글" }));
      await p1;
    });
    expect(result.current.post?.title).toBe("새 글");
  });
});
