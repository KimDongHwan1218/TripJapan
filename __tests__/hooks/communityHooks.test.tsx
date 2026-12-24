// 타비톡 훅 — useEventBoards(+eventUntil·eventDday), useMyPosts, useProfile.
// 지켜야 할 과거 버그: 내가 쓴 글이 50개에서 잘림(23회차) → 100개씩 끝까지, 서버가 user_id를 무시해 남의 글이 섞임 → 앱에서도 거름,
// 쪽 경계 중복 → id로 한 번만, 늦게 온 첫 응답이 새로고침 결과를 덮어 지운 글이 되살아남(53회차) → 마지막 요청만.
// 프로필 실패를 빈 프로필로 삼키면 "다녀온 도시가 없어요"가 사실처럼 보였음(8회차) → failed, 글 목록만 실패하면 photosFailed.
// 이벤트 게시판은 못 받아도 조용히(타비톡은 그대로), 받으면 게시판 이름표 등록(getCategoryLabel).
// 2026-12-24 오토파일럿(tests-screens-19). 공통 목은 __tests__/jest.setup.tsx
import { renderHook, act, waitFor } from "@testing-library/react-native";
import { useEventBoards, eventUntil, eventDday } from "@/screens/community/hooks/useEventBoards";
import { useMyPosts } from "@/screens/community/hooks/useMyPosts";
import { useProfile } from "@/screens/community/hooks/useProfile";
import { getCategoryLabel } from "@/screens/community/utils/postSelectors";

const mockListPosts = jest.fn();
jest.mock("@/services/community", () => ({ listPosts: (p: unknown) => mockListPosts(p) }));
const mockSessionFetch = jest.fn();
jest.mock("@/utils/sessionFetch", () => ({ sessionFetch: (u: string) => mockSessionFetch(u) }));

const post = (id: number, user_id: number | string, extra: Record<string, unknown> = {}) => ({ id, user_id, ...extra });

beforeEach(() => {
  mockListPosts.mockReset();
  mockSessionFetch.mockReset();
  jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("eventUntil · eventDday", () => {
  it("마감일이 없으면 둘 다 null", () => {
    expect(eventUntil({ ends_at: null })).toBeNull();
    expect(eventDday(null)).toBeNull();
  });

  it("eventUntil은 'M월 D일까지'", () => {
    expect(eventUntil({ ends_at: "2026-12-31T23:59:00+09:00" })).toBe("12월 31일까지");
  });

  it("같은 날 마감이면 '오늘 마감', 사흘 뒤면 'D-3'", () => {
    const now = new Date(2026, 11, 24, 10, 0);
    expect(eventDday(new Date(2026, 11, 24, 23, 0).toISOString(), now)).toBe("오늘 마감");
    expect(eventDday(new Date(2026, 11, 27, 9, 0).toISOString(), now)).toBe("D-3");
  });

  it("마감 시각이 이미 지났으면(같은 날이라도) null", () => {
    const now = new Date(2026, 11, 24, 10, 0);
    expect(eventDday(new Date(2026, 11, 24, 9, 0).toISOString(), now)).toBeNull();
    expect(eventDday(new Date(2026, 11, 20).toISOString(), now)).toBeNull();
  });
});

describe("useEventBoards", () => {
  // 모듈 캐시가 있어서 순서대로: 실패 → 배열 아님 → 성공 → 캐시로 바로 보임
  it("요청이 실패해도 빈 목록 그대로(오류를 던지지 않음)", async () => {
    (global as any).fetch = jest.fn(() => Promise.reject(new Error("offline")));
    const { result } = renderHook(() => useEventBoards());
    await act(async () => {});
    expect(result.current).toEqual([]);
    expect((global as any).fetch).toHaveBeenCalledWith("https://api.test/community/events");
  });

  it("!ok나 배열 아닌 응답이면 빈 목록", async () => {
    (global as any).fetch = jest.fn(async () => ({ ok: true, json: async () => ({ error: "x" }) }));
    const { result } = renderHook(() => useEventBoards());
    await act(async () => {});
    expect(result.current).toEqual([]);
    (global as any).fetch = jest.fn(async () => ({ ok: false, json: async () => [{ key: "event_bad" }] }));
    const r2 = renderHook(() => useEventBoards());
    await act(async () => {});
    expect(r2.result.current).toEqual([]);
  });

  it("받으면 목록을 돌려주고 게시판 이름표를 등록한다", async () => {
    const list = [{ id: 1, key: "event_photo", title: "사진 자랑", description: null, require_image: true, starts_at: null, ends_at: null }];
    (global as any).fetch = jest.fn(async () => ({ ok: true, json: async () => list }));
    expect(getCategoryLabel("event_photo")).toBe("이벤트"); // 등록 전엔 기본 이름
    const { result } = renderHook(() => useEventBoards());
    await waitFor(() => expect(result.current).toEqual(list));
    expect(getCategoryLabel("event_photo")).toBe("사진 자랑");
  });

  it("다음에 여는 화면은 받아 둔 목록을 첫 렌더부터 보여 준다", () => {
    (global as any).fetch = jest.fn(() => new Promise(() => {})); // 새 요청은 끝나지 않음
    const { result } = renderHook(() => useEventBoards());
    expect(result.current.map((e) => e.key)).toEqual(["event_photo"]);
  });

  it("언마운트 뒤 온 응답은 무시한다", async () => {
    let resolve!: (v: unknown) => void;
    (global as any).fetch = jest.fn(() => new Promise((r) => (resolve = r)));
    const { result, unmount } = renderHook(() => useEventBoards());
    const before = result.current;
    unmount();
    await act(async () => resolve({ ok: true, json: async () => [{ key: "event_late", title: "늦음" }] }));
    expect(getCategoryLabel("event_late")).toBe("이벤트"); // 등록도 안 됨
    expect(result.current).toBe(before);
  });
});

describe("useMyPosts", () => {
  it("userId가 없으면 요청하지 않는다", () => {
    const { result } = renderHook(() => useMyPosts(undefined));
    expect(mockListPosts).not.toHaveBeenCalled();
    expect(result.current.loading).toBe(false);
    expect(result.current.posts).toEqual([]);
  });

  it("100개씩 끝까지 받고, 남의 글과 쪽 경계 중복은 거른다", async () => {
    const page1 = Array.from({ length: 100 }, (_, i) => post(i + 1, i === 5 ? 999 : 7)); // 6번은 남의 글
    const page2 = [post(100, 7), post(101, "7")]; // 100번은 쪽 경계 중복, user_id가 문자열이어도 내 글
    mockListPosts.mockResolvedValueOnce(page1).mockResolvedValueOnce(page2);
    const { result } = renderHook(() => useMyPosts("7"));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockListPosts).toHaveBeenNthCalledWith(1, { userId: "7", limit: 100, offset: 0 });
    expect(mockListPosts).toHaveBeenNthCalledWith(2, { userId: "7", limit: 100, offset: 100 });
    expect(mockListPosts).toHaveBeenCalledTimes(2); // 두 번째 쪽이 100개 미만이라 멈춤
    const ids = result.current.posts.map((p: any) => p.id);
    expect(ids).toHaveLength(100); // 101개 - 남의 글 1
    expect(ids).not.toContain(6);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("배열 아닌 응답(null)이면 거기서 멈추고 받은 만큼 보여 준다", async () => {
    mockListPosts.mockResolvedValueOnce(Array.from({ length: 100 }, (_, i) => post(i + 1, 7))).mockResolvedValueOnce(null);
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.posts).toHaveLength(100);
    expect(result.current.error).toBeNull();
  });

  it("1,000개에서 멈춘다(무한 반복 방지)", async () => {
    let n = 0;
    mockListPosts.mockImplementation(async () => Array.from({ length: 100 }, () => post(++n, 7)));
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockListPosts).toHaveBeenCalledTimes(10);
    expect(result.current.posts).toHaveLength(1000);
  });

  it("실패하면 오류 문구, refresh로 다시 받으면 오류가 풀린다", async () => {
    mockListPosts.mockRejectedValueOnce(new Error("HTTP 500"));
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.error).toBe("게시글을 불러오지 못했어요."));
    expect(result.current.loading).toBe(false);
    mockListPosts.mockResolvedValueOnce([post(1, 7)]);
    await act(async () => {
      await result.current.refresh();
    });
    expect(result.current.error).toBeNull();
    expect(result.current.posts).toHaveLength(1);
  });

  it("늦게 온 첫 응답이 나중 새로고침 결과를 덮지 않고, 로딩도 마지막 요청이 끝날 때 꺼진다", async () => {
    let first!: (v: unknown) => void;
    let second!: (v: unknown) => void;
    mockListPosts.mockImplementationOnce(() => new Promise((r) => (first = r))).mockImplementationOnce(() => new Promise((r) => (second = r)));
    const { result } = renderHook(() => useMyPosts("7"));
    let refreshing!: Promise<void>;
    act(() => {
      refreshing = result.current.refresh();
    });
    await act(async () => first([post(1, 7), post(2, 7)])); // 지우기 전 목록이 늦게 옴
    expect(result.current.posts).toEqual([]);
    expect(result.current.loading).toBe(true);
    await act(async () => {
      second([post(1, 7)]);
      await refreshing;
    });
    expect(result.current.posts.map((p: any) => p.id)).toEqual([1]);
    expect(result.current.loading).toBe(false);
  });
});

describe("useProfile", () => {
  const okJson = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
  const prof = { user: { id: 3, nickname: "여행자" }, badges: [] };

  it("userId가 없으면 요청 없이 로딩을 끈다", () => {
    const { result } = renderHook(() => useProfile(null));
    expect(result.current.loading).toBe(false);
    expect(mockSessionFetch).not.toHaveBeenCalled();
  });

  it("프로필과 사진 있는 글의 첫 사진을 모은다", async () => {
    mockSessionFetch.mockResolvedValue(okJson(prof));
    mockListPosts.mockResolvedValue([post(1, 3, { image_urls: ["https://a/1.jpg", "https://a/2.jpg"] }), post(2, 3, { image_urls: [] }), post(3, 3)]);
    const { result } = renderHook(() => useProfile(3));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockSessionFetch).toHaveBeenCalledWith("https://api.test/community/users/3/profile");
    expect(mockListPosts).toHaveBeenCalledWith({ userId: 3, limit: 60, offset: 0 });
    expect(result.current.profile).toEqual(prof);
    expect(result.current.photos).toEqual([{ id: 1, uri: "https://a/1.jpg" }]);
    expect(result.current.failed).toBe(false);
    expect(result.current.photosFailed).toBe(false);
  });

  it("프로필이 !ok면 빈 프로필이 아니라 failed", async () => {
    mockSessionFetch.mockResolvedValue({ ok: false, status: 404, json: async () => ({}) });
    mockListPosts.mockResolvedValue([]);
    const { result } = renderHook(() => useProfile(3));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.failed).toBe(true);
    expect(result.current.profile).toBeNull();
  });

  it("글 목록만 실패하면 프로필은 보여 주고 photosFailed, 배열 아닌 응답은 빈 사진(실패 아님)", async () => {
    mockSessionFetch.mockResolvedValue(okJson(prof));
    mockListPosts.mockRejectedValueOnce(new Error("HTTP 500"));
    const { result } = renderHook(() => useProfile(3));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.profile).toEqual(prof);
    expect(result.current.photosFailed).toBe(true);
    expect(result.current.photos).toEqual([]);

    mockListPosts.mockResolvedValueOnce(null);
    const r2 = renderHook(() => useProfile(4));
    await waitFor(() => expect(r2.result.current.loading).toBe(false));
    expect(r2.result.current.photosFailed).toBe(false);
  });

  it("reload는 화면을 그대로 둔 채(스피너 없이) 다시 받아 새 닉네임으로 바꾼다", async () => {
    mockSessionFetch.mockResolvedValueOnce(okJson(prof));
    mockListPosts.mockResolvedValue([]);
    const { result } = renderHook(() => useProfile(3));
    await waitFor(() => expect(result.current.profile).toEqual(prof));
    let resolve!: (v: unknown) => void;
    mockSessionFetch.mockImplementationOnce(() => new Promise((r) => (resolve = r)));
    act(() => result.current.reload());
    expect(result.current.loading).toBe(false); // 조용히 다시 받기
    expect(result.current.profile).toEqual(prof);
    const next = { ...prof, user: { id: 3, nickname: "새 이름" } };
    await act(async () => resolve(okJson(next)));
    expect(result.current.profile).toEqual(next);
  });

  it("실패 뒤 reload(다시 시도)는 스피너를 띄우고 성공하면 failed를 푼다", async () => {
    mockSessionFetch.mockRejectedValueOnce(new Error("network"));
    mockListPosts.mockResolvedValue([]);
    const { result } = renderHook(() => useProfile(3));
    await waitFor(() => expect(result.current.failed).toBe(true));
    let resolve!: (v: unknown) => void;
    mockSessionFetch.mockImplementationOnce(() => new Promise((r) => (resolve = r)));
    act(() => result.current.reload());
    expect(result.current.loading).toBe(true);
    expect(result.current.failed).toBe(false);
    await act(async () => resolve(okJson(prof)));
    expect(result.current.loading).toBe(false);
    expect(result.current.profile).toEqual(prof);
  });

  it("다른 사람으로 바뀐 뒤 늦게 온 이전 사람 프로필은 무시한다", async () => {
    const resolvers: Record<string, (v: unknown) => void> = {};
    mockSessionFetch.mockImplementation((u: string) => new Promise((r) => (resolvers[u] = r)));
    mockListPosts.mockResolvedValue([]);
    const { result, rerender } = renderHook(({ id }: { id: number }) => useProfile(id), { initialProps: { id: 1 } });
    rerender({ id: 2 });
    const p2 = { user: { id: 2 } };
    await act(async () => resolvers["https://api.test/community/users/2/profile"](okJson(p2)));
    await act(async () => resolvers["https://api.test/community/users/1/profile"](okJson({ user: { id: 1 } })));
    expect(result.current.profile).toEqual(p2);
  });
});
