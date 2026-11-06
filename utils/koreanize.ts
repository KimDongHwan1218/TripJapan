import { ENV } from "@/config/env";
import { hasJapanese } from "./korean";

// 구글은 language=ko여도 한국어 이름이 없는 곳은 일본어로 주고, DB 주소도 일본어인 경우가 많음.
// 일정에 넣는 장소의 이름·주소는 받은 뒤 일본어가 있으면 번역한다(서버 /translate/batch). 같은 문장은 다시 요청하지 않음.
const cache = new Map<string, string>();
const TIMEOUT_MS = 2500; // 번역이 늦어도 장소 선택을 막지 않음

export async function translateJapanese(texts: string[]): Promise<void> {
  const todo = [...new Set(texts.filter((x) => hasJapanese(x) && !cache.has(x)))];
  if (!todo.length) return;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${ENV.API_BASE_URL}/translate/batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ texts: todo }),
      signal: ctrl.signal,
    });
    if (!res.ok) return;
    const { translations } = await res.json();
    todo.forEach((x, i) => translations?.[i] && cache.set(x, translations[i]));
  } catch {
    // 번역 실패 시 호출부가 원문 대신 빈 값·기본 문구를 씀
  } finally {
    clearTimeout(timer);
  }
}

// 번역된 글자. 번역을 못 했으면 일본어를 그대로 보여주지 않고 null
export const korean = (text: string) => (hasJapanese(text) ? cache.get(text) ?? null : text);

export async function koreanizePlaces<T extends { name: string; address: string }>(places: T[]): Promise<T[]> {
  await translateJapanese(places.flatMap((p) => [p.name, p.address]));
  return places.map((p) => ({ ...p, name: korean(p.name) ?? p.name, address: korean(p.address) ?? "" }));
}
