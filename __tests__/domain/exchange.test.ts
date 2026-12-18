import { convertAmount, MAX_AMOUNT_DIGITS, parseAmountInput } from "@/domain/exchange";

describe("parseAmountInput", () => {
  it("쉼표·빈칸을 빼고 정수로", () => {
    expect(parseAmountInput("3,000")).toBe(3000);
    expect(parseAmountInput(" 10 000 ")).toBe(10000);
  });
  it("빈 입력·숫자 없음·0은 0", () => {
    expect(parseAmountInput("")).toBe(0);
    expect(parseAmountInput("abc")).toBe(0);
    expect(parseAmountInput("000")).toBe(0);
  });
  it("앞자리 0은 자릿수에 안 셈", () => {
    expect(parseAmountInput("0001,234")).toBe(1234);
  });
  it("12자리를 넘는 숫자는 잘라서 정밀도가 깨지지 않게", () => {
    const typed = "9".repeat(20);
    const n = parseAmountInput(typed);
    expect(String(n)).toBe("9".repeat(MAX_AMOUNT_DIGITS));
    expect(Number.isSafeInteger(n)).toBe(true);
  });
});

describe("convertAmount", () => {
  it("엔 → 원, 원 → 엔", () => {
    expect(convertAmount(3000, 9, 0)).toBe(27000);
    expect(convertAmount(27000, 9, 1)).toBe(3000);
  });
  it("환율이 없거나 0이면 null(Infinity 대신)", () => {
    expect(convertAmount(1000, null, 0)).toBeNull();
    expect(convertAmount(1000, 0, 1)).toBeNull();
  });
});
