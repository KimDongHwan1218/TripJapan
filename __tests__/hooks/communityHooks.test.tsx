// 화면 테스트 74차 — 니루톡 훅(useMyPosts·useProfile·useEventBoards)과 이벤트 마감 표기(eventUntil·eventDday).
// 내가 쓴 글: 100개씩 끝까지·남의 글 거르기·중복 제거·늦은 응답 무시. 프로필: 프로필 실패/사진만 실패/다시 받기.
// 이벤트 게시판은 모듈 캐시가 테스트 사이에 남음 — 그 describe 안 테스트는 순서대로 이어 씀(resetModules 방식은 act 경고가 나서 피함).
import { renderHook, act, waitFor } from "@testing-library/react-native";
import { useMyPosts } from "@/screens/community/hooks/useMyPosts";
import { useProfile } from "@/screens/community/hooks/useProfile";
import { eventUntil, eventDday, useEventBoards } from "@/screens/community/hooks/useEventBoards";
import { getCategoryLabel } from "@/screens/community/utils/postSelectors";
import { listPosts } from "@/services/community";

jest.mock("@/services/community", () => ({ listPosts: jest.fn() }));
const listMock = listPosts as jest.Mock;

const post = (id: number, user_id: number | string = 7, extra: Record<string, unknown> = {}) => ({ id, user_id, ...extra });
const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
};
let fetchMock: jest.Mock;
const realFetch = global.fetch;
const res = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body }) as unknown as Response;

beforeEach(() => {
  listMock.mockReset();
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterAll(() => {
  global.fetch = realFetch;
});

describe("useMyPosts", () => {
  it("userId가 없으면 요청하지 않고 빈 목록·로딩 꺼짐", () => {
    const { result } = renderHook(() => useMyPosts(undefined));
    expect(listMock).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ posts: [], loading: false, error: null });
  });

  it("100개 미만이 오면 한 쪽만 받고, 남의 글은 거른다", async () => {
    listMock.mockResolvedValueOnce([post(1), post(2, 8), post(3, "7")]);
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(listMock).toHaveBeenCalledTimes(1);
    expect(listMock).toHaveBeenCalledWith({ userId: "7", limit: 100, offset: 0 });
    expect(result.current.posts.map((p) => p.id)).toEqual([1, 3]);
  });

  it("쪽이 꽉 차면 다음 쪽을 받고, 쪽 경계 중복은 한 번만", async () => {
    const page1 = Array.from({ length: 100 }, (_, i) => post(i + 1));
    listMock.mockResolvedValueOnce(page1).mockResolvedValueOnce([post(100), post(101)]);
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(listMock).toHaveBeenNthCalledWith(2, { userId: "7", limit: 100, offset: 100 });
    expect(result.current.posts).toHaveLength(101);
  });

  it("최대 1,000개(10쪽)까지만 받는다", async () => {
    let n = 0;
    listMock.mockImplementation(async () => Array.from({ length: 100 }, () => post(++n)));
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(listMock).toHaveBeenCalledTimes(10);
    expect(result.current.posts).toHaveLength(1000);
  });

  it("배열 아닌 응답(null)이면 거기서 멈추고 받은 만큼만", async () => {
    listMock.mockResolvedValueOnce(Array.from({ length: 100 }, (_, i) => post(i + 1))).mockResolvedValueOnce(null);
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.posts).toHaveLength(100);
    expect(result.current.error).toBeNull();
  });

  it("실패하면 한국어 오류 문구", async () => {
    listMock.mockRejectedValueOnce(new Error("HTTP 500"));
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.error).toBe("게시글을 불러오지 못했어요."));
    expect(result.current.loading).toBe(false);
  });

  it("늦게 온 처음 응답이 새로고침 결과를 덮지 않는다", async () => {
    const first = deferred<unknown[]>();
    listMock.mockReturnValueOnce(first.promise).mockResolvedValueOnce([post(2)]);
    const { result } = renderHook(() => useMyPosts("7"));
    await act(async () => {
      await result.current.refresh();
    });
    expect(result.current.posts.map((p) => p.id)).toEqual([2]);
    expect(result.current.loading).toBe(false);
    await act(async () => {
      first.resolve([post(1), post(2)]);
    });
    expect(result.current.posts.map((p) => p.id)).toEqual([2]);
  });

  it("새로고침 실패 시 이전 목록은 그대로 두고 오류만", async () => {
    listMock.mockResolvedValueOnce([post(1)]).mockRejectedValueOnce(new Error("x"));
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.posts).toHaveLength(1));
    await act(async () => {
      await result.current.refresh();
    });
    expect(result.current.posts).toHaveLength(1);
    expect(result.current.error).toBe("게시글을 불러오지 못했어요.");
  });
});

describe("useProfile", () => {
  const profile = { nickname: "여행자", badges: [] };

  it("userId가 null이면 요청 없이 로딩 끝", () => {
    const { result } = renderHook(() => useProfile(null));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ profile: null, loading: false, failed: false });
  });

  it("프로필과 사진 있는 글의 첫 사진을 모은다", async () => {
    fetchMock.mockResolvedValue(res(profile));
    listMock.mockResolvedValue([post(1, 7, { image_urls: ["a", "b"] }), post(2, 7, { image_urls: [] }), post(3)]);
    const { result } = renderHook(() => useProfile(7));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/community/users/7/profile");
    expect(listMock).toHaveBeenCalledWith({ userId: 7, limit: 60, offset: 0 });
    expect(result.current.profile).toEqual(profile);
    expect(result.current.photos).toEqual([{ id: 1, uri: "a" }]);
    expect(result.current.photosFailed).toBe(false);
  });

  it("프로필이 !ok면 실패(빈 프로필을 사실처럼 보이지 않게)", async () => {
    fetchMock.mockResolvedValue(res({}, 404));
    listMock.mockResolvedValue([]);
    const { result } = renderHook(() => useProfile(7));
    await waitFor(() => expect(result.current.failed).toBe(true));
    expect(result.current.profile).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  it("글 목록만 실패하면 프로필은 보이고 photosFailed", async () => {
    fetchMock.mockResolvedValue(res(profile));
    listMock.mockRejectedValue(new Error("x"));
    const { result } = renderHook(() => useProfile(7));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.failed).toBe(false);
    expect(result.current.profile).toEqual(profile);
    expect(result.current.photosFailed).toBe(true);
    expect(result.current.photos).toEqual([]);
  });

  it("글 목록이 배열이 아니면(null) 사진 실패가 아니라 빈 목록", async () => {
    fetchMock.mockResolvedValue(res(profile));
    listMock.mockResolvedValue(null);
    const { result } = renderHook(() => useProfile(7));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.photosFailed).toBe(false);
    expect(result.current.photos).toEqual([]);
  });

  it("reload는 스피너 없이 조용히 다시 받는다", async () => {
    fetchMock.mockResolvedValueOnce(res(profile)).mockResolvedValueOnce(res({ nickname: "새이름" }));
    listMock.mockResolvedValue([]);
    const { result } = renderHook(() => useProfile(7));
    await waitFor(() => expect(result.current.profile).toEqual(profile));
    act(() => result.current.reload());
    expect(result.current.loading).toBe(false);
    await waitFor(() => expect(result.current.profile).toEqual({ nickname: "새이름" }));
  });

  it("실패 뒤 reload는 스피너를 띄우고 failed를 지운다", async () => {
    fetchMock.mockRejectedValueOnce(new Error("net")).mockResolvedValueOnce(res(profile));
    listMock.mockResolvedValue([]);
    const { result } = renderHook(() => useProfile(7));
    await waitFor(() => expect(result.current.failed).toBe(true));
    act(() => result.current.reload());
    expect(result.current.loading).toBe(true);
    expect(result.current.failed).toBe(false);
    await waitFor(() => expect(result.current.profile).toEqual(profile));
  });

  it("userId가 다른 사람으로 바뀌면 다시 받는다", async () => {
    fetchMock.mockResolvedValue(res(profile));
    listMock.mockResolvedValue([]);
    const { result, rerender } = renderHook(({ id }: { id: number }) => useProfile(id), { initialProps: { id: 7 } });
    await waitFor(() => expect(result.current.loading).toBe(false));
    rerender({ id: 9 });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock.mock.calls[1][0]).toBe("https://api.test/community/users/9/profile");
  });
});

describe("eventUntil·eventDday", () => {
  it("마감이 없으면 null", () => {
    expect(eventUntil({ ends_at: null })).toBeNull();
    expect(eventDday(null)).toBeNull();
  });

  it("마감일을 'M월 D일까지'로", () => {
    expect(eventUntil({ ends_at: new Date(2026, 11, 31, 23, 0).toISOString() })).toBe("12월 31일까지");
  });

  it("오늘 늦게 끝나면 '오늘 마감', 사흘 뒤면 D-3", () => {
    const now = new Date(2026, 11, 25, 10, 0);
    expect(eventDday(new Date(2026, 11, 25, 23, 59).toISOString(), now)).toBe("오늘 마감");
    expect(eventDday(new Date(2026, 11, 28, 0, 0).toISOString(), now)).toBe("D-3");
  });

  it("이미 지났으면(오늘 아침에 끝난 것 포함) null", () => {
    const now = new Date(2026, 11, 25, 10, 0);
    expect(eventDday(new Date(2026, 11, 24, 23, 0).toISOString(), now)).toBeNull();
    expect(eventDday(new Date(2026, 11, 25, 9, 0).toISOString(), now)).toBeNull();
  });
});

describe("useEventBoards(모듈 캐시 — 아래 테스트는 순서대로 캐시를 이어 씀)", () => {
  const ev = { id: 1, key: "event_photo", title: "사진 자랑", description: null, require_image: true, starts_at: null, ends_at: null };

  it("처음엔 빈 목록, 받으면 열린 이벤트와 게시판 이름을 등록한다", async () => {
    fetchMock.mockResolvedValue(res([ev]));
    const { result } = renderHook(() => useEventBoards());
    expect(result.current).toEqual([]);
    await waitFor(() => expect(result.current).toEqual([ev]));
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/community/events");
    expect(getCategoryLabel("event_photo")).toBe("사진 자랑");
  });

  it("두 번째 화면은 캐시로 바로 보인다", () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(() => useEventBoards());
    expect(result.current).toEqual([ev]);
  });

  it("네트워크 오류·배열 아닌 응답은 조용히 무시(받아 둔 목록 유지)", async () => {
    fetchMock.mockRejectedValueOnce(new Error("net"));
    const a = renderHook(() => useEventBoards());
    await act(async () => {});
    expect(a.result.current).toEqual([ev]);
    fetchMock.mockResolvedValueOnce(res({ error: "x" }));
    const b = renderHook(() => useEventBoards());
    await act(async () => {});
    expect(b.result.current).toEqual([ev]);
  });

  // 의심(74차): 서버가 !ok(콜드스타트 502 등)면 []를 받은 것처럼 캐시를 비워, 앞서 받아 둔 이벤트까지 사라진다.
  // 네트워크 오류(catch)는 캐시를 지키는데 !ok만 다르게 다뤄짐 — 현재 동작을 기록
  it("서버 !ok면 빈 목록으로 캐시를 덮는다(현재 동작)", async () => {
    fetchMock.mockResolvedValueOnce(res({}, 502));
    const { result } = renderHook(() => useEventBoards());
    expect(result.current).toEqual([ev]);
    await waitFor(() => expect(result.current).toEqual([]));
  });
});
