// 테스트 76차(tests-screens-76) — 여행·일정·글자 순수 함수 경계: 여행 단계(domain/tripPhase), 일정 상태·칸 상태
// (domain/scheduleStatus), 일정 정렬·부제(domain/schedule), 환율 입력(domain/exchange), 여행 경보 도시(domain/travelAlert),
// 댓글 합치기(domain/comments), 서버 시각(domain/serverTime), 숫자 표기(utils/format), 일본어·오류 문구(utils/korean).
// 날짜는 모두 기기 현지 시각으로 만든 Date(test:ci는 TZ=Asia/Seoul). 공통 목은 __tests__/jest.setup.tsx
import { localDay, getTripPhase, pickClosestUpcomingTrip, isInTripReviewWindow, TRIP_REVIEW_WINDOW_MS } from "@/domain/tripPhase";
import { getScheduleStatus, scheduleItemStates, ymd } from "@/domain/scheduleStatus";
import { groupSchedulesByDay, sortSchedules, getScheduleSubtitle, restoreSortOrder } from "@/domain/schedule";
import { parseAmountInput, convertAmount, swapInput } from "@/domain/exchange";
import { josa, mentionsCity, cityInAlerts } from "@/domain/travelAlert";
import { mergeLoadedComments } from "@/domain/comments";
import { parseServerTime } from "@/domain/serverTime";
import { formatCount, formatDistance, formatRating, formatScore, placeBadgeLabels } from "@/utils/format";
import { hasJapanese, koreanOnly, errorText } from "@/utils/korean";
import type { Schedule, Trip } from "@/contexts/TripContext";

const trip = (id: number, start_date: string, end_date: string): Trip => ({ id, city: "Tokyo", start_date, end_date });
const sc = (id: number, time: string, extra: Partial<Schedule> = {}): Schedule => ({
  id, trip_day_id: 1, activity: `곳${id}`, notes: null, time, place_name: "", latitude: null, longitude: null, place_id: null, ...extra,
});
const at = (y: number, mo: number, d: number, h = 12, mi = 0) => new Date(y, mo - 1, d, h, mi);

describe("tripPhase", () => {
  it("localDay는 뒤에 시간이 붙어도 그날 현지 자정", () => {
    expect(localDay("2026-12-10T23:00:00Z").getTime()).toBe(new Date(2026, 11, 10).getTime());
  });

  it("당일치기 여행 당일은 1일차/1일, 23:59에도 진행 중", () => {
    expect(getTripPhase(trip(1, "2026-12-25", "2026-12-25"), at(2026, 12, 25, 23, 59))).toEqual({ status: "ONGOING", dayNumber: 1, totalDays: 1 });
  });

  it("시작 전날은 PRE, 끝난 다음 날은 POST(일수는 양 끝 포함)", () => {
    const t = trip(1, "2026-12-26", "2026-12-28");
    expect(getTripPhase(t, at(2026, 12, 25, 23, 59))).toEqual({ status: "PRE", dayNumber: null, totalDays: 3 });
    expect(getTripPhase(t, at(2026, 12, 29, 0, 1))).toEqual({ status: "POST", dayNumber: null, totalDays: 3 });
    expect(getTripPhase(t, at(2026, 12, 28, 0, 0)).dayNumber).toBe(3);
  });

  it("날짜가 비었거나 깨지면 PRE·0일", () => {
    expect(getTripPhase(trip(1, "", "2026-12-28"), at(2026, 12, 25))).toEqual({ status: "PRE", dayNumber: null, totalDays: 0 });
    expect(getTripPhase(trip(1, "2026-12-26", "abc"), at(2026, 12, 25)).totalDays).toBe(0);
  });

  it("끝 날이 시작보다 앞인 여행은 totalDays가 음수로 나옴(현재 동작)", () => {
    expect(getTripPhase(trip(1, "2026-12-10", "2026-12-08"), at(2026, 12, 9))).toEqual({ status: "PRE", dayNumber: null, totalDays: -1 });
  });

  it("인자로 준 now를 바꾸지 않음", () => {
    const now = at(2026, 12, 25, 15, 30);
    const before = now.getTime();
    getTripPhase(trip(1, "2026-12-20", "2026-12-30"), now);
    pickClosestUpcomingTrip([trip(1, "2026-12-20", "2026-12-30")], now);
    expect(now.getTime()).toBe(before);
  });

  it("가까운 여행: 없거나 다 끝났으면 null, 오늘 끝나는 여행은 포함, 그중 가장 먼저 시작하는 것", () => {
    const now = at(2026, 12, 25);
    expect(pickClosestUpcomingTrip([], now)).toBeNull();
    expect(pickClosestUpcomingTrip([trip(1, "2026-12-01", "2026-12-24")], now)).toBeNull();
    const endsToday = trip(2, "2026-12-20", "2026-12-25");
    const later = trip(3, "2027-01-05", "2027-01-08");
    expect(pickClosestUpcomingTrip([later, endsToday], now)).toBe(endsToday);
  });

  it("리뷰 받는 기간: 진행 중엔 아님, 끝난 뒤 7일 직전까지만", () => {
    const t = trip(1, "2026-12-20", "2026-12-22");
    const endMidnight = new Date(2026, 11, 22).getTime();
    expect(isInTripReviewWindow(t, at(2026, 12, 22, 20))).toBe(false);
    expect(isInTripReviewWindow(t, at(2026, 12, 23, 9))).toBe(true);
    expect(isInTripReviewWindow(t, new Date(endMidnight + TRIP_REVIEW_WINDOW_MS - 1))).toBe(true);
    expect(isInTripReviewWindow(t, new Date(endMidnight + TRIP_REVIEW_WINDOW_MS))).toBe(false);
  });
});

describe("scheduleStatus", () => {
  it("±30분은 진행 중(정확히 30분 포함), 31분 지나면 DONE, 31분 전이면 UPCOMING", () => {
    expect(getScheduleStatus(sc(1, "10:00"), at(2026, 12, 25, 10, 30))).toBe("ONGOING");
    expect(getScheduleStatus(sc(1, "10:00:00"), at(2026, 12, 25, 9, 30))).toBe("ONGOING");
    expect(getScheduleStatus(sc(1, "10:00"), at(2026, 12, 25, 10, 31))).toBe("DONE");
    expect(getScheduleStatus(sc(1, "10:00"), at(2026, 12, 25, 9, 29))).toBe("UPCOMING");
  });

  it("분이 없는 '15'도 15:00으로 읽음", () => {
    expect(getScheduleStatus(sc(1, "15"), at(2026, 12, 25, 12))).toBe("UPCOMING");
  });

  it("ymd는 한 자리 달·날에 0을 붙인 현지 날짜", () => {
    expect(ymd(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });

  it("지난 날은 전부 done, 앞으로의 날은 전부 later(시간 붙은 날짜 문자열도)", () => {
    const items = [sc(1, "09:00"), sc(2, "00:00")];
    const now = at(2026, 12, 25);
    expect(scheduleItemStates("2026-12-24", items, now)).toEqual(["done", "done"]);
    expect(scheduleItemStates("2026-12-26T00:00:00", items, now)).toEqual(["later", "later"]);
  });

  it("오늘인데 시간이 하나도 없으면 강조 없이 전부 later", () => {
    expect(scheduleItemStates("2026-12-25", [sc(1, "00:00:00"), sc(2, "")], at(2026, 12, 25))).toEqual(["later", "later"]);
  });

  it("뒤쪽 일정이 지났으면 앞쪽 시간 없는 일정도 done, 다음 첫 일정이 now", () => {
    const items = [sc(1, "00:00"), sc(2, "09:00"), sc(3, "15:00"), sc(4, "18:00")];
    expect(scheduleItemStates("2026-12-25", items, at(2026, 12, 25, 12))).toEqual(["done", "done", "now", "later"]);
  });

  it("지난 일정 뒤의 시간 없는 일정이 now가 됨(현재 동작)", () => {
    const items = [sc(1, "09:00"), sc(2, "00:00"), sc(3, "15:00")];
    expect(scheduleItemStates("2026-12-25", items, at(2026, 12, 25, 12))).toEqual(["done", "now", "later"]);
  });

  it("오늘 일정이 다 지났으면 now 없음", () => {
    expect(scheduleItemStates("2026-12-25", [sc(1, "08:00"), sc(2, "09:00")], at(2026, 12, 25, 20))).toEqual(["done", "done"]);
  });
});

describe("schedule", () => {
  it("정렬: sort_order 먼저, 없는 건 뒤로 → 시간 → id", () => {
    const list = [sc(5, "08:00"), sc(4, "07:00", { sort_order: 1 }), sc(3, "09:00", { sort_order: 0 }), sc(2, "08:00"), sc(1, "06:00", { sort_order: null })];
    expect([...list].sort(sortSchedules).map((s) => s.id)).toEqual([3, 4, 1, 2, 5]);
  });

  it("날별 묶기: 일정 없는 날도 빈 배열, tripDays 순서 그대로, 다른 날 일정은 안 섞임", () => {
    const days = [{ id: 2, trip_id: 1, date: "2026-12-26" }, { id: 1, trip_id: 1, date: "2026-12-25" }];
    const out = groupSchedulesByDay(days, [sc(1, "10:00"), sc(2, "09:00", { trip_day_id: 9 })]);
    expect(out.map((d) => d.day.id)).toEqual([2, 1]);
    expect(out[0].schedules).toEqual([]);
    expect(out[1].schedules.map((s) => s.id)).toEqual([1]);
  });

  it("부제: 일본어 주소는 건너뛰고 장소 이름, 이름과 같으면 없음, 빈 메모도 건너뜀", () => {
    expect(getScheduleSubtitle({ activity: "센소지", notes: "東京都台東区", place_name: "아사쿠사" })).toBe("아사쿠사");
    expect(getScheduleSubtitle({ activity: "센소지", notes: "센소지", place_name: "센소지" })).toBeNull();
    expect(getScheduleSubtitle({ activity: "센소지", notes: "", place_name: null })).toBeNull();
    expect(getScheduleSubtitle({ activity: "센소지", notes: "도쿄 다이토구", place_name: "아사쿠사" })).toBe("도쿄 다이토구");
  });

  it("순서 되돌리기: 옮긴 것만 전 값으로, 전 목록에 없거나 undefined였으면 null", () => {
    const cur = [{ id: 1, sort_order: 5, name: "새 이름" }, { id: 2, sort_order: 6 }, { id: 3, sort_order: 7 }];
    const before = [{ id: 1, sort_order: 0 }, { id: 2 }];
    const out = restoreSortOrder(cur as any[], before as any[], [1, 2, 3]);
    expect(out).toEqual([{ id: 1, sort_order: 0, name: "새 이름" }, { id: 2, sort_order: null }, { id: 3, sort_order: 7 }]);
  });
});

describe("exchange", () => {
  it("빈 값·글자만이면 0, 앞의 0은 떼고 소수점 뒤는 버림", () => {
    expect(parseAmountInput("")).toBe(0);
    expect(parseAmountInput("abc")).toBe(0);
    expect(parseAmountInput("0005")).toBe(5);
    expect(parseAmountInput("1,280.50")).toBe(1280);
  });

  it("전각 숫자·앞쪽 마침표 붙여넣기도 읽음, 12자리 넘으면 잘라 냄", () => {
    expect(parseAmountInput("¥３,０００")).toBe(3000);
    expect(parseAmountInput("Approx. ¥3,000")).toBe(3000);
    expect(parseAmountInput("1234567890123")).toBe(123456789012);
  });

  it("'.5'는 앞의 마침표가 떨어져 5로 읽힘(현재 동작)", () => {
    expect(parseAmountInput(".5")).toBe(5);
  });

  it("환율이 없거나 0 이하·NaN이면 null, 방향에 따라 곱하기·나누기", () => {
    expect(convertAmount(100, null, 0)).toBeNull();
    expect(convertAmount(100, 0, 0)).toBeNull();
    expect(convertAmount(100, -1, 1)).toBeNull();
    expect(convertAmount(100, NaN, 0)).toBeNull();
    expect(convertAmount(1000, 9.5, 0)).toBe(9500);
    expect(convertAmount(950, 9.5, 1)).toBe(100);
  });

  it("바꾸기: 0원·결과 없음·반올림 0·13자리면 입력 유지(null), 0.5는 1로", () => {
    expect(swapInput(0, 10)).toBeNull();
    expect(swapInput(10, null)).toBeNull();
    expect(swapInput(4, 0.4)).toBeNull();
    expect(swapInput(5, 0.5)).toBe("1");
    expect(swapInput(1, 1e12)).toBeNull();
    expect(swapInput(1, 999999999999.4)).toBe("999999999999");
  });
});

describe("travelAlert", () => {
  it("받침에 따라 은/는, 한글이 아니면 받침 없음 쪽", () => {
    expect(josa("도쿄", "은", "는")).toBe("도쿄는");
    expect(josa("유후인", "은", "는")).toBe("유후인은");
    expect(josa("Tokyo", "은", "는")).toBe("Tokyo는");
  });

  it("'우리나라'에는 나라가 안 걸리고, 문장 처음·괄호 뒤엔 걸림, 빈 도시는 false", () => {
    expect(mentionsCity("우리나라 전역", "나라")).toBe(false);
    expect(mentionsCity("나라 지역 폭우", "나라")).toBe(true);
    expect(mentionsCity("간사이(나라) 주의", "나라")).toBe(true);
    expect(mentionsCity("아무 글", "")).toBe(false);
  });

  it("정규식 특수 글자는 글자 그대로 찾음", () => {
    expect(mentionsCity("axb", "a.b")).toBe(false);
    expect(mentionsCity("a.b 지역", "a.b")).toBe(true);
  });

  it("hit·unknown(빈 본문·'상세 정보가 없습니다.')·miss, 빈 목록은 miss", () => {
    expect(cityInAlerts([{ title: "교토 주의", content: "" }], "교토")).toBe("hit");
    expect(cityInAlerts([{ title: "일본", content: "  상세 정보가 없습니다. " }], "교토")).toBe("unknown");
    expect(cityInAlerts([{ title: "일본", content: "   " }], "교토")).toBe("unknown");
    expect(cityInAlerts([{ title: "일본", content: "오사카 폭우" }], "교토")).toBe("miss");
    expect(cityInAlerts([], "교토")).toBe("miss");
  });
});

describe("comments·serverTime", () => {
  it("지운 건 서버에 있어도 빼고, 방금 쓴 건 서버에 없을 때만 뒤에 붙임(중복 없음)", () => {
    const server = [{ id: 1 }, { id: 2 }, { id: 3 }];
    const prev = [{ id: 3 }, { id: 4 }, { id: 5 }];
    const out = mergeLoadedComments(server, prev, new Set([3, 4, 5]), new Set([2, 5]));
    expect(out.map((c) => c.id)).toEqual([1, 3, 4]);
  });

  it("서버 시각: 비면 NaN, 시간대 없으면 UTC로(마이크로초·공백 구분도), Z가 있으면 그대로", () => {
    expect(parseServerTime(null)).toBeNaN();
    expect(parseServerTime("")).toBeNaN();
    expect(parseServerTime("2026-12-10T15:07:01.690403")).toBe(Date.UTC(2026, 11, 10, 15, 7, 1, 690));
    expect(parseServerTime(" 2026-12-10 15:07 ")).toBe(Date.UTC(2026, 11, 10, 15, 7));
    expect(parseServerTime("2026-12-10T15:07:00+09:00")).toBe(Date.UTC(2026, 11, 10, 6, 7));
    expect(parseServerTime("어제")).toBeNaN();
  });
});

describe("format", () => {
  it("개수: 음수·NaN은 0, 9,999까지 쉼표, 만·억은 버림 한 자리", () => {
    expect(formatCount(-1)).toBe("0");
    expect(formatCount(NaN)).toBe("0");
    expect(formatCount(9999.9)).toBe("9,999");
    expect(formatCount(10000)).toBe("1만");
    expect(formatCount(12999)).toBe("1.2만");
    expect(formatCount(99999)).toBe("9.9만");
    expect(formatCount(99999999)).toBe("9999.9만");
    expect(formatCount(100000000)).toBe("1억");
    expect(formatCount(123456789)).toBe("1.2억");
  });

  it("거리(m): 음수는 0m, 1234m는 1.2km", () => {
    expect(formatDistance(-5)).toBe("0m");
    expect(formatDistance(1234)).toBe("1.2km");
  });

  it("별점: 없거나 무한대면 null, 리뷰 0개면 괄호 없음, 많으면 만 단위", () => {
    expect(formatRating(null, 5)).toBeNull();
    expect(formatRating(Infinity)).toBeNull();
    expect(formatRating(4.26, 0)).toBe("★4.3");
    expect(formatRating(4, 12000)).toBe("★4.0 (1.2만)");
    expect(formatScore(4.35)).toBe("4.4");
    expect(formatScore(5)).toBe("5.0");
  });

  it("배지: 인기 셋은 '인기' 하나로, 유튜버 PICK이 먼저, 나머지는 안 씀", () => {
    expect(placeBadgeLabels(null)).toEqual([]);
    expect(placeBadgeLabels(["HOT", "TRENDING", "HIGH_REVIEW"] as any)).toEqual(["인기"]);
    expect(placeBadgeLabels(["HOT", "YOUTUBER_PICK"] as any)).toEqual(["유튜버 PICK", "인기"]);
    expect(placeBadgeLabels(["NEAR_MY_TRIP"] as any)).toEqual([]);
  });
});

describe("korean", () => {
  it("가나·한자는 일본어로 봄, 한글·영어는 아님", () => {
    expect(hasJapanese("カフェ")).toBe(true);
    expect(hasJapanese("浅草")).toBe(true);
    expect(hasJapanese("아사쿠사 cafe")).toBe(false);
    expect(hasJapanese(null)).toBe(false);
  });

  it("koreanOnly: 일본어 섞이면 null, 빈 문자열·undefined도 null", () => {
    expect(koreanOnly("도쿄 タワー")).toBeNull();
    expect(koreanOnly("도쿄 타워")).toBe("도쿄 타워");
    expect(koreanOnly("")).toBeNull();
    expect(koreanOnly(undefined)).toBeNull();
  });

  it("오류 문구: 한글 메시지만 그대로, 영어·숫자·null은 기본 문구", () => {
    expect(errorText({ message: "로그인이 필요해요" }, "기본")).toBe("로그인이 필요해요");
    expect(errorText(new Error("Network request failed"), "기본")).toBe("기본");
    expect(errorText({ message: 123 }, "기본")).toBe("기본");
    expect(errorText(null, "기본")).toBe("기본");
    expect(errorText("문자열 오류", "기본")).toBe("기본");
  });
});
