import React, { useState } from "react";
import { Image, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import MapView from "react-native-maps";
import { formatKm } from "@/domain/geo";
import SelectedPin from "@/components/SelectedPin";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import { Asset, Button, ListRow, Press, Stars, TextLink, type } from "@/components/kit";
import { mix, t } from "@/components/mix";
import { corner, iconSize, rhythm, tabular, text, ui } from "@/styles/foundation";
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

// 와이어프레임 v1「④ 장소 상세(L3)」(2026-12-17): 사진 머리 220 → 1 이름·평점·거리 / 2 저장·길찾기·공유 + 사진 줄 / 3 주소·시간·리뷰 → 아래 고정 "일정에 담기".
// 예전엔 지도가 화면 전체에 깔리고 시트를 끌어올리는 구조라 이름·동작이 시트 손잡이 밑에 숨고, 저장·공유가 아래 줄 네모 버튼에 섞여 위계가 흐렸음.
const HERO_H = 220;

// 영업시간 칸 — places에 구조화된 영업시간이 없어 편의시설 CSV의 정보 줄(extra.info)에서 이름으로 찾음.
// "영업 중 · 21:00 종료" 같은 지금 상태는 실시간 자료가 없어 만들지 않음(틀린 영업 정보가 없는 것보다 나쁨)
const HOURS_LABEL = /영업|운영|이용 ?시간/;

export default function DetailView(p: DetailProps) {
  const [picking, setPicking] = useState(false);
  const insets = useSafeAreaInsets();
  const { place } = p;
  const [broken, setBroken] = useState<Record<string, true>>({});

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
  const kind = extra?.label ?? (place.category ? CATEGORY_LABEL[place.category] ?? place.category : null);
  // 가까우면 도보 시간, 멀면 거리 — 예전 이름 옆 '거리·구글 지도' 묶음을 메타 줄 끝으로
  const reach = p.walk ? `도보 ${p.walk.duration}` : p.distanceKm !== null ? formatKm(p.distanceKm) : null;
  const metaRest = [avg !== null ? `(${place.reviews.length})` : null, kind, reach, p.youtuberMeta ? `${p.youtuberMeta.youtuber} 추천` : null].filter(Boolean);
  const hoursRow = extra?.info?.find((r) => HOURS_LABEL.test(r.label));
  const otherInfo = extra?.info?.filter((r) => r !== hoursRow) ?? [];
  const region = hasCoords(place) ? { latitude: place.latitude!, longitude: place.longitude!, latitudeDelta: 0.006, longitudeDelta: 0.006 } : undefined;
  const hero = photos[0];
  const morePhotos = photos.slice(1);
  const barH = 12 + 52 + 16 + insets.bottom;

  // 저장·길찾기·공유 — 같은 무게의 테두리 버튼 셋(와이어프레임 2순위). 좌표가 없으면 길찾기는 빠짐
  const actions: { icon: keyof typeof Ionicons.glyphMap; label: string; color?: string; onPress: () => void }[] = [];
  if (p.onToggleFavorite) actions.push({ icon: p.favorited ? "heart" : "heart-outline", label: p.favorited ? "저장됨" : "저장", color: p.favorited ? ui.red : ui.ink, onPress: p.onToggleFavorite });
  if (hasCoords(place)) actions.push({ icon: "navigate-outline", label: "길찾기", onPress: () => openDirections(place) });
  actions.push({ icon: "share-outline", label: "공유", onPress: () => sharePlace(place) });

  return (
    <View style={{ flex: 1, backgroundColor: ui.page }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: barH + rhythm.block }}>
        {/* 사진 머리 — 사진이 없으면 지도(움직이지 않는 그림), 좌표도 없으면 회색 칸 */}
        <View style={[s.hero, { height: HERO_H + insets.top }]}>
          {hero ? (
            <Image source={{ uri: hero }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setBroken((b) => ({ ...b, [hero]: true }))} />
          ) : region ? (
            <MapView customMapStyle={MAP_STYLE} style={StyleSheet.absoluteFill} initialRegion={region} liteMode scrollEnabled={false} zoomEnabled={false} rotateEnabled={false} pitchEnabled={false} toolbarEnabled={false} pointerEvents="none">
              <SelectedPin latitude={region.latitude} longitude={region.longitude} name={title} />
            </MapView>
          ) : (
            <View style={s.heroEmpty}>
              <Ionicons name="image-outline" size={iconSize.xl} color={ui.sub} />
            </View>
          )}
        </View>

        <View style={s.body}>
          {/* 1순위: 이름 · 메타 */}
          <Text style={text.t3}>{title}</Text>
          {avg !== null || metaRest.length ? (
            <View style={s.metaRow}>
              {avg !== null ? <Stars value={avg} size={iconSize.s} /> : null}
              <Text style={[text.t7, tabular, { flexShrink: 1 }]} numberOfLines={1}>
                {avg !== null ? <Text style={[text.t7, tabular, s.metaStrong]}>{avg.toFixed(1)} </Text> : null}
                {metaRest.join(" · ")}
              </Text>
            </View>
          ) : null}

          {/* 2순위: 동작 셋 + 사진 줄 */}
          <View style={s.actions}>
            {actions.map((a) => (
              <Press key={a.label} onPress={a.onPress} style={s.action} scaleTo={0.97} accessibilityLabel={a.label}>
                <Ionicons name={a.icon} size={iconSize.s} color={a.color ?? ui.ink} />
                <Text style={[text.t6, s.actionLabel]}>{a.label}</Text>
              </Press>
            ))}
          </View>
        </View>
        {morePhotos.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.photoRow}>
            {morePhotos.map((u, i) => (
              <Image key={`${u}-${i}`} source={{ uri: u }} style={s.photo} resizeMode="cover" onError={() => setBroken((b) => ({ ...b, [u]: true }))} />
            ))}
          </ScrollView>
        ) : null}

        {/* 3순위: 정보 줄(주소·시간) → 설명·추천 → 리뷰 */}
        <View style={[s.body, { marginTop: rhythm.block, gap: rhythm.inner }]}>
          {address ? (
            <Press onPress={() => copyAddress(place)} style={s.infoRow} accessibilityLabel="주소 복사">
              <Ionicons name="location-outline" size={iconSize.m} color={ui.sub} />
              <Text style={[text.t6, { flex: 1 }]}>{address}</Text>
              <Ionicons name="copy-outline" size={iconSize.s} color={ui.sub} />
            </Press>
          ) : null}
          {hoursRow ? (
            <View style={s.infoRow}>
              <Ionicons name="time-outline" size={iconSize.m} color={ui.sub} />
              <Text style={[text.t6, tabular, { flex: 1 }]}>{hoursRow.value}</Text>
            </View>
          ) : null}
          {otherInfo.map((row) => (
            <View key={row.label} style={s.infoRow}>
              <Ionicons name="information-circle-outline" size={iconSize.m} color={ui.sub} />
              <Text style={[text.t6, { flex: 1 }]}>
                <Text style={[text.t6, { color: ui.sub }]}>{row.label} </Text>
                {row.value}
              </Text>
            </View>
          ))}
          {description ? <Text style={[text.t6, { marginTop: rhythm.inner }]}>{description}</Text> : null}
        </View>

        {/* 유튜버 추천 — 한줄평이 설명에 섞여 누구 말인지 안 보였고, 받아 둔 원본 영상 주소(sourceVideoUrl)는 화면에 없었음
            (ia-audit 장소 상세 '더할 것', 2026-12-03 15회차). 영상은 유튜브 앱/브라우저로 열기 */}
        {p.youtuberMeta && (ytNote || videoUrl) ? (
          <View style={[s.body, { marginTop: rhythm.block }]}>
            <View style={s.ytHead}>
              <Asset icon="logo-youtube" color={ui.red} />
              <Text style={[text.t5, { flex: 1 }]} numberOfLines={1}>{p.youtuberMeta.youtuber} 추천</Text>
            </View>
            {ytNote ? <Text style={[text.t6, { marginTop: rhythm.inner }]}>“{ytNote}”</Text> : null}
            {videoUrl ? (
              <Press onPress={() => openLink(videoUrl)} style={s.ytLink} accessibilityLabel={`${p.youtuberMeta.youtuber} 영상 보기`}>
                <Ionicons name="play-circle" size={iconSize.m} color={ui.ink} />
                <Text style={[text.t6, s.actionLabel, { flex: 1 }]}>추천한 영상 보기</Text>
                <Ionicons name="open-outline" size={iconSize.s} color={ui.sub} />
              </Press>
            ) : null}
          </View>
        ) : null}

        {/* 공개 자료로 모은 정보라 실시간 상태가 아님 — 좌표 기준·확인일·출처를 숨기지 않음 */}
        {extra && (extra.coordinate_note || extra.status || extra.checked_on || extra.sources?.[0]) ? (
          <View style={[s.body, { marginTop: rhythm.block, gap: 4 }]}>
            {extra.coordinate_note ? <Text style={text.t7}>지도 위치: {extra.coordinate_note}</Text> : null}
            {extra.status ? <Text style={text.t7}>{extra.status}</Text> : null}
            {extra.checked_on ? <Text style={text.t7}>{extra.checked_on} 확인. 현장 상황은 다를 수 있어요.</Text> : null}
            {extra.sources?.[0] ? (
              <Press onPress={() => openLink(extra.sources![0])} style={s.infoRow} accessibilityLabel="출처 보기">
                <Text style={[text.t7, { color: ui.ink }]}>출처 보기</Text>
                <Ionicons name="open-outline" size={iconSize.s} color={ui.ink} />
              </Press>
            ) : null}
          </View>
        ) : null}

        {p.onPressWriteReview && (
          <View style={[s.body, { marginTop: rhythm.block }]}>
            <View style={s.reviewHead}>
              <Text style={[text.t4, tabular, { flex: 1 }]}>{avg !== null ? `리뷰 ${place.reviews.length}` : "리뷰"}</Text>
              {!p.hasMyReview ? <TextLink label="리뷰 쓰기" onPress={p.onPressWriteReview} /> : null}
            </View>
            <View style={{ gap: rhythm.inner }}>
              {/* 리뷰가 없으면 제목만 덩그러니 비어 보였음(마디아 영상: 무게를 잡아 줄 것이 없어 휑하다) */}
              {place.reviews.length === 0 ? <Text style={text.t7}>아직 리뷰가 없어요.</Text> : null}
              {place.reviews.map((r) => (
                <ReviewCard key={r.id} review={r} isMine={!!p.currentUserId && String(r.user_id) === String(p.currentUserId)} onDelete={p.onDeleteReview} onReport={p.onReportReview} onEdit={p.onEditReview} />
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      {/* 사진 위 뒤로 — 흰 원 36 + 테두리(사진이 밝아도 경계가 보이게) */}
      <Press onPress={p.onBack} style={[s.back, { top: insets.top + 12 }]} scaleTo={0.9} hitSlop={8} accessibilityLabel="뒤로">
        <Ionicons name="chevron-back" size={iconSize.m} color={ui.ink} />
      </Press>

      {/* 아래 고정 버튼 하나 — 일정에 담기. 다녀오기 전 여행이 없으면 예전처럼 리뷰 쓰기, 그것도 못 하면 길찾기 */}
      <View style={[s.bar, { paddingBottom: 16 + insets.bottom }]}>
        {p.onAddToDay ? (
          <Button label={p.plannedDay >= 0 ? `${p.plannedDay + 1}일차에 담겨 있어요` : "일정에 담기"} variant={p.plannedDay >= 0 ? "weak" : "fill"} onPress={() => setPicking(true)} />
        ) : p.onPressWriteReview && !p.hasMyReview ? (
          <Button label="리뷰 쓰기" onPress={p.onPressWriteReview} />
        ) : hasCoords(place) ? (
          <Button label="길찾기" onPress={() => openDirections(place)} />
        ) : null}
      </View>

      {/* 며칠차에 담을지 — 아래에서 올라오는 목록 하나 */}
      <Modal visible={picking} transparent animationType="fade" onRequestClose={() => setPicking(false)}>
        <Pressable style={s.dim} onPress={() => setPicking(false)} accessibilityLabel="닫기" />
        <View style={[s.pick, { paddingBottom: insets.bottom + 16 }]}>
          <Text style={[type.t4, { paddingHorizontal: ui.gutter, paddingBottom: rhythm.inner }]}>며칠차에 담을까요?</Text>
          {(p.planDays ?? []).map((label, i) => (
            <ListRow key={label} title={label} right={i === p.plannedDay ? <Text style={t.sub}>담겨 있음</Text> : undefined} onPress={i === p.plannedDay ? undefined : () => { setPicking(false); p.onAddToDay?.(i); }} />
          ))}
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: mix.bg },
  hero: { width: "100%", backgroundColor: ui.tint, overflow: "hidden" },
  heroEmpty: { flex: 1, alignItems: "center", justifyContent: "center" },
  back: { position: "absolute", left: 16, width: 36, height: 36, borderRadius: corner.full, backgroundColor: ui.page, borderWidth: 1, borderColor: ui.line, alignItems: "center", justifyContent: "center" },
  body: { paddingHorizontal: ui.gutter },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  metaStrong: { color: ui.ink, fontWeight: text.t5.fontWeight },
  actions: { flexDirection: "row", gap: 8, marginTop: 12 },
  action: { flex: 1, height: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderWidth: 1, borderColor: ui.lineStrong, borderRadius: corner.control },
  actionLabel: { color: ui.ink, fontWeight: text.t5.fontWeight },
  photoRow: { paddingHorizontal: ui.gutter, gap: 8, marginTop: 12 },
  photo: { width: 96, height: 80, borderRadius: corner.small, backgroundColor: ui.tint },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 36 },
  ytHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  ytLink: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: corner.control, backgroundColor: ui.tint },
  reviewHead: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  bar: { position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: 12, paddingHorizontal: ui.gutter, borderTopWidth: 1, borderTopColor: ui.line, backgroundColor: ui.page },
  dim: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)" },
  pick: { backgroundColor: ui.page, borderTopLeftRadius: corner.sheet, borderTopRightRadius: corner.sheet, paddingTop: 20 },
});
