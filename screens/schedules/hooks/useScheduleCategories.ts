import { useEffect, useRef, useState } from "react";
import { ENV } from "@/config/env";
import type { Schedule } from "@/contexts/TripContext";

// 일정 줄 둘째 줄에 쓸 장소 종류(attraction 등) — schedules 테이블엔 종류 칸이 없고 place_id만 있어서 장소 상세에서 받아 옴.
// 하루 일정은 몇 개뿐이라 장소마다 한 번씩 받고, 받은 건 모듈 캐시에 둬 Day 칩을 오가도 다시 받지 않음.
// 실패하거나 종류가 없으면 그 줄은 종류 없이(빈 둘째 줄) — 예전엔 여기 영어·우편번호 주소(notes)가 나왔음(2026-12-17 와이어프레임 ⑤)
const cache = new Map<string, string | null>();

export function useScheduleCategories(schedules: Schedule[] | undefined) {
  const [, bump] = useState(0);
  // 일시 실패 뒤 다시 시도할 차례. 예전엔 effect가 [key]에만 걸려 실패해도 key가 같아 다시 돌지 않았고
  // (주석의 "다음에 다시 그릴 때 또 시도"와 달리) 화면을 다시 열 때까지 종류 줄이 비었음(2026-12-20 버그 찾기)
  const [retry, setRetry] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 다시 시도 횟수는 '받을 장소 묶음(key)'마다 센다. 예전엔 훅 하나에 3번뿐이라, 한 장소가 계속 실패해 3번을 다 쓰면
  // 그 뒤 새로 추가한 장소는 일시 실패(5xx·네트워크) 한 번에 화면을 다시 열 때까지 종류 줄이 비었음(2026-12-24 tests-screens-16).
  // key는 무언가 받아질 때만 줄어드니 다시 세는 일도 장소 수만큼으로 끝남
  const tries = useRef({ key: "", n: 0 });
  const ids = [...new Set((schedules ?? []).map((s) => s.place_id).filter((x): x is string => x != null).map(String))];
  const missing = ids.filter((id) => !cache.has(id));
  const key = missing.join(",");

  useEffect(() => {
    if (!key) return;
    if (tries.current.key !== key) tries.current = { key, n: 0 };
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
          // 네트워크 실패는 캐시에 넣지 않음 — 아래에서 5초 뒤 다시 시도(최대 3번)
        }
      })
    ).then(() => {
      if (!alive) return;
      bump((n) => n + 1);
      const left = key.split(",").some((id) => !cache.has(id));
      if (left && tries.current.n < 3) {
        timer.current = setTimeout(() => {
          tries.current.n++;
          setRetry((n) => n + 1);
        }, 5000);
      }
    });
    return () => {
      alive = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [key, retry]);

  return (s: Schedule) => (s.place_id != null ? cache.get(String(s.place_id)) ?? null : null);
}
