import React, { useEffect, useRef, useState } from "react";
import { Image, Linking, ScrollView, StyleSheet, View, FlatList, NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import MapView, { Marker, Polyline } from "react-native-maps";
import { formatKm } from "@/domain/geo";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import { Asset, Button, Press, type } from "@/components/kit";
import { mix, t } from "@/components/mix";
import { tones } from "@/styles/tones";
import { SnapSheet } from "@/components/mix/SnapSheet";
import { corner, float, iconSize, ui } from "@/styles/foundation";
import { ReviewCard, CATEGORY_LABEL } from "./components/ReviewCard";
import type { PlaceDetail, Review, YoutuberMeta } from "./hooks/usePlaceDetail";
import { MAP_STYLE } from "@/config/mapStyle";
import { koreanOnly } from "@/utils/korean";
import { copyAddress, hasCoords, openDirections, sharePlace } from "./utils/placeActions";


type DetailProps = {
  // 내 위치 → 장소 도보 경로(5km 이내일 때만). 없으면 거리만 또는 아무것도 없음
  walk: { duration: string; distance: string; points: { latitude: number; longitude: number }[]; me: { latitude: number; longitude: number } } | null;
  distanceKm: number | null;
  place: PlaceDetail | null;
  youtuberMeta: YoutuberMeta | null;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  favorited: boolean;
  onBack: () => void;
  onToggleFavorite?: () => void;
  onPressWriteReview?: () => void;
  hasMyReview: boolean;
  currentUserId?: string | number | null;
  onDeleteReview: (id: number) => void;
  onReportReview: (id: number) => void;
  onEditReview: (review: Review) => void;
};

function Sec({ children }: { children: React.ReactNode }) {
  return (
    <View style={s.secPlain}>
      <View style={{ height: 28 }} />
      {children}
    </View>
  );
}

// 지도가 화면 전체에 깔리고 그 위로 시트를 끌어올림. 지도는 직접 움직일 수 있음
// (예전엔 스크롤 안에 넣고 터치를 막아 둬서 지도가 안 움직이고 시트도 고정이었음 — 2026-11-05 사용자)
// 사진은 시트 맨 위 가로 줄. 예전엔 사진이 있으면 사진이 지도 자리를 차지해 지도가 시트 속 작은 칸으로 밀렸음
// (2026-11-14 사용자 "이미지가 지도 위를 덮더라"). 좌표가 없는 장소만 사진을 위에 깐다.
export default function DetailView(p: DetailProps) {
  const insets = useSafeAreaInsets();
  const { place } = p;
  const [broken, setBroken] = useState<Record<string, true>>({});
  const [index, setIndex] = useState(0);
  const [h, setH] = useState(0);
  const [w, setW] = useState(0);
  const mapRef = useRef<MapView>(null);
  // 경로가 오면 내 위치와 장소가 다 보이게 맞춤. 시트 자리는 MapView mapPadding이 이미 빼 줘서 여기선 더하지 않음(더했더니 경로가 위로 잘렸음)
  useEffect(() => {
    if (!p.walk || !h) return;
    mapRef.current?.fitToCoordinates([p.walk.me, ...p.walk.points], { edgePadding: { top: 140, right: 60, bottom: 60, left: 60 }, animated: true });
  }, [p.walk, h]);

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
  const address = koreanOnly(place.address);
  const description = koreanOnly(place.description);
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
      {h > 0 && photos.length > 0 && !region && (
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
      {h > 0 && region && (
        <MapView ref={mapRef} customMapStyle={MAP_STYLE} style={StyleSheet.absoluteFill} initialRegion={region} mapPadding={{ top: 0, right: 0, left: 0, bottom: Math.round(h * 0.45) }} toolbarEnabled={false} showsUserLocation showsMyLocationButton={false}>
          {p.walk ? <Polyline coordinates={p.walk.points} strokeColor={mix.red} strokeWidth={4} /> : null}
          {pin}
        </MapView>
      )}
      <View style={[s.floatRow, { top: insets.top + 8 }]} pointerEvents="box-none">
        <RoundBtn icon="chevron-back" label="뒤로" onPress={p.onBack} />
        <View style={{ flexDirection: "row", gap: 8 }}>
          {photos.length > 1 && !region && (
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
              <Text style={type.t2}>{title}</Text>
              {meta ? <Text style={[t.sub, { marginTop: 4 }]}>{meta}</Text> : null}
            </View>
          }
        >
          {/* 내려간 시트의 아랫부분은 화면 밖이라, 그만큼 더 스크롤되게 여백을 둠 */}
          <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: h * 0.4 + 96 }}>
            {region && photos.length > 0 ? (
              <FlatList
                data={photos}
                horizontal
                keyExtractor={(u, i) => `${u}-${i}`}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={s.photoRow}
                renderItem={({ item }) => (
                  <Image source={{ uri: item }} style={[s.photo, photos.length === 1 && { width: w - mix.gutter * 2 }]} resizeMode="cover" onError={() => setBroken((b) => ({ ...b, [item]: true }))} />
                )}
              />
            ) : null}
            {description || p.youtuberMeta?.ratingNote ? (
              <Sec>
                {description ? <Text style={t.body}>{description}</Text> : null}
                {p.youtuberMeta?.ratingNote ? <Text style={[t.body, { marginTop: 8 }]}>{p.youtuberMeta.ratingNote}</Text> : null}
              </Sec>
            ) : null}

            {address ? (
              <Sec>
                {address ? (
                  <Press onPress={() => copyAddress(place)} style={s.addr} accessibilityLabel="주소 복사">
                    <Asset icon="location" color={tones.blue.fg} />
                    <Text style={[t.sub, { flex: 1, color: mix.ink }]}>{address}</Text>
                    <Ionicons name="copy-outline" size={iconSize.s} color={mix.sub} />
                  </Press>
                ) : null}
              </Sec>
            ) : null}

            {extra?.info?.length ? (
              <Sec>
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
              <Sec>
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
              <Sec>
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

      <View style={s.tossBar}>
          {p.walk ? (
            // 가까우면 길은 지도에 이미 그려져 있음 — 버튼 대신 도보 시간만
            <View style={s.walkRow}>
              <Ionicons name="walk" size={iconSize.l} color={mix.ink} />
              <Text style={type.t5}>도보 {p.walk.duration}</Text>
              <Text style={t.sub}>{p.walk.distance}</Text>
            </View>
          ) : (
            // 멀거나(대중교통 경로는 앱 안에서 못 받음) 위치를 모르면 구글 지도로
            <View style={s.walkRow}>
              {p.distanceKm !== null ? <Text style={[type.t5, { flex: 1 }]}>여기서 {formatKm(p.distanceKm)}</Text> : null}
              <View style={p.distanceKm !== null ? undefined : { flex: 1 }}>
                <Button variant="line" icon="navigate-outline" label="Google 지도로 길찾기" onPress={() => openDirections(place)} />
              </View>
            </View>
          )}
      </View>
    </View>
  );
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
  head: { paddingHorizontal: mix.gutter, paddingBottom: 12 },
  secPlain: { paddingHorizontal: mix.gutter },
  counter: { paddingHorizontal: 12, height: 40, borderRadius: corner.full, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center" },
  counterText: { ...t.cap, color: "#FFFFFF" },
  floatRow: { position: "absolute", left: 16, right: 16, flexDirection: "row", justifyContent: "space-between" },
  round: { width: 40, height: 40, borderRadius: corner.full, backgroundColor: mix.bg, alignItems: "center", justifyContent: "center", ...float },
  photoRow: { paddingHorizontal: mix.gutter, gap: 8, paddingTop: 4 },
  photo: { width: 240, height: 180, borderRadius: corner.control, backgroundColor: ui.tint },
  addr: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  walkRow: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 52 },
  tossBar: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: mix.gutter, paddingVertical: 12, backgroundColor: mix.bg },
});
