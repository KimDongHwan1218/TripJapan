import React, { useState } from "react";
import { useExchangeRate } from "./hooks/useExchangeRate";
import ExchangeRateDetailView from "./ExchangeRateDetailScreen.view";
import { convertAmount, parseAmountInput, swapInput } from "@/domain/exchange";

// 환율 상세 — 데이터·계산은 여기, 배치는 view(와이어프레임 ⑩ 「환율 L2 · 계산기 먼저」, 2026-12-17).
// 예전 위계: "1일본 엔 당 N원 입니다"(가장 큼, 홈은 100엔 기준인데 여기만 1엔) → 전일 대비 → 계산기(기본값 1엔, 결과 소수 둘째 자리).
// 사람이 이 화면에 오는 이유는 "가격표 숫자를 원화로" → 계산기를 맨 위·크게, 자주 쓰는 금액 버튼, 원 → 엔(환전할 때)도.

// 와이어프레임 ⑩ 칩은 네 개(1,000/3,000/5,000/10,000) — 예전 500엔은 계산이 필요 없을 만큼 작아 뺌
const YEN_PRESETS = [1000, 3000, 5000, 10000];
const WON_PRESETS = [10000, 50000, 100000, 300000];

export default function ExchangeRateDetailContainer() {
  const { exchangeRate, exchangeRateDiff: diff, history, failed, retry } = useExchangeRate(); // 100엔 기준 원화
  const [dir, setDir] = useState<0 | 1>(0); // 0: 엔 → 원, 1: 원 → 엔
  const [input, setInput] = useState("3000");

  const amount = parseAmountInput(input);
  const out = convertAmount(amount, exchangeRate !== null ? exchangeRate / 100 : null, dir);

  // 바꿀 때 지금 결과를 새 입력으로 — "3,000엔이면 몇 원" 다음에 바로 반대로 확인
  // 결과가 0.5 미만(원 → 엔에서 4원 이하 등)이면 반올림하면 0이라, 예전엔 입력이 "0"으로 바뀌어 바꾼 뒤 결과도 0이 됐음
  // (친 금액이 사라짐) → 그때는 입력을 그대로 두고 방향만 바꿈. 12자리를 넘는 결과도 같음(domain/exchange swapInput)
  const swap = () => {
    const next = swapInput(amount, out);
    if (next !== null) setInput(next);
    setDir(dir === 0 ? 1 : 0);
  };

  return (
    <ExchangeRateDetailView
      rate={exchangeRate}
      diff={diff}
      history={history}
      failed={failed}
      onRetry={retry}
      fromUnit={dir === 0 ? "엔" : "원"}
      toUnit={dir === 0 ? "원" : "엔"}
      amount={amount}
      result={out}
      presets={dir === 0 ? YEN_PRESETS : WON_PRESETS}
      onChangeAmount={setInput}
      onPreset={(v) => setInput(String(v))}
      onSwap={swap}
    />
  );
}
