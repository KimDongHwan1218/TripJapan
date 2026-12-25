import React, { useEffect, useRef, useState } from "react";
import { Image, Linking, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import MapView, { Polyline } from "react-native-maps";
import { formatKm } from "@/domain/geo";
import SelectedPin from "@/components/SelectedPin";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import { Asset, BackButton, BottomCTA, Button, CTA_HEIGHT, ListRow, Press, Stars, TextLink, type } from "@/components/kit";
import { colors } from "@/styles/colors";
import { spacing } from "@/styles/spacing";
import { corner, fine, iconSize, rhythm, tabular, ui } from "@/styles/foundation";
import { tones } from "@/styles/tones";
import { formatCount, formatScore } from "@/utils/format";
import { ReviewCard, CATEGORY_LABEL } from "./components/ReviewCard";
import type { PlaceDetail, Review, YoutuberMeta } from "./hooks/usePlaceDetail";
import { MAP_STYLE } from "@/config/mapStyle";
import { koreanOnly } from "@/utils/korean";
import { openLink } from "@/utils/openLink";
import { copyAddress, hasCoords, openDirections, sharePlace } from "./utils/placeActions";
import { HotpepperCredit } from "@/components/HotpepperCredit";
import { photoUrl, imgSrc } from "@/utils/photoUrl";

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
  // 일정에 담기 — 다녀오기 전 여행이 있을 때만(null이면 담을 날이 없음)
  planDays: string[] | null;
  plannedDay: number; // 이미 담긴 날(없으면 -1)
  onAddToDay?: (dayIndex: number) => void;
  // 담을 수 있는 장소인데 다녀오기 전 여행이 없을 때 — 일정 탭으로 보내 여행부터 만들게
  onGoPlan?: () => void;
};

// 와이어프레임 v1 「④ 장소 상세(L3)」 치수 — 사진 머리 높이와 사진 줄 칸 크기(화면 하나에서만 쓰는 값이라 토큰이 아님)
// 220 → 184(사용자 #284 정보 밀도): 첫 화면에 이름·요약·행동 셋·정보 줄 시작까지 보이게
const HERO_H = 184;
const STRIP = { w: 96, h: 80 };
// 머리 사진이 있을 때 아래쪽에 두는 작은 위치 지도 높이
const MINI_MAP_H = 136;
// 경로 맞춤 때 지도 가장자리 여백 — 핀·내 위치 점이 테두리에 붙지 않게(배치 값)
const FIT_PAD = { top: 40, right: 40, bottom: 40, left: 40 };
// 사진 출처 띠는 높이 약 20이라 위아래 12씩 넓혀 누르는 영역 44
const CREDIT_HIT = { top: spacing.md, bottom: spacing.md };

// 와이어프레임 ④에 맞춤(2026-12-17 디자인 루프): 사진 머리 + 떠 있는 뒤로 → 이름·★·거리 → [저장][길찾기][공유] → 사진 줄
// → 32 띄우고 주소·정보 줄 → 아래 고정 "일정에 담기" 하나(탭 바 자리).
// 예전엔 지도가 화면 전체에 깔리고 시트를 끌어올리는 구조라 이름·행동이 시트 손잡이 아래 숨어 있었고,
// 저장·공유는 아래 줄 네모 아이콘, 길찾기는 이름 옆 구글 아이콘으로 흩어져 있었음 → 행동 셋을 한 줄로 모음.
// 지도는 버리지 않음: 사진이 없으면 머리 자리에, 사진이 있으면 주소 아래 작은 지도로(2026-11-14 사용자 "앱 안에서 길찾기").
export default function DetailView(p: DetailProps) {
  const [picking, setPicking] = useState(false);
  const insets = useSafeAreaInsets();
  const { place } = p;
  const [broken, setBroken] = useState<Record<string, true>>({});
  const [heroIndex, setHeroIndex] = useState(0);
  const mapRef = useRef<MapView>(null);
  // 지도가 준비될 때마다 +1 — 준비된 뒤 핀을 다시 찍게(SelectedPin mapKey). CI 에뮬레이터 사진에서 핀이 안 보였음(47회차)
  const [mapKey, setMapKey] = useState(0);
  // 경로가 오면 내 위치와 장소가 다 보이게 맞춤. 경로가 지도보다 먼저 오면(캐시) 맞춤이 무시돼서 지도 준비(onMapReady) 때도 한 번 더
  const fit = () => {
    if (!p.me || !place) return;
    const pts = p.walk ? [p.walk.me, ...p.walk.points] : p.distanceKm !== null && hasCoords(place) ? [p.me, { latitude: place.latitude!, longitude: place.longitude! }] : null;
    // 지도가 처음 위치(initialRegion)를 잡는 것보다 늦게 맞춰야 덮이지 않음
    if (pts) setTimeout(() => mapRef.current?.fitToCoordinates(pts, { edgePadding: FIT_PAD, animated: true }), 350);
  };
  useEffect(fit, [p.walk, p.me, p.distanceKm, place]); // eslint-disable-line react-hooks/exhaustive-deps

  // 받은 장소가 있으면 다시 받는 중·다시 받기 실패에도 그대로 둠 — 리뷰 쓰고 돌아오거나 다른 탭에 갔다 오면(포커스 새로고침)
  // 화면 전체가 스피너로 바뀌어 보던 위치(리뷰 구역)가 맨 위로 튀었고, 그 새로고침이 실패하면 보던 장소가 '불러오지 못했어요'로 바뀌었음(53회차 버그 찾기)
  if (p.error && !place) {
    return (
      <View style={s.center}>
        <EmptyState icon="alert-circle-outline" title="장소를 불러오지 못했어요" description="네트워크를 확인하고 다시 시도해주세요." actionLabel="다시 시도" onAction={p.onRetry} />
      </View>
    );
  }
  if (!place) {
    return (
      <View style={s.center}>
        <Spinner onRetry={p.onRetry} />
      </View>
    );
  }

  // 더미 주소(dummy.image)·http는 photoUrl에서 걸러 사진 없음으로(회색 머리 대신 지도 머리)
  const photos = (place.images.length ? place.images : [place.thumbnail_url]).map((u) => photoUrl(u)).filter((u): u is string => !!u && !broken[u]);
  const hero = photos[Math.min(heroIndex, photos.length - 1)] ?? null;
  const avg = place.reviews.length ? place.reviews.reduce((a, r) => a + r.rating, 0) / place.reviews.length : null;
  const extra = place.extra;
  const title = place.name_ko || place.name;
  const address = koreanOnly(place.address);
  const description = koreanOnly(place.description);
  const ytNote = koreanOnly(p.youtuberMeta?.ratingNote); // 일본어 한줄평은 숨김(DESIGN.md 일본어 금지)
  const videoUrl = p.youtuberMeta?.sourceVideoUrl && /^https?:\/\//.test(p.youtuberMeta.sourceVideoUrl) ? p.youtuberMeta.sourceVideoUrl : null;
  const category = extra?.label ?? (place.category ? CATEGORY_LABEL[place.category] ?? place.category : null);
  // 가까우면 도보 시간, 멀면 거리(이름 옆에 있던 것을 ★ 줄 끝으로)
  const reach = p.walk ? `도보 ${p.walk.duration}` : p.distanceKm !== null ? formatKm(p.distanceKm) : null;
  // 요약 줄: ★4.5(128) · 종류 · 거리 — 유튜버 추천은 글자 대신 작은 칩으로(국내 앱 카드식 라벨, korean-app-feel.md)
  const metaRest = [category, reach].filter(Boolean).join(" · ");
  const region = hasCoords(place) ? { latitude: place.latitude!, longitude: place.longitude!, latitudeDelta: 0.006, longitudeDelta: 0.006 } : undefined;

  // 아래 고정 주 행동 하나: 일정에 담기 → (여행이 없으면) 일정 탭으로 → 담을 수 없는 곳은 리뷰 쓰기 → 없으면 줄 자체를 안 둠
  const cta: { label: string; weak?: boolean; onPress: () => void } | null = p.onAddToDay
    ? { label: p.plannedDay >= 0 ? `${p.plannedDay + 1}일차에 담겨 있어요` : "일정에 담기", weak: p.plannedDay >= 0, onPress: () => setPicking(true) }
    : p.onGoPlan
      ? { label: "일정에 담기", onPress: p.onGoPlan }
      : p.onPressWriteReview && !p.hasMyReview
        ? { label: "리뷰 쓰기", onPress: p.onPressWriteReview }
        : null;
  const reviewLink = !!p.onPressWriteReview && !p.hasMyReview && cta?.onPress !== p.onPressWriteReview;

  // 지도 — 머리(사진 없을 때)와 주소 아래 작은 지도(사진 있을 때)가 같이 씀. 스크롤 안이라 손으로 움직이지 않게 막음
  const map = region ? (
    <MapView
      ref={mapRef}
      customMapStyle={MAP_STYLE}
      style={StyleSheet.absoluteFill}
      initialRegion={region}
      toolbarEnabled={false}
      showsUserLocation
      showsMyLocationButton={false}
      scrollEnabled={false}
      zoomEnabled={false}
      rotateEnabled={false}
      pitchEnabled={false}
      onMapReady={() => {
        // 장소를 다시 불러올 때(리뷰 쓰고 돌아옴 등) 지도가 크기를 재기 전에 initialRegion을 받아 도시 전체로 멀어졌음 → 준비되면 한 번 더 맞춤
        mapRef.current?.animateToRegion(region, 0);
        fit();
        setMapKey((n) => n + 1);
      }}
    >
      {/* 현위치에서 잇는 선(일정 지도처럼): 가까우면 도보 경로, 멀면 직선 점선 */}
      {p.walk ? <Polyline coordinates={p.walk.points} strokeColor={ui.red} strokeWidth={4} /> : null}
      {!p.walk && p.me && p.distanceKm !== null ? (
        <Polyline coordinates={[p.me, { latitude: region.latitude, longitude: region.longitude }]} strokeColor={ui.red} strokeWidth={3} lineDashPattern={[10, 8]} geodesic />
      ) : null}
      <SelectedPin latitude={region.latitude} longitude={region.longitude} name={title} mapKey={mapKey} />
    </MapView>
  ) : null;

  const infoRows: { icon: keyof typeof Ionicons.glyphMap; text: string; onPress?: () => void; label?: string }[] = [
    ...(address ? [{ icon: "location-outline" as const, text: address, onPress: () => copyAddress(place), label: "주소 복사" }] : []),
    // 영업시간 같은 정보는 편의시설 CSV(extra.info)에만 있음 — 일반 장소는 영업시간 데이터가 없어 줄도, 영업 중 표시도 없음
    ...(extra?.info ?? []).map((row) => ({ icon: "information-circle-outline" as const, text: `${row.label} · ${row.value}` })),
  ];

  return (
    <View style={s.root}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: (cta ? CTA_HEIGHT : 0) + insets.bottom + rhythm.block }}>
        {/* 사진 머리 — 상태바까지 덮음. 사진이 없으면 지도, 둘 다 없으면 회색 면 */}
        <View style={[s.hero, { height: HERO_H + insets.top }]}>
          {hero ? (
            <Image source={imgSrc(hero)} style={s.fill} resizeMode="cover" onError={() => setBroken((b) => ({ ...b, [hero]: true }))} />
          ) : map ? (
            map
          ) : (
            <View style={[s.fill, s.heroEmpty]}>
              <Ionicons name="image-outline" size={iconSize.xl} color={ui.sub} />
            </View>
          )}
          {/* 위키미디어 공용 사진이면 작가·라이선스 표시(CC BY·BY-SA 의무). 누르면 원본 파일 페이지 */}
          {hero && place.photo_credit && hero === place.thumbnail_url ? (
            <Pressable style={s.credit} hitSlop={CREDIT_HIT} onPress={() => Linking.openURL(place.photo_credit!.pageUrl)} accessibilityRole="link" accessibilityLabel="사진 출처 보기">
              <Text style={s.creditText} numberOfLines={1}>
                {place.photo_credit.text ?? `사진 ${place.photo_credit.author} · ${place.photo_credit.license} · Wikimedia Commons`}
              </Text>
            </Pressable>
          ) : null}
        </View>

        <View style={s.body}>
          <Text style={type.t4}>{title}</Text>
          {avg !== null || metaRest ? (
            <View style={s.metaRow}>
              {avg !== null ? (
                <View style={s.score} accessibilityLabel={`별점 ${formatScore(avg)}점, 리뷰 ${place.reviews.length}개`}>
                  <Ionicons name="star" size={iconSize.s} color={tones.yellow.fg} />
                  <Text style={[type.t6, tabular, s.rating]}>{formatScore(avg)}</Text>
                  <Text style={[type.t7, tabular]}>({formatCount(place.reviews.length)})</Text>
                </View>
              ) : null}
              {metaRest ? (
                <Text style={[type.t7, s.shrink]} numberOfLines={1}>
                  {avg !== null ? `· ${metaRest}` : metaRest}
                </Text>
              ) : null}
            </View>
          ) : null}
          {p.youtuberMeta ? (
            <View style={s.chips}>
              <View style={s.chip}>
                <Ionicons name="logo-youtube" size={iconSize.s} color={ui.red} />
                <Text style={[type.t8, { color: ui.red }]} numberOfLines={1}>{`${p.youtuberMeta.youtuber} 추천`}</Text>
              </View>
            </View>
          ) : null}

          {/* 행동 줄: 저장·길찾기·공유 — 같은 무게의 테두리 버튼 셋(주 행동은 아래 고정 버튼 하나뿐) */}
          <View style={s.actions}>
            {p.onToggleFavorite ? (
              <Button
                variant="line"
                icon={p.favorited ? "heart" : "heart-outline"}
                iconColor={p.favorited ? ui.red : ui.ink}
                label={p.favorited ? "저장됨" : "저장"}
                onPress={p.onToggleFavorite}
                size="s" outerStyle={s.action} style={s.actionBox}
              />
            ) : null}
            <Button variant="line" icon="navigate-outline" iconColor={ui.ink} label="길찾기" onPress={() => openDirections(place)} size="s" outerStyle={s.action} style={s.actionBox} />
            <Button variant="line" icon="share-outline" iconColor={ui.ink} label="공유" onPress={() => sharePlace(place)} size="s" outerStyle={s.action} style={s.actionBox} />
          </View>
        </View>

        {/* 사진 가로 줄 — 누르면 머리 사진이 그 사진으로 바뀜. 한 장뿐이면 머리에 이미 있어 줄을 두지 않음 */}
        {photos.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.strip}>
            {photos.map((u, i) => (
              <Press key={`${u}-${i}`} onPress={() => setHeroIndex(i)} scaleTo={0.97} accessibilityLabel={`사진 ${i + 1} 크게 보기`}>
                <Image source={imgSrc(u)} style={[s.thumb, u === hero && s.thumbOn]} resizeMode="cover" onError={() => setBroken((b) => ({ ...b, [u]: true }))} />
              </Press>
            ))}
          </ScrollView>
        ) : null}

        {/* 정보 줄: 주소(누르면 복사)·시설 정보 — 32 → 16 띄움, 줄 높이도 좁혀 첫 화면에 정보 줄이 걸치게(사용자 #284) */}
        {infoRows.length ? (
          <View style={[s.section, { marginTop: spacing.lg }]}>
            {infoRows.map((row, i) => {
              const content = (
                <View style={[s.infoRow, i < infoRows.length - 1 && s.infoLine]}>
                  <Ionicons name={row.icon} size={iconSize.s} color={ui.sub} />
                  <Text style={[type.t6, s.grow]}>{row.text}</Text>
                  {row.onPress ? <Ionicons name="copy-outline" size={iconSize.s} color={ui.sub} /> : null}
                </View>
              );
              return row.onPress ? (
                <Press key={row.text} onPress={row.onPress} accessibilityLabel={row.label}>
                  {content}
                </Press>
              ) : (
                <View key={row.text}>{content}</View>
              );
            })}
          </View>
        ) : null}

        {/* 사진이 머리를 차지하면 지도가 사라지므로, 위치·도보 경로는 주소 아래 작은 지도로 */}
        {hero && map ? (
          <View style={[s.section, { marginTop: rhythm.inner }]}>
            <View style={s.miniMap}>{map}</View>
          </View>
        ) : null}

        {description ? (
          <View style={[s.section, s.block]}>
            <Text style={type.t6}>{description}</Text>
          </View>
        ) : null}

        {/* 유튜버 추천 — 한줄평이 설명에 섞여 누구 말인지 안 보였고, 받아 둔 원본 영상 주소(sourceVideoUrl)는 화면에 없었음
            (ia-audit 장소 상세 '더할 것', 2026-12-03 15회차). 영상은 유튜브 앱/브라우저로 열기 */}
        {p.youtuberMeta && (ytNote || videoUrl) ? (
          <View style={[s.section, s.block]}>
            <View style={s.ytHead}>
              <Asset icon="logo-youtube" color={ui.red} />
              <Text style={[type.t5, s.grow]} numberOfLines={1}>{p.youtuberMeta.youtuber} 추천</Text>
            </View>
            {ytNote ? <Text style={[type.t6, { marginTop: spacing.sm }]}>“{ytNote}”</Text> : null}
            {videoUrl ? (
              <Press onPress={() => openLink(videoUrl)} style={s.ytLink} accessibilityLabel={`${p.youtuberMeta.youtuber} 영상 보기`}>
                <Ionicons name="play-circle" size={iconSize.m} color={ui.ink} />
                <Text style={[type.t6, s.grow, { color: ui.ink }]}>추천한 영상 보기</Text>
                <Ionicons name="open-outline" size={iconSize.s} color={ui.sub} />
              </Press>
            ) : null}
          </View>
        ) : null}

        {/* 공개 자료로 모은 정보라 실시간 상태가 아님 — 좌표 기준·확인일·출처를 숨기지 않음 */}
        {extra ? (
          <View style={[s.section, s.block, { gap: spacing.xs }]}>
            {extra.coordinate_note ? <Text style={type.t7}>지도 위치: {extra.coordinate_note}</Text> : null}
            {extra.status ? <Text style={type.t7}>{extra.status}</Text> : null}
            {extra.checked_on ? <Text style={type.t7}>{extra.checked_on} 확인. 현장 상황은 다를 수 있어요.</Text> : null}
            {extra.sources?.[0] ? (
              <Press onPress={() => openLink(extra.sources![0])} style={s.link} accessibilityLabel="출처 보기">
                <Text style={[type.t7, { color: ui.ink }]}>출처 보기</Text>
                <Ionicons name="open-outline" size={iconSize.s} color={ui.ink} />
              </Press>
            ) : null}
          </View>
        ) : null}

        {p.onPressWriteReview ? (
          <View style={[s.section, s.block]}>
            {/* 제목 줄 오른쪽에 '리뷰 쓰기' — 전엔 제목 아래 왼쪽에 따로 떠서 버튼인지 안 보였음(38회차 CI 437, 와이어프레임 '저장한 곳 24 ›' 줄과 같은 꼴) */}
            <View style={s.reviewHead}>
              {avg !== null ? (
                <View style={[s.metaRow, s.shrink, { marginTop: 0 }]}>
                  <Stars value={avg} size={iconSize.s} />
                  <Text style={[type.t4, tabular]}>{`${avg.toFixed(1)} · 리뷰 ${place.reviews.length}`}</Text>
                </View>
              ) : (
                <Text style={type.t4}>리뷰</Text>
              )}
              {reviewLink ? <TextLink label="리뷰 쓰기" onPress={p.onPressWriteReview} /> : null}
            </View>
            <View style={{ gap: spacing.sm }}>
              {/* 리뷰가 없으면 제목만 덩그러니 비어 보였음(마디아 영상: 무게를 잡아 줄 것이 없어 휑하다) */}
              {place.reviews.length === 0 ? <Text style={type.t7}>아직 리뷰가 없어요</Text> : null}
              {place.reviews.map((r) => (
                <ReviewCard key={r.id} review={r} isMine={!!p.currentUserId && String(r.user_id) === String(p.currentUserId)} onDelete={p.onDeleteReview} onReport={p.onReportReview} onEdit={p.onEditReview} />
              ))}
            </View>
          </View>
        ) : null}
        {place.photo_credit?.text ? <HotpepperCredit /> : null}
      </ScrollView>

      {/* 떠 있는 뒤로 — 사진 위라 흰 원(BackButton floating) */}
      <View style={[s.back, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
        <BackButton floating onPress={p.onBack} />
      </View>

      {/* 아래 고정 주 행동 하나 — 이 화면은 탭 바를 숨기고(MainTabNavigator HIDE_TABBAR) 그 자리에 둠 */}
      {cta ? (
        <BottomCTA safe background={ui.page}>
          <View style={s.grow}>
            <Button label={cta.label} variant={cta.weak ? "weak" : "fill"} onPress={cta.onPress} />
          </View>
        </BottomCTA>
      ) : null}

      {/* 며칠차에 담을지 — 아래에서 올라오는 목록 하나 */}
      <Modal visible={picking} transparent animationType="fade" onRequestClose={() => setPicking(false)}>
        <Pressable style={s.dim} onPress={() => setPicking(false)} accessibilityLabel="닫기" />
        <View style={[s.pick, { paddingBottom: insets.bottom + spacing.lg }]}>
          <Text style={[type.t4, s.pickTitle]}>며칠차에 담을까요?</Text>
          {(p.planDays ?? []).map((label, i) => (
            <ListRow key={label} title={label} right={i === p.plannedDay ? <Text style={type.t7}>담겨 있음</Text> : undefined} onPress={i === p.plannedDay ? undefined : () => { setPicking(false); p.onAddToDay?.(i); }} />
          ))}
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: ui.page },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: ui.page },
  fill: { width: "100%", height: "100%" },
  hero: { width: "100%", backgroundColor: ui.tint, overflow: "hidden" },
  heroEmpty: { alignItems: "center", justifyContent: "center" },
  // 사진 출처 — 사진 오른쪽 아래 반투명 띠(사진을 가리지 않게 작게)
  // 위아래 3: 작은 글자(fine.credit 14) 띠를 얇게 두려는 배치 값
  credit: { position: "absolute", right: spacing.sm, bottom: spacing.sm, maxWidth: "80%", paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: corner.full, backgroundColor: colors.scrim },
  creditText: { ...fine.credit, color: colors.textWhite },
  back: { position: "absolute", left: spacing.lg },
  body: { paddingHorizontal: ui.gutter, paddingTop: spacing.md },
  metaRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs, marginTop: spacing.xs },
  // 별점 숫자는 굵게 잉크로 — 요약 줄에서 눈이 먼저 가는 값
  rating: { color: ui.ink, fontWeight: type.t1.fontWeight },
  score: { flexDirection: "row", alignItems: "center", gap: spacing.xxs },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs, marginTop: spacing.sm },
  // 작은 라벨 칩(높이 약 24) — 연빨강 면 + 빨강 글자(korean-app-feel.md 배지 brand 톤)
  chip: { flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs, borderRadius: corner.small, backgroundColor: ui.redWeak, maxWidth: "100%" },
  shrink: { flexShrink: 1 },
  grow: { flex: 1 },
  actions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  action: { flex: 1 },
  actionBox: { paddingHorizontal: spacing.sm },
  strip: { paddingHorizontal: ui.gutter, gap: spacing.sm, paddingTop: spacing.sm },
  thumb: { width: STRIP.w, height: STRIP.h, borderRadius: corner.thumb, backgroundColor: ui.tint },
  // 지금 머리에 뜬 사진 — 같은 줄에서 어느 것을 보고 있는지
  thumbOn: { borderWidth: 2, borderColor: ui.ink },
  section: { paddingHorizontal: ui.gutter },
  block: { marginTop: rhythm.block },
  // minHeight 44 = 누르는 영역 최소(주소 줄은 눌러서 복사)
  infoRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm, minHeight: 44 },
  infoLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ui.line },
  miniMap: { height: MINI_MAP_H, borderRadius: corner.card, overflow: "hidden", backgroundColor: ui.tint },
  link: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 44 },
  ytHead: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  ytLink: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.md, paddingVertical: spacing.md, paddingHorizontal: spacing.md, borderRadius: corner.control, backgroundColor: ui.tint },
  // TextLink 안쪽 여백 4만큼 왼쪽으로 당겨 '리뷰' 제목과 글자 줄을 맞춤(CI 50128792054에서 4px 들여써 보였음)
  reviewHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm, marginBottom: spacing.md },
  dim: { flex: 1, backgroundColor: colors.scrim },
  pick: { backgroundColor: ui.page, borderTopLeftRadius: corner.sheet, borderTopRightRadius: corner.sheet, paddingTop: ui.gutter },
  pickTitle: { paddingHorizontal: ui.gutter, paddingBottom: spacing.sm },
});
