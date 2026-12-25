// 테스트 76차(tests-screens-76) — 지도 쪽 순수 함수 경계: 거리·거리 글자(domain/geo), 정렬 칩(domain/placeSort),
// 핀 묶기(domain/mapCluster), 달별 추천 도시(domain/seasonalCities), 둘러보기 지역 고르기(domain/exploreCity),
// 사진 주소 거르기(utils/photoUrl). 네트워크 없음. 공통 목은 __tests__/jest.setup.tsx
import { distanceKm, formatKm } from "@/domain/geo";
import { canSortByDistance, sortPlaces, sortLabel, PLACE_SORTS, NEAR_KM } from "@/domain/placeSort";
import { clusterPoints } from "@/domain/mapCluster";
import { seasonalCities } from "@/domain/seasonalCities";
import { isTripCity, resolveExploreCity, EXPLORE_CITIES } from "@/domain/exploreCity";
import { CITY_META, DEFAULT_CITY } from "@/constants/cities";
import { photoUrl, imgSrc } from "@/utils/photoUrl";

const SEOUL = { latitude: 37.5665, longitude: 126.978 };
const TOKYO = { latitude: 35.6812, longitude: 139.7671 };

describe("distanceKm·formatKm", () => {
  it("같은 점은 0km, 방향을 바꿔도 같은 거리", () => {
    expect(distanceKm(TOKYO, TOKYO)).toBe(0);
    expect(distanceKm(SEOUL, TOKYO)).toBeCloseTo(distanceKm(TOKYO, SEOUL), 9);
  });

  it("위도 1도는 약 111.19km, 서울–도쿄는 1,100km대", () => {
    expect(distanceKm({ latitude: 0, longitude: 0 }, { latitude: 1, longitude: 0 })).toBeCloseTo(111.19, 1);
    const d = distanceKm(SEOUL, TOKYO);
    expect(d).toBeGreaterThan(1100);
    expect(d).toBeLessThan(1200);
  });

  it("아주 가까우면 0m, 360m처럼 10m 단위", () => {
    expect(formatKm(0)).toBe("0m");
    expect(formatKm(0.0004)).toBe("0m");
    expect(formatKm(0.356)).toBe("360m");
  });

  it("0.9996km는 '1000m'가 아니라 '1.0km'", () => {
    expect(formatKm(0.9996)).toBe("1.0km");
  });

  it("9.96km는 '10.0km'가 아니라 '10km', 12.4km는 '12km'", () => {
    expect(formatKm(9.96)).toBe("10km");
    expect(formatKm(12.4)).toBe("12km");
    expect(formatKm(1.24)).toBe("1.2km");
  });
});

describe("placeSort", () => {
  const near = { id: 1, latitude: TOKYO.latitude + 0.01, longitude: TOKYO.longitude };
  const far = { id: 2, latitude: TOKYO.latitude + 0.2, longitude: TOKYO.longitude };
  const none = { id: 3, latitude: null, longitude: null };

  it("칩은 추천순·거리순 두 개, 모르는 키 이름은 '추천순'", () => {
    expect(PLACE_SORTS.map((s) => s.label)).toEqual(["추천순", "거리순"]);
    expect(sortLabel("distance")).toBe("거리순");
    expect(sortLabel("nope" as never)).toBe("추천순");
  });

  it("내 위치가 없거나 좌표 있는 곳이 없으면 거리순을 안 보임", () => {
    expect(canSortByDistance([near], null)).toBe(false);
    expect(canSortByDistance([none], TOKYO)).toBe(false);
    expect(canSortByDistance([], TOKYO)).toBe(false);
  });

  it("서울에서 도쿄 지도를 보면(300km 밖) 거리순 없음, 300km 안쪽이 하나라도 있으면 보임", () => {
    expect(NEAR_KM).toBe(300);
    expect(canSortByDistance([near, far], SEOUL)).toBe(false);
    // 위도 2.6도 ≈ 289km(안쪽), 2.8도 ≈ 311km(바깥)
    const me = { latitude: 30, longitude: 130 };
    expect(canSortByDistance([{ latitude: 32.6, longitude: 130 }], me)).toBe(true);
    expect(canSortByDistance([{ latitude: 32.8, longitude: 130 }], me)).toBe(false);
  });

  it("추천순이거나 내 위치가 없으면 받은 배열 그대로(같은 참조)", () => {
    const list = [far, near];
    expect(sortPlaces(list, "recommended", TOKYO)).toBe(list);
    expect(sortPlaces(list, "distance", null)).toBe(list);
  });

  it("거리순: 가까운 순, 좌표 없는 곳은 맨 뒤(서로는 원래 순서), 원본 배열은 그대로", () => {
    const none2 = { id: 4, latitude: 35, longitude: null };
    const list = [none, far, none2, near];
    const out = sortPlaces(list, "distance", TOKYO);
    expect(out.map((p) => p.id)).toEqual([1, 2, 3, 4]);
    expect(list.map((p) => p.id)).toEqual([3, 2, 4, 1]);
  });

  it("거리가 같으면 받은 순서 유지", () => {
    const a = { id: 10, latitude: TOKYO.latitude + 0.05, longitude: TOKYO.longitude };
    const b = { id: 11, latitude: TOKYO.latitude + 0.05, longitude: TOKYO.longitude };
    expect(sortPlaces([b, a], "distance", TOKYO).map((p) => p.id)).toEqual([11, 10]);
  });
});

describe("clusterPoints", () => {
  const p = (latitude: number, longitude: number) => ({ latitude, longitude });

  it("빈 목록이면 빈 묶음", () => {
    expect(clusterPoints([], { latitudeDelta: 1, longitudeDelta: 1 })).toEqual([]);
  });

  it("delta가 0·음수·NaN이면 묶지 않고 하나씩(samePoint, 키 p0·p1)", () => {
    const pts = [p(35, 139), p(35, 139)];
    for (const r of [
      { latitudeDelta: 0, longitudeDelta: 1 },
      { latitudeDelta: 1, longitudeDelta: -1 },
      { latitudeDelta: NaN, longitudeDelta: 1 },
    ]) {
      const out = clusterPoints(pts, r);
      expect(out.map((c) => c.key)).toEqual(["p0", "p1"]);
      expect(out.every((c) => c.samePoint && c.items.length === 1)).toBe(true);
    }
  });

  it("같은 칸 두 핀은 하나로 — 가운데는 평균, 20m보다 멀면 samePoint 아님", () => {
    const out = clusterPoints([p(0.1, 0.1), p(0.3, 0.5)], { latitudeDelta: 3, longitudeDelta: 3 });
    expect(out).toHaveLength(1);
    expect(out[0].latitude).toBeCloseTo(0.2, 9);
    expect(out[0].longitude).toBeCloseTo(0.3, 9);
    expect(out[0].samePoint).toBe(false);
  });

  it("거의 같은 자리(20m 안)에 모인 묶음은 samePoint", () => {
    const out = clusterPoints([p(35.0, 139.0), p(35.0001, 139.0001)], { latitudeDelta: 0.3, longitudeDelta: 0.3 });
    expect(out).toHaveLength(1);
    expect(out[0].samePoint).toBe(true);
  });

  it("0을 사이에 둔 두 점(-0.1·0.1)은 다른 칸", () => {
    const out = clusterPoints([p(-0.1, 0.5), p(0.1, 0.5)], { latitudeDelta: 3, longitudeDelta: 3 });
    expect(out).toHaveLength(2);
  });
});

describe("seasonalCities", () => {
  it("1~12월 모두 4곳씩", () => {
    for (let m = 1; m <= 12; m++) expect(seasonalCities(m)).toHaveLength(4);
  });

  it("3월은 교토 벚꽃, 11월은 교토 단풍, 12월은 겨울(삿포로)", () => {
    expect(seasonalCities(3)[0]).toEqual({ city: "Kyoto", title: "벚꽃이 가득한 교토" });
    expect(seasonalCities(11)[0].title).toBe("단풍이 절정인 교토");
    expect(seasonalCities(12)[0].city).toBe("Sapporo");
  });

  it("0·13·NaN 같은 달 밖 값은 겨울 목록", () => {
    expect(seasonalCities(0)).toBe(seasonalCities(1));
    expect(seasonalCities(13)).toBe(seasonalCities(1));
    expect(seasonalCities(NaN)).toBe(seasonalCities(1));
  });

  it("추천 도시는 전부 도시 표(CITY_META)에 있는 도시", () => {
    for (let m = 1; m <= 12; m++) seasonalCities(m).forEach((x) => expect(isTripCity(x.city)).toBe(true));
  });
});

describe("exploreCity", () => {
  it("prototype 이름(toString·constructor)·대소문자 다른 값은 도시가 아님", () => {
    expect(isTripCity("toString")).toBe(false);
    expect(isTripCity("constructor")).toBe(false);
    expect(isTripCity("kyoto")).toBe(false);
    expect(isTripCity(123)).toBe(false);
    expect(isTripCity("Kyoto")).toBe(true);
  });

  it("고른 도시가 깨졌으면 여행 도시, 그것도 깨졌으면 저장값, 다 없으면 도쿄", () => {
    expect(resolveExploreCity({ picked: "Mars", tripCity: "Osaka", saved: "Kyoto" })).toBe("Osaka");
    expect(resolveExploreCity({ picked: null, tripCity: "hasOwnProperty", saved: "Kyoto" })).toBe("Kyoto");
    expect(resolveExploreCity({})).toBe(DEFAULT_CITY);
    expect(DEFAULT_CITY).toBe("Tokyo");
  });

  it("고르는 목록은 CITY_META 순서 그대로", () => {
    expect(EXPLORE_CITIES).toEqual(Object.keys(CITY_META));
  });
});

describe("photoUrl·imgSrc", () => {
  it("https가 아니거나 비었거나 호스트가 없으면 null", () => {
    expect(photoUrl(null)).toBeNull();
    expect(photoUrl("")).toBeNull();
    expect(photoUrl("null")).toBeNull();
    expect(photoUrl("http://a.com/x.jpg")).toBeNull();
    expect(photoUrl("https:///x.jpg")).toBeNull();
    expect(photoUrl("/images/x.jpg")).toBeNull();
  });

  it("앞뒤 공백은 떼고, 대문자 HTTPS도 받음", () => {
    expect(photoUrl("  https://a.com/x.jpg ")).toBe("https://a.com/x.jpg");
    expect(photoUrl("HTTPS://A.com/x.jpg")).toBe("HTTPS://A.com/x.jpg");
  });

  it("테스트 더미 dummy.image와 그 하위 도메인은 null, 이름만 비슷한 도메인은 통과", () => {
    expect(photoUrl("https://dummy.image/place_1.jpg")).toBeNull();
    expect(photoUrl("https://DUMMY.IMAGE:443/place_1.jpg")).toBeNull();
    expect(photoUrl("https://cdn.dummy.image/x")).toBeNull();
    expect(photoUrl("https://notdummy.image/x")).toBe("https://notdummy.image/x");
  });

  it("위키미디어만 User-Agent 머리를 붙임", () => {
    expect(imgSrc("https://upload.wikimedia.org/a.jpg").headers?.["User-Agent"]).toMatch(/^niru\//);
    expect(imgSrc("https://commons.wikimedia.org/wiki/Special:FilePath/a.jpg").headers).toBeDefined();
    expect(imgSrc("https://example.com/a.jpg")).toEqual({ uri: "https://example.com/a.jpg" });
  });
});
