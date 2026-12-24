// domain/placeSort(둘러보기 정렬 칩: 추천순·거리순, 300km 기준)와 domain/weather 빈 곳(아이콘 색·비 오는 날·여행 기간 요약 경계)
// 2026-12-24 오토파일럿(tests-screens-17)
import { PLACE_SORTS, NEAR_KM, canSortByDistance, sortLabel, sortPlaces, type PlaceSort } from "@/domain/placeSort";
import { distanceKm, formatKm } from "@/domain/geo";
import { getWeatherInfo, isWetCode, isWetDay, summarizeTripWeather, weatherIconColor, WET_PROB, type DayWeather } from "@/domain/weather";
import { colors } from "@/styles";

const shinjuku = { latitude: 35.6896, longitude: 139.7006 };
const tokyoSt = { latitude: 35.6812, longitude: 139.7671 };
const osaka = { latitude: 34.7025, longitude: 135.4959 };
const seoul = { latitude: 37.5665, longitude: 126.978 };

describe("placeSort", () => {
  it("칩 이름: 추천순·거리순, 모르는 값은 추천순", () => {
    expect(PLACE_SORTS.map((s) => s.label)).toEqual(["추천순", "거리순"]);
    expect(sortLabel("distance")).toBe("거리순");
    expect(sortLabel("recommended")).toBe("추천순");
    expect(sortLabel("nope" as PlaceSort)).toBe("추천순");
  });

  it("추천순이거나 내 위치가 없으면 서버 순서 그대로(같은 배열)", () => {
    const list = [{ id: 1, ...osaka }, { id: 2, ...tokyoSt }];
    expect(sortPlaces(list, "recommended", shinjuku)).toBe(list);
    expect(sortPlaces(list, "distance", null)).toBe(list);
  });

  it("거리순: 가까운 순, 원본 배열은 그대로", () => {
    const list = [
      { id: "osaka", ...osaka },
      { id: "tokyo", ...tokyoSt },
      { id: "shinjuku", ...shinjuku },
    ];
    const copy = [...list];
    expect(sortPlaces(list, "distance", shinjuku).map((p) => p.id)).toEqual(["shinjuku", "tokyo", "osaka"]);
    expect(list).toEqual(copy);
  });

  it("거리순: 좌표 없는 곳(null·undefined)은 맨 뒤, 서로는 원래 순서. 위도 0은 좌표 있음으로 셈", () => {
    const list = [
      { id: "noLat", latitude: null, longitude: 139 },
      { id: "far", ...osaka },
      { id: "noLng", latitude: 35, longitude: undefined },
      { id: "near", ...tokyoSt },
      { id: "zero", latitude: 0, longitude: 0 },
    ];
    expect(sortPlaces(list, "distance", shinjuku).map((p) => p.id)).toEqual(["near", "far", "zero", "noLat", "noLng"]);
  });

  it("거리순: 같은 거리면 서버 순서 유지(안정 정렬)", () => {
    const list = [
      { id: "b", ...tokyoSt },
      { id: "a", ...tokyoSt },
      { id: "c", ...tokyoSt },
    ];
    expect(sortPlaces(list, "distance", shinjuku).map((p) => p.id)).toEqual(["b", "a", "c"]);
  });

  it("거리순을 보여 줄지: 내 위치가 있고 300km 안 장소가 하나라도 있을 때만", () => {
    expect(NEAR_KM).toBe(300);
    expect(canSortByDistance([tokyoSt], null)).toBe(false);
    expect(canSortByDistance([], shinjuku)).toBe(false);
    // 서울에서 도쿄 지도를 보면 전부 1,000km대 → 뜻이 없음
    expect(distanceKm(seoul, tokyoSt)).toBeGreaterThan(1000);
    expect(canSortByDistance([tokyoSt, shinjuku], seoul)).toBe(false);
    // 도쿄~오사카는 약 400km — 300km 밖
    expect(canSortByDistance([osaka], shinjuku)).toBe(false);
    expect(canSortByDistance([osaka, tokyoSt], shinjuku)).toBe(true);
    // 좌표 없는 곳만 있으면 false
    expect(canSortByDistance([{ latitude: null, longitude: null }], shinjuku)).toBe(false);
  });
});

describe("geo formatKm 경계", () => {
  it("반올림 뒤 단위: 0.9996km는 1000m가 아니라 1.0km, 9.96km는 10.0km가 아니라 10km", () => {
    expect(formatKm(0)).toBe("0m");
    expect(formatKm(0.004)).toBe("0m");
    expect(formatKm(0.994)).toBe("990m");
    expect(formatKm(0.9996)).toBe("1.0km");
    expect(formatKm(9.94)).toBe("9.9km");
    expect(formatKm(9.96)).toBe("10km");
    expect(formatKm(123.4)).toBe("123km");
  });
});

describe("weather 빈 곳", () => {
  it("코드 경계: 3/45/48/51/67/71/77/80/82/85/86/95/99", () => {
    const icon = (c: number) => getWeatherInfo(c).icon;
    expect(icon(3)).toBe("partly-sunny");
    expect(icon(45)).toBe("cloudy");
    expect(icon(48)).toBe("cloudy");
    expect(icon(51)).toBe("rainy");
    expect(icon(67)).toBe("rainy");
    expect(icon(71)).toBe("snow");
    expect(icon(77)).toBe("snow");
    expect(getWeatherInfo(80).label).toBe("소나기");
    expect(getWeatherInfo(82).label).toBe("소나기");
    expect(icon(85)).toBe("snow");
    expect(icon(86)).toBe("snow");
    expect(icon(95)).toBe("thunderstorm");
    expect(icon(99)).toBe("thunderstorm");
    expect(getWeatherInfo(null).label).toBe("");
  });

  it("아이콘 색: 해는 노랑(warning), 비·눈은 파랑(info), 구름·뇌우는 회색 — 빨강(primary)은 안 씀", () => {
    expect(weatherIconColor("sunny")).toBe(colors.warning);
    expect(weatherIconColor("partly-sunny")).toBe(colors.warning);
    expect(weatherIconColor("rainy")).toBe(colors.info);
    expect(weatherIconColor("snow")).toBe(colors.info);
    expect(weatherIconColor("cloudy")).toBe(colors.textTertiary);
    expect(weatherIconColor("thunderstorm")).toBe(colors.textTertiary);
    for (const i of ["sunny", "partly-sunny", "cloudy", "rainy", "snow", "thunderstorm"] as const) {
      expect(weatherIconColor(i)).not.toBe(colors.primary);
    }
  });

  it("비 오는 날: 이슬비(51)부터, 또는 비 확률 60% 이상. 안개(48)·확률 null은 아님", () => {
    expect(isWetCode(48)).toBe(false);
    expect(isWetCode(51)).toBe(true);
    expect(isWetDay({ code: 0, rainProb: WET_PROB })).toBe(true);
    expect(isWetDay({ code: 0, rainProb: WET_PROB - 1 })).toBe(false);
    expect(isWetDay({ code: 0, rainProb: null })).toBe(false);
    expect(isWetDay({ code: 0 })).toBe(false);
    expect(isWetDay({ code: 61, rainProb: 0 })).toBe(true);
  });

  const day = (date: string, extra: Partial<DayWeather> = {}): DayWeather => ({
    date,
    maxTemp: 10,
    minTemp: 2,
    code: 0,
    rainProb: 0,
    ...extra,
  });
  const forecast = ["2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"].map((d) => day(d));

  it("여행이 예보 안: 일수·비 오는 날·최저·최고, missing 0", () => {
    const days = [
      day("2026-12-24"),
      day("2026-12-25", { code: 61, maxTemp: 8, minTemp: -1 }),
      day("2026-12-26", { rainProb: 70, maxTemp: 12 }),
    ];
    const s = summarizeTripWeather(days, "2026-12-24", "2026-12-26");
    expect(s.totalDays).toBe(3);
    expect(s.wetDays).toBe(2);
    expect(s.min).toBe(-1);
    expect(s.max).toBe(12);
    expect(s.missing).toBe(0);
  });

  it("여행 중이면 지난 날은 안 셈 — 오늘(예보 첫날)부터, 시간이 붙은 날짜도", () => {
    const s = summarizeTripWeather(forecast, "2026-12-20T00:00:00Z", "2026-12-25T00:00:00Z");
    expect(s.inTrip.map((d) => d.date)).toEqual(["2026-12-24", "2026-12-25"]);
    expect(s.totalDays).toBe(2);
    expect(s.missing).toBe(0);
  });

  it("여행 일부가 예보 밖이면 missing으로", () => {
    const s = summarizeTripWeather(forecast, "2026-12-26", "2027-01-02");
    expect(s.inTrip).toHaveLength(2);
    expect(s.totalDays).toBe(8);
    expect(s.missing).toBe(6);
  });

  it("여행이 통째로 예보 뒤면 전부 missing, 최저·최고 null", () => {
    const s = summarizeTripWeather(forecast, "2027-02-01", "2027-02-03");
    expect(s).toMatchObject({ totalDays: 3, wetDays: 0, min: null, max: null, missing: 3 });
  });

  it("이미 끝난 여행(예보 첫날보다 전)은 일수 0 — 음수 missing이 안 나옴", () => {
    const s = summarizeTripWeather(forecast, "2026-12-01", "2026-12-05");
    expect(s.totalDays).toBe(0);
    expect(s.missing).toBe(0);
  });

  it("예보가 비었으면(받기 실패) 여행 일수만큼 missing", () => {
    const s = summarizeTripWeather([], "2026-12-24", "2026-12-25");
    expect(s).toMatchObject({ totalDays: 2, missing: 2, min: null, max: null });
  });

  it("기온이 전부 빠진 날만 있으면 최저·최고 null(0°를 지어내지 않음)", () => {
    const s = summarizeTripWeather([day("2026-12-24", { maxTemp: null, minTemp: null })], "2026-12-24", "2026-12-24");
    expect(s.min).toBeNull();
    expect(s.max).toBeNull();
    expect(s.totalDays).toBe(1);
  });
});
