import React from "react";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import { FadeUp, kit, Press, Section, Top, type } from "@/components/kit";
import { SearchPill } from "@/components/mix";
import type { FavoritePlace } from "@/contexts/FavoritesContext";
import { artSize, corner, iconSize, rhythm, tabular, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";

import { photoUrl, imgSrc } from "@/utils/photoUrl";
import { categoryArt } from "@/constants/categoryArt";
import CityPager, { type PagerCity } from "./components/CityPager";
import { StripBannerSlot } from "@/components/StripBanner";

export type HubTile = { key: string; label: string };

// 종류 칸 그림은 constants/categoryArt(Fluent Emoji 3D, MIT) — 2026-12-23 Ionicons 글리프에서 교체
// 저장한 곳 사진이 없을 때 글리프(사진 대신 종류 그림은 사용자가 싫다고 함, 2026-12-23)
const FAV_ICON: Record<string, keyof typeof Ionicons.glyphMap> = { attraction: "location", restaurant: "restaurant", cafe: "cafe", shopping: "bag-handle", anime: "film" };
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

// 와이어프레임 v1 규격: 도시 사진 200(CityPager), 종류 그림 48(artSize.grid), 저장한 곳 카드 120×90
const FAV_W = 120;
const FAV_PHOTO_H = 90;
// 누르는 영역 44 이상: "N ›"은 글자 줄 19 + 위아래 4 = 약 27이라 사방 10씩 넓혀 약 47(kit Press hitSlop은 숫자 하나만 받음)
const COUNT_HIT_SLOP = spacing.sm + spacing.xxs;

type Props = {
  cities: PagerCity[];
  cityIndex: number;
  active: boolean; // 화면이 보이는 중(CityPager 참고)
  onCityChange: (index: number) => void;
  tiles: HubTile[];
  favorites: FavoritePlace[];
  onSearch: () => void;
  onCity: (key: string) => void;
  onTile: (t: HubTile) => void;
  onFavorites: () => void;
  onPlace: (placeId: number) => void;
};

// 둘러보기 첫 화면 — 와이어프레임 v1「② 둘러보기 허브(L1)」. 위에서부터 1 지역(2026-12-23 한 장 → 넘기는 카드) 2 종류 3 저장한 곳, 구역 사이는 rhythm.block(24)만.
export default function SearchHubScreenView(p: Props) {
  return (
    <View style={s.screen}>
      <Top background={ui.page} />
      {/* 검색창 줄(사용자 #284 "한국 앱 같지 않다") — 국내 앱은 상단 검색창이 보이는 것 자체가 첫인상이라 Top 오른쪽 돋보기 대신
          검색창 모양 줄을 맨 위에 두고 stickyHeaderIndices로 스크롤해도 Top 바로 아래 붙어 있게. 누르면 검색 화면으로(여기서 입력하지 않음) */}
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} stickyHeaderIndices={[0]}>
        <View style={s.searchRow}>
          <SearchPill label="가고 싶은 곳, 맛집 검색" onPress={p.onSearch} />
        </View>
        {/* 1순위: 지역 고르기 — 도시 사진을 가로로 넘기고 점 인디케이터로 위치 표시. 고른 지역이 아래 종류 칸으로 이어짐 */}
        <FadeUp index={0}>
          <CityPager cities={p.cities} index={p.cityIndex} onChange={p.onCityChange} onPress={p.onCity} active={p.active} />
        </FadeUp>

        {/* 2순위: 종류 칸 4열 한 격자(설명 줄 없음) — 장소 종류와 따로 가는 화면을 같은 칸으로(와이어프레임 메모 2026-12-19) */}
        <FadeUp index={1} style={[s.gutter, { marginTop: rhythm.block }]}>
          <View style={s.tiles}>
            {rows(p.tiles).map((row, ri) => (
              <View key={ri} style={s.tileRow}>
                {row.map((c, ci) => {
                  if (!c) return <View key={`empty-${ci}`} style={s.tileCell} />;
                  return (
                    <Press key={c.key} onPress={() => p.onTile(c)} outerStyle={s.tileCell} scaleTo={0.94} accessibilityLabel={c.label}>
                      {/* 회색 칸(높이 64) 없이 그림 48 + 글자 t7 — 칸이 있으면 버튼 판처럼 보여 국내 앱(배민·NOL) 아이콘 격자와 달랐음(2026-12-24 korean-app-feel.md) */}
                      <Image source={categoryArt(c.key)} style={s.tileArt} resizeMode="contain" accessibilityIgnoresInvertColors />
                      {/* 4열이라 칸이 좁아 "코인락커·충전"(7자)이 잘릴 수 있음 → 한 줄 유지하고 글자만 조금 줄임 */}
                      <Text style={[type.t7, s.tileLabel]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{c.label}</Text>
                    </Press>
                  );
                })}
              </View>
            ))}
          </View>
        </FadeUp>

        {/* 띠배너(사용자 #284) — 종류 칸과 저장한 곳 사이 */}
        <StripBannerSlot placement="explore" style={{ marginTop: rhythm.block }} />

        {/* 3순위: 저장한 곳 — 없으면 구역째 숨김(빈 구역 금지). 오른쪽 "N ›"이 저장 목록으로 */}
        {p.favorites.length > 0 ? (
          <FadeUp index={2}>
            <Section
              title="저장한 곳"
              right={
                <Press onPress={p.onFavorites} style={s.count} hitSlop={COUNT_HIT_SLOP} accessibilityLabel="저장한 곳 더 보기">
                  <Text style={[type.t7, tabular]}>{p.favorites.length}</Text>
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
    return <Image source={imgSrc(src)} style={s.favPhoto} resizeMode="cover" onError={() => setBroken(true)} />;
  }
  return (
    <View style={[s.favPhoto, s.favEmpty]}>
      <Ionicons name={FAV_ICON[category ?? ""] ?? "location"} size={iconSize.xl} color={ui.sub} />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.page },
  scroll: { paddingBottom: rhythm.block },
  // 고정되는 줄이라 흰 바탕을 깔아 아래로 지나가는 사진·칸이 비치지 않게. 위 여백은 예전 scroll paddingTop(sm)을 옮긴 것
  searchRow: { backgroundColor: ui.page, paddingHorizontal: kit.gutter, paddingTop: spacing.sm, paddingBottom: spacing.md },
  gutter: { paddingHorizontal: kit.gutter },
  tiles: { gap: spacing.md },
  tileRow: { flexDirection: "row", gap: spacing.sm },
  tileCell: { flex: 1, alignItems: "center" },
  tileLabel: { alignSelf: "stretch", color: ui.ink, textAlign: "center", marginTop: spacing.xs },
  count: { flexDirection: "row", alignItems: "center", gap: spacing.xxs, paddingVertical: spacing.xs, paddingLeft: spacing.sm },
  favRow: { gap: spacing.md, paddingHorizontal: kit.gutter }, // 제목과의 8은 Section이 넣음
  favPhoto: { width: FAV_W, height: FAV_PHOTO_H, borderRadius: corner.thumb, backgroundColor: ui.tint },
  favEmpty: { alignItems: "center", justifyContent: "center" },
  tileArt: { width: artSize.grid, height: artSize.grid },
  favName: { color: ui.ink, marginTop: spacing.xs },
});
