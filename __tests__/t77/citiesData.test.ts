// 77차 — constants/cities 데이터 무결성. CITY_META는 도시 정보의 단일 출처(CLAUDE.md)라
// 라벨 빈칸·좌표 오타·권역 누락이 생기면 여러 화면이 한꺼번에 틀어진다.
import fs from "fs";
import path from "path";
import {
  CITY_META,
  CITY_AREAS,
  DEFAULT_CITY,
  JAPAN_REGION,
  cityRegion,
  nearestCity,
  getCityLabel,
  type TripCity,
} from "@/constants/cities";

const KEYS = Object.keys(CITY_META) as TripCity[];
const KANA = /[\u3040-\u30ff]/;
const HANGUL = /^[\uac00-\ud7a3]+$/;
const CJK = /[\u4e00-\u9fff]/;

describe("CITY_META 기본 모양", () => {
  it("도시는 16개", () => {
    expect(KEYS).toHaveLength(16);
  });

  it("각 항목의 key가 객체 키와 같음", () => {
    for (const k of KEYS) expect(CITY_META[k].key).toBe(k);
  });

  it("ko·en·ja 라벨 모두 앞뒤 공백 없는 빈칸 아님", () => {
    for (const k of KEYS) {
      const { ko, en, ja } = CITY_META[k].label;
      for (const v of [ko, en, ja]) {
        expect(typeof v).toBe("string");
        expect(v.trim()).toBe(v);
        expect(v.length).toBeGreaterThan(0);
      }
    }
  });

  it("한국어 라벨은 한글만(일본어 가나·한자·영문 섞임 없음)", () => {
    for (const k of KEYS) {
      const ko = CITY_META[k].label.ko;
      expect(ko).toMatch(HANGUL);
      expect(ko).not.toMatch(KANA);
    }
  });

  it("영어 라벨은 키와 같음(라우트 영문 키 = 영어 이름)", () => {
    for (const k of KEYS) expect(CITY_META[k].label.en).toBe(k);
  });

  it("일본어 라벨은 한자를 포함", () => {
    for (const k of KEYS) expect(CITY_META[k].label.ja).toMatch(CJK);
  });

  it("현재 동작 고정: 오키나와의 일본어 라벨은 현 이름(沖縄)이 아니라 나하(那覇)", () => {
    expect(CITY_META.Okinawa.label.ja).toBe("那覇");
  });

  it("한국어·영어 라벨이 도시끼리 겹치지 않음", () => {
    expect(new Set(KEYS.map((k) => CITY_META[k].label.ko)).size).toBe(KEYS.length);
    expect(new Set(KEYS.map((k) => CITY_META[k].label.ja)).size).toBe(KEYS.length);
  });
});

describe("CITY_META 좌표·지도 영역", () => {
  it("중심 좌표는 일본 범위 안(위도 24~46, 경도 122~146)", () => {
    for (const k of KEYS) {
      const { lat, lng } = CITY_META[k].center;
      expect(Number.isFinite(lat)).toBe(true);
      expect(Number.isFinite(lng)).toBe(true);
      expect(lat).toBeGreaterThan(24);
      expect(lat).toBeLessThan(46);
      expect(lng).toBeGreaterThan(122);
      expect(lng).toBeLessThan(146);
    }
  });

  it("위도·경도를 서로 바꿔 적은 도시 없음(lng > lat)", () => {
    for (const k of KEYS) expect(CITY_META[k].center.lng).toBeGreaterThan(CITY_META[k].center.lat);
  });

  it("두 도시 중심이 같은 자리(5km 안)에 겹치지 않음", () => {
    const km = (a: TripCity, b: TripCity) => {
      const p = CITY_META[a].center;
      const q = CITY_META[b].center;
      const dx = (p.lng - q.lng) * 111 * Math.cos((p.lat * Math.PI) / 180);
      const dy = (p.lat - q.lat) * 111;
      return Math.hypot(dx, dy);
    };
    for (let i = 0; i < KEYS.length; i++)
      for (let j = i + 1; j < KEYS.length; j++) expect(km(KEYS[i], KEYS[j])).toBeGreaterThan(5);
  });

  it("지도 줌 delta는 양수이고 0.2보다 작음(도시 하나가 보이는 정도), 정사각", () => {
    for (const k of KEYS) {
      const { latDelta, lngDelta } = CITY_META[k].region;
      expect(latDelta).toBeGreaterThan(0);
      expect(latDelta).toBeLessThan(0.2);
      expect(lngDelta).toBe(latDelta);
    }
  });

  it("모든 도시 사진 require가 비어 있지 않고, assets/cities에 소문자 이름 파일이 있음", () => {
    for (const k of KEYS) {
      expect(CITY_META[k].image).toBeTruthy();
      const file = path.join(__dirname, "../../assets/cities", `${k.toLowerCase()}.jpg`);
      expect(fs.existsSync(file)).toBe(true);
    }
  });
});

describe("cityRegion·DEFAULT_CITY·JAPAN_REGION", () => {
  it("cityRegion은 CITY_META 중심·delta를 react-native-maps 모양으로", () => {
    expect(cityRegion("Kyoto")).toEqual({ latitude: 35.0116, longitude: 135.7681, latitudeDelta: 0.07, longitudeDelta: 0.07 });
  });

  it("zoom 배수는 delta에만 곱해지고 중심은 그대로", () => {
    const r = cityRegion("Sapporo", 3);
    expect(r.latitude).toBe(CITY_META.Sapporo.center.lat);
    expect(r.latitudeDelta).toBeCloseTo(0.3);
    expect(r.longitudeDelta).toBeCloseTo(0.3);
  });

  it("기본 도시는 도쿄이고 CITY_META에 있음", () => {
    expect(DEFAULT_CITY).toBe("Tokyo");
    expect(CITY_META[DEFAULT_CITY]).toBeDefined();
  });

  it("현재 동작 고정: JAPAN_REGION('일본 전체') 밖에 홋카이도(삿포로·오타루)·규슈(후쿠오카·벳푸·유후인)·오키나와 중심이 걸림", () => {
    const { latitude, longitude, latitudeDelta, longitudeDelta } = JAPAN_REGION;
    const outside = KEYS.filter((k) => {
      const { lat, lng } = CITY_META[k].center;
      return Math.abs(lat - latitude) > latitudeDelta / 2 || Math.abs(lng - longitude) > longitudeDelta / 2;
    });
    expect(outside.sort()).toEqual(["Beppu", "Fukuoka", "Okinawa", "Otaru", "Sapporo", "Yufuin"]);
  });

  it("모든 도시의 중심은 nearestCity로 자기 자신", () => {
    for (const k of KEYS) expect(nearestCity(CITY_META[k].center.lat, CITY_META[k].center.lng)).toBe(k);
  });

  it("getCityLabel은 모든 키에서 ko 라벨", () => {
    for (const k of KEYS) expect(getCityLabel(k)).toBe(CITY_META[k].label.ko);
  });
});

describe("CITY_AREAS 권역", () => {
  it("모든 도시가 정확히 한 권역에 한 번씩", () => {
    const all = CITY_AREAS.flatMap((a) => a.cities);
    expect(all).toHaveLength(KEYS.length);
    expect(new Set(all).size).toBe(KEYS.length);
    expect([...all].sort()).toEqual([...KEYS].sort());
  });

  it("권역 이름은 한글, 겹침 없음, 빈 권역 없음", () => {
    expect(new Set(CITY_AREAS.map((a) => a.label)).size).toBe(CITY_AREAS.length);
    for (const a of CITY_AREAS) {
      expect(a.label).toMatch(/^[\uac00-\ud7a3]+$/);
      expect(a.cities.length).toBeGreaterThan(0);
    }
  });

  it("홋카이도 권역 도시가 오키나와 권역 도시보다 북쪽(권역 순서가 아니라 좌표 상식 확인)", () => {
    const north = CITY_AREAS.find((a) => a.label === "홋카이도")!.cities;
    const south = CITY_AREAS.find((a) => a.label === "오키나와")!.cities;
    const minNorth = Math.min(...north.map((c) => CITY_META[c].center.lat));
    const maxSouth = Math.max(...south.map((c) => CITY_META[c].center.lat));
    expect(minNorth).toBeGreaterThan(maxSouth);
  });
});
