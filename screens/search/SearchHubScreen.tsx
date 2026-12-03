import React, { useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Text from "@/components/ui/Text";
import { FadeUp, kit, ListRow, MoreRow, PlaceAsset, Top, type } from "@/components/kit";
import { mix, PhotoCard, SearchPill, ToolButton } from "@/components/mix";
import { CITY_META, type TripCity } from "@/constants/cities";
import { useFavorites } from "@/contexts/FavoritesContext";
import { useTrip } from "@/contexts/TripContext";
import { SearchStackParamList } from "@/navigation/SearchStackNavigator";
import ExploreSwitch from "@/components/ExploreSwitch";
import { CATEGORY_TONE } from "@/styles/tones";
import RecentPlaces from "./components/RecentPlaces";

type Nav = NativeStackNavigationProp<SearchStackParamList, "SearchHomeScreen">;
type RouteProps = RouteProp<SearchStackParamList, "SearchHomeScreen">;
type Tile = { key: string; label: string; icon: keyof typeof Ionicons.glyphMap; kind: "category" | "anime" | "conbini" | "facility" };

const TILES: Tile[] = [
  { key: "attraction", label: "관광지", icon: "location", kind: "category" },
  { key: "restaurant", label: "맛집", icon: "restaurant", kind: "category" },
  { key: "cafe", label: "카페", icon: "cafe", kind: "category" },
  { key: "shopping", label: "쇼핑", icon: "bag-handle", kind: "category" },
  { key: "anime", label: "애니성지", icon: "film", kind: "anime" },
  { key: "facility", label: "편의시설", icon: "briefcase", kind: "facility" },
  // 편의점 칸은 뺌(18회차, ia-audit 3): 누르면 '준비 중' 스켈레톤뿐인 막다른 화면인데 1급 칸이라 다른 6칸과 같은 무게로 보였음.
  // 상품 카탈로그 데이터(콜라보·기간한정, 사진 허락)가 생기면 다시 넣음 — 화면(ConbiniScreen)과 라우트는 남겨 둠
];
const CITIES = Object.keys(CITY_META) as TripCity[];

// 둘러보기 첫 화면 — 선택지 1「허브 정리」(정보 구조 A, 2026-12-03 사용자 #50·#54, docs/research/ia-pages.md 둘러보기 1)
// 위계: 1 내 여행 도시에서 찾기 2 종류 3 저장한 곳(내 도시 것 먼저) 4 다른 도시(접힘).
// 뺀 것: 큰 질문형 제목(검색창이 그 말), 편의점 타일(누르면 준비 중 빈 화면 — 데이터 생길 때까지), 도시 15개를 같은 무게로 펼친 격자.
const NEAR_KM = 40; // 저장한 곳이 내 여행 도시 것인지 — 도시 중심에서 이 거리 안(간사이처럼 도시가 붙어 있어도 대체로 갈림)
function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const dx = (a.lng - b.lng) * 111 * Math.cos((a.lat * Math.PI) / 180);
  const dy = (a.lat - b.lat) * 111;
  return Math.sqrt(dx * dx + dy * dy);
}
export default function SearchHubScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProps>();
  const forwardedQuery = useRef(false);
  const { favorites } = useFavorites();
  const { activeTrip } = useTrip();
  const myCity = activeTrip?.city as TripCity | undefined;
  const myMeta = myCity ? CITY_META[myCity] : undefined;
  const [allCities, setAllCities] = useState(false);
  // 저장한 곳: 내 도시 것 먼저(좌표 없는 것은 뒤)
  const favs = myMeta
    ? [...favorites].sort((a, b) => {
        const d = (f: typeof a) => (f.latitude != null && f.longitude != null ? km({ lat: f.latitude, lng: f.longitude }, myMeta.center) : 1e9);
        return d(a) - d(b);
      })
    : favorites;
  const inMyCity = myMeta ? favs.filter((f) => f.latitude != null && f.longitude != null && km({ lat: f.latitude, lng: f.longitude }, myMeta.center) < NEAR_KM).length : 0;
  const others = CITIES.filter((c) => c !== myCity);
  const shownCities = allCities ? others : others.slice(0, 4);

  // 다른 탭에서 검색어를 들고 들어오면 허브를 거치지 않고 바로 검색 결과로
  useEffect(() => {
    const q = route.params?.query?.trim();
    if (q && !forwardedQuery.current) {
      forwardedQuery.current = true;
      navigation.navigate("CategoryScreen", { categoryKey: "", categoryLabel: "검색 결과", initialQuery: q });
    }
  }, [route.params?.query, navigation]);

  const pressTile = (tile: Tile) => {
    if (tile.kind === "anime") return navigation.navigate("AnimePilgrimageList");
    if (tile.kind === "conbini") return navigation.navigate("ConbiniScreen");
    if (tile.kind === "facility") return navigation.navigate("FacilityScreen");
    navigation.navigate("CategoryScreen", { categoryKey: tile.key, categoryLabel: tile.label });
  };

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <Top background={mix.bg} />
      {/* 시안 D: 타비톡은 탭이 아니라 둘러보기의 두 번째 칸 */}
      <ExploreSwitch active="places" onChange={() => (navigation as any).navigate("타비톡", { screen: "CommunityScreen" })} />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <FadeUp index={0} style={{ paddingHorizontal: kit.gutter, gap: 16, paddingTop: 8 }}>
          <SearchPill
            label={myMeta ? `${myMeta.label.ko}에서 장소 찾기` : "장소 이름으로 찾기"}
            onPress={() => navigation.navigate("CategoryScreen", { categoryKey: "", categoryLabel: "검색 결과", autoFocusSearch: true })}
          />
          {/* 1순위: 내 여행 도시 — 큰 사진 한 장 */}
          {myCity && myMeta ? (
            <PhotoCard
              image={myMeta.image}
              ratio={16 / 9}
              title={`${myMeta.label.ko} 둘러보기`}
              sub={inMyCity ? `내 여행 도시 · 저장한 곳 ${inMyCity}` : "내 여행 도시"}
              onPress={() => navigation.navigate("CategoryScreen", { categoryKey: "attraction", categoryLabel: myMeta.label.ko, region: myCity })}
            />
          ) : null}
        </FadeUp>
        {/* 최근 본 곳 — 본 적이 있을 때만(첫 사용자에겐 없음). 내 도시 사진 바로 아래: 다시 찾기가 새로 찾기보다 짧게 */}
        <RecentPlaces onOpen={(p) => navigation.navigate("DetailScreen", { placeId: p.placeId, source: p.source })} />
        <FadeUp index={1} style={s.tools}>
          {TILES.map((tile) => (
            <View key={tile.key} style={s.toolCell}>
              <ToolButton icon={tile.icon} tone={CATEGORY_TONE[tile.key] ?? "blue"} label={tile.label} onPress={() => pressTile(tile)} />
            </View>
          ))}
        </FadeUp>
        {favs.length > 0 && (
          <FadeUp index={2} style={{ marginTop: 28 }}>
            <Text style={[type.t3, s.title]}>저장한 곳</Text>
            {favs.slice(0, 3).map((f) => (
              <ListRow key={f.id} left={<PlaceAsset uri={f.thumbnail_url} category={f.category} size={48} />} title={f.name} onPress={() => navigation.navigate("DetailScreen", { placeId: f.id })} />
            ))}
            <MoreRow label="저장한 곳 더 보기" onPress={() => navigation.navigate("FavoritesScreen")} />
          </FadeUp>
        )}
        <FadeUp index={3} style={{ marginTop: 28 }}>
          <Text style={[type.t3, s.title]}>{myCity ? "다른 도시" : "도시로 둘러보기"}</Text>
          <View style={s.grid}>
            {(myCity ? shownCities : CITIES).map((c) => (
              <PhotoCard
                key={c}
                style={s.gridItem}
                image={CITY_META[c].image}
                title={CITY_META[c].label.ko}
                onPress={() => navigation.navigate("CategoryScreen", { categoryKey: "attraction", categoryLabel: CITY_META[c].label.ko, region: c })}
              />
            ))}
          </View>
          {myCity && !allCities ? <MoreRow label={`다른 도시 ${others.length - 4}곳 더 보기`} onPress={() => setAllCities(true)} /> : null}
        </FadeUp>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  tools: { flexDirection: "row", flexWrap: "wrap", paddingTop: 24, paddingHorizontal: 12, rowGap: 20 },
  toolCell: { width: "33.333%", flexDirection: "row" }, // 6칸 → 3×2(4칸 줄이면 4+2로 비어 보임)
  title: { paddingHorizontal: mix.gutter, marginBottom: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 16, paddingHorizontal: mix.gutter },
  gridItem: { width: "47%", flexGrow: 1 },
});
