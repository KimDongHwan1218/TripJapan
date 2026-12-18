// 환율 계산기 입력·계산(환율 상세 와이어프레임 ⑩). 화면은 이 순수 함수만 씀.

// 입력칸에 보이는 값은 쉼표를 붙여 다시 그린 숫자라, 자릿수가 16자리를 넘으면 Number 정밀도가 깨져
// 친 숫자와 다른 숫자(…993 → …992)로 바뀌어 보였고, 바꾸기를 누르면 그 틀린 결과가 다시 입력이 됐음(51회차).
// 여행 경비로는 12자리(1조)도 차고 넘침 → 그 이상 친 숫자는 받지 않는다.
export const MAX_AMOUNT_DIGITS = 12;

// "3,000" · " 3 000 " · "" 같은 입력을 정수로. 숫자가 없으면 0.
export function parseAmountInput(text: string): number {
  const digits = text.replace(/[^0-9]/g, "").replace(/^0+(?=\d)/, "").slice(0, MAX_AMOUNT_DIGITS);
  return Number(digits) || 0;
}

// perYen: 1엔이 몇 원인지. dir 0 = 엔 → 원, 1 = 원 → 엔. 환율이 없거나 0 이하면 null(0으로 나누면 Infinity가 화면에 뜸).
export function convertAmount(amount: number, perYen: number | null, dir: 0 | 1): number | null {
  if (perYen === null || !(perYen > 0)) return null;
  return dir === 0 ? amount * perYen : amount / perYen;
}
