import { renderHook, waitFor } from "@testing-library/react-native";

jest.mock("@/config/env", () => ({ ENV: { API_BASE_URL: "http://api" } }));
jest.mock("@/screens/community/utils/postSelectors", () => ({ registerEventBoards: jest.fn() }));

const board = { id: 1, key: "photo", title: "사진 자랑", description: null, require_image: true, starts_at: null, ends_at: null };

describe("useEventBoards 실패 응답", () => {
  it("한 번 받은 이벤트는 다음 요청이 500이어도 남는다", async () => {
    const { useEventBoards } = require("@/screens/community/hooks/useEventBoards");
    (global as any).fetch = jest.fn().mockResolvedValueOnce({ ok: true, json: async () => [board] });
    const first = renderHook(() => useEventBoards());
    await waitFor(() => expect(first.result.current).toHaveLength(1));
    first.unmount();

    (global as any).fetch = jest.fn().mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({}) });
    const second = renderHook(() => useEventBoards());
    await waitFor(() => expect((global as any).fetch).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 0));
    expect(second.result.current).toEqual([board]);
  });
});
