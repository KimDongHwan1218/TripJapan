import React from "react";
import { ScrollView, View } from "react-native";
import Text from "@/components/ui/Text";
import { Asset, FadeUp, kit, ListRow, MoreRow, PlaceAsset, Top, type } from "@/components/kit";
import { CategoryBar, Glyph, mix, PhotoCard, SearchPill, ToolButton } from "@/components/mix";
import { CITY_META, getCityLabel, type TripCity } from "@/constants/cities";
import { getWeatherInfo } from "@/domain/weather";
import { getCategoryLabel } from "@/screens/community/utils/postSelectors";
import { BOARD_TONE, CATEGORY_TONE, type ToneKey } from "@/styles/tones";
import { HomeVariantProps, daysUntil } from "./homeVariantShared";
import { PICK_CATEGORIES, PLACE_CATEGORY_LABEL, timeAgo, useLatestTalk, useTaviPick } from "./components/sections/shared";

// 홈 시안 G "토스 강하게" — 토스의 말투·글자·색 쓰는 법에 믹스형 배치(검색 알약, 카테고리 바, 가로 사진 카드).
// 흰 바탕에 큰 제목, 회색 면은 쓰지 않고 구역은 여백으로 나눔. 아이콘은 배경 칸 없이 아이콘 자체에 색(2026-11-05 사용자).
const CITIES: TripCity[] = ["Tokyo", "Osaka", "Kyoto", "Fukuoka", "Sapporo", "Okinawa"];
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

export default function HomeScreenViewTossMix(p: HomeVariantProps) {
  const { cat, setCat, places, openPlace, openMore } = useTaviPick();
  const { posts } = useLatestTalk(3);
  const weather = getWeatherInfo(p.weatherCode);
  const trip = p.activeTrip;
  const pre = p.tripPhase?.status === "PRE";
  const headline = trip
    ? pre
      ? `${getCityLabel(trip.city)} 여행까지\n${daysUntil(trip.start_date)}일 남았어요`
      : `${getCityLabel(trip.city)} 여행\n${p.tripPhase?.dayNumber ?? 1}일차예요`
    : `${p.nickname}님,\n어디로 떠나세요?`;

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <Top background={mix.bg} />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <FadeUp index={0} style={{ paddingHorizontal: kit.gutter, gap: 16 }}>
          <Text style={type.t2}>{headline}</Text>
          <SearchPill label={trip ? `${getCityLabel(trip.city)}에서 찾기` : "도시나 장소 찾기"} onPress={p.onPressTaviPickAll} />
        </FadeUp>

        <FadeUp index={1} style={{ flexDirection: "row", paddingHorizontal: 12, paddingTop: 24 }}>
          <ToolButton icon={weather.icon} tone="blue" label={p.temperature !== null ? `날씨 ${Math.round(p.temperature)}°` : "날씨"} onPress={p.onPressWeather} />
          <ToolButton icon="cash" tone="green" label={p.exchangeRate !== null ? `환율 ${Math.round(p.exchangeRate)}원` : "환율"} onPress={p.onPressExchange} />
          <ToolButton icon="language" tone="purple" label="번역" onPress={p.onPressTranslation} />
          <ToolButton icon="shield-checkmark" tone="orange" label="여행 경보" onPress={p.onPressTravelAlert} />
        </FadeUp>

        {trip && (
          <FadeUp index={2} style={{ marginTop: 20 }}>
            <ListRow
              left={<Asset image={(CITY_META[trip.city as TripCity] ?? CITY_META.Tokyo).image} size={48} />}
              title={p.todaySchedules[0]?.activity ?? "일정을 채워보세요"}
              sub="내 여행 보기"
              arrow
              onPress={p.onPressMyTrip}
            />
          </FadeUp>
        )}

        <Section title="타비 PICK" index={3}>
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
                left={<PlaceAsset bare uri={pl.thumbnail_url} category={pl.category} size={48} />}
                title={pl.name_ko || pl.name}
                sub={PLACE_CATEGORY_LABEL[pl.category ?? ""]}
                onPress={() => openPlace(pl)}
              />
            ))}
          </View>
          <MoreRow label={`${cat.label} 더 보기`} onPress={openMore} />
        </Section>

        {!trip && (
          <Section title="어디로 떠날까요?" index={4}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: kit.gutter, paddingTop: 8 }}>
              {CITIES.map((c) => (
                <PhotoCard key={c} style={{ width: 200 }} ratio={4 / 5} image={CITY_META[c].image} title={CITY_META[c].label.ko} onPress={p.onPressCreateTrip} />
              ))}
            </ScrollView>
          </Section>
        )}

        <Section title="타비톡" index={5}>
          {posts.map((post) => (
            <ListRow
              key={post.id}
              left={<Glyph icon="chatbubble-ellipses" tone={BOARD_TONE[post.category ?? ""] ?? "blue"} />}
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
