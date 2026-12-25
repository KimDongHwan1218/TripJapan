export type TripCity =
  | "Tokyo"
  | "Yokohama"
  | "Hakone"
  | "Osaka"
  | "Kyoto"
  | "Kobe"
  | "Nara"
  | "Nagoya"
  | "Takayama"
  | "Sapporo"
  | "Otaru"
  | "Fukuoka"
  | "Beppu"
  | "Yufuin"
  | "Okinawa"
  | "Takamatsu";
  // 도시 하나에 대한 모든 메타 정보
export type CityMeta = {
  key: TripCity;

  label: {
    ko: string;
    en: string;
    ja: string;
  };

  image: any; // require() 결과, RN ImageSource

  // 지도 기본 중심
  center: {
    lat: number;
    lng: number;
  };

  // 지도 줌 기본값 (선택)
  region: {
    latDelta: number;
    lngDelta: number;
  };
};

export const CITY_META: Record<TripCity, CityMeta> = {
  Tokyo: {
    key: "Tokyo",
    label: {
      ko: "도쿄",
      en: "Tokyo",
      ja: "東京",
    },
    image: require("@/assets/cities/tokyo.jpg"),
    center: { lat: 35.681236, lng: 139.767125 },
    region: { latDelta: 0.08, lngDelta: 0.08 },
  },

  Yokohama: {
    key: "Yokohama",
    label: {
      ko: "요코하마",
      en: "Yokohama",
      ja: "横浜",
    },
    image: require("@/assets/cities/yokohama.jpg"),
    center: { lat: 35.443707, lng: 139.638031 },
    region: { latDelta: 0.08, lngDelta: 0.08 },
  },

  Hakone: {
    key: "Hakone",
    label: {
      ko: "하코네",
      en: "Hakone",
      ja: "箱根",
    },
    image: require("@/assets/cities/hakone.jpg"),
    center: { lat: 35.2323, lng: 139.1069 },
    region: { latDelta: 0.12, lngDelta: 0.12 },
  },

  Osaka: {
    key: "Osaka",
    label: {
      ko: "오사카",
      en: "Osaka",
      ja: "大阪",
    },
    image: require("@/assets/cities/osaka.jpg"),
    center: { lat: 34.6937, lng: 135.5023 },
    region: { latDelta: 0.08, lngDelta: 0.08 },
  },

  Kyoto: {
    key: "Kyoto",
    label: {
      ko: "교토",
      en: "Kyoto",
      ja: "京都",
    },
    image: require("@/assets/cities/kyoto.jpg"),
    center: { lat: 35.0116, lng: 135.7681 },
    region: { latDelta: 0.07, lngDelta: 0.07 },
  },

  Kobe: {
    key: "Kobe",
    label: {
      ko: "고베",
      en: "Kobe",
      ja: "神戸",
    },
    image: require("@/assets/cities/kobe.jpg"),
    center: { lat: 34.6901, lng: 135.1955 },
    region: { latDelta: 0.08, lngDelta: 0.08 },
  },

  Nara: {
    key: "Nara",
    label: {
      ko: "나라",
      en: "Nara",
      ja: "奈良",
    },
    image: require("@/assets/cities/nara.jpg"),
    center: { lat: 34.6851, lng: 135.8048 },
    region: { latDelta: 0.06, lngDelta: 0.06 },
  },

  Nagoya: {
    key: "Nagoya",
    label: {
      ko: "나고야",
      en: "Nagoya",
      ja: "名古屋",
    },
    image: require("@/assets/cities/nagoya.jpg"),
    center: { lat: 35.1815, lng: 136.9066 },
    region: { latDelta: 0.08, lngDelta: 0.08 },
  },

  Takayama: {
    key: "Takayama",
    label: {
      ko: "다카야마",
      en: "Takayama",
      ja: "高山",
    },
    image: require("@/assets/cities/takayama.jpg"),
    center: { lat: 36.1461, lng: 137.251 },
    region: { latDelta: 0.1, lngDelta: 0.1 },
  },

  Sapporo: {
    key: "Sapporo",
    label: {
      ko: "삿포로",
      en: "Sapporo",
      ja: "札幌",
    },
    image: require("@/assets/cities/sapporo.jpg"),
    center: { lat: 43.0618, lng: 141.3545 },
    region: { latDelta: 0.1, lngDelta: 0.1 },
  },

  Otaru: {
    key: "Otaru",
    label: {
      ko: "오타루",
      en: "Otaru",
      ja: "小樽",
    },
    image: require("@/assets/cities/otaru.jpg"),
    center: { lat: 43.1907, lng: 140.9947 },
    region: { latDelta: 0.08, lngDelta: 0.08 },
  },

  Fukuoka: {
    key: "Fukuoka",
    label: {
      ko: "후쿠오카",
      en: "Fukuoka",
      ja: "福岡",
    },
    image: require("@/assets/cities/fukuoka.jpg"),
    center: { lat: 33.5902, lng: 130.4017 },
    region: { latDelta: 0.08, lngDelta: 0.08 },
  },

  Beppu: {
    key: "Beppu",
    label: {
      ko: "벳푸",
      en: "Beppu",
      ja: "別府",
    },
    image: require("@/assets/cities/beppu.jpg"),
    center: { lat: 33.2794, lng: 131.497 },
    region: { latDelta: 0.1, lngDelta: 0.1 },
  },

  Yufuin: {
    key: "Yufuin",
    label: {
      ko: "유후인",
      en: "Yufuin",
      ja: "湯布院",
    },
    image: require("@/assets/cities/yufuin.jpg"),
    center: { lat: 33.2584, lng: 131.308 },
    region: { latDelta: 0.08, lngDelta: 0.08 },
  },

  Okinawa: {
    key: "Okinawa",
    label: {
      ko: "오키나와",
      en: "Okinawa",
      ja: "那覇",
    },
    image: require("@/assets/cities/okinawa.jpg"),
    center: { lat: 26.2124, lng: 127.6809 },
    region: { latDelta: 0.12, lngDelta: 0.12 },
  },

  // 16번째 도시(2026-12-02 사용자). 사진은 위키미디어 공용 CC BY 3.0 — 출처는 assets/cities/CREDITS.md
  Takamatsu: {
    key: "Takamatsu",
    label: {
      ko: "다카마쓰",
      en: "Takamatsu",
      ja: "高松",
    },
    image: require("@/assets/cities/takamatsu.jpg"),
    center: { lat: 34.3428, lng: 134.0466 },
    region: { latDelta: 0.08, lngDelta: 0.08 },
  },
};
// 화면에 보여줄 한글 도시명. DB/라우트엔 TripCity 영문 키("Tokyo")가 저장돼 있어서
// 그대로 출력하면 "오늘 Tokyo 여행"처럼 영문이 섞여 나오던 곳들이 있었음
// 지도 기본 위치 — 화면마다 도쿄역·일본 중앙 좌표를 손으로 적어 두던 것(2026-12-02 코드 리뷰)을 여기로.
// 도시 좌표는 CITY_META가 단일 출처(과거 버그 원인)
export const cityRegion = (city: TripCity, zoom = 1) => {
  const m = CITY_META[city];
  return { latitude: m.center.lat, longitude: m.center.lng, latitudeDelta: m.region.latDelta * zoom, longitudeDelta: m.region.lngDelta * zoom };
};
export const DEFAULT_CITY: TripCity = "Tokyo";
// 일본 전체가 보이는 정도(데이터 없음·지도 준비 전)
export const JAPAN_REGION = { latitude: 36.5, longitude: 138.0, latitudeDelta: 12, longitudeDelta: 12 };

// 좌표 → 가장 가까운 여행 도시(중심에서 maxKm 안, 없으면 null). 목록을 도시별로 묶을 때(즐겨찾기·애니성지 상세, 2026-12-03)
export function nearestCity(lat: number, lng: number, maxKm = 80): TripCity | null {
  let best: TripCity | null = null;
  let bestKm = maxKm;
  for (const c of Object.keys(CITY_META) as TripCity[]) {
    const m = CITY_META[c].center;
    const dx = (lng - m.lng) * 111 * Math.cos((lat * Math.PI) / 180);
    const dy = (lat - m.lat) * 111;
    const km = Math.sqrt(dx * dx + dy * dy);
    if (km < bestKm) {
      bestKm = km;
      best = c;
    }
  }
  return best;
}

// 대소문자가 다른 키("osaka", "TOKYO")도 같은 도시로 — 예전엔 정확히 "Osaka"일 때만 한국어로 바뀌어
// 서버가 다른 표기로 주면 "osaka 3번 다녀옴"처럼 영어가 그대로 보였음(화면 테스트 31차 의심점)
const CITY_BY_LOWER: Record<string, TripCity> = Object.fromEntries(
  (Object.keys(CITY_META) as TripCity[]).map((k) => [k.toLowerCase(), k])
);
export function getCityLabel(city?: string | null): string {
  if (!city) return "";
  const key = CITY_META[city as TripCity] ? (city as TripCity) : CITY_BY_LOWER[city.trim().toLowerCase()];
  return key ? CITY_META[key].label.ko : city;
}

// 지방(권역)별 묶음 — 여행 만들기 도시 선택 시안 C 등에서 "어느 쪽으로 가는지"부터 보이게.
// 도시 목록과 따로 놀지 않게 CITY_META 키만 참조(16개 전부 한 번씩)
export const CITY_AREAS: { label: string; cities: TripCity[] }[] = [
  { label: "간토", cities: ["Tokyo", "Yokohama", "Hakone"] },
  { label: "간사이", cities: ["Osaka", "Kyoto", "Kobe", "Nara"] },
  { label: "주부", cities: ["Nagoya", "Takayama"] },
  { label: "홋카이도", cities: ["Sapporo", "Otaru"] },
  { label: "시코쿠", cities: ["Takamatsu"] },
  { label: "규슈", cities: ["Fukuoka", "Beppu", "Yufuin"] },
  { label: "오키나와", cities: ["Okinawa"] },
];
