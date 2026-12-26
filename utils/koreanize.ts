import AsyncStorage from "@react-native-async-storage/async-storage";
import { ENV } from "@/config/env";
import { hasJapanese } from "./korean";

// 구글은 language=ko여도 한국어 이름이 없는 곳은 일본어로 주고, DB 주소도 일본어인 경우가 많음.
// 일정에 넣는 장소의 이름·주소는 받은 뒤 일본어가 있으면 번역한다.
// 찾는 순서: 기기 저장 → 서버(/translate/batch, 서버도 저장소를 먼저 봄) → 구글. 번역 비용을 한 문장당 한 번만 쓰기 위함.
// 관리자가 번역을 고치면 기기에도 반영되도록 기기 저장은 하루만 유지.
const STORAGE_KEY = "@ko_translations_v1";
const KEEP_MS = 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 3000;
const SAVE_DELAY_MS = 1000;
const TIMEOUT_MS = 2500; // 번역이 늦어도 장소 선택을 막지 않음

type Entry = { ko: string; at: number };
const cache = new Map<string, Entry>();
let loaded: Promise<void> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function load() {
  loaded ??= AsyncStorage.getItem(STORAGE_KEY)
    .then((raw) => {
      if (!raw) return;
      const now = Date.now();
      Object.entries(JSON.parse(raw) as Record<string, Entry>).forEach(([text, entry]) => {
        if (now - entry.at < KEEP_MS) cache.set(text, entry);
      });
    })
    .catch(() => {});
  return loaded;
}

function save() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const recent = [...cache.entries()].slice(-MAX_ENTRIES);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(recent))).catch(() => {});
  }, SAVE_DELAY_MS);
}

// 받는 중인 글자 → 그 요청 — 요청을 끊지 않게 바꾼 뒤(26차) 잠든 서버에서 검색을 거듭하면 같은 글자로 번역 요청이
// 여러 개 떠 있었음(27차 검토). 예전엔 글자만 기억해서 두 번째 호출이 기다리지 않고 바로 돌아와, 같은 장소를 연달아
// 고르면 주소 ""·이름 일본어 원문이 들어갔음(화면 테스트 92차) → 진행 중 요청을 같이 기다림(최대 TIMEOUT_MS)
const inflight = new Map<string, Promise<void>>();

export async function translateJapanese(texts: string[]): Promise<void> {
  await load();
  const need = [...new Set(texts.filter((x) => hasJapanese(x) && !cache.has(x)))];
  const waiting = [...new Set(need.flatMap((x) => inflight.get(x) ?? []))];
  const todo = need.filter((x) => !inflight.has(x));
  if (!todo.length && !waiting.length) return;
  if (!todo.length) return wait(waiting);
  // 2.5초만 기다리되 요청은 끊지 않음 — 예전엔 시간이 지나면 요청을 abort해서, 잠든 서버(30~60초)에선 늘
  // 번역을 버렸고 같은 장소를 다시 찾아도 또 처음부터 기다렸음(25차 버그 찾기). 이제 늦게 온 번역도 기기 저장에
  // 넣어 다음 검색·선택부터는 바로 한국어. (이미 일정에 들어간 빈 주소를 다시 채우는 건 아직 없음 — code-review.md)
  const request = fetch(`${ENV.API_BASE_URL}/translate/batch`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ texts: todo }),
  })
    .then(async (res) => {
      if (!res.ok) return;
      const body = await res.json();
      (body.texts as string[]).forEach((x, i) => {
        if (body.translations?.[i]) cache.set(x, { ko: body.translations[i], at: Date.now() });
      });
      save();
    })
    .catch(() => {
      // 번역 실패 시 호출부가 원문 대신 빈 값·기본 문구를 씀
    })
    .finally(() => todo.forEach((x) => inflight.get(x) === request && inflight.delete(x)));
  todo.forEach((x) => inflight.set(x, request));
  return wait([...waiting, request]);
}

// 요청들을 TIMEOUT_MS까지만 기다림(요청은 끊지 않음). 요청은 실패해도 reject하지 않음(위 catch)
async function wait(requests: Promise<void>[]): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, TIMEOUT_MS);
  });
  try {
    await Promise.race([Promise.all(requests), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// 번역된 글자. 번역을 못 했으면 일본어를 그대로 보여주지 않고 null
export const korean = (text: string) => (hasJapanese(text) ? cache.get(text)?.ko ?? null : text);

export async function koreanizePlaces<T extends { name: string; address: string }>(places: T[]): Promise<T[]> {
  await translateJapanese(places.flatMap((p) => [p.name, p.address]));
  return places.map((p) => ({ ...p, name: korean(p.name) ?? p.name, address: korean(p.address) ?? "" }));
}
