// 둘러보기 장소 캐시 비우기(hooks/placeCacheBus) — 일정·즐겨찾기가 바뀌면 지도(usePlacesInBounds 5분)·목록(usePlaces 1분)
// 메모리 캐시를 비워 같은 키도 다시 받는지. 왜: 서버가 '이미 담은 곳'을 내린 새 순서가 캐시 끝날 때까지 안 보였음
// (docs/research/ranking.md 3절 API 변경안). 2026-12-25 오토파일럿
import { renderHook, waitFor } from "@testing-library/react-native";
import { usePlaces } from "@/screens/search/hooks/usePlaces";
import { usePlacesInBounds, type Bounds } from "@/screens/search/hooks/usePlacesInBounds";
import { clearPlaceListCaches } from "@/hooks/placeCacheBus";

let mockAuth: { user: { id: string } | null; accessToken: string | null } | null = null;
jest.mock("@/contexts/AuthContext", () => ({ useOptionalAuth: () => mockAuth }));
jest.mock("@/utils/supabaseClient", () => ({
  supabase: { from: () => ({ select: () => Promise.resolve({ data: [], error: null }) }) },
}));

const json = (body: unknown) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) } as Response);
const placesCalls = (m: jest.Mock) => m.mock.calls.filter(([u]) => String(u).includes("/places?"));

let fetchMock: jest.Mock;
beforeEach(() => {
  fetchMock = jest.fn(() => json([{ id: 1, name: "A", address: "", category: "cafe", thumbnail_url: "", latitude: 35.6, longitude: 139.7 }]));
  global.fetch = fetchMock as unknown as typeof fetch;
  mockAuth = { user: { id: "u1" }, accessToken: "tok-1" };
});

// 모듈 캐시가 테스트 사이에 남아서 테스트마다 다른 지역·영역을 씀
test("목록: 비운 뒤 같은 키를 다시 열면 캐시를 안 쓰고 다시 받음", async () => {
  const first = renderHook(() => usePlaces("cafe", "", "Tokyo"));
  await waitFor(() => expect(first.result.current.places).toHaveLength(1));
  first.unmount();
  // 비우기 전엔 1분 캐시로 다시 안 받음
  const again = renderHook(() => usePlaces("cafe", "", "Tokyo"));
  await waitFor(() => expect(again.result.current.places).toHaveLength(1));
  again.unmount();
  expect(placesCalls(fetchMock)).toHaveLength(1);

  clearPlaceListCaches("u1");
  const after = renderHook(() => usePlaces("cafe", "", "Tokyo"));
  await waitFor(() => expect(placesCalls(fetchMock)).toHaveLength(2));
  await waitFor(() => expect(after.result.current.places).toHaveLength(1));
});

test("지도: 비운 뒤 같은 영역을 다시 열면 다시 받음, 다른 사람 키는 남김", async () => {
  const b: Bounds = { minLat: 35.5, maxLat: 35.7, minLng: 139.6, maxLng: 139.8 };
  const first = renderHook(() => usePlacesInBounds(b, "cafe", ""));
  await waitFor(() => expect(first.result.current.places).toHaveLength(1));
  first.unmount();

  // 다른 사람(u2) 것만 비우면 u1 캐시는 그대로
  clearPlaceListCaches("u2");
  const kept = renderHook(() => usePlacesInBounds(b, "cafe", ""));
  await waitFor(() => expect(kept.result.current.places).toHaveLength(1));
  kept.unmount();
  expect(placesCalls(fetchMock)).toHaveLength(1);

  clearPlaceListCaches("u1");
  renderHook(() => usePlacesInBounds(b, "cafe", ""));
  await waitFor(() => expect(placesCalls(fetchMock)).toHaveLength(2));
});
