import { parseServerTime } from "./serverTime";

// "방금 / N분 전 / N시간 전 / 어제 / 26.04.02" — 니루톡 목록(FeedRow)과 글 상세가 같이 씀.
// 예전엔 두 벌(목록은 홈 폴더 shared.tsx의 timeAgo, 상세는 자체 formatRelativeDate)이라 니루톡 목록이
// 홈 화면 폴더를 import했음(화면끼리 의존, 12-25 코드 리뷰 7번) → 순수 함수로 여기 하나.
// yesterday: false면 '어제' 없이 24시간이 지나면 바로 날짜 — 글 상세의 지금 표기를 그대로 두려고(목록과 맞출지는 사용자 결정).
export function timeAgo(dateStr?: string | null, opts: { yesterday?: boolean; now?: number } = {}): string {
  if (!dateStr) return "";
  // 글·댓글 created_at은 시간대 없는 UTC라 new Date로 읽으면 한국 폰에서 9시간 밀림(domain/serverTime, 28차).
  // 못 읽는 날짜면 'NaN.NaN.NaN' 대신 숨김(2026-12-20 버그 찾기 6차)
  const t = parseServerTime(dateStr);
  if (Number.isNaN(t)) return "";
  const m = Math.floor(((opts.now ?? Date.now()) - t) / 60000);
  if (m < 1) return "방금";
  if (m < 60) return `${m}분 전`;
  if (m < 60 * 24) return `${Math.floor(m / 60)}시간 전`;
  if (opts.yesterday !== false && m < 60 * 48) return "어제";
  const d = new Date(t);
  return `${String(d.getFullYear()).slice(2)}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
}
