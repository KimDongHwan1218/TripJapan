import React, { useEffect, useRef } from "react";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CITY_META, DEFAULT_CITY, type TripCity } from "@/constants/cities";
import { useFavorites } from "@/contexts/FavoritesContext";
import { useTrip } from "@/contexts/TripContext";
import { SearchStackParamList } from "@/navigation/SearchStackNavigator";
import { fmtTripRange } from "@/screens/home/homeShared";
import SearchHubScreenView, { type HubCategory, type HubLink } from "./SearchHubScreen.view";

type Nav = NativeStackNavigationProp<SearchStackParamList, "SearchHomeScreen">;
type RouteProps = RouteProp<SearchStackParamList, "SearchHomeScreen">;

// 와이어프레임 v1「② 둘러보기 허브(L1)」(2026-12-17): 1 내 도시 사진 → 2 종류 4칸 + 칩 한 줄 → 3 저장한 곳.
// 예전 허브의 검색 알약·최근 본 곳·다른 도시 격자는 와이어프레임에 없어 뺌 — 검색은 상단 오른쪽 아이콘 하나로.
const CATEGORIES: HubCategory[] = [
  { key: "attraction", label: "관광" },
  { key: "restaurant", label: "맛집" },
  { key: "cafe", label: "카페" },
  { key: "shopping", label: "쇼핑" },
];
// 칩 한 줄: 장소 종류가 아니라 따로 가는 화면들. 예전엔 4칸과 같은 무게의 타일이라 6칸 격자가 3×2로 갈라졌음
const LINKS: HubLink[] = [
  { key: "anime", label: "애니 성지" },
  { key: "facility", label: "코인락커·충전" },
  { key: "conbini", label: "편의점" },
];

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const dx = (a.lng - b.lng) * 111 * Math.cos((a.lat * Math.PI) / 180);
  const dy = (a.lat - b.lat) * 111;
  return Math.sqrt(dx * dx + dy * dy);
}

export default function SearchHubScreenContainer() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProps>();
  const forwardedQuery = useRef(false);
  const { favorites } = useFavorites();
  const { activeTrip } = useTrip();
  // 여행이 없으면 기본(인기) 도시 사진 + 이름만 — "어디로 가볼까요?" 같은 질문 문구는 두지 않음(와이어프레임)
  const myCity = (activeTrip?.city as TripCity | undefined) ?? undefined;
  const city: TripCity = myCity && CITY_META[myCity] ? myCity : DEFAULT_CITY;
  const meta = CITY_META[city];

  // 저장한 곳: 내 도시 것 먼저(좌표 없는 것은 뒤). 여행이 없으면 저장한 순서 그대로
  const favs = myCity
    ? [...favorites].sort((a, b) => {
        const d = (f: typeof a) => (f.latitude != null && f.longitude != null ? km({ lat: f.latitude, lng: f.longitude }, meta.center) : 1e9);
        return d(a) - d(b);
      })
    : favorites;

  // 다른 탭에서 검색어를 들고 들어오면 허브를 거치지 않고 바로 검색 결과로
  useEffect(() => {
    const q = route.params?.query?.trim();
    if (q && !forwardedQuery.current) {
      forwardedQuery.current = true;
      navigation.navigate("CategoryScreen", { categoryKey: "", categoryLabel: "검색 결과", initialQuery: q });
    }
  }, [route.params?.query, navigation]);

  return (
    <SearchHubScreenView
      cityName={meta.label.ko}
      cityImage={meta.image}
      tripDates={myCity && activeTrip ? fmtTripRange(activeTrip) : null}
      categories={CATEGORIES}
      links={LINKS}
      favorites={favs}
      onSearch={() => navigation.navigate("CategoryScreen", { categoryKey: "", categoryLabel: "검색 결과", autoFocusSearch: true })}
      onCity={() => navigation.navigate("CategoryScreen", { categoryKey: "attraction", categoryLabel: meta.label.ko, region: city })}
      onCategory={(c) => navigation.navigate("CategoryScreen", { categoryKey: c.key, categoryLabel: c.label })}
      onLink={(l) => {
        if (l.key === "anime") return navigation.navigate("AnimePilgrimageList");
        if (l.key === "facility") return navigation.navigate("FacilityScreen");
        navigation.navigate("ConbiniScreen");
      }}
      onFavorites={() => navigation.navigate("FavoritesScreen")}
      onPlace={(id) => navigation.navigate("DetailScreen", { placeId: id })}
    />
  );
}
