import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import { Asset, FadeUp, kit, ListRow, MoreRow, PlaceAsset, Press, Section, Top, type } from "@/components/kit";
import { CategoryBar, mix, PhotoCard, t } from "@/components/mix";
import { CITY_META, getCityLabel, type TripCity } from "@/constants/cities";
import { getWeatherInfo, weatherIconColor } from "@/domain/weather";
import { seasonalCities } from "@/domain/seasonalCities";
import { corner, iconSize, rhythm, ui } from "@/styles/foundation";
import { colors } from "@/styles/colors";
import { tones } from "@/styles/tones";
import { HomeProps, daysUntil } from "./homeShared";
import { useLatestTalk, useTaviPick } from "./components/sections/shared";
import { PhotoStrip, PhotoTile, PhotoTileRow } from "@/components/express";
import { hasJapanese } from "@/utils/korean";

// 홈 — 흰 바탕에 큰 제목, 구역은 여백으로 나눔. 맨 위는 이맘때 가기 좋은 도시(누르면 그 도시로 여행 만들기),
// 그 아래 대시보드 위젯은 테두리 없이 연한 면 + 큰 숫자(토스 방식). 테두리 칸은 AI 디자인처럼 보였음(2026-11-07 사용자).
const CATEGORY_LABEL: Record<string, string> = { attraction: "관광", restaurant: "맛집", cafe: "카페", shopping: "쇼핑" };

function SmallTool({ icon, color, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; color: string; label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} outerStyle={{ flex: 1 }} style={s.small} scaleTo={0.96} accessibilityLabel={label}>
      <Ionicons name={icon} size={iconSize.m} color={color} />
      <Text style={s.smallLabel} numberOfLines={1}>{label}</Text>
    </Press>
  );
}

export default function HomeScreenView(p: HomeProps) {
  const { places, openPlace, openMore } = useTaviPick(p.activeTrip?.city ?? "");
  const { posts } = useLatestTalk(40);
  const photos = posts.filter((x) => x.image_urls?.length);
  // 사진 있는 곳 먼저, 이름에 일본어가 남은 곳은 뺌("ローソン"이 그대로 떴음 — 일본어 금지, DESIGN.md)
  const tiles = places
    .filter((pl) => !hasJapanese(pl.name_ko || pl.name))
    .sort((a, b) => Number(!!b.thumbnail_url) - Number(!!a.thumbnail_url))
    .slice(0, 8);
  const weather = getWeatherInfo(p.weatherCode);
  const trip = p.activeTrip;
  const pre = p.tripPhase?.status === "PRE";
  const diff = p.exchangeRateDiff;
  const up = diff !== null && diff > 0;
  const season = seasonalCities(new Date().getMonth() + 1);
  const headline = trip
    ? pre
      ? `${getCityLabel(trip.city)} 여행까지\n${daysUntil(trip.start_date)}일 남았어요`
      : `${getCityLabel(trip.city)} 여행\n${p.tripPhase?.dayNumber ?? 1}일차예요`
    : p.tripLoading
      ? `${p.nickname ? `${p.nickname}님, ` : ""}\n `
      : `${p.nickname ? `${p.nickname}님, ` : ""}\n여행을 떠나볼까요?`;

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <Top background={mix.bg} />
      <ScrollView contentContainerStyle={{ paddingBottom: rhythm.block }} showsVerticalScrollIndicator={false}>
        <FadeUp index={0}>
          <Text style={[type.t2, { paddingHorizontal: kit.gutter }]}>{headline}</Text>
          {trip ? (
            <View style={{ marginTop: 12 }}>
              <ListRow
                left={<Asset image={(CITY_META[trip.city as TripCity] ?? CITY_META.Tokyo).image} size={48} />}
                title={p.todaySchedules[0]?.activity ?? "일정을 채워보세요"}
                sub="내 여행 보기"
                arrow
                onPress={p.onPressMyTrip}
              />
            </View>
          ) : p.tripLoading ? (
            // 읽는 동안은 내 여행 줄 자리만 비워 둠(도시 카드를 그렸다 지우지 않게)
            <View style={{ height: 76, marginTop: 12 }} />
          ) : (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: kit.gutter, paddingTop: 16 }}>
                {season.map(({ city, title }) => (
                  <PhotoCard key={city} style={{ width: 200 }} ratio={4 / 5} image={CITY_META[city].image} title={title} onPress={() => p.onPressCity(city)} />
                ))}
              </ScrollView>
            </>
          )}
        </FadeUp>

        {/* 구역 간격은 리듬 토큰만(2026-12-02 오토파일럿): 정보 층 안은 block 32, 표현 층으로 넘어갈 때 chapter 56.
            예전엔 28/36 손 숫자라 위젯과 사진 구역 사이가 애매하게 붙어 보였음 */}
        <FadeUp index={1}>
          <Section style={s.board}>
            <View style={s.row}>
              <Press onPress={p.onPressWeather} outerStyle={{ flex: 1 }} style={s.half} scaleTo={0.97} accessibilityLabel="날씨">
                <View style={s.halfHead}>
                  <Text style={[t.sub, { color: ui.ink, fontWeight: "600" }]}>{getCityLabel(p.city)} 날씨</Text>
                  <Ionicons name={weather.icon} size={iconSize.m} color={weatherIconColor(weather.icon)} />
                </View>
                <Text style={type.t2}>{p.temperature !== null ? `${Math.round(p.temperature)}°` : "—"}</Text>
                <Text style={t.sub}>{weather.label || (p.weatherFailed ? "불러오지 못했어요" : "불러오는 중")}</Text>
              </Press>
              <Press onPress={p.onPressExchange} outerStyle={{ flex: 1 }} style={s.half} scaleTo={0.97} accessibilityLabel="환율">
                <View style={s.halfHead}>
                  <Text style={[t.sub, { color: ui.ink, fontWeight: "600" }]}>100엔</Text>
                  <Ionicons name="cash" size={iconSize.m} color={tones.green.fg} />
                </View>
                <Text style={type.t2}>{p.exchangeRate !== null ? `${Math.round(p.exchangeRate)}원` : "—"}</Text>
                <Text style={[t.sub, diff ? { color: up ? colors.danger : colors.fall } : null]}>
                  {diff ? `어제보다 ${up ? "▲" : "▼"}${Math.abs(diff)}` : p.exchangeRate === null && p.exchangeRateFailed ? "불러오지 못했어요" : "오늘 환율"}
                </Text>
              </Press>
            </View>
            <View style={s.row}>
              <SmallTool icon="language" color={ui.body} label="번역" onPress={p.onPressTranslation} />
              <SmallTool icon="shield-checkmark" color={tones.orange.fg} label="여행 경보" onPress={p.onPressTravelAlert} />
              <SmallTool icon="chatbubbles" color={ui.body} label="타비톡" onPress={p.onPressTaviTalk} />
            </View>
          </Section>
        </FadeUp>

        {/* 아래는 표현 층(components/express): 장소는 사진 가로 카드, 사람들이 올린 사진은 2열 표지.
            예전엔 장소 목록과 글 목록이 같은 줄 모양으로 이어져 "목록 두 개"처럼 보였음(2026-11-14 사용자) */}
        <FadeUp index={2}>
          <Section space="chapter" large title={trip ? `${getCityLabel(trip.city)}에서 가볼 곳` : "타비 PICK"} onPress={openMore}>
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
          </Section>
        </FadeUp>

        {/* 사람들의 사진은 피드가 아니라 맛보기 — 정사각 사진만 가로 한 줄, 제목을 누르면 타비톡(2026-11-16 사용자, 2차 시안) */}
        {photos.length ? (
          <FadeUp index={3}>
            <Section large title="여행자들의 사진" onPress={p.onPressTaviTalk}>
              <PhotoStrip items={photos.slice(0, 12).map((post) => ({ key: String(post.id), uri: post.image_urls![0], onPress: () => p.onPressTaviTalkPost(post.id) }))} />
            </Section>
          </FadeUp>
        ) : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  board: { paddingHorizontal: kit.gutter, gap: 8 },
  row: { flexDirection: "row", gap: 8 },
  half: { padding: 18, gap: 2, borderRadius: corner.card, backgroundColor: ui.tint },
  halfHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  small: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 52, borderRadius: corner.card, backgroundColor: ui.tint },
  smallLabel: { ...t.sub, color: ui.ink, fontWeight: "600" },
});
