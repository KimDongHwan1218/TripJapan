// 홈 '유튜버 PICK' 줄 훅 — 일본어 이름 빼기, 사진 있는 곳 먼저, 8개까지, 실패는 빈 줄, 도시 바뀌면 다시 받기
// 테스트 23차: 테스트가 없던 곳
import { renderHook, waitFor } from "@testing-library/react-native";
import { useYoutuberPicks } from "@/screens/home/hooks/useYoutuberPicks";

jest.mock("@/screens/search/hooks/usePlaces", () => ({ fetchYoutuberPlaces: jest.fn() }));
const { fetchYoutuberPlaces } = jest.requireMock("@/screens/search/hooks/usePlaces") as { fetchYoutuberPlaces: jest.Mock };

const pl = (id: number, name: string, thumb: string | null = null, name_ko: string | null = null) =>
  ({ id, name, name_ko, thumbnail_url: thumb }) as any;

beforeEach(() => fetchYoutuberPlaces.mockReset());

it("일본어 이름은 빼고, 사진 있는 곳을 먼저 둔다", async () => {
  fetchYoutuberPlaces.mockResolvedValue([
    pl(1, "이치란 라멘"),
    pl(2, "一蘭"), // 일본어 → 뺌
    pl(3, "一蘭 本店", null, "이치란 본점"), // 한국어 이름이 있으면 남김
    pl(4, "도톤보리", "https://img.test/4.jpg"),
    pl(5, "가짜 사진", "https://dummy.image/place_5.jpg"), // 더미 주소는 사진 없음 취급
  ]);
  const { result } = renderHook(() => useYoutuberPicks("Osaka"));
  expect(result.current.loading).toBe(true);
  await waitFor(() => expect(result.current.loading).toBe(false));
  const ids = result.current.places.map((p: any) => p.id);
  expect(ids[0]).toBe(4);
  expect(ids).not.toContain(2);
  expect(ids.sort()).toEqual([1, 3, 4, 5]);
  expect(fetchYoutuberPlaces).toHaveBeenCalledWith("", "", "Osaka");
});

it("8개까지만", async () => {
  fetchYoutuberPlaces.mockResolvedValue(Array.from({ length: 12 }, (_, i) => pl(i, `장소 ${i}`)));
  const { result } = renderHook(() => useYoutuberPicks());
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.places).toHaveLength(8);
  expect(fetchYoutuberPlaces).toHaveBeenCalledWith("", "", "");
});

it("실패하면 빈 목록, 로딩은 끝난다", async () => {
  fetchYoutuberPlaces.mockRejectedValue(new Error("x"));
  const { result } = renderHook(() => useYoutuberPicks("Tokyo"));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.places).toEqual([]);
});

it("도시가 바뀌면 다시 받고, 늦게 온 옛 도시 결과는 버린다", async () => {
  let resolveOld: (v: unknown) => void = () => {};
  fetchYoutuberPlaces.mockReturnValueOnce(new Promise((r) => (resolveOld = r)));
  fetchYoutuberPlaces.mockResolvedValueOnce([pl(10, "오사카성")]);
  const { result, rerender } = renderHook(({ r }: { r: string }) => useYoutuberPicks(r), { initialProps: { r: "Tokyo" } });
  rerender({ r: "Osaka" });
  await waitFor(() => expect(result.current.places.map((p: any) => p.id)).toEqual([10]));
  resolveOld([pl(99, "도쿄타워")]);
  await new Promise((res) => setTimeout(res, 0));
  expect(result.current.places.map((p: any) => p.id)).toEqual([10]);
});
