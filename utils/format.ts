// 숫자 표시 — 목록 카드·홈 가로 줄이 같은 모양으로 숫자를 쓰게 한곳에 모음(사용자 #284 정보 밀도).
// 예전엔 화면마다 "리뷰 128"·"★4.5"를 손으로 이어 붙여 모양이 조금씩 달랐음.
import { formatKm } from "@/domain/geo";
import type { BadgeType } from "@/screens/search/types";

// 개수: 9,999까지는 쉼표, 1만부터는 "1.2만"(배민·당근처럼 짧게). 소수 한 자리, .0은 뺌.
// 2026-12-24 화면마다 따로 있던 4벌(상세 detailFormat·니루톡 목록·애니 성지 목록)을 여기 하나로 합침.
// 옛 애니 성지 목록 것은 반올림(12,999 → "1.3만")이었지만 성지 수는 전체 2,480곳이라 1만에 못 닿아 화면 차이 없음 — 버림으로 통일
export function formatCount(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "0";
  const v = Math.floor(n);
  if (v < 10000) return v.toLocaleString("en-US");
  if (v < 100000000) {
    const man = Math.floor(v / 1000) / 10; // 반올림하면 99,999가 "10만"이 되어 내림
    return `${man % 1 === 0 ? man.toFixed(0) : man.toFixed(1)}만`;
  }
  const eok = Math.floor(v / 10000000) / 10;
  return `${eok % 1 === 0 ? eok.toFixed(0) : eok.toFixed(1)}억`;
}

// 거리(m): "350m" / "1.2km" / "54km" — 단위 고르는 규칙은 domain/geo formatKm 하나(반올림 경계 버그를 거기서 고쳤음)
export function formatDistance(meters: number): string {
  return formatKm(Math.max(0, meters) / 1000);
}

// 별점 "★4.3 (128)" — 별점이 없으면 null(리뷰 수만 따로 쓰지 않음: 별점 없는 "(0)"은 정보가 아님)
export function formatRating(avg: number | null | undefined, count?: number | null): string | null {
  if (avg == null || !Number.isFinite(avg)) return null;
  const c = count && count > 0 ? ` (${formatCount(count)})` : "";
  return `★${avg.toFixed(1)}${c}`;
}

// 점수만 "4.0"(소수 한 자리 고정) — 장소 상세 요약 줄용. 자릿수가 같아야 tabular 숫자가 흔들리지 않음.
// formatRating과 반올림이 다름(4.35 → 여기 "4.4", toFixed는 부동소수 오차로 "4.3") — 화면 모양을 그대로 두려고 합치지 않음
export function formatScore(v: number): string {
  return (Math.round(v * 10) / 10).toFixed(1);
}

// 장소 배지 → 카드 딱지 글자. 서버 badgeCalculator(HOT·HIGH_REVIEW·TRENDING)는 사용자가 보기엔 다 "인기"라 하나로 묶고,
// 유튜버 추천은 따로. 나머지(NEAR_MY_TRIP 등)는 카드에 아직 안 씀 — 딱지가 셋 넘게 붙으면 다시 휑해 보이지 않고 시끄러워짐
export function placeBadgeLabels(badges?: BadgeType[] | null): string[] {
  if (!badges?.length) return [];
  const out: string[] = [];
  if (badges.includes("YOUTUBER_PICK")) out.push("유튜버 PICK");
  if (badges.some((b) => b === "HOT" || b === "HIGH_REVIEW" || b === "TRENDING")) out.push("인기");
  return out;
}

// 여행 맥락 표시(ranking.md 작업 5) — 서버 /places가 붙이는 scheduled·near_m을 카드 메타 줄 한 조각으로.
// 칸이 없으면(비로그인·일정 없음·옛 서버) null → 카드는 지금과 똑같음.
// 일정에 담은 곳은 거리(0m)보다 "일정에 있음"이 뜻이 분명해 그것을 먼저.
// 너무 먼 곳("내 일정 48km")은 근처라는 뜻이 없어 생략 — 도보·짧은 이동권(5km)까지만
export const TRIP_NEAR_MAX_M = 5000;
export function placeTripLabel(p: { near_m?: number | null; scheduled?: boolean | null }): string | null {
  if (p.scheduled === true) return "일정에 있음";
  const m = p.near_m;
  if (typeof m !== "number" || !Number.isFinite(m) || m < 0 || m > TRIP_NEAR_MAX_M) return null;
  return `내 일정 ${formatDistance(m)}`;
}
