// domain 순수 함수 경계값 — 기존 domain 테스트에 없는 경우만(scheduleStatus·exchange·travelAlert·serverTime·comments·seasonalCities).
// 2026-12-25 오토파일럿(tests-screens-45). test:ci는 TZ=Asia/Seoul
import { getScheduleStatus, scheduleItemStates, ymd } from "@/domain/scheduleStatus";
import { parseAmountInput, convertAmount, swapInput } from "@/domain/exchange";
import { josa, mentionsCity, cityInAlerts } from "@/domain/travelAlert";
import { parseServerTime } from "@/domain/serverTime";
import { mergeLoadedComments } from "@/domain/comments";
import { seasonalCities } from "@/domain/seasonalCities";
import type { Schedule } from "@/contexts/TripContext";

const sch = (time: string) => ({ time } as Schedule);
const at = (h: number, m = 0) => new Date(2026, 11, 25, h, m, 0, 0);

describe("scheduleStatus 경계", () => {
  test("정확히 30분 전·후는 ONGOING, 30분 1초 뒤는 DONE", () => {
    expect(getScheduleStatus(sch("12:30:00"), at(12, 0))).toBe("ONGOING");
    expect(getScheduleStatus(sch("11:30:00"), at(12, 0))).toBe("ONGOING");
    expect(getScheduleStatus(sch("11:29:59"), at(12, 0))).toBe("DONE");
  });

  test("시만 있는 '9'도 9시 정각으로", () => {
    expect(getScheduleStatus(sch("9"), at(7))).toBe("UPCOMING");
    expect(getScheduleStatus(sch("9"), at(9, 10))).toBe("ONGOING");
  });

  test("ymd는 기기 시간대 날짜(한국 0시대도 오늘), 한 자리 달·날은 0을 붙임", () => {
    expect(ymd(new Date(2026, 0, 5, 0, 30))).toBe("2026-01-05");
  });

  test("dayDate에 시간이 붙어 와도 앞 10자리로 비교", () => {
    expect(scheduleItemStates("2026-12-24T00:00:00", [sch("10:00:00")], at(12))).toEqual(["done"]);
  });

  // 의심점: '00:00'(시간 미정) 일정은 지남 판단에서 빠지는데, now는 '첫 later'라 시간 없는 그 일정이 now가 되고
  // 아직 안 된 14시 일정은 later — 순서는 사용자가 정한다는 설계면 맞지만, 시간 있는 일정을 강조하려던 의도와 다를 수 있음(현재 동작)
  test("'00:00'으로 시작하는 시간은 시간 없음 — done이 안 되고, 앞에 있으면 그 일정이 now(현재 동작)", () => {
    expect(scheduleItemStates("2026-12-25", [sch("00:00:00"), sch("14:00:00")], at(12))).toEqual(["now", "later"]);
  });

  test("오늘 일정이 모두 지났으면 now 없이 전부 done", () => {
    expect(scheduleItemStates("2026-12-25", [sch("08:00:00"), sch("09:00:00")], at(12))).toEqual(["done", "done"]);
  });
});

describe("exchange 경계", () => {
  test("음수 부호·통화 기호는 버리고 숫자만", () => {
    expect(parseAmountInput("-1,000")).toBe(1000);
    expect(parseAmountInput("₩ 25,000원")).toBe(25000);
  });

  test("환율이 음수·NaN이면 null", () => {
    expect(convertAmount(1000, -9, 0)).toBeNull();
    expect(convertAmount(1000, NaN, 1)).toBeNull();
  });

  test("0원은 0으로 계산(null 아님)", () => {
    expect(convertAmount(0, 9.1, 0)).toBe(0);
  });

  test("swapInput: 0.5는 반올림해 1, 0.49는 입력 유지(null)", () => {
    expect(swapInput(5, 0.5)).toBe("1");
    expect(swapInput(4, 0.49)).toBeNull();
  });
});

describe("travelAlert 경계", () => {
  test("josa: 한글이 아닌 끝 글자(영문·숫자)는 받침 없음 쪽", () => {
    expect(josa("Osaka", "은", "는")).toBe("Osaka는");
    expect(josa("오사카", "은", "는")).toBe("오사카는");
    expect(josa("벳푸", "이", "가")).toBe("벳푸가");
    expect(josa("삿포로역", "이", "가")).toBe("삿포로역이");
  });

  test("mentionsCity: 빈 도시명은 false, 문장 맨 앞·괄호 뒤는 hit, 정규식 특수문자도 글자로", () => {
    expect(mentionsCity("도쿄 전역", "")).toBe(false);
    expect(mentionsCity("도쿄 전역 주의", "도쿄")).toBe(true);
    expect(mentionsCity("간토(도쿄) 지역", "도쿄")).toBe(true);
    expect(mentionsCity("a+b 지역", "a+b")).toBe(true);
    expect(mentionsCity("aab 지역", "a+b")).toBe(false);
  });

  test("cityInAlerts: 경보가 없으면 miss, '상세 정보가 없습니다.'는 unknown, 다른 경보에 나오면 hit이 우선", () => {
    expect(cityInAlerts([], "도쿄")).toBe("miss");
    expect(cityInAlerts([{ title: "경보", content: " 상세 정보가 없습니다. " }], "도쿄")).toBe("unknown");
    expect(
      cityInAlerts([{ title: "경보", content: "" }, { title: "도쿄 특별여행주의보", content: "x" }], "도쿄"),
    ).toBe("hit");
  });
});

describe("serverTime·comments·seasonalCities", () => {
  test("공백 구분·분까지만 있는 시각도 UTC로", () => {
    expect(parseServerTime("2026-12-10 15:07")).toBe(Date.UTC(2026, 11, 10, 15, 7));
    expect(parseServerTime(" 2026-12-10T15:07:01 ")).toBe(Date.UTC(2026, 11, 10, 15, 7, 1));
  });

  test("날짜만은 UTC 자정, null은 NaN", () => {
    expect(parseServerTime("2026-12-10")).toBe(Date.UTC(2026, 11, 10));
    expect(parseServerTime(null)).toBeNaN();
  });

  test("mergeLoadedComments: 서버 순서 유지 + 방금 쓴 것은 뒤에, 쓴 뒤 바로 지운 것은 없음", () => {
    const server = [{ id: 3 }, { id: 1 }];
    const prev = [{ id: 1 }, { id: 9 }, { id: 10 }];
    expect(mergeLoadedComments(server, prev, new Set([9, 10]), new Set([10]))).toEqual([{ id: 3 }, { id: 1 }, { id: 9 }]);
  });

  test("seasonalCities: 달마다 4곳, 12월은 겨울(삿포로), 없는 달(0·13)도 겨울", () => {
    for (let m = 1; m <= 12; m++) expect(seasonalCities(m)).toHaveLength(4);
    expect(seasonalCities(12)[0].city).toBe("Sapporo");
    expect(seasonalCities(4)[0].city).toBe("Kyoto");
    expect(seasonalCities(0)).toBe(seasonalCities(1));
    expect(seasonalCities(13)).toBe(seasonalCities(1));
  });

  test("seasonalCities: 문구 안에 도시 이름(한국어)이 들어 있고 일본어 없음", () => {
    const { CITY_META } = require("@/constants/cities");
    for (let m = 1; m <= 12; m++)
      for (const p of seasonalCities(m)) {
        expect(p.title).toContain(CITY_META[p.city].label.ko);
        expect(p.title).not.toMatch(/[\u3040-\u30ff]/);
      }
  });
});
