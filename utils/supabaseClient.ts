import { createClient } from "@supabase/supabase-js";
import { ENV } from "@/config/env";
import { withFetchTimeout } from "@/utils/fetchTimeout";

// Supabase 직접 조회에 30초 시간 제한(2026-12-26 코드 리뷰).
// 왜: 안드로이드 fetch는 시간 제한이 없고 installFetchTimeout은 우리 서버 주소만 감싸서, 연결이 멈추면
// 유튜버 추천 목록(10분 캐시)·유튜버 장소 상세가 끝없이 '불러오는 중'으로 남았음.
// 시간이 넘으면 postgrest가 { error }로 돌려줘 기존 오류 처리(빈 목록·오류 표시)를 탄다.
// globalThis.fetch는 부를 때 읽음 — installFetchTimeout이 나중에 감싸도 Supabase 주소는 그냥 통과라 이중 제한 없음.
const SUPABASE_TIMEOUT_MS = 30_000;
const supabaseFetch = withFetchTimeout((input, init) => globalThis.fetch(input, init), SUPABASE_TIMEOUT_MS);

export const supabase = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_KEY, {
  global: { fetch: supabaseFetch },
});
