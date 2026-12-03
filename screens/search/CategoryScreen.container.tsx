import React, { useEffect, useMemo, useRef, useState } from "react";
import MapView, { Region } from "react-native-maps";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CITY_META, type TripCity } from "@/constants/cities";
import { useTrip } from "@/contexts/TripContext";
import { useMyLocation } from "@/hooks/useMyLocation";
import { SearchStackParamList } from "@/navigation/SearchStackNavigator";
import CategoryScreenView, { CATS } from "./CategoryScreen.view";
import { usePlacesInBounds, type Bounds } from "./hooks/usePlacesInBounds";

type Nav = NativeStackNavigationProp<SearchStackParamList, "CategoryScreen">;
type RouteProps = RouteProp<SearchStackParamList, "CategoryScreen">;

// 검색 카테고리 = 지도 + 사진 시트(아티팩트 3차 "검색 — 지도 + 사진 시트", 2026-11-16 사용자 "이름 목록은 멍청해. 지도에서의 위치와 사진이 중요").
// 지역 고르기 대신 지도를 움직이고 "이 지역 다시 찾기". 처음엔 여행 중인 도시(없으면 도쿄)
const toBounds = (r: Region): Bounds => ({
  minLat: r.latitude - r.latitudeDelta / 2,
  maxLat: r.latitude + r.latitudeDelta / 2,
  minLng: r.longitude - r.longitudeDelta / 2,
  maxLng: r.longitude + r.longitudeDelta / 2,
});

export default function CategoryScreenContainer() {
  const navigation = useNavigation<Nav>();
  // 선택지 3「지도가 루트」(정보 구조 C, docs/research/ia-pages.md 둘러보기 3): 둘러보기 탭 첫 화면(SearchHomeScreen)으로도 쓰임.
  // 그때는 params가 허브용({ query })이라 기본값을 채움. 다른 탭에서 검색어를 들고 오면 query를 첫 검색어로.
  const route = useRoute<RouteProps>();
  const root = route.name === ("SearchHomeScreen" as any);
  const raw = (route.params ?? {}) as Partial<SearchStackParamList["CategoryScreen"]> & { query?: string };
  const categoryKey = raw.categoryKey ?? (raw.query ? "" : "attraction");
  const initialQuery = raw.initialQuery ?? raw.query;
  const { autoFocusSearch, region: regionParam } = raw;
  const { activeTrip } = useTrip();
  const me = useMyLocation();
  const city = (regionParam ?? activeTrip?.city ?? "Tokyo") as TripCity;
  const meta = CITY_META[city] ?? CITY_META.Tokyo;
  // 도시 전체보다 조금 좁게 — 시내 중심이 보이는 정도
  const initialRegion = useMemo<Region>(
    () => ({ latitude: meta.center.lat, longitude: meta.center.lng, latitudeDelta: meta.region.latDelta * 0.6, longitudeDelta: meta.region.lngDelta * 0.6 }),
    [meta]
  );

  const mapRef = useRef<MapView>(null);
  const [cat, setCat] = useState(categoryKey);
  const [input, setInput] = useState(initialQuery ?? "");
  const [query, setQuery] = useState(initialQuery ?? "");
  const [region, setRegion] = useState<Region>(initialRegion);
  const [bounds, setBounds] = useState<Bounds>(toBounds(initialRegion));
  const [searchedAt, setSearchedAt] = useState<Region>(initialRegion);
  const [selected, setSelected] = useState<string | null>(null);
  // 루트로 쓰일 땐 화면이 계속 살아 있어서, 다른 탭이 새 검색어를 넘기면 여기서 받아야 함
  // 받은 검색어는 비워 둠 — 같은 검색어를 다시 넘겨도 다시 받게(17회차 버그 찾기)
  useEffect(() => {
    if (!root || !raw.query) return;
    setCat("");
    setInput(raw.query);
    setQuery(raw.query);
    navigation.setParams({ query: undefined } as any);
  }, [root, raw.query, navigation]);
  // 루트일 땐 화면이 앱 내내 살아 있어 첫 도시(여행이 없으면 도쿄)에 고정됐음 — 여행을 만들고 와도 지도·찾는 범위가 그대로(17회차)
  // → 도시가 바뀌면 지도와 찾는 범위를 새 도시로
  const firstCity = useRef(city);
  useEffect(() => {
    if (!root || firstCity.current === city) return;
    firstCity.current = city;
    setRegion(initialRegion);
    setBounds(toBounds(initialRegion));
    setSearchedAt(initialRegion);
    setSelected(null);
    mapRef.current?.animateToRegion(initialRegion, 300);
  }, [root, city, initialRegion]);

  // 입력하는 대로(잠깐 멈추면) 찾기, 한 글자는 결과가 너무 많아 2글자부터
  useEffect(() => {
    const q = input.trim();
    if (q.length === 1) return;
    const timer = setTimeout(() => setQuery(q), 350);
    return () => clearTimeout(timer);
  }, [input]);

  const { places, loading, error } = usePlacesInBounds(bounds, cat, query);

  // 찾은 곳에서 화면 너비의 30% 넘게 움직였거나 많이 확대·축소하면 "이 지역 다시 찾기"
  const moved =
    Math.abs(region.latitude - searchedAt.latitude) > searchedAt.latitudeDelta * 0.3 ||
    Math.abs(region.longitude - searchedAt.longitude) > searchedAt.longitudeDelta * 0.3 ||
    region.latitudeDelta / searchedAt.latitudeDelta > 1.6 ||
    region.latitudeDelta / searchedAt.latitudeDelta < 0.5;

  const area = searchedAt === initialRegion ? meta.label.ko : "이 지역";
  const catLabel = CATS.find((c) => c.key === cat)?.label ?? "장소";

  return (
    <CategoryScreenView
      mapRef={mapRef}
      initialRegion={initialRegion}
      region={region}
      places={places}
      loading={loading}
      error={error}
      me={me}
      cat={cat}
      input={input}
      autoFocus={!!autoFocusSearch}
      headline={`${area} ${query ? `'${query}'` : catLabel} ${places.length >= 100 ? "100곳+" : `${places.length}곳`}`}
      showRedo={moved}
      selected={selected}
      onBack={() => navigation.goBack()}
      root={root}
      onOpenRecent={(r) => navigation.navigate("DetailScreen", { placeId: r.placeId, source: r.source })}
      onShortcut={(k) => navigation.navigate(k === "anime" ? "AnimePilgrimageList" : k === "facility" ? "FacilityScreen" : "FavoritesScreen")}
      onChangeInput={setInput}
      onSubmit={() => setQuery(input.trim())}
      onSelectCat={(k) => {
        setSelected(null);
        setCat(k === cat ? "" : k);
      }}
      onRegionChange={setRegion}
      onRedo={() => {
        setSelected(null);
        setSearchedAt(region);
        setBounds(toBounds(region));
      }}
      onSelect={setSelected}
      onOpen={(p) => navigation.navigate("DetailScreen", { placeId: p.id, source: p.source })}
    />
  );
}
