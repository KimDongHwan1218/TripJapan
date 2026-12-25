// 홈 유튜버 PICK(screens/home/hooks/useYoutuberPicks) — fetchYoutuberPlaces 목으로: 일본어 이름 빼고 사진 있는 곳 먼저 8개,
// 실패하면 빈 목록(줄 숨김), 도시를 그대로 넘김. 2026-12-25 오토파일럿(tests-screens-58)
import { renderHook, waitFor } from "@testing-library/react-native";
import { useYoutuberPicks } from "@/screens/home/hooks/useYoutuberPicks";
import { fetchYoutuberPlaces } from "@/screens/search/hooks/usePlaces";

jest.mock("@/screens/search/hooks/usePlaces", () => ({ fetchYoutuberPlaces: jest.fn() }));
const mockFetch = fetchYoutuberPlaces as jest.Mock;
const place = (id: number, name: string, thumb: string | null = null) => ({ id, name, name_ko: null, thumbnail_url: thumb });

beforeEach(() => mockFetch.mockReset());

test("일본어 이름은 빼고, 사진 있는 곳이 먼저", async () => {
  mockFetch.mockResolvedValue([
    place(1, "이치란 라멘"),
    place(2, "一蘭ラーメン"),
    place(3, "블루보틀", "https://img.test/a.jpg"),
    place(4, "가짜 사진", "https://dummy.image/place_4.jpg"),
  ]);
  const { result } = renderHook(() => useYoutuberPicks("Tokyo"));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.places.map((p) => p.id)).toEqual([3, 1, 4]);
  expect(mockFetch).toHaveBeenCalledWith("", "", "Tokyo");
});

test("8개까지만", async () => {
  mockFetch.mockResolvedValue(Array.from({ length: 12 }, (_, i) => place(i, `장소 ${i}`)));
  const { result } = renderHook(() => useYoutuberPicks());
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.places).toHaveLength(8);
  expect(mockFetch).toHaveBeenCalledWith("", "", "");
});

test("실패하면 빈 목록으로 로딩 끝", async () => {
  mockFetch.mockRejectedValue(new Error("supabase 500"));
  const { result } = renderHook(() => useYoutuberPicks("Osaka"));
  expect(result.current.loading).toBe(true);
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.places).toEqual([]);
});
