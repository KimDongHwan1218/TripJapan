import { formatCount, formatDistance, formatRating, formatScore, placeBadgeLabels } from "@/utils/format";

describe("formatCount", () => {
  it("1만 미만은 쉼표", () => {
    expect(formatCount(0)).toBe("0");
    expect(formatCount(128)).toBe("128");
    expect(formatCount(9999)).toBe("9,999");
  });
  it("1만부터는 만 단위 소수 한 자리(.0 생략, 내림)", () => {
    expect(formatCount(10000)).toBe("1만");
    expect(formatCount(12345)).toBe("1.2만");
    expect(formatCount(99999)).toBe("9.9만");
    expect(formatCount(1500000)).toBe("150만");
    expect(formatCount(230000000)).toBe("2.3억");
  });
  it("1만 경계는 버림(12,999가 \"1.3만\"으로 부풀지 않음) — 니루톡·애니 성지 목록이 합쳐지며 쓰던 규칙", () => {
    expect(formatCount(12999)).toBe("1.2만");
    expect(formatCount(253000)).toBe("25.3만");
    expect(formatCount(99999999)).toBe("9999.9만");
    expect(formatCount(100000000)).toBe("1억");
  });
  it("소수는 버리고 1,000~9,999는 쉼표", () => {
    expect(formatCount(999)).toBe("999");
    expect(formatCount(1234)).toBe("1,234");
    expect(formatCount(2480)).toBe("2,480");
    expect(formatCount(12.7)).toBe("12");
  });
  it("음수·NaN은 0", () => {
    expect(formatCount(-3)).toBe("0");
    expect(formatCount(NaN)).toBe("0");
  });
});

describe("formatDistance", () => {
  it("1km 미만은 m, 10km 미만은 소수 한 자리", () => {
    expect(formatDistance(350)).toBe("350m");
    expect(formatDistance(1234)).toBe("1.2km");
    expect(formatDistance(54000)).toBe("54km");
    expect(formatDistance(-5)).toBe("0m");
  });
});

describe("formatRating", () => {
  it("별점 + 리뷰 수", () => {
    expect(formatRating(4.25, 128)).toBe("★4.3 (128)");
    expect(formatRating(4, 12000)).toBe("★4.0 (1.2만)");
    expect(formatRating(3.5, 0)).toBe("★3.5");
    expect(formatRating(null, 10)).toBeNull();
  });
});

describe("formatScore", () => {
  it("소수 한 자리 고정, 반올림은 Math.round 기준", () => {
    expect(formatScore(4)).toBe("4.0");
    expect(formatScore(4.25)).toBe("4.3");
    expect(formatScore(4.35)).toBe("4.4");
    expect(formatScore(3.04)).toBe("3.0");
  });
});

describe("placeBadgeLabels", () => {
  it("서버 배지를 카드 딱지로", () => {
    expect(placeBadgeLabels(["YOUTUBER_PICK"])).toEqual(["유튜버 PICK"]);
    expect(placeBadgeLabels(["HOT", "TRENDING"])).toEqual(["인기"]);
    expect(placeBadgeLabels(["NEAR_MY_TRIP"])).toEqual([]);
    expect(placeBadgeLabels(undefined)).toEqual([]);
  });
});
