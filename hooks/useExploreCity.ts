import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { TripCity } from "@/constants/cities";
import { useTrip } from "@/contexts/TripContext";
import { isTripCity, resolveExploreCity } from "@/domain/exploreCity";

// 둘러보기에서 지금 보고 있는 지역 — 허브에서 넘긴 도시가 관광·맛집·카페·쇼핑 지도와 코인락커 화면까지 이어지게
// 모듈 하나에 두고 구독(useRecentPlaces와 같은 방식). 규칙은 domain/exploreCity.
// picked: 이번 실행에서 직접 고른 것(여행 도시보다 앞), saved: 지난번에 고른 것(폰에 저장, 여행이 없을 때만 씀)
const KEY = "exploreCity:v1";

let picked: TripCity | null = null;
let saved: TripCity | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load() {
  if (!loading) {
    loading = AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (isTripCity(raw)) saved = raw;
      })
      .catch(() => {})
      .then(emit);
  }
  return loading;
}

export function setExploreCity(city: TripCity) {
  if (picked === city) return;
  picked = city;
  saved = city;
  emit();
  AsyncStorage.setItem(KEY, city).catch(() => {});
}

export function useExploreCity() {
  const { activeTrip } = useTrip();
  const [, bump] = useState(0);
  useEffect(() => {
    const l = () => bump((n) => n + 1);
    listeners.add(l);
    load();
    return () => {
      listeners.delete(l);
    };
  }, []);
  const tripCity = isTripCity(activeTrip?.city) ? (activeTrip?.city as TripCity) : null;
  const city = resolveExploreCity({ picked, tripCity, saved });
  const setCity = useCallback((c: TripCity) => setExploreCity(c), []);
  return { city, tripCity, setCity };
}
