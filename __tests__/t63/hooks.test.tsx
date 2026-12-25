// 63차: 글 상세 훅(usePostDetail), 애니 작품 목록 훅(useAnimeTitles), 최근 본 곳(RecentPlaces)
import React from "react";
import { Alert } from "react-native";
import { render, renderHook, act, fireEvent } from "@testing-library/react-native";

jest.mock("@/contexts/AuthContext", () => ({ useAuth: jest.fn() }));
jest.mock("@/contexts/CommunityContext", () => ({ useCommunity: jest.fn() }));

import { useAuth } from "@/contexts/AuthContext";
import { useCommunity } from "@/contexts/CommunityContext";
import { usePostDetail } from "@/screens/community/hooks/usePostDetail";
import { useAnimeTitles } from "@/screens/search/hooks/useAnimeTitles";
import { invalidateCachedQuery } from "@/hooks/useCachedQuery";
import RecentPlaces from "@/screens/search/components/RecentPlaces";
import { addRecentPlace, clearRecentPlaces } from "@/hooks/useRecentPlaces";

const flush = () => act(async () => {});
const res = (ok: boolean, body: any, status = ok ? 200 : 500) => ({ ok, status, json: async () => body }) as any;

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

describe("usePostDetail", () => {
  const patchPostCounts = jest.fn();
  let findPost: jest.Mock;
  let nextId = 1000;
  // 글마다 조회수를 한 번만 올리는 모듈 상태가 있어 테스트마다 다른 글 번호를 씀
  const id = () => ++nextId;
  type Routes = { post?: any; comments?: any; likes?: any; view?: any; toggle?: any; count?: any; comment?: any };
  const route = (r: Routes) => {
    let likeCalls = 0;
    return jest.spyOn(global, "fetch" as any).mockImplementation(async (url: any, init: any) => {
      const u = String(url);
      if (u.endsWith("/view")) return r.view ?? res(true, {});
      if (u.endsWith("/community/comments")) return r.comment ?? res(true, { id: 77, content: "c" });
      if (u.endsWith("/comments")) return r.comments ?? res(true, []);
      if (u.includes("/likes-count")) return (likeCalls++ > 0 && r.count) || (r.likes ?? res(true, { count: 0, liked: false }));
      if (u.endsWith("/like-toggle")) return r.toggle ?? res(true, { liked: true });
      return r.post ?? res(true, { id: 1, user_id: 2, title: "t" });
    });
  };
  beforeEach(() => {
    findPost = jest.fn(() => undefined);
    (useCommunity as jest.Mock).mockReturnValue({ findPost, patchPostCounts });
    (useAuth as jest.Mock).mockReturnValue({ accessToken: "tok", user: { nickname: "나", profile_image: "me.jpg" }, refreshAccessToken: jest.fn() });
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  it("잘못된 글 번호(0·NaN)면 안내하고 onInvalidId, 요청 없음", () => {
    const f = route({});
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const bad = jest.fn();
    renderHook(() => usePostDetail(NaN, bad));
    renderHook(() => usePostDetail(0, bad));
    expect(bad).toHaveBeenCalledTimes(2);
    expect(alert).toHaveBeenCalledWith("잘못된 접근", "게시글을 찾지 못했어요.");
    expect(f).not.toHaveBeenCalled();
  });

  it("목록에 없는 글은 loading으로 시작 → 받은 뒤 글·이미지 배열·좋아요", async () => {
    route({ post: res(true, { id: 1, user_id: 2, image_urls: ["a", "b"] }), likes: res(true, { count: 3, liked: true }) });
    const pid1 = id();
    const { result } = renderHook(() => usePostDetail(pid1, jest.fn(), 5));
    expect(result.current.loading).toBe(true);
    await flush();
    expect(result.current.loading).toBe(false);
    expect(result.current.images).toEqual(["a", "b"]);
    expect(result.current.likesCount).toBe(3);
    expect(result.current.liked).toBe(true);
    expect(result.current.commentsLoaded).toBe(true);
  });

  it("image_urls가 비면 image_url 하나, 둘 다 없으면 빈 배열", async () => {
    route({ post: res(true, { id: 1, user_id: 2, image_urls: [], image_url: "one" }) });
    const pid2 = id();
    const a = renderHook(() => usePostDetail(pid2, jest.fn()));
    await flush();
    expect(a.result.current.images).toEqual(["one"]);
    jest.restoreAllMocks();
    route({ post: res(true, { id: 1, user_id: 2, image_url: "" }) });
    const pid3 = id();
    const b = renderHook(() => usePostDetail(pid3, jest.fn()));
    await flush();
    expect(b.result.current.images).toEqual([]);
  });

  it("목록에서 받은 글이면 loading 없이 바로 그림", () => {
    route({});
    findPost.mockReturnValue({ id: 1, title: "목록", image_urls: ["x"], likesCount: 4 });
    const pid4 = id();
    const { result } = renderHook(() => usePostDetail(pid4, jest.fn()));
    expect(result.current.loading).toBe(false);
    expect(result.current.post?.title).toBe("목록");
    expect(result.current.images).toEqual(["x"]);
    expect(result.current.likesCount).toBe(4);
  });

  it("글 받기 실패면 오류 창, loading은 끝남", async () => {
    route({ post: res(false, null, 502) });
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const pid5 = id();
    const { result } = renderHook(() => usePostDetail(pid5, jest.fn()));
    await flush();
    expect(alert).toHaveBeenCalledWith("오류", "게시글을 불러오는 중 오류가 생겼어요.");
    expect(result.current.loading).toBe(false);
  });

  it("댓글만 실패하면 글은 보이고 commentsLoaded false(댓글 수를 0으로 덮지 않음)", async () => {
    route({ comments: res(false, null) });
    const pid6 = id();
    const { result } = renderHook(() => usePostDetail(pid6, jest.fn()));
    await flush();
    expect(result.current.post).not.toBeNull();
    expect(result.current.commentsLoaded).toBe(false);
    expect(patchPostCounts).not.toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ commentsCount: 0 }));
  });

  it("좋아요 수 받기 실패면 글의 likes_count", async () => {
    route({ post: res(true, { id: 1, user_id: 2, likes_count: 9 }), likes: res(false, null) });
    const pid7 = id();
    const { result } = renderHook(() => usePostDetail(pid7, jest.fn()));
    await flush();
    expect(result.current.likesCount).toBe(9);
  });

  it("조회수는 같은 글에 한 번만 올림", async () => {
    const f = route({});
    const pid = id();
    renderHook(() => usePostDetail(pid, jest.fn()));
    renderHook(() => usePostDetail(pid, jest.fn()));
    await flush();
    expect(f.mock.calls.filter((c: any[]) => String(c[0]).endsWith("/view"))).toHaveLength(1);
  });

  it("빈 댓글은 보내지 않음, 등록하면 내 닉네임으로 붙이고 onSuccess", async () => {
    const f = route({});
    const pid8 = id();
    const { result } = renderHook(() => usePostDetail(pid8, jest.fn(), 5));
    await flush();
    const ok = jest.fn();
    await act(() => result.current.submitComment("   ", ok));
    expect(f.mock.calls.some((c: any[]) => String(c[0]).endsWith("/community/comments"))).toBe(false);
    await act(() => result.current.submitComment(" 안녕 ", ok));
    const call: any = f.mock.calls.find((c: any[]) => String(c[0]).endsWith("/community/comments"))!;
    expect(JSON.parse(call[1].body).content).toBe("안녕");
    expect(call[1].headers.Authorization).toBe("Bearer tok");
    expect(ok).toHaveBeenCalled();
    expect(result.current.comments.at(-1)).toMatchObject({ id: 77, nickname: "나", profile_image: "me.jpg" });
  });

  it("댓글 등록 실패면 오류 창, onSuccess 없음", async () => {
    route({ comment: res(false, null, 500) });
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const pid9 = id();
    const { result } = renderHook(() => usePostDetail(pid9, jest.fn()));
    await flush();
    const ok = jest.fn();
    await act(() => result.current.submitComment("hi", ok));
    expect(alert).toHaveBeenCalledWith("오류", "댓글 작성에 실패했어요.");
    expect(ok).not.toHaveBeenCalled();
    expect(result.current.submittingComment).toBe(false);
  });

  it("좋아요 실패면 하트·숫자 되돌림", async () => {
    route({ likes: res(true, { count: 2, liked: false }), toggle: res(false, null) });
    const pid10 = id();
    const { result } = renderHook(() => usePostDetail(pid10, jest.fn(), 5));
    await flush();
    await act(() => result.current.toggleLike());
    expect(result.current.liked).toBe(false);
    expect(result.current.likesCount).toBe(2);
  });

  it("좋아요 성공이면 서버 숫자로 맞춤", async () => {
    route({ likes: res(true, { count: 2, liked: false }), count: res(true, { count: 10 }) });
    const pid11 = id();
    const { result } = renderHook(() => usePostDetail(pid11, jest.fn(), 5));
    await flush();
    await act(() => result.current.toggleLike());
    expect(result.current.liked).toBe(true);
    expect(result.current.likesCount).toBe(10);
  });

  it("내 좋아요 여부를 모르면 누르지 않고 다시 받음", async () => {
    const f = route({ likes: res(true, { count: 1 }) });
    const pid12 = id();
    const { result } = renderHook(() => usePostDetail(pid12, jest.fn(), 5));
    await flush();
    await act(async () => {
      result.current.toggleLike();
    });
    await flush();
    expect(f.mock.calls.some((c: any[]) => String(c[0]).endsWith("/like-toggle"))).toBe(false);
    expect(f.mock.calls.filter((c: any[]) => String(c[0]).endsWith(`/comments`))).toHaveLength(2);
  });

  it("댓글 지우기는 목록에서 뺌", async () => {
    route({ comments: res(true, [{ id: 1, post_id: 1 }, { id: 2, post_id: 1 }]) });
    const pid13 = id();
    const { result } = renderHook(() => usePostDetail(pid13, jest.fn()));
    await flush();
    act(() => result.current.removeComment(1));
    expect(result.current.comments.map((c) => c.id)).toEqual([2]);
  });
});

describe("useAnimeTitles", () => {
  beforeEach(() => invalidateCachedQuery());

  it("skip이면 받지 않고 빈 목록", () => {
    const f = jest.spyOn(global, "fetch" as any);
    const { result } = renderHook(() => useAnimeTitles(true));
    expect(result.current.titles).toEqual([]);
    expect(result.current.loading).toBe(false);
    expect(f).not.toHaveBeenCalled();
  });

  it("받는 중 → 목록", async () => {
    jest.spyOn(global, "fetch" as any).mockResolvedValue(res(true, [{ id: 1, title: "너의 이름은", cover_image_url: null, spot_count: 3 }]));
    const { result } = renderHook(() => useAnimeTitles(false));
    expect(result.current.loading).toBe(true);
    await flush();
    expect(result.current.titles).toHaveLength(1);
    expect(result.current.error).toBeNull();
  });

  it("서버 오류는 빈 목록이 아니라 오류, 다시 시도로 회복", async () => {
    const f = jest.spyOn(global, "fetch" as any).mockResolvedValueOnce(res(false, null, 502)).mockResolvedValueOnce(res(true, [{ id: 2 }]));
    const { result } = renderHook(() => useAnimeTitles(false));
    await flush();
    expect(result.current.error).toBeTruthy();
    expect(result.current.titles).toEqual([]);
    await act(async () => {
      await result.current.refresh();
    });
    expect(f).toHaveBeenCalledTimes(2);
    expect(result.current.titles).toEqual([{ id: 2 }]);
    expect(result.current.error).toBeNull();
  });

  it("배열이 아닌 응답은 빈 목록", async () => {
    jest.spyOn(global, "fetch" as any).mockResolvedValue(res(true, { items: [] }));
    const { result } = renderHook(() => useAnimeTitles(false));
    await flush();
    expect(result.current.titles).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it("두 번째 화면은 캐시로 바로 보임(요청 한 번)", async () => {
    const f = jest.spyOn(global, "fetch" as any).mockResolvedValue(res(true, [{ id: 1 }]));
    renderHook(() => useAnimeTitles(false));
    await flush();
    const { result } = renderHook(() => useAnimeTitles(false));
    expect(result.current.loading).toBe(false);
    expect(result.current.titles).toEqual([{ id: 1 }]);
    await flush();
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe("RecentPlaces", () => {
  beforeEach(async () => {
    await act(async () => clearRecentPlaces());
  });

  it("본 곳이 없으면 아무것도 그리지 않음", async () => {
    const { toJSON } = render(<RecentPlaces onOpen={jest.fn()} />);
    await flush();
    expect(toJSON()).toBeNull();
  });

  it("본 곳을 최근 순으로 보이고 누르면 onOpen", async () => {
    await act(async () => {
      await addRecentPlace({ placeId: 1, name: "센소지", category: "attraction", thumbnail_url: null });
      await addRecentPlace({ placeId: 2, name: "도쿄타워", category: "attraction", thumbnail_url: null });
    });
    const onOpen = jest.fn();
    const r = render(<RecentPlaces onOpen={onOpen} />);
    await flush();
    expect(r.getByText("최근 본 곳")).toBeTruthy();
    const labels = r.getAllByLabelText(/다시 보기$/).map((n) => n.props.accessibilityLabel);
    expect(labels).toEqual(["도쿄타워 다시 보기", "센소지 다시 보기"]);
    fireEvent.press(r.getByLabelText("센소지 다시 보기"));
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ placeId: 1 }));
  });

  it("같은 장소를 다시 보면 맨 앞으로 하나만, 이름 없으면 기록 안 함", async () => {
    await act(async () => {
      await addRecentPlace({ placeId: 1, name: "A" });
      await addRecentPlace({ placeId: 2, name: "B" });
      await addRecentPlace({ placeId: 1, name: "A" });
      await addRecentPlace({ placeId: 3, name: "" });
    });
    const r = render(<RecentPlaces onOpen={jest.fn()} />);
    await flush();
    expect(r.getAllByLabelText(/다시 보기$/).map((n) => n.props.accessibilityLabel)).toEqual(["A 다시 보기", "B 다시 보기"]);
  });

  it("지우기를 누르면 구역이 사라짐", async () => {
    await act(async () => {
      await addRecentPlace({ placeId: 1, name: "A" });
    });
    const r = render(<RecentPlaces onOpen={jest.fn()} />);
    await flush();
    await act(async () => {
      fireEvent.press(r.getByText("지우기"));
    });
    expect(r.toJSON()).toBeNull();
  });
});
