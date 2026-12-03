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
import { SearchStackParamList } from "@/navigation/SearchStackNavigator";
import ExploreSwitch from "@/components/ExploreSwitch";
import { CATEGORY_TONE } from "@/styles/tones";

type Nav = NativeStackNavigationProp<SearchStackParamList, "SearchHomeScreen">;
type RouteProps = RouteProp<SearchStackParamList, "SearchHomeScreen">;
type Tile = { key: string; label: string; icon: keyof typeof Ionicons.glyphMap; kind: "category" | "anime" | "conbini" | "facility" };

const TILES: Tile[] = [
  { key: "attraction", label: "관광지", icon: "location", kind: "category" },
  { key: "restaurant", label: "맛집", icon: "restaurant", kind: "category" },
  { key: "cafe", label: "카페", icon: "cafe", kind: "category" },
  { key: "shopping", label: "쇼핑", icon: "bag-handle", kind: "category" },
  { key: "anime", label: "애니성지", icon: "film", kind: "anime" },
  { key: "conbini", label: "편의점", icon: "storefront", kind: "conbini" },
  { key: "facility", label: "편의시설", icon: "briefcase", kind: "facility" },
];
const CITIES = Object.keys(CITY_META) as TripCity[];

// 검색 탭 첫 화면 — 큰 제목, 찾을 종류, 저장한 곳, 도시
export default function SearchHubScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProps>();
  const forwardedQuery = useRef(false);
  const { favorites } = useFavorites();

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
        <FadeUp index={0} style={{ paddingHorizontal: kit.gutter, gap: 16 }}>
          <Text style={type.t2}>{"어떤 정보를\n찾아볼까요?"}</Text>
          <SearchPill
            label="장소 이름으로 찾기"
            onPress={() => navigation.navigate("CategoryScreen", { categoryKey: "", categoryLabel: "검색 결과", autoFocusSearch: true })}
          />
        </FadeUp>
        <FadeUp index={1} style={s.tools}>
          {TILES.map((tile) => (
            <View key={tile.key} style={s.toolCell}>
              <ToolButton icon={tile.icon} tone={CATEGORY_TONE[tile.key] ?? "blue"} label={tile.label} onPress={() => pressTile(tile)} />
            </View>
          ))}
        </FadeUp>
        {favorites.length > 0 && (
          <FadeUp index={2} style={{ marginTop: 28 }}>
            <Text style={[type.t3, s.title]}>저장한 곳</Text>
            {favorites.slice(0, 3).map((f) => (
              <ListRow key={f.id} left={<PlaceAsset uri={f.thumbnail_url} category={f.category} size={48} />} title={f.name} onPress={() => navigation.navigate("DetailScreen", { placeId: f.id })} />
            ))}
            <MoreRow label="저장한 곳 더 보기" onPress={() => navigation.navigate("FavoritesScreen")} />
          </FadeUp>
        )}
        <FadeUp index={3} style={{ marginTop: 28 }}>
          <Text style={[type.t3, s.title]}>도시로 둘러보기</Text>
          <View style={s.grid}>
            {CITIES.map((c) => (
              <PhotoCard
                key={c}
                style={s.gridItem}
                image={CITY_META[c].image}
                title={CITY_META[c].label.ko}
                onPress={() => navigation.navigate("CategoryScreen", { categoryKey: "attraction", categoryLabel: CITY_META[c].label.ko, region: c })}
              />
            ))}
          </View>
        </FadeUp>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  tools: { flexDirection: "row", flexWrap: "wrap", paddingTop: 24, paddingHorizontal: 12, rowGap: 20 },
  toolCell: { width: "25%", flexDirection: "row" },
  title: { paddingHorizontal: mix.gutter, marginBottom: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 16, paddingHorizontal: mix.gutter },
  gridItem: { width: "47%", flexGrow: 1 },
});
