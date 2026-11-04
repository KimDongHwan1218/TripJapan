import React, { useMemo, useRef } from "react";
import { Animated, PanResponder, StyleSheet, View } from "react-native";
import { radius } from "@/styles/radius";
import { corner, ui } from "@/styles/foundation";

// 지도 위로 끌어올리는 시트(일정·장소 상세 공용). 손잡이와 header를 끌거나 눌러서 두 단계 전환.
// 처음엔 내려간 상태 — 지도가 보이는 게 먼저. h는 부모가 onLayout으로 잰 높이.
export function SnapSheet({
  h,
  low = 0.45,
  high = 0.85,
  background = ui.page,
  header,
  children,
}: {
  h: number;
  low?: number;
  high?: number;
  background?: string;
  header?: React.ReactNode;
  children: React.ReactNode;
}) {
  const sheetH = h * high;
  const lowY = h ? sheetH - h * low : 0; // 내려간 상태의 이동량
  const y = useRef(new Animated.Value(0)).current; // 0=올림
  const offset = useRef(1);
  const initialized = useRef(false);
  if (h && !initialized.current) {
    y.setValue(lowY);
    initialized.current = true;
  }

  // PanResponder는 처음 한 번만 만들어져 lowY를 직접 쓰면 화면 크기를 재기 전 값(0)에 묶임 → ref로 읽음(실기기에서 시트가 안 내려갔음)
  const lowRef = useRef(0);
  lowRef.current = lowY;
  const snapTo = (toLow: boolean) => {
    offset.current = toLow ? 1 : 0;
    Animated.spring(y, { toValue: toLow ? lowRef.current : 0, useNativeDriver: true, speed: 18, bounciness: 3 }).start();
  };
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 4,
        onPanResponderMove: (_, g) => {
          const base = offset.current ? lowRef.current : 0;
          y.setValue(Math.max(0, Math.min(lowRef.current, base + g.dy)));
        },
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dy) < 4) return snapTo(!offset.current);
          snapTo(g.vy > 0.2 || (g.vy > -0.2 && g.dy > 0 && g.dy > lowRef.current / 3));
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  return (
    <Animated.View style={[s.sheet, { height: sheetH, backgroundColor: background, transform: [{ translateY: y }] }]}>
      <View {...pan.panHandlers}>
        <View style={s.handleArea}>
          <View style={s.handle} />
        </View>
        {header}
      </View>
      {children}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: corner.sheet,
    borderTopRightRadius: corner.sheet,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -2 },
    elevation: 12,
  },
  handleArea: { height: 36, alignItems: "center", justifyContent: "center" },
  handle: { width: 36, height: 4, borderRadius: radius.xs, backgroundColor: ui.lineStrong },
});
