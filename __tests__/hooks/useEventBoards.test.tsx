// 이벤트 게시판 훅(타비톡 사진 자랑 등) — 목록 받기·실패해도 조용히 빈 목록·라벨 등록, 마감 표기(eventUntil·eventDday)
// 테스트 23차: 테스트가 없던 곳
import { renderHook, waitFor, act } from "@testing-library/react-native";
import { useEventBoards, eventUntil, eventDday } from "@/screens/community/hooks/useEventBoards";
import { getCategoryLabel } from "@/screens/community/utils/postSelectors";

const ok = (body: unknown) => ({ ok: true, json: async () => body });

const board = {
  id: 1,
  key: "event_photo",
  title: "사진 자랑",
  description: null,
  require_image: true,
  starts_at: null,
  ends_at: "2026-12-31T12:00:00+09:00",
};

describe("useEventBoards", () => {
  // 모듈 캐시가 파일 안에서 이어지므로 실패 경우를 먼저(캐시가 비어 있을 때)
  it("서버 오류(500)·네트워크 실패·배열 아닌 응답이면 빈 목록 그대로", async () => {
    for (const impl of [
      async () => ({ ok: false, status: 500, json: async () => ({}) }),
      async () => {
        throw new Error("network");
      },
      async () => ok({ error: "x" }),
    ]) {
      (global as any).fetch = jest.fn(impl);
      const { result } = renderHook(() => useEventBoards());
      await waitFor(() => expect((global as any).fetch).toHaveBeenCalled());
      await new Promise((r) => setTimeout(r, 0));
      expect(result.current).toEqual([]);
    }
  });

  it("받은 목록을 돌려주고 글 종류 라벨에 등록한다", async () => {
    (global as any).fetch = jest.fn(async () => ok([board]));
    const { result } = renderHook(() => useEventBoards());
    expect(result.current).toEqual([]);
    await waitFor(() => expect(result.current).toHaveLength(1));
    expect((global as any).fetch).toHaveBeenCalledWith("https://api.test/community/events");
    expect(getCategoryLabel("event_photo")).toBe("사진 자랑");
  });

  it("한 번 받으면 다음 화면은 캐시로 바로 보인다", async () => {
    (global as any).fetch = jest.fn(async () => ok([board]));
    const first = renderHook(() => useEventBoards());
    await waitFor(() => expect(first.result.current).toHaveLength(1));
    const second = renderHook(() => useEventBoards());
    expect(second.result.current).toHaveLength(1); // 첫 렌더부터
    await act(async () => {}); // 두 번째 화면도 새로 받아 덮는 응답까지 끝내기
  });
});

describe("eventUntil", () => {
  it("마감일을 'M월 D일까지'로", () => {
    expect(eventUntil({ ends_at: "2026-12-31T12:00:00+09:00" })).toBe("12월 31일까지");
  });
  it("마감이 없으면 null", () => {
    expect(eventUntil({ ends_at: null })).toBeNull();
  });
});

describe("eventDday", () => {
  const now = new Date("2026-12-24T10:00:00+09:00");
  it("같은 날 마감(아직 안 지남)은 '오늘 마감'", () => {
    expect(eventDday("2026-12-24T23:00:00+09:00", now)).toBe("오늘 마감");
  });
  it("사흘 뒤면 D-3", () => {
    expect(eventDday("2026-12-27T09:00:00+09:00", now)).toBe("D-3");
  });
  it("지났거나 마감이 없으면 null", () => {
    expect(eventDday("2026-12-24T09:00:00+09:00", now)).toBeNull();
    expect(eventDday("2026-12-20T09:00:00+09:00", now)).toBeNull();
    expect(eventDday(null, now)).toBeNull();
  });
});
