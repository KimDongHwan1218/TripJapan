import React from "react";
import { ScrollView, View } from "react-native";
import { Calendar } from "react-native-calendars";
import Text from "@/components/ui/Text";
import { Asset, CTA_HEIGHT, kit, ListRow, Title, type } from "@/components/kit";
import { CITY_AREAS, CITY_META, type TripCity } from "@/constants/cities";

// 여행 만들기: 한 화면에 질문 하나. 도시는 누르면 바로 다음 단계("다음" 버튼 없음 — Easy to Answer).

export function CityStep({ onPick }: { onPick: (c: TripCity) => void }) {
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
      <Title title="어디로 떠나세요?" />
      {CITY_AREAS.map((area) => (
        <View key={area.label} style={{ marginTop: 12 }}>
          <Text style={[type.t7, { paddingHorizontal: kit.gutter, paddingBottom: 4 }]}>{area.label}</Text>
          {area.cities.map((key) => (
            <ListRow
              key={key}
              left={<Asset image={CITY_META[key].image} size={44} />}
              title={CITY_META[key].label.ko}
              arrow
              onPress={() => onPick(key)}
            />
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

export function DateStep({
  title,
  sub,
  marks,
  minDate,
  onDayPress,
}: {
  title: string;
  sub?: string | null;
  marks: any;
  minDate: string;
  onDayPress: (d: string) => void;
}) {
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: CTA_HEIGHT + 32 }}>
      <Title title={title} sub={sub} />
      <Calendar
        markingType="period"
        markedDates={marks}
        minDate={minDate}
        monthFormat="yyyy년 M월"
        onDayPress={(day: { dateString: string }) => onDayPress(day.dateString)}
        theme={{
          arrowColor: kit.text1,
          todayTextColor: kit.red,
          textDayFontWeight: "500",
          textDayFontSize: 16,
          textMonthFontWeight: "700",
          textMonthFontSize: 17,
          textSectionTitleColor: kit.text3,
          monthTextColor: kit.text1,
          dayTextColor: kit.text1,
        }}
      />
    </ScrollView>
  );
}
