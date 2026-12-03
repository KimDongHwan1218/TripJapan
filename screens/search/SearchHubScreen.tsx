import React, { useEffect, useRef } from "react";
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
import { PhotoTile, PhotoTileRow } from "@/components/express";
import { usePlaces } from "./hooks/usePlaces";
import { hasJapanese } from "@/utils/korean";
import { SearchStackParamList } from "@/navigation/SearchStackNavigator";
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

// 둘러보기 첫 화면 — 선택지 2「사진 먼저」(정보 구조 B 발견 중심, 2026-12-03 사용자 #50·#54, docs/research/ia-pages.md 둘러보기 2)
// 위계: 1 가고 싶어지게 하는 사진(도시 → 그 도시 장소) 2 종류로 좁히기 3 저장한 곳.
// 뺀 것: 큰 질문형 제목, 편의점 타일(준비 중 빈 화면), 도시 15칸 격자(큰 가로 사진 줄이 대신).
export default function SearchHubScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProps>();
  const forwardedQuery = useRef(false);
  const { favorites } = useFavorites();
  const { activeTrip } = useTrip();
  const myCity = activeTrip?.city as TripCity | undefined;
  const cities = myCity ? [myCity, ...CITIES.filter((c) => c !== myCity)] : CITIES;
  const focus = myCity ?? cities[0];
  // 그 도시 관광지 중 사진 있는 곳만 — 사진이 없으면 '발견' 줄의 의미가 없음
  const { places } = usePlaces("attraction", "", focus);
  const photoPlaces = places.filter((pl) => !!pl.thumbnail_url && !hasJapanese(pl.name_ko || pl.name)).slice(0, 10);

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
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <FadeUp index={0} style={{ paddingHorizontal: kit.gutter, paddingTop: 8 }}>
          <SearchPill
            label="장소 이름으로 찾기"
            onPress={() => navigation.navigate("CategoryScreen", { categoryKey: "", categoryLabel: "검색 결과", autoFocusSearch: true })}
          />
        </FadeUp>
        {/* 1순위: 도시 사진 — 크게, 가로로 넘기기(내 여행 도시가 맨 앞) */}
        <FadeUp index={1}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.cityRow}>
            {cities.map((c) => (
              <PhotoCard
                key={c}
                style={s.cityCard}
                ratio={4 / 5}
                image={CITY_META[c].image}
                title={CITY_META[c].label.ko}
                sub={c === myCity ? "내 여행 도시" : undefined}
                onPress={() => navigation.navigate("CategoryScreen", { categoryKey: "attraction", categoryLabel: CITY_META[c].label.ko, region: c })}
              />
            ))}
          </ScrollView>
        </FadeUp>
        {/* 2순위: 그 도시의 사진 있는 장소 */}
        {photoPlaces.length > 0 && (
          <FadeUp index={2} style={{ marginTop: 32, gap: 12 }}>
            <Text style={[type.t3, s.title]}>{CITY_META[focus].label.ko}, 사진으로 보기</Text>
            <PhotoTileRow>
              {photoPlaces.map((pl) => (
                <PhotoTile key={pl.id} uri={pl.thumbnail_url} category={pl.category} title={pl.name_ko || pl.name} onPress={() => navigation.navigate("DetailScreen", { placeId: pl.id, source: pl.source } as any)} />
              ))}
            </PhotoTileRow>
          </FadeUp>
        )}
        {/* 3순위: 종류로 좁히기 */}
        {/* 최근 본 곳 — 본 적이 있을 때만. 사진으로 고른 뒤 다시 찾아가는 길이라 종류 타일보다 위 */}
        <RecentPlaces onOpen={(p) => navigation.navigate("DetailScreen", { placeId: p.placeId, source: p.source })} />
        <FadeUp index={3} style={[s.tools, { marginTop: 16 }]}>
          {TILES.map((tile) => (
            <View key={tile.key} style={s.toolCell}>
              <ToolButton icon={tile.icon} tone={CATEGORY_TONE[tile.key] ?? "blue"} label={tile.label} onPress={() => pressTile(tile)} />
            </View>
          ))}
        </FadeUp>
        {favorites.length > 0 && (
          <FadeUp index={4} style={{ marginTop: 28 }}>
            <Text style={[type.t3, s.title]}>저장한 곳</Text>
            {favorites.slice(0, 3).map((f) => (
              <ListRow key={f.id} left={<PlaceAsset uri={f.thumbnail_url} category={f.category} size={48} />} title={f.name} onPress={() => navigation.navigate("DetailScreen", { placeId: f.id })} />
            ))}
            <MoreRow label="저장한 곳 더 보기" onPress={() => navigation.navigate("FavoritesScreen")} />
          </FadeUp>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  tools: { flexDirection: "row", flexWrap: "wrap", paddingTop: 24, paddingHorizontal: 12, rowGap: 20 },
  toolCell: { width: "33.333%", flexDirection: "row" }, // 6칸 → 3×2(4칸 줄이면 4+2로 비어 보임)
  title: { paddingHorizontal: mix.gutter, marginBottom: 8 },
  cityRow: { paddingHorizontal: mix.gutter, paddingTop: 20, gap: 12 },
  cityCard: { width: 240 },
});
