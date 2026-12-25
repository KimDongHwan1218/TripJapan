import React, { useEffect, useMemo, useRef } from "react";
import { View, FlatList, StyleSheet, NativeSyntheticEvent, NativeScrollEvent } from "react-native";
import Text from "@/components/ui/Text";
import { colors } from "@/styles";

const ITEM_HEIGHT = 44;
const VISIBLE_COUNT = 5;

type Props = {
  value: string; // "HH:MM"
  onChange: (v: string) => void;
};

export default function TimeWheelPicker({ value, onChange }: Props) {
  const hourListRef = useRef<FlatList>(null);
  const minuteListRef = useRef<FlatList>(null);

  // 예전엔 value.split(":") 그대로 — 한 자리 시(9:30)는 시 목록("09")에 없어 시 휠이 안 움직이고(화면과 값이 다름),
  // ':' 없는 값이면 분이 undefined라 시 휠을 돌릴 때 "03:undefined"를 넘겼음(화면 테스트 54차) → 두 자리로 맞추고 깨진 값은 00
  const parsed = /^(\d{1,2}):(\d{1,2})/.exec(value ?? "");
  const hour = parsed ? parsed[1].padStart(2, "0") : "00";
  const minute = parsed ? parsed[2].padStart(2, "0") : "00";

  const hours = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) =>
        String(i).padStart(2, "0")
      ),
    []
  );

  // 10분 단위 휠인데 저장된 시간이 09:15처럼 사이 값이면 indexOf가 -1 → 휠은 00에 있고 값은 15라 화면과 값이 달랐음
  // (2026-12-03 오토파일럿) → 그 값을 목록에 끼워 넣어 보이게 함. 휠을 돌리면 다시 10분 단위로 돌아감
  const minutes = useMemo(() => {
    const base = ["00", "10", "20", "30", "40", "50"];
    return /^\d{2}$/.test(minute) && !base.includes(minute) ? [...base, minute].sort() : base;
  }, [minute]);

  useEffect(() => {
    const hIndex = hours.indexOf(hour);
    const mIndex = minutes.indexOf(minute);

    if (hIndex >= 0) {
      hourListRef.current?.scrollToOffset({
        offset: hIndex * ITEM_HEIGHT,
        animated: false,
      });
    }

    if (mIndex >= 0) {
      minuteListRef.current?.scrollToOffset({
        offset: mIndex * ITEM_HEIGHT,
        animated: false,
      });
    }
  }, [hour, minute]);

  const onHourScrollEnd = (
    e: NativeSyntheticEvent<NativeScrollEvent>
  ) => {
    const index = Math.round(
      e.nativeEvent.contentOffset.y / ITEM_HEIGHT
    );
    onChange(`${hours[index]}:${minute}`);
  };

  const onMinuteScrollEnd = (
    e: NativeSyntheticEvent<NativeScrollEvent>
  ) => {
    const index = Math.round(
      e.nativeEvent.contentOffset.y / ITEM_HEIGHT
    );
    onChange(`${hour}:${minutes[index]}`);
  };

  const renderItem =
    (selected: string) =>
    ({ item }: { item: string }) =>
      (
        <View style={styles.item}>
          <Text
            style={[
              styles.text,
              item === selected && styles.activeText,
            ]}
          >
            {item}
          </Text>
        </View>
      );

  return (
    <View style={styles.container}>
      {/* 시 */}
      <View style={styles.column}>
        <FlatList
          ref={hourListRef}
          data={hours}
          keyExtractor={(item) => item}
          showsVerticalScrollIndicator={false}
          snapToInterval={ITEM_HEIGHT}
          decelerationRate="fast"
          onMomentumScrollEnd={onHourScrollEnd}
          contentContainerStyle={{
            paddingVertical: ITEM_HEIGHT * 2,
          }}
          getItemLayout={(_, index) => ({
            length: ITEM_HEIGHT,
            offset: ITEM_HEIGHT * index,
            index,
          })}
          renderItem={renderItem(hour)}
        />
      </View>

      {/* 분 */}
      <View style={styles.column}>
        <FlatList
          ref={minuteListRef}
          data={minutes}
          keyExtractor={(item) => item}
          showsVerticalScrollIndicator={false}
          snapToInterval={ITEM_HEIGHT}
          decelerationRate="fast"
          onMomentumScrollEnd={onMinuteScrollEnd}
          contentContainerStyle={{
            paddingVertical: ITEM_HEIGHT * 2,
          }}
          getItemLayout={(_, index) => ({
            length: ITEM_HEIGHT,
            offset: ITEM_HEIGHT * index,
            index,
          })}
          renderItem={renderItem(minute)}
        />
      </View>

      {/* 중앙 포커스 라인 */}
      <View style={styles.centerHighlight} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "center",
    marginVertical: 12,
    height: ITEM_HEIGHT * VISIBLE_COUNT,
  },
  column: {
    width: 80,
    alignItems: "center",
  },
  item: {
    height: ITEM_HEIGHT,
    justifyContent: "center",
    alignItems: "center",
  },
  text: {
    fontSize: 18,
    color: colors.neutral500,
  },
  activeText: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  unit: {
    marginTop: 4,
    fontSize: 12,
    color: colors.textSecondary,
  },
  centerHighlight: {
    position: "absolute",
    top: ITEM_HEIGHT * 2,
    left: 0,
    right: 0,
    height: ITEM_HEIGHT,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
    pointerEvents: "none",
  },
});
