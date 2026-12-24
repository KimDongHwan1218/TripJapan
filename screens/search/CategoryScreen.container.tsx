import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import MapView, { Region } from "react-native-maps";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CITY_META, type TripCity } from "@/constants/cities";
import { useTrip } from "@/contexts/TripContext";
import { isTripCity } from "@/domain/exploreCity";
import { useExploreCity } from "@/hooks/useExploreCity";
import { useMyLocation } from "@/hooks/useMyLocation";
import { SearchStackParamList } from "@/navigation/SearchStackNavigator";
import CategoryScreenView, { CATS } from "./CategoryScreen.view";
import type { Place } from "./hooks/usePlaces";
import { photoFirst, useHotpepperPhotos } from "@/hooks/useHotpepperPhotos";
import { usePlacesInBounds, toBounds, categoryStartRegion, type Bounds } from "./hooks/usePlacesInBounds";
import { ENV } from "@/config/env";
import { mapFlyMs } from "@/styles/foundation";
import { PLACE_SORTS, canSortByDistance, sortPlaces, type PlaceSort } from "@/domain/placeSort";

// 검색어 안의 도시 이름(「오사카 라멘」, 「京都」) → 그 도시와 나머지 검색어.
// 여행이 없으면 지도가 도쿄에서 시작하고 검색은 지금 영역 안에서만 해서 다른 지역을 찾을 수 없었음(2026-12-23 사용자)
function cityIn(q: string): { city: TripCity; rest: string } | null {
  const low = q.toLowerCase();
  for (const m of Object.values(CITY_META)) {
    for (const name of [m.label.ko, m.label.en, m.label.ja]) {
      const i = low.indexOf(name.toLowerCase());
      if (name && i >= 0) return { city: m.key, rest: (q.slice(0, i) + q.slice(i + name.length)).replace(/\s+/g, " ").trim() };
    }
  }
  return null;
}

type Nav = NativeStackNavigationProp<SearchStackParamList, "CategoryScreen">;
type RouteProps = RouteProp<SearchStackParamList, "CategoryScreen">;

// 검색 카테고리 = 지도 + 사진 시트(아티팩트 3차 "검색 — 지도 + 사진 시트", 2026-11-16 사용자 "이름 목록은 멍청해. 지도에서의 위치와 사진이 중요").
// 지역 고르기 대신 지도를 움직이고 "이 지역 다시 찾기". 처음엔 둘러보기에서 고른 지역(hooks/useExploreCity)
export default function CategoryScreenContainer() {
  const navigation = useNavigation<Nav>();
  const { categoryKey, categoryLabel, initialQuery, autoFocusSearch, region: regionParam } = useRoute<RouteProps>().params;
  const { tripDays, schedules } = useTrip();
  // 내 일정 장소를 지도에 'N일' 딱지로 — 일차는 여행 날짜 순서
  const myPlan = useMemo(() => {
    const order = [...tripDays].sort((a, b) => a.date.localeCompare(b.date)).map((d) => d.id);
    return schedules
      .filter((x) => x.latitude != null && x.longitude != null)
      .map((x) => ({ id: x.id, latitude: x.latitude as number, longitude: x.longitude as number, day: order.indexOf(x.trip_day_id) + 1 }))
      .filter((x) => x.day > 0);
  }, [tripDays, schedules]);
  const me = useMyLocation();
  // 들어온 도시(허브에서 고른 지역) > 둘러보기 지역(useExploreCity: 고른 도시 > 여행 도시 > 지난번 > 도쿄).
  // 예전엔 "여행 도시 ?? 도쿄"를 여기서 따로 정해서 여행이 없으면 관광·맛집·카페가 늘 도쿄였음(2026-12-23 사용자)
  const { city: exploreCity } = useExploreCity();
  const city = isTripCity(regionParam) ? regionParam : exploreCity;
  const meta = CITY_META[city];
  // 처음 보이는 영역은 홈 미리 받기와 같아야 캐시가 맞음(usePlacesInBounds)
  const initialRegion = useMemo<Region>(() => categoryStartRegion(meta.key), [meta]);

  const mapRef = useRef<MapView>(null);
  const [cat, setCat] = useState(categoryKey);
  const [input, setInput] = useState(initialQuery ?? "");
  const [query, setQuery] = useState(initialQuery ?? "");
  const [region, setRegion] = useState<Region>(initialRegion);
  const [bounds, setBounds] = useState<Bounds>(toBounds(initialRegion));
  const [searchedAt, setSearchedAt] = useState<Region>(initialRegion);
  const [selected, setSelected] = useState<string | null>(null);
  // 검색으로 옮겨 간 도시 이름(제목줄 'OO N곳'에 씀)
  const [areaLabel, setAreaLabel] = useState<string | null>(null);

  const moveTo = useCallback((r: Region, label: string | null) => {
    setSelected(null);
    setRegion(r);
    setBounds(toBounds(r));
    setSearchedAt(r);
    setAreaLabel(label);
    mapRef.current?.animateToRegion(r, mapFlyMs);
  }, []);

  // 검색어 정하기 — 도시 이름이 있으면 지도를 그 도시로 옮기고 나머지 말로 찾음
  const applyQuery = useCallback(
    (raw: string) => {
      const q = raw.trim();
      const hit = q ? cityIn(q) : null;
      if (hit) {
        moveTo(categoryStartRegion(hit.city), CITY_META[hit.city].label.ko);
        setQuery(hit.rest);
      } else setQuery(q);
    },
    [moveTo]
  );

  // 이 화면이 이미 스택에 있으면 navigate가 새로 쌓지 않고 같은 화면에 params만 바꿔 줌(홈 PICK '더보기'를 맛집→카페로 두 번,
  // 허브 타일 등). useState 초기값은 처음 한 번만 쓰여 제목은 '카페'인데 지도는 이전 카테고리·검색어·도시 그대로였음
  // → 들어온 값이 바뀌면 칩·검색어·지도 영역을 새 값으로 맞춤(첫 렌더는 초기값과 같으니 건너뜀)
  const paramsKey = `${categoryKey}|${initialQuery ?? ""}|${regionParam ?? ""}`;
  const lastParams = useRef(paramsKey);
  useEffect(() => {
    if (lastParams.current === paramsKey) return;
    lastParams.current = paramsKey;
    setSelected(null);
    setCat(categoryKey);
    setInput(initialQuery ?? "");
    setQuery(initialQuery ?? "");
    setRegion(initialRegion);
    setBounds(toBounds(initialRegion));
    setSearchedAt(initialRegion);
    mapRef.current?.animateToRegion(initialRegion, 0);
  }, [paramsKey, categoryKey, initialQuery, initialRegion]);

  // 입력하는 대로(잠깐 멈추면) 찾기, 한 글자는 결과가 너무 많아 2글자부터
  useEffect(() => {
    const q = input.trim();
    if (q.length === 1) return;
    const timer = setTimeout(() => applyQuery(q), 350);
    return () => clearTimeout(timer);
  }, [input, applyQuery]);

  const { places: rawPlaces, loading, error, retry } = usePlacesInBounds(bounds, cat, query);
  // 맛집·카페는 핫페퍼 가게 사진을 뒤이어 채움(목록은 기다리지 않음)
  const withPhotos = useHotpepperPhotos(rawPlaces);
  // 정렬 칩: 추천순 = 서버 순서(+사진 먼저), 거리순 = 받은 영역 목록을 내 위치 기준으로. 내 위치가 없거나 300km 넘게 멀면 거리순은 고를 수 없고 추천순으로 보임
  const [sort, setSort] = useState<PlaceSort>("recommended");
  // 카드 결제 되는 곳만 — 핫페퍼 가게 정보가 있는 맛집·카페에서만 고를 수 있음(정보 없는 곳은 '안 됨'이 아니라 모름이라 빠짐)
  const [cardOnly, setCardOnly] = useState(false);
  const hasCard = useMemo(() => withPhotos.some((x) => x.shop?.card), [withPhotos]);
  const cardOn = cardOnly && hasCard;
  // 가게 정보(종류·예산)가 있는 곳 → 사진만 있는 곳(대부분 체인) → 나머지. 체인이 위에 몰려 이름만 있는 카드가 이어졌음(12-24 웹 확인)
  const ranked = useMemo(() => {
    const list = photoFirst(cardOn ? withPhotos.filter((x) => x.shop?.card) : withPhotos);
    const rich = list.filter((x) => x.shop?.genre || x.shop?.budget);
    return rich.length ? [...rich, ...list.filter((x) => !(x.shop?.genre || x.shop?.budget))] : list;
  }, [withPhotos, cardOn]);
  const near = useMemo(() => canSortByDistance(ranked, me), [ranked, me]);
  const sortOptions = useMemo(() => PLACE_SORTS.filter((x) => x.key !== "distance" || near), [near]);
  const activeSort: PlaceSort = sort === "distance" && !near ? "recommended" : sort;
  const places = useMemo(() => sortPlaces(ranked, activeSort, me), [ranked, activeSort, me]);

  // 지금 영역에서 0곳이면 일본 전체에서 한 번 더 찾아 첫 결과 위치로 지도를 옮김(검색어마다 한 번)
  const triedWide = useRef("");
  useEffect(() => {
    if (!query || loading || error || places.length || triedWide.current === `${cat}|${query}`) return;
    triedWide.current = `${cat}|${query}`;
    let alive = true;
    const p = new URLSearchParams({ keyword: query, limit: "30" });
    if (cat) p.set("category", cat);
    fetch(`${ENV.API_BASE_URL}/places?${p}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((list: Place[]) => {
        const first = Array.isArray(list) ? list.find((x) => x.latitude != null && x.longitude != null) : null;
        if (alive && first) moveTo({ latitude: first.latitude as number, longitude: first.longitude as number, latitudeDelta: 0.05, longitudeDelta: 0.05 }, null);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [query, cat, loading, error, places.length, moveTo]);

  // 찾은 곳에서 화면 너비의 30% 넘게 움직였거나 많이 확대·축소하면 "이 지역 다시 찾기"
  const moved =
    Math.abs(region.latitude - searchedAt.latitude) > searchedAt.latitudeDelta * 0.3 ||
    Math.abs(region.longitude - searchedAt.longitude) > searchedAt.longitudeDelta * 0.3 ||
    region.latitudeDelta / searchedAt.latitudeDelta > 1.6 ||
    region.latitudeDelta / searchedAt.latitudeDelta < 0.5;

  // 시트 카드(memo)가 지도를 끌 때 다시 그려지지 않게 같은 함수를 유지
  const openDetail = useCallback((p: Place) => navigation.navigate("DetailScreen", { placeId: p.id, source: p.source }), [navigation]);

  const area = searchedAt === initialRegion ? meta.label.ko : areaLabel ?? "이 지역";
  // 제목은 들어온 타일 이름 그대로(칩을 바꿔도 제목은 그대로 — 와이어프레임 ③ SubTop).
  // categoryKey로만 찾으면 허브 도시 사진(categoryKey "attraction", categoryLabel "도쿄")이 '관광'으로 나왔음(47회차 코드 리뷰)
  const title = categoryLabel || CATS.find((c) => c.key === categoryKey)?.label || "둘러보기";
  // 받는 중·실패인데 아직 핀이 없으면 개수 대신 상태 — 예전엔 처음 받는 동안(잠든 서버 30~60초)·실패 때도
  // 시트 머리에 "도쿄 0곳"이 떠서 그 지역에 정말 없는 것처럼 읽혔음
  const count = !places.length && loading ? "찾는 중" : !places.length && error ? "" : places.length >= 100 ? "100곳+" : `${places.length}곳`;

  return (
    <CategoryScreenView
      mapRef={mapRef}
      initialRegion={initialRegion}
      region={region}
      places={places}
      loading={loading}
      error={error}
      onRetry={retry}
      me={me}
      cat={cat}
      input={input}
      autoFocus={!!autoFocusSearch}
      paramsKey={paramsKey}
      openSearch={!!autoFocusSearch || !!initialQuery}
      headline={query ? `'${query}'` : `${area} ${CATS.find((c) => c.key === cat)?.label ?? ""}`.trim()}
      count={count}
      cardOnly={cardOn}
      onToggleCard={hasCard ? () => { setSelected(null); setCardOnly(!cardOn); } : undefined}
      title={title}
      showRedo={moved}
      selected={selected}
      onBack={() => navigation.goBack()}
      myPlan={myPlan}
      onChangeInput={setInput}
      onSubmit={() => applyQuery(input)}
      onSelectCat={(k) => {
        setSelected(null);
        setCat(k === cat ? "" : k);
      }}
      onRegionChange={setRegion}
      onRedo={() => {
        setSelected(null);
        setAreaLabel(null);
        setSearchedAt(region);
        setBounds(toBounds(region));
      }}
      onSelect={(k) => {
        setSelected(k);
        // 고른 핀을 지도 가운데로 — 확대 정도는 그대로 두고 부드럽게 옮기기만
        const hit = k ? places.find((x) => String(x.id) === k) : null;
        if (hit?.latitude != null && hit.longitude != null) {
          mapRef.current?.animateToRegion({ ...region, latitude: hit.latitude, longitude: hit.longitude }, mapFlyMs);
        }
      }}
      onOpen={openDetail}
      sort={activeSort}
      sortOptions={sortOptions}
      onSort={setSort}
    />
  );
}
