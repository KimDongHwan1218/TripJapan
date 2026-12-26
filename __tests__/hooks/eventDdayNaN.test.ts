// 이벤트 게시판 마감 표시(eventDday·eventUntil) — 못 읽는 날짜면 "D-NaN"·"NaN월 NaN일까지" 대신 안 보임(2026-12-26 니루톡 하위 화면 리뷰)
import { eventDday, eventUntil } from "@/screens/community/hooks/useEventBoards";

const now = new Date(2026, 11, 26, 12, 0, 0);

test("못 읽는 날짜는 null", () => {
  expect(eventDday("마감 미정", now)).toBeNull();
  expect(eventUntil({ ends_at: "마감 미정" })).toBeNull();
});

test("정상 날짜는 그대로 D-day·까지", () => {
  expect(eventDday("2026-12-29T23:59:00+09:00", now)).toBe("D-3");
  expect(eventDday("2026-12-26T23:59:00+09:00", now)).toBe("오늘 마감");
  expect(eventDday("2026-12-25T23:59:00+09:00", now)).toBeNull();
  expect(eventUntil({ ends_at: "2026-12-31T23:59:00+09:00" })).toBe("12월 31일까지");
});
