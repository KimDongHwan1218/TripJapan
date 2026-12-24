import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Image, ImageSourcePropType, LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Text from "@/components/ui/Text";
import { kit, Press, type } from "@/components/kit";
import { colors } from "@/styles/colors";
import { corner, tabular, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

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
// 가로로 넘기는 도시 사진 + 인디케이터. 다음 카드 끝이 살짝 보여 넘길 수 있다는 게 읽히게.
// 점도 누를 수 있음 — 16곳을 하나씩 넘기지 않고 바로 건너뛰려고.
// 인디케이터는 사진 안 왼쪽 아래, 도시 이름 바로 밑(#332 반려: 사진 아래에 따로 있던 점 줄 → "이미지 위에(안에)넣는게 더 좋을것 같아").
// 점은 카드와 같이 움직이지 않고 지금 칸 위에 고정 — 넘기는 동안에도 같은 자리에서 막대만 옮겨 감.
// 사진 전체를 어둡게 하던 받침 → 아래쪽만 어두워지는 그라데이션(위쪽 사진은 그대로 밝게)
// 점 → 사진 아래 폭 전체를 채우는 마디 막대(#332 두 번째 반려: 점이 왼쪽에만 모여 "우하단이 비어서 균형이 안맞아보여").
// 마디마다 flex:1이라 도시 수가 바뀌어도 폭을 꽉 채움. 마디 사이 틈도 눌리게 틈만큼 좌우 패딩으로 누름 영역을 이어 붙임.
const CARD_H = 200;
const PEEK = spacing.xl; // 다음 카드가 보이는 폭
const GAP = spacing.sm;
const BAR = 4; // 마디 막대 두께
const BAR_GAP = spacing.xs + spacing.xxs; // 마디 사이 6
const BAR_BOTTOM = spacing.lg; // 사진 아래 끝에서 막대까지
const HIT_PAD = spacing.md; // 막대 위아래 누름 여백(+hitSlop으로 44 이상)
const HIT_SLOP = (44 - BAR - HIT_PAD * 2) / 2;
const SCRIM_MAX = 0.55; // 아래 끝 어둡기 — 밝은 하늘·눈 사진(삿포로)에서도 흰 이름·점이 읽히게
// 지금 칸 앞뒤 몇 장까지 사진·그라데이션을 그릴지. 예전엔 16장 전부(사진 디코딩 16장 + Svg 16개)를 그리고
// 넘길 때마다 16장 모두 다시 그렸음(2026-12-24 코드 리뷰 4번) → 카드를 memo로 떼고 가까운 칸만 사진을 그림.
// 먼 칸은 같은 크기의 빈 카드(배경색 + 이름)라 스크롤 길이·스냅 위치는 그대로.
const NEAR = 2;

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
    // 멀리 건너뛰면(점으로 0 → 12) 애니메이션 없이 바로 — 사진은 목표 칸 앞뒤(NEAR)만 그려서, 미끄러지며 지나가는
    // 3~9번 카드가 회색 빈 칸으로 보였음(12-24 38개 합친 뒤 리뷰 7). 가까운 칸은 예전처럼 미끄러지게
    const far = Math.abs(index - shown.current) > NEAR;
    shown.current = index;
    jump(index, !far);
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

  // 카드에 넘기는 누름 함수는 하나로 고정(부모가 매 렌더 새 화살표를 줘도 카드 memo가 깨지지 않게)
  const onPressRef = useRef(onPress);
  onPressRef.current = onPress;
  const pressCard = useCallback((key: string) => onPressRef.current(key), []);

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
        {cities.map((c, i) => (
          <CityCard key={c.key} city={c} width={cardW} near={Math.abs(i - index) <= NEAR} onPress={pressCard} />
        ))}
      </ScrollView>

      <View
        style={[s.bar, { left: kit.gutter + spacing.lg - BAR_GAP / 2, width: Math.max(0, cardW - spacing.lg * 2 + BAR_GAP) }]}
        pointerEvents="box-none"
        accessibilityRole="tablist"
      >
        {cities.map((c, i) => (
          <Pressable
            key={c.key}
            onPress={() => onChange(i)}
            hitSlop={{ top: HIT_SLOP, bottom: HIT_SLOP }}
            style={s.segHit}
            accessibilityRole="tab"
            accessibilityLabel={c.name}
            accessibilityState={{ selected: i === index }}
          >
            <View style={[s.seg, i === index && s.segOn]} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

type CardProps = { city: PagerCity; width: number; near: boolean; onPress: (key: string) => void };

const CityCard = memo(function CityCard({ city: c, width, near, onPress }: CardProps) {
  const press = useCallback(() => onPress(c.key), [onPress, c.key]);
  const outerStyle = useMemo(() => ({ width: width || undefined }), [width]);
  return (
    <Press onPress={press} scaleTo={0.98} accessibilityLabel={`${c.name} 둘러보기`} outerStyle={outerStyle} style={s.card}>
      {near ? (
        <>
          <Image source={c.image} style={s.fill} resizeMode="cover" />
          <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="cityScrim" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0.35" stopColor={colors.black} stopOpacity={0} />
                <Stop offset="1" stopColor={colors.black} stopOpacity={SCRIM_MAX} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#cityScrim)" />
          </Svg>
        </>
      ) : null}
      <View style={s.cardText}>
        <Text style={[type.t1, s.onPhoto, s.cityName]} numberOfLines={1}>{c.name}</Text>
        {c.sub ? <Text style={[type.t7, s.onPhoto, tabular]} numberOfLines={1}>{c.sub}</Text> : null}
      </View>
    </Press>
  );
});

const s = StyleSheet.create({
  card: { height: CARD_H, borderRadius: corner.card, overflow: "hidden", backgroundColor: ui.tint, justifyContent: "flex-end" },
  fill: { ...StyleSheet.absoluteFillObject, width: "100%", height: "100%" },
  // 아래 여백 = 마디 막대 자리(막대는 바깥 View에 고정으로 얹음)
  cardText: { padding: spacing.lg, paddingBottom: BAR_BOTTOM + BAR + spacing.md, gap: spacing.xxs },
  onPhoto: { color: colors.textInverse },
  cityName: { fontWeight: type.t6.fontWeight }, // 사용자 #273 "둘러보기 지명 볼드체 다 빼" — 크기(t1)는 두고 굵기만 보통
  bar: { position: "absolute", top: CARD_H - BAR_BOTTOM - BAR - HIT_PAD, flexDirection: "row" },
  segHit: { flex: 1, paddingVertical: HIT_PAD, paddingHorizontal: BAR_GAP / 2 },
  seg: { height: BAR, borderRadius: corner.full, backgroundColor: colors.onPhotoMuted },
  segOn: { backgroundColor: colors.textInverse },
});
