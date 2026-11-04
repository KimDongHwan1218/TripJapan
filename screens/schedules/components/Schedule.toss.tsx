import React from "react";
import { View } from "react-native";
import Text from "@/components/ui/Text";
import { Asset, BottomCTA, Button, Card, CTA_HEIGHT, FadeUp, kit, ListHeader, ListRow, MoreRow, Page, PlaceAsset, Segment, TextLink, Title, Top, type } from "@/components/kit";
import { CITY_META, getCityLabel, type TripCity } from "@/constants/cities";
import { getScheduleSubtitle } from "@/domain/schedule";
import type { Schedule, Trip } from "@/contexts/TripContext";
import type { VisitedPlace } from "../SchedulingScreen.view";
import type { TripVariantProps } from "./SchedulingTrip.variants";
import ScheduleMap from "./ScheduleMap";

// 일정 탭 "토스형" — docs/toss-design-analysis.md §3. 여행 있음/없음 두 화면.

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const POPULAR: TripCity[] = ["Tokyo", "Osaka", "Kyoto", "Fukuoka", "Sapporo", "Okinawa"];
const time = (s: Schedule) => (s.time && !s.time.startsWith("00:00") ? s.time.slice(0, 5) : undefined);
const md = (dateStr: string) => {
  const d = new Date(dateStr);
  return `${d.getMonth() + 1}.${d.getDate()}`;
};

function NumberBadge({ n }: { n: number }) {
  return (
    <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: kit.red, alignItems: "center", justifyContent: "center" }}>
      <Text style={[type.t7, { color: "#FFFFFF", fontWeight: "700" }]}>{n}</Text>
    </View>
  );
}

export function TripToss(p: TripVariantProps) {
  const cur = p.schedulesByDay[p.currentDayIndex];
  const list = cur?.schedules ?? [];
  const days = p.schedulesByDay;
  const today = new Date().toDateString();
  // 며칠 안 되면 날짜로, 길면 숫자로 — 한 줄에 다 보이게(가로 스크롤 없음)
  const labels = days.map((ds, i) =>
    new Date(ds.day.date).toDateString() === today ? "오늘" : days.length <= 5 ? md(ds.day.date) : String(i + 1)
  );
  const d = cur ? new Date(cur.day.date) : null;

  return (
    <View style={{ flex: 1, backgroundColor: kit.bg }}>
      <Top right={<TextLink label="지난 여행" onPress={p.onPressViewHistory} />} />
      <Page bottomInset={CTA_HEIGHT}>
        <Title title={`${getCityLabel(p.activeTrip.city)} 여행`} />
        {days.length > 1 && <Segment items={labels} index={p.currentDayIndex} onChange={p.onSelectDay} />}
        <FadeUp index={0}>
          <Card style={{ paddingVertical: 0 }}>
            <ScheduleMap ref={p.mapRef} schedules={p.mapSchedules} routePoints={p.routeInfo?.polylinePoints} city={p.activeTrip.city} height={200} />
          </Card>
        </FadeUp>
        <FadeUp index={1}>
          <Card>
            {d && <ListHeader title={`${p.currentDayIndex + 1}일차 · ${d.getMonth() + 1}.${d.getDate()} ${WEEK[d.getDay()]}`} />}
            {list.length === 0 ? (
              <ListRow title="아직 일정이 없어요" />
            ) : (
              list.map((s, i) => (
                <ListRow key={s.id} left={<NumberBadge n={i + 1} />} title={s.activity} sub={getScheduleSubtitle(s)} right={time(s)} />
              ))
            )}
          </Card>
        </FadeUp>
      </Page>
      {cur && (
        <BottomCTA>
          <View style={{ flex: 1 }}>
            <Button label={list.length ? "일정 고치기" : "일정 추가하기"} onPress={() => p.onEditDay(cur.day.id, cur.day.date)} />
          </View>
        </BottomCTA>
      )}
    </View>
  );
}

export function EmptyToss({
  onPressCity,
  onPressNewTrip,
  onPressViewHistory,
  recentlyEndedTrip,
  visitedPlaces,
  onWriteVisitedReview,
}: {
  onPressCity?: (c: TripCity) => void;
  onPressNewTrip: () => void;
  onPressViewHistory: () => void;
  recentlyEndedTrip: Trip | null;
  visitedPlaces: VisitedPlace[];
  onWriteVisitedReview: (p: VisitedPlace) => void;
}) {
  const unreviewed = visitedPlaces.filter((v) => !v.reviewed);
  return (
    <View style={{ flex: 1, backgroundColor: kit.bg }}>
      <Top right={<TextLink label="지난 여행" onPress={onPressViewHistory} />} />
      <Page>
        <Title title="어디로 떠날까요?" />
        <FadeUp index={0}>
          <Card>
            {POPULAR.map((c) => (
              <ListRow
                key={c}
                left={<Asset image={CITY_META[c].image} size={44} />}
                title={CITY_META[c].label.ko}
                sub={CITY_META[c].label.ja}
                arrow
                onPress={() => onPressCity?.(c)}
              />
            ))}
            <MoreRow label="다른 도시 보기" onPress={onPressNewTrip} />
          </Card>
        </FadeUp>
        {recentlyEndedTrip && unreviewed.length > 0 && (
          <FadeUp index={1}>
            <Card>
              <ListHeader title={`${getCityLabel(recentlyEndedTrip.city)} 여행은 어땠나요?`} />
              {unreviewed.slice(0, 3).map((v) => (
                <ListRow
                  key={v.id}
                  left={<PlaceAsset uri={v.thumbnail_url} category={v.category} />}
                  title={v.name}
                  arrow
                  onPress={() => onWriteVisitedReview(v)}
                />
              ))}
            </Card>
          </FadeUp>
        )}
      </Page>
    </View>
  );
}
