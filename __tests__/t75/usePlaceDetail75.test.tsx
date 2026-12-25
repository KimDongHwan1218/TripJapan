// 75차: usePlaceDetail — 서버 상세/유튜버(Supabase) 두 갈래, 실패, 장소 바뀜 비우기, 늦은 응답 무시, 언마운트 뒤 무시
import { renderHook, waitFor, act } from "@testing-library/react-native";

const mockSessionFetch = jest.fn();
jest.mock("@/utils/sessionFetch", () => ({ sessionFetch: (...a: unknown[]) => mockSessionFetch(...a) }));

const mockSingle = jest.fn();
const mockEq = jest.fn(() => ({ single: mockSingle }));
const mockSelect = jest.fn(() => ({ eq: mockEq }));
const mockFrom = jest.fn(() => ({ select: mockSelect }));
jest.mock("@/utils/supabaseClient", () => ({ supabase: { from: (...a: unknown[]) => mockFrom(...(a as [])) } }));

import { usePlaceDetail } from "@/screens/search/hooks/usePlaceDetail";

const ok = (data: unknown) => ({ ok: true, status: 200, json: async () => data });

beforeEach(() => {
  mockSessionFetch.mockReset();
  mockSingle.mockReset();
  mockFrom.mockClear();
  mockEq.mockClear();
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => (console.error as jest.Mock).mockRestore());

describe("usePlaceDetail", () => {
  it("서버 상세: /places/:id를 부르고 images·reviews가 없으면 빈 배열로 채움", async () => {
    mockSessionFetch.mockResolvedValue(ok({ id: 7, name: "센소지", address: "a", description: "d", thumbnail_url: "https://x/y.jpg" }));
    const { result } = renderHook(() => usePlaceDetail(7));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockSessionFetch).toHaveBeenCalledWith("https://api.test/places/7");
    expect(result.current.place?.images).toEqual([]);
    expect(result.current.place?.reviews).toEqual([]);
    expect(result.current.youtuberMeta).toBeNull();
    expect(result.current.error).toBe(false);
  });

  it("서버 상세: 받은 images·reviews는 그대로 둠", async () => {
    mockSessionFetch.mockResolvedValue(ok({ id: 1, name: "n", images: ["i1"], reviews: [{ id: 3 }] }));
    const { result } = renderHook(() => usePlaceDetail(1));
    await waitFor(() => expect(result.current.place).not.toBeNull());
    expect(result.current.place?.images).toEqual(["i1"]);
    expect(result.current.place?.reviews).toHaveLength(1);
  });

  it("서버가 404면 error=true, place는 null", async () => {
    mockSessionFetch.mockResolvedValue({ ok: false, status: 404, json: async () => ({}) });
    const { result } = renderHook(() => usePlaceDetail(9));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe(true);
    expect(result.current.place).toBeNull();
  });

  it("네트워크 예외도 error=true", async () => {
    mockSessionFetch.mockRejectedValue(new Error("net"));
    const { result } = renderHook(() => usePlaceDetail(9));
    await waitFor(() => expect(result.current.error).toBe(true));
    expect(result.current.loading).toBe(false);
  });

  it("유튜버 장소: youtuber_places에서 읽고 메타를 채움, 서버는 안 부름", async () => {
    mockSingle.mockResolvedValue({
      data: { id: "y1", name: "라멘", address: null, latitude: 35, longitude: 139, category: "맛집", info: null, thumbnail_url: null, youtuber: "쯔양", rating_note: "맛있음", source_video_url: "https://yt/v" },
      error: null,
    });
    const { result } = renderHook(() => usePlaceDetail("y1", "youtuber"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockFrom).toHaveBeenCalledWith("youtuber_places");
    expect(mockEq).toHaveBeenCalledWith("id", "y1");
    expect(mockSessionFetch).not.toHaveBeenCalled();
    expect(result.current.place).toMatchObject({ id: "y1", address: "", description: "", images: [], reviews: [] });
    expect(result.current.youtuberMeta).toEqual({ youtuber: "쯔양", sourceVideoUrl: "https://yt/v", ratingNote: "맛있음" });
  });

  it("[현재 동작 기록] 유튜버 장소 사진이 없으면 thumbnail_url이 null이 아니라 빈 문자열", async () => {
    mockSingle.mockResolvedValue({ data: { id: "y2", name: "n", thumbnail_url: null, youtuber: "a" }, error: null });
    const { result } = renderHook(() => usePlaceDetail("y2", "youtuber"));
    await waitFor(() => expect(result.current.place).not.toBeNull());
    expect(result.current.place?.thumbnail_url).toBe("");
  });

  it("유튜버 Supabase 오류면 error=true", async () => {
    mockSingle.mockResolvedValue({ data: null, error: { message: "no row" } });
    const { result } = renderHook(() => usePlaceDetail("y3", "youtuber"));
    await waitFor(() => expect(result.current.error).toBe(true));
    expect(result.current.place).toBeNull();
  });

  it("장소가 바뀌면 받기 전에 이전 장소를 비움(실패해도 A가 남지 않음)", async () => {
    mockSessionFetch.mockResolvedValueOnce(ok({ id: 1, name: "A" }));
    const { result, rerender } = renderHook(({ id }: { id: number }) => usePlaceDetail(id), { initialProps: { id: 1 } });
    await waitFor(() => expect(result.current.place?.name).toBe("A"));
    mockSessionFetch.mockRejectedValueOnce(new Error("x"));
    rerender({ id: 2 });
    await waitFor(() => expect(result.current.error).toBe(true));
    expect(result.current.place).toBeNull();
  });

  it("같은 장소 refetch는 들고 있던 place를 비우지 않음", async () => {
    mockSessionFetch.mockResolvedValueOnce(ok({ id: 1, name: "A" }));
    const { result } = renderHook(() => usePlaceDetail(1));
    await waitFor(() => expect(result.current.place?.name).toBe("A"));
    let resolve: (v: unknown) => void = () => {};
    mockSessionFetch.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    act(() => {
      result.current.refetch();
    });
    expect(result.current.loading).toBe(true);
    expect(result.current.place?.name).toBe("A");
    await act(async () => resolve(ok({ id: 1, name: "A2" })));
    expect(result.current.place?.name).toBe("A2");
  });

  it("먼저 보낸 요청이 늦게 와도 마지막 요청 결과만 반영", async () => {
    let first: (v: unknown) => void = () => {};
    mockSessionFetch.mockReturnValueOnce(new Promise((r) => (first = r)));
    const { result } = renderHook(() => usePlaceDetail(1));
    mockSessionFetch.mockResolvedValueOnce(ok({ id: 1, name: "새것" }));
    await act(async () => {
      await result.current.refetch();
    });
    expect(result.current.place?.name).toBe("새것");
    await act(async () => first(ok({ id: 1, name: "옛것" })));
    expect(result.current.place?.name).toBe("새것");
    expect(result.current.loading).toBe(false);
  });

  it("언마운트 뒤 도착한 응답은 반영하지 않음(경고 없음)", async () => {
    let resolve: (v: unknown) => void = () => {};
    mockSessionFetch.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    const { result, unmount } = renderHook(() => usePlaceDetail(1));
    unmount();
    await act(async () => resolve(ok({ id: 1, name: "늦음" })));
    expect(result.current.place).toBeNull();
  });
});
