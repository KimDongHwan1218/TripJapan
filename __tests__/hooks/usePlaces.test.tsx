// 둘러보기·홈 PICK 장소 목록 훅 usePlaces — 로그인했으면 /places에 토큰, 메모리 캐시 키는 사용자별.
// 왜: 토큰이 없어 서버의 관심사 개인 항(interestOf(req.userId))이 늘 꺼져 있었음(docs/research/ranking.md 사절 0번 작업).
// 2026-12-25 오토파일럿
import { renderHook, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { usePlaces, cacheKey } from "@/screens/search/hooks/usePlaces";

let mockAuth: { user: { id: string } | null; accessToken: string | null } | null = null;
jest.mock("@/contexts/AuthContext", () => ({ useOptionalAuth: () => mockAuth }));
// 유튜버 추천(Supabase 직접 조회)은 빈 표로 — 이 테스트는 우리 서버 /places만 봄
jest.mock("@/utils/supabaseClient", () => ({
  supabase: { from: () => ({ select: () => Promise.resolve({ data: [], error: null }) }) },
}));

const json = (body: unknown) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) } as Response);
const placesCalls = (m: jest.Mock) => m.mock.calls.filter(([u]) => String(u).includes("/places?"));
const headersOf = (call: unknown[]) => ((call[1] ?? {}) as RequestInit).headers as Record<string, string> | undefined;

let fetchMock: jest.Mock;
beforeEach(() => {
  fetchMock = jest.fn(() => json([{ id: 1, name: "A", address: "", category: "cafe", thumbnail_url: "" }]));
  global.fetch = fetchMock as unknown as typeof fetch;
  mockAuth = null;
});

// 모듈 캐시(1분)가 테스트 사이에 남아서 테스트마다 다른 지역을 씀
test("로그인했으면 /places에 Bearer 토큰을 붙임", async () => {
  mockAuth = { user: { id: "u1" }, accessToken: "tok-1" };
  const { result } = renderHook(() => usePlaces("cafe", "", "Tokyo"));
  await waitFor(() => expect(result.current.places).toHaveLength(1));
  expect(headersOf(placesCalls(fetchMock)[0])?.Authorization).toBe("Bearer tok-1");
});

test("비로그인이면 Authorization 없이 보냄", async () => {
  const { result } = renderHook(() => usePlaces("cafe", "", "Osaka"));
  await waitFor(() => expect(result.current.places).toHaveLength(1));
  expect(headersOf(placesCalls(fetchMock)[0])?.Authorization).toBeUndefined();
});

test("캐시 키가 사용자별 — 다른 사람으로 바뀌면 캐시를 안 쓰고 그 사람 토큰으로 새로 받음", async () => {
  expect(cacheKey("cafe", "", "Kyoto", "u1")).not.toBe(cacheKey("cafe", "", "Kyoto", "u2"));
  expect(cacheKey("cafe", "", "Kyoto")).toBe(cacheKey("cafe", "", "Kyoto", "anon"));
  mockAuth = { user: { id: "u1" }, accessToken: "tok-1" };
  const { result, rerender } = renderHook(() => usePlaces("cafe", "", "Kyoto"));
  await waitFor(() => expect(result.current.places).toHaveLength(1));
  expect(placesCalls(fetchMock)).toHaveLength(1);
  mockAuth = { user: { id: "u2" }, accessToken: "tok-2" };
  rerender({});
  await waitFor(() => expect(placesCalls(fetchMock)).toHaveLength(2));
  expect(headersOf(placesCalls(fetchMock)[1])?.Authorization).toBe("Bearer tok-2");
});

// 기기 저장본도 사람별 — 응답에 개인화 순서·일정 표시(scheduled·near_m)가 담길 수 있어 계정을 바꾸면 앞사람 것이 잠깐 보였음(리뷰)
test("기기 저장본을 사용자 id가 든 키로 저장 — 다른 사람 키엔 없음", async () => {
  mockAuth = { user: { id: "u1" }, accessToken: "tok-1" };
  const { result, unmount } = renderHook(() => usePlaces("cafe", "", "Sapporo"));
  await waitFor(() => expect(result.current.places).toHaveLength(1));
  unmount();
  await waitFor(async () => expect(await AsyncStorage.getItem(`@places_first_v2:${cacheKey("cafe", "", "Sapporo", "u1")}`)).not.toBeNull());
  expect(await AsyncStorage.getItem(`@places_first_v2:${cacheKey("cafe", "", "Sapporo", "u2")}`)).toBeNull();
});
