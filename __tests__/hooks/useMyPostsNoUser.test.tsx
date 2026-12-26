// 내가 쓴 글 훅(useMyPosts) — 로그인 안 된 채로 다시 받기(포커스·당겨서 새로고침)를 불러도 전체 글을 받지 않음.
// 전엔 user_id 없는 주소로 100개씩 10쪽을 받은 뒤 전부 버렸음(2026-12-26 니루톡 하위 화면 리뷰)
import { renderHook, act } from "@testing-library/react-native";
import { useMyPosts } from "@/screens/community/hooks/useMyPosts";

const fetchMock = jest.fn();
const full = (from: number) =>
  Array.from({ length: 100 }, (_, i) => ({ id: from + i, user_id: 9, title: "t", content: "c", created_at: "2026-12-20T09:00:00", likes_count: 0, comments_count: 0 }));

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

test("userId 없이 refresh → 요청 0번, 로딩 꺼짐, 빈 목록", async () => {
  fetchMock.mockImplementation(async () => ({ ok: true, status: 200, json: async () => full(1) }));
  const { result } = renderHook(() => useMyPosts(undefined));
  await act(async () => {
    await result.current.refresh();
  });
  expect(fetchMock).not.toHaveBeenCalled();
  expect(result.current.loading).toBe(false);
  expect(result.current.posts).toEqual([]);
});

test("userId 있으면 그대로 user_id로 받음", async () => {
  fetchMock.mockImplementation(async () => ({ ok: true, status: 200, json: async () => [{ id: 1, user_id: 7, title: "내 글", content: "", created_at: "2026-12-20T09:00:00", likes_count: 0, comments_count: 0 }] }));
  const { result } = renderHook(() => useMyPosts("7"));
  await act(async () => {});
  expect(String(fetchMock.mock.calls[0][0])).toContain("user_id=7");
  expect(result.current.posts.map((p) => p.id)).toEqual([1]);
});
