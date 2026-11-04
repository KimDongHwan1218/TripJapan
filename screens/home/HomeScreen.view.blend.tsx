import React, { useRef } from "react";
import { ScrollView, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Asset, Card, FadeUp, kit, ListHeader, ListRow, MoreRow, Page, SearchBox, Segment, Top } from "@/components/kit";
import { PhotoCard, PhotoCardSkeleton, ToolButton } from "@/components/mix";
import { CITY_META, getCityLabel, type TripCity } from "@/constants/cities";
import { getWeatherInfo } from "@/domain/weather";
import { getCategoryLabel } from "@/screens/community/utils/postSelectors";
import { HomeVariantProps, daysUntil } from "./homeVariantShared";
import { PICK_CATEGORIES, PLACE_CATEGORY_LABEL, timeAgo, useLatestTalk, useTaviPick } from "./components/sections/shared";

// 홈 시안 G "믹스 + 토스" — 믹스형의 사진 구경에 설정 탭의 뼈대(회색 면 + 흰 카드 + 구분선 없는 줄)를 입힘.
// 색은 사진과 주요 버튼에만. 섹션마다 카드 하나, 카드 끝의 "더 보기" 한 줄로 이동.
const CITIES: TripCity[] = ["Tokyo", "Osaka", "Kyoto", "Fukuoka", "Sapporo", "Okinawa"];
const CARD_W = 148;

export default function HomeScreenViewBlend(p: HomeVariantProps) {
  const { cat, setCat, places, loading, openPlace, openMore } = useTaviPick();
  const { posts } = useLatestTalk(3);
  const pickScroll = useRef<ScrollView>(null);
  const weather = getWeatherInfo(p.weatherCode);
  const trip = p.activeTrip;
  const pre = p.tripPhase?.status === "PRE";

  return (
    <View style={{ flex: 1, backgroundColor: kit.bg }}>
      <Top />
      <Page>
        <FadeUp index={0} style={{ marginHorizontal: 12 }}>
          <SearchBox label={trip ? `${getCityLabel(trip.city)}에서 찾기` : "어디로 떠나세요?"} onPress={p.onPressTaviPickAll} />
        </FadeUp>

        <FadeUp index={1}>
          <Card style={{ flexDirection: "row", paddingVertical: 16, paddingHorizontal: 8 }}>
            <ToolButton icon={`${weather.icon}-outline` as any} label={p.temperature !== null ? `날씨 ${Math.round(p.temperature)}°` : "날씨"} onPress={p.onPressWeather} />
            <ToolButton icon="cash-outline" label={p.exchangeRate !== null ? `환율 ${Math.round(p.exchangeRate)}원` : "환율"} onPress={p.onPressExchange} />
            <ToolButton icon="language-outline" label="번역" onPress={p.onPressTranslation} />
            <ToolButton icon="shield-checkmark-outline" label="여행 경보" onPress={p.onPressTravelAlert} />
          </Card>
        </FadeUp>

        {trip && (
          <FadeUp index={2}>
            <Card>
              <ListRow
                left={<Asset image={(CITY_META[trip.city as TripCity] ?? CITY_META.Tokyo).image} size={48} />}
                title={pre ? `${getCityLabel(trip.city)} 여행 D-${daysUntil(trip.start_date)}` : `${getCityLabel(trip.city)} ${p.tripPhase?.dayNumber ?? 1}일차`}
                sub={p.todaySchedules[0]?.activity ?? "일정을 채워보세요"}
                arrow
                onPress={p.onPressMyTrip}
              />
            </Card>
          </FadeUp>
        )}

        <FadeUp index={3}>
          <Card>
            <ListHeader title="타비 PICK" />
            <View style={{ paddingTop: 8 }}>
              <Segment
                items={PICK_CATEGORIES.map((c) => c.label)}
                index={PICK_CATEGORIES.findIndex((c) => c.key === cat.key)}
                onChange={(i) => {
                  setCat(PICK_CATEGORIES[i]);
                  pickScroll.current?.scrollTo({ x: 0, animated: false });
                }}
              />
            </View>
            <ScrollView ref={pickScroll} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: kit.gutter, paddingTop: 16, paddingBottom: 8 }}>
              {loading
                ? [0, 1, 2].map((i) => <PhotoCardSkeleton key={i} style={{ width: CARD_W }} />)
                : places.slice(0, 8).map((pl) => (
                    <PhotoCard
                      key={pl.id}
                      style={{ width: CARD_W }}
                      uri={pl.thumbnail_url}
                      category={pl.category}
                      title={pl.name_ko || pl.name}
                      sub={PLACE_CATEGORY_LABEL[pl.category ?? ""]}
                      onPress={() => openPlace(pl)}
                    />
                  ))}
            </ScrollView>
            <MoreRow label="더 보기" onPress={openMore} />
          </Card>
        </FadeUp>

        {!trip && (
          <FadeUp index={4}>
            <Card>
              <ListHeader title="어디로 떠날까요?" />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: kit.gutter, paddingTop: 12, paddingBottom: 12 }}>
                {CITIES.map((c) => (
                  <PhotoCard key={c} style={{ width: CARD_W }} image={CITY_META[c].image} title={CITY_META[c].label.ko} onPress={p.onPressCreateTrip} />
                ))}
              </ScrollView>
            </Card>
          </FadeUp>
        )}

        <FadeUp index={5}>
          <Card>
            <ListHeader title="타비톡" />
            {posts.map((post) => (
              <ListRow
                key={post.id}
                title={post.title || post.content}
                sub={`${post.nickname} · ${getCategoryLabel(post.category) || "자유게시판"} · ${timeAgo(post.created_at)}`}
                onPress={() => p.onPressTaviTalkPost(post.id)}
              />
            ))}
            <MoreRow label="전체 보기" onPress={p.onPressTaviTalk} />
          </Card>
        </FadeUp>
      </Page>
    </View>
  );
}
