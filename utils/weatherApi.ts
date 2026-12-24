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

// 오늘 탭 날씨 칸과 날씨 상세가 같은 도시를 따로 물어, 잠든 서버면 상세에서 30~60초를 또 기다렸음
// (code-review.md '오늘·내 정보 최적화 제안' 4). 환율(useExchangeRate)처럼 모듈 캐시 + 받는 중 요청 같이 기다리기.
// 두 화면이 같은 질의(FULL_QUERY)를 쓰게 해서 칸에서 받은 값을 상세가 그대로 씀. 실패는 캐시하지 않음(다시 시도가 바로 다시 받게).
export const WEATHER_CURRENT = "temperature_2m,weather_code";
export const WEATHER_DAILY = "temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max";
export const WEATHER_DAYS = 14; // 서버 /weather 상한
const CACHE_MS = 10 * 60 * 1000; // 서버 캐시와 같은 10분
const cache = new Map<string, { at: number; data: any }>();
const inflight = new Map<string, Promise<any>>();

export function fetchCityWeather(lat: number, lon: number, now = Date.now()) {
  const key = `${lat.toFixed(3)},${lon.toFixed(3)}`;
  const hit = cache.get(key);
  if (hit && now - hit.at < CACHE_MS) return Promise.resolve(hit.data);
  const pending = inflight.get(key);
  if (pending) return pending;
  const p = fetchWeather({ lat, lon, current: WEATHER_CURRENT, daily: WEATHER_DAILY, forecastDays: WEATHER_DAYS })
    .then((data) => {
      cache.set(key, { at: Date.now(), data });
      return data;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

/** 테스트용 */
export function clearWeatherCache() {
  cache.clear();
  inflight.clear();
}
