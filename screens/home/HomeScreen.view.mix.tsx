import React, { useState } from "react";
import { Image, ScrollView, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/Text";
import { FadeUp, Press } from "@/components/kit";
import { CategoryBar, Hairline, mix, PhotoCard, SearchPill, SectionTitle, t } from "@/components/mix";
import { CITY_META, getCityLabel, type TripCity } from "@/constants/cities";
import { getWeatherInfo } from "@/domain/weather";
import { getCategoryLabel } from "@/screens/community/utils/postSelectors";
import { HomeVariantProps, daysUntil } from "./homeVariantShared";
import { PICK_CATEGORIES, PLACE_CATEGORY_LABEL, timeAgo, useLatestTalk, useTaviPick } from "./components/sections/shared";

// 홈 시안 F "믹스형" — 구경하기 화면(에어비앤비 참고). 알약 검색바 + 카테고리 바 + 사진 카드.
// 토스형과 달리 사진·가로 넘김으로 "구경"하게 하고, 타비톡은 사람이 보이는 피드(당근 참고)로 섞음.
const CATS = PICK_CATEGORIES.map((c) => ({
  key: c.key,
  label: c.label,
  icon: ({ all: "compass", attraction: "location", restaurant: "restaurant", cafe: "cafe", shopping: "bag-handle" } as const)[c.key],
}));
const CITIES: TripCity[] = ["Tokyo", "Osaka", "Kyoto", "Fukuoka", "Sapporo", "Okinawa"];

function Chip({ icon, text, onPress }: { icon: keyof typeof Ionicons.glyphMap; text: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 36, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: mix.line }}>
      <Ionicons name={icon} size={16} color={mix.ink} />
      <Text style={[t.sub, { color: mix.ink }]}>{text}</Text>
    </Press>
  );
}

export default function HomeScreenViewMix(p: HomeVariantProps) {
  const insets = useSafeAreaInsets();
  const { cat, setCat, places, openPlace, openMore } = useTaviPick();
  const { posts } = useLatestTalk(3);
  const [catKey, setCatKey] = useState<string>("all");
  const weather = getWeatherInfo(p.weatherCode);
  const trip = p.activeTrip;
  const pre = p.tripPhase?.status === "PRE";

  return (
    <ScrollView style={{ flex: 1, backgroundColor: mix.bg }} contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: mix.gutter, paddingBottom: 8 }}>
        <SearchPill label={trip ? `${getCityLabel(trip.city)}에서 찾기` : "어디로 떠나세요?"} onPress={p.onPressTaviPickAll} />
      </View>
      <CategoryBar
        items={CATS}
        value={catKey}
        onChange={(k) => {
          setCatKey(k);
          const next = PICK_CATEGORIES.find((c) => c.key === k);
          if (next) setCat(next);
        }}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: mix.gutter, paddingVertical: 14 }}>
        <Chip icon={weather.icon} text={p.temperature !== null ? `${getCityLabel(p.city)} ${Math.round(p.temperature)}°` : "날씨"} onPress={p.onPressWeather} />
        <Chip icon="cash-outline" text={p.exchangeRate !== null ? `100엔 ${Math.round(p.exchangeRate)}원` : "환율"} onPress={p.onPressExchange} />
        <Chip icon="language-outline" text="번역" onPress={p.onPressTranslation} />
        <Chip icon="shield-checkmark-outline" text="여행 경보" onPress={p.onPressTravelAlert} />
      </ScrollView>

      {trip && (
        <FadeUp index={0}>
          <Press onPress={p.onPressMyTrip} style={{ marginHorizontal: mix.gutter, flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: mix.radius, borderWidth: 1, borderColor: mix.line, marginBottom: 20 }}>
            <PhotoThumb city={trip.city} />
            <View style={{ flex: 1 }}>
              <Text style={t.name}>{pre ? `${getCityLabel(trip.city)} 여행 D-${daysUntil(trip.start_date)}` : `${getCityLabel(trip.city)} ${p.tripPhase?.dayNumber ?? 1}일차`}</Text>
              <Text style={t.sub} numberOfLines={1}>{p.todaySchedules[0]?.activity ?? "일정을 채워보세요"}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={mix.sub} />
          </Press>
        </FadeUp>
      )}

      <FadeUp index={1}>
        <SectionTitle title="타비 PICK" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: mix.gutter }}>
          {places.slice(0, 8).map((pl) => (
            <PhotoCard
              key={pl.id}
              style={{ width: 168 }}
              uri={pl.thumbnail_url}
              category={pl.category}
              title={pl.name_ko || pl.name}
              sub={PLACE_CATEGORY_LABEL[pl.category ?? ""]}
              onPress={() => openPlace(pl)}
            />
          ))}
          <Press onPress={openMore} style={{ width: 96, aspectRatio: 96 / 168, alignItems: "center", justifyContent: "center", gap: 6 }} accessibilityLabel={`${cat.label} 더 보기`}>
            <Ionicons name="arrow-forward-circle-outline" size={32} color={mix.ink} />
            <Text style={t.cap}>더 보기</Text>
          </Press>
        </ScrollView>
      </FadeUp>

      {!trip && (
        <FadeUp index={2} style={{ marginTop: 28 }}>
          <SectionTitle title="어디로 떠날까요?" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: mix.gutter }}>
            {CITIES.map((c) => (
              <PhotoCard key={c} style={{ width: 148 }} ratio={4 / 5} image={CITY_META[c].image} title={CITY_META[c].label.ko} sub={CITY_META[c].label.ja} onPress={p.onPressCreateTrip} />
            ))}
          </ScrollView>
        </FadeUp>
      )}

      <FadeUp index={3} style={{ marginTop: 28 }}>
        <SectionTitle
          title="타비톡"
          right={
            <Press onPress={p.onPressTaviTalk} style={{ height: 36, justifyContent: "center" }}>
              <Text style={[t.sub, { color: mix.ink, textDecorationLine: "underline" }]}>전체 보기</Text>
            </Press>
          }
        />
        {posts.map((post, i) => (
          <View key={post.id}>
            {i > 0 && <Hairline style={{ marginHorizontal: mix.gutter }} />}
            <Press onPress={() => p.onPressTaviTalkPost(post.id)} scaleTo={0.99} style={{ paddingHorizontal: mix.gutter, paddingVertical: 12 }}>
              <Text style={[t.name, { fontSize: 16 }]} numberOfLines={1}>{post.title || post.content}</Text>
              <Text style={t.sub} numberOfLines={1}>
                {post.nickname} · {getCategoryLabel(post.category) || "자유게시판"} · {timeAgo(post.created_at)}
              </Text>
            </Press>
          </View>
        ))}
      </FadeUp>
    </ScrollView>
  );
}

function PhotoThumb({ city }: { city: string }) {
  const meta = CITY_META[city as TripCity] ?? CITY_META.Tokyo;
  return (
    <Image source={meta.image} style={{ width: 52, height: 52, borderRadius: 10 }} resizeMode="cover" />
  );
}
