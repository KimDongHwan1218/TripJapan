import React, { useMemo, useRef, useState } from "react";
import { FlatList, Image, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MapView, { Region } from "react-native-maps";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import { Button, Chip, kit, Press, SubTop, type } from "@/components/kit";
import { PhotoCard } from "@/components/mix";
import { CountPin, SettledMarker } from "@/components/NumberMarker";
import { clusterPoints } from "@/domain/mapCluster";
import { MAP_STYLE } from "@/config/mapStyle";
import { cityRegion, DEFAULT_CITY } from "@/constants/cities";
import type { FavoritePlace } from "@/contexts/FavoritesContext";
import { colors, spacing } from "@/styles";
import { corner, express, float as floatShadow, iconSize, medium, rhythm, tabular, ui } from "@/styles/foundation";
import { koreanOnly } from "@/utils/korean";
import { photoUrl, imgSrc } from "@/utils/photoUrl";

// 저장한 곳 배치(와이어프레임 ⑮) — props만 받는다. 데이터·거르기는 FavoritesScreen.container.
// 순위: 1 도시 선택 줄("오사카 · 바꾸기") + 종류 칩 한 줄(고른 칩은 잉크) · 2 사진 카드 2열(사진 + 저장 표시, 이름 t5, 종류·지역 t7) · 3 지도에서 보기(보조).
// 빨강은 쓰지 않음(주 행동이 없는 모아보기 화면) — 지도 점·"상세보기"도 잉크로. 안내 문장·큰 제목 없음.
// 화면 안에서만 쓰는 크기(토큰에 맞는 이름이 없는 것만 여기 이름을 붙여 둠)
const TAP = spacing.xxxl; // 누를 자리 최소 48(도시 선택 줄·시트 줄)
const SHEET_MAX = 420; // 도시 시트 목록 최대 높이(16곳이 넘쳐도 위 지도가 조금 보이게)
const MARK = 28; // 사진 위 저장 표시 원
const DOT = 14; // 지도 점(번호 없는 한 곳) — NumberMarker CountPin보다 작게
const DOT_RING = 2.5; // 지도 점 흰 테두리 — 어두운 지도 위에서도 점이 떨어져 보이게
const FIT_PAD = spacing.xxxl + spacing.xxl; // 묶음 점을 누르면 그 곳들이 가장자리에 붙지 않게(80)
// 2026-12-19 와이어프레임 메모: "똑같은 디자인의 칩으로 2단(도시+종류) 선택하게 하지 말 것" — 도시는 한 번 정하면 잘 안 바꾸는
// 큰 범위라 선택 줄로 올리고(누르면 아래 시트에서 고름), 자주 바꾸는 종류만 칩으로 남김.

export type FavCard = { id: number; name: string; sub: string; uri: string | null; category: string | null };

type Props = {
  status: "loading" | "error" | "empty" | "ready";
  view: "list" | "map";
  cities: string[];
  city: string;
  onCity: (v: string) => void;
  categories: string[];
  category: string;
  onCategory: (v: string) => void;
  cards: FavCard[];
  mapItems: FavoritePlace[];
  onBack: () => void;
  onOpenMap: () => void;
  onRetry: () => void;
  onPressPlace: (placeId: number) => void;
};

function ChipRow({ items, value, onChange }: { items: string[]; value: string; onChange: (v: string) => void }) {
  if (items.length === 0) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
      {items.map((x) => (
        <Chip key={x} label={x} on={x === value} onPress={() => onChange(x)} />
      ))}
    </ScrollView>
  );
}

// 도시 선택 줄 — 지금 도시(t5) · '바꾸기'(t7). 누르면 도시 고르기 시트
function CityLine({ value, onPress }: { value: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} style={s.cityLine} accessibilityLabel={`도시 ${value}, 바꾸기`}>
      <Text style={type.t5}>{value === "전체" ? "모든 도시" : value}</Text>
      <Text style={type.t7}> · 바꾸기</Text>
      <Ionicons name="chevron-down" size={iconSize.s} color={kit.text3} />
    </Press>
  );
}

// 도시 고르기 시트 — 일정 편집 ⋯ 메뉴와 같은 아래에서 올라오는 시트. 고른 도시엔 체크
function CitySheet({ visible, items, value, onPick, onClose }: { visible: boolean; items: string[]; value: string; onPick: (v: string) => void; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={[s.grow, s.sheetBack]} accessibilityRole="button" accessibilityLabel="도시 고르기 닫기" />
      <View style={[s.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
        <Text style={[type.t4, s.sheetTitle]} accessibilityRole="header">도시</Text>
        <ScrollView style={s.sheetList}>
          {items.map((x) => (
            <Press key={x} onPress={() => onPick(x)} style={s.sheetRow} selected={x === value} accessibilityLabel={x === "전체" ? "모든 도시" : x}>
              {/* 고른 도시는 t4 굵기(700), 나머지는 medium(500) — 예전엔 굵기 손 숫자 */}
              <Text style={[type.t5, x === value ? s.sheetPicked : medium]}>{x === "전체" ? "모든 도시" : x}</Text>
              {x === value ? <Ionicons name="checkmark" size={iconSize.m} color={kit.text1} /> : null}
            </Press>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

// 2열 격자에서 홀수 개면 마지막 카드가 줄 전체로 늘어나 혼자 큰 카드가 됐음 → 빈 칸 하나를 채워 반 폭 유지
function padOdd(cards: FavCard[]): (FavCard | null)[] {
  return cards.length % 2 === 1 ? [...cards, null] : cards;
}

// 사진 위 저장 표시 — 잉크 원 + 흰 하트(빨강 아님)
// 카드 이름이 이미 읽히고 '저장한 곳' 화면이라 스크린리더엔 숨김(하트 아이콘을 따로 읽지 않게)
const SavedMark = () => (
  <View style={s.mark} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Ionicons name="heart" size={iconSize.s} color={colors.textInverse} />
  </View>
);

export default function FavoritesView(p: Props) {
  const [picking, setPicking] = useState(false); // 도시 고르기 시트 — 화면 안에서만 쓰는 상태
  return (
    <View style={s.page}>
      <SubTop onBack={p.onBack} title="저장한 곳" background={ui.page} />
      {p.status === "loading" ? (
        <Spinner fullscreen />
      ) : p.status === "error" ? (
        <EmptyState title="저장한 곳을 불러오지 못했어요" description="잠시 후 다시 시도해 주세요" actionLabel="다시 시도" onAction={p.onRetry} />
      ) : p.status === "empty" ? (
        <View style={s.center}>
          <EmptyState icon="heart-outline" title="저장한 곳이 없어요" description="장소에서 하트를 누르면 여기에 모여요" />
        </View>
      ) : p.view === "map" ? (
        <FavoritesMap items={p.mapItems} onPressPlace={p.onPressPlace} />
      ) : (
        <FlatList
          data={padOdd(p.cards)}
          keyExtractor={(x, i) => (x ? String(x.id) : `pad-${i}`)}
          numColumns={2}
          columnWrapperStyle={s.gridRow}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View>
              {p.cities.length > 0 || p.categories.length > 0 ? (
                <View style={s.filters}>
                  {p.cities.length > 0 ? <CityLine value={p.city} onPress={() => setPicking(true)} /> : null}
                  <ChipRow items={p.categories} value={p.category} onChange={p.onCategory} />
                </View>
              ) : null}
              <Text style={[type.t7, tabular, s.count]}>{p.cards.length}곳</Text>
            </View>
          }
          // 거른 결과가 0곳일 때(칩 조합) — 빈 칸 대신 한 줄 안내
          ListEmptyComponent={<EmptyState icon="filter-outline" title="고른 조건에 맞는 곳이 없어요" description="도시나 종류를 바꿔 보세요" />}
          renderItem={({ item }) =>
            item === null ? (
              <View style={s.cell} />
            ) : (
            <PhotoCard
              uri={item.uri}
              category={item.category}
              title={item.name}
              sub={item.sub}
              ratio={1.45}
              overlay={<SavedMark />}
              onPress={() => p.onPressPlace(item.id)}
              style={s.cell}
            />
            )
          }
          ListFooterComponent={
            p.mapItems.some((f) => f.latitude != null && f.longitude != null) ? (
              <Button label="지도에서 보기" variant="weak" onPress={p.onOpenMap} outerStyle={s.mapBtn} />
            ) : null
          }
        />
      )}
      <CitySheet
        visible={picking}
        items={p.cities}
        value={p.city}
        onPick={(v) => {
          p.onCity(v);
          setPicking(false);
        }}
        onClose={() => setPicking(false)}
      />
    </View>
  );
}

// 지도 보기 — 고른 칩으로 거른 곳만. 화면 안에서만 쓰는 상태(보이는 영역·누른 점)라 view에 둠
function FavoritesMap({ items, onPressPlace }: { items: FavoritePlace[]; onPressPlace: (placeId: number) => void }) {
  const [picked, setSelected] = useState<FavoritePlace | null>(null);
  // 카드에서 상세로 가 저장을 풀고 돌아오면, 지도엔 점이 없는데 아래 카드는 그 곳을 그대로 띄우고 있었음
  // → 지금 목록에 남아 있는 곳일 때만 카드를 보여 줌
  const selected = picked && items.some((f) => f.id === picked.id) ? picked : null;
  const mappable = items.filter((f) => f.latitude !== null && f.longitude !== null);
  // 첫 번째(가장 최근 추가한) 저장한 곳을 중심으로. 예전엔 전체 좌표의 평균을 썼는데, 도쿄·오사카·벳푸처럼
  // 흩어져 있으면 그 사이 산간 지역이 떠서 마커가 하나도 안 보였음
  const centerRegion =
    mappable.length > 0
      ? { latitude: mappable[0].latitude!, longitude: mappable[0].longitude!, latitudeDelta: 0.08, longitudeDelta: 0.08 }
      : cityRegion(DEFAULT_CITY, 1.5);
  const mapRef = useRef<MapView>(null);
  const [region, setRegion] = useState<Region | null>(null);
  const clusters = useMemo(
    () => clusterPoints(mappable.map((f) => ({ ...f, latitude: f.latitude!, longitude: f.longitude! })), region ?? centerRegion),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, region]
  );
  const addr = selected ? koreanOnly(selected.address) : null; // 주소가 일본어일 수 있음 — 한국어만(없으면 줄을 비움)

  return (
    <View style={s.page}>
      <MapView ref={mapRef} style={s.page} customMapStyle={MAP_STYLE} initialRegion={centerRegion} onRegionChangeComplete={setRegion} onPress={() => setSelected(null)}>
        {clusters.map((c) => (
          <SettledMarker
            key={c.key}
            changeKey={c.items.length}
            coordinate={{ latitude: c.latitude, longitude: c.longitude }}
            anchor={{ x: 0.5, y: 0.5 }}
            onPress={() => {
              if (c.items.length === 1 || c.samePoint) return setSelected(c.items[0]);
              mapRef.current?.fitToCoordinates(c.items, { edgePadding: { top: FIT_PAD, right: FIT_PAD, bottom: FIT_PAD, left: FIT_PAD }, animated: true });
            }}
          >
            {c.items.length === 1 ? <View style={s.dot} /> : <CountPin count={c.items.length} />}
          </SettledMarker>
        ))}
      </MapView>
      {selected && (
        <View style={s.mapCard}>
          {photoUrl(selected.thumbnail_url) ? (
            <Image source={imgSrc(photoUrl(selected.thumbnail_url)!)} style={s.mapCardImg} resizeMode="cover" />
          ) : (
            <View style={[s.mapCardImg, s.mapCardImgEmpty]}>
              <Ionicons name="image-outline" size={iconSize.l} color={kit.text3} />
            </View>
          )}
          <Press onPress={() => onPressPlace(selected.id)} outerStyle={s.grow} style={s.mapCardInfo} accessibilityLabel={`${selected.name} 상세보기`}>
            <Text style={type.t5} numberOfLines={1}>{selected.name}</Text>
            {addr ? <Text style={type.t7} numberOfLines={1}>{addr}</Text> : null}
          </Press>
          <Press onPress={() => setSelected(null)} style={s.mapCardClose} hitSlop={spacing.md} accessibilityLabel="장소 카드 닫기">
            <Ionicons name="close" size={iconSize.s} color={kit.text3} />
          </Press>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: ui.page },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  grow: { flex: 1 },
  list: { paddingTop: spacing.md, paddingBottom: rhythm.block },
  filters: { gap: rhythm.inner, marginBottom: spacing.xl },
  chips: { paddingHorizontal: kit.gutter, gap: spacing.sm },
  cityLine: { flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingHorizontal: kit.gutter, minHeight: TAP },
  sheetBack: { backgroundColor: colors.scrim },
  sheet: { backgroundColor: ui.page, borderTopLeftRadius: corner.sheet, borderTopRightRadius: corner.sheet, paddingTop: spacing.xl, paddingHorizontal: kit.gutter },
  sheetTitle: { marginBottom: rhythm.inner },
  sheetList: { maxHeight: SHEET_MAX },
  sheetRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: TAP + spacing.sm }, // 56 — 글자를 키워도 줄이 잘리지 않게 height → minHeight
  sheetPicked: { fontWeight: type.t4.fontWeight },
  count: { paddingHorizontal: kit.gutter, marginBottom: spacing.md, color: kit.text2 },
  gridRow: { paddingHorizontal: kit.gutter, gap: spacing.md, marginBottom: spacing.xl },
  cell: { flex: 1, minWidth: 0 },
  mark: { width: MARK, height: MARK, margin: spacing.sm, borderRadius: corner.full, backgroundColor: ui.ink, alignItems: "center", justifyContent: "center" },
  mapBtn: { marginHorizontal: kit.gutter, marginTop: spacing.xs },
  dot: { width: DOT, height: DOT, borderRadius: corner.small, borderCurve: "continuous", backgroundColor: ui.ink, borderWidth: DOT_RING, borderColor: ui.page },
  mapCard: {
    position: "absolute",
    bottom: kit.gutter,
    left: spacing.lg,
    right: spacing.lg,
    backgroundColor: ui.page,
    borderRadius: corner.card,
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.md,
    gap: spacing.md,
    ...floatShadow,
  },
  mapCardImg: { width: express.thumb, height: express.thumb, borderRadius: corner.thumb },
  mapCardImgEmpty: { backgroundColor: ui.tint, justifyContent: "center", alignItems: "center" },
  mapCardInfo: { gap: spacing.xs },
  mapCardClose: { padding: spacing.xs }, // 보이는 크기 24 + hitSlop 12씩 → 누를 자리 48
});
