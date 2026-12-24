import type { ImageSourcePropType } from "react-native";
import type { Ionicons } from "@expo/vector-icons";
import { CITY_META } from "@/constants/cities";
import { seasonalCities } from "@/domain/seasonalCities";
import type { MainTabParamList } from "@/navigation/MainTabNavigator";
import type { ToneKey } from "@/styles/tones";

// 띠배너 데이터 — 부품(components/StripBanner)과 따로 둔다. 지금은 우리 콘텐츠만, 광고는 나중에 같은 모양으로 끼움.
// 정책(어디에 넣나·광고 규칙·핫페퍼 약관): docs/research/strip-banner.md

// content=우리 콘텐츠 / notice=공지 / event=행사 / ad=유료 광고("광고" 표시 필수)
export type StripBannerKind = "content" | "notice" | "event" | "ad";

// 누르면 갈 곳 — 탭 안 화면(라우트 이름은 navigation/*StackNavigator 그대로) 또는 바깥 주소(광고 랜딩 등)
export type StripBannerTarget =
  | { tab: keyof MainTabParamList; screen?: string; params?: Record<string, unknown> }
  | { url: string };

export type StripBannerItem = {
  id: string;
  kind: StripBannerKind;
  title: string;
  subtitle?: string;
  image?: ImageSourcePropType; // 오른쪽 작은 사진(도시 사진 등)
  icon?: keyof typeof Ionicons.glyphMap; // 사진이 없을 때 글리프
  tone?: ToneKey; // 띠 바탕·아이콘 색(styles/tones) — 없으면 회색 면
  // 광고가 무엇을 파는지 — 핫페퍼 사진 옆 음식점 광고 금지 규칙(filterStripBanners)에 씀
  adCategory?: "restaurant" | "cafe" | "hotel" | "tour" | "other";
  target: StripBannerTarget;
};

export type StripBannerPlacement = "home" | "explore" | "talk";

// 핫페퍼 사진(hooks/useHotpepperPhotos)이 같은 화면에 나오는 자리 — 음식점·카페 유료 광고를 넣지 않는다(핫페퍼 API 약관).
// 홈은 "가볼 곳" 사진(screens/home/components/sections/shared useTaviPick)이 핫페퍼 사진을 씀
export const HOTPEPPER_PLACEMENTS: ReadonlySet<StripBannerPlacement> = new Set(["home"]);

const FOOD_AD: ReadonlySet<string> = new Set(["restaurant", "cafe"]);

// 핫페퍼 사진 옆이면 음식점·카페 광고를 뺀다. 우리 콘텐츠(content·notice·event)는 그대로
export function filterStripBanners(items: StripBannerItem[], opts: { nearHotpepper?: boolean } = {}): StripBannerItem[] {
  if (!opts.nearHotpepper) return items;
  return items.filter((it) => !(it.kind === "ad" && FOOD_AD.has(it.adCategory ?? "")));
}

// 이맘때 도시 — 문구·도시는 domain/seasonalCities, 사진은 CITY_META(도시 정보 단일 출처)
function seasonItem(month: number): StripBannerItem {
  const pick = seasonalCities(month)[0];
  return {
    id: `season-${pick.city}`,
    kind: "content",
    title: "이맘때 가기 좋은 도시",
    subtitle: pick.title,
    image: CITY_META[pick.city].image,
    target: { tab: "일정", screen: "SchedulingScreen", params: { createCity: pick.city, from: "home" } },
  };
}

const ANIME: StripBannerItem = {
  id: "anime",
  kind: "content",
  title: "애니 성지순례 특집",
  subtitle: "작품 속 그 장소, 지도로 찾아가요",
  icon: "film-outline",
  tone: "teal",
  target: { tab: "검색", screen: "AnimePilgrimageList" },
};
const EXCHANGE: StripBannerItem = {
  id: "exchange",
  kind: "content",
  title: "오늘 엔화 환율 확인",
  subtitle: "100엔이 얼마인지 바로 봐요",
  icon: "cash-outline",
  tone: "green",
  target: { tab: "홈", screen: "ExchangeRateDetail" },
};
const ALERT: StripBannerItem = {
  id: "alert",
  kind: "content",
  title: "떠나기 전 여행 경보",
  subtitle: "외교부 안전 정보를 확인해요",
  icon: "shield-checkmark-outline",
  tone: "blue",
  target: { tab: "홈", screen: "TravelAlertDetail" },
};
const NOTICE: StripBannerItem = {
  id: "notice",
  kind: "notice",
  title: "니루 공지사항",
  subtitle: "새 기능과 바뀐 점을 알려드려요",
  icon: "megaphone-outline",
  tone: "yellow",
  target: { tab: "설정", screen: "NoticeScreen" },
};

// 자리마다 순서만 다르게 — 지금 화면과 같은 곳으로 가는 띠는 뒤로(둘러보기에서 애니 특집은 앞)
export function stripBannersFor(placement: StripBannerPlacement, now: Date = new Date()): StripBannerItem[] {
  const season = seasonItem(now.getMonth() + 1);
  switch (placement) {
    case "home":
      return [season, ANIME, ALERT, NOTICE];
    case "explore":
      return [ANIME, season, EXCHANGE, ALERT];
    case "talk":
      return [NOTICE, season, ANIME, EXCHANGE];
  }
}
