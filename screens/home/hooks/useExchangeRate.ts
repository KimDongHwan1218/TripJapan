import { useCallback, useEffect, useState } from "react";

// Frankfurter API: ¥100 = X원 → 1¥ = rate/100원. 전일 대비 변동폭도 여기서 같이
// 계산해서 홈 퀵액션 타일/환율 상세 화면 양쪽에서 공통으로 씀(예전엔 상세 화면이
// 어제 환율을 따로 fetch하고 있었음 — 중복이라 여기로 합침).
//
// 변동폭은 "최근 7일 범위"를 받아 실제 발표된 마지막 두 영업일을 비교한다. 예전엔 latest와
// "어제 날짜"를 따로 받아 비교했는데, ECB 환율은 한국 기준 밤에야 갱신돼서 낮·주말엔
// latest도 어제 날짜를 가리켜 변동폭이 늘 0으로 나왔음.
// 변동폭 단위는 exchangeRate와 같은 100엔 기준(1엔 기준으로 반올림하면 작은 변동이 0으로 사라짐).
// 실패해도 "—"와 "오늘 환율"만 보여서 고장인지 로딩인지 몰랐음(날씨는 failed가 있음), res.ok도 안 봤음.
// 홈과 환율 상세가 같은 요청을 각각 했음 → 성공한 결과를 모듈에 한 칸 캐시(2026-12-02 코드 리뷰, 아래 CACHE_MS)
// history: 최근 영업일 환율(100엔 기준, 오래된 순) — 환율 상세 7일 추이용. 예전엔 받아 놓고 버렸음(정보 구조 점검 2026-12-03)
export type RatePoint = { date: string; rate: number };
type Rate = { rate: number; diff: number | null; history: RatePoint[] };
// 캐시는 '같은 날'이 아니라 '받은 지 N시간 안'으로 판단. 예전엔 기기 날짜(toDateString)가 같으면 하루 종일 재사용했는데,
// ECB 새 환율은 한국 기준 자정 무렵(겨울 0시대)에 올라와서 0시 직후에 한 번 열면 전날 환율이 그날 내내 고정됐음
// (변동폭도 하루 늦게 나옴). 날이 바뀌는 순간과 발표 시각이 어긋나니 시간으로 끊는다.
const CACHE_MS = 60 * 60 * 1000;
let cached: { at: number; value: Rate } | null = null;
const fresh = () => (cached && Date.now() - cached.at < CACHE_MS ? cached.value : null);

// 받는 중인 요청은 같이 기다림 — 홈 첫 진입 때 마운트 요청과 포커스 새로고침(refreshIfStale)이 겹쳐 두 번 나가지 않게
let inflight: Promise<Rate> | null = null;

function loadRate(): Promise<Rate> {
  const hit = fresh();
  if (hit) return Promise.resolve(hit);
  if (!inflight) inflight = requestRate().finally(() => { inflight = null; });
  return inflight;
}

async function requestRate(): Promise<Rate> {
  const from = new Date();
  from.setDate(from.getDate() - 7);
  const fromStr = from.toISOString().split("T")[0];
  const res = await fetch(`https://api.frankfurter.app/${fromStr}..?from=JPY&to=KRW`);
  if (!res.ok) throw new Error(`환율 ${res.status}`);
  const data = await res.json();
  const dates = Object.keys(data.rates ?? {}).sort();
  if (dates.length === 0) throw new Error("환율 없음");
  const latest = data.rates[dates[dates.length - 1]].KRW * 100;
  const prev = dates.length >= 2 ? data.rates[dates[dates.length - 2]].KRW * 100 : null;
  const history = dates.map((d) => ({ date: d, rate: data.rates[d].KRW * 100 }));
  const value = { rate: latest, diff: prev == null ? null : Math.round((latest - prev) * 100) / 100, history };
  cached = { at: Date.now(), value };
  return value;
}

export function useExchangeRate() {
  // 초기값은 1시간 지난 캐시라도 쓴다(새로 받기는 아래 effect가 그대로 시도). 예전엔 fresh()만 봐서 새로 열리는 환율 상세가
  // 스피너로 시작했고, 받기가 실패하면(여행 중 데이터 약할 때) 홈 칸엔 옛 환율이 보이는데 상세는 실패 화면뿐이라 계산기를 못 썼음.
  // 실패해도 state를 비우지 않으니 값이 하나도 없을 때만 실패 화면이 뜬다.
  const hit = cached?.value;
  const [exchangeRate, setExchangeRate] = useState<number | null>(hit?.rate ?? null);
  const [exchangeRateDiff, setExchangeRateDiff] = useState<number | null>(hit?.diff ?? null);
  const [history, setHistory] = useState<RatePoint[]>(hit?.history ?? []);
  const [failed, setFailed] = useState(false);
  // 실패하면 "잠시 뒤 다시 열어 주세요"뿐이라 화면을 나갔다 와야 했음(날씨는 눌러서 다시 시도가 있음, 51회차) → retry로 다시 요청
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    loadRate()
      .then((v) => {
        if (!alive) return;
        setExchangeRate(v.rate);
        setExchangeRateDiff(v.diff);
        setHistory(v.history);
      })
      .catch((err) => {
        console.error("Exchange rate fetch error:", err);
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  // 홈 탭은 언마운트되지 않아 처음 받은 환율이 하루 종일 그대로였음 → 화면에 다시 들어올 때
  // 캐시(CACHE_MS)가 지났으면 다시 받는다. 캐시 안이면 아무것도 안 함(탭 오갈 때마다 요청 X).
  const refreshIfStale = useCallback(() => {
    if (!fresh() && !inflight) setAttempt((n) => n + 1);
  }, []);
  return { exchangeRate, exchangeRateDiff, history, failed, retry, refreshIfStale };
}
