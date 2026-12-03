import React from "react";
import { ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import { FadeUp, kit, Press, Top, type } from "@/components/kit";
import { mix, PhotoCard, t, PhotoCardSkeleton } from "@/components/mix";
import { CITY_META, getCityLabel } from "@/constants/cities";
import { getWeatherInfo, weatherIconColor } from "@/domain/weather";
import { seasonalCities } from "@/domain/seasonalCities";
import { corner, iconSize, ui } from "@/styles/foundation";
import { tones } from "@/styles/tones";
import { HomeProps, daysUntil } from "./homeShared";
import { useLatestTalk, useTaviPick } from "./components/sections/shared";
import { CoverGrid, LinkTitle, PhotoTile, PhotoTileRow } from "@/components/express";
import { hasJapanese } from "@/utils/korean";

// 홈 — 정보 구조 B「발견 중심」(2026-12-03 사용자 #50).
// 홈의 질문: "어디가 좋을까, 다른 사람들은 뭘 봤지?" → 위계 1. 큰 사진(가고 싶게 만드는 것) 2. 여행자들이 올린 사진·글 3. 가볼 곳.
// - 내 여행은 맨 위 한 줄(D-day 알약)로 줄이고, 날씨·환율·번역은 맨 아래 작은 줄로 — 필요할 때 찾는 것이라 첫 화면을 차지하지 않음.
// - 여행자 사진은 예전엔 맨 아래 가로 한 줄 맛보기 → 2열 표지(제목·닉네임)로 올림. 사람이 보여야 "가 보고 싶다"가 생김(docs/research/attraction.md).
const CATEGORY_LABEL: Record<string, string> = { attraction: "관광", restaurant: "맛집", cafe: "카페", shopping: "쇼핑" };

function Chip({ icon, color, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; color: string; label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} style={s.chip} scaleTo={0.96} accessibilityLabel={label}>
      <Ionicons name={icon} size={iconSize.s} color={color} />
      <Text style={s.chipLabel} numberOfLines={1}>{label}</Text>
    </Press>
  );
}

export default function HomeScreenView(p: HomeProps) {
  const { width } = useWindowDimensions();
  const { places, openPlace, openMore } = useTaviPick(p.activeTrip?.city ?? "");
  const { posts } = useLatestTalk(40);
  const covers = posts.filter((x) => x.image_urls?.length).slice(0, 6);
  const tiles = places
    .filter((pl) => !hasJapanese(pl.name_ko || pl.name))
    .sort((a, b) => Number(!!b.thumbnail_url) - Number(!!a.thumbnail_url))
    .slice(0, 8);
  const weather = getWeatherInfo(p.weatherCode);
  const trip = p.activeTrip;
  const pre = p.tripPhase?.status === "PRE";
  const season = seasonalCities(new Date().getMonth() + 1);
  const heroW = Math.round(width - kit.gutter * 2 - 40); // 다음 장이 살짝 보이게

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <Top background={mix.bg} />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <FadeUp index={0}>
          <View style={{ paddingHorizontal: kit.gutter, gap: 12 }}>
            <Text style={type.t3}>{p.nickname ? `${p.nickname}님, ` : ""}오늘은 어디를 볼까요?</Text>
            {trip ? (
              <Press onPress={p.onPressMyTrip} style={s.pill} scaleTo={0.97} accessibilityLabel="내 여행 보기">
                <Text style={s.pillText}>
                  {getCityLabel(trip.city)} 여행 {pre ? `D-${daysUntil(trip.start_date)}` : `${p.tripPhase?.dayNumber ?? 1}일차`}
                </Text>
                <Ionicons name="chevron-forward" size={iconSize.s} color={kit.text2} />
              </Press>
            ) : null}
          </View>

          {/* 1순위: 큰 사진 — 여행이 있으면 그 도시에서 가볼 곳, 없으면 이맘때 도시(누르면 그 도시로 여행 만들기) */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={heroW + 12} decelerationRate="fast" contentContainerStyle={{ gap: 12, paddingHorizontal: kit.gutter, paddingTop: 16 }}>
            {/* 저장된 여행을 읽는 동안엔 같은 크기 빈 자리 — 이맘때 도시 카드가 떴다가 여행 장소로 바뀌던 것(2026-11-26에 고친 것, 17회차에 다시 막음) */}
            {!trip && p.tripLoading
              ? [0, 1].map((i) => <PhotoCardSkeleton key={i} style={{ width: heroW }} ratio={4 / 5} />)
              : trip
              ? tiles.slice(0, 5).map((pl) => (
                  <PhotoCard key={pl.id} style={{ width: heroW }} ratio={4 / 5} uri={pl.thumbnail_url} category={pl.category} title={pl.name_ko || pl.name} sub={CATEGORY_LABEL[pl.category ?? ""]} onPress={() => openPlace(pl)} />
                ))
              : season.map(({ city, title }) => (
                  <PhotoCard key={city} style={{ width: heroW }} ratio={4 / 5} image={CITY_META[city].image} title={title} onPress={() => p.onPressCity(city)} />
                ))}
          </ScrollView>
        </FadeUp>

        {/* 2순위: 여행자들이 올린 사진 — 2열 표지(제목·닉네임). 더 보기는 타비톡 */}
        {covers.length ? (
          <FadeUp index={1} style={{ marginTop: 40, gap: 12 }}>
            <LinkTitle title="여행자들의 이야기" onPress={p.onPressTaviTalk} />
            <CoverGrid
              items={covers.map((post) => ({
                key: String(post.id),
                uri: post.image_urls![0],
                title: post.title,
                nickname: post.nickname,
                avatar: post.profile_image_url,
                badge: post.author_badge ?? null,
                onPress: () => p.onPressTaviTalkPost(post.id),
              }))}
            />
          </FadeUp>
        ) : null}

        {/* 3순위: 가볼 곳 */}
        <FadeUp index={2} style={{ marginTop: 40, gap: 12 }}>
          <LinkTitle title={trip ? `${getCityLabel(trip.city)}에서 더 가볼 곳` : "타비 PICK"} onPress={openMore} />
          <PhotoTileRow>
            {(trip ? tiles.slice(5) : tiles).map((pl) => (
              <PhotoTile key={pl.id} uri={pl.thumbnail_url} category={pl.category} title={pl.name_ko || pl.name} sub={CATEGORY_LABEL[pl.category ?? ""] ?? undefined} onPress={() => openPlace(pl)} />
            ))}
          </PhotoTileRow>
        </FadeUp>

        {/* 맨 아래: 필요할 때 찾는 도구 — 값이 보이는 작은 칩 한 줄 */}
        <FadeUp index={3} style={{ marginTop: 40, gap: 12 }}>
          <Text style={[s.blockTitle, { paddingHorizontal: kit.gutter }]}>여행 도구</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: kit.gutter }}>
            <Chip icon={weather.icon} color={weatherIconColor(weather.icon)} label={`${getCityLabel(p.city)} ${p.temperature !== null ? `${Math.round(p.temperature)}°` : "날씨"}`} onPress={p.onPressWeather} />
            <Chip icon="cash" color={tones.green.fg} label={p.exchangeRate !== null ? `100엔 ${Math.round(p.exchangeRate)}원` : "환율"} onPress={p.onPressExchange} />
            <Chip icon="language" color={ui.body} label="번역" onPress={p.onPressTranslation} />
            <Chip icon="shield-checkmark" color={tones.orange.fg} label="여행 경보" onPress={p.onPressTravelAlert} />
          </ScrollView>
        </FadeUp>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  pill: { flexDirection: "row", alignSelf: "flex-start", alignItems: "center", gap: 4, height: 36, paddingHorizontal: 14, borderRadius: corner.full, backgroundColor: ui.tint },
  pillText: { ...t.sub, color: ui.ink, fontWeight: "600" },
  blockTitle: { ...type.t5, fontWeight: "700" },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, height: 40, paddingHorizontal: 14, borderRadius: corner.card, backgroundColor: ui.tint },
  chipLabel: { ...t.sub, color: ui.ink, fontWeight: "600" },
});
