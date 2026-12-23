import React from "react";
import { Image, ImageSourcePropType, ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import { FadeUp, IconBtn, kit, Press, Section, Top, type } from "@/components/kit";
import type { FavoritePlace } from "@/contexts/FavoritesContext";
import { colors } from "@/styles/colors";
import { corner, iconSize, rhythm, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";
import { tones, CATEGORY_TONE } from "@/styles/tones";
import { photoUrl } from "@/utils/photoUrl";

export type HubTile = { key: string; label: string };

// 종류 칸 아이콘 — 지도·목록의 장소 종류 아이콘과 같은 글리프(색은 CATEGORY_TONE)
const CATEGORY_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  attraction: "location",
  restaurant: "restaurant",
  cafe: "cafe",
  shopping: "bag-handle",
  anime: "film",
  facility: "briefcase",
  conbini: "storefront",
};
// 한 줄 4칸 — 8개가 4×2, 7개면 4+3. 마지막 줄은 빈 칸(null)으로 채워 위 줄과 칸 너비를 맞춤
// (flexWrap+% 너비는 칸 사이 간격(px)과 섞이면 오차가 나서 줄 단위 flex:1로)
const COLS = 4;
function rows<T>(items: T[]): (T | null)[][] {
  const out: (T | null)[][] = [];
  for (let i = 0; i < items.length; i += COLS) {
    const row: (T | null)[] = items.slice(i, i + COLS);
    while (row.length < COLS) row.push(null);
    out.push(row);
  }
  return out;
}

// 와이어프레임 v1 규격(값은 전부 토큰에서): 도시 사진 200, 종류 칸 64, 저장한 곳 카드 120×90
const CITY_H = 200;
const TILE_H = 64;
const FAV_W = 120;
const FAV_PHOTO_H = 90;

type Props = {
  cityName: string;
  cityImage: ImageSourcePropType;
  tripDates: string | null;
  tiles: HubTile[];
  favorites: FavoritePlace[];
  onSearch: () => void;
  onCity: () => void;
  onTile: (t: HubTile) => void;
  onFavorites: () => void;
  onPlace: (placeId: number) => void;
};

// 둘러보기 첫 화면 — 와이어프레임 v1「② 둘러보기 허브(L1)」. 위에서부터 1 내 도시 2 종류 3 저장한 곳, 구역 사이는 rhythm.block(32)만.
export default function SearchHubScreenView(p: Props) {
  return (
    <View style={s.screen}>
      <Top background={ui.page} right={<IconBtn icon="search-outline" label="장소 찾기" onPress={p.onSearch} />} />
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        {/* 1순위: 내 도시 — 사진 위 이름(t2)과 여행 날짜. 날짜는 여행이 있을 때만 */}
        <FadeUp index={0} style={s.gutter}>
          <Press onPress={p.onCity} scaleTo={0.98} accessibilityLabel={`${p.cityName} 둘러보기`} style={s.city}>
            <Image source={p.cityImage} style={s.fill} resizeMode="cover" />
            <View style={s.scrim} />
            <View style={s.cityText}>
              <Text style={[type.t2, s.onPhoto]} numberOfLines={1}>{p.cityName}</Text>
              {p.tripDates ? <Text style={[type.t7, s.onPhoto, s.num]}>{p.tripDates}</Text> : null}
            </View>
          </Press>
        </FadeUp>

        {/* 2순위: 종류 칸 4열 한 격자(설명 줄 없음) — 장소 종류와 따로 가는 화면을 같은 칸으로(와이어프레임 메모 2026-12-19) */}
        <FadeUp index={1} style={[s.gutter, { marginTop: rhythm.block }]}>
          <View style={s.tiles}>
            {rows(p.tiles).map((row, ri) => (
              <View key={ri} style={s.tileRow}>
                {row.map((c, ci) => {
                  if (!c) return <View key={`empty-${ci}`} style={s.tileCell} />;
                  const tone = tones[CATEGORY_TONE[c.key] ?? "blue"];
                  return (
                    <Press key={c.key} onPress={() => p.onTile(c)} outerStyle={s.tileCell} scaleTo={0.94} accessibilityLabel={c.label}>
                      <View style={s.tileBox}>
                        <Ionicons name={CATEGORY_ICON[c.key] ?? "location"} size={iconSize.l} color={tone.fg} />
                      </View>
                      {/* 4열이라 칸이 좁아 "코인락커·충전"(7자)이 잘릴 수 있음 → 한 줄 유지하고 글자만 조금 줄임 */}
                      <Text style={[type.t6, s.tileLabel]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{c.label}</Text>
                    </Press>
                  );
                })}
              </View>
            ))}
          </View>
        </FadeUp>

        {/* 3순위: 저장한 곳 — 없으면 구역째 숨김(빈 구역 금지). 오른쪽 "N ›"이 저장 목록으로 */}
        {p.favorites.length > 0 ? (
          <FadeUp index={2}>
            <Section
              title="저장한 곳"
              right={
                <Press onPress={p.onFavorites} style={s.count} accessibilityLabel="저장한 곳 더 보기">
                  <Text style={[type.t7, s.num]}>{p.favorites.length}</Text>
                  <Ionicons name="chevron-forward" size={iconSize.s} color={kit.text3} />
                </Press>
              }
            >
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.favRow}>
                {p.favorites.slice(0, 10).map((f) => (
                  <Press key={f.id} onPress={() => p.onPlace(f.id)} outerStyle={{ width: FAV_W }} scaleTo={0.97} accessibilityLabel={f.name}>
                    <FavPhoto uri={f.thumbnail_url} category={f.category} />
                    <Text style={[type.t6, s.favName]} numberOfLines={1}>{f.name}</Text>
                  </Press>
                ))}
              </ScrollView>
            </Section>
          </FadeUp>
        ) : null}
      </ScrollView>
    </View>
  );
}

// 저장한 곳 사진 — 사진이 없거나 깨지면 회색 칸 + 종류 색 아이콘(kit PlaceAsset과 같은 규칙인데 정사각이 아니라 120×90이라 따로)
function FavPhoto({ uri, category }: { uri?: string | null; category?: string | null }) {
  const [broken, setBroken] = React.useState(false);
  // 더미 주소(dummy.image)·http는 사진 없음으로 — 에뮬레이터에선 onError가 늦어 회색 칸으로 남았음(홈 PhotoTile과 같은 처리)
  const src = photoUrl(uri);
  if (src && !broken) {
    return <Image source={{ uri: src }} style={s.favPhoto} resizeMode="cover" onError={() => setBroken(true)} />;
  }
  return (
    <View style={[s.favPhoto, s.favEmpty]}>
      <Ionicons name={CATEGORY_ICON[category ?? ""] ?? "location"} size={iconSize.xl} color={tones[CATEGORY_TONE[category ?? ""] ?? "blue"].fg} />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.page },
  scroll: { paddingTop: spacing.sm, paddingBottom: rhythm.block },
  gutter: { paddingHorizontal: kit.gutter },
  // 사진 큰 카드는 corner.card(lg 20) — 와이어프레임 16은 토큰 단계에 없어 가장 가까운 카드 모서리로
  city: { height: CITY_H, borderRadius: corner.card, overflow: "hidden", backgroundColor: ui.tint, justifyContent: "flex-end" },
  fill: { ...StyleSheet.absoluteFillObject, width: "100%", height: "100%" },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.scrim },
  cityText: { padding: spacing.lg, gap: spacing.xxs },
  onPhoto: { color: colors.textInverse },
  num: { fontVariant: ["tabular-nums"] },
  tiles: { gap: spacing.md },
  tileRow: { flexDirection: "row", gap: spacing.sm },
  tileCell: { flex: 1 },
  tileBox: { height: TILE_H, borderRadius: corner.control, backgroundColor: ui.tint, alignItems: "center", justifyContent: "center" },
  tileLabel: { color: ui.ink, textAlign: "center", marginTop: spacing.xs },
  count: { flexDirection: "row", alignItems: "center", gap: spacing.xxs, paddingVertical: spacing.xs, paddingLeft: spacing.sm },
  favRow: { gap: spacing.md, paddingHorizontal: kit.gutter }, // 제목과의 8은 Section이 넣음
  favPhoto: { width: FAV_W, height: FAV_PHOTO_H, borderRadius: corner.thumb, backgroundColor: ui.tint },
  favEmpty: { alignItems: "center", justifyContent: "center" },
  favName: { color: ui.ink, marginTop: spacing.xs },
});
