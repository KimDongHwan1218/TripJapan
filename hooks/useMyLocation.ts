import { useEffect, useState } from "react";
import { AppState } from "react-native";
import * as Location from "expo-location";

// 내 위치를 받음(화면이 열릴 때). 권한이 없거나 실패하면 null — 위치 없이도 화면은 그대로 동작해야 함.
// 소수 넷째 자리(약 10m)로 반올림 — 같은 자리에서 경로를 다시 요청하지 않게(useRouteInfo 캐시 키)
//
// 앱 전체에서 한 칸 캐시(5분) + 받는 중인 요청 공유. 예전엔 목록 → 상세 → 다른 상세로 갈 때마다 권한 확인과
// 위치 읽기를 처음부터 해서 첫 렌더는 늘 null(거리·도보 경로·지도 맞춤이 늦게 뜨고 한 번 더 그림, code-review 12-26 09:34 2번).
// 권한 거부도 기억해 화면마다 다시 묻지 않음 — 설정에서 켜고 돌아올 수 있으니 앱이 다시 앞으로 오면(active) 잊는다.
type Coords = { latitude: number; longitude: number };
const FRESH_MS = 5 * 60 * 1000;
let cached: { coords: Coords; at: number } | null = null;
let denied = false;
let inflight: Promise<Coords | null> | null = null;
let appStateSub: { remove: () => void } | null = null;

function watchAppState() {
  if (appStateSub) return;
  appStateSub = AppState.addEventListener("change", (s) => {
    if (s === "active") denied = false;
  });
}

const fresh = () => (cached && Date.now() - cached.at < FRESH_MS ? cached.coords : null);

function loadLocation(): Promise<Coords | null> {
  if (inflight) return inflight;
  const job = (async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        denied = true;
        return null;
      }
      const last = await Location.getLastKnownPositionAsync({ maxAge: FRESH_MS });
      const loc = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      if (!loc) return null;
      const r = (v: number) => Math.round(v * 1e4) / 1e4;
      const coords = { latitude: r(loc.coords.latitude), longitude: r(loc.coords.longitude) };
      cached = { coords, at: Date.now() };
      return coords;
    } catch {
      // 위치를 못 받아도 화면은 그대로(캐시에 안 넣어 다음 화면에서 다시 시도)
      return null;
    }
  })();
  inflight = job;
  job.finally(() => {
    if (inflight === job) inflight = null;
  });
  return job;
}

/** 테스트용: 앱 실행 동안의 위치 캐시·거부 기억 비우기 */
export function _resetMyLocationCache() {
  cached = null;
  denied = false;
  inflight = null;
}

export function useMyLocation(enabled = true) {
  const [coords, setCoords] = useState<Coords | null>(() => (enabled ? fresh() : null));
  useEffect(() => {
    if (!enabled) return;
    watchAppState();
    const hit = fresh();
    if (hit) {
      setCoords((prev) => (prev && prev.latitude === hit.latitude && prev.longitude === hit.longitude ? prev : hit));
      return;
    }
    if (denied) return;
    let alive = true;
    loadLocation().then((c) => {
      if (alive && c) setCoords(c);
    });
    return () => {
      alive = false;
    };
  }, [enabled]);
  return coords;
}
