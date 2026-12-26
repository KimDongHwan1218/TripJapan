import { useCallback, useEffect, useRef, useState } from "react";
import { CITY_META, type TripCity } from "@/constants/cities";
import { fetchWeather } from "@/utils/weatherApi";

// 좌표를 따로 하드코딩하지 않고 constants/cities.ts(CITY_META)를 그대로 씀 —
// 예전엔 이 파일에 도시 좌표를 따로 들고 있어서 Beppu/Takayama/Otaru/Yufuin처럼
// TripCity엔 있는데 여기엔 빠진 도시가 생기고, 그런 도시로 여행 중이면 조용히
// 도쿄 날씨로 fallback 되는 버그가 있었음.
function resolveCoords(city: string) {
  const meta = CITY_META[city as TripCity];
  const center = meta?.center ?? CITY_META.Tokyo.center;
  return { lat: center.lat, lon: center.lng };
}

// 홈 탭은 언마운트되지 않아 처음 받은 기온이 하루 종일 그대로였음 → 화면에 다시 들어올 때 이만큼 지났으면 다시 받는다
const STALE_MS = 30 * 60 * 1000;

// skip: 아직 기기 저장본의 여행을 못 읽었음 — 앱을 켜면 첫 렌더에 기본값(도쿄)으로 /weather를 보냈다가
// 몇 ms 뒤 저장본의 도시로 다시 보내고 앞 응답은 버렸음(잠든 서버엔 첫 요청이 2배, code-review 12-26 홈 1번).
// 여행이 없다고 확정되면(skip=false) 그때 도쿄로 받음
export function useWeather(city: string, opts?: { skip?: boolean }) {
  const skip = !!opts?.skip;
  const [temperature, setTemperature] = useState<number | null>(null);
  const [weatherCode, setWeatherCode] = useState<number | null>(null);
  const [failed, setFailed] = useState(false); // 실패하면 "불러오는 중" 대신 실패를 보여줌
  const [attempt, setAttempt] = useState(0);
  const fetchedAt = useRef(0);
  // 아래 refreshIfStale이 보는 실패 여부 — state(failed)는 useCallback([]) 안에서 첫 값만 보이므로 ref로
  const failedRef = useRef(false);
  const lastCity = useRef(city);

  useEffect(() => {
    if (skip) return;
    let alive = true;
    const coords = resolveCoords(city);
    setFailed(false);
    failedRef.current = false;
    // 도시가 바뀌면 이전 도시 값을 지움 — 시작 땐 여행이 안 불러와져 도쿄로 받았다가 오사카로 바뀌는데,
    // 오사카 응답 전(실패하면 계속) 도쿄 기온·날씨가 오사카 옆에 남았음(2026-12-04 오토파일럿)
    // 같은 도시 새로고침이면 새 값이 올 때까지 옛 값을 그대로 둔다(잠깐 "—"로 깜빡이지 않게)
    if (lastCity.current !== city) {
      lastCity.current = city;
      setTemperature(null);
      setWeatherCode(null);
    }
    fetchedAt.current = Date.now();
    fetchWeather({ lat: coords.lat, lon: coords.lon, current: "temperature_2m,weather_code" })
      .then((data) => {
        if (!alive) return;
        setTemperature(data.current.temperature_2m);
        setWeatherCode(data.current.weather_code);
      })
      .catch((err) => {
        console.warn("Weather fetch error:", err?.message ?? err);
        if (!alive) return;
        failedRef.current = true;
        setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [city, attempt, skip]);

  // 실패했거나 받은 지 STALE_MS가 지났을 때만 다시 요청(탭 오갈 때마다 요청하지 않게).
  // 예전엔 주석과 달리 시간만 봐서, 서버가 자고 있거나 잠깐 오프라인이라 실패하면 오늘 탭에 돌아와도 30분 동안
  // "불러오지 못했어요"가 그대로였음(환율 칸은 실패하면 바로 다시 받음, 버그 찾기 22차)
  const refreshIfStale = useCallback(() => {
    if (failedRef.current || Date.now() - fetchedAt.current >= STALE_MS) setAttempt((n) => n + 1);
  }, []);

  return { temperature, weatherCode, failed, refreshIfStale };
}
