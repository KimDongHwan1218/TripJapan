import { ENV } from "@/config/env";

// 날씨는 우리 서버(/weather)가 Open-Meteo를 대신 받아 10분 캐시한 걸 먼저 쓴다.
// 2026-11-14 한국(KT)에서 api.open-meteo.com 연결이 응답 없이 끊겨 홈 날씨가 "불러오는 중"에서 멈췄음 —
// 예전엔 앱이 직접 불렀고 시간 제한이 없어 실패가 화면에 안 나타났음.
// 서버가 실패하면(콜드스타트 등) Open-Meteo 직접 호출을 한 번 더 시도.
type Query = { lat: number; lon: number; current?: string; daily?: string; forecastDays?: number };

async function getJson(url: string, timeoutMs: number) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchWeather(q: Query) {
  const p = new URLSearchParams({ lat: String(q.lat), lon: String(q.lon) });
  if (q.current) p.set("current", q.current);
  if (q.daily) p.set("daily", q.daily);
  if (q.forecastDays) p.set("forecast_days", String(q.forecastDays));
  try {
    // Render 무료 서버는 자고 있으면 깨는 데 30초 이상 걸림
    return await getJson(`${ENV.API_BASE_URL}/weather?${p}`, 40000);
  } catch {
    const d = new URLSearchParams({ latitude: String(q.lat), longitude: String(q.lon), timezone: "Asia/Tokyo" });
    if (q.current) d.set("current", q.current);
    if (q.daily) d.set("daily", q.daily);
    if (q.forecastDays) d.set("forecast_days", String(q.forecastDays));
    return await getJson(`https://api.open-meteo.com/v1/forecast?${d}`, 10000);
  }
}
