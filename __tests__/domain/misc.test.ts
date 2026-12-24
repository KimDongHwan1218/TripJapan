import { distanceKm, formatKm } from "@/domain/geo";
import { clusterPoints } from "@/domain/mapCluster";
import { getScheduleSubtitle, groupSchedulesByDay, schedulesOfDay, sortSchedules } from "@/domain/schedule";
import { seasonalCities } from "@/domain/seasonalCities";
import { getWeatherInfo, roundTemp, summarizeTripWeather, tempText } from "@/domain/weather";
import { errorText, hasJapanese, koreanOnly } from "@/utils/korean";
import { CITY_META } from "@/constants/cities";
import type { Schedule, TripDay } from "@/contexts/TripContext";

describe("geo", () => {
  it("도쿄역~신주쿠역 약 6km", () => {
    const d = distanceKm({ latitude: 35.6812, longitude: 139.7671 }, { latitude: 35.6896, longitude: 139.7006 });
    expect(d).toBeGreaterThan(5.5);
    expect(d).toBeLessThan(6.5);
  });
  it("같은 점은 0", () => {
    expect(distanceKm({ latitude: 35, longitude: 139 }, { latitude: 35, longitude: 139 })).toBe(0);
  });
  it("formatKm 기본 구간", () => {
    expect(formatKm(0.35)).toBe("350m");
    expect(formatKm(1.24)).toBe("1.2km");
    expect(formatKm(12.4)).toBe("12km");
  });
  // 경계값('1000m'·'10.0km')은 결재 #97(autopilot/format-km)에서 고침 — 합쳐지면 여기에 테스트 추가
});

describe("clusterPoints", () => {
  const region = { latitudeDelta: 0.3, longitudeDelta: 0.3 };
  it("같은 칸의 핀은 하나로, 평균 위치", () => {
    const pts = [
      { latitude: 35.01, longitude: 139.01 },
      { latitude: 35.03, longitude: 139.03 },
    ];
    const c = clusterPoints(pts, region);
    expect(c).toHaveLength(1);
    expect(c[0].items).toHaveLength(2);
    expect(c[0].latitude).toBeCloseTo(35.02);
    expect(c[0].samePoint).toBe(false);
  });
  it("멀리 떨어진 핀은 따로", () => {
    expect(clusterPoints([{ latitude: 35.01, longitude: 139.01 }, { latitude: 35.29, longitude: 139.29 }], region)).toHaveLength(2);
  });
  it("한 건물(20m 안)에 모인 묶음은 samePoint", () => {
    const c = clusterPoints([{ latitude: 35.0101, longitude: 139.0101 }, { latitude: 35.0102, longitude: 139.0102 }], region);
    expect(c[0].samePoint).toBe(true);
  });
  it("빈 목록", () => {
    expect(clusterPoints([], region)).toEqual([]);
  });
});

describe("schedule", () => {
  const sch = (id: number, day: number, time: string, sort_order?: number | null) =>
    ({ id, trip_day_id: day, activity: "a", notes: null, time, place_name: "a", latitude: null, longitude: null, place_id: null, sort_order }) as Schedule;

  it("sort_order가 시간보다 먼저(드래그 순서 유지)", () => {
    const list = [sch(1, 1, "09:00:00", 2), sch(2, 1, "18:00:00", 1)].sort(sortSchedules);
    expect(list.map((x) => x.id)).toEqual([2, 1]);
  });
  it("sort_order 없는 예전 일정은 시간순, 같으면 id순", () => {
    const list = [sch(3, 1, "12:00:00"), sch(1, 1, "09:00:00"), sch(2, 1, "12:00:00")].sort(sortSchedules);
    expect(list.map((x) => x.id)).toEqual([1, 2, 3]);
  });
  it("날짜별로 묶고 다른 날 일정은 섞이지 않음", () => {
    const days = [{ id: 10, trip_id: 1, date: "2026-12-10" }, { id: 11, trip_id: 1, date: "2026-12-11" }] as TripDay[];
    const g = groupSchedulesByDay(days, [sch(1, 11, "09:00:00"), sch(2, 10, "09:00:00"), sch(3, 99, "09:00:00")]);
    expect(g.map((d) => d.schedules.map((x) => x.id))).toEqual([[2], [1]]);
  });
  // 일정·일정 편집·지난 여행이 이 함수 하나를 씀 — 빈 날도 칸이 있어야 Day 탭 번호가 안 밀림, 순서는 tripDays 그대로
  it("일정 없는 날도 빈 칸으로 포함, 날 순서는 tripDays 순서, 하루 안은 sortSchedules", () => {
    const days = [{ id: 12, trip_id: 1, date: "2026-12-12" }, { id: 10, trip_id: 1, date: "2026-12-10" }, { id: 11, trip_id: 1, date: "2026-12-11" }] as TripDay[];
    const g = groupSchedulesByDay(days, [sch(1, 10, "18:00:00"), sch(2, 10, "09:00:00", 0), sch(3, 12, "09:00:00")]);
    expect(g.map((d) => d.day.id)).toEqual([12, 10, 11]);
    expect(g.map((d) => d.schedules.map((x) => x.id))).toEqual([[3], [2, 1], []]);
  });
  it("schedulesOfDay는 groupSchedulesByDay의 한 칸과 같고 원본 배열을 바꾸지 않음", () => {
    const list = [sch(1, 10, "18:00:00"), sch(2, 10, "09:00:00"), sch(3, 11, "08:00:00")];
    expect(schedulesOfDay(10, list).map((x) => x.id)).toEqual([2, 1]);
    expect(list.map((x) => x.id)).toEqual([1, 2, 3]);
    expect(schedulesOfDay(99, list)).toEqual([]);
  });
  it("부제목: 주소 우선, 제목과 같거나 일본어면 숨김", () => {
    expect(getScheduleSubtitle({ activity: "센소지", notes: "도쿄 다이토구", place_name: "센소지" })).toBe("도쿄 다이토구");
    expect(getScheduleSubtitle({ activity: "센소지", notes: "東京都台東区", place_name: "센소지" })).toBeNull();
    expect(getScheduleSubtitle({ activity: "점심", notes: null, place_name: "이치란 라멘" })).toBe("이치란 라멘");
  });
});

describe("seasonalCities", () => {
  it("1~12월 모두 4곳, 전부 CITY_META에 있는 도시", () => {
    for (let m = 1; m <= 12; m++) {
      const picks = seasonalCities(m);
      expect(picks).toHaveLength(4);
      picks.forEach((p) => expect(CITY_META[p.city]).toBeDefined());
    }
  });
  it("범위 밖 달은 겨울 목록", () => {
    expect(seasonalCities(13)).toEqual(seasonalCities(1));
  });
});

describe("weather", () => {
  it("코드 구간", () => {
    expect(getWeatherInfo(0).label).toBe("맑음");
    expect(getWeatherInfo(2).label).toBe("구름 조금");
    expect(getWeatherInfo(45).label).toBe("안개");
    expect(getWeatherInfo(61).label).toBe("비");
    expect(getWeatherInfo(73).label).toBe("눈");
    expect(getWeatherInfo(95).label).toBe("뇌우");
    expect(getWeatherInfo(null).label).toBe("");
  });
  it("기온이 빠진 날은 0°가 아니라 —", () => {
    expect(roundTemp(null)).toBeNull();
    expect(roundTemp(undefined)).toBeNull();
    expect(roundTemp(-0.4)).toBe(-0);
    expect(roundTemp(12.6)).toBe(13);
    expect(tempText(null)).toBe("—");
    expect(tempText(3)).toBe("3°");
    const days = [
      { date: "2026-12-20", minTemp: 2, maxTemp: 9, code: 0, rainProb: null },
      { date: "2026-12-21", minTemp: null, maxTemp: null, code: 0, rainProb: null },
    ];
    const sum = summarizeTripWeather(days, "2026-12-20", "2026-12-21");
    expect(sum.min).toBe(2);
    expect(sum.max).toBe(9);
  });
  // 80~82(소나기)가 '뇌우'로 나오는 건 결재 #33(autopilot/weather-codes)에서 고침
});

describe("korean", () => {
  it("일본어(가나·한자) 감지", () => {
    expect(hasJapanese("センソウジ")).toBe(true);
    expect(hasJapanese("浅草寺")).toBe(true);
    expect(hasJapanese("센소지 Asakusa 123")).toBe(false);
    expect(hasJapanese(null)).toBe(false);
  });
  it("koreanOnly는 일본어가 섞이면 null", () => {
    expect(koreanOnly("도쿄역 丸の内")).toBeNull();
    expect(koreanOnly("도쿄역")).toBe("도쿄역");
    expect(koreanOnly("")).toBeNull();
  });
  it("errorText는 한글 메시지만 보여 주고 영어·빈 값은 기본 문구", () => {
    expect(errorText(new Error("이미 리뷰를 쓴 장소예요."), "실패")).toBe("이미 리뷰를 쓴 장소예요.");
    expect(errorText(new TypeError("Network request failed"), "실패")).toBe("실패");
    expect(errorText(new SyntaxError("JSON Parse error: Unexpected character: <"), "실패")).toBe("실패");
    expect(errorText(null, "실패")).toBe("실패");
    expect(errorText({ message: 42 }, "실패")).toBe("실패");
  });
});
