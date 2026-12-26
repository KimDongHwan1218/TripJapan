// 핫페퍼 사진 훅 — 같은 장소 사진을 여러 번 묻지 않는지(2026-12-24 #272 점검)
// 예전: 응답이 오기 전에 목록 배열만 바뀌면(저장본 → 새로 받은 목록, 더 보기, 홈·일정 두 곳이 같은 추천 목록)
// 아직 known에 없다고 같은 id를 또 물었음.
import { renderHook, act, waitFor } from "@testing-library/react-native";

jest.mock("@/config/env", () => ({ ENV: { API_BASE_URL: "https://api.test" } }));

type Resolver = (v: unknown) => void;
let pending: Resolver[] = [];
let calls: string[] = [];

beforeEach(() => {
  require("@/hooks/useHotpepperPhotos")._resetHotpepperCache();
  pending = [];
  calls = [];
  (global as any).fetch = jest.fn((url: string) => {
    calls.push(url);
    return new Promise((resolve) => pending.push(resolve));
  });
});

const ok = (body: unknown) => ({ ok: true, json: async () => body });
const list = (ids: number[]) => ids.map((id) => ({ id, category: "restaurant", thumbnail_url: null as string | null }));

it("응답 전에 목록이 새 배열로 바뀌어도(같은 id) 한 번만 묻는다", async () => {
  const { useHotpepperPhotos } = require("@/hooks/useHotpepperPhotos");
  const { rerender, result } = renderHook(({ p }: { p: ReturnType<typeof list> }) => useHotpepperPhotos(p), { initialProps: { p: list([1, 2]) } });
  rerender({ p: list([1, 2]) }); // 저장본 → 새로 받은 목록
  rerender({ p: list([1, 2, 3]) }); // 더 보기
  expect(calls.length).toBe(2);
  expect(calls[0]).toContain("ids=1,2");
  expect(calls[1]).toContain("ids=3"); // 새로 생긴 것만
  await act(async () => {
    pending[0](ok({ 1: { photo: "https://imgfp.hotp.jp/1.jpg", credit: "c" } }));
    pending[1](ok({}));
  });
  await waitFor(() => expect(result.current[0].thumbnail_url).toBe("https://imgfp.hotp.jp/1.jpg"));
});

it("두 화면이 같은 목록을 동시에 써도 한 번만 묻는다", () => {
  const { useHotpepperPhotos } = require("@/hooks/useHotpepperPhotos");
  renderHook(() => useHotpepperPhotos(list([7, 8])));
  renderHook(() => useHotpepperPhotos(list([7, 8])));
  expect(calls.length).toBe(1);
});

it("실패하면 다음에 다시 묻지만, 다시 묻는 사이 다시 렌더돼도 겹쳐 묻지 않는다", async () => {
  const { useHotpepperPhotos } = require("@/hooks/useHotpepperPhotos");
  const { rerender } = renderHook(({ p }: { p: ReturnType<typeof list> }) => useHotpepperPhotos(p), { initialProps: { p: list([5]) } });
  await act(async () => {
    pending[0](Promise.reject(new Error("network")));
  });
  rerender({ p: list([5]) });
  rerender({ p: list([5]) });
  expect(calls.length).toBe(2);
});

it("다른 장소 사진이 와도 이미 사진 붙은 장소는 같은 객체 그대로(memo 행이 다시 안 그려지게)", async () => {
  const { useHotpepperPhotos } = require("@/hooks/useHotpepperPhotos");
  const p = list([11, 12]);
  const { rerender, result } = renderHook(({ p }: { p: ReturnType<typeof list> }) => useHotpepperPhotos(p), { initialProps: { p } });
  await act(async () => {
    pending[0](ok({ 11: { photo: "https://imgfp.hotp.jp/11.jpg", credit: "c" } }));
  });
  await waitFor(() => expect(result.current[0].thumbnail_url).toBe("https://imgfp.hotp.jp/11.jpg"));
  const first = result.current[0];
  // 더 보기: 같은 장소 객체 + 새 장소 → 새 장소 사진 응답(tick)
  rerender({ p: [...p, ...list([13])] });
  await act(async () => {
    pending[1](ok({ 13: { photo: "https://imgfp.hotp.jp/13.jpg", credit: "c" } }));
  });
  await waitFor(() => expect(result.current[2].thumbnail_url).toBe("https://imgfp.hotp.jp/13.jpg"));
  expect(result.current[0]).toBe(first);
  expect(result.current[1]).toBe(p[1]); // 사진 없는 곳은 원래 객체
});

it("유튜버 추천 장소(source=youtuber)는 다른 표 id라 묻지도, 같은 번호 사진을 붙이지도 않는다", async () => {
  const { useHotpepperPhotos } = require("@/hooks/useHotpepperPhotos");
  // 같은 번호 21의 places 가게 사진이 먼저 캐시에 들어온 상황
  const first = renderHook(() => useHotpepperPhotos(list([21])));
  await act(async () => {
    pending[0](ok({ 21: { photo: "https://imgfp.hotp.jp/21.jpg", credit: "c" } }));
  });
  await waitFor(() => expect(first.result.current[0].thumbnail_url).toBe("https://imgfp.hotp.jp/21.jpg"));
  const yt = [{ id: 21, category: "restaurant", thumbnail_url: null as string | null, source: "youtuber" }, { id: 22, category: "cafe", thumbnail_url: null as string | null, source: "youtuber" }];
  const { result } = renderHook(() => useHotpepperPhotos(yt));
  expect(calls.length).toBe(1); // 22를 새로 묻지 않음
  expect(result.current[0].thumbnail_url).toBeNull(); // 21번 가게 사진이 붙지 않음
});
