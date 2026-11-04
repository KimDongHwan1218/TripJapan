import React from "react";
import { View } from "react-native";
import Text from "@/components/ui/Text";
import { Asset, Button, Card, FadeUp, kit, ListHeader, ListRow, MoreRow, Page, PlaceAsset, Top, type } from "@/components/kit";
import { tones } from "@/styles/tones";
import { getCityLabel } from "@/constants/cities";
import { getWeatherInfo } from "@/domain/weather";
import { getCategoryLabel } from "@/screens/community/utils/postSelectors";
import { HomeVariantProps, daysUntil, fmtTripRange, scheduleTime } from "./homeVariantShared";
import { PLACE_CATEGORY_LABEL, timeAgo, useLatestTalk, useTaviPick } from "./components/sections/shared";

// 홈 시안 E "토스형" — docs/toss-design-analysis.md §3.
// 회색 페이지 + 흰 카드 넷(내 여행 / 여행 도구 / 타비 PICK / 타비톡). 카드 하나에 메시지 하나.
// 배너·추천 여행지·카테고리 칩은 뺌(No Ads, Minimum feature). 색은 D-day·환율 변동·아이콘 글리프에만.

function TripCard(p: HomeVariantProps) {
  const trip = p.activeTrip;
  if (!trip) {
    return (
      <Card style={{ paddingHorizontal: 20, paddingVertical: 20, gap: 16 }}>
        <Text style={type.t3}>어디로 떠날까요?</Text>
        <Button label="여행 만들기" onPress={p.onPressCreateTrip} />
      </Card>
    );
  }
  const city = getCityLabel(trip.city);
  const pre = p.tripPhase?.status === "PRE";
  return (
    <Card>
      <View style={{ paddingHorizontal: kit.gutter, paddingTop: 12, paddingBottom: 4 }}>
        {pre && <Text style={[type.t5, { color: kit.red, fontWeight: "700" }]}>D-{daysUntil(trip.start_date)}</Text>}
        <Text style={type.t3}>{pre ? `${city} 여행` : `${city} ${p.tripPhase?.dayNumber ?? 1}일차`}</Text>
        <Text style={type.t7}>{fmtTripRange(trip)}</Text>
      </View>
      {!pre &&
        p.todaySchedules.slice(0, 3).map((s) => <ListRow key={s.id} title={s.activity} right={scheduleTime(s) ?? undefined} />)}
      <MoreRow label={pre ? "일정 준비하기" : p.todaySchedules.length ? "일정 보기" : "오늘 일정 추가하기"} onPress={p.onPressMyTrip} />
    </Card>
  );
}

export default function HomeScreenViewToss(p: HomeVariantProps) {
  const weather = getWeatherInfo(p.weatherCode);
  const diff = p.exchangeRateDiff;
  const up = diff !== null && diff > 0;
  const { places, openPlace, openMore } = useTaviPick();
  const { posts } = useLatestTalk(3);

  return (
    <View style={{ flex: 1, backgroundColor: kit.bg }}>
      <Top />
      <Page>
        <FadeUp index={0}>
          <TripCard {...p} />
        </FadeUp>

        <FadeUp index={1}>
          <Card>
            <ListRow
              left={<Asset icon={weather.icon} color={tones.blue.fg} />}
              title={`${getCityLabel(p.city)} 날씨`}
              right={p.temperature !== null ? `${Math.round(p.temperature)}°` : "—"}
              rightSub={weather.label}
              onPress={p.onPressWeather}
            />
            <ListRow
              left={<Asset icon="cash" color={tones.green.fg} />}
              title="100엔"
              right={p.exchangeRate !== null ? `${Math.round(p.exchangeRate)}원` : "—"}
              rightSub={diff ? `${up ? "▲" : "▼"} ${Math.abs(diff)}` : null}
              rightSubColor={diff ? (up ? kit.red : kit.blue) : undefined}
              onPress={p.onPressExchange}
            />
            <ListRow left={<Asset icon="language" color={tones.purple.fg} />} title="번역" arrow onPress={p.onPressTranslation} />
            <ListRow left={<Asset icon="shield-checkmark" color={tones.yellow.fg} />} title="여행 경보" arrow onPress={p.onPressTravelAlert} />
          </Card>
        </FadeUp>

        <FadeUp index={2}>
          <Card>
            <ListHeader title="타비 PICK" />
            {places.slice(0, 3).map((pl) => (
              <ListRow
                key={pl.id}
                left={<PlaceAsset uri={pl.thumbnail_url} category={pl.category} />}
                title={pl.name_ko || pl.name}
                sub={PLACE_CATEGORY_LABEL[pl.category ?? ""]}
                onPress={() => openPlace(pl)}
              />
            ))}
            <MoreRow label="더 보기" onPress={openMore} />
          </Card>
        </FadeUp>

        <FadeUp index={3}>
          <Card>
            <ListHeader title="타비톡" />
            {posts.map((post) => (
              <ListRow
                key={post.id}
                title={post.title || post.content}
                sub={`${getCategoryLabel(post.category) || "자유게시판"} · ${timeAgo(post.created_at)}${post.commentsCount ? ` · 댓글 ${post.commentsCount}` : ""}`}
                onPress={() => p.onPressTaviTalkPost(post.id)}
              />
            ))}
            <MoreRow label="더 보기" onPress={p.onPressTaviTalk} />
          </Card>
        </FadeUp>
      </Page>
    </View>
  );
}
