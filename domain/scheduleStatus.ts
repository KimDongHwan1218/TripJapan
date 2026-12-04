import type { Schedule } from "@/contexts/TripContext";

export type ScheduleStatus = "UPCOMING" | "ONGOING" | "DONE";

export function getScheduleStatus(
  schedule: Schedule,
  now = new Date()
): ScheduleStatus {
  // DB는 "HH:MM:SS", 화면에서 고른 값은 "HH:MM"일 수 있음. 초가 없을 때 setHours(h, m, undefined)는
  // Invalid Date가 되어 앞으로의 일정도 DONE으로 나왔음(2026-12-03 단위 테스트로 발견) → 없는 칸은 0
  const [h = 0, m = 0, s = 0] = schedule.time.split(":").map(Number);

  const scheduleTime = new Date(now);
  scheduleTime.setHours(h, m, s, 0);

  const diff = scheduleTime.getTime() - now.getTime();

  if (Math.abs(diff) <= 30 * 60 * 1000) return "ONGOING"; // ±30분
  if (diff > 0) return "UPCOMING";
  return "DONE";
}

// 일정 목록의 칸 상태(여행 중 일정 화면) — 지난 곳은 흐리게, 지금 갈 곳 하나만 강조.
// 2026-11-26 마디아 컨펌 영상(시간표): "지난 건 비활성, 현재만 강조, 시간보다 내용"
// - 지난 날: 전부 done / 앞으로의 날: 전부 later
// - 오늘: 시간이 있는 일정은 시간으로 판단. 순서는 사용자가 정하므로, 뒤쪽 일정이 지났으면 그 앞은 다 지난 것으로 봄.
//   지나지 않은 첫 일정이 now(다음 갈 곳). 시간이 하나도 없으면 판단할 수 없어 강조하지 않음
export type ItemState = "done" | "now" | "later";
const hasTime = (s: Schedule) => !!s.time && !s.time.startsWith("00:00");
// 기기 시간대 기준 YYYY-MM-DD — toISOString()은 UTC라 한국 0~9시엔 어제가 됨(여행 만들기 최소 날짜 버그, 2026-12-02)
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function scheduleItemStates(dayDate: string, items: Schedule[], now = new Date()): ItemState[] {
  const day = dayDate.slice(0, 10);
  const today = ymd(now);
  if (day < today) return items.map(() => "done");
  if (day > today) return items.map(() => "later");
  const st: ItemState[] = items.map((it) => (hasTime(it) && getScheduleStatus(it, now) === "DONE" ? "done" : "later"));
  const lastDone = st.lastIndexOf("done");
  for (let i = 0; i < lastDone; i++) st[i] = "done";
  const next = st.indexOf("later");
  if (next >= 0 && items.some(hasTime)) st[next] = "now";
  return st;
}
