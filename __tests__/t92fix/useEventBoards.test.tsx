// 테스트 92차 의심점 고침 — 서버가 실패(500)하면 이전에 받은 이벤트 목록(캐시)을 지우지 않음
import { renderHook, act } from "@testing-library/react-native";
import { useEventBoards } from "@/screens/community/hooks/useEventBoards";

const EV = { id: 1, key: "event_photo", title: "사진 자랑", description: null, require_image: true, starts_at: null, ends_at: null };
const json = (status: number, body: unknown) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
const realFetch = global.fetch;
let fetchMock: jest.Mock;
beforeEach(() => {
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
});
afterAll(() => {
  global.fetch = realFetch;
});

test("한 번 받은 뒤 서버가 500이면 화면도 다음 화면의 캐시도 이전 목록 그대로", async () => {
  fetchMock.mockReturnValueOnce(json(200, [EV]));
  const a = renderHook(() => useEventBoards());
  await act(async () => {});
  expect(a.result.current).toEqual([EV]);
  a.unmount();

  fetchMock.mockReturnValueOnce(json(500, { error: "x" }));
  const b = renderHook(() => useEventBoards());
  await act(async () => {});
  expect(b.result.current).toEqual([EV]);
  b.unmount();

  // 다음 화면도 요청 전에 캐시로 이전 목록을 그림(빈 목록으로 덮이지 않음)
  fetchMock.mockReturnValueOnce(new Promise(() => {}));
  const c = renderHook(() => useEventBoards());
  expect(c.result.current).toEqual([EV]);
});

test("성공 응답이 빈 목록이면(이벤트가 모두 닫힘) 빈 목록으로 바꿈", async () => {
  fetchMock.mockReturnValueOnce(json(200, []));
  const { result } = renderHook(() => useEventBoards());
  await act(async () => {});
  expect(result.current).toEqual([]);
});
