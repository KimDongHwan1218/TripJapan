import axios from "axios";
import { ENV } from "@/config/env";

// 우리 서버로 가는 fetch에 기본 시간 제한(90초)을 건다.
// 왜: 안드로이드 RN fetch(OkHttp)는 시간 제한이 0(무한)이라, 연결이 응답 없이 멈추면(2026-11 KT망에서
// open-meteo가 그랬음, 무료 서버가 잠에서 깨다 멈출 때) 화면이 끝없이 '불러오는 중'으로 남음.
// 앱 안 fetch 80여 곳에 하나씩 거는 대신 시작할 때 한 번 감싼다. 90초 = 서버 콜드스타트(30~60초)보다 넉넉히.
// 호출하는 쪽이 signal을 직접 주면(날씨 등 자체 시간 제한) 건드리지 않는다. 다른 주소도 그대로 —
// Supabase는 supabaseClient.ts에서 createClient의 global.fetch로 따로 30초를 건다(이중으로 감싸지 않게 여기선 제외).
const TIMEOUT_MS = 90_000;

// fetch 하나를 ms 시간 제한으로 감싼다. 호출자가 준 signal도 함께 존중(둘 중 먼저 끊는 쪽).
// 시간이 넘으면 abort → fetch가 AbortError로 끝나 호출자의 기존 오류 처리를 탄다.
export function withFetchTimeout(fetchFn: typeof fetch, ms: number): typeof fetch {
  return ((input: RequestInfo | URL, init?: RequestInit) => {
    const ctrl = new AbortController();
    const outer = init?.signal;
    if (outer) {
      if (outer.aborted) ctrl.abort();
      else outer.addEventListener("abort", () => ctrl.abort(), { once: true });
    }
    // 응답 머리가 온 뒤 본문(res.json())에서 멈추는 경우도 막으려고 끝날 때 지우지 않음 — 다 받은 뒤의 abort는 아무 일도 안 함
    setTimeout(() => ctrl.abort(), ms);
    return fetchFn(input, { ...init, signal: ctrl.signal });
  }) as typeof fetch;
}

function urlOf(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return (input as Request).url ?? "";
}

let installed = false;

export function installFetchTimeout() {
  if (installed) return;
  installed = true;
  const original = globalThis.fetch;
  const timed = withFetchTimeout(original, TIMEOUT_MS);
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.signal || !urlOf(input).startsWith(ENV.API_BASE_URL)) return original(input, init);
    return timed(input, init);
  }) as typeof fetch;
  // TripContext는 axios(기본 인스턴스)를 써서 fetch를 안 거침 — axios 기본값도 같은 90초로
  if (!axios.defaults.timeout) axios.defaults.timeout = TIMEOUT_MS;
}
