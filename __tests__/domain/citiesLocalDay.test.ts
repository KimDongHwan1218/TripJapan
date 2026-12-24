// 도시 좌표·이름(nearestCity·getCityLabel), 날짜 자르기(localDay), 도시 판별(isTripCity), 리뷰 기간 경계 — 테스트 27차
// TZ=Asia/Seoul(npm run test:ci) 기준
import { nearestCity, getCityLabel, CITY_META, JAPAN_REGION } from "@/constants/cities";
import { localDay, isInTripReviewWindow, TRIP_REVIEW_WINDOW_MS } from "@/domain/tripPhase";
import { isTripCity, resolveExploreCity } from "@/domain/exploreCity";

describe("nearestCity", () => {
  it("도시 중심 좌표는 그 도시", () => {
    const c = CITY_META.Osaka.center;
    expect(nearestCity(c.lat, c.lng)).toBe("Osaka");
  });

  it("도쿄역 근처(1km 안쪽)는 도쿄", () => {
    expect(nearestCity(35.685, 139.77)).toBe("Tokyo");
  });

  it("어느 도시에서도 maxKm 밖이면 null(태평양 한가운데)", () => {
    expect(nearestCity(30, 150)).toBeNull();
  });

  it("maxKm를 0으로 주면 중심 좌표 자체여도 null(엄격한 미만 비교)", () => {
    const c = CITY_META.Kyoto.center;
    expect(nearestCity(c.lat, c.lng, 0)).toBeNull();
  });

  it("두 도시 사이에서는 더 가까운 쪽(오사카 쪽으로 치우친 점)", () => {
    const o = CITY_META.Osaka.center;
    const k = CITY_META.Kyoto.center;
    const lat = o.lat + (k.lat - o.lat) * 0.2;
    const lng = o.lng + (k.lng - o.lng) * 0.2;
    expect(nearestCity(lat, lng)).toBe("Osaka");
  });
});

describe("getCityLabel", () => {
  it("TripCity 키는 한국어 이름", () => {
    expect(getCityLabel("Tokyo")).toBe("도쿄");
  });
  it("모르는 값은 받은 그대로", () => {
    expect(getCityLabel("Seoul")).toBe("Seoul");
  });
  it("null·undefined·빈 문자열은 빈 문자열", () => {
    expect(getCityLabel(null)).toBe("");
    expect(getCityLabel(undefined)).toBe("");
    expect(getCityLabel("")).toBe("");
  });
  it("JAPAN_REGION은 일본 전체가 보이는 넓은 영역", () => {
    expect(JAPAN_REGION.latitudeDelta).toBeGreaterThanOrEqual(10);
  });
});

describe("localDay", () => {
  it("YYYY-MM-DD는 기기 시간대 그날 자정", () => {
    const d = localDay("2026-12-31");
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 11, 31, 0]);
  });

  it("뒤에 시각이 붙은 ISO 문자열도 앞 날짜만 본다(UTC 시각에 끌려 하루 밀리지 않음)", () => {
    const d = localDay("2026-03-01T23:30:00Z");
    expect([d.getMonth(), d.getDate()]).toEqual([2, 1]);
  });

  it("형식이 다른 문자열은 Date로 읽고 자정으로 맞춤", () => {
    const d = localDay("March 5, 2026 15:20");
    expect([d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2, 5, 0, 0]);
  });

  it("깨진 문자열은 Invalid Date", () => {
    expect(Number.isNaN(localDay("not-a-date").getTime())).toBe(true);
  });
});

describe("isInTripReviewWindow 경계", () => {
  const trip = { id: 1, start_date: "2026-12-01", end_date: "2026-12-03" } as any;
  const endMidnight = localDay("2026-12-03").getTime();

  it("기간 상수는 7일", () => {
    expect(TRIP_REVIEW_WINDOW_MS).toBe(7 * 86400000);
  });
  it("마지막 날 자정 + 7일 - 1ms 이면 아직 열림", () => {
    expect(isInTripReviewWindow(trip, new Date(endMidnight + TRIP_REVIEW_WINDOW_MS - 1))).toBe(true);
  });
  it("마지막 날 자정 + 정확히 7일이면 닫힘", () => {
    expect(isInTripReviewWindow(trip, new Date(endMidnight + TRIP_REVIEW_WINDOW_MS))).toBe(false);
  });
  it("여행 중(마지막 날)에는 열리지 않음", () => {
    expect(isInTripReviewWindow(trip, new Date(endMidnight + 3600000))).toBe(false);
  });
});

describe("isTripCity", () => {
  it("CITY_META 키만 참", () => {
    expect(isTripCity("Sapporo")).toBe(true);
    expect(isTripCity("sapporo")).toBe(false);
  });
  it("문자열이 아니거나 프로토타입 이름이면 거짓", () => {
    expect(isTripCity(1)).toBe(false);
    expect(isTripCity(null)).toBe(false);
    expect(isTripCity("toString")).toBe(false);
    expect(isTripCity("__proto__")).toBe(false);
  });
  it("resolveExploreCity는 picked → tripCity → saved 순서로 첫 유효값", () => {
    expect(resolveExploreCity({ picked: "toString", tripCity: "Kobe", saved: "Nara" })).toBe("Kobe");
  });
});
