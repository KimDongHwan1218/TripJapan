// 숫자 표시 — 목록 카드·홈 가로 줄이 같은 모양으로 숫자를 쓰게 한곳에 모음(사용자 #284 정보 밀도).
// 예전엔 화면마다 "리뷰 128"·"★4.5"를 손으로 이어 붙여 모양이 조금씩 달랐음.
import { formatKm } from "@/domain/geo";
import type { BadgeType } from "@/screens/search/types";

// 개수: 9,999까지는 쉼표, 1만부터는 "1.2만"(배민·당근처럼 짧게). 소수 한 자리, .0은 뺌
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

// 장소 배지 → 카드 딱지 글자. 서버 badgeCalculator(HOT·HIGH_REVIEW·TRENDING)는 사용자가 보기엔 다 "인기"라 하나로 묶고,
// 유튜버 추천은 따로. 나머지(NEAR_MY_TRIP 등)는 카드에 아직 안 씀 — 딱지가 셋 넘게 붙으면 다시 휑해 보이지 않고 시끄러워짐
export function placeBadgeLabels(badges?: BadgeType[] | null): string[] {
  if (!badges?.length) return [];
  const out: string[] = [];
  if (badges.includes("YOUTUBER_PICK")) out.push("유튜버 PICK");
  if (badges.some((b) => b === "HOT" || b === "HIGH_REVIEW" || b === "TRENDING")) out.push("인기");
  return out;
}
