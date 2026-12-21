import { parseServerTime } from "@/domain/serverTime";

// posts·comments created_at은 시간대 없는 UTC("2026-12-10T15:07:01.690403") — 기기 시간대와 상관없이 같은 순간이어야 함.
// `npm run test:tz`(TZ=America/Los_Angeles)로도 돎. 한국 폰에서 방금 쓴 글이 "9시간 전"으로 보였음(28차)
describe("parseServerTime", () => {
  const utc = Date.UTC(2026, 11, 10, 15, 7, 1, 690);

  it("시간대 없는 날짜+시간은 UTC로", () => {
    expect(parseServerTime("2026-12-10T15:07:01.690403")).toBe(utc);
    expect(parseServerTime("2026-12-10 15:07:01.690")).toBe(utc);
    expect(parseServerTime("2026-12-10T15:07")).toBe(Date.UTC(2026, 11, 10, 15, 7));
  });

  it("시간대가 붙은 값은 그대로", () => {
    expect(parseServerTime("2026-12-10T15:07:01.690Z")).toBe(utc);
    expect(parseServerTime("2026-12-10T15:07:01.690+00:00")).toBe(utc);
    expect(parseServerTime("2026-12-11T00:07:01.690+09:00")).toBe(utc);
  });

  it("연말 경계 — UTC 12.31 밤은 그 순간 그대로(현지 표시는 기기 몫)", () => {
    expect(parseServerTime("2026-12-31T20:00:00")).toBe(Date.UTC(2026, 11, 31, 20));
  });

  it("빈 값·깨진 값은 NaN", () => {
    expect(parseServerTime(null)).toBeNaN();
    expect(parseServerTime("")).toBeNaN();
    expect(parseServerTime("어제")).toBeNaN();
  });
});
