// 프로필 훅(screens/community/hooks/useProfile) — fetch 목으로: 프로필 + 사진 있는 글, 프로필 401·500이면 failed,
// 글 목록만 실패면 photosFailed(프로필은 보임), userId 없으면 요청 없음, reload는 조용히 다시. 2026-12-25 오토파일럿(tests-screens-58)
import { renderHook, waitFor, act } from "@testing-library/react-native";
import { useProfile } from "@/screens/community/hooks/useProfile";

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = (status: number) => ({ ok: false, status, json: async () => ({}) });
const PROFILE = { nickname: "여행자", profile_image_url: null, post_count: 2, badges: [{ city: "Tokyo", count: 1 }] };
const POSTS = [
  { id: 1, title: "a", content: "x", image_urls: ["https://img.test/1.jpg", "https://img.test/2.jpg"] },
  { id: 2, title: "b", content: "y", image_urls: [] },
];

let fetchMock: jest.Mock;
// 주소로 응답을 고름(프로필·글 목록이 동시에 나감)
function route(profile: () => unknown, posts: () => unknown) {
  fetchMock.mockImplementation(async (url: string) => (url.includes("/profile") ? profile() : posts()));
}
beforeEach(() => {
  fetchMock = jest.fn();
  (globalThis as any).fetch = fetchMock;
  jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

test("프로필과 사진 있는 글의 첫 사진만", async () => {
  route(() => ok(PROFILE), () => ok(POSTS));
  const { result } = renderHook(() => useProfile(7));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.profile?.nickname).toBe("여행자");
  expect(result.current.photos).toEqual([{ id: 1, uri: "https://img.test/1.jpg" }]);
  expect(result.current.failed).toBe(false);
  expect(result.current.photosFailed).toBe(false);
  const urls = fetchMock.mock.calls.map((c) => c[0] as string);
  expect(urls).toContain("https://api.test/community/users/7/profile");
  expect(urls.some((u) => u.includes("user_id=7") && u.includes("limit=60"))).toBe(true);
});

test.each([401, 500])("프로필 %i이면 failed(빈 프로필을 사실처럼 보이지 않게)", async (status) => {
  route(() => fail(status), () => ok(POSTS));
  const { result } = renderHook(() => useProfile(7));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.failed).toBe(true);
  expect(result.current.profile).toBeNull();
});

test("글 목록만 500이면 프로필은 보이고 photosFailed", async () => {
  route(() => ok(PROFILE), () => fail(500));
  const { result } = renderHook(() => useProfile(7));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.failed).toBe(false);
  expect(result.current.profile).not.toBeNull();
  expect(result.current.photosFailed).toBe(true);
  expect(result.current.photos).toEqual([]);
});

test("글 목록이 배열이 아니면 빈 사진, 실패 아님", async () => {
  route(() => ok(PROFILE), () => ok({ error: "x" }));
  const { result } = renderHook(() => useProfile(7));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.photos).toEqual([]);
  expect(result.current.photosFailed).toBe(false);
});

test("userId가 없으면 요청 없이 로딩 끝", async () => {
  const { result } = renderHook(() => useProfile(null));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(fetchMock).not.toHaveBeenCalled();
});

test("실패 뒤 reload → 성공하면 프로필", async () => {
  let n = 0;
  route(() => (n++ === 0 ? fail(500) : ok(PROFILE)), () => ok([]));
  const { result } = renderHook(() => useProfile(7));
  await waitFor(() => expect(result.current.failed).toBe(true));
  act(() => result.current.reload());
  await waitFor(() => expect(result.current.profile?.nickname).toBe("여행자"));
  expect(result.current.failed).toBe(false);
});

test("성공 뒤 reload는 스피너 없이 조용히 받음", async () => {
  route(() => ok(PROFILE), () => ok([]));
  const { result } = renderHook(() => useProfile(7));
  await waitFor(() => expect(result.current.loading).toBe(false));
  act(() => result.current.reload());
  expect(result.current.loading).toBe(false);
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(4));
});
