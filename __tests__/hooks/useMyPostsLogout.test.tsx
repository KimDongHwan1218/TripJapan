import { renderHook, waitFor, act } from "@testing-library/react-native";

const mockListPosts = jest.fn();
jest.mock("@/services/community", () => ({ listPosts: (...a: any[]) => mockListPosts(...a) }));

import { useMyPosts } from "@/screens/community/hooks/useMyPosts";

describe("useMyPosts 로그아웃", () => {
  beforeEach(() => mockListPosts.mockReset());

  it("userId가 없어지면 지난 사람 글을 비운다", async () => {
    mockListPosts.mockResolvedValue([{ id: 1, user_id: "7", title: "내 글" }]);
    const { result, rerender } = renderHook(({ id }: { id?: string }) => useMyPosts(id), { initialProps: { id: "7" } });
    await waitFor(() => expect(result.current.posts).toHaveLength(1));
    rerender({ id: undefined });
    expect(result.current.posts).toEqual([]);
    expect(result.current.loading).toBe(false);
  });

  it("받는 중에 로그아웃하면 늦게 온 응답을 버린다", async () => {
    let resolve!: (v: any) => void;
    mockListPosts.mockReturnValue(new Promise((r) => (resolve = r)));
    const { result, rerender } = renderHook(({ id }: { id?: string }) => useMyPosts(id), { initialProps: { id: "7" } });
    rerender({ id: undefined });
    await act(async () => resolve([{ id: 1, user_id: "7", title: "내 글" }]));
    expect(result.current.posts).toEqual([]);
    expect(result.current.loading).toBe(false);
  });
});
