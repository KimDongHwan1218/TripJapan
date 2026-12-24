// 편의시설 종류(useFacilityKinds: 200·500·다시 시도), 사진 있는 곳 먼저(photoFirst), 최근 본 곳 지우기(clearRecentPlaces) — 테스트 27차
import { renderHook, waitFor, act } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

jest.mock("@/screens/search/hooks/usePlaces", () => ({}));

import { useFacilityKinds } from "@/screens/search/hooks/useFacilities";
import { photoFirst } from "@/hooks/useHotpepperPhotos";
import { addRecentPlace, clearRecentPlaces, useRecentPlaces } from "@/hooks/useRecentPlaces";

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  (global as any).fetch = fetchMock;
});

describe("useFacilityKinds", () => {
  // useCachedQuery 캐시가 모듈 전역 — 실패 테스트를 먼저(실패는 캐시에 안 남음), 성공은 마지막
  it("500이면 error에 상태 코드, data는 null", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500, json: async () => ({}) });
    const { result } = renderHook(() => useFacilityKinds());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toContain("500");
    expect(result.current.data).toBeNull();
    expect(String(fetchMock.mock.calls[0][0])).toBe("https://api.test/places/facilities/kinds");
  });

  it("실패 뒤 refresh하면 다시 요청해 목록을 받음", async () => {
    const kinds = [{ key: "locker", label: "코인락커", icon: "lock-closed", tone: "blue", count: 3 }];
    fetchMock.mockResolvedValueOnce({ ok: false, status: 503, json: async () => ({}) }).mockResolvedValueOnce({ ok: true, status: 200, json: async () => kinds });
    const { result } = renderHook(() => useFacilityKinds());
    await waitFor(() => expect(result.current.error).toContain("503"));
    await act(async () => {
      await result.current.refresh();
    });
    expect(result.current.data).toEqual(kinds);
    expect(result.current.error).toBeNull();
  });

  it("한 번 받은 뒤 다른 화면에서 다시 쓰면 요청 없이 바로", async () => {
    const { result } = renderHook(() => useFacilityKinds());
    expect(result.current.loading).toBe(false);
    expect(result.current.data?.[0].key).toBe("locker");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("photoFirst", () => {
  it("사진 있는 곳을 앞으로, 각 묶음 안의 순서는 유지", () => {
    const list = [
      { id: 1, thumbnail_url: null },
      { id: 2, thumbnail_url: "https://a.test/2.jpg" },
      { id: 3, thumbnail_url: "" },
      { id: 4, thumbnail_url: "https://a.test/4.jpg" },
    ];
    expect(photoFirst(list).map((p) => p.id)).toEqual([2, 4, 1, 3]);
  });
  it("http·더미 주소는 사진 없음으로 봄", () => {
    const list = [
      { id: 1, thumbnail_url: "http://a.test/1.jpg" },
      { id: 2, thumbnail_url: "https://dummy.image/2.jpg" },
      { id: 3, thumbnail_url: "https://ok.test/3.jpg" },
    ];
    expect(photoFirst(list).map((p) => p.id)).toEqual([3, 1, 2]);
  });
  it("전부 있거나 전부 없으면 같은 배열을 그대로 돌려줌(새 배열 안 만듦)", () => {
    const all = [{ thumbnail_url: "https://a.test/x.jpg" }];
    const none = [{ thumbnail_url: null }, {}];
    expect(photoFirst(all)).toBe(all);
    expect(photoFirst(none)).toBe(none);
    const empty: { thumbnail_url?: string | null }[] = [];
    expect(photoFirst(empty)).toBe(empty);
  });
});

describe("clearRecentPlaces", () => {
  it("구독 중인 훅이 빈 목록으로 바뀌고 저장소에도 빈 배열", async () => {
    const { result } = renderHook(() => useRecentPlaces());
    await act(async () => {
      await addRecentPlace({ placeId: 1, name: "센소지" });
    });
    await waitFor(() => expect(result.current.recent).toHaveLength(1));
    act(() => clearRecentPlaces());
    expect(result.current.recent).toEqual([]);
    expect(await AsyncStorage.getItem("recentPlaces:v1")).toBe("[]");
  });

  it("이름 없는 장소는 기록하지 않음", async () => {
    const { result } = renderHook(() => useRecentPlaces());
    await act(async () => {
      await addRecentPlace({ placeId: 2, name: "" });
    });
    expect(result.current.recent).toEqual([]);
  });
});
