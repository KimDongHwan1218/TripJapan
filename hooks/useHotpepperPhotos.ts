// 맛집·카페 사진(핫페퍼 그루메) — 서버 GET /places/photos가 24시간 캐시해 둔 가게 대표 사진.
// 목록은 먼저 그리고, 사진 없는 맛집·카페만 모아 한 번에(60개씩) 물어 뒤이어 채운다(목록을 사진 때문에 기다리지 않게).
// 약관: 사진에 「画像提供：ホットペッパー グルメ」 표시(목록 아래·상세 사진 위), DB 저장 안 함(서버 메모리 캐시만).
import { useEffect, useMemo, useState } from "react";
import { ENV } from "@/config/env";
import { photoUrl } from "@/utils/photoUrl";
import type { PhotoCredit } from "@/utils/placeImage";

export const HOTPEPPER_CREDIT = "画像提供：ホットペッパー グルメ";
export const HOTPEPPER_POWERED = "Powered by ホットペッパーグルメ Webサービス";
export const HOTPEPPER_SITE = "https://webservice.recruit.co.jp/";

type HP = { photo: string; credit: string; shopUrl?: string | null };
const known = new Map<string, HP | null>(); // 앱이 켜져 있는 동안만(서버가 24시간 캐시)
const CATS = new Set(["restaurant", "cafe"]);

// hotpepper: 지도 영역 목록은 서버가 핫페퍼 사진을 미리 붙여 보냄(thumbnail_url에도 들어 있음) → 출처만 달면 됨
type P = { id?: unknown; category?: string | null; thumbnail_url?: string | null; hotpepper?: HP | null };

async function ask(ids: string[]): Promise<void> {
  for (let i = 0; i < ids.length; i += 60) {
    const chunk = ids.slice(i, i + 60);
    try {
      const r = await fetch(`${ENV.API_BASE_URL}/places/photos?ids=${chunk.join(",")}`);
      const j = r.ok ? ((await r.json()) as Record<string, HP>) : {};
      for (const id of chunk) known.set(id, j[id] ?? null);
    } catch {
      /* 실패는 조용히 — 사진 없이 보임. known에 안 넣어 다음에 다시 물음 */
    }
  }
}

export function useHotpepperPhotos<T extends P>(places: T[]): (T & { photo_credit?: PhotoCredit })[] {
  const [tick, setTick] = useState(0);
  const want = useMemo(
    () => places.filter((p) => p.id != null && CATS.has(p.category ?? "") && !photoUrl(p.thumbnail_url)).map((p) => String(p.id)),
    [places]
  );
  useEffect(() => {
    const todo = want.filter((id) => !known.has(id));
    if (!todo.length) return;
    let alive = true;
    ask(todo).then(() => alive && setTick((n) => n + 1));
    return () => {
      alive = false;
    };
  }, [want]);
  return useMemo(
    () =>
      places.map((p) => {
        const hp = p.hotpepper ?? (p.id != null && !photoUrl(p.thumbnail_url) ? known.get(String(p.id)) : null);
        return hp
          ? { ...p, thumbnail_url: hp.photo, photo_credit: { author: "ホットペッパー グルメ", license: "", pageUrl: hp.shopUrl || HOTPEPPER_SITE, text: HOTPEPPER_CREDIT } }
          : p;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [places, tick]
  );
}

// 사진 있는 곳 먼저(같은 그룹 안 순서는 그대로) — 2026-12-23 사용자: "목록은 사진 있는 곳 위주로".
// 지도 핀은 전부 그리고, 목록·추천 카드에만 쓴다.
export function photoFirst<T extends { thumbnail_url?: string | null }>(list: T[]): T[] {
  const yes: T[] = [];
  const no: T[] = [];
  for (const p of list) (photoUrl(p.thumbnail_url) ? yes : no).push(p);
  return yes.length && no.length ? [...yes, ...no] : list;
}
