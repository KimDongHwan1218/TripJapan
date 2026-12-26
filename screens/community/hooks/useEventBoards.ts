import { useEffect, useState } from "react";
import { ENV } from "@/config/env";
import { registerEventBoards } from "../utils/postSelectors";

// 지금 열린 이벤트 게시판(사진 자랑 등) — 관리자 사이트 "이벤트 게시판" 탭에서 여닫음.
// 글은 posts.category = key 로 저장되고, 열린 동안만 글을 받는다(서버가 검사).
export type EventBoard = {
  id: number;
  key: string;
  title: string;
  description: string | null;
  require_image: boolean;
  starts_at: string | null;
  ends_at: string | null;
};

let cache: EventBoard[] | null = null;

export function useEventBoards() {
  const [events, setEvents] = useState<EventBoard[]>(cache ?? []);
  useEffect(() => {
    let alive = true;
    fetch(`${ENV.API_BASE_URL}/community/events`)
      // 실패 응답(500 등)은 null — 예전엔 []로 보고 캐시까지 비워, 서버가 잠깐 아프면 열린 이벤트 카드가
      // 사라지고, 다음 화면도 캐시된 빈 목록으로 그렸음(화면 테스트 92차) → 실패면 이전 목록 유지
      .then((r) => (r.ok ? r.json() : null))
      .then((list: EventBoard[] | null) => {
        if (!alive || !Array.isArray(list)) return;
        cache = list;
        registerEventBoards(list);
        setEvents(list);
      })
      .catch(() => {}); // 이벤트가 안 떠도 타비톡은 그대로 써야 함
    return () => {
      alive = false;
    };
  }, []);
  return events;
}

// "12월 31일까지"
export function eventUntil(ev: Pick<EventBoard, "ends_at">) {
  if (!ev.ends_at) return null;
  const d = new Date(ev.ends_at);
  return `${d.getMonth() + 1}월 ${d.getDate()}일까지`;
}

// 마감까지 남은 날 — "오늘 마감" / "D-3". 마감이 없거나 지났으면 null(한국 날짜 기준이 아니라 폰 날짜 기준)
export function eventDday(endsAt: string | null, now = new Date()) {
  if (!endsAt) return null;
  const end = new Date(endsAt);
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const left = Math.round((day(end) - day(now)) / 86400000);
  if (end.getTime() < now.getTime() || left < 0) return null;
  return left === 0 ? "오늘 마감" : `D-${left}`;
}
