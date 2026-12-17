import React, { useEffect, useRef, useState } from "react";
import { Image, Modal, Pressable, ScrollView, StyleSheet, View, FlatList, NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import MapView, { Polyline } from "react-native-maps";
import { formatKm } from "@/domain/geo";
import GoogleMapsIcon from "@/components/GoogleMapsIcon";
import SelectedPin from "@/components/SelectedPin";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import { Asset, BackButton, BottomCTA, Button, ListRow, Press, SquareButton, Stars, TextLink, type } from "@/components/kit";
import { mix, t } from "@/components/mix";
import { tones } from "@/styles/tones";
import { SnapSheet } from "@/components/mix/SnapSheet";
import { corner, float, iconSize, rhythm, role, social, ui } from "@/styles/foundation";
import { colors } from "@/styles/colors";
import { ReviewCard, CATEGORY_LABEL } from "./components/ReviewCard";
import type { PlaceDetail, Review, YoutuberMeta } from "./hooks/usePlaceDetail";
import { MAP_STYLE } from "@/config/mapStyle";
import { koreanOnly } from "@/utils/korean";
import { openLink } from "@/utils/openLink";
import { copyAddress, hasCoords, openDirections, sharePlace } from "./utils/placeActions";


type DetailProps = {
  // 내 위치 → 장소 도보 경로(5km 이내일 때만). 없으면 거리만 또는 아무것도 없음
  walk: { duration: string; distance: string; points: { latitude: number; longitude: number }[]; me: { latitude: number; longitude: number } } | null;
  distanceKm: number | null;
  me: { latitude: number; longitude: number } | null;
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
  // 일정에 담기 — 다녀오기 전 여행이 있을 때만(null이면 예전처럼 리뷰 쓰기가 주 버튼)
  planDays: string[] | null;
  plannedDay: number; // 이미 담긴 날(없으면 -1)
  onAddToDay?: (dayIndex: number) => void;
};

// space: 위 구역과의 거리. 설명·유튜버·리뷰처럼 성격이 다른 구역은 block(32),
// 주소·영업 정보·출처처럼 '이 장소의 사실' 묶음끼리는 group(16) — 같은 간격이면 사실 정보가 흩어진 구역들로 읽혔음(#138)
function Sec({ children, space = "block" }: { children: React.ReactNode; space?: "block" | "group" }) {
  return (
    <View style={s.secPlain}>
      <View style={{ height: rhythm[space] }} />
      {children}
    </View>
  );
}

// 지도가 화면 전체에 깔리고 그 위로 시트를 끌어올림. 지도는 직접 움직일 수 있음
// (예전엔 스크롤 안에 넣고 터치를 막아 둬서 지도가 안 움직이고 시트도 고정이었음 — 2026-11-05 사용자)
// 사진은 시트 맨 위 가로 줄. 예전엔 사진이 있으면 사진이 지도 자리를 차지해 지도가 시트 속 작은 칸으로 밀렸음
// (2026-11-14 사용자 "이미지가 지도 위를 덮더라"). 좌표가 없는 장소만 사진을 위에 깐다.
export default function DetailView(p: DetailProps) {
  const [picking, setPicking] = useState(false);
  const insetsBottom = useSafeAreaInsets().bottom;
  const insets = useSafeAreaInsets();
  const { place } = p;
  const [broken, setBroken] = useState<Record<string, true>>({});
  const [index, setIndex] = useState(0);
  const [h, setH] = useState(0);
  const [w, setW] = useState(0);
  const [allPhotos, setAllPhotos] = useState(false);
  const mapRef = useRef<MapView>(null);
  // 경로가 오면 내 위치와 장소가 다 보이게 맞춤. 시트 자리는 MapView mapPadding이 이미 빼 줘서 여기선 더하지 않음(더했더니 경로가 위로 잘렸음)
  // 경로가 지도보다 먼저 오면(캐시) 맞춤이 무시돼서 지도 준비(onMapReady) 때도 한 번 더
  const fit = () => {
    if (!h || !p.me || !place) return;
    const pts = p.walk ? [p.walk.me, ...p.walk.points] : p.distanceKm !== null && hasCoords(place) ? [p.me, { latitude: place.latitude!, longitude: place.longitude! }] : null;
    // 지도가 처음 위치(initialRegion)를 잡는 것보다 늦게 맞춰야 덮이지 않음
    if (pts) setTimeout(() => mapRef.current?.fitToCoordinates(pts, { edgePadding: { top: 140, right: 60, bottom: 60, left: 60 }, animated: true }), 350);
  };
  useEffect(fit, [p.walk, p.me, p.distanceKm, h, place]);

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
  const ytNote = koreanOnly(p.youtuberMeta?.ratingNote); // 일본어 한줄평은 숨김(DESIGN.md 일본어 금지)
  const videoUrl = p.youtuberMeta?.sourceVideoUrl && /^https?:\/\//.test(p.youtuberMeta.sourceVideoUrl) ? p.youtuberMeta.sourceVideoUrl : null;
  const meta = [avg !== null ? `${avg.toFixed(1)} · 리뷰 ${place.reviews.length}` : null, extra?.label ?? (place.category ? CATEGORY_LABEL[place.category] ?? place.category : null), p.youtuberMeta ? `${p.youtuberMeta.youtuber} 추천` : null]
    .filter(Boolean)
    .join(" · ");
  const region = hasCoords(place) ? { latitude: place.latitude!, longitude: place.longitude!, latitudeDelta: 0.006, longitudeDelta: 0.006 } : undefined;
  const pin = region ? <SelectedPin latitude={region.latitude} longitude={region.longitude} name={title} /> : null;
  // 사진은 4장까지 보이고 넷째 칸에 남은 수(+N), 누르면 전부(영상: 몇 장인지 보여야 함)
  const PHOTO_MAX = 4;
  const shownPhotos = allPhotos || photos.length <= PHOTO_MAX ? photos : photos.slice(0, PHOTO_MAX);
  const morePhotos = photos.length - PHOTO_MAX + 1;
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
        <MapView ref={mapRef} customMapStyle={MAP_STYLE} style={StyleSheet.absoluteFill} initialRegion={region} mapPadding={{ top: 0, right: 0, left: 0, bottom: Math.round(h * 0.45) }} toolbarEnabled={false} showsUserLocation showsMyLocationButton={false} onMapReady={() => {
            // 장소를 다시 불러올 때(리뷰 쓰고 돌아옴 등) 지도가 크기를 재기 전에 initialRegion을 받아 도시 전체로 멀어졌음 → 준비되면 한 번 더 맞춤
            if (region) mapRef.current?.animateToRegion(region, 0);
            fit();
          }}>
          {/* 현위치에서 잇는 선(일정 지도처럼): 가까우면 도보 경로, 멀면 직선 점선 */}
          {p.walk ? <Polyline coordinates={p.walk.points} strokeColor={mix.red} strokeWidth={4} /> : null}
          {!p.walk && p.me && p.distanceKm !== null && region ? (
            <Polyline coordinates={[p.me, { latitude: region.latitude, longitude: region.longitude }]} strokeColor={mix.red} strokeWidth={3} lineDashPattern={[10, 8]} geodesic />
          ) : null}
          {pin}
        </MapView>
      )}
      <View style={[s.floatRow, { top: insets.top + 8 }]} pointerEvents="box-none">
        <BackButton floating onPress={p.onBack} />
        <View style={{ flexDirection: "row", gap: 8 }}>
          {photos.length > 1 && !region && (
            <View style={s.counter}>
              <Text style={s.counterText}>{index + 1} / {photos.length}</Text>
            </View>
          )}
        </View>
      </View>

      {h > 0 && (
        <SnapSheet
          h={h}
          // 내림 단계에서도 이름이 아래 고정 줄에 가리지 않게 줄 높이만큼 더 보이게
          min={0.16 + BAR_H / h}
          header={
            <View style={s.head}>
              <View style={s.titleRow}>
                <Text style={[role.placeName, { flex: 1 }]} numberOfLines={2}>{title}</Text>
                {/* 거리·길찾기는 이름 옆에 작게(2026-11-16 사용자). 가까우면 도보 시간, 멀면 거리. 구글 지도는 아이콘 하나 */}
                <View style={s.reach}>
                  {p.walk ? (
                    <>
                      <Ionicons name="walk" size={iconSize.s} color={mix.ink} />
                      <Text style={role.figure}>{p.walk.duration}</Text>
                    </>
                  ) : p.distanceKm !== null ? (
                    <Text style={[role.figure, { color: ui.sub }]}>{formatKm(p.distanceKm)}</Text>
                  ) : null}
                  <Press onPress={() => openDirections(place)} style={s.gmaps} scaleTo={0.9} hitSlop={8} accessibilityLabel="구글 지도로 길찾기">
                    <GoogleMapsIcon size={iconSize.m} />
                  </Press>
                </View>
              </View>
              {meta ? (
                <View style={s.metaRow}>
                  {avg !== null ? <Stars value={avg} /> : null}
                  <Text style={[role.meta, { flexShrink: 1, fontVariant: role.figure.fontVariant }]} numberOfLines={1}>{meta}</Text>
                </View>
              ) : null}
            </View>
          }
        >
          {/* 내려간 시트의 아랫부분은 화면 밖이라, 그만큼 더 스크롤되게 여백을 둠 */}
          <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: h * 0.4 + 96 + BAR_H }}>
            {region && photos.length > 0 ? (
              <FlatList
                data={shownPhotos}
                horizontal
                keyExtractor={(u, i) => `${u}-${i}`}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={s.photoRow}
                renderItem={({ item, index: i }) => {
                  const img = <Image source={{ uri: item }} style={[s.photo, photos.length === 1 && { width: w - mix.gutter * 2 }]} resizeMode="cover" onError={() => setBroken((b) => ({ ...b, [item]: true }))} />;
                  if (allPhotos || photos.length <= PHOTO_MAX || i < PHOTO_MAX - 1) return img;
                  return (
                    <Press onPress={() => setAllPhotos(true)} scaleTo={0.97} accessibilityLabel={`사진 ${morePhotos}장 더 보기`}>
                      {img}
                      <View style={s.moreCover}>
                        <Text style={[type.t3, { color: "#FFFFFF" }]}>+{morePhotos}</Text>
                      </View>
                    </Press>
                  );
                }}
              />
            ) : null}
            {description ? (
              <Sec>
                <Text style={role.body}>{description}</Text>
              </Sec>
            ) : null}

            {/* 유튜버 추천 — 한줄평이 설명에 섞여 누구 말인지 안 보였고, 받아 둔 원본 영상 주소(sourceVideoUrl)는 화면에 없었음
                (ia-audit 장소 상세 '더할 것', 2026-12-03 15회차). 영상은 유튜브 앱/브라우저로 열기 */}
            {p.youtuberMeta && (ytNote || videoUrl) ? (
              <Sec>
                <View style={s.ytHead}>
                  <Asset icon="logo-youtube" color={ui.red} />
                  <Text style={[role.cardTitle, { flex: 1 }]} numberOfLines={1}>{p.youtuberMeta.youtuber} 추천</Text>
                </View>
                {ytNote ? <Text style={[role.body, { marginTop: rhythm.inner }]}>“{ytNote}”</Text> : null}
                {videoUrl ? (
                  <Press onPress={() => openLink(videoUrl)} style={s.ytLink} accessibilityLabel={`${p.youtuberMeta.youtuber} 영상 보기`}>
                    <Ionicons name="play-circle" size={iconSize.m} color={mix.ink} />
                    <Text style={[role.label, { flex: 1 }]}>추천한 영상 보기</Text>
                    <Ionicons name="open-outline" size={iconSize.s} color={mix.sub} />
                  </Press>
                ) : null}
              </Sec>
            ) : null}

            {address ? (
              <Sec space="group">
                {address ? (
                  <Press onPress={() => copyAddress(place)} style={s.addr} accessibilityLabel="주소 복사">
                    <Asset icon="location" color={tones.blue.fg} />
                    <Text style={[role.meta, { flex: 1, color: ui.ink }]}>{address}</Text>
                    <Ionicons name="copy-outline" size={iconSize.s} color={mix.sub} />
                  </Press>
                ) : null}
              </Sec>
            ) : null}

            {extra?.info?.length ? (
              <Sec space="group">
                <View style={{ gap: rhythm.group }}>
                  {extra.info.map((row) => (
                    <View key={row.label} style={{ gap: rhythm.tight }}>
                      <Text style={role.meta}>{row.label}</Text>
                      <Text style={role.body}>{row.value}</Text>
                    </View>
                  ))}
                </View>
              </Sec>
            ) : null}

            {/* 공개 자료로 모은 정보라 실시간 상태가 아님 — 좌표 기준·확인일·출처를 숨기지 않음 */}
            {extra ? (
              <Sec space="group">
                <View style={{ gap: rhythm.tight }}>
                  {extra.coordinate_note ? <Text style={role.meta}>지도 위치: {extra.coordinate_note}</Text> : null}
                  {extra.status ? <Text style={role.meta}>{extra.status}</Text> : null}
                  {extra.checked_on ? <Text style={[role.meta, { fontVariant: role.figure.fontVariant }]}>{extra.checked_on} 확인. 현장 상황은 다를 수 있어요.</Text> : null}
                  {extra.sources?.[0] ? (
                    <Press onPress={() => openLink(extra.sources![0])} style={s.addr} accessibilityLabel="출처 보기">
                      <Text style={[role.meta, { color: ui.ink }]}>출처 보기</Text>
                      <Ionicons name="open-outline" size={iconSize.s} color={mix.ink} />
                    </Press>
                  ) : null}
                </View>
              </Sec>
            ) : null}

            {p.onPressWriteReview && (
              <Sec>
                {avg !== null ? (
                  <View style={[s.metaRow, { marginBottom: rhythm.item }]}>
                    <Stars value={avg} size={18} />
                    <Text style={[role.sectionTitle, { fontVariant: role.figure.fontVariant }]}>{`${avg.toFixed(1)} · 리뷰 ${place.reviews.length}`}</Text>
                  </View>
                ) : (
                  <Text style={[role.sectionTitle, { marginBottom: rhythm.item }]}>리뷰</Text>
                )}
                {p.onAddToDay && !p.hasMyReview ? <View style={{ alignSelf: "flex-start", marginBottom: rhythm.inner }}><TextLink label="리뷰 쓰기" onPress={p.onPressWriteReview} /></View> : null}
                <View style={{ gap: rhythm.inner }}>
                  {/* 리뷰가 없으면 제목만 덩그러니 비어 보였음(마디아 영상: 무게를 잡아 줄 것이 없어 휑하다) */}
                  {place.reviews.length === 0 ? <Text style={role.meta}>아직 리뷰가 없어요. 다녀왔다면 첫 리뷰를 남겨 주세요.</Text> : null}
                  {place.reviews.map((r) => (
                    <ReviewCard key={r.id} review={r} isMine={!!p.currentUserId && String(r.user_id) === String(p.currentUserId)} onDelete={p.onDeleteReview} onReport={p.onReportReview} onEdit={p.onEditReview} />
                  ))}
                </View>
              </Sec>
            )}
          </ScrollView>
        </SnapSheet>
      )}
      {/* 아래 고정 줄 [저장][공유][리뷰 쓰기] — 지도 위에 떠 있던 공유·저장을 옮김(2026-11-26 사용자 A안, 캔버스 4차).
          지도 오른쪽 위는 지도 조작 자리라 "이 장소" 동작으로 안 읽혔음. 리뷰를 이미 썼거나 못 쓰는 곳(시설)은 큰 버튼이 길찾기 */}
      {h > 0 && (
        <BottomCTA background={ui.page}>
          {p.onToggleFavorite && (
            <SquareButton icon={p.favorited ? "heart" : "heart-outline"} color={p.favorited ? mix.red : mix.ink} label={p.favorited ? "저장 취소" : "저장"} onPress={p.onToggleFavorite} />
          )}
          <SquareButton icon="share-outline" label="공유" onPress={() => sharePlace(place)} />
          {p.onAddToDay ? (
            <View style={{ flex: 1 }}>
              <Button label={p.plannedDay >= 0 ? `${p.plannedDay + 1}일차에 담겨 있어요` : "일정에 담기"} variant={p.plannedDay >= 0 ? "weak" : "fill"} onPress={() => setPicking(true)} />
            </View>
          ) : p.onPressWriteReview && !p.hasMyReview ? (
            <View style={{ flex: 1 }}><Button label="리뷰 쓰기" onPress={p.onPressWriteReview} /></View>
          ) : hasCoords(place) ? (
            <View style={{ flex: 1 }}><Button label="길찾기" onPress={() => openDirections(place)} /></View>
          ) : null}
        </BottomCTA>
      )}
      {/* 며칠차에 담을지 — 아래에서 올라오는 목록 하나 */}
      <Modal visible={picking} transparent animationType="fade" onRequestClose={() => setPicking(false)}>
        <Pressable style={s.dim} onPress={() => setPicking(false)} accessibilityLabel="닫기" />
        <View style={[s.pick, { paddingBottom: insetsBottom + 16 }]}>
          <Text style={[type.t4, { paddingHorizontal: mix.gutter, paddingBottom: rhythm.inner }]}>며칠차에 담을까요?</Text>
          {(p.planDays ?? []).map((label, i) => (
            <ListRow key={label} title={label} right={i === p.plannedDay ? <Text style={t.sub}>담겨 있음</Text> : undefined} onPress={i === p.plannedDay ? undefined : () => { setPicking(false); p.onAddToDay?.(i); }} />
          ))}
        </View>
      </Modal>

    </View>
  );
}


// 아래 고정 줄 높이(버튼 52 + 위아래 12)
const BAR_H = 76;

const s = StyleSheet.create({
  dim: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)" },
  pick: { backgroundColor: ui.page, borderTopLeftRadius: corner.sheet, borderTopRightRadius: corner.sheet, paddingTop: 20 },
  ytHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  ytLink: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: corner.control, backgroundColor: ui.tint },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: rhythm.tight },
  moreCover: { ...StyleSheet.absoluteFillObject, borderRadius: corner.control, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center" },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: mix.bg },
  head: { paddingHorizontal: mix.gutter, paddingBottom: rhythm.group },
  secPlain: { paddingHorizontal: mix.gutter },
  counter: { paddingHorizontal: 12, height: 40, borderRadius: corner.full, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center" },
  counterText: { ...t.cap, color: colors.textWhite, fontVariant: role.figure.fontVariant },
  floatRow: { position: "absolute", left: 16, right: 16, flexDirection: "row", justifyContent: "space-between" },
  round: { width: 40, height: 40, borderRadius: corner.full, backgroundColor: mix.bg, alignItems: "center", justifyContent: "center", ...float },
  photoRow: { paddingHorizontal: mix.gutter, gap: 8, paddingTop: 4 },
  photo: { width: 240, height: 180, borderRadius: corner.control, backgroundColor: ui.tint },
  addr: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  // 이름 첫 줄 높이(행간 29)와 지도 버튼(32)이 거의 같아 위쪽 정렬만으로 첫 줄에 맞음(예전 marginTop 6은 t2 기준 보정)
  reach: { flexDirection: "row", alignItems: "center", gap: rhythm.tight },
  gmaps: { width: 32, height: 32, marginLeft: 4, borderRadius: corner.full, borderWidth: 1, borderColor: ui.line, alignItems: "center", justifyContent: "center" },
});
