// 15차 — 순수 함수(정렬 칩·숫자 표기·사진 주소·공용 사진 출처·날씨 보조) 경계값
import { canSortByDistance, sortLabel, sortPlaces, NEAR_KM, PLACE_SORTS } from "@/domain/placeSort";
import { formatCount, formatScore as formatRating } from "@/utils/format";
import { photoUrl, imgSrc } from "@/utils/photoUrl";
import { commonsCredit, withPlaceImage } from "@/utils/placeImage";
import { isWetCode, isWetDay, summarizeTripWeather, weatherIconColor, WET_PROB, roundTemp, type DayWeather } from "@/domain/weather";
import { distanceKm, formatKm } from "@/domain/geo";
import { colors } from "@/styles";

const TOKYO = { latitude: 35.6812, longitude: 139.7671 };
const SEOUL = { latitude: 37.5665, longitude: 126.978 };

describe("placeSort", () => {
  const list = [
    { id: "far", latitude: 35.0116, longitude: 135.7681 }, // 교토 ~360km
    { id: "nocoord", latitude: null, longitude: null },
    { id: "near", latitude: 35.6896, longitude: 139.7006 }, // 신주쿠 ~6km
    { id: "mid", latitude: 35.4437, longitude: 139.638 }, // 요코하마 ~28km
    { id: "nocoord2", latitude: 35.7 },
  ];

  it("라벨: 알 수 없는 키는 추천순", () => {
    expect(PLACE_SORTS.map((s) => s.key)).toEqual(["recommended", "distance"]);
    expect(sortLabel("distance")).toBe("거리순");
    expect(sortLabel("x" as any)).toBe("추천순");
  });

  it("내 위치가 없거나 추천순이면 원래 배열 그대로(같은 참조)", () => {
    expect(sortPlaces(list, "distance", null)).toBe(list);
    expect(sortPlaces(list, "recommended", TOKYO)).toBe(list);
  });

  it("거리순: 가까운 순, 좌표 없는 곳은 맨 뒤에서 원래 순서 유지, 원본은 안 바뀜", () => {
    const before = list.map((p) => p.id);
    const out = sortPlaces(list, "distance", TOKYO).map((p) => p.id);
    expect(out).toEqual(["near", "mid", "far", "nocoord", "nocoord2"]);
    expect(list.map((p) => p.id)).toEqual(before);
  });

  it("거리가 같으면 원래 순서", () => {
    const same = [{ id: "a", ...TOKYO }, { id: "b", ...TOKYO }, { id: "c", ...TOKYO }];
    expect(sortPlaces(same, "distance", TOKYO).map((p) => p.id)).toEqual(["a", "b", "c"]);
  });

  it("빈 목록", () => {
    expect(sortPlaces([], "distance", TOKYO)).toEqual([]);
    expect(canSortByDistance([], TOKYO)).toBe(false);
  });

  it("거리순 칩: 300km 안 장소가 하나라도 있어야 함(서울에서 도쿄 지도는 안 됨)", () => {
    expect(canSortByDistance(list, null)).toBe(false);
    expect(canSortByDistance(list, TOKYO)).toBe(true);
    expect(canSortByDistance(list, SEOUL)).toBe(false);
    expect(canSortByDistance([{ latitude: null, longitude: null }], TOKYO)).toBe(false);
    expect(NEAR_KM).toBe(300);
  });

  it("좌표 0(적도·본초자오선)은 '없음'이 아니라 실제 좌표로 셈", () => {
    expect(canSortByDistance([{ latitude: 0, longitude: 0 }], { latitude: 0.1, longitude: 0.1 })).toBe(true);
  });
});

describe("geo 경계", () => {
  it("formatKm 반올림 경계에서 단위가 먼저 올라감", () => {
    expect(formatKm(0)).toBe("0m");
    expect(formatKm(0.004)).toBe("0m");
    expect(formatKm(0.996)).toBe("1.0km");
    expect(formatKm(9.96)).toBe("10km");
    expect(formatKm(123.4)).toBe("123km");
  });
  it("distanceKm는 대칭이고 서울~도쿄 약 1,150km", () => {
    const d = distanceKm(SEOUL, TOKYO);
    expect(d).toBeCloseTo(distanceKm(TOKYO, SEOUL), 9);
    expect(d).toBeGreaterThan(1100);
    expect(d).toBeLessThan(1200);
  });
  it("날짜 변경선을 넘는 두 점도 짧은 쪽 거리", () => {
    expect(distanceKm({ latitude: 0, longitude: 179.9 }, { latitude: 0, longitude: -179.9 })).toBeLessThan(30);
  });
});

describe("format(옛 detailFormat)", () => {
  it("개수: 1만 미만은 쉼표, 이상은 '만'(소수 한 자리 내림, .0은 버림)", () => {
    expect(formatCount(0)).toBe("0");
    expect(formatCount(7)).toBe("7");
    expect(formatCount(1234)).toBe("1,234");
    expect(formatCount(9999)).toBe("9,999");
    expect(formatCount(10000)).toBe("1만");
    expect(formatCount(12345)).toBe("1.2만");
    expect(formatCount(19999)).toBe("1.9만"); // 반올림이 아니라 내림
    expect(formatCount(150000)).toBe("15만");
  });
  it("개수: 음수·NaN·무한대는 0", () => {
    expect(formatCount(-3)).toBe("0");
    expect(formatCount(NaN)).toBe("0");
    expect(formatCount(Infinity)).toBe("0");
  });
  it("별점: 소수 한 자리 고정", () => {
    expect(formatRating(4)).toBe("4.0");
    expect(formatRating(4.44)).toBe("4.4");
    expect(formatRating(4.45)).toBe("4.5");
    expect(formatRating(0)).toBe("0.0");
    expect(formatRating(5)).toBe("5.0");
  });
});

describe("photoUrl", () => {
  it("https 실제 주소만 통과, 앞뒤 공백은 잘라 냄", () => {
    expect(photoUrl("https://example.com/a.jpg")).toBe("https://example.com/a.jpg");
    expect(photoUrl("  https://example.com/a.jpg ")).toBe("https://example.com/a.jpg");
    expect(photoUrl("HTTPS://Example.com/a.jpg")).toBe("HTTPS://Example.com/a.jpg");
  });
  it("빈 값·'null'·http·상대 경로·호스트 없는 주소는 null", () => {
    for (const u of [undefined, null, "", "   ", "null", "http://example.com/a.jpg", "/img/a.jpg", "https:///a.jpg", "file:///a.jpg"]) {
      expect(photoUrl(u as any)).toBeNull();
    }
  });
  it("테스트 더미 도메인(하위 도메인·포트·대문자 포함)은 null, 비슷한 이름은 통과", () => {
    expect(photoUrl("https://dummy.image/place_1.jpg")).toBeNull();
    expect(photoUrl("https://cdn.dummy.image/place_1.jpg")).toBeNull();
    expect(photoUrl("https://DUMMY.IMAGE:443/x.jpg")).toBeNull();
    expect(photoUrl("https://dummy.image?x=1")).toBeNull();
    expect(photoUrl("https://notdummy.image/x.jpg")).toBe("https://notdummy.image/x.jpg");
  });
  it("imgSrc: 위키미디어만 User-Agent 머리를 붙임", () => {
    expect(imgSrc("https://upload.wikimedia.org/a.jpg").headers?.["User-Agent"]).toMatch(/^niru\//);
    expect(imgSrc("https://commons.wikimedia.org/wiki/Special:FilePath/a.jpg").headers).toBeDefined();
    expect(imgSrc("https://example.com/a.jpg")).toEqual({ uri: "https://example.com/a.jpg" });
    expect(imgSrc("https://en.wikimedia.org/a.jpg").headers).toBeUndefined();
  });
});

describe("placeImage(공용 사진 출처)", () => {
  const FP = "https://commons.wikimedia.org/wiki/Special:FilePath/";
  it("밑줄·퍼센트 인코딩된 파일명을 찾아 작가·라이선스를 돌려줌", () => {
    expect(commonsCredit(`${FP}Bridgestone_Museum.jpg?width=800`)).toEqual({
      author: "david.orban",
      license: "CC BY 2.0",
      pageUrl: "https://commons.wikimedia.org/wiki/File:Bridgestone_Museum.jpg",
    });
    expect(commonsCredit(`${FP}Bridgestone%20Museum.jpg`)?.author).toBe("david.orban");
  });
  it("공용 주소가 아니거나 표에 없거나 잘못 인코딩되면 null", () => {
    expect(commonsCredit(null)).toBeNull();
    expect(commonsCredit(undefined)).toBeNull();
    expect(commonsCredit("https://example.com/Bridgestone_Museum.jpg")).toBeNull();
    expect(commonsCredit(`${FP}No_Such_File_xyz.jpg`)).toBeNull();
    expect(commonsCredit(`${FP}%E0%A4%A.jpg`)).toBeNull(); // decodeURIComponent가 던지는 값
  });
  it("withPlaceImage: 출처가 있으면 붙이고, 없으면 같은 객체 그대로", () => {
    const p = { id: 1, thumbnail_url: `${FP}Bridgestone_Museum.jpg` };
    expect(withPlaceImage(p).photo_credit?.license).toBe("CC BY 2.0");
    const q = { id: 2, thumbnail_url: null };
    expect(withPlaceImage(q)).toBe(q);
    expect(withPlaceImage(null as any)).toBeNull();
  });
});

describe("weather 보조", () => {
  it("아이콘 색: 해는 warning, 비·눈은 info, 그 외 회색", () => {
    expect(weatherIconColor("sunny")).toBe(colors.warning);
    expect(weatherIconColor("partly-sunny")).toBe(colors.warning);
    expect(weatherIconColor("rainy")).toBe(colors.info);
    expect(weatherIconColor("snow")).toBe(colors.info);
    expect(weatherIconColor("cloudy")).toBe(colors.textTertiary);
    expect(weatherIconColor("thunderstorm")).toBe(colors.textTertiary);
  });
  it("비 오는 날: 이슬비(51)부터, 또는 비 확률 60% 이상", () => {
    expect(isWetCode(48)).toBe(false);
    expect(isWetCode(51)).toBe(true);
    expect(isWetDay({ code: 1, rainProb: WET_PROB - 1 })).toBe(false);
    expect(isWetDay({ code: 1, rainProb: WET_PROB })).toBe(true);
    expect(isWetDay({ code: 1, rainProb: null })).toBe(false);
    expect(isWetDay({ code: 61 })).toBe(true);
  });
  it("roundTemp: .5 반올림, 문자열·NaN·무한대는 null", () => {
    expect(roundTemp(2.5)).toBe(3);
    expect(roundTemp(-2.5)).toBe(-2);
    expect(roundTemp("3")).toBeNull();
    expect(roundTemp(NaN)).toBeNull();
    expect(roundTemp(Infinity)).toBeNull();
  });

  const day = (date: string, code = 0, maxTemp: number | null = 10, minTemp: number | null = 2, rainProb: number | null = 0): DayWeather => ({ date, code, maxTemp, minTemp, rainProb });

  it("여행 기간 요약: 시각이 붙은 날짜도 날짜만 비교, 예보 밖은 missing", () => {
    const days = [day("2026-12-24"), day("2026-12-25", 61, 8, 1), day("2026-12-26", 0, null, null)];
    const s = summarizeTripWeather(days, "2026-12-25T00:00:00+09:00", "2026-12-28T23:59:59+09:00");
    expect(s.totalDays).toBe(4);
    expect(s.inTrip.map((d) => d.date)).toEqual(["2026-12-25", "2026-12-26"]);
    expect(s.wetDays).toBe(1);
    expect(s).toMatchObject({ min: 1, max: 8, missing: 2 });
  });
  it("여행 중이면 예보 첫날(오늘)부터 셈", () => {
    const days = [day("2026-12-24"), day("2026-12-25")];
    const s = summarizeTripWeather(days, "2026-12-20", "2026-12-25");
    expect(s.totalDays).toBe(2);
    expect(s.missing).toBe(0);
  });
  it("예보가 비었거나 여행이 이미 끝났으면 0일·null", () => {
    expect(summarizeTripWeather([], "2026-12-25", "2026-12-27")).toMatchObject({ totalDays: 3, wetDays: 0, min: null, max: null, missing: 3 });
    const past = summarizeTripWeather([day("2026-12-24")], "2026-12-01", "2026-12-03");
    expect(past).toMatchObject({ totalDays: 0, missing: 0, min: null });
  });
});
