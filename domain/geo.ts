// 두 좌표 사이 직선 거리(km, 하버사인). 화면에 "여기서 12km"처럼 쓰거나 도보 경로를 그릴지 정할 때
export function distanceKm(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// "350m" / "1.2km" / "12km"
export function formatKm(km: number) {
  // 0.995~0.999km가 "1000m", 9.95~9.99km가 "10.0km"로 보이던 것 → 먼저 반올림한 값으로 단위를 고름(2026-12-02 오토파일럿)
  const m = Math.round(km * 100) * 10;
  if (m < 1000) return `${m}m`;
  const k1 = Math.round(km * 10) / 10;
  if (k1 < 10) return `${k1.toFixed(1)}km`;
  return `${Math.round(km)}km`;
}
