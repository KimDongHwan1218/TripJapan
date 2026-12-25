import React, { RefObject, memo, useCallback, useMemo, useState } from "react";
import { FlatList, Image, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import MapView, { Region } from "react-native-maps";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import { BackButton, Chip, IconBtn, PlaceAsset, Press, SubTop } from "@/components/kit";
import { mix } from "@/components/mix";
import { SnapSheet } from "@/components/mix/SnapSheet";
import { SearchField } from "@/components/mix/SearchField";
import SaveButton from "@/components/SaveButton";
import { CountPin, SettledMarker } from "@/components/NumberMarker";
import { clusterPoints, type Cluster } from "@/domain/mapCluster";
import { distanceKm, formatKm } from "@/domain/geo";
import { MAP_STYLE } from "@/config/mapStyle";
import { corner, fine, float, iconSize, medium, rhythm, tabular, text, ui } from "@/styles/foundation";
import { radius } from "@/styles/radius";
import { colors } from "@/styles/colors";
import type { Place } from "./hooks/usePlaces";
import { photoUrl, imgSrc } from "@/utils/photoUrl";
import { HotpepperCredit } from "@/components/HotpepperCredit";
import { formatCount, formatRating, placeBadgeLabels } from "@/utils/format";
import { spacing } from "@/styles/spacing";
import EmptyState from "@/components/ui/EmptyState";
import { sortLabel, type PlaceSort } from "@/domain/placeSort";
import { koreanOnly } from "@/utils/korean";

// 검색 지도 화면 — 지도가 화면 전체, 위에 검색·카테고리, 아래 사진 시트(SnapSheet). 핀을 누르면 시트가 내려가고 미리보기 카드.
// 시안: 아티팩트 3차 "검색 — 지도 + 사진 시트", "검색 — 핀 누름"
export const CATS = [
  { key: "attraction", label: "관광" },
  { key: "restaurant", label: "맛집" },
  { key: "cafe", label: "카페" },
  { key: "shopping", label: "쇼핑" },
];
const ANCHOR = { x: 0.5, y: 0.5 };
// "이 지역 다시 찾기" 알약은 높이 36(지도 위 좁은 자리) — 누르는 영역만 사방 4씩 늘려 44
const REDO_SLOP = spacing.xs;
type Pt = Place & { latitude: number; longitude: number };

type Me = { latitude: number; longitude: number } | null;
// 보이는 이름 — name_ko가 깨져 일본어가 섞인 곳(1,215건, DESIGN.md '일본어 금지')은 원래 이름이 한국어면 그쪽을 씀.
// 둘 다 일본어면 이름을 숨길 수는 없어 그대로 둠(DB 원인, 미처리)
const shownName = (x: Place) => koreanOnly(x.name_ko) ?? koreanOnly(x.name) ?? (x.name_ko || x.name);
// 거리 "350m" / "54km"(300km 넘으면 생략) — 와이어프레임 ③ 메타 끝자리
function reach(me: Me, p: Place) {
  if (!me || p.latitude == null || p.longitude == null) return null;
  const km = distanceKm(me, { latitude: p.latitude, longitude: p.longitude });
  return km > 300 ? null : formatKm(km);
}
// 메타 한 줄 "★4.5 (128) · 350m"(와이어프레임 ③, 2026-12-17 → 사용자 #284 배민·여기어때식 숫자 묶음) — 없는 값은 빼고, ★값만 진하게.
// 종류 이름은 뺌 — 목록이 이미 한 종류(제목·칩 '관광')라 줄마다 '관광'이 또 붙었음(39회차 CI 50160088171)
// 예전엔 목록 응답에 avg_rating이 없어 평판이 아예 안 보였음. 별점 없이 리뷰만 있으면 "리뷰 N"
// 영업 중 여부는 목록 응답에 없어(서버 /places는 opening_hours를 안 내려줌) 쓰지 않음
function Meta({ p, me }: { p: Place; me: Me }) {
  const n = p.review_count ?? 0;
  const star = formatRating(p.avg_rating, n);
  const rest = [!star && n > 0 ? `리뷰 ${formatCount(n)}` : null, reach(me, p)].filter(Boolean).join(" · ");
  if (!star && !rest) return null;
  return (
    <Text style={[text.t7, tabular]} numberOfLines={1}>
      {star ? <Text style={[s.star, tabular]}>{star}</Text> : null}
      {star && rest ? " · " : ""}
      {rest}
    </Text>
  );
}

// 딱지(유튜버 PICK·인기) — 서버 badges가 있을 때만. NEW는 목록 응답에 등록일이 없어 안 씀
function Badges({ p }: { p: Place }) {
  const labels = placeBadgeLabels(p.badges);
  if (!labels.length) return null;
  return (
    <View style={s.badges}>
      {labels.map((l) => (
        <View key={l} style={s.badge}>
          <Text style={s.badgeText}>{l}</Text>
        </View>
      ))}
    </View>
  );
}

type Props = {
  mapRef: RefObject<MapView | null>;
  initialRegion: Region;
  region: Region;
  places: Place[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  me: { latitude: number; longitude: number } | null;
  cat: string;
  input: string;
  autoFocus: boolean;
  /** 들어온 값(종류·검색어·도시)이 바뀌면 달라지는 키 — 같은 화면이 새 값으로 다시 쓰일 때 검색창 펼침을 새로 정함 */
  paramsKey: string;
  /** 검색창을 펼친 채로 시작할지(검색으로 들어왔거나 검색어를 들고 옴) */
  openSearch: boolean;
  headline: string;
  // 들어온 타일 이름("맛집") — 위 SubTop 제목
  title: string;
  showRedo: boolean;
  selected: string | null;
  onBack: () => void;
  // 내 여행 일정 장소(좌표 있는 것) — 둘러보기 지도에서 "내 일정 근처"를 보게(정보 구조 A, docs/research/ia-pages.md '둘러보기+일정')
  myPlan?: { id: number; latitude: number; longitude: number; day: number }[];
  onChangeInput: (v: string) => void;
  onSubmit: () => void;
  onSelectCat: (key: string) => void;
  onRegionChange: (r: Region) => void;
  onRedo: () => void;
  onSelect: (key: string | null) => void;
  onOpen: (p: Place) => void;
  // 정렬 칩("추천순 ▾") — 고를 수 있는 것만(내 위치가 없거나 멀면 거리순 없음, domain/placeSort.ts)
  sort: PlaceSort;
  sortOptions: { key: PlaceSort; label: string }[];
  onSort: (k: PlaceSort) => void;
};

// 정렬 고르기 시트 — 둘러보기 즐겨찾기 도시 시트와 같은 모양(아래에서 올라옴, 고른 것에 체크)
function SortSheet({ visible, items, value, onPick, onClose }: { visible: boolean; items: Props["sortOptions"]; value: PlaceSort; onPick: (k: PlaceSort) => void; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={[s.grow, s.sheetBack]} accessibilityLabel="닫기" />
      <View style={[s.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
        <Text style={[text.t4, s.sheetTitle]}>정렬</Text>
        {items.map((x) => (
          <Press key={x.key} onPress={() => onPick(x.key)} style={s.sheetRow} selected={x.key === value} accessibilityLabel={x.label}>
            <Text style={[text.t5, { fontWeight: x.key === value ? text.t1.fontWeight : medium.fontWeight }]}>{x.label}</Text>
            {x.key === value ? <Ionicons name="checkmark" size={iconSize.m} color={ui.ink} /> : null}
          </Press>
        ))}
      </View>
    </Modal>
  );
}

// 시트 목록 한 칸 — 이름은 2줄까지(1줄 말줄임은 긴 시설·호텔 이름이 잘림, 2026-11-26 마디아 영상)
// memo: 지도를 끌 때마다(onRegionChangeComplete → region state) 화면이 다시 그려지는데, 예전엔 시트 카드 전부가
// 같이 다시 그려져 저사양 폰에서 지도 끌기가 버벅였음(2026-12-02 코드 리뷰 검색 5번) → 장소·내 위치·onOpen이 같으면 건너뜀
// 사용자 #284(2026-12-24): 사진 150 높이 카드는 한 화면에 1.5곳만 보여 "서양 미니멀 번역 앱" 같았음
// → 배민·여기어때처럼 왼쪽 작은 정사각 사진 + 오른쪽 이름·숫자·딱지 한 줄 카드. 한 화면에 4~5곳.
// 사진 없는 곳(13만 곳 대부분)은 회색 네모 자리표시 없이 글자만(같은 순서)
const PlaceCard = memo(function PlaceCard({ p, me, onOpen }: { p: Place; me: Me; onOpen: (p: Place) => void }) {
  const name = shownName(p);
  const onPress = () => onOpen(p);
  const img = photoUrl(p.thumbnail_url); // 더미 주소(dummy.image)는 사진 없음 — 회색 큰 칸이 됐음
  return (
    <Press onPress={onPress} style={img ? s.card : s.rowItem} scaleTo={0.98} accessibilityLabel={name} testID="place-card">
      {img ? <Image source={imgSrc(img)} style={s.cardImg} resizeMode="cover" /> : null}
      <View style={s.cardBody}>
        <View style={s.cardRow}>
          <Text style={[text.t5, { flex: 1 }]} numberOfLines={2}>{name}</Text>
          {img && typeof p.id === "number" ? <SaveButton place={{ id: p.id, name, address: p.address, thumbnail_url: p.thumbnail_url, latitude: p.latitude ?? null, longitude: p.longitude ?? null, category: p.category }} /> : null}
        </View>
        <Meta p={p} me={me} />
        <Badges p={p} />
      </View>
    </Press>
  );
});

export default function CategoryScreenView(p: Props) {
  const insets = useSafeAreaInsets();
  const [h, setH] = useState(0);
  // 검색은 제목 줄 오른쪽 돋보기로 펼침(와이어프레임 ③ 위 줄은 뒤로 + 제목). 검색어를 들고 왔거나 검색으로 들어오면 처음부터 펼침
  const [searching, setSearching] = useState(p.openSearch);
  const [sortOpen, setSortOpen] = useState(false);
  // 이 화면이 스택에 있는 채로 홈 '더보기'가 새 종류로 다시 쓰면(container의 paramsKey 처리) 검색어는 비워지는데
  // 펼친 검색창은 그대로라, 제목('카페') 대신 빈 검색칸이 남았음(29차 버그 찾기) → 들어온 값이 바뀌면 다시 정함
  const [seenKey, setSeenKey] = useState(p.paramsKey);
  if (seenKey !== p.paramsKey) {
    setSeenKey(p.paramsKey);
    setSearching(p.openSearch);
  }
  const key = useCallback((x: Place) => String(x.id), []);
  const { me, onOpen } = p;
  const renderItem = useCallback(({ item }: { item: Place }) => <PlaceCard p={item} me={me} onOpen={onOpen} />, [me, onOpen]);
  const listPad = useMemo(() => ({ paddingHorizontal: ui.gutter, paddingBottom: h * 0.4 + rhythm.chapter, gap: spacing.md }), [h]);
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
          mapPadding={{ top: insets.top + 56, right: 0, left: 0, bottom: Math.round(h * 0.45) }}
          toolbarEnabled={false}
          showsUserLocation
          showsMyLocationButton={false}
          onRegionChangeComplete={p.onRegionChange}
          // 안드로이드는 핀을 눌러도 지도 onPress가 action=marker-press로 같이 옴 — 그때 선택을 지우면 카드가 안 뜸
          onPress={(e) => {
            if (e.nativeEvent.action !== "marker-press") p.onSelect(null);
          }}
        >
          {/* 내 일정 장소: 'N일' 검은 딱지 — 찾는 장소(회색 점, 고른 것만 빨강)와 구분, 눌러도 아무것도 안 함(구글 흰 말풍선은 2026-11-26 사용자가 뺌) */}
          {(p.myPlan ?? []).map((m) => (
            <SettledMarker key={`plan-${m.id}`} changeKey={m.day} coordinate={{ latitude: m.latitude, longitude: m.longitude }} anchor={ANCHOR} tappable={false} zIndex={-1}>
              <View style={s.plan}>
                <Text style={s.planText}>{m.day}일</Text>
              </View>
            </SettledMarker>
          ))}
          {clusters.map((c) => {
            const on = !!sel && c.items.some((x) => key(x) === key(sel));
            return (
              <SettledMarker key={c.key} changeKey={`${c.items.length}:${on}`} coordinate={{ latitude: c.latitude, longitude: c.longitude }} anchor={ANCHOR} onPress={() => pressCluster(c)}>
                {c.items.length > 1 ? <CountPin count={c.items.length} color={on ? ui.red : colors.neutral500} /> : <View style={[s.pin, on && s.pinOn]} />}
              </SettledMarker>
            );
          })}
        </MapView>
      )}

      {/* 위: 다른 하위 화면과 같은 SubTop(뒤로 + 타일 이름 + 돋보기), 그 아래 종류 칩.
          예전엔 흰 알약 안에 제목이 있어 검색창처럼 보였음(와이어프레임 ③, 2026-12-17) → 페이지 색 바 위에 평범한 제목 */}
      <View style={s.top} pointerEvents="box-none">
        {searching ? (
          <View style={[s.searchBar, { paddingTop: insets.top, height: 56 + insets.top }]}>
            <BackButton onPress={p.onBack} />
            <SearchField style={s.search} autoFocus={p.autoFocus || !p.input} placeholder="이 지역에서 찾기" value={p.input} onChangeText={p.onChangeInput} onSubmit={p.onSubmit} />
          </View>
        ) : (
          <SubTop onBack={p.onBack} title={p.title} background={ui.page} right={<IconBtn icon="search" label="이 지역에서 찾기" onPress={() => setSearching(true)} />} />
        )}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} keyboardShouldPersistTaps="handled">
          {/* 정렬 칩은 칩 줄 맨 앞(국내 목록 앱처럼 "추천순 ▾" + 걸러 보기 칩을 한 줄에, korean-app-feel.md 칩 필터) */}
          <View style={s.chipBg}>
            <Chip label={sortLabel(p.sort)} caret on={p.sort !== "recommended"} onPress={() => setSortOpen(true)} a11yLabel={`정렬 ${sortLabel(p.sort)}, 바꾸기`} />
          </View>
          {CATS.map((c) => (
            <View key={c.key} style={s.chipBg}>
              <Chip size="s" label={c.label} on={p.cat === c.key} onPress={() => p.onSelectCat(c.key)} />
            </View>
          ))}
        </ScrollView>
        {p.showRedo ? (
          <Press onPress={p.onRedo} style={s.redo} scaleTo={0.95} hitSlop={REDO_SLOP} accessibilityLabel="이 지역 다시 찾기">
            <Ionicons name="refresh" size={iconSize.s} color={colors.textWhite} />
            <Text style={[text.t7, { color: colors.textWhite, fontWeight: text.t5.fontWeight }]}>이 지역 다시 찾기</Text>
          </Press>
        ) : null}
      </View>

      {h > 0 && (
        <SnapSheet h={h} level={sel ? 2 : 1} header={<Text style={[text.t8, tabular, s.headline]} numberOfLines={1}>{p.headline}</Text>}>
          {p.loading && !p.places.length ? (
            <Spinner />
          ) : (
            <FlatList
              data={p.places}
              keyExtractor={key}
              renderItem={renderItem}
              contentContainerStyle={listPad}
              ListEmptyComponent={p.error ? <EmptyState compact title="불러오지 못했어요" description="잠시 후 다시 시도해 주세요" actionLabel="다시 시도" onAction={p.onRetry} /> : <EmptyState compact icon="map-outline" title="이 지역엔 찾는 곳이 없어요" description="지도를 옮겨 보세요" />}
              showsVerticalScrollIndicator={false}
              initialNumToRender={6}
              // 핫페퍼 사진이 하나라도 있으면 목록 끝에 출처(약관: 画像提供 명기 + Powered by 표시)
              ListFooterComponent={p.places.some((x) => (x as { photo_credit?: { text?: string } }).photo_credit?.text) ? <HotpepperCredit /> : null}
            />
          )}
        </SnapSheet>
      )}
      {/* 핀을 누르면: 시트는 내려가고 지도 위에 미리보기 카드. 시트(elevation 12)보다 뒤에 그려야 안 가려짐 */}
      {sel && h > 0 ? (
        <Press onPress={() => p.onOpen(sel)} outerStyle={[s.previewAt, { bottom: Math.round(h * 0.16) + spacing.md }]} style={s.preview} scaleTo={0.98} accessibilityLabel={`${shownName(sel)} 보기`}>
          {photoUrl(sel.thumbnail_url) ? <Image source={imgSrc(photoUrl(sel.thumbnail_url)!)} style={s.previewImg} resizeMode="cover" /> : <View style={[s.previewImg, s.previewEmpty]}><PlaceAsset category={sel.category} size={48} /></View>}
          <View style={s.previewBody}>
            <Text style={text.t5} numberOfLines={2}>{shownName(sel)}</Text>
            <Meta p={sel} me={p.me} />
          </View>
        </Press>
      ) : null}
      <SortSheet
        visible={sortOpen}
        items={p.sortOptions}
        value={p.sort}
        onClose={() => setSortOpen(false)}
        onPick={(k) => {
          setSortOpen(false);
          p.onSort(k);
        }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  top: { position: "absolute", top: 0, left: 0, right: 0, gap: spacing.sm },
  // 검색을 펼쳤을 때도 SubTop과 같은 높이·색(제목 자리에 검색창만 들어옴)
  searchBar: { flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingLeft: spacing.sm, paddingRight: spacing.lg, backgroundColor: ui.page },
  search: { flex: 1 },
  chips: { gap: spacing.xs, paddingHorizontal: spacing.lg },
  chipBg: { borderRadius: corner.full, backgroundColor: ui.page, ...float },
  redo: { alignSelf: "center", flexDirection: "row", alignItems: "center", gap: spacing.xs, height: 36, paddingHorizontal: spacing.md, borderRadius: corner.full, backgroundColor: ui.ink, ...float },
  // 일정 딱지·핀 지름(20·16·22)은 지도 표시 크기라 토큰 없이 둠(모서리만 full로 동그랗게)
  plan: { paddingHorizontal: spacing.xxs, minWidth: 28, height: 20, borderRadius: corner.full, backgroundColor: ui.ink, borderWidth: 2, borderColor: colors.surface, alignItems: "center", justifyContent: "center" },
  planText: { ...fine.note, fontWeight: text.t1.fontWeight, color: colors.textWhite },
  // 핀은 기본 회색, 고른 것만 빨강(와이어프레임 ③ — 빨강은 선택된 핀·현재 위치에만)
  pin: { width: 16, height: 16, borderRadius: corner.full, backgroundColor: colors.neutral500, borderWidth: 2, borderColor: colors.surface },
  pinOn: { width: 22, height: 22, borderRadius: corner.full, backgroundColor: ui.red },
  headline: { paddingHorizontal: ui.gutter, paddingBottom: spacing.sm },
  // 숫자(★4.3 (128))는 굵게 — 한눈에 비교하는 값이라(사용자 #284)
  star: { color: ui.ink, fontWeight: text.t1.fontWeight },
  // 왼쪽 정사각 사진 — 예전 가로 꽉 찬 150 높이에서 줄임(사용자 #284). 모서리는 썸네일 규칙(corner.control)
  card: { flexDirection: "row", gap: spacing.md, alignItems: "flex-start" },
  // 사진 88은 줄 두세 개(이름 2줄+숫자+딱지) 높이에 맞춘 값 — express.thumb(64)로 줄이면 카드 모양이 달라져 그대로
  cardImg: { width: 88, height: 88, borderRadius: corner.control, backgroundColor: ui.tint },
  cardBody: { flex: 1, gap: spacing.xxs },
  cardRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.xs },
  rowItem: { paddingVertical: spacing.xxs },
  badges: { flexDirection: "row", gap: spacing.xs, marginTop: spacing.xxs },
  // 딱지는 11 허용(DESIGN.md '11은 배지·딱지만'), 연한 빨강 면 + 빨강 글자 — 채운 빨강은 버튼 강조라 피함(D2)
  badge: { paddingHorizontal: spacing.xs + spacing.xxs, paddingVertical: 1, borderRadius: corner.full, backgroundColor: colors.primarySoft },
  badgeText: { ...fine.note, fontWeight: text.t1.fontWeight, color: ui.red },
  // Press는 위치를 outerStyle로 — style(안쪽 상자)에 absolute를 주면 높이 0인 바깥 상자 기준이 돼 화면 밖으로 감
  previewAt: { position: "absolute", left: spacing.lg, right: spacing.lg, zIndex: 3, elevation: 16 },
  preview: { flexDirection: "row", borderRadius: corner.card, backgroundColor: ui.page, overflow: "hidden", ...float, zIndex: 3, elevation: 16 },
  previewImg: { width: 112, height: 112 },
  // 안쪽 여백 14 → 12(spacing.md, ±2)
  previewBody: { flex: 1, gap: spacing.xs, padding: spacing.md },
  grow: { flex: 1 },
  sheetBack: { backgroundColor: colors.scrim },
  sheet: { backgroundColor: ui.page, borderTopLeftRadius: corner.sheet, borderTopRightRadius: corner.sheet, paddingTop: spacing.xl, paddingHorizontal: ui.gutter },
  sheetTitle: { marginBottom: spacing.sm },
  sheetRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", height: 56 },
  previewEmpty: { alignItems: "center", justifyContent: "center", backgroundColor: ui.tint },
});
