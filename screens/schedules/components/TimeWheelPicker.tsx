import React, { useEffect, useMemo, useRef } from "react";
import { View, FlatList, StyleSheet, NativeSyntheticEvent, NativeScrollEvent, AccessibilityActionEvent } from "react-native";
import Text from "@/components/ui/Text";
import { colors, spacing } from "@/styles";
import { text, tabular } from "@/styles/foundation";

const ITEM_HEIGHT = 44;
const VISIBLE_COUNT = 5;

type Props = {
  value: string; // "HH:MM"
  onChange: (v: string) => void;
};

export default function TimeWheelPicker({ value, onChange }: Props) {
  const hourListRef = useRef<FlatList>(null);
  const minuteListRef = useRef<FlatList>(null);

  const [hour, minute] = value.split(":");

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

  // 스크린리더: 휠은 스와이프로 못 돌리니 열마다 '조절' 역할 + 위/아래 동작으로 한 칸씩 옮긴다.
  // 전엔 칸마다 숫자만 따로 읽혀 지금 고른 값이 무엇인지, 어떻게 바꾸는지 알 수 없었음.
  const accessibilityActions = [{ name: "increment" as const }, { name: "decrement" as const }];
  const step = (list: string[], current: string, e: AccessibilityActionEvent) => {
    const i = list.indexOf(current);
    const d = e.nativeEvent.actionName === "increment" ? 1 : e.nativeEvent.actionName === "decrement" ? -1 : 0;
    if (!d) return null;
    return list[Math.min(list.length - 1, Math.max(0, (i < 0 ? 0 : i) + d))];
  };
  const onHourAction = (e: AccessibilityActionEvent) => {
    const next = step(hours, hour, e);
    if (next) onChange(`${next}:${minute}`);
  };
  const onMinuteAction = (e: AccessibilityActionEvent) => {
    const next = step(minutes, minute, e);
    if (next) onChange(`${hour}:${next}`);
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
      <View
        style={styles.column}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="시"
        accessibilityValue={{ text: `${Number(hour)}시` }}
        accessibilityActions={accessibilityActions}
        onAccessibilityAction={onHourAction}
      >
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
      <View
        style={styles.column}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="분"
        accessibilityValue={{ text: `${Number(minute)}분` }}
        accessibilityActions={accessibilityActions}
        onAccessibilityAction={onMinuteAction}
      >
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
    marginVertical: spacing.md,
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
  // 글자 단계 t4(18) — 고른 값만 굵게, 나머지는 같은 크기의 보통 굵기. 숫자 폭 고정(tabular)으로 돌릴 때 흔들림 없게
  text: {
    ...text.t4,
    ...tabular,
    fontWeight: text.t6.fontWeight,
    color: colors.neutral500,
  },
  activeText: {
    fontWeight: text.t4.fontWeight,
    color: text.t4.color,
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
