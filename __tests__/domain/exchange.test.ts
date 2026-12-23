import { convertAmount, MAX_AMOUNT_DIGITS, parseAmountInput, swapInput } from "@/domain/exchange";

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

describe("parseAmountInput 붙여넣기", () => {
  it("소수점 뒤는 버림(100배로 읽지 않게)", () => {
    expect(parseAmountInput("1,280.50")).toBe(1280);
    expect(parseAmountInput("1.5")).toBe(1);
  });
  it("전각 숫자(일본 사이트 가격)", () => {
    expect(parseAmountInput("¥３,０００")).toBe(3000);
    expect(parseAmountInput("１２８０．５")).toBe(1280);
  });
  it("숫자 앞의 마침표는 소수점이 아님", () => {
    expect(parseAmountInput("Approx. ¥3,000")).toBe(3000);
    expect(parseAmountInput("約．３，０００円")).toBe(3000);
  });
});

describe("swapInput", () => {
  it("결과를 반올림해 새 입력으로", () => {
    expect(swapInput(3000, 27123.6)).toBe("27124");
  });
  it("입력이 없거나 결과가 0으로 반올림되면 그대로(null)", () => {
    expect(swapInput(0, 0)).toBeNull();
    expect(swapInput(4, 0.43)).toBeNull();
    expect(swapInput(1000, null)).toBeNull();
  });
  it("12자리를 넘는 결과는 잘리지 않게 그대로(null)", () => {
    expect(swapInput(999999999999, 9300000000000)).toBeNull();
    expect(swapInput(100000000000, 930000000000)).toBe("930000000000");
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
