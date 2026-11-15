import { useEffect, useState } from "react";
import * as Location from "expo-location";

// 내 위치를 한 번만 받음(화면이 열릴 때). 권한이 없거나 실패하면 null — 위치 없이도 화면은 그대로 동작해야 함.
// 소수 넷째 자리(약 10m)로 반올림 — 같은 자리에서 경로를 다시 요청하지 않게(useRouteInfo 캐시 키)
export function useMyLocation(enabled = true) {
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") return;
        const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000 });
        const loc = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
        if (!alive || !loc) return;
        const r = (v: number) => Math.round(v * 1e4) / 1e4;
        setCoords({ latitude: r(loc.coords.latitude), longitude: r(loc.coords.longitude) });
      } catch {
        // 위치를 못 받아도 상세 화면은 그대로
      }
    })();
    return () => {
      alive = false;
    };
  }, [enabled]);
  return coords;
}
