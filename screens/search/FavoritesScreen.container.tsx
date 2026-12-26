import React, { useCallback, useMemo, useState } from "react";
import { BackHandler } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { SearchStackParamList } from "@/navigation/SearchStackNavigator";
import { useFavorites, FavoritePlace } from "@/contexts/FavoritesContext";
import { CITY_META, nearestCity } from "@/constants/cities";
import { PLACE_CATEGORY_LABEL } from "@/constants/placeCategories";
import { useTrip } from "@/contexts/TripContext";
import { photoUrl } from "@/utils/photoUrl";
import FavoritesView, { type FavCard } from "./FavoritesScreen.view";
import { useReturnToTab } from "@/hooks/useReturnToTab";

type Nav = NativeStackNavigationProp<SearchStackParamList, "FavoritesScreen">;

// 저장한 곳 — 데이터는 여기, 배치는 view(와이어프레임 ⑮ 「저장한 곳 L2」, 2026-12-18).
// 이전(2026-12-03 ia-audit 즐겨찾기): 도시별 묶음 목록(내 여행 도시 먼저) + 애니성지 접힌 묶음, 위에 "저장된 장소 N곳"과 목록/지도 토글.
// 지금: 도시 칩 · 종류 칩 두 줄로 거르고 사진 카드 2열, 지도는 목록 끝 보조 버튼. 애니 작품 하트 한 번에 성지 수십 곳이
// 목록을 덮던 문제는 '전체'일 때 애니성지를 맨 뒤로 보내고 '애니성지' 칩으로 따로 볼 수 있게 해서 풂.

const ALL = "전체";
const OTHER_AREA = "그 밖의 지역";
const ANIME_LABEL = "애니성지";

const cityOf = (f: FavoritePlace) => {
  const c = f.latitude != null && f.longitude != null ? nearestCity(f.latitude, f.longitude) : null;
  return c ? CITY_META[c].label.ko : OTHER_AREA;
};
// 종류 이름은 constants/placeCategories 한 곳 — 애니성지만 여기서(장소 종류 표에 없음). 모르는 종류(시설 등)는 칩 없이 '전체'에만
const categoryOf = (f: FavoritePlace) => (f.category === "anime" ? ANIME_LABEL : PLACE_CATEGORY_LABEL[f.category ?? ""] ?? null);

export default function FavoritesContainer() {
  const navigation = useNavigation<Nav>();
  const { favorites, loadState, reload } = useFavorites();
  const { activeTrip } = useTrip();
  const [view, setView] = useState<"list" | "map">("list");
  // 폰 뒤로 버튼도 SubTop 뒤로와 같게 — 지도 보기면 목록으로. 예전엔 하드웨어 뒤로가 바로 허브로 나갔음(2026-12-20 버그 찾기)
  useFocusEffect(
    useCallback(() => {
      if (view !== "map") return undefined;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        setView("list");
        return true;
      });
      return () => sub.remove();
    }, [view]),
  );
  // 내 정보에서 왔으면 뒤로 = 내 정보 탭(예전엔 둘러보기 허브로 감). 지도 보기 땐 위 처리(목록으로)가 먼저
  const backToTab = useReturnToTab(view !== "map");
  const [city, setCity] = useState(ALL);
  const [category, setCategory] = useState(ALL);

  // 곳마다 도시는 저장 목록이 바뀔 때 한 번만 계산. 예전엔 렌더마다 곳마다 nearestCity(16개 도시 거리)를 4~5번 불러
  // 애니 작품 몇 편(수백 곳)을 저장하면 칩 선택·지도/목록 전환마다 반복됐음(code-review 12-26 12:34 7번)
  const cityById = useMemo(() => new Map(favorites.map((f) => [f.id, cityOf(f)])), [favorites]);
  const cityFor = useCallback((f: FavoritePlace) => cityById.get(f.id) ?? cityOf(f), [cityById]);

  // 도시 칩: 저장한 곳이 있는 도시만, 내 여행 도시 먼저 → 많은 순, '그 밖의 지역'은 맨 끝
  const cities = useMemo(() => {
    const mine = activeTrip ? CITY_META[activeTrip.city]?.label.ko : undefined;
    const n = new Map<string, number>();
    favorites.forEach((f) => {
      const c = cityFor(f);
      n.set(c, (n.get(c) ?? 0) + 1);
    });
    const rank = (k: string) => (k === mine ? -1 : k === OTHER_AREA ? 1 : 0);
    const sorted = [...n.entries()].sort((a, b) => rank(a[0]) - rank(b[0]) || b[1] - a[1]).map(([k]) => k);
    return sorted.length > 1 ? [ALL, ...sorted] : []; // 한 도시뿐이면 거를 게 없어 줄째 숨김
  }, [favorites, activeTrip, cityFor]);

  // 종류 칩: 장소 종류 표 순서(관광·맛집·카페·쇼핑) + 애니성지, 저장한 것만
  const categories = useMemo(() => {
    const have = new Set(favorites.map(categoryOf).filter(Boolean) as string[]);
    const order = [...Object.values(PLACE_CATEGORY_LABEL), ANIME_LABEL].filter((x) => have.has(x));
    return order.length > 1 ? [ALL, ...order] : [];
  }, [favorites]);

  // 고른 칩이 목록에서 사라지면(그 도시·종류의 마지막 곳을 저장 해제) '전체'로 본다.
  // 상태를 그대로 쓰면 칩 줄은 숨겨지고 필터만 남아 "0곳" 빈 화면에 갇혔음(47회차 코드 리뷰).
  const cityOn = cities.includes(city) ? city : ALL;
  const categoryOn = categories.includes(category) ? category : ALL;

  const filtered = useMemo(() => {
    const list = favorites.filter((f) => (cityOn === ALL || cityFor(f) === cityOn) && (categoryOn === ALL || categoryOf(f) === categoryOn));
    // '전체'에선 애니성지를 맨 뒤로(작품 하나 저장에 수십 곳이 들어와 다른 곳을 덮던 문제)
    return categoryOn === ALL ? [...list.filter((f) => f.category !== "anime"), ...list.filter((f) => f.category === "anime")] : list;
  }, [favorites, cityOn, categoryOn, cityFor]);

  const cards: FavCard[] = useMemo(
    () =>
      filtered.map((f) => {
        const c = cityFor(f);
        return {
          id: f.id,
          name: f.name,
          sub: [categoryOf(f), c === OTHER_AREA ? null : c].filter(Boolean).join(" · "),
          uri: photoUrl(f.thumbnail_url), // 더미·http 주소는 사진 없음(회색 칸 방지, utils/photoUrl)
          category: f.category,
        };
      }),
    [filtered, cityFor],
  );

  const status =
    favorites.length === 0 && loadState === "loading"
      ? "loading"
      : favorites.length === 0 && loadState === "error"
        ? "error"
        : favorites.length === 0
          ? "empty"
          : "ready";

  return (
    <FavoritesView
      status={status}
      view={view}
      cities={cities}
      city={cityOn}
      onCity={setCity}
      categories={categories}
      category={categoryOn}
      onCategory={setCategory}
      cards={cards}
      mapItems={filtered}
      // 지도에서 뒤로 = 목록으로(지도는 목록의 다른 보기라 화면을 닫지 않음)
      onBack={() => (view === "map" ? setView("list") : backToTab ? backToTab() : navigation.goBack())}
      onOpenMap={() => setView("map")}
      onRetry={reload}
      onPressPlace={(placeId) => navigation.navigate("DetailScreen", { placeId })}
    />
  );
}
