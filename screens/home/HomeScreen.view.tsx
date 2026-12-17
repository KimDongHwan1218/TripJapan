import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import { Asset, Button, FadeUp, kit, Press, Top } from "@/components/kit";
import { mix, PhotoCard } from "@/components/mix";
import { CITY_META, getCityLabel, type TripCity } from "@/constants/cities";
import { getWeatherInfo, weatherIconColor } from "@/domain/weather";
import { seasonalCities } from "@/domain/seasonalCities";
import { scheduleItemStates } from "@/domain/scheduleStatus";
import { corner, iconSize, rhythm, role, ui } from "@/styles/foundation";
import { colors } from "@/styles/colors";
import { tones } from "@/styles/tones";
import { HomeProps, daysUntil, fmtTripRange } from "./homeShared";
import { useLatestTalk, useTaviPick } from "./components/sections/shared";
import { LinkTitle, PhotoStrip, PhotoTile, PhotoTileRow } from "@/components/express";
import { hasJapanese } from "@/utils/korean";
import { PLACE_CATEGORY_LABEL } from "@/constants/placeCategories";

// 홈 — 정보 구조 A「여행 중심」(2026-12-03 사용자 #50: 화면마다 무엇을 먼저 보여야 하나부터).
// 홈의 질문은 하나: "내 여행, 지금 뭘 하면 되지?" → 위계 1. 내 여행(언제·어디·얼마나 준비됐나) 2. 오늘(첫날) 일정 3. 그 도시의 날씨·환율.
// - 여행이 없으면 1순위는 "여행 만들기" 하나 — 도시 사진은 만들기의 첫 단계(누르면 그 도시로 만들기)로만.
// - 뺀 것: 타비톡 바로가기 칸(탭 바와 중복).
// 시안 D·홈 선택지 4(2026-12-03 사용자 #53~#55, docs/research/ia-pages.md): 타비톡이 탭에서 빠지므로 앱을 켤 때 '새로운 것'이 보일 자리가 홈뿐
// → 여행자 사진 한 줄을 내 여행 바로 아래(2순위)로. 날씨·환율 보드는 여행 중에만 크게, 그 밖엔 한 줄(여행 전 30일 동안 매일 볼 숫자가 아님).
const CATEGORY_LABEL: Record<string, string> = { attraction: "관광", restaurant: "맛집", cafe: "카페", shopping: "쇼핑" };

function SmallTool({ icon, color, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; color: string; label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} outerStyle={{ flex: 1 }} style={s.small} scaleTo={0.96} accessibilityLabel={label}>
      <Ionicons name={icon} size={iconSize.m} color={color} />
      <Text style={s.smallLabel} numberOfLines={1}>{label}</Text>
    </Press>
  );
}

function hhmm(time?: string | null) {
  if (!time || time.startsWith("00:00")) return "";
  return time.slice(0, 5);
}

export default function HomeScreenView(p: HomeProps) {
  const { places, openPlace, openMore } = useTaviPick(p.activeTrip?.city ?? "");
  const { posts } = useLatestTalk(40);
  const photos = posts.filter((x) => x.image_urls?.length).slice(0, 12);
  const tiles = places
    .filter((pl) => !hasJapanese(pl.name_ko || pl.name))
    .sort((a, b) => Number(!!b.thumbnail_url) - Number(!!a.thumbnail_url))
    .slice(0, 8);
  const weather = getWeatherInfo(p.weatherCode);
  const trip = p.activeTrip;
  const pre = p.tripPhase?.status === "PRE";
  const ongoing = p.tripPhase?.status === "ONGOING";
  const diff = p.exchangeRateDiff;
  const up = diff !== null && diff > 0;
  const season = seasonalCities(new Date().getMonth() + 1);
  const totalDays = p.tripPhase?.totalDays ?? 0;
  const states = p.dayDate ? scheduleItemStates(p.dayDate, p.todaySchedules) : [];
  const headline = trip
    ? pre
      ? `${getCityLabel(trip.city)} 여행까지\n${daysUntil(trip.start_date)}일 남았어요`
      : `${getCityLabel(trip.city)} 여행\n${p.tripPhase?.dayNumber ?? 1}일차예요`
    : p.tripLoading
      ? `${p.nickname ? `${p.nickname}님, ` : ""}\n `
      : `${p.nickname ? `${p.nickname}님, ` : ""}\n어디로 떠나볼까요?`;

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <Top background={mix.bg} />
      <ScrollView contentContainerStyle={{ paddingBottom: rhythm.block }} showsVerticalScrollIndicator={false}>
        <FadeUp index={0}>
          <Text style={[role.headline, { paddingHorizontal: kit.gutter }]}>{headline}</Text>

          {trip ? (
            <>
              {/* 1순위: 내 여행 — 언제·얼마나 채웠나. 준비 진행도가 다음 할 일을 알려 줌 */}
              <Press onPress={p.onPressMyTrip} style={s.trip} scaleTo={0.98} accessibilityLabel="내 여행 보기">
                <Asset image={(CITY_META[trip.city as TripCity] ?? CITY_META.Tokyo).image} size={56} />
                <View style={{ flex: 1, gap: rhythm.tight }}>
                  <Text style={role.date}>{fmtTripRange(trip)}</Text>
                  <Text style={role.meta}>
                    {p.plannedCount ? `${totalDays}일 중 ${p.filledDays}일 계획 · 장소 ${p.plannedCount}곳` : "아직 일정이 비어 있어요"}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={iconSize.s} color={kit.text3} />
              </Press>

              {/* 2순위: 오늘(떠나기 전엔 첫날) 할 일 — 지난 곳은 흐리게, 다음 갈 곳만 빨강 */}
              <View style={s.block}>
                <Text style={s.blockTitle}>{pre ? "첫날 일정" : "오늘 일정"}</Text>
                {p.todaySchedules.length ? (
                  p.todaySchedules.slice(0, 4).map((it, i) => {
                    const st = states[i] ?? "later";
                    return (
                      <View key={it.id} style={s.plan}>
                        <Text style={[s.planTime, st === "now" ? { color: colors.primary } : null]}>{hhmm(it.time) || `${i + 1}`}</Text>
                        <Text
                          style={[role.cardTitle, { flex: 1 }, st === "done" ? { color: kit.text3 } : st === "now" ? { color: colors.primary, fontWeight: "700" } : null]}
                          numberOfLines={1}
                        >
                          {it.activity || it.place_name}
                        </Text>
                      </View>
                    );
                  })
                ) : (
                  <Text style={role.meta}>가고 싶은 곳을 담으면 여기에 순서대로 보여요</Text>
                )}
                {p.todaySchedules.length > 4 ? <Text style={role.meta}>외 {p.todaySchedules.length - 4}곳</Text> : null}
                <Button label={p.todaySchedules.length ? "일정 전체 보기" : "일정 채우기"} variant="weak" onPress={p.onPressMyTrip} style={{ marginTop: rhythm.tight }} /* 줄 간격 12 + 4 = 16(group): 목록과 버튼은 한 구역 안의 다른 묶음 */ />
              </View>
            </>
          ) : p.tripLoading ? (
            <View style={{ height: 160, marginTop: rhythm.group }} />
          ) : (
            <>
              {/* 여행이 없을 땐 할 일이 하나뿐 — 만들기. 도시 사진은 그 첫 단계 */}
              <View style={{ paddingHorizontal: kit.gutter, marginTop: rhythm.group }}>
                <Button label="새 여행 만들기" onPress={p.onPressMyTrip} />
              </View>
              <Text style={[s.blockTitle, { paddingHorizontal: kit.gutter, marginTop: rhythm.block }]}>이맘때 가기 좋은 도시</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: rhythm.item, paddingHorizontal: kit.gutter, paddingTop: rhythm.item }}>
                {season.map(({ city, title }) => (
                  <PhotoCard key={city} style={{ width: 200 }} ratio={4 / 5} image={CITY_META[city].image} title={title} onPress={() => p.onPressCity(city)} />
                ))}
              </ScrollView>
            </>
          )}
        </FadeUp>

        {/* 2순위(선택지 4): 다른 여행자의 사진 — 타비톡 탭이 없는 시안 D에서 커뮤니티가 보이는 첫 자리 */}
        {photos.length > 0 && (
          <FadeUp index={1} style={{ marginTop: trip ? rhythm.chapter : rhythm.block, gap: rhythm.item }}>
            <LinkTitle title="여행자들의 사진" onPress={p.onPressTaviTalk} />
            <PhotoStrip items={photos.map((post) => ({ key: String(post.id), uri: post.image_urls![0], onPress: () => p.onPressTaviTalkPost(post.id) }))} />
          </FadeUp>
        )}

        {/* 3순위: 그 도시의 날씨·환율. 여행 중에만 크게 — 여행 전·여행 없음은 한 줄 */}
        {!ongoing ? (
          <FadeUp index={2} style={s.board}>
            <View style={s.row}>
              <Press onPress={p.onPressWeather} outerStyle={{ flex: 1 }} style={s.line} scaleTo={0.97} accessibilityLabel="날씨">
                <Ionicons name={weather.icon} size={iconSize.m} color={weatherIconColor(weather.icon)} />
                <Text style={s.smallLabel} numberOfLines={1}>{getCityLabel(p.city)} {p.temperature !== null ? `${Math.round(p.temperature)}°` : "—"}</Text>
              </Press>
              <Press onPress={p.onPressExchange} outerStyle={{ flex: 1 }} style={s.line} scaleTo={0.97} accessibilityLabel="환율">
                <Ionicons name="cash" size={iconSize.m} color={tones.green.fg} />
                <Text style={s.smallLabel} numberOfLines={1}>100엔 {p.exchangeRate !== null ? `${Math.round(p.exchangeRate)}원` : "—"}</Text>
              </Press>
              <SmallTool icon="language" color={ui.body} label="번역" onPress={p.onPressTranslation} />
              {/* 여행 경보 입구는 홈뿐 — 여행 전·여행 없음에도 있어야 함(정작 확인할 때, 17회차 버그 찾기) */}
              <SmallTool icon="shield-checkmark" color={tones.orange.fg} label="여행 경보" onPress={p.onPressTravelAlert} />
            </View>
          </FadeUp>
        ) : (
        <FadeUp index={2} style={s.board}>
          <Text style={s.blockTitle}>{trip ? `${getCityLabel(p.city)} 여행 준비` : "떠나기 전에"}</Text>
          <View style={s.row}>
            <Press onPress={p.onPressWeather} outerStyle={{ flex: 1 }} style={s.half} scaleTo={0.97} accessibilityLabel="날씨">
              <View style={s.halfHead}>
                <Text style={role.label}>{getCityLabel(p.city)} 날씨</Text>
                <Ionicons name={weather.icon} size={iconSize.m} color={weatherIconColor(weather.icon)} />
              </View>
              <Text style={role.number}>{p.temperature !== null ? `${Math.round(p.temperature)}°` : "—"}</Text>
              <Text style={role.meta}>{weather.label || (p.weatherFailed ? "불러오지 못했어요" : "불러오는 중")}</Text>
            </Press>
            <Press onPress={p.onPressExchange} outerStyle={{ flex: 1 }} style={s.half} scaleTo={0.97} accessibilityLabel="환율">
              <View style={s.halfHead}>
                <Text style={role.label}>100엔</Text>
                <Ionicons name="cash" size={iconSize.m} color={tones.green.fg} />
              </View>
              <Text style={role.number}>{p.exchangeRate !== null ? `${Math.round(p.exchangeRate)}원` : "—"}</Text>
              <Text style={[role.meta, { fontVariant: role.figure.fontVariant }, diff ? { color: up ? colors.danger : colors.fall } : null]}>
                {diff ? `어제보다 ${up ? "▲" : "▼"}${Math.abs(diff)}` : p.exchangeRate === null && p.exchangeRateFailed ? "불러오지 못했어요" : "오늘 환율"}
              </Text>
            </Press>
          </View>
          <View style={s.row}>
            <SmallTool icon="language" color={ui.body} label="번역" onPress={p.onPressTranslation} />
            <SmallTool icon="shield-checkmark" color={tones.orange.fg} label="여행 경보" onPress={p.onPressTravelAlert} />
          </View>
        </FadeUp>
        )}

        {/* 4순위: 일정에 담을 후보 — 여행 도시가 있으면 그 도시 */}
        <FadeUp index={3} style={{ marginTop: rhythm.block, gap: rhythm.item }}>
          <LinkTitle title={trip ? `${getCityLabel(trip.city)}에서 가볼 곳` : "요즘 많이 찾는 곳"} onPress={openMore} />
          <PhotoTileRow>
            {tiles.map((pl) => (
              <PhotoTile
                key={pl.id}
                uri={pl.thumbnail_url}
                category={pl.category}
                title={pl.name_ko || pl.name}
                sub={CATEGORY_LABEL[pl.category ?? ""] ?? undefined}
                onPress={() => openPlace(pl)}
              />
            ))}
          </PhotoTileRow>
        </FadeUp>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  trip: { flexDirection: "row", alignItems: "center", gap: rhythm.item, marginHorizontal: kit.gutter, marginTop: rhythm.group, padding: rhythm.group, borderRadius: corner.card, backgroundColor: ui.tint },
  // 구역 제목↔첫 줄도 줄↔줄도 12(item) — 제목은 크기·굵기로 구분되고, 목록이 한 덩어리로 읽힘
  block: { paddingHorizontal: kit.gutter, marginTop: rhythm.block, gap: rhythm.item },
  blockTitle: role.sectionTitle,
  plan: { flexDirection: "row", alignItems: "center", gap: rhythm.item },
  planTime: { ...role.time, width: 44 },
  board: { paddingHorizontal: kit.gutter, paddingTop: rhythm.block, gap: rhythm.inner },
  row: { flexDirection: "row", gap: 8 },
  half: { padding: 18, gap: 2, borderRadius: corner.card, backgroundColor: ui.tint },
  halfHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  small: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 52, borderRadius: corner.card, backgroundColor: ui.tint },
  line: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 52, paddingHorizontal: 8, borderRadius: corner.card, backgroundColor: ui.tint },
  smallLabel: { ...role.label, fontVariant: role.figure.fontVariant },
});
