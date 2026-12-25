// 장소 상세 데이터 훅 usePlaceDetail — 기존 DetailScreen.test.tsx는 서버 401·500·오프라인 → error, refetch 성공만 봄.
// 여기선: 유튜버 추천 장소(supabase youtuber_places) 갈래의 값 채우기·실패, 장소가 바뀌면 옛 장소를 바로 비움(17차 버그 찾기 —
// 실패해도 옛 장소가 남지 않음), 같은 장소 다시 받기는 보던 장소 유지, 겹친 요청은 마지막 것만, 화면을 떠난 뒤 응답은 무시,
// 위키미디어 공용 사진이면 작가 표시(photo_credit), 유튜버 → 일반 갈래로 바뀌면 유튜버 정보 지움.
// 2026-12-25 오토파일럿(tests-screens-40). 공통 목은 __tests__/jest.setup.tsx
import { renderHook, act, waitFor } from "@testing-library/react-native";
import { usePlaceDetail } from "@/screens/search/hooks/usePlaceDetail";

const mockSessionFetch = jest.fn();
jest.mock("@/utils/sessionFetch", () => ({ sessionFetch: (...a: unknown[]) => mockSessionFetch(...a) }));
const mockSingle = jest.fn();
const mockFrom = jest.fn();
const mockEq = jest.fn();
jest.mock("@/utils/supabaseClient", () => ({
  supabase: {
    from: (t: string) => {
      mockFrom(t);
      return {
        select: () => ({
          eq: (col: string, v: unknown) => {
            mockEq(col, v);
            return { single: () => mockSingle() };
          },
        }),
      };
    },
  },
}));

const res = (status: number, body: unknown) =>
  ({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) }) as Response;
const placeBody = (id: number, name: string, extra: Record<string, unknown> = {}) => ({
  id,
  name,
  address: "도쿄",
  description: "",
  thumbnail_url: null,
  latitude: 35,
  longitude: 139,
  category: "attraction",
  ...extra,
});
// 손으로 푸는 응답
function deferred() {
  let resolve!: (r: Response) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<Response>((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("유튜버 추천 장소(supabase)", () => {
  test("youtuber_places에서 id로 받아 빈 값은 빈 문자열로, 유튜버 정보는 따로", async () => {
    mockSingle.mockResolvedValue({
      data: {
        id: 5,
        name: "이치란",
        address: null,
        latitude: 35.6,
        longitude: 139.7,
        category: "restaurant",
        info: null,
        thumbnail_url: null,
        youtuber: "먹방러",
        rating_note: "국물 진함",
        source_video_url: "https://youtu.be/x",
      },
      error: null,
    });
    const { result } = renderHook(() => usePlaceDetail(5, "youtuber"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockFrom).toHaveBeenCalledWith("youtuber_places");
    expect(mockEq).toHaveBeenCalledWith("id", 5);
    expect(mockSessionFetch).not.toHaveBeenCalled();
    expect(result.current.error).toBe(false);
    expect(result.current.place).toEqual({
      id: 5,
      name: "이치란",
      address: "",
      description: "",
      thumbnail_url: "",
      images: [],
      latitude: 35.6,
      longitude: 139.7,
      category: "restaurant",
      reviews: [],
    });
    expect(result.current.youtuberMeta).toEqual({ youtuber: "먹방러", sourceVideoUrl: "https://youtu.be/x", ratingNote: "국물 진함" });
  });

  test("supabase가 오류를 주면 error, 장소·유튜버 정보 없음", async () => {
    mockSingle.mockResolvedValue({ data: null, error: { message: "no rows" } });
    const { result } = renderHook(() => usePlaceDetail(5, "youtuber"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe(true);
    expect(result.current.place).toBeNull();
    expect(result.current.youtuberMeta).toBeNull();
  });

  test("같은 id라도 유튜버 → 일반 갈래로 바뀌면 다른 장소로 보고 비운 뒤 서버에서 받음", async () => {
    mockSingle.mockResolvedValue({
      data: { id: 5, name: "유튜버 곳", youtuber: "a", rating_note: null, source_video_url: null },
      error: null,
    });
    const { result, rerender } = renderHook(({ src }: { src?: "youtuber" }) => usePlaceDetail(5, src), {
      initialProps: { src: "youtuber" as "youtuber" | undefined },
    });
    await waitFor(() => expect(result.current.youtuberMeta).not.toBeNull());
    const d = deferred();
    mockSessionFetch.mockReturnValueOnce(d.promise);
    rerender({ src: undefined });
    expect(result.current.place).toBeNull();
    expect(result.current.youtuberMeta).toBeNull();
    expect(mockSessionFetch).toHaveBeenCalledWith("https://api.test/places/5");
    await act(async () => d.resolve(res(200, placeBody(5, "일반 곳"))));
    expect(result.current.place?.name).toBe("일반 곳");
  });
});

describe("서버 장소", () => {
  test("장소가 바뀌면 받는 동안 옛 장소를 비우고, 받기가 실패해도 옛 장소가 돌아오지 않음", async () => {
    mockSessionFetch.mockResolvedValueOnce(res(200, placeBody(1, "센소지")));
    const { result, rerender } = renderHook(({ id }: { id: number }) => usePlaceDetail(id), { initialProps: { id: 1 } });
    await waitFor(() => expect(result.current.place?.name).toBe("센소지"));
    const d = deferred();
    mockSessionFetch.mockReturnValueOnce(d.promise);
    rerender({ id: 2 });
    expect(result.current.place).toBeNull();
    expect(result.current.loading).toBe(true);
    await act(async () => d.resolve(res(500, {})));
    expect(result.current.error).toBe(true);
    expect(result.current.place).toBeNull();
  });

  test("같은 장소 다시 받기(refetch)는 받는 동안 보던 장소를 그대로 둠", async () => {
    mockSessionFetch.mockResolvedValueOnce(res(200, placeBody(1, "센소지")));
    const { result } = renderHook(() => usePlaceDetail(1));
    await waitFor(() => expect(result.current.place?.name).toBe("센소지"));
    const d = deferred();
    mockSessionFetch.mockReturnValueOnce(d.promise);
    act(() => {
      result.current.refetch();
    });
    expect(result.current.loading).toBe(true);
    expect(result.current.place?.name).toBe("센소지");
    await act(async () => d.resolve(res(200, placeBody(1, "센소지(새)"))));
    expect(result.current.place?.name).toBe("센소지(새)");
    expect(result.current.loading).toBe(false);
  });

  test("겹친 요청은 마지막 것만 — 먼저 보낸 요청이 늦게 성공·실패해도 무시", async () => {
    const first = deferred();
    const second = deferred();
    mockSessionFetch.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const { result } = renderHook(() => usePlaceDetail(1));
    act(() => {
      result.current.refetch();
    });
    await act(async () => second.resolve(res(200, placeBody(1, "새 응답"))));
    expect(result.current.place?.name).toBe("새 응답");
    expect(result.current.loading).toBe(false);
    await act(async () => first.reject(new TypeError("Network request failed")));
    expect(result.current.place?.name).toBe("새 응답");
    expect(result.current.error).toBe(false);
    expect(console.error).not.toHaveBeenCalled();
  });

  test("화면을 떠난 뒤 온 응답은 반영하지 않음(로그도 안 남김)", async () => {
    const d = deferred();
    mockSessionFetch.mockReturnValueOnce(d.promise);
    const { result, unmount } = renderHook(() => usePlaceDetail(1));
    const before = result.current;
    unmount();
    await act(async () => d.reject(new Error("late")));
    expect(console.error).not.toHaveBeenCalled();
    expect(before.loading).toBe(true);
  });

  test("위키미디어 공용 사진이면 photo_credit을 붙이고, images·reviews가 없으면 빈 배열", async () => {
    mockSessionFetch.mockResolvedValueOnce(
      res(200, placeBody(1, "브리지스톤 미술관", { thumbnail_url: "https://commons.wikimedia.org/wiki/Special:FilePath/Bridgestone_Museum.jpg" }))
    );
    const { result } = renderHook(() => usePlaceDetail(1));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.place).toMatchObject({ images: [], reviews: [] });
    expect(result.current.place?.photo_credit).toEqual({
      author: "david.orban",
      license: "CC BY 2.0",
      pageUrl: "https://commons.wikimedia.org/wiki/File:Bridgestone_Museum.jpg",
    });
    expect(result.current.youtuberMeta).toBeNull();
  });

  test("공용 사진이 아니면 photo_credit 없음", async () => {
    mockSessionFetch.mockResolvedValueOnce(res(200, placeBody(1, "센소지", { thumbnail_url: "https://example.com/a.jpg" })));
    const { result } = renderHook(() => usePlaceDetail(1));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.place?.photo_credit).toBeUndefined();
  });
});
