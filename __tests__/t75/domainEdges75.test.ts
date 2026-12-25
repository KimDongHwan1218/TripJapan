// 75차: domain 경계 — weather 코드 경계·여행 요약, placeSort 거리순, scheduleStatus 자정·초 없는 시간
import { getWeatherInfo, weatherIconColor, isWetDay, roundTemp, tempText, summarizeTripWeather, type DayWeather } from "@/domain/weather";
import { sortPlaces, canSortByDistance, sortLabel } from "@/domain/placeSort";
import { getScheduleStatus, scheduleItemStates } from "@/domain/scheduleStatus";
import { colors } from "@/styles";
import type { Schedule } from "@/contexts/TripContext";

describe("weather 경계", () => {
  it.each([
    [3, "구름 조금"],
    [4, "안개"],
    [48, "안개"],
    [49, "비"],
    [67, "비"],
    [68, "눈"],
    [77, "눈"],
    [80, "소나기"],
    [82, "소나기"],
    [85, "눈"],
    [86, "눈"],
    [87, "뇌우"],
  ])("코드 %i → %s", (code, label) => {
    expect(getWeatherInfo(code).label).toBe(label);
  });

  it("null·undefined는 빈 이름", () => {
    expect(getWeatherInfo(null).label).toBe("");
    expect(getWeatherInfo(undefined as unknown as null).label).toBe("");
  });

  it("아이콘 색: 해=warning, 비·눈=info, 그 외 회색", () => {
    expect(weatherIconColor("partly-sunny")).toBe(colors.warning);
    expect(weatherIconColor("snow")).toBe(colors.info);
    expect(weatherIconColor("thunderstorm")).toBe(colors.textTertiary);
    expect(weatherIconColor("cloudy")).toBe(colors.textTertiary);
  });

  it("isWetDay: 비 확률 60 이상이거나 젖는 코드, rainProb null은 0", () => {
    expect(isWetDay({ code: 1, rainProb: 60 })).toBe(true);
    expect(isWetDay({ code: 1, rainProb: 59 })).toBe(false);
    expect(isWetDay({ code: 1, rainProb: null })).toBe(false);
    expect(isWetDay({ code: 51 })).toBe(true);
  });

  it("roundTemp·tempText: NaN·문자열·Infinity는 null → '—'", () => {
    expect(roundTemp(NaN)).toBeNull();
    expect(roundTemp("12")).toBeNull();
    expect(roundTemp(Infinity)).toBeNull();
    expect(roundTemp(-0.6)).toBe(-1);
    expect(tempText(roundTemp(undefined))).toBe("—");
    expect(tempText(0)).toBe("0°");
  });

  const day = (date: string, minTemp: number | null, maxTemp: number | null, code = 0, rainProb: number | null = 0): DayWeather => ({ date, minTemp, maxTemp, code, rainProb });

  it("요약: 여행이 예보보다 먼저 끝났으면 totalDays 0·missing 0", () => {
    const r = summarizeTripWeather([day("2026-12-20", 1, 5)], "2026-12-01", "2026-12-03");
    expect(r.totalDays).toBe(0);
    expect(r.missing).toBe(0);
    expect(r.inTrip).toEqual([]);
  });

  it("요약: 예보가 비어 있으면 여행 날 전부 missing", () => {
    const r = summarizeTripWeather([], "2026-12-01T00:00:00", "2026-12-03");
    expect(r).toMatchObject({ totalDays: 3, missing: 3, wetDays: 0, min: null, max: null });
  });

  it("요약: 기온이 모두 null이면 min·max null, 젖은 날은 셈", () => {
    const r = summarizeTripWeather([day("2026-12-01", null, null, 61), day("2026-12-02", null, null, 0, 80)], "2026-12-01", "2026-12-02");
    expect(r).toMatchObject({ totalDays: 2, missing: 0, wetDays: 2, min: null, max: null });
  });
});

describe("placeSort", () => {
  const me = { latitude: 35.68, longitude: 139.76 };
  it("sortLabel: 모르는 키는 추천순", () => {
    expect(sortLabel("distance")).toBe("거리순");
    expect(sortLabel("x" as never)).toBe("추천순");
  });
  it("거리순: 가까운 순, 같은 거리는 원래 순서, 좌표 없는 곳은 맨 뒤", () => {
    const list = [
      { id: "none", latitude: null, longitude: null },
      { id: "far", latitude: 34.69, longitude: 135.5 },
      { id: "near1", latitude: 35.69, longitude: 139.76 },
      { id: "near2", latitude: 35.69, longitude: 139.76 },
    ];
    expect(sortPlaces(list, "distance", me).map((p) => p.id)).toEqual(["near1", "near2", "far", "none"]);
  });
  it("추천순이거나 내 위치가 없으면 같은 배열 그대로(복사 안 함)", () => {
    const list = [{ latitude: 1, longitude: 1 }];
    expect(sortPlaces(list, "recommended", me)).toBe(list);
    expect(sortPlaces(list, "distance", null)).toBe(list);
  });
  it("canSortByDistance: 300km 안쪽이 하나라도 있어야", () => {
    expect(canSortByDistance([{ latitude: 37.56, longitude: 126.97 }], me)).toBe(false); // 서울
    expect(canSortByDistance([{ latitude: 35.0, longitude: 135.77 }], me)).toBe(false); // 교토 약 370km
    expect(canSortByDistance([{ latitude: null, longitude: null }, { latitude: 35.44, longitude: 139.64 }], me)).toBe(true); // 요코하마
  });
});

describe("scheduleStatus", () => {
  const s = (time: string) => ({ time }) as Schedule;
  const now = new Date(2026, 11, 25, 12, 0, 0);
  it("초 없는 'HH:MM'과 시만 있는 'HH'도 판단", () => {
    expect(getScheduleStatus(s("13:00"), now)).toBe("UPCOMING");
    expect(getScheduleStatus(s("11"), now)).toBe("DONE");
  });
  it("±30분 경계는 ONGOING, 31분은 아님", () => {
    expect(getScheduleStatus(s("12:30:00"), now)).toBe("ONGOING");
    expect(getScheduleStatus(s("11:30:00"), now)).toBe("ONGOING");
    expect(getScheduleStatus(s("12:31:00"), now)).toBe("UPCOMING");
    expect(getScheduleStatus(s("11:29:00"), now)).toBe("DONE");
  });
  it("[현재 동작 기록] 오늘 '00:00' 일정은 시간 없음으로 봐서 지났어도 done이 아니고, 시간 있는 일정이 없으면 now도 없음", () => {
    expect(scheduleItemStates("2026-12-25", [s("00:00:00"), s("00:00")], now)).toEqual(["later", "later"]);
  });
  it("오늘: 뒤 일정이 지났으면 앞의 시간 없는 일정도 done, 다음 시간 없는 일정이 now가 될 수 있음", () => {
    expect(scheduleItemStates("2026-12-25", [s("00:00"), s("09:00"), s("00:00"), s("18:00")], now)).toEqual(["done", "done", "now", "later"]);
  });
  it("빈 목록은 빈 배열", () => {
    expect(scheduleItemStates("2026-12-25", [], now)).toEqual([]);
  });
});
