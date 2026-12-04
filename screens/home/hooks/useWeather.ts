import { useEffect, useState } from "react";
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

export function useWeather(city: string) {
  const [temperature, setTemperature] = useState<number | null>(null);
  const [weatherCode, setWeatherCode] = useState<number | null>(null);
  const [failed, setFailed] = useState(false); // 실패하면 "불러오는 중" 대신 실패를 보여줌

  useEffect(() => {
    let alive = true;
    const coords = resolveCoords(city);
    setFailed(false);
    // 도시가 바뀌면 옛 도시 기온을 지움 — 예전엔 새 도시 요청이 늦거나 실패하면 삿포로 이름 옆에 도쿄 기온·날씨가 남았고,
    // 실패해도 값이 있어서 '불러오지 못했어요'도 안 떴음(2026-12-04 25회차)
    setTemperature(null);
    setWeatherCode(null);
    fetchWeather({ lat: coords.lat, lon: coords.lon, current: "temperature_2m,weather_code" })
      .then((data) => {
        if (!alive) return;
        setTemperature(data.current.temperature_2m);
        setWeatherCode(data.current.weather_code);
      })
      .catch((err) => {
        console.warn("Weather fetch error:", err?.message ?? err);
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [city]);

  return { temperature, weatherCode, failed };
}
