import React, { useCallback, useState } from "react";
import { FlatList, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Text, { TextInput } from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import Skeleton from "@/components/ui/Skeleton";
import { kit, ListRow, PlaceAsset, Press, SubTop, type } from "@/components/kit";
import { mix, t } from "@/components/mix";
import SaveButton from "@/components/SaveButton";
import { CITY_META, TripCity } from "@/constants/cities";
import { useTrip } from "@/contexts/TripContext";
import { SearchStackParamList } from "@/navigation/SearchStackNavigator";
import { corner, float, iconSize, ui } from "@/styles/foundation";
import { usePlaces, Place } from "./hooks/usePlaces";

type Nav = NativeStackNavigationProp<SearchStackParamList, "CategoryScreen">;
type RouteProps = RouteProp<SearchStackParamList, "CategoryScreen">;

const CITY_LIST = Object.values(CITY_META);

export default function CategoryScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProps>();
  const { activeTrip } = useTrip();
  const { categoryKey, categoryLabel, initialQuery, autoFocusSearch, region: regionParam } = route.params;

  const [searchInput, setSearchInput] = useState(initialQuery ?? "");
  const [submittedQuery, setSubmittedQuery] = useState(initialQuery ?? "");
  const [refreshing, setRefreshing] = useState(false);
  // 여행지가 설정돼 있으면 그 도시로 기본 범위, 없으면 전체
  const [region, setRegion] = useState<TripCity | "">(regionParam ?? activeTrip?.city ?? "");
  const [regionPickerOpen, setRegionPickerOpen] = useState(false);

  const { places, loading, loadingMore, hasMore, loadMore, refresh } = usePlaces(categoryKey, submittedQuery, region);
  const regionLabel = region ? CITY_META[region].label.ko : "전체 지역";

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  const renderItem = useCallback(
    ({ item }: { item: Place }) => (
      <ListRow
        left={<PlaceAsset uri={item.thumbnail_url} category={item.category ?? categoryKey} size={48} />}
        title={item.name_ko || item.name}
        sub={item.avg_rating != null ? `★ ${item.avg_rating.toFixed(1)}` : null}
        right={
          typeof item.id === "number" ? (
            <SaveButton
              place={{
                id: item.id,
                name: item.name_ko || item.name,
                address: item.address,
                thumbnail_url: item.thumbnail_url,
                latitude: item.latitude ?? null,
                longitude: item.longitude ?? null,
                category: item.category,
              }}
            />
          ) : undefined
        }
        onPress={() => navigation.navigate("DetailScreen", { placeId: item.id, source: item.source })}
      />
    ),
    [navigation, categoryKey]
  );

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <SubTop onBack={() => navigation.goBack()} background={mix.bg} />
      <View style={s.head}>
        <Text style={type.t2}>{categoryLabel}</Text>
        {/* 지역과 검색이 작은 헤더 아이콘에 숨어 있어 잘 안 보였음(2026-11-07 사용자) — 제목 바로 아래 큰 칸으로 */}
        <View style={s.tools}>
          <Press onPress={() => setRegionPickerOpen(true)} style={s.region} accessibilityLabel={`지역 선택, 현재 ${regionLabel}`}>
            <Text style={t.name} numberOfLines={1}>{regionLabel}</Text>
            <Ionicons name="chevron-down" size={iconSize.s} color={ui.ink} />
          </Press>
          <View style={s.search}>
            <Ionicons name="search" size={iconSize.m} color={ui.sub} />
            <TextInput
              autoFocus={!!autoFocusSearch}
              style={s.input}
              placeholder="이름으로 찾기"
              placeholderTextColor={ui.sub}
              value={searchInput}
              onChangeText={(v: string) => {
                setSearchInput(v);
                if (!v) setSubmittedQuery("");
              }}
              onSubmitEditing={() => setSubmittedQuery(searchInput.trim())}
              returnKeyType="search"
            />
          </View>
        </View>
      </View>

      <FlatList
        data={places}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderItem}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          loading ? (
            <View>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <View key={i} style={s.skeleton}>
                  <Skeleton width={48} height={48} radius={corner.thumb} />
                  <Skeleton width="60%" height={16} />
                </View>
              ))}
            </View>
          ) : (
            <Text style={s.empty}>찾는 곳이 없어요</Text>
          )
        }
        ListFooterComponent={loadingMore ? <Spinner size="small" style={{ paddingVertical: 20 }} /> : null}
        onEndReached={hasMore ? loadMore : undefined}
        onEndReachedThreshold={0.5}
        contentContainerStyle={{ paddingBottom: 24 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[ui.red]} />}
        maxToRenderPerBatch={12}
        windowSize={7}
        initialNumToRender={12}
      />

      <Modal visible={regionPickerOpen} transparent animationType="fade" onRequestClose={() => setRegionPickerOpen(false)}>
        <Pressable style={s.backdrop} onPress={() => setRegionPickerOpen(false)}>
          <Pressable style={s.sheet}>
            <Text style={[type.t3, { paddingHorizontal: kit.gutter, paddingBottom: 8 }]}>어느 지역을 볼까요?</Text>
            <ScrollView>
              {[{ key: "" as TripCity | "", name: "전체 지역" }, ...CITY_LIST.map((c) => ({ key: c.key as TripCity | "", name: c.label.ko }))].map((c) => (
                <TouchableOpacity
                  key={c.key || "all"}
                  style={s.sheetRow}
                  onPress={() => {
                    setRegion(c.key);
                    setRegionPickerOpen(false);
                  }}
                >
                  <Text style={[t.name, region === c.key && { color: ui.red }]}>{c.name}</Text>
                  {region === c.key && <Ionicons name="checkmark" size={iconSize.m} color={ui.red} />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  head: { paddingHorizontal: kit.gutter, paddingBottom: 12, gap: 12 },
  tools: { flexDirection: "row", gap: 8 },
  region: { flexDirection: "row", alignItems: "center", gap: 4, height: 48, paddingHorizontal: 14, borderRadius: corner.full, borderWidth: 1, borderColor: ui.lineStrong },
  search: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, height: 48, paddingHorizontal: 14, borderRadius: corner.full, borderWidth: 1, borderColor: ui.lineStrong },
  input: { flex: 1, padding: 0, fontSize: t.body.fontSize, color: ui.ink },
  skeleton: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: kit.gutter, height: 72 },
  empty: { ...t.body, textAlign: "center", paddingVertical: 48, color: ui.sub },
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: { maxHeight: "70%", paddingTop: 20, paddingBottom: 24, backgroundColor: ui.page, borderTopLeftRadius: corner.sheet, borderTopRightRadius: corner.sheet, ...float },
  sheetRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", height: 52, paddingHorizontal: kit.gutter },
});
