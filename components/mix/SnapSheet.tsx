import React, { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityActionEvent, Animated, PanResponder, StyleSheet, View } from "react-native";
import { corner, sheet, ui } from "@/styles/foundation";

// 손가락이 이만큼(px) 안 움직였으면 끌기가 아니라 누르기로 봄
const TAP_SLOP = 4;
// 손을 뗀 속도로 이만큼(ms) 더 간다고 보고 가까운 단계를 고름 — 살짝 튕겨도 다음 단계로 넘어가게
const FLING_MS = 120;
// 화면 읽기(TalkBack)용 단계 이름 — 0=올림, 1=중간, 2=내림
const STAGE_LABEL = ["펼침", "중간", "접힘"] as const;

// 지도 위로 끌어올리는 시트(일정·장소 상세·편의시설 공용). 손잡이와 header를 끌거나 눌러서 세 단계 전환:
// 올림(high) / 중간(low) / 내림(min, 손잡이·header만 보이고 지도가 거의 전체).
// 처음엔 중간 — 지도와 내용이 같이 보이게. 2026-11-14 사용자: "올려서 내용 보는 건 되는데 내려서 지도 크게 보는 것도".
// h는 부모가 onLayout으로 잰 높이.
export function SnapSheet({
  h,
  low = 0.45,
  high = 0.85,
  min = 0.16,
  background = ui.page,
  header,
  level,
  children,
}: {
  h: number;
  low?: number;
  high?: number;
  min?: number;
  background?: string;
  header?: React.ReactNode;
  // 밖에서 단계를 정할 때(검색 지도: 핀을 누르면 내림=2, 닫으면 중간=1). 바뀔 때만 움직임
  level?: 0 | 1 | 2;
  children: React.ReactNode;
}) {
  const sheetH = h * high;
  // 각 단계의 아래로 이동량(0=올림)
  const stops = h ? [0, sheetH - h * low, sheetH - h * min] : [0, 0, 0];
  const y = useRef(new Animated.Value(0)).current;
  const at = useRef(1); // 현재 단계 0/1/2
  // 화면 읽기에 지금 단계를 알려 주려고 같은 값을 상태로도 둠(at은 PanResponder 안에서 읽는 용도라 ref 유지)
  const [stage, setStage] = useState<0 | 1 | 2>(1);
  const initialized = useRef(false);
  if (h && !initialized.current) {
    y.setValue(stops[1]);
    initialized.current = true;
  }

  // PanResponder는 처음 한 번만 만들어져 값을 직접 쓰면 화면 크기를 재기 전 값(0)에 묶임 → ref로 읽음(실기기에서 시트가 안 내려갔음)
  const stopsRef = useRef(stops);
  stopsRef.current = stops;
  const snapTo = (i: number) => {
    at.current = i;
    setStage(i as 0 | 1 | 2);
    Animated.spring(y, { toValue: stopsRef.current[i], useNativeDriver: true, speed: 18, bounciness: 3 }).start();
  };
  useEffect(() => {
    if (level != null && h) snapTo(level);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, h]);
  // 부모 높이가 나중에 바뀌면(onLayout 두 번째 값, 키보드) 시트 높이는 새 값인데 이동량은 옛 값이라 끌기 전까지 어긋났음
  // (level을 안 주는 화면 — 코드 리뷰 '공통 컴포넌트' 8번) → 지금 단계의 새 위치로 바로 옮김
  const lastH = useRef(h);
  useEffect(() => {
    if (h && lastH.current && h !== lastH.current && level == null) y.setValue(stopsRef.current[at.current]);
    lastH.current = h;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [h]);
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > TAP_SLOP,
        onPanResponderMove: (_, g) => {
          const st = stopsRef.current;
          y.setValue(Math.max(0, Math.min(st[2], st[at.current] + g.dy)));
        },
        onPanResponderRelease: (_, g) => {
          // 누르기만 하면: 내림→중간, 중간→올림, 올림→중간
          if (Math.abs(g.dy) < TAP_SLOP) return snapTo(at.current === 1 ? 0 : 1);
          // 손을 뗀 위치 + 속도로 갈 곳을 예상해 가장 가까운 단계로
          const st = stopsRef.current;
          const target = st[at.current] + g.dy + g.vy * FLING_MS;
          let best = 0;
          st.forEach((v, i) => {
            if (Math.abs(v - target) < Math.abs(st[best] - target)) best = i;
          });
          snapTo(best);
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // 끌 수 없는 화면 읽기 사용자용 — 위·아래로 쓸어 한 단계씩, 두 번 눌러 누르기와 같은 전환
  const onA11yAction = (e: AccessibilityActionEvent) => {
    const name = e.nativeEvent.actionName;
    if (name === "increment") snapTo(Math.max(0, at.current - 1));
    else if (name === "decrement") snapTo(Math.min(2, at.current + 1));
    else if (name === "activate") snapTo(at.current === 1 ? 0 : 1);
  };

  return (
    <Animated.View style={[s.sheet, { height: sheetH, backgroundColor: background, transform: [{ translateY: y }] }]}>
      <View {...pan.panHandlers}>
        <View
          style={s.handleArea}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="목록 시트 손잡이"
          accessibilityHint="위아래로 쓸어 시트를 펼치거나 접어요"
          accessibilityValue={{ text: STAGE_LABEL[stage] }}
          accessibilityActions={[{ name: "increment", label: "펼치기" }, { name: "decrement", label: "접기" }, { name: "activate" }]}
          onAccessibilityAction={onA11yAction}
        >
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
    ...sheet.shadow,
  },
  handleArea: { height: sheet.handleArea, alignItems: "center", justifyContent: "center" },
  handle: { ...sheet.handle, borderRadius: corner.full, backgroundColor: ui.lineStrong },
});
