import { useEffect, useState } from "react";
import { AppState } from "react-native";

/**
 * 지금 시각 — intervalMs마다, 그리고 앱이 다시 앞으로 올 때(AppState active) 바로 갱신.
 * 왜: scheduleItemStates(지난 곳·지금 갈 곳)를 now 없이 부르면 화면을 그린 시각에 멈춰,
 * 여행 중 오전에 열어 둔 앱을 오후에 다시 열어도 지난 곳이 계속 '지금'으로 강조됐음(2026-12-26 코드 리뷰).
 * 백그라운드에선 타이머가 멈추므로 돌아올 때의 즉시 갱신이 실제로 중요한 쪽.
 */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = setInterval(tick, intervalMs);
    const sub = AppState.addEventListener("change", (st) => {
      if (st === "active") tick();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [intervalMs]);
  return now;
}
