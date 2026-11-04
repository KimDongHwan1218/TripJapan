import React, { useState } from "react";
import { Dimensions, Image, ScrollView, StyleSheet, View, FlatList, NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import MapView, { Marker } from "react-native-maps";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import { Press } from "@/components/kit";
import { CategoryBar, Hairline, mix, PhotoCard, SearchPill, SectionTitle, t } from "@/components/mix";
import { CITY_META, type TripCity } from "@/constants/cities";
import DetailView, { ReviewCard, CATEGORY_LABEL } from "./DetailScreen.view";
import { copyAddress, hasCoords, openDirections, sharePlace } from "./utils/placeActions";

// 검색·장소 상세 "믹스형"(에어비앤비 참고) — docs/reference-apps-analysis.md

type HubItem = { key: string; label: string; icon: keyof typeof Ionicons.glyphMap };
const CITIES = Object.keys(CITY_META) as TripCity[];

export function SearchHubMix({
  items,
  favorites,
  onPressItem,
  onPressSearch,
  onPressFavorites,
  onPressPlace,
  onPressCity,
}: {
  items: HubItem[];
  favorites: { id: number; name: string; thumbnail_url: string; category: string | null }[];
  onPressItem: (key: string) => void;
  onPressSearch: () => void;
  onPressFavorites: () => void;
  onPressPlace: (id: number) => void;
  onPressCity: (c: TripCity) => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: mix.bg }} contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: mix.gutter, paddingBottom: 8 }}>
        <SearchPill label="어디를 찾으세요?" onPress={onPressSearch} />
      </View>
      <CategoryBar items={items} value="" onChange={onPressItem} />
      {favorites.length > 0 && (
        <View style={{ marginTop: 24 }}>
          <SectionTitle
            title="저장한 곳"
            right={
              <Press onPress={onPressFavorites} style={{ height: 36, justifyContent: "center" }}>
                <Text style={[t.sub, { color: mix.ink, textDecorationLine: "underline" }]}>전체 보기</Text>
              </Press>
            }
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: mix.gutter }}>
            {favorites.slice(0, 8).map((f) => (
              <PhotoCard key={f.id} style={{ width: 140 }} uri={f.thumbnail_url} category={f.category} title={f.name} onPress={() => onPressPlace(f.id)} />
            ))}
          </ScrollView>
        </View>
      )}
      <View style={{ marginTop: 24 }}>
        <SectionTitle title="도시로 둘러보기" />
        <View style={s.grid}>
          {CITIES.map((c) => (
            <PhotoCard key={c} style={s.gridItem} ratio={1} image={CITY_META[c].image} title={CITY_META[c].label.ko} onPress={() => onPressCity(c)} />
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

type DetailProps = React.ComponentProps<typeof DetailView>;

// 맨 위 사진(여러 장이면 옆으로 넘김, 없으면 지도) → 둥근 시트 → 구분선 섹션 → 아래 고정 바
export function DetailViewMix(p: DetailProps) {
  const insets = useSafeAreaInsets();
  const { place } = p;
  const [broken, setBroken] = useState<Record<string, true>>({});
  const [index, setIndex] = useState(0);
  const W = Dimensions.get("window").width;

  if (p.error) {
    return (
      <View style={s.center}>
        <EmptyState icon="alert-circle-outline" title="장소를 불러오지 못했어요" description="네트워크를 확인하고 다시 시도해주세요." actionLabel="다시 시도" onAction={p.onRetry} />
      </View>
    );
  }
  if (p.loading || !place) {
    return (
      <View style={s.center}>
        <Spinner />
      </View>
    );
  }

  const photos = (place.images.length ? place.images : place.thumbnail_url ? [place.thumbnail_url] : []).filter((u) => !broken[u]);
  const avg = place.reviews.length ? place.reviews.reduce((a, r) => a + r.rating, 0) / place.reviews.length : null;
  const meta = [avg !== null ? `★ ${avg.toFixed(1)} · 리뷰 ${place.reviews.length}` : null, place.category ? CATEGORY_LABEL[place.category] ?? place.category : null, p.youtuberMeta ? `${p.youtuberMeta.youtuber} 추천` : null]
    .filter(Boolean)
    .join(" · ");
  const region = hasCoords(place) ? { latitude: place.latitude!, longitude: place.longitude!, latitudeDelta: 0.006, longitudeDelta: 0.006 } : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 96 }}>
        <View style={s.hero}>
          {photos.length > 0 ? (
            <>
              <FlatList
                data={photos}
                horizontal
                pagingEnabled
                keyExtractor={(u, i) => `${u}-${i}`}
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={(e: NativeSyntheticEvent<NativeScrollEvent>) => setIndex(Math.round(e.nativeEvent.contentOffset.x / W))}
                renderItem={({ item }) => (
                  <Image source={{ uri: item }} style={{ width: W, height: 320 }} resizeMode="cover" onError={() => setBroken((b) => ({ ...b, [item]: true }))} />
                )}
              />
              {photos.length > 1 && (
                <View style={s.counter}>
                  <Text style={s.counterText}>{index + 1} / {photos.length}</Text>
                </View>
              )}
            </>
          ) : region ? (
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <MapView style={{ flex: 1 }} region={region} scrollEnabled={false} zoomEnabled={false} rotateEnabled={false} pitchEnabled={false} toolbarEnabled={false}>
                <Marker coordinate={{ latitude: region.latitude, longitude: region.longitude }} pinColor={mix.red} />
              </MapView>
            </View>
          ) : null}
          <View style={[s.floatRow, { top: insets.top + 8 }]} pointerEvents="box-none">
            <RoundBtn icon="chevron-back" label="뒤로" onPress={p.onBack} />
            <View style={{ flexDirection: "row", gap: 8 }}>
              <RoundBtn icon="share-outline" label="공유" onPress={() => sharePlace(place)} />
              {p.onToggleFavorite && (
                <RoundBtn icon={p.favorited ? "heart" : "heart-outline"} color={p.favorited ? mix.red : mix.ink} label="저장" onPress={p.onToggleFavorite} />
              )}
            </View>
          </View>
        </View>

        <View style={s.sheet}>
          <Text style={t.title}>{place.name}</Text>
          {meta ? <Text style={[t.sub, { marginTop: 4 }]}>{meta}</Text> : null}

          {place.description || p.youtuberMeta?.ratingNote ? (
            <>
              <Hairline style={s.hair} />
              {place.description ? <Text style={t.body}>{place.description}</Text> : null}
              {p.youtuberMeta?.ratingNote ? <Text style={[t.body, { marginTop: 8 }]}>{p.youtuberMeta.ratingNote}</Text> : null}
            </>
          ) : null}

          {region && photos.length > 0 && (
            <>
              <Hairline style={s.hair} />
              <Text style={[t.section, { marginBottom: 12 }]}>위치</Text>
              <View style={s.mapBox} pointerEvents="none">
                <MapView style={{ flex: 1 }} region={region} scrollEnabled={false} zoomEnabled={false} rotateEnabled={false} pitchEnabled={false} toolbarEnabled={false}>
                  <Marker coordinate={{ latitude: region.latitude, longitude: region.longitude }} pinColor={mix.red} />
                </MapView>
              </View>
            </>
          )}
          {place.address ? (
            <Press onPress={() => copyAddress(place)} style={s.addr} accessibilityLabel="주소 복사">
              <Ionicons name="location-outline" size={18} color={mix.ink} />
              <Text style={[t.sub, { flex: 1, color: mix.ink }]}>{place.address}</Text>
              <Ionicons name="copy-outline" size={16} color={mix.sub} />
            </Press>
          ) : null}

          {p.onPressWriteReview && (
            <>
              <Hairline style={s.hair} />
              <Text style={[t.section, { marginBottom: 12 }]}>{avg !== null ? `★ ${avg.toFixed(1)} · 리뷰 ${place.reviews.length}` : "리뷰"}</Text>
              <View style={{ gap: 8 }}>
                {place.reviews.map((r) => (
                  <ReviewCard key={r.id} review={r} isMine={!!p.currentUserId && String(r.user_id) === String(p.currentUserId)} onDelete={p.onDeleteReview} onReport={p.onReportReview} onEdit={p.onEditReview} />
                ))}
              </View>
              {!p.hasMyReview && (
                <Press onPress={p.onPressWriteReview} style={s.outline}>
                  <Text style={t.name}>리뷰 쓰기</Text>
                </Press>
              )}
            </>
          )}
        </View>
      </ScrollView>

      <View style={s.bar}>
        <View style={{ flex: 1 }}>
          <Text style={t.name} numberOfLines={1}>{place.name}</Text>
          {place.address ? <Text style={t.sub} numberOfLines={1}>{place.address}</Text> : null}
        </View>
        <Press onPress={() => openDirections(place)} style={s.go} accessibilityLabel="길찾기">
          <Text style={s.goText}>길찾기</Text>
        </Press>
      </View>
    </View>
  );
}

function RoundBtn({ icon, label, onPress, color = mix.ink }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; color?: string }) {
  return (
    <Press onPress={onPress} style={s.round} accessibilityLabel={label} scaleTo={0.9}>
      <Ionicons name={icon} size={20} color={color} />
    </Press>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: mix.bg },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 16, paddingHorizontal: mix.gutter },
  gridItem: { width: "47%", flexGrow: 1 },
  hero: { height: 320, backgroundColor: "#F2F2F2" },
  counter: { position: "absolute", right: 16, bottom: 32, paddingHorizontal: 10, height: 26, borderRadius: 13, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center" },
  counterText: { fontSize: 12, lineHeight: 16, fontWeight: "600", color: "#FFFFFF" },
  floatRow: { position: "absolute", left: 16, right: 16, flexDirection: "row", justifyContent: "space-between" },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: mix.bg, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  sheet: { marginTop: -20, backgroundColor: mix.bg, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: mix.gutter, paddingTop: 24 },
  hair: { marginVertical: 20 },
  mapBox: { height: 180, borderRadius: mix.radius, overflow: "hidden" },
  addr: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, marginTop: 8 },
  outline: { height: 48, borderRadius: 10, borderWidth: 1, borderColor: mix.ink, alignItems: "center", justifyContent: "center", marginTop: 16 },
  bar: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: mix.gutter, paddingVertical: 10, backgroundColor: mix.bg, borderTopWidth: 1, borderTopColor: mix.line },
  go: { height: 48, paddingHorizontal: 24, borderRadius: 10, backgroundColor: mix.red, alignItems: "center", justifyContent: "center" },
  goText: { fontSize: 16, lineHeight: 22, fontWeight: "700", color: "#FFFFFF" },
});
