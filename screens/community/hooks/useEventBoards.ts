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
      .then((r) => (r.ok ? r.json() : []))
      .then((list: EventBoard[]) => {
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
