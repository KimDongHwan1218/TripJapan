import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import { Asset, FadeUp, kit, ListRow, MoreRow, PlaceAsset, Press, Top, type } from "@/components/kit";
import { CategoryBar, mix, PhotoCard, t } from "@/components/mix";
import { CITY_META, getCityLabel, type TripCity } from "@/constants/cities";
import { getWeatherInfo } from "@/domain/weather";
import { seasonalCities } from "@/domain/seasonalCities";
import { getCategoryLabel } from "@/screens/community/utils/postSelectors";
import { corner, iconSize, ui } from "@/styles/foundation";
import { colors } from "@/styles/colors";
import { CATEGORY_TONE, tones, type ToneKey } from "@/styles/tones";
import { HomeProps, daysUntil } from "./homeShared";
import { PICK_CATEGORIES, PLACE_CATEGORY_LABEL, timeAgo, useLatestTalk, useTaviPick } from "./components/sections/shared";

// 홈 — 흰 바탕에 큰 제목, 구역은 여백으로 나눔. 맨 위는 검색창 대신 이맘때 가기 좋은 도시(누르면 그 도시로 여행 만들기),
// 그 아래 날씨·환율·도구 대시보드. 위젯은 파스텔 면 없이 테두리만, 아이콘 색은 유지(2026-11-07 사용자).
const CATS = PICK_CATEGORIES.map((c) => ({
  key: c.key,
  label: c.label,
  icon: ({ all: "compass", attraction: "location", restaurant: "restaurant", cafe: "cafe", shopping: "bag-handle" } as const)[c.key],
  tone: (CATEGORY_TONE[c.key] ?? "teal") as ToneKey,
}));

function Section({ title, children, index }: { title: string; children: React.ReactNode; index: number }) {
  return (
    <FadeUp index={index} style={{ marginTop: 36 }}>
      <Text style={[type.t3, { paddingHorizontal: kit.gutter, marginBottom: 8 }]}>{title}</Text>
      {children}
    </FadeUp>
  );
}

function SmallTool({ icon, tone, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; tone: ToneKey; label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} outerStyle={{ flex: 1 }} style={s.small} scaleTo={0.95} accessibilityLabel={label}>
      <Ionicons name={icon} size={iconSize.l} color={tones[tone].fg} />
      <Text style={s.smallLabel}>{label}</Text>
    </Press>
  );
}

export default function HomeScreenView(p: HomeProps) {
  const { cat, setCat, places, openPlace, openMore } = useTaviPick();
  const { posts } = useLatestTalk(3);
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
          ) : (
            <>
              <Text style={[t.sub, { paddingHorizontal: kit.gutter, marginTop: 4 }]}>이맘때 가기 좋은 곳이에요</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: kit.gutter, paddingTop: 16 }}>
                {season.map(({ city, note }) => (
                  <PhotoCard key={city} style={{ width: 200 }} ratio={4 / 5} image={CITY_META[city].image} title={CITY_META[city].label.ko} sub={note} onPress={() => p.onPressCity(city)} />
                ))}
              </ScrollView>
            </>
          )}
        </FadeUp>

        <FadeUp index={1} style={s.board}>
          <View style={s.row}>
            <Press onPress={p.onPressWeather} outerStyle={{ flex: 1 }} style={s.half} scaleTo={0.97} accessibilityLabel="날씨">
              <View style={s.halfHead}>
                <Text style={[t.sub, { color: ui.ink, fontWeight: "600" }]}>{getCityLabel(p.city)} 날씨</Text>
                <Ionicons name={weather.icon} size={iconSize.m} color={tones.blue.fg} />
              </View>
              <Text style={type.t2}>{p.temperature !== null ? `${Math.round(p.temperature)}°` : "—"}</Text>
              <Text style={t.sub}>{weather.label || "불러오는 중"}</Text>
            </Press>
            <Press onPress={p.onPressExchange} outerStyle={{ flex: 1 }} style={s.half} scaleTo={0.97} accessibilityLabel="환율">
              <View style={s.halfHead}>
                <Text style={[t.sub, { color: ui.ink, fontWeight: "600" }]}>100엔</Text>
                <Ionicons name="cash" size={iconSize.m} color={tones.green.fg} />
              </View>
              <Text style={type.t2}>{p.exchangeRate !== null ? `${Math.round(p.exchangeRate)}원` : "—"}</Text>
              <Text style={[t.sub, diff ? { color: up ? colors.danger : colors.fall } : null]}>
                {diff ? `어제보다 ${up ? "▲" : "▼"}${Math.abs(diff)}` : "오늘 환율"}
              </Text>
            </Press>
          </View>
          <View style={s.row}>
            <SmallTool icon="language" tone="purple" label="번역" onPress={p.onPressTranslation} />
            <SmallTool icon="shield-checkmark" tone="orange" label="여행 경보" onPress={p.onPressTravelAlert} />
            <SmallTool icon="chatbubbles" tone="yellow" label="타비톡" onPress={p.onPressTaviTalk} />
          </View>
        </FadeUp>

        <Section title="타비 PICK" index={2}>
          <CategoryBar
            colored
            items={CATS}
            value={cat.key}
            onChange={(k) => {
              const next = PICK_CATEGORIES.find((c) => c.key === k);
              if (next) setCat(next);
            }}
          />
          <View style={{ paddingTop: 8, minHeight: 288 }}>
            {places.slice(0, 4).map((pl) => (
              <ListRow
                key={pl.id}
                left={<PlaceAsset uri={pl.thumbnail_url} category={pl.category} size={48} />}
                title={pl.name_ko || pl.name}
                sub={PLACE_CATEGORY_LABEL[pl.category ?? ""]}
                onPress={() => openPlace(pl)}
              />
            ))}
          </View>
          <MoreRow label={`${cat.label} 더 보기`} onPress={openMore} />
        </Section>

        <Section title="타비톡" index={3}>
          {posts.map((post) => (
            <ListRow
              key={post.id}
              left={<Asset icon="chatbubble-ellipses" />}
              title={post.title || post.content}
              sub={`${post.nickname} · ${getCategoryLabel(post.category) || "자유게시판"} · ${timeAgo(post.created_at)}`}
              onPress={() => p.onPressTaviTalkPost(post.id)}
            />
          ))}
          <MoreRow label="타비톡 더 보기" onPress={p.onPressTaviTalk} />
        </Section>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  board: { paddingHorizontal: kit.gutter, paddingTop: 28, gap: 8 },
  row: { flexDirection: "row", gap: 8 },
  half: { padding: 16, gap: 2, borderRadius: corner.control, borderWidth: 1, borderColor: ui.line },
  halfHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 },
  small: { alignItems: "center", gap: 6, paddingVertical: 14, borderRadius: corner.control, borderWidth: 1, borderColor: ui.line },
  smallLabel: { ...t.sub, color: ui.ink, fontWeight: "600" },
});
