// 장소 상세 요약 줄 숫자 표기(사용자 #284 "국내 앱은 한눈에 더 보인다", docs/research/korean-app-feel.md 숫자 표기).
// 국내 앱 표준 "★4.5(1,234)"·"1.2만" — 공용 숫자 유틸이 다른 브랜치에서 생길 예정이라 상세 전용으로 따로 둠

/** 개수: 0~9,999는 쉼표, 1만 이상은 "1.2만"(소수 한 자리, .0은 버림) */
export function formatCount(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "0";
  if (n < 10000) return Math.round(n).toLocaleString("en-US");
  const man = Math.floor(n / 1000) / 10;
  return `${man % 1 === 0 ? man.toFixed(0) : man.toFixed(1)}만`;
}

/** 별점: 소수 한 자리 고정("4.0") — 자릿수가 같아야 tabular 숫자가 흔들리지 않음 */
export function formatRating(v: number): string {
  return (Math.round(v * 10) / 10).toFixed(1);
}
