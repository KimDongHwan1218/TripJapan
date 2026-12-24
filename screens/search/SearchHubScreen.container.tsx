import React, { useCallback, useEffect, useMemo } from "react";
import { useIsFocused, useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CITY_META, type TripCity } from "@/constants/cities";
import { EXPLORE_CITIES } from "@/domain/exploreCity";
import { distanceKm } from "@/domain/geo";
import { useExploreCity } from "@/hooks/useExploreCity";
import { useFavorites } from "@/contexts/FavoritesContext";
import { useTrip } from "@/contexts/TripContext";
import { SearchStackParamList } from "@/navigation/SearchStackNavigator";
import { fmtTripRange } from "@/screens/home/homeShared";
import SearchHubScreenView, { type HubTile } from "./SearchHubScreen.view";

type Nav = NativeStackNavigationProp<SearchStackParamList, "SearchHomeScreen">;
type RouteProps = RouteProp<SearchStackParamList, "SearchHomeScreen">;

// 와이어프레임 v1「② 둘러보기 허브(L1)」(2026-12-17): 1 내 도시 사진 → 2 종류 칸 → 3 저장한 곳.
// 예전 허브의 최근 본 곳·다른 도시 격자는 와이어프레임에 없어 뺌. 검색은 2026-12-24 다시 맨 위 검색창 줄(고정)로(사용자 #284).
// 종류 칸(와이어프레임 메모 2026-12-19): 예전엔 장소 종류 4칸 + 따로 가는 화면(애니 성지·코인락커·충전·편의점)은 칩 한 줄로
// 모양을 갈랐는데, 사용자 판단 "조금 다르긴 해도 이렇게까지 나눌 필요는 없다" → 8개 전부 같은 칸, 4열×2줄 한 격자.
// 가는 곳은 그대로: 장소 종류는 CategoryScreen, 나머지는 각자 화면(편의점은 정적 꿀템 목록 ConbiniScreen).
// 코인락커·충전은 한 화면(FacilityScreen)이라 칸도 하나 — 7칸이 되지만 '더보기'로 갈 마땅한 화면이 없어 4+3으로 둠.
const TILES: HubTile[] = [
  { key: "attraction", label: "관광" },
  { key: "restaurant", label: "맛집" },
  { key: "cafe", label: "카페" },
  { key: "shopping", label: "쇼핑" },
  { key: "anime", label: "애니 성지" },
  { key: "facility", label: "코인락커·충전" },
  { key: "conbini", label: "편의점" },
];
const LINK_KEYS = new Set(["anime", "facility", "conbini"]);

export default function SearchHubScreenContainer() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProps>();
  const { favorites } = useFavorites();
  const { activeTrip } = useTrip();
  // 지역은 useExploreCity 하나에서(고른 도시 > 여행 도시 > 지난번 고른 도시 > 도쿄) — 카테고리 지도·코인락커도 같은 값을 씀.
  // 질문 문구("어디로 가볼까요?")는 두지 않음(와이어프레임). 여행 도시 카드에만 날짜
  const { city, tripCity, setCity } = useExploreCity();
  const focused = useIsFocused();
  const myCity = tripCity ?? undefined;
  const cities = useMemo(
    () =>
      EXPLORE_CITIES.map((k) => ({
        key: k,
        name: CITY_META[k].label.ko,
        image: CITY_META[k].image,
        sub: k === tripCity && activeTrip ? `내 여행 · ${fmtTripRange(activeTrip)}` : null,
      })),
    [tripCity, activeTrip]
  );

  // 저장한 곳: 내 도시 것 먼저(좌표 없는 것은 뒤). 여행이 없으면 저장한 순서 그대로
  // 카드를 넘길 때마다 다시 정렬하지 않게 useMemo(정렬 기준은 여행 도시라 넘긴 칸과 무관). 거리는 domain/geo 하나로
  const favs = useMemo(() => {
    if (!myCity) return favorites;
    const { lat, lng } = CITY_META[myCity].center;
    const center = { latitude: lat, longitude: lng };
    const d = (f: (typeof favorites)[number]) =>
      f.latitude != null && f.longitude != null ? distanceKm({ latitude: f.latitude, longitude: f.longitude }, center) : 1e9;
    return [...favorites].sort((a, b) => d(a) - d(b));
  }, [favorites, myCity]);

  const onCityChange = useCallback((i: number) => setCity(EXPLORE_CITIES[i]), [setCity]);
  const onCity = useCallback(
    (k: string) => {
      const c = k as TripCity;
      setCity(c);
      navigation.navigate("CategoryScreen", { categoryKey: "attraction", categoryLabel: CITY_META[c].label.ko, region: c });
    },
    [setCity, navigation]
  );

  // 다른 탭에서 검색어를 들고 들어오면 허브를 거치지 않고 바로 검색 결과로
  useEffect(() => {
    const q = route.params?.query?.trim();
    // 넘긴 뒤 query 파라미터를 지움 — 예전엔 ref를 true로 한 번 세우고 끝이라, 같은 세션에서 두 번째로
    // 넘어온 검색어는 결과로 안 가고 허브에 머물렀음(버그 찾기 3차). 지우면 돌아와도 다시 넘기지 않음
    if (q) {
      navigation.setParams({ query: undefined });
      navigation.navigate("CategoryScreen", { categoryKey: "", categoryLabel: "검색 결과", initialQuery: q });
    }
  }, [route.params?.query, navigation]);

  return (
    <SearchHubScreenView
      cities={cities}
      cityIndex={Math.max(0, EXPLORE_CITIES.indexOf(city))}
      active={focused}
      onCityChange={onCityChange}
      tiles={TILES}
      favorites={favs}
      onSearch={() => navigation.navigate("CategoryScreen", { categoryKey: "", categoryLabel: "검색 결과", autoFocusSearch: true })}
      onCity={onCity}
      onTile={(t) => {
        if (!LINK_KEYS.has(t.key)) return navigation.navigate("CategoryScreen", { categoryKey: t.key, categoryLabel: t.label, region: city });
        if (t.key === "anime") return navigation.navigate("AnimePilgrimageList");
        if (t.key === "facility") return navigation.navigate("FacilityScreen");
        navigation.navigate("ConbiniScreen");
      }}
      onFavorites={() => navigation.navigate("FavoritesScreen")}
      onPlace={(id) => navigation.navigate("DetailScreen", { placeId: id })}
    />
  );
}
