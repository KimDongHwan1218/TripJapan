import { distanceKm } from "./geo";

// 하루 일정의 방문 순서 제안(FN-082, 2026-12-03 오토파일럿 — 계산만, 화면은 결재 뒤).
// 첫 장소(보통 숙소·출발지)는 고정하고 나머지를 가까운 곳부터 이은 뒤(최근접 이웃) 2-opt로 꼬인 구간을 풂.
// 돌아오는 길은 세지 않음(열린 경로) — 여행 하루는 숙소로 돌아오는지 알 수 없어서.
// 좌표 없는 일정은 순서를 정할 수 없으니 원래 순서대로 맨 뒤에 둠(화면에서 "위치 없음"으로 따로 보이게).
// 시간이 정해진 일정이 있으면 이 제안은 쓰면 안 됨 — 그 판단은 부르는 쪽(hasFixedTimes).

export type RoutePoint = { id: string | number; latitude?: number | null; longitude?: number | null };

type Located = RoutePoint & { latitude: number; longitude: number };
const located = (p: RoutePoint): p is Located =>
  typeof p.latitude === "number" && typeof p.longitude === "number" && Number.isFinite(p.latitude) && Number.isFinite(p.longitude);

export function routeLengthKm(points: RoutePoint[]): number {
  const ps = points.filter(located);
  let sum = 0;
  for (let i = 1; i < ps.length; i++) sum += distanceKm(ps[i - 1], ps[i]);
  return sum;
}

export type RouteSuggestion<T extends RoutePoint> = {
  order: T[];
  beforeKm: number;
  afterKm: number;
  /** 줄어든 거리가 작으면(500m 미만 또는 10% 미만) 화면에 제안하지 않음 */
  worthIt: boolean;
};

export function suggestRouteOrder<T extends RoutePoint>(items: T[]): RouteSuggestion<T> {
  const withPos = items.filter(located) as (T & Located)[];
  const noPos = items.filter((p) => !located(p));
  const beforeKm = routeLengthKm(items);
  if (withPos.length < 3) return { order: [...withPos, ...noPos], beforeKm, afterKm: beforeKm, worthIt: false };

  // 거리표 한 번만
  const n = withPos.length;
  const d: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 0 : distanceKm(withPos[i], withPos[j]))));

  // 최근접 이웃(0번 고정)
  const route = [0];
  const used = new Set([0]);
  while (route.length < n) {
    const last = route[route.length - 1];
    let best = -1;
    for (let j = 0; j < n; j++) if (!used.has(j) && (best < 0 || d[last][j] < d[last][best])) best = j;
    route.push(best);
    used.add(best);
  }

  // 2-opt(열린 경로, 0번 고정): 구간 [i..k]를 뒤집어 짧아지면 반영
  const len = (r: number[]) => r.reduce((s, v, i) => (i ? s + d[r[i - 1]][v] : 0), 0);
  let improved = true;
  for (let guard = 0; improved && guard < 50; guard++) {
    improved = false;
    for (let i = 1; i < n - 1; i++) {
      for (let k = i + 1; k < n; k++) {
        const a = route[i - 1], b = route[i], c = route[k];
        const next = k + 1 < n ? route[k + 1] : -1;
        const delta = d[a][c] - d[a][b] + (next >= 0 ? d[b][next] - d[c][next] : 0);
        if (delta < -1e-9) {
          route.splice(i, k - i + 1, ...route.slice(i, k + 1).reverse());
          improved = true;
        }
      }
    }
  }

  // 원래 순서가 이미 더 짧거나 같으면 그대로(같은 거리면 사용자가 정한 순서를 존중)
  const original = withPos.map((_, i) => i);
  const best = len(route) < len(original) - 1e-9 ? route : original;
  const order = [...best.map((i) => withPos[i]), ...noPos];
  const afterKm = len(best);
  const saved = beforeKm - afterKm;
  return { order, beforeKm, afterKm, worthIt: saved >= 0.5 && saved >= beforeKm * 0.1 };
}

// 시간이 정해진 일정이 하나라도 있으면 순서 제안을 하지 않음(예약한 식당 시간을 깨면 안 됨)
export function hasFixedTimes(items: { time?: string | null }[]): boolean {
  return items.some((s) => !!s.time?.trim());
}
