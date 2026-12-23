// 환율 계산기 입력·계산(환율 상세 와이어프레임 ⑩). 화면은 이 순수 함수만 씀.

// 입력칸에 보이는 값은 쉼표를 붙여 다시 그린 숫자라, 자릿수가 16자리를 넘으면 Number 정밀도가 깨져
// 친 숫자와 다른 숫자(…993 → …992)로 바뀌어 보였고, 바꾸기를 누르면 그 틀린 결과가 다시 입력이 됐음(51회차).
// 여행 경비로는 12자리(1조)도 차고 넘침 → 그 이상 친 숫자는 받지 않는다.
export const MAX_AMOUNT_DIGITS = 12;

// "3,000" · " 3 000 " · "" 같은 입력을 정수로. 숫자가 없으면 0.
// 붙여넣기(29차): 소수점 뒤까지 숫자로 이어 붙여 "1,280.50"이 128,050(100배)으로 읽혔음 → 소수점 앞만(엔·원은 정수).
// 일본 쇼핑 사이트 가격("¥３,０００" 전각 숫자)은 숫자가 하나도 없다고 0이 됐음 → 전각 숫자·소수점을 반각으로 바꿔 읽음.
export function parseAmountInput(text: string): number {
  const half = text.replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
  // 소수점은 첫 숫자 뒤에서만 끊음 — 앞에 마침표가 있는 붙여넣기("Approx. ¥3,000", "No.1 ¥1,980")가 0으로 읽혔음(30차)
  const digits = half.replace(/^[^0-9]*/, "").split(".")[0].replace(/[^0-9]/g, "").replace(/^0+(?=\d)/, "").slice(0, MAX_AMOUNT_DIGITS);
  return Number(digits) || 0;
}

// perYen: 1엔이 몇 원인지. dir 0 = 엔 → 원, 1 = 원 → 엔. 환율이 없거나 0 이하면 null(0으로 나누면 Infinity가 화면에 뜸).
export function convertAmount(amount: number, perYen: number | null, dir: 0 | 1): number | null {
  if (perYen === null || !(perYen > 0)) return null;
  return dir === 0 ? amount * perYen : amount / perYen;
}

// 바꾸기를 누를 때 새 입력칸에 넣을 숫자(문자열), 입력을 그대로 둘 때는 null.
// 결과가 0.5 미만(원 → 엔 4원 이하 등)이면 반올림이 0이라 친 금액이 사라졌음(입력 유지).
// 결과가 12자리를 넘으면(엔 → 원으로 1,000억 엔대) parseAmountInput이 앞 12자리만 남겨 10분의 1인 다른 숫자가 됐음(29차) → 입력 유지.
export function swapInput(amount: number, result: number | null): string | null {
  if (!(amount > 0) || result === null) return null;
  const next = Math.round(result);
  if (!(next > 0) || String(next).length > MAX_AMOUNT_DIGITS) return null;
  return String(next);
}
