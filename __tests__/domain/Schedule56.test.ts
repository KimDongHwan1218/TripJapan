// domain/schedule 경계 — 하루 묶기(빈 날·없는 날 일정 버림·입력 배열 안 바꿈), 정렬(sort_order 0·음수·null 섞임, 시간 없음, id),
// 부제(일본어 주소·같은 이름 건너뜀), 순서 되돌리기(옮긴 것만·before에 없는 id·null). misc·restoreSortOrder 테스트가 기본 경우를 봐서 여기선 갈래만.
// 2026-12-25 오토파일럿 화면 테스트 56차
import { groupSchedulesByDay, schedulesOfDay, sortSchedules, getScheduleSubtitle, restoreSortOrder } from "@/domain/schedule";
import type { Schedule, TripDay } from "@/contexts/TripContext";

const sc = (o: Partial<Schedule> & { id: number }): Schedule =>
  ({ trip_day_id: 1, activity: `a${o.id}`, time: null, notes: null, place_name: null, sort_order: null, ...o }) as unknown as Schedule;
const day = (id: number): TripDay => ({ id, day_number: id, date: `2026-12-${10 + id}` }) as unknown as TripDay;

describe("groupSchedulesByDay·schedulesOfDay", () => {
  test("일정 없는 날도 빈 배열, tripDays 순서 그대로(뒤섞인 day 순서 유지)", () => {
    const out = groupSchedulesByDay([day(2), day(1)], [sc({ id: 1, trip_day_id: 1 })]);
    expect(out.map((d) => d.day.id)).toEqual([2, 1]);
    expect(out[0].schedules).toEqual([]);
    expect(out[1].schedules.map((s) => s.id)).toEqual([1]);
  });

  test("tripDays에 없는 날의 일정은 어디에도 안 들어감", () => {
    const out = groupSchedulesByDay([day(1)], [sc({ id: 1, trip_day_id: 9 })]);
    expect(out[0].schedules).toEqual([]);
  });

  test("입력 배열 순서를 바꾸지 않음(filter 뒤 정렬)", () => {
    const list = [sc({ id: 2, sort_order: 1 }), sc({ id: 1, sort_order: 0 })];
    schedulesOfDay(1, list);
    expect(list.map((s) => s.id)).toEqual([2, 1]);
  });
});

describe("sortSchedules", () => {
  test("sort_order 0이 null보다 앞(0을 없음으로 보지 않음)", () => {
    const out = [sc({ id: 1, sort_order: null, time: "08:00" }), sc({ id: 2, sort_order: 0, time: "20:00" })].sort(sortSchedules);
    expect(out.map((s) => s.id)).toEqual([2, 1]);
  });

  test("음수 sort_order도 그대로 앞", () => {
    const out = [sc({ id: 1, sort_order: 1 }), sc({ id: 2, sort_order: -1 })].sort(sortSchedules);
    expect(out.map((s) => s.id)).toEqual([2, 1]);
  });

  test("sort_order가 같으면 시간순, 시간 없음('')이 먼저", () => {
    const out = [sc({ id: 1, sort_order: 3, time: "10:00" }), sc({ id: 2, sort_order: 3, time: undefined })].sort(sortSchedules);
    expect(out.map((s) => s.id)).toEqual([2, 1]);
  });

  test("순서·시간이 모두 같으면 id 작은 것(먼저 추가한 것)부터", () => {
    const out = [sc({ id: 9, time: "09:00" }), sc({ id: 3, time: "09:00" })].sort(sortSchedules);
    expect(out.map((s) => s.id)).toEqual([3, 9]);
  });
});

describe("getScheduleSubtitle", () => {
  test("notes가 일본어면 place_name으로 넘어감", () => {
    expect(getScheduleSubtitle({ activity: "라멘", notes: "東京都新宿区", place_name: "이치란 신주쿠점" })).toBe("이치란 신주쿠점");
  });

  test("notes가 activity와 같으면 place_name, 그것도 같으면 null", () => {
    expect(getScheduleSubtitle({ activity: "도쿄타워", notes: "도쿄타워", place_name: "도쿄타워" })).toBeNull();
  });

  test("빈 문자열 notes는 없는 것으로", () => {
    expect(getScheduleSubtitle({ activity: "a", notes: "", place_name: "b" })).toBe("b");
  });
});

describe("restoreSortOrder", () => {
  test("옮긴 id만 이전 값으로, 그 사이 바뀐 이름은 유지", () => {
    const before = [sc({ id: 1, sort_order: 0 }), sc({ id: 2, sort_order: 1 })];
    const current = [sc({ id: 1, sort_order: 1, activity: "새 이름" }), sc({ id: 2, sort_order: 0 }), sc({ id: 3, sort_order: 2 })];
    const out = restoreSortOrder(current, before, [1]);
    expect(out[0]).toMatchObject({ id: 1, sort_order: 0, activity: "새 이름" });
    expect(out[1].sort_order).toBe(0); // 2는 ids에 없어서 그대로
    expect(out[2].sort_order).toBe(2);
  });

  test("before에 없는 id는 건드리지 않고, before 값이 undefined면 null로", () => {
    const before = [{ id: 1 } as { id: number; sort_order?: number | null }];
    const current = [{ id: 1, sort_order: 5 }, { id: 7, sort_order: 6 }];
    const out = restoreSortOrder(current, before, [1, 7]);
    expect(out[0].sort_order).toBeNull();
    expect(out[1].sort_order).toBe(6);
    expect(out[1]).toBe(current[1]); // 같은 객체
  });
});
