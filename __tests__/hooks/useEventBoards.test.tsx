// 이벤트 게시판(screens/community/hooks/useEventBoards) — fetch 목으로: 열린 이벤트 목록·게시판 이름 등록,
// 500·네트워크 오류면 조용히 빈 목록(타비톡은 그대로), 마감 표기 eventUntil·eventDday. 2026-12-25 오토파일럿(tests-screens-58)
import { renderHook, waitFor } from "@testing-library/react-native";
import { useEventBoards, eventUntil, eventDday, type EventBoard } from "@/screens/community/hooks/useEventBoards";
import { getCategoryLabel } from "@/screens/community/utils/postSelectors";

const EV: EventBoard = {
  id: 1, key: "event_photo", title: "겨울 사진 자랑", description: null,
  require_image: true, starts_at: null, ends_at: "2026-12-31T14:59:00Z",
};

let fetchMock: jest.Mock;
beforeEach(() => {
  fetchMock = jest.fn();
  (globalThis as any).fetch = fetchMock;
});

// 모듈 캐시가 있어 실패 테스트를 먼저(아직 캐시 비었을 때)
test("500이면 빈 목록, 오류 없이", async () => {
  fetchMock.mockResolvedValue({ ok: false, status: 500, json: async () => ({}) });
  const { result } = renderHook(() => useEventBoards());
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("https://api.test/community/events"));
  expect(result.current).toEqual([]);
});

test("네트워크 오류여도 빈 목록", async () => {
  fetchMock.mockRejectedValue(new Error("Network request failed"));
  const { result } = renderHook(() => useEventBoards());
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  expect(result.current).toEqual([]);
});

test("받으면 목록, 게시판 이름도 등록(글 칩에 '이벤트' 대신 제목)", async () => {
  fetchMock.mockResolvedValue({ ok: true, json: async () => [EV] });
  const { result } = renderHook(() => useEventBoards());
  await waitFor(() => expect(result.current).toHaveLength(1));
  expect(getCategoryLabel("event_photo")).toBe("겨울 사진 자랑");
});

test("한 번 받은 뒤엔 첫 렌더부터 캐시 값, 배열 아닌 응답은 무시", async () => {
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ error: "x" }) });
  const { result } = renderHook(() => useEventBoards());
  expect(result.current).toHaveLength(1);
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  expect(result.current).toHaveLength(1);
});

test("eventUntil — 마감 날짜 한국어, 없으면 null", () => {
  expect(eventUntil({ ends_at: "2026-12-31T05:00:00Z" })).toBe("12월 31일까지");
  expect(eventUntil({ ends_at: null })).toBeNull();
});

test("eventDday — D-n, 오늘 마감, 지났거나 없으면 null", () => {
  const now = new Date("2026-12-25T10:00:00+09:00");
  expect(eventDday("2026-12-28T12:00:00+09:00", now)).toBe("D-3");
  expect(eventDday("2026-12-25T23:00:00+09:00", now)).toBe("오늘 마감");
  expect(eventDday("2026-12-25T09:00:00+09:00", now)).toBeNull();
  expect(eventDday("2026-12-20T09:00:00+09:00", now)).toBeNull();
  expect(eventDday(null, now)).toBeNull();
});
