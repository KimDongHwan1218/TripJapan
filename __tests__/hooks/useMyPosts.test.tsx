// 내 글(useMyPosts) — 처음·당겨서 새로고침은 끝까지, 돌아올 때(refreshFirstPage)는 첫 쪽만 받아 오래된 글은 지난 목록에서 이어 붙임
// (code-review.md 니루톡·일정 6). listPosts는 목.
import { renderHook, act, waitFor } from "@testing-library/react-native";
import { useMyPosts } from "@/screens/community/hooks/useMyPosts";

const mockList = jest.fn();
jest.mock("@/services/community", () => ({ listPosts: (q: unknown) => mockList(q) }));

const post = (id: number, user_id = "u1") => ({ id, user_id, title: `글 ${id}` });
// id 내림차순 n개(최신부터)
const range = (from: number, n: number) => Array.from({ length: n }, (_, i) => post(from - i));

beforeEach(() => mockList.mockReset());

test("처음엔 100개씩 끝까지 받음", async () => {
  mockList.mockImplementation(async ({ offset }: { offset: number }) => (offset === 0 ? range(250, 100) : offset === 100 ? range(150, 100) : range(50, 50)));
  const { result } = renderHook(() => useMyPosts("u1"));
  await waitFor(() => expect(result.current.posts).toHaveLength(250));
  expect(mockList).toHaveBeenCalledTimes(3);
});

test("돌아올 땐 첫 쪽만 — 지운 최신 글은 빠지고, 오래된 글은 지난 목록 그대로", async () => {
  mockList.mockImplementation(async ({ offset }: { offset: number }) => (offset === 0 ? range(250, 100) : offset === 100 ? range(150, 100) : range(50, 50)));
  const { result } = renderHook(() => useMyPosts("u1"));
  await waitFor(() => expect(result.current.posts).toHaveLength(250));
  // 글 249를 지움 → 첫 쪽은 250, 248..150(100개)
  mockList.mockReset();
  mockList.mockImplementation(async () => [post(250), ...range(248, 99)]);
  await act(async () => result.current.refreshFirstPage());
  expect(mockList).toHaveBeenCalledTimes(1);
  const ids = result.current.posts.map((p) => p.id);
  expect(ids).not.toContain(249);
  expect(ids).toHaveLength(249);
  expect(ids[0]).toBe(250);
  expect(ids[ids.length - 1]).toBe(1);
  expect(new Set(ids).size).toBe(ids.length); // 겹친 글 없음
});

test("첫 쪽이 꽉 차지 않으면 그게 전체 — 예전처럼 통째로 바꿈", async () => {
  mockList.mockResolvedValueOnce(range(30, 30));
  const { result } = renderHook(() => useMyPosts("u1"));
  await waitFor(() => expect(result.current.posts).toHaveLength(30));
  mockList.mockResolvedValueOnce(range(30, 29)); // 맨 끝(1번) 글을 지움
  await act(async () => result.current.refreshFirstPage());
  expect(result.current.posts.map((p) => p.id)).not.toContain(1);
  expect(result.current.posts).toHaveLength(29);
});

test("당겨서 새로고침(refresh)은 전부 다시", async () => {
  mockList.mockResolvedValue(range(10, 10));
  const { result } = renderHook(() => useMyPosts("u1"));
  await waitFor(() => expect(result.current.posts).toHaveLength(10));
  mockList.mockClear();
  mockList.mockImplementation(async ({ offset }: { offset: number }) => (offset === 0 ? range(200, 100) : range(100, 100)));
  await act(async () => result.current.refresh());
  expect(result.current.posts).toHaveLength(200);
});
