import React, { useState } from "react";
import { Image, Linking, ScrollView, StyleSheet, View, FlatList, NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import MapView, { Marker } from "react-native-maps";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import { Asset, Button, FadeUp, kit, ListRow, MoreRow, PlaceAsset, Press, Top, type } from "@/components/kit";
import { CategoryBar, Hairline, MoreLink, mix, PhotoCard, SearchPill, SectionTitle, StatusCover, t, ToolButton } from "@/components/mix";
import { CATEGORY_TONE, tones } from "@/styles/tones";
import { SnapSheet } from "@/components/mix/SnapSheet";
import { corner, float, iconSize, ui } from "@/styles/foundation";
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
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: mix.gutter, paddingBottom: 8 }}>
        <SearchPill label="어디를 찾으세요?" onPress={onPressSearch} />
      </View>
      <CategoryBar items={items} value="" onChange={onPressItem} />
      {favorites.length > 0 && (
        <View style={{ marginTop: 24 }}>
          <SectionTitle
            title="저장한 곳"
            right={<MoreLink label="전체 보기" onPress={onPressFavorites} />}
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
    <StatusCover />
    </View>
  );
}

type HubProps = React.ComponentProps<typeof SearchHubMix>;

// 검색 허브 시안 "토스 강하게" — 흰 바탕, 큰 제목, 색 아이콘 6개, 도시 사진
export function SearchHubTossMix({ items, favorites, onPressItem, onPressSearch, onPressFavorites, onPressPlace, onPressCity }: HubProps) {
  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <Top background={mix.bg} />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <FadeUp index={0} style={{ paddingHorizontal: kit.gutter, gap: 16 }}>
          <Text style={type.t2}>{"어디를\n찾으세요?"}</Text>
          <SearchPill label="도시나 장소 찾기" onPress={onPressSearch} />
        </FadeUp>
        <FadeUp index={1} style={s.tools}>
          {items.map((it) => (
            <View key={it.key} style={s.toolCell}>
              <ToolButton icon={it.icon} tone={CATEGORY_TONE[it.key] ?? "blue"} label={it.label} onPress={() => onPressItem(it.key)} />
            </View>
          ))}
        </FadeUp>
        {favorites.length > 0 && (
          <FadeUp index={2} style={{ marginTop: 28 }}>
            <Text style={[type.t3, s.title]}>저장한 곳</Text>
            {favorites.slice(0, 3).map((f) => (
              <ListRow key={f.id} left={<PlaceAsset uri={f.thumbnail_url} category={f.category} size={48} />} title={f.name} onPress={() => onPressPlace(f.id)} />
            ))}
            <MoreRow label="저장한 곳 더 보기" onPress={onPressFavorites} />
          </FadeUp>
        )}
        <FadeUp index={3} style={{ marginTop: 28 }}>
          <Text style={[type.t3, s.title]}>도시로 둘러보기</Text>
          <View style={s.grid}>
            {CITIES.map((c) => (
              <PhotoCard key={c} style={s.gridItem} image={CITY_META[c].image} title={CITY_META[c].label.ko} onPress={() => onPressCity(c)} />
            ))}
          </View>
        </FadeUp>
      </ScrollView>
    </View>
  );
}

type DetailProps = React.ComponentProps<typeof DetailView>;

// 섹션: 믹스형은 구분선, 토스 강하게는 여백으로만 나눔
function Sec({ toss, children }: { toss: boolean; children: React.ReactNode }) {
  return (
    <View style={s.secPlain}>
      {toss ? <View style={{ height: 28 }} /> : <Hairline style={s.hair} />}
      {children}
    </View>
  );
}

// 사진 또는 지도가 화면 전체에 깔리고 그 위로 시트를 끌어올림. 지도는 직접 움직일 수 있음
// (예전엔 스크롤 안에 넣고 터치를 막아 둬서 지도가 안 움직이고 시트도 고정이었음 — 2026-11-05 사용자)
function DetailSheet({ p, toss }: { p: DetailProps; toss: boolean }) {
  const insets = useSafeAreaInsets();
  const { place } = p;
  const [broken, setBroken] = useState<Record<string, true>>({});
  const [index, setIndex] = useState(0);
  const [h, setH] = useState(0);
  const [w, setW] = useState(0);
  const [touchingMap, setTouchingMap] = useState(false); // 시트 안 작은 지도를 만지는 동안은 시트 스크롤을 멈춤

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
        <Spinner onRetry={p.onRetry} />
      </View>
    );
  }

  const photos = (place.images.length ? place.images : place.thumbnail_url ? [place.thumbnail_url] : []).filter((u) => !broken[u]);
  const avg = place.reviews.length ? place.reviews.reduce((a, r) => a + r.rating, 0) / place.reviews.length : null;
  const extra = place.extra;
  const title = place.name_ko || place.name;
  const meta = [avg !== null ? `★ ${avg.toFixed(1)} · 리뷰 ${place.reviews.length}` : null, extra?.label ?? (place.category ? CATEGORY_LABEL[place.category] ?? place.category : null), p.youtuberMeta ? `${p.youtuberMeta.youtuber} 추천` : null]
    .filter(Boolean)
    .join(" · ");
  const region = hasCoords(place) ? { latitude: place.latitude!, longitude: place.longitude!, latitudeDelta: 0.006, longitudeDelta: 0.006 } : undefined;
  const pin = region ? <Marker coordinate={{ latitude: region.latitude, longitude: region.longitude }} pinColor={mix.red} /> : null;
  const heroH = h * 0.6;

  return (
    <View
      style={{ flex: 1, backgroundColor: mix.bg }}
      onLayout={(e) => {
        setH(e.nativeEvent.layout.height);
        setW(e.nativeEvent.layout.width);
      }}
    >
      {h > 0 && photos.length > 0 && (
        <View style={{ height: heroH, backgroundColor: ui.tint }}>
          <FlatList
            data={photos}
            horizontal
            pagingEnabled
            keyExtractor={(u, i) => `${u}-${i}`}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e: NativeSyntheticEvent<NativeScrollEvent>) => setIndex(Math.round(e.nativeEvent.contentOffset.x / w))}
            renderItem={({ item }) => (
              <Image source={{ uri: item }} style={{ width: w, height: heroH }} resizeMode="cover" onError={() => setBroken((b) => ({ ...b, [item]: true }))} />
            )}
          />
        </View>
      )}
      {h > 0 && photos.length === 0 && region && (
        <MapView style={StyleSheet.absoluteFill} initialRegion={region} mapPadding={{ top: 0, right: 0, left: 0, bottom: Math.round(h * 0.45) }} toolbarEnabled={false}>
          {pin}
        </MapView>
      )}
      <View style={[s.floatRow, { top: insets.top + 8 }]} pointerEvents="box-none">
        <RoundBtn icon="chevron-back" label="뒤로" onPress={p.onBack} />
        <View style={{ flexDirection: "row", gap: 8 }}>
          {photos.length > 1 && (
            <View style={s.counter}>
              <Text style={s.counterText}>{index + 1} / {photos.length}</Text>
            </View>
          )}
          <RoundBtn icon="share-outline" label="공유" onPress={() => sharePlace(place)} />
          {p.onToggleFavorite && (
            <RoundBtn icon={p.favorited ? "heart" : "heart-outline"} color={p.favorited ? mix.red : mix.ink} label="저장" onPress={p.onToggleFavorite} />
          )}
        </View>
      </View>

      {h > 0 && (
        <SnapSheet
          h={h}
          header={
            <View style={s.head}>
              <Text style={toss ? type.t2 : t.title}>{title}</Text>
              {meta ? <Text style={[t.sub, { marginTop: 4 }]}>{meta}</Text> : null}
            </View>
          }
        >
          {/* 내려간 시트의 아랫부분은 화면 밖이라, 그만큼 더 스크롤되게 여백을 둠 */}
          <ScrollView style={{ flex: 1 }} scrollEnabled={!touchingMap} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: h * 0.4 + 96 }}>
            {place.description || p.youtuberMeta?.ratingNote ? (
              <Sec toss={toss}>
                {place.description ? <Text style={t.body}>{place.description}</Text> : null}
                {p.youtuberMeta?.ratingNote ? <Text style={[t.body, { marginTop: 8 }]}>{p.youtuberMeta.ratingNote}</Text> : null}
              </Sec>
            ) : null}

            {place.address || (region && photos.length > 0) ? (
              <Sec toss={toss}>
                {region && photos.length > 0 && (
                  <View style={s.mapBox} onTouchStart={() => setTouchingMap(true)} onTouchEnd={() => setTouchingMap(false)} onTouchCancel={() => setTouchingMap(false)}>
                    <MapView style={{ flex: 1 }} region={region} toolbarEnabled={false}>
                      {pin}
                    </MapView>
                  </View>
                )}
                {place.address ? (
                  <Press onPress={() => copyAddress(place)} style={s.addr} accessibilityLabel="주소 복사">
                    {toss ? <Asset icon="location" color={tones.blue.fg} /> : <Ionicons name="location-outline" size={iconSize.m} color={mix.ink} />}
                    <Text style={[t.sub, { flex: 1, color: mix.ink }]}>{place.address}</Text>
                    <Ionicons name="copy-outline" size={iconSize.s} color={mix.sub} />
                  </Press>
                ) : null}
              </Sec>
            ) : null}

            {extra?.info?.length ? (
              <Sec toss={toss}>
                <View style={{ gap: 14 }}>
                  {extra.info.map((row) => (
                    <View key={row.label} style={{ gap: 2 }}>
                      <Text style={t.sub}>{row.label}</Text>
                      <Text style={t.body}>{row.value}</Text>
                    </View>
                  ))}
                </View>
              </Sec>
            ) : null}

            {/* 공개 자료로 모은 정보라 실시간 상태가 아님 — 좌표 기준·확인일·출처를 숨기지 않음 */}
            {extra ? (
              <Sec toss={toss}>
                <View style={{ gap: 4 }}>
                  {extra.coordinate_note ? <Text style={t.sub}>지도 위치: {extra.coordinate_note}</Text> : null}
                  {extra.status ? <Text style={t.sub}>{extra.status}</Text> : null}
                  {extra.checked_on ? <Text style={t.sub}>{extra.checked_on} 확인. 현장 상황은 다를 수 있어요.</Text> : null}
                  {extra.sources?.[0] ? (
                    <Press onPress={() => Linking.openURL(extra.sources![0])} style={s.addr} accessibilityLabel="출처 보기">
                      <Text style={[t.sub, { color: mix.ink }]}>출처 보기</Text>
                      <Ionicons name="open-outline" size={iconSize.s} color={mix.ink} />
                    </Press>
                  ) : null}
                </View>
              </Sec>
            ) : null}

            {p.onPressWriteReview && (
              <Sec toss={toss}>
                <Text style={[t.section, { marginBottom: 12 }]}>{avg !== null ? `★ ${avg.toFixed(1)} · 리뷰 ${place.reviews.length}` : "리뷰"}</Text>
                <View style={{ gap: 8 }}>
                  {place.reviews.map((r) => (
                    <ReviewCard key={r.id} review={r} isMine={!!p.currentUserId && String(r.user_id) === String(p.currentUserId)} onDelete={p.onDeleteReview} onReport={p.onReportReview} onEdit={p.onEditReview} />
                  ))}
                </View>
                {!p.hasMyReview && <Button variant="line" label="리뷰 쓰기" onPress={p.onPressWriteReview} style={{ marginTop: 16 }} />}
              </Sec>
            )}
          </ScrollView>
        </SnapSheet>
      )}

      {toss ? (
        <View style={s.tossBar}>
          <Button label="길찾기" onPress={() => openDirections(place)} />
        </View>
      ) : (
        <View style={s.bar}>
          <View style={{ flex: 1 }}>
            <Text style={t.name} numberOfLines={1}>{title}</Text>
            {place.address ? <Text style={t.sub} numberOfLines={1}>{place.address}</Text> : null}
          </View>
          <Button label="길찾기" onPress={() => openDirections(place)} style={{ paddingHorizontal: 28 }} />
        </View>
      )}
    </View>
  );
}

export function DetailViewMix(p: DetailProps) {
  return <DetailSheet p={p} toss={false} />;
}

export function DetailViewTossMix(p: DetailProps) {
  return <DetailSheet p={p} toss />;
}

function RoundBtn({ icon, label, onPress, color = mix.ink }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; color?: string }) {
  return (
    <Press onPress={onPress} style={s.round} accessibilityLabel={label} scaleTo={0.9}>
      <Ionicons name={icon} size={iconSize.m} color={color} />
    </Press>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: mix.bg },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 16, paddingHorizontal: mix.gutter },
  gridItem: { width: "47%", flexGrow: 1 },
  tools: { flexDirection: "row", flexWrap: "wrap", paddingTop: 24, paddingHorizontal: 12, rowGap: 20 },
  title: { paddingHorizontal: mix.gutter, marginBottom: 8 },
  toolCell: { width: "33.33%", flexDirection: "row" },
  head: { paddingHorizontal: mix.gutter, paddingBottom: 12 },
  secPlain: { paddingHorizontal: mix.gutter },
  counter: { paddingHorizontal: 12, height: 40, borderRadius: corner.full, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center" },
  counterText: { ...t.cap, color: "#FFFFFF" },
  floatRow: { position: "absolute", left: 16, right: 16, flexDirection: "row", justifyContent: "space-between" },
  round: { width: 40, height: 40, borderRadius: corner.full, backgroundColor: mix.bg, alignItems: "center", justifyContent: "center", ...float },
  hair: { marginVertical: 20 },
  mapBox: { height: 180, borderRadius: corner.control, overflow: "hidden", marginBottom: 8 },
  addr: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  tossBar: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: mix.gutter, paddingVertical: 12, backgroundColor: mix.bg },
  bar: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: mix.gutter, paddingVertical: 10, backgroundColor: mix.bg, borderTopWidth: 1, borderTopColor: mix.line },
});
