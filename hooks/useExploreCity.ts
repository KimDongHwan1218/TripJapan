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

// 폰 저장은 넘기기가 멈춘 뒤 한 번만 — 예전엔 카드를 한 장 넘길 때마다 AsyncStorage에 썼음(도쿄→후쿠오카 사이 칸마다,
// 2026-12-24 코드 리뷰 5번). 화면 값(picked)은 바로 바뀌고 저장만 늦춤. 늦추는 사이 앱이 꺼지면 마지막 칸 하나를 잃는 정도.
const SAVE_DELAY = 300;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

export function setExploreCity(city: TripCity) {
  if (picked === city) return;
  picked = city;
  saved = city;
  emit();
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    AsyncStorage.setItem(KEY, city).catch(() => {});
  }, SAVE_DELAY);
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
