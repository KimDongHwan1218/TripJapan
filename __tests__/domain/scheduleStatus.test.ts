import { getScheduleStatus, scheduleItemStates } from "@/domain/scheduleStatus";
import type { Schedule } from "@/contexts/TripContext";

let nextId = 1;
const s = (time: string): Schedule =>
  ({ id: nextId++, trip_day_id: 1, activity: "a", notes: null, time, place_name: "a", latitude: null, longitude: null, place_id: null }) as Schedule;
const now = new Date("2026-12-10T14:00:00");

describe("getScheduleStatus", () => {
  it("±30분 안은 ONGOING", () => {
    expect(getScheduleStatus(s("13:30:00"), now)).toBe("ONGOING");
    expect(getScheduleStatus(s("14:30:00"), now)).toBe("ONGOING");
  });
  it("30분 넘게 남으면 UPCOMING, 지났으면 DONE", () => {
    expect(getScheduleStatus(s("14:31:00"), now)).toBe("UPCOMING");
    expect(getScheduleStatus(s("13:29:00"), now)).toBe("DONE");
  });
  // DB(time 칸)는 "HH:MM:SS"로 주지만 화면에서 고른 시간은 "HH:MM". 초가 없으면 setHours(h, m, undefined)가
  // Invalid Date가 되어 미래 일정도 DONE으로 나왔음 → 초가 없으면 0초로 봄
  it("초 없는 'HH:MM'도 같은 결과", () => {
    expect(getScheduleStatus(s("18:00"), now)).toBe("UPCOMING");
    expect(getScheduleStatus(s("14:10"), now)).toBe("ONGOING");
  });
});

describe("scheduleItemStates", () => {
  it("지난 날은 전부 done, 앞으로의 날은 전부 later", () => {
    const items = [s("09:00:00"), s("20:00:00")];
    expect(scheduleItemStates("2026-12-09", items, now)).toEqual(["done", "done"]);
    expect(scheduleItemStates("2026-12-11T00:00:00", items, now)).toEqual(["later", "later"]);
  });

  it("오늘: 지난 것 done, 다음 갈 곳 하나만 now", () => {
    const items = [s("09:00:00"), s("11:00:00"), s("16:00:00"), s("19:00:00")];
    expect(scheduleItemStates("2026-12-10", items, now)).toEqual(["done", "done", "now", "later"]);
  });

  it("뒤쪽 일정이 지났으면 시간 없는 앞 일정도 done", () => {
    const items = [s("00:00:00"), s("12:00:00"), s("18:00:00")];
    expect(scheduleItemStates("2026-12-10", items, now)).toEqual(["done", "done", "now"]);
  });

  it("시간이 하나도 없으면 강조하지 않음", () => {
    const items = [s("00:00:00"), s("00:00:00")];
    expect(scheduleItemStates("2026-12-10", items, now)).toEqual(["later", "later"]);
  });

  it("빈 목록", () => {
    expect(scheduleItemStates("2026-12-10", [], now)).toEqual([]);
  });
});
