import { useEffect, useState } from "react";
import { ENV } from "@/config/env";
import type { Schedule } from "@/contexts/TripContext";

// 일정 줄 둘째 줄에 쓸 장소 종류(attraction 등) — schedules 테이블엔 종류 칸이 없고 place_id만 있어서 장소 상세에서 받아 옴.
// 하루 일정은 몇 개뿐이라 장소마다 한 번씩 받고, 받은 건 모듈 캐시에 둬 Day 칩을 오가도 다시 받지 않음.
// 실패하거나 종류가 없으면 그 줄은 종류 없이(빈 둘째 줄) — 예전엔 여기 영어·우편번호 주소(notes)가 나왔음(2026-12-17 와이어프레임 ⑤)
const cache = new Map<string, string | null>();

export function useScheduleCategories(schedules: Schedule[] | undefined) {
  const [, bump] = useState(0);
  const ids = [...new Set((schedules ?? []).map((s) => s.place_id).filter((x): x is string => x != null).map(String))];
  const missing = ids.filter((id) => !cache.has(id));
  const key = missing.join(",");

  useEffect(() => {
    if (!key) return;
    let alive = true;
    Promise.all(
      key.split(",").map(async (id) => {
        try {
          const res = await fetch(`${ENV.API_BASE_URL}/places/${id}`);
          // 없는 장소(404)만 '종류 없음'으로 굳힘. 예전엔 5xx(서버 깨어나는 중·일시 오류)도 null로 캐시해서
          // 앱을 다시 켤 때까지 그 일정들 종류가 영영 안 나왔음(55회차 코드 점검) → 다른 실패는 다음에 다시 시도
          if (!res.ok) {
            if (res.status === 404) cache.set(id, null);
            return;
          }
          const d = await res.json();
          cache.set(id, d?.category ?? null);
        } catch {
          // 네트워크 실패는 캐시에 넣지 않음 — 다음에 화면을 다시 그릴 때 또 시도
        }
      })
    ).then(() => alive && bump((n) => n + 1));
    return () => {
      alive = false;
    };
  }, [key]);

  return (s: Schedule) => (s.place_id != null ? cache.get(String(s.place_id)) ?? null : null);
}
