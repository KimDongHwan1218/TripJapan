// 여행 경보 화면의 '내 여행 도시가 경보 내용에 나오는지' 판정 — 화면에서 빼서 테스트(50회차 코드 리뷰)

export type AlertText = { title: string; content: string };

// 서버(routes/travelAlerts.js)가 본문이 없을 때 채우는 문구 — 이걸로 '안 나와요'라고 안심시키면 안 됨
const NO_DETAIL = "상세 정보가 없습니다.";

// 받침 있으면 a, 없으면 b(유후인은 / 도쿄는)
export function josa(w: string, a: string, b: string): string {
  const c = w.charCodeAt(w.length - 1) - 0xac00;
  return w + (c >= 0 && c <= 11171 && c % 28 ? a : b);
}

// 단순 includes면 도시 '나라'가 '우리나라'에 걸려 빨강 경고가 뜸 → 앞 글자가 한글이면 다른 낱말로 보고 제외
export function mentionsCity(text: string, cityKo: string): boolean {
  if (!cityKo) return false;
  const esc = cityKo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^가-힣])${esc}`).test(text);
}

// hit: 경보에 내 도시가 나옴 / miss: 본문을 다 봤는데 안 나옴 / unknown: 본문이 비어 판단 못 함
export function cityInAlerts(alerts: AlertText[], cityKo: string): "hit" | "miss" | "unknown" {
  if (alerts.some((a) => mentionsCity(`${a.title} ${a.content}`, cityKo))) return "hit";
  if (alerts.some((a) => !a.content?.trim() || a.content.trim() === NO_DETAIL)) return "unknown";
  return "miss";
}
