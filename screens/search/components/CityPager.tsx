import React, { useEffect, useRef, useState } from "react";
import { Image, ImageSourcePropType, LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Text from "@/components/ui/Text";
import { kit, Press, type } from "@/components/kit";
import { colors } from "@/styles/colors";
import { corner, tabular, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";

export type PagerCity = { key: string; name: string; image: ImageSourcePropType; sub?: string | null };

type Props = {
  cities: PagerCity[];
  index: number;
  onChange: (index: number) => void;
  onPress: (key: string) => void;
  // 화면이 보이는 중인지(useIsFocused). 웹은 가려졌던 화면이 다시 보일 때 가로 스크롤이 0으로 돌아가며 scroll 이벤트가 나서,
  // 오사카를 고르고 카테고리에 갔다 오면 도쿄로 바뀌어 있었음(2026-12-23 web-peek) → 가려진 동안·돌아온 직후 이벤트는 무시하고 제자리로
  active?: boolean;
};

// 둘러보기 첫 화면 지역 고르기(2026-12-23 사용자 "세련된 인디케이터방식으로 지역을 선택할 수 있게").
// 예전엔 도쿄(또는 여행 도시) 사진 한 장뿐이라 여행이 없으면 다른 지역으로 갈 길이 없었음.
// 가로로 넘기는 도시 사진 + 아래 점 인디케이터(지금 칸은 길쭉한 막대). 다음 카드 끝이 살짝 보여 넘길 수 있다는 게 읽히게.
// 점도 누를 수 있음 — 16곳을 하나씩 넘기지 않고 바로 건너뛰려고
const CARD_H = 200;
const PEEK = spacing.xl; // 다음 카드가 보이는 폭
const GAP = spacing.sm;
const DOT = 6;
const DOT_ON = 18;

export default function CityPager({ cities, index, onChange, onPress, active = true }: Props) {
  const [w, setW] = useState(0);
  const ref = useRef<ScrollView>(null);
  const cardW = Math.max(0, w - kit.gutter * 2 - PEEK);
  const step = cardW + GAP;
  // 넘겨서 바뀐 칸은 다시 scrollTo하지 않음(손가락과 싸우지 않게) — 점을 눌렀거나 밖에서 바뀐 경우만 옮김
  const shown = useRef(index);
  // 코드로 옮기는 동안 지나가는 칸(점으로 0 → 12)을 고른 것으로 치지 않게 잠깐 이벤트를 막음
  const quietUntil = useRef(0);
  const jump = (i: number, animated: boolean) => {
    quietUntil.current = Date.now() + (animated ? 500 : 150);
    ref.current?.scrollTo({ x: i * step, animated });
  };

  useEffect(() => {
    if (!step || shown.current === index) return;
    shown.current = index;
    jump(index, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, step]);

  // 다시 보이면 고른 칸으로 되돌림(위 active 설명)
  useEffect(() => {
    if (!active || !step) return;
    const t = setTimeout(() => {
      shown.current = index;
      jump(index, false);
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, step]);

  const onLayout = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!step || !active || Date.now() < quietUntil.current) return;
    const i = Math.min(cities.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / step)));
    if (i !== shown.current) {
      shown.current = i;
      onChange(i);
    }
  };

  return (
    <View onLayout={onLayout}>
      <ScrollView
        ref={ref}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={step || undefined}
        decelerationRate="fast"
        disableIntervalMomentum
        onScroll={onScroll}
        scrollEventThrottle={32}
        contentContainerStyle={{ paddingLeft: kit.gutter, paddingRight: Math.max(kit.gutter, w - cardW - kit.gutter), gap: GAP }}
      >
        {cities.map((c) => (
          <Press key={c.key} onPress={() => onPress(c.key)} scaleTo={0.98} accessibilityLabel={`${c.name} 둘러보기`} outerStyle={{ width: cardW || undefined }} style={s.card}>
            <Image source={c.image} style={s.fill} resizeMode="cover" />
            <View style={s.scrim} />
            <View style={s.cardText}>
              <Text style={[type.t1, s.onPhoto]} numberOfLines={1}>{c.name}</Text>
              {c.sub ? <Text style={[type.t7, s.onPhoto, tabular]} numberOfLines={1}>{c.sub}</Text> : null}
            </View>
          </Press>
        ))}
      </ScrollView>

      <View style={s.dots} accessibilityRole="tablist">
        {cities.map((c, i) => (
          <Pressable
            key={c.key}
            onPress={() => onChange(i)}
            hitSlop={{ top: 10, bottom: 10, left: 2, right: 2 }}
            accessibilityRole="tab"
            accessibilityLabel={c.name}
            accessibilityState={{ selected: i === index }}
          >
            <View style={[s.dot, i === index && s.dotOn]} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { height: CARD_H, borderRadius: corner.card, overflow: "hidden", backgroundColor: ui.tint, justifyContent: "flex-end" },
  fill: { ...StyleSheet.absoluteFillObject, width: "100%", height: "100%" },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.scrim },
  cardText: { padding: spacing.lg, gap: spacing.xxs },
  onPhoto: { color: colors.textInverse },
  dots: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: spacing.xs + spacing.xxs, marginTop: spacing.md },
  dot: { width: DOT, height: DOT, borderRadius: corner.full, backgroundColor: colors.neutral300 },
  dotOn: { width: DOT_ON, backgroundColor: ui.ink },
});
