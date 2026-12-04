import React, { RefObject, memo, useCallback, useMemo, useState } from "react";
import { FlatList, Image, ScrollView, StyleSheet, View } from "react-native";
import MapView, { Region } from "react-native-maps";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import { BackButton, Chip, PlaceAsset, Press } from "@/components/kit";
import { mix, t } from "@/components/mix";
import { SnapSheet } from "@/components/mix/SnapSheet";
import { SearchField } from "@/components/mix/SearchField";
import SaveButton from "@/components/SaveButton";
import { CountPin, SettledMarker } from "@/components/NumberMarker";
import { clusterPoints, type Cluster } from "@/domain/mapCluster";
import { distanceKm, formatKm } from "@/domain/geo";
import { MAP_STYLE } from "@/config/mapStyle";
import { corner, float, iconSize, text, ui } from "@/styles/foundation";
import type { Place } from "./hooks/usePlaces";
import RecentPlaces from "./components/RecentPlaces";
import type { RecentPlace } from "@/hooks/useRecentPlaces";
import { PLACE_CATEGORY_LABEL } from "@/constants/placeCategories";

// 검색 지도 화면 — 지도가 화면 전체, 위에 검색·카테고리, 아래 사진 시트(SnapSheet). 핀을 누르면 시트가 내려가고 미리보기 카드.
// 시안: 아티팩트 3차 "검색 — 지도 + 사진 시트", "검색 — 핀 누름"
export const CATS = [
  { key: "attraction", label: "관광" },
  { key: "restaurant", label: "맛집" },
  { key: "cafe", label: "카페" },
  { key: "shopping", label: "쇼핑" },
];
const SHORTCUTS = [
  { key: "favorites", label: "저장한 곳" },
  { key: "anime", label: "애니성지" },
  { key: "facility", label: "편의시설" },
] as const;
const ANCHOR = { x: 0.5, y: 0.5 };
type Pt = Place & { latitude: number; longitude: number };

// "도보 12분"(3km 이내, 시속 4.8km) / "54km"
function reach(me: { latitude: number; longitude: number } | null, p: Place) {
  if (!me || p.latitude == null || p.longitude == null) return null;
  const km = distanceKm(me, { latitude: p.latitude, longitude: p.longitude });
  if (km > 300) return null;
  return km <= 3 ? `도보 ${Math.max(1, Math.round((km / 4.8) * 60))}분` : formatKm(km);
}
function metaOf(p: Place, me: { latitude: number; longitude: number } | null) {
  // 평판: 별점이 있으면 별점(리뷰 수), 없고 리뷰만 있으면 '리뷰 N' — 예전엔 목록 응답에 avg_rating이 없어 평판이 아예 안 보였음
  const n = p.review_count ?? 0;
  const rep = p.avg_rating != null ? `★ ${p.avg_rating.toFixed(1)}${n ? ` (${n})` : ""}` : n > 0 ? `리뷰 ${n}` : null;
  return [PLACE_CATEGORY_LABEL[p.category ?? ""], rep, reach(me, p)].filter(Boolean).join(" · ");
}

type Props = {
  mapRef: RefObject<MapView | null>;
  initialRegion: Region;
  region: Region;
  places: Place[];
  loading: boolean;
  error: boolean;
  me: { latitude: number; longitude: number } | null;
  cat: string;
  input: string;
  autoFocus: boolean;
  headline: string;
  showRedo: boolean;
  selected: string | null;
  onBack: () => void;
  // 선택지 3「지도가 루트」(정보 구조 C): 탭 첫 화면일 때 — 뒤로 버튼 대신 허브에 있던 바로가기(애니성지·편의시설·저장한 곳)를 칩으로
  root?: boolean;
  onShortcut?: (key: "anime" | "facility" | "favorites") => void;
  // 루트일 때 시트 맨 위 '최근 본 곳'(허브가 없는 C에서 놓을 자리 — 2026-12-03)
  onOpenRecent?: (p: RecentPlace) => void;
  onChangeInput: (v: string) => void;
  onSubmit: () => void;
  onSelectCat: (key: string) => void;
  onRegionChange: (r: Region) => void;
  onRedo: () => void;
  onSelect: (key: string | null) => void;
  onOpen: (p: Place) => void;
};

// 시트 목록 한 칸 — 사진이 있으면 사진이 주인공, 없으면 작은 줄. 이름은 2줄까지(1줄 말줄임은 긴 시설·호텔 이름이 잘림, 2026-11-26 마디아 영상)
// memo: 지도를 끌 때마다(onRegionChangeComplete → region state) 화면이 다시 그려지는데, 예전엔 시트 카드 전부가
// 같이 다시 그려져 저사양 폰에서 지도 끌기가 버벅였음(2026-12-02 코드 리뷰 검색 5번) → 장소·내 위치·onOpen이 같으면 건너뜀
const PlaceCard = memo(function PlaceCard({ p, me, onOpen }: { p: Place; me: { latitude: number; longitude: number } | null; onOpen: (p: Place) => void }) {
  const name = p.name_ko || p.name;
  const meta = metaOf(p, me);
  const onPress = () => onOpen(p);
  if (p.thumbnail_url) {
    return (
      <Press onPress={onPress} style={{ gap: 8 }} scaleTo={0.98} accessibilityLabel={name}>
        <Image source={{ uri: p.thumbnail_url }} style={s.cardImg} resizeMode="cover" />
        <View style={s.cardRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={text.t5} numberOfLines={2}>{name}</Text>
            {meta ? <Text style={text.t7} numberOfLines={1}>{meta}</Text> : null}
          </View>
          {typeof p.id === "number" ? <SaveButton place={{ id: p.id, name, address: p.address, thumbnail_url: p.thumbnail_url, latitude: p.latitude ?? null, longitude: p.longitude ?? null, category: p.category }} /> : null}
        </View>
      </Press>
    );
  }
  return (
    <Press onPress={onPress} style={s.rowItem} scaleTo={0.98} accessibilityLabel={name}>
      <PlaceAsset category={p.category} size={48} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={text.t5} numberOfLines={2}>{name}</Text>
        {meta ? <Text style={text.t7} numberOfLines={1}>{meta}</Text> : null}
      </View>
    </Press>
  );
});

export default function CategoryScreenView(p: Props) {
  const insets = useSafeAreaInsets();
  const [h, setH] = useState(0);
  const key = useCallback((x: Place) => String(x.id), []);
  const { me, onOpen } = p;
  const renderItem = useCallback(({ item }: { item: Place }) => <PlaceCard p={item} me={me} onOpen={onOpen} />, [me, onOpen]);
  const listPad = useMemo(() => ({ paddingHorizontal: ui.gutter, paddingBottom: h * 0.4 + 40, gap: 20 }), [h]);
  const pts = useMemo(() => p.places.filter((x): x is Pt => x.latitude != null && x.longitude != null), [p.places]);
  const clusters = useMemo(() => clusterPoints(pts, p.region), [pts, p.region]);
  const sel = p.selected ? p.places.find((x) => key(x) === p.selected) ?? null : null;

  const pressCluster = (c: Cluster<Pt>) => {
    if (c.items.length === 1 || c.samePoint) return p.onSelect(key(c.items[0]));
    p.onSelect(null);
    p.mapRef.current?.fitToCoordinates(c.items, { edgePadding: { top: 160, right: 60, bottom: 160, left: 60 }, animated: true });
  };

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
      {h > 0 && (
        <MapView
          ref={p.mapRef}
          customMapStyle={MAP_STYLE}
          style={StyleSheet.absoluteFill}
          initialRegion={p.initialRegion}
          mapPadding={{ top: 0, right: 0, left: 0, bottom: Math.round(h * 0.45) }}
          toolbarEnabled={false}
          showsUserLocation
          showsMyLocationButton={false}
          onRegionChangeComplete={p.onRegionChange}
          // 안드로이드는 핀을 눌러도 지도 onPress가 action=marker-press로 같이 옴 — 그때 선택을 지우면 카드가 안 뜸
          onPress={(e) => {
            if (e.nativeEvent.action !== "marker-press") p.onSelect(null);
          }}
        >
          {clusters.map((c) => {
            const on = !!sel && c.items.some((x) => key(x) === key(sel));
            return (
              <SettledMarker key={c.key} changeKey={`${c.items.length}:${on}`} coordinate={{ latitude: c.latitude, longitude: c.longitude }} anchor={ANCHOR} onPress={() => pressCluster(c)}>
                {c.items.length > 1 ? <CountPin count={c.items.length} color={on ? ui.ink : ui.red} /> : <View style={[s.pin, on && s.pinOn]} />}
              </SettledMarker>
            );
          })}
        </MapView>
      )}

      {/* 위: 뒤로 + 검색, 카테고리 칩 */}
      <View style={[s.top, { top: insets.top + 8 }]} pointerEvents="box-none">
        <View style={s.searchRow}>
          {p.root ? null : <BackButton floating onPress={p.onBack} />}
          <SearchField style={s.search} autoFocus={p.autoFocus} placeholder="이 지역에서 찾기" value={p.input} onChangeText={p.onChangeInput} onSubmit={p.onSubmit} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} keyboardShouldPersistTaps="handled">
          {CATS.map((c) => (
            <View key={c.key} style={s.chipBg}>
              <Chip label={c.label} on={p.cat === c.key} onPress={() => p.onSelectCat(c.key)} />
            </View>
          ))}
          {p.root && p.onShortcut
            ? SHORTCUTS.map((c) => (
                <View key={c.key} style={s.chipBg}>
                  <Chip label={c.label} on={false} onPress={() => p.onShortcut!(c.key)} />
                </View>
              ))
            : null}
        </ScrollView>
        {p.showRedo ? (
          <Press onPress={p.onRedo} style={s.redo} scaleTo={0.95} accessibilityLabel="이 지역 다시 찾기">
            <Ionicons name="refresh" size={iconSize.s} color="#FFFFFF" />
            <Text style={[text.t7, { color: "#FFFFFF", fontWeight: "600" }]}>이 지역 다시 찾기</Text>
          </Press>
        ) : null}
      </View>

      {h > 0 && (
        <SnapSheet h={h} level={sel ? 2 : 1} header={<Text style={[text.t4, s.headline]} numberOfLines={1}>{p.headline}</Text>}>
          {p.loading && !p.places.length ? (
            <Spinner />
          ) : (
            <FlatList
              data={p.places}
              keyExtractor={key}
              renderItem={renderItem}
              ListHeaderComponent={p.root && p.onOpenRecent ? <View style={{ marginHorizontal: -ui.gutter, marginBottom: 8 }}><RecentPlaces space="none" onOpen={p.onOpenRecent} /></View> : null}
              contentContainerStyle={listPad}
              ListEmptyComponent={<Text style={s.empty}>{p.error ? "불러오지 못했어요. 잠시 후 다시 찾아보세요" : "이 지역엔 찾는 곳이 없어요. 지도를 옮겨 보세요"}</Text>}
              showsVerticalScrollIndicator={false}
              initialNumToRender={6}
            />
          )}
        </SnapSheet>
      )}
      {/* 핀을 누르면: 시트는 내려가고 지도 위에 미리보기 카드. 시트(elevation 12)보다 뒤에 그려야 안 가려짐 */}
      {sel && h > 0 ? (
        <Press onPress={() => p.onOpen(sel)} outerStyle={[s.previewAt, { bottom: Math.round(h * 0.16) + 12 }]} style={s.preview} scaleTo={0.98} accessibilityLabel={`${sel.name_ko || sel.name} 보기`}>
          {sel.thumbnail_url ? <Image source={{ uri: sel.thumbnail_url }} style={s.previewImg} resizeMode="cover" /> : <View style={[s.previewImg, s.previewEmpty]}><PlaceAsset category={sel.category} size={48} /></View>}
          <View style={{ flex: 1, gap: 4, padding: 14 }}>
            <Text style={text.t5} numberOfLines={2}>{sel.name_ko || sel.name}</Text>
            <Text style={text.t7} numberOfLines={1}>{metaOf(sel, p.me)}</Text>
          </View>
        </Press>
      ) : null}

    </View>
  );
}

const s = StyleSheet.create({
  top: { position: "absolute", left: 0, right: 0, gap: 8 },
  searchRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16 },
  search: { flex: 1, ...float },
  chips: { gap: 6, paddingHorizontal: 16 },
  chipBg: { borderRadius: corner.full, backgroundColor: ui.page, ...float },
  redo: { alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 6, height: 36, paddingHorizontal: 14, borderRadius: corner.full, backgroundColor: ui.ink, ...float },
  pin: { width: 16, height: 16, borderRadius: 8, backgroundColor: ui.red, borderWidth: 2, borderColor: "#FFFFFF" },
  pinOn: { width: 22, height: 22, borderRadius: 11, backgroundColor: ui.ink },
  headline: { paddingHorizontal: ui.gutter, paddingBottom: 12 },
  cardImg: { width: "100%", height: 168, borderRadius: corner.control, backgroundColor: ui.tint },
  cardRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  rowItem: { flexDirection: "row", alignItems: "center", gap: 14 },
  empty: { ...t.body, textAlign: "center", paddingVertical: 32, color: ui.sub },
  // Press는 위치를 outerStyle로 — style(안쪽 상자)에 absolute를 주면 높이 0인 바깥 상자 기준이 돼 화면 밖으로 감
  previewAt: { position: "absolute", left: 16, right: 16, zIndex: 3, elevation: 16 },
  preview: { flexDirection: "row", borderRadius: corner.card, backgroundColor: ui.page, overflow: "hidden", ...float, zIndex: 3, elevation: 16 },
  previewImg: { width: 112, height: 112 },
  previewEmpty: { alignItems: "center", justifyContent: "center", backgroundColor: ui.tint },
});
