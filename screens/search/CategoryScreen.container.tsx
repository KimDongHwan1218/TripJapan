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
  const { categoryKey, initialQuery, autoFocusSearch, region: regionParam } = useRoute<RouteProps>().params;
  const { activeTrip, tripDays, schedules } = useTrip();
  // 내 일정 장소를 지도에 'N일' 딱지로 — 일차는 여행 날짜 순서
  const myPlan = useMemo(() => {
    const order = [...tripDays].sort((a, b) => a.date.localeCompare(b.date)).map((d) => d.id);
    return schedules
      .filter((x) => x.latitude != null && x.longitude != null)
      .map((x) => ({ id: x.id, latitude: x.latitude as number, longitude: x.longitude as number, day: order.indexOf(x.trip_day_id) + 1 }))
      .filter((x) => x.day > 0);
  }, [tripDays, schedules]);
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
      myPlan={myPlan}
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
