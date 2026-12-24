import React, { useCallback, useEffect, useRef, useState } from "react";
import MapView, { Region } from "react-native-maps";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as Location from "expo-location";
import { CITY_META, type TripCity } from "@/constants/cities";
import { useExploreCity } from "@/hooks/useExploreCity";
import { useFavorites } from "@/contexts/FavoritesContext";
import { useToast } from "@/contexts/ToastContext";
import { SearchStackParamList } from "@/navigation/SearchStackNavigator";
import { MapCenter, useFacilities, useFacilityKinds, type Facility } from "./hooks/useFacilities";
import FacilityScreenView from "./FacilityScreen.view";
import { mapFlyMs } from "@/styles/foundation";

type Nav = NativeStackNavigationProp<SearchStackParamList, "FacilityScreen">;

const DELTA = 0.12; // 도시 단위로 보는 범위(약 13km). 2km만 보면 요코하마처럼 역이 도시 중심에서 먼 곳이 0곳으로 나옴. 핀은 묶이므로 넓어도 괜찮음
const FOCUS_DELTA = 0.01; // 카드·핀 하나를 볼 때(약 1km, 역 한 곳이 보이는 정도)
const MIN_RADIUS = 1500;
const MAX_RADIUS = 30000;
// 한국에서 여행을 준비할 때 지도가 내 위치로 가면 아무것도 안 나옴 — 일본 안일 때만 내 위치로 이동.
// 위경도 네모 하나로는 한반도가 들어감(실기기: 대구에서 지도가 대구로 가서 0곳) → 위도 31도 위는 동경 129.6도 동쪽만. 31도 아래는 오키나와
const inJapan = (lat: number, lng: number) => lat >= 24 && lat <= 46 && lng <= 146 && lng >= (lat < 31 ? 122 : 129.6);

const radiusOf = (r: Region) => Math.round(Math.min(MAX_RADIUS, Math.max(MIN_RADIUS, (r.latitudeDelta * 111000) / 2)));
const toRegion = (latitude: number, longitude: number): Region => ({ latitude, longitude, latitudeDelta: DELTA, longitudeDelta: DELTA });

export default function FacilityScreenContainer() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<SearchStackParamList, "FacilityScreen">>();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { showToast } = useToast();
  // 종류 목록을 못 받으면(서버 깨는 중) 예전엔 '이 근처에는 없어요'만 뜨고 다시 시도가 없었음 → 오류·다시 시도로 넘김(2026-12-04 25회차)
  const { data: kinds, error: kindsError, refresh: refreshKinds } = useFacilityKinds();
  const mapRef = useRef<MapView>(null);

  const [picked, setPicked] = useState<string | null>(route.params?.kind ?? null);
  const kind = kinds?.find((k) => k.key === picked) ?? kinds?.[0] ?? null;

  // 처음 도시는 둘러보기 지역(hooks/useExploreCity — 고른 도시 > 여행 도시 > 지난번 > 도쿄, 표에 없는 여행 도시는 건너뜀(29차 버그 찾기)).
  // 예전엔 여기서 "여행 도시 ?? 도쿄"를 따로 정해서 허브에서 고른 지역과 따로 놀았음
  const { city: startCity } = useExploreCity();
  const [city, setCity] = useState<TripCity | null>(startCity);
  const [initialRegion] = useState(() => toRegion(CITY_META[startCity].center.lat, CITY_META[startCity].center.lng));
  const [center, setCenter] = useState<MapCenter>({ lat: initialRegion.latitude, lng: initialRegion.longitude, radius: radiusOf(initialRegion) });
  const [region, setRegion] = useState<Region>(initialRegion);
  const [selected, setSelected] = useState<number[] | null>(null); // 누른 핀의 시설들
  // 목록에서 누른 카드 — 그 자리에서 펼치고 지도를 그곳으로 옮김(웹사이트 락커 검색기, 2026-12-24)
  const [openId, setOpenId] = useState<number | null>(null);
  // 카드를 눌러 지도가 움직인 것으로는 다시 조회하지 않음 — 다시 받으면 목록 순서·거리가 바뀌어 누른 카드가 손 밑에서 사라짐
  const flyingUntil = useRef(0);
  // 일본 안에서 받은 내 위치 — 지도를 끌어도 거리·'가장 가까운 곳'은 내 위치 기준으로(예전엔 지도 가운데 기준이라 끌면 거리가 바뀜)
  const [me, setMe] = useState<{ latitude: number; longitude: number } | null>(null);

  const { items, loading, error, retry } = useFacilities(kind?.key ?? null, center);
  const failed = error || (!kinds && !!kindsError);
  const retryAll = useCallback(() => {
    if (!kinds) refreshKinds();
    retry();
  }, [kinds, refreshKinds, retry]);

  // 위치를 받는 사이(Balanced는 몇 초 걸림) 도시 칩을 누르거나 지도를 끌었으면, 늦게 온 위치가 지도를 내 위치로
  // 다시 끌고 가고 고른 도시 칩도 꺼 버렸음 → 손댄 뒤면 거리 기준(me)만 두고 지도·칩은 그대로
  const touched = useRef(false);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") return;
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        const { latitude, longitude } = loc.coords;
        if (!alive || !inJapan(latitude, longitude)) return;
        setMe({ latitude, longitude });
        if (touched.current) return;
        setCity(null);
        mapRef.current?.animateToRegion(toRegion(latitude, longitude), 300);
      } catch {
        // 위치를 못 받으면 도시 중심 그대로
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const handlePressCity = useCallback((c: TripCity, auto?: boolean) => {
    if (!auto) touched.current = true;
    setCity(c);
    setSelected(null);
    setOpenId(null);
    flyingUntil.current = 0;
    mapRef.current?.animateToRegion(toRegion(CITY_META[c].center.lat, CITY_META[c].center.lng), mapFlyMs);
  }, []);

  const flyTo = useCallback((f: Facility) => {
    touched.current = true;
    flyingUntil.current = Date.now() + mapFlyMs + 900;
    mapRef.current?.animateToRegion({ latitude: f.latitude, longitude: f.longitude, latitudeDelta: FOCUS_DELTA, longitudeDelta: FOCUS_DELTA }, mapFlyMs);
  }, []);
  const handleFocus = useCallback((f: Facility) => {
    // 한 번 더 누르면 접음(지도는 그대로)
    if (openId === f.id) return setOpenId(null);
    setOpenId(f.id);
    flyTo(f);
  }, [openId, flyTo]);
  const handleSelectPin = useCallback((ids: number[] | null) => {
    setSelected(ids);
    setOpenId(ids?.length === 1 ? ids[0] : null);
    const only = ids?.length === 1 ? items.find((f) => f.id === ids[0]) : null;
    if (only) flyTo(only);
  }, [items, flyTo]);

  const handleRegionChange = useCallback((r: Region, details?: { isGesture?: boolean }) => {
    if (details?.isGesture) {
      touched.current = true;
      setCity(null);
    }
    setRegion(r);
    if (!details?.isGesture && Date.now() < flyingUntil.current) return;
    setCenter((prev) => {
      const radius = radiusOf(r);
      // 탭이나 시트 조작으로 생기는 미세한 변화에는 다시 조회하지 않음
      const moved = Math.abs(prev.lat - r.latitude) > 0.001 || Math.abs(prev.lng - r.longitude) > 0.001 || prev.radius !== radius;
      return moved ? { lat: r.latitude, lng: r.longitude, radius } : prev;
    });
  }, []);

  // 이 종류의 데이터가 없는 도시면 있는 도시로 이동(오키나와 여행이어도 빈 지도를 보여주지 않음)
  useEffect(() => {
    const cities = kind?.cities;
    if (cities?.length && city && !cities.includes(city)) handlePressCity(cities[0], true);
  }, [kind, city, handlePressCity]);

  // initialRegion은 지도 크기가 정해지기 전에 적용되면 무시돼 훨씬 넓게 뜸(실기기) — 준비되면 다시 맞춤
  const handleMapReady = useCallback(() => {
    mapRef.current?.animateToRegion(initialRegion, 0);
  }, [initialRegion]);

  // 예전엔 view가 useFavorites를 직접 쓰고 실패를 .catch(() => {})로 삼켜서, 서버 저장이 실패하면 하트만 조용히 되돌아갔음
  // (눌렀는데 안 눌린 것처럼 보임) → 컨테이너로 옮기고 장소 상세처럼 실패 토스트
  const handleToggleFavorite = (item: Facility) => {
    toggleFavorite({
      id: item.id,
      name: item.name_ko || item.name,
      address: item.address,
      thumbnail_url: "",
      latitude: item.latitude,
      longitude: item.longitude,
      category: kind?.key ?? null,
    }).catch(() => showToast("즐겨찾기 저장에 실패했어요. 다시 시도해주세요.", "error"));
  };

  return (
    <FacilityScreenView
      kinds={kinds ?? []}
      kind={kind}
      city={city}
      items={items}
      loading={loading || (!kinds && !kindsError)} // 종류를 받는 동안에도 "이 근처에는 없어요"가 먼저 떴음(12-24 웹 확인)
      error={failed}
      selected={selected}
      me={me}
      mapRef={mapRef}
      region={region}
      center={center}
      openId={openId}
      onFocus={handleFocus}
      initialRegion={initialRegion}
      onBack={() => navigation.goBack()}
      onSelectKind={(k) => {
        setPicked(k);
        setSelected(null);
        setOpenId(null);
      }}
      onSelectCity={(c) => handlePressCity(c)}
      onSelectPin={handleSelectPin}
      onMapReady={handleMapReady}
      onRegionChange={handleRegionChange}
      onRetry={retryAll}
      onPressItem={(id) => navigation.navigate("DetailScreen", { placeId: id })}
      isFavorite={isFavorite}
      onToggleFavorite={handleToggleFavorite}
    />
  );
}
