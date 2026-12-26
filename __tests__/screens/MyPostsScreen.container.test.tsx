// 내가 쓴 글 — useMyPosts 훅(쪽 넘기기·내 글만 거르기·늦은 응답) + container(fetch 목: 401·500·다시 시도·포커스 새로고침·뒤로).
// view만 있던 테스트(MyPostsScreen.view.test.tsx)를 보충(테스트 94차, 2026-12-26 오토파일럿). 공통 목은 jest.setup.tsx
import React from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { render, screen, fireEvent, waitFor, act, renderHook } from "@testing-library/react-native";
import { useMyPosts } from "@/screens/community/hooks/useMyPosts";
import MyPostsContainer from "@/screens/community/MyPostsScreen.container";

const mockNav = { goBack: jest.fn(), navigate: jest.fn(), dispatch: jest.fn(), getParent: jest.fn() };
const mockParent = { navigate: jest.fn() };
let mockParams: { returnTo?: string } | undefined;
// 포커스 콜백을 잡아 두고 테스트에서 '다시 돌아옴'을 흉내 냄(첫 포커스는 마운트 때 실제처럼 부름)
const mockFocus: { cb: null | (() => void) } = { cb: null };
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => mockNav,
    useRoute: () => ({ params: mockParams }),
    useFocusEffect: (cb: () => void) => {
      mockFocus.cb = cb;
      R.useEffect(() => cb(), [cb]);
    },
  };
});
let mockUser: { id: string | number } | null = { id: 7 };
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: mockUser }) }));

type Raw = { id: number; user_id: number | string; title?: string; likes_count?: number; comments_count?: number };
const raw = (id: number, user_id: number | string = 7, over: Partial<Raw> = {}): Raw => ({
  id,
  user_id,
  title: `글 ${id}`,
  content: `본문 ${id}`,
  created_at: "2026-12-01T00:00:00Z",
  nickname: "여행자",
  ...over,
} as Raw);
const res = (status: number, body: unknown) =>
  ({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) }) as Response;
const offsetOf = (url: string) => Number(/offset=(\d+)/.exec(url)?.[1] ?? -1);

// 손으로 끝내는 응답 — 느린 응답·늦은 응답 순서를 정하려고
function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
}

let fetchMock: jest.Mock;
beforeEach(async () => {
  jest.clearAllMocks();
  mockParams = undefined;
  mockUser = { id: 7 };
  mockFocus.cb = null;
  mockNav.getParent.mockReturnValue(mockParent);
  await AsyncStorage.clear();
  fetchMock = jest.fn(() => Promise.resolve(res(200, [])));
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("useMyPosts (훅)", () => {
  test("userId가 없으면 요청하지 않고 빈 목록·로딩 아님", () => {
    const { result } = renderHook(() => useMyPosts(undefined));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.loading).toBe(false);
    expect(result.current.posts).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  test("주소에 user_id·limit=100·offset=0", async () => {
    renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const url = fetchMock.mock.calls[0][0] as string;
    expect(url).toContain("https://api.test/community/posts?");
    expect(url).toContain("user_id=7");
    expect(url).toContain("limit=100");
    expect(url).toContain("offset=0");
  });

  test("서버가 남의 글을 섞어 줘도 내 글만(숫자·문자 id 섞여도 같은 사람)", async () => {
    fetchMock.mockResolvedValueOnce(res(200, [raw(1, 7), raw(2, 8), raw(3, "7")]));
    const { result } = renderHook(() => useMyPosts(7 as unknown as string));
    await waitFor(() => expect(result.current.posts.map((p) => p.id)).toEqual([1, 3]));
  });

  test("likes_count/comments_count를 likesCount/commentsCount로", async () => {
    fetchMock.mockResolvedValueOnce(res(200, [raw(1, 7, { likes_count: 4, comments_count: 2 }), raw(2)]));
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.posts).toHaveLength(2));
    expect(result.current.posts[0].likesCount).toBe(4);
    expect(result.current.posts[0].commentsCount).toBe(2);
    expect(result.current.posts[1].likesCount).toBe(0);
  });

  test("정확히 100개면 다음 쪽(offset=100)을 받고, 빈 쪽에서 멈춤", async () => {
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(res(200, offsetOf(url) === 0 ? Array.from({ length: 100 }, (_, i) => raw(i + 1)) : [])),
    );
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.posts).toHaveLength(100));
    expect(fetchMock.mock.calls.map((c) => offsetOf(c[0]))).toEqual([0, 100]);
  });

  test("쪽마다 100개가 계속 와도 1,000개(10쪽)에서 멈춤", async () => {
    fetchMock.mockImplementation((url: string) => {
      const o = offsetOf(url);
      return Promise.resolve(res(200, Array.from({ length: 100 }, (_, i) => raw(o + i + 1))));
    });
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.posts).toHaveLength(1000));
    expect(fetchMock).toHaveBeenCalledTimes(10);
    expect(offsetOf(fetchMock.mock.calls[9][0])).toBe(900);
  });

  test("쪽 경계에서 같은 글이 두 번 오면 한 번만", async () => {
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(
        res(200, offsetOf(url) === 0 ? Array.from({ length: 100 }, (_, i) => raw(i + 1)) : [raw(100), raw(101)]),
      ),
    );
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.posts).toHaveLength(101));
    expect(new Set(result.current.posts.map((p) => p.id)).size).toBe(101);
  });

  test("500이면 오류 문구, 빈 목록, 로딩 끝", async () => {
    fetchMock.mockResolvedValueOnce(res(500, { error: "x" }));
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.error).toBe("게시글을 불러오지 못했어요."));
    expect(result.current.loading).toBe(false);
    expect(result.current.posts).toEqual([]);
  });

  test("네트워크 끊김(reject)도 같은 오류", async () => {
    fetchMock.mockRejectedValueOnce(new Error("Network request failed"));
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.error).toBe("게시글을 불러오지 못했어요."));
  });

  test("둘째 쪽이 500이면 첫 쪽까지 버리고 오류", async () => {
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(offsetOf(url) === 0 ? res(200, Array.from({ length: 100 }, (_, i) => raw(i + 1))) : res(500, {})),
    );
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.posts).toEqual([]);
  });

  test("의심점: 첫 쪽 응답이 배열이 아니면(서버 이상) 오류가 아니라 빈 목록", async () => {
    // 의심점: listPosts가 null을 주면 루프만 멈추고 error는 그대로 null → view는 "아직 쓴 글이 없어요"(빈 화면)를 그림.
    // 서버가 {error:...}를 200으로 주는 경우에만 생김 — 지금 서버는 오류를 4xx/5xx로 줘서 실제로 겪을 일은 드묾
    fetchMock.mockResolvedValueOnce(res(200, { error: "oops" }));
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBeNull();
    expect(result.current.posts).toEqual([]);
  });

  test("오류 뒤 refresh가 성공하면 오류가 지워지고 목록", async () => {
    fetchMock.mockResolvedValueOnce(res(500, {}));
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.error).not.toBeNull());
    fetchMock.mockResolvedValueOnce(res(200, [raw(5)]));
    await act(() => result.current.refresh());
    expect(result.current.error).toBeNull();
    expect(result.current.posts.map((p) => p.id)).toEqual([5]);
  });

  test("성공 뒤 refresh가 실패하면 목록은 남기고 error도 켬", async () => {
    fetchMock.mockResolvedValueOnce(res(200, [raw(1), raw(2)]));
    const { result } = renderHook(() => useMyPosts("7"));
    await waitFor(() => expect(result.current.posts).toHaveLength(2));
    fetchMock.mockResolvedValueOnce(res(503, {}));
    await act(() => result.current.refresh());
    expect(result.current.posts).toHaveLength(2);
    expect(result.current.error).toBe("게시글을 불러오지 못했어요.");
  });

  test("느린 처음 응답이 refresh 뒤에 와도 refresh 결과를 덮지 않음(지운 글 되살아남 막기)", async () => {
    const first = deferred<Response>();
    fetchMock.mockReturnValueOnce(first.promise);
    const { result } = renderHook(() => useMyPosts("7"));
    fetchMock.mockResolvedValueOnce(res(200, [raw(2)]));
    await act(() => result.current.refresh());
    expect(result.current.posts.map((p) => p.id)).toEqual([2]);
    expect(result.current.loading).toBe(false);
    await act(async () => first.resolve(res(200, [raw(1), raw(2)])));
    expect(result.current.posts.map((p) => p.id)).toEqual([2]);
  });

  test("먼저 끝난 옛 요청이 로딩을 끄지 않음", async () => {
    const first = deferred<Response>();
    const second = deferred<Response>();
    fetchMock.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const { result } = renderHook(() => useMyPosts("7"));
    act(() => {
      result.current.refresh();
    });
    await act(async () => first.resolve(res(200, [raw(1)])));
    expect(result.current.loading).toBe(true);
    expect(result.current.posts).toEqual([]);
    await act(async () => second.resolve(res(200, [raw(9)])));
    expect(result.current.loading).toBe(false);
    expect(result.current.posts.map((p) => p.id)).toEqual([9]);
  });

  test("옛 요청이 늦게 실패해도 새 결과에 오류를 띄우지 않음", async () => {
    const first = deferred<Response>();
    fetchMock.mockReturnValueOnce(first.promise);
    const { result } = renderHook(() => useMyPosts("7"));
    fetchMock.mockResolvedValueOnce(res(200, [raw(3)]));
    await act(() => result.current.refresh());
    await act(async () => first.reject(new Error("late")));
    expect(result.current.error).toBeNull();
    expect(result.current.posts.map((p) => p.id)).toEqual([3]);
  });

  test("userId가 바뀌면 새 사람으로 다시 받음", async () => {
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(res(200, url.includes("user_id=8") ? [raw(80, 8)] : [raw(70, 7)])),
    );
    const { result, rerender } = renderHook(({ id }: { id: string }) => useMyPosts(id), { initialProps: { id: "7" } });
    await waitFor(() => expect(result.current.posts.map((p) => p.id)).toEqual([70]));
    rerender({ id: "8" });
    await waitFor(() => expect(result.current.posts.map((p) => p.id)).toEqual([80]));
  });

  test("의심점: userId가 없어져도(로그아웃) 이전 글이 남음", async () => {
    // 의심점: effect가 userId 없으면 그냥 return — posts를 비우지 않음. 내 글 화면은 로그인한 내 정보에서만 들어가고
    // 로그아웃하면 스택이 로그인 화면으로 바뀌어 사용자가 이 상태를 볼 일은 거의 없음
    fetchMock.mockResolvedValueOnce(res(200, [raw(1)]));
    const { result, rerender } = renderHook(({ id }: { id?: string }) => useMyPosts(id), { initialProps: { id: "7" as string | undefined } });
    await waitFor(() => expect(result.current.posts).toHaveLength(1));
    rerender({ id: undefined });
    expect(result.current.posts).toHaveLength(1);
  });
});

describe("MyPostsScreen container (fetch 목)", () => {
  test("받는 중엔 로딩 점, 다 받으면 내 글 제목", async () => {
    const d = deferred<Response>();
    fetchMock.mockReturnValueOnce(d.promise);
    render(<MyPostsContainer />);
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    await act(async () => d.resolve(res(200, [raw(1, 7, { title: "오사카 맛집" }), raw(2, 9, { title: "남의 글" })])));
    expect(screen.getByText("오사카 맛집")).toBeTruthy();
    expect(screen.queryByText("남의 글")).toBeNull();
    expect(screen.queryByLabelText("불러오는 중")).toBeNull();
  });

  test("글이 없으면 '아직 쓴 글이 없어요'", async () => {
    render(<MyPostsContainer />);
    expect(await screen.findByText("아직 쓴 글이 없어요")).toBeTruthy();
  });

  test("500이면 '불러오지 못했어요' + 다시 시도로 다시 받아 그림", async () => {
    fetchMock.mockResolvedValueOnce(res(500, {}));
    render(<MyPostsContainer />);
    expect(await screen.findByText("불러오지 못했어요")).toBeTruthy();
    expect(screen.getByText("게시글을 불러오지 못했어요.")).toBeTruthy();
    fetchMock.mockResolvedValueOnce(res(200, [raw(3, 7, { title: "다시 받은 글" })]));
    fireEvent.press(screen.getByText("다시 시도"));
    expect(await screen.findByText("다시 받은 글")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("401도 같은 실패 화면(읽기 요청이라 토큰 갱신 없이 한 번만)", async () => {
    fetchMock.mockResolvedValue(res(401, { error: "unauthorized" }));
    render(<MyPostsContainer />);
    expect(await screen.findByText("불러오지 못했어요")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("저장된 토큰이 있으면 Authorization을 붙여 보냄", async () => {
    await AsyncStorage.setItem("accessToken", "tok-1");
    render(<MyPostsContainer />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect((fetchMock.mock.calls[0][1] as RequestInit).headers).toEqual({ Authorization: "Bearer tok-1" });
  });

  test("글을 누르면 PostDetailScreen에 postId", async () => {
    fetchMock.mockResolvedValueOnce(res(200, [raw(42, 7, { title: "누를 글" })]));
    render(<MyPostsContainer />);
    fireEvent.press(await screen.findByText("누를 글"));
    expect(mockNav.navigate).toHaveBeenCalledWith("PostDetailScreen", { postId: 42 });
  });

  test("returnTo 없으면 뒤로 = goBack", async () => {
    render(<MyPostsContainer />);
    await screen.findByText("아직 쓴 글이 없어요");
    fireEvent.press(screen.getByLabelText("뒤로"));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
    expect(mockNav.dispatch).not.toHaveBeenCalled();
  });

  test("내 정보에서 왔으면(returnTo) 뒤로 = 이 화면 빼고 그 탭으로", async () => {
    mockParams = { returnTo: "내 정보" };
    render(<MyPostsContainer />);
    await screen.findByText("아직 쓴 글이 없어요");
    fireEvent.press(screen.getByLabelText("뒤로"));
    expect(mockNav.goBack).not.toHaveBeenCalled();
    expect(mockNav.dispatch).toHaveBeenCalledTimes(1);
    expect(mockParent.navigate).toHaveBeenCalledWith("내 정보");
  });

  test("첫 포커스는 다시 받지 않고(훅이 받음), 돌아오면 다시 받음", async () => {
    fetchMock.mockResolvedValueOnce(res(200, [raw(1, 7, { title: "지울 글" })]));
    render(<MyPostsContainer />);
    await screen.findByText("지울 글");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fetchMock.mockResolvedValueOnce(res(200, []));
    await act(async () => mockFocus.cb?.());
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(await screen.findByText("아직 쓴 글이 없어요")).toBeTruthy();
    expect(screen.queryByText("지울 글")).toBeNull();
  });

  test("의심점: 돌아와서 다시 받기가 실패하면 받아 둔 목록 대신 오류 화면", async () => {
    // 의심점: 훅은 posts를 남기지만 view는 error가 있으면 목록 대신 EmptyState를 그림(MyPostsScreen.view.tsx의 error 분기).
    // 글 상세에서 돌아왔을 때 서버가 잠들어(콜드스타트 타임아웃) 실패하면 방금까지 보던 내 글 목록이 '불러오지 못했어요'로 바뀜 — 사용자가 겪음
    fetchMock.mockResolvedValueOnce(res(200, [raw(1, 7, { title: "보던 글" })]));
    render(<MyPostsContainer />);
    await screen.findByText("보던 글");
    fetchMock.mockResolvedValueOnce(res(500, {}));
    await act(async () => mockFocus.cb?.());
    expect(await screen.findByText("불러오지 못했어요")).toBeTruthy();
    expect(screen.queryByText("보던 글")).toBeNull();
  });

  test("돌아와서 받는 동안엔 로딩 점 대신 기존 목록 유지", async () => {
    fetchMock.mockResolvedValueOnce(res(200, [raw(1, 7, { title: "기존 글" })]));
    render(<MyPostsContainer />);
    await screen.findByText("기존 글");
    const d = deferred<Response>();
    fetchMock.mockReturnValueOnce(d.promise);
    await act(async () => mockFocus.cb?.());
    expect(screen.getByText("기존 글")).toBeTruthy();
    expect(screen.queryByLabelText("불러오는 중")).toBeNull();
    await act(async () => d.resolve(res(200, [raw(1, 7, { title: "기존 글" })])));
  });

  test("화면을 떠난 뒤 늦은 응답이 와도 오류 없이 끝남", async () => {
    const d = deferred<Response>();
    fetchMock.mockReturnValueOnce(d.promise);
    const errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    const { unmount } = render(<MyPostsContainer />);
    unmount();
    await act(async () => d.resolve(res(200, [raw(1)])));
    expect(errSpy).not.toHaveBeenCalled();
    errSpy.mockRestore();
  });

  test("의심점: 비로그인이면 요청 없이 '아직 쓴 글이 없어요'", async () => {
    // 의심점: user가 없으면 훅이 아무것도 안 하고 빈 목록 → '아직 쓴 글이 없어요'. 로그인 안내가 아님.
    // 진입점(내 정보 '내가 쓴 글')이 로그인 뒤에만 보여 실제로 겪을 일은 거의 없음
    mockUser = null;
    render(<MyPostsContainer />);
    expect(screen.getByText("아직 쓴 글이 없어요")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
