import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import { Asset, FadeUp, kit, ListRow, MoreRow, PlaceAsset, Press, Top, type } from "@/components/kit";
import { CategoryBar, mix, PhotoCard, t, ToolButton } from "@/components/mix";
import { CITY_META, getCityLabel, type TripCity } from "@/constants/cities";
import { getWeatherInfo } from "@/domain/weather";
import { seasonalCities } from "@/domain/seasonalCities";
import { corner, iconSize, text, ui } from "@/styles/foundation";
import { colors } from "@/styles/colors";
import { tones } from "@/styles/tones";
import { HomeProps, daysUntil } from "./homeShared";
import { useLatestTalk, useTaviPick } from "./components/sections/shared";
import { LinkTitle, PhotoStrip, PhotoTile, PhotoTileRow } from "@/components/express";
import { hasJapanese } from "@/utils/korean";

// 홈 — 흰 바탕에 큰 제목, 구역은 여백으로 나눔. 맨 위는 이맘때 가기 좋은 도시(누르면 그 도시로 여행 만들기),
// 그 아래 대시보드 위젯은 테두리 없이 연한 면 + 큰 숫자(토스 방식). 테두리 칸은 AI 디자인처럼 보였음(2026-11-07 사용자).
const CATEGORY_LABEL: Record<string, string> = { attraction: "관광", restaurant: "맛집", cafe: "카페", shopping: "쇼핑" };

// 날씨 아이콘은 선 모양으로(없으면 그대로)
const outline = (name: keyof typeof Ionicons.glyphMap) =>
  (`${name}-outline` in Ionicons.glyphMap ? `${name}-outline` : name) as keyof typeof Ionicons.glyphMap;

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
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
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

        {/* 날씨·환율(2026-11-26 캔버스 6차 A, 사용자 채택): 회색 칸 다섯 개가 같은 무게라 눈 갈 곳이 없었음 →
            면을 걷고 위아래 선 두 줄, 숫자만 크게(text.figure). 아이콘은 잉크 한 톤 선, 색은 환율 오르내림에만 */}
        <FadeUp index={1} style={s.board}>
          <View style={s.figures}>
            <Press onPress={p.onPressWeather} outerStyle={{ flex: 1 }} style={s.figure} scaleTo={0.97} accessibilityLabel="날씨">
              <View style={s.figureHead}>
                <Ionicons name={outline(weather.icon)} size={iconSize.s} color={ui.ink} />
                <Text style={text.t7}>{getCityLabel(p.city)} 날씨</Text>
              </View>
              <Text style={text.figure}>{p.temperature !== null ? `${Math.round(p.temperature)}°` : "—"}</Text>
              <Text style={text.t7}>{weather.label || (p.weatherFailed ? "불러오지 못했어요" : "불러오는 중")}</Text>
            </Press>
            <View style={s.vline} />
            <Press onPress={p.onPressExchange} outerStyle={{ flex: 1 }} style={s.figure} scaleTo={0.97} accessibilityLabel="환율">
              <View style={s.figureHead}>
                <Ionicons name="cash-outline" size={iconSize.s} color={ui.ink} />
                <Text style={text.t7}>100엔</Text>
              </View>
              <Text style={text.figure}>
                {p.exchangeRate !== null ? Math.round(p.exchangeRate) : "—"}
                {p.exchangeRate !== null ? <Text style={[text.t3, { fontWeight: "400" }]}>원</Text> : null}
              </Text>
              <Text style={text.t7}>
                {diff ? "어제보다 " : "오늘 환율"}
                {diff ? <Text style={[text.t7, { color: up ? colors.danger : colors.fall }]}>{`${up ? "▲" : "▼"}${Math.abs(diff)}`}</Text> : null}
              </Text>
            </Press>
          </View>
          <View style={s.tools}>
            <ToolButton icon="language-outline" label="번역" onPress={p.onPressTranslation} />
            <ToolButton icon="shield-checkmark-outline" label="여행 경보" onPress={p.onPressTravelAlert} />
            <ToolButton icon="chatbubbles-outline" label="타비톡" onPress={p.onPressTaviTalk} />
          </View>
        </FadeUp>

        {/* 아래는 표현 층(components/express): 장소는 사진 가로 카드, 사람들이 올린 사진은 2열 표지.
            예전엔 장소 목록과 글 목록이 같은 줄 모양으로 이어져 "목록 두 개"처럼 보였음(2026-11-14 사용자) */}
        <FadeUp index={2} style={{ marginTop: 36, gap: 12 }}>
          <LinkTitle title={trip ? `${getCityLabel(trip.city)}에서 가볼 곳` : "타비 PICK"} onPress={openMore} />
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

        {/* 사람들의 사진은 피드가 아니라 맛보기 — 정사각 사진만 가로 한 줄, 제목을 누르면 타비톡(2026-11-16 사용자, 2차 시안) */}
        {photos.length ? (
          <FadeUp index={3} style={{ marginTop: 36, gap: 12 }}>
            <LinkTitle title="여행자들의 사진" onPress={p.onPressTaviTalk} />
            <PhotoStrip items={photos.slice(0, 12).map((post) => ({ key: String(post.id), uri: post.image_urls![0], onPress: () => p.onPressTaviTalkPost(post.id) }))} />
          </FadeUp>
        ) : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  // 선으로 가두면 표처럼 딱딱해 보였음(2026-11-26 사용자) → 선 없이 여백으로만 나눔. 두 칸은 같은 너비·같은 시작점
  board: { paddingHorizontal: kit.gutter, paddingTop: 36 },
  // 날씨·환율을 둥근 테두리 판 하나에 — 면 없이 두면 "툭 던져둔 느낌"(사용자), 칸 다섯 개는 산만했음. 색 없는 테두리 하나로만 묶음
  figures: { flexDirection: "row", paddingVertical: 22, borderRadius: corner.card, borderWidth: 1, borderColor: ui.line },
  vline: { width: 1, backgroundColor: ui.line, marginVertical: 6 },
  // 칸 가운데 정렬 — 왼쪽 정렬이면 날씨가 화면 왼쪽 끝에 붙어 보이고 아래 도구 줄(가운데)과 축이 어긋났음(2026-11-26 사용자)
  figure: { gap: 4, alignItems: "center" },
  figureHead: { flexDirection: "row", alignItems: "center", gap: 6 },
  tools: { flexDirection: "row", marginTop: 20 },
});
