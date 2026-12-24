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

// 종류·저녁 예산·카드 결제(서버가 한국어로 바꿔 줌, 모르면 null)
export type ShopInfo = { genre?: string | null; budget?: string | null; card?: boolean | null };
type HP = { photo: string; credit: string; shopUrl?: string | null } & ShopInfo;
const known = new Map<string, HP | null>(); // 앱이 켜져 있는 동안만(서버가 24시간 캐시)
const CATS = new Set(["restaurant", "cafe"]);

// hotpepper: 지도 영역 목록은 서버가 핫페퍼 사진을 미리 붙여 보냄(thumbnail_url에도 들어 있음) → 출처만 달면 됨
type P = { id?: unknown; category?: string | null; thumbnail_url?: string | null; hotpepper?: HP | null };

// 묻는 중인 id → 그 요청. 예전엔 응답이 와서 known에 들어가기 전까지 같은 id를 또 물었음 — 목록 배열만 바뀌어도
// (기기 저장본 → 새로 받은 목록, 더 보기, 홈·일정이 같은 추천 목록을 동시에) 같은 /places/photos가 2~3번 갔음(2026-12-24 #272)
const asking = new Map<string, Promise<void>>();

async function askChunk(chunk: string[]): Promise<void> {
  try {
    const r = await fetch(`${ENV.API_BASE_URL}/places/photos?ids=${chunk.join(",")}`);
    const j = r.ok ? ((await r.json()) as Record<string, HP>) : {};
    for (const id of chunk) known.set(id, j[id] ?? null);
  } catch {
    /* 실패는 조용히 — 사진 없이 보임. known에 안 넣어 다음에 다시 물음 */
  }
}

// ids 중 아직 모르는 것만 60개씩 차례로 묻고(서버를 한꺼번에 붙잡지 않게), 다른 곳이 묻는 중인 것은 그 응답을 기다림
function ask(ids: string[]): Promise<void> {
  const fresh = ids.filter((id) => !known.has(id) && !asking.has(id));
  let chain: Promise<void> | null = null;
  for (let i = 0; i < fresh.length; i += 60) {
    const chunk = fresh.slice(i, i + 60);
    const job: Promise<void> = chain ? chain.then(() => askChunk(chunk)) : askChunk(chunk);
    chain = job;
    for (const id of chunk) asking.set(id, job);
    job.finally(() => {
      for (const id of chunk) if (asking.get(id) === job) asking.delete(id);
    });
  }
  const waits = new Set(ids.map((id) => asking.get(id)).filter((x): x is Promise<void> => !!x));
  return Promise.all(waits).then(() => undefined);
}

/** 테스트용: 앱 실행 동안의 캐시 비우기 */
export function _resetHotpepperCache() {
  known.clear();
  asking.clear();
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
        return hp ? withPhoto(p, hp) : p;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [places, tick]
  );
}

// 원래 장소 객체 → {붙인 사진, 합친 객체}. 예전엔 사진 응답(tick)마다 사진 붙은 장소를 전부 새 객체로 만들어
// 목록 행이 memo여도 모두 다시 그렸음(더 보기로 60개씩 물을 때마다 반복, code-review 12-24 6번).
// 같은 장소 객체 + 같은 사진이면 지난번 객체를 그대로 돌려준다. WeakMap이라 목록에서 빠진 장소는 저절로 비워짐.
const merged = new WeakMap<object, { hp: HP; out: object }>();
function withPhoto<T extends P>(p: T, hp: HP): T & { photo_credit?: PhotoCredit } {
  const hit = merged.get(p);
  if (hit && hit.hp === hp) return hit.out as T & { photo_credit?: PhotoCredit };
  const out = { ...p, shop: { genre: hp.genre, budget: hp.budget, card: hp.card }, thumbnail_url: hp.photo, photo_credit: { author: "ホットペッパー グルメ", license: "", pageUrl: hp.shopUrl || HOTPEPPER_SITE, text: HOTPEPPER_CREDIT } };
  merged.set(p, { hp, out });
  return out;
}

// 사진 있는 곳 먼저(같은 그룹 안 순서는 그대로) — 2026-12-23 사용자: "목록은 사진 있는 곳 위주로".
// 지도 핀은 전부 그리고, 목록·추천 카드에만 쓴다.
export function photoFirst<T extends { thumbnail_url?: string | null }>(list: T[]): T[] {
  const yes: T[] = [];
  const no: T[] = [];
  for (const p of list) (photoUrl(p.thumbnail_url) ? yes : no).push(p);
  return yes.length && no.length ? [...yes, ...no] : list;
}
