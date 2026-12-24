import React, { useEffect, useRef } from "react";
import { imgSrc } from "@/utils/photoUrl";
import { Animated, ActivityIndicator, Easing, Image, ImageSourcePropType, Pressable, ScrollView, ScrollViewProps, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { spacing } from "@/styles/spacing";
import Text from "@/components/ui/Text";
import { TabiLogo } from "@/components/Header/TabHeader";
import { colors } from "@/styles/colors";
import { tones, CATEGORY_TONE } from "@/styles/tones";
import { chipSize, corner, float as floatShadow, iconSize, motion, rhythm, social, text, ui } from "@/styles/foundation";

// 타비 "토스형" 공용 부품 — 규칙은 docs/toss-design-analysis.md §3.
// 뼈대는 회색 페이지 + 흰 카드 + ListRow 하나. 시안 화면은 전부 이 부품 조합으로만 만든다(일관성이 최고 가치).
// 토스 UI Kit·폰트·그래픽은 라이선스상 쓰지 않음 — 구조와 원칙만 참고, 색은 타비 자체 값.

// 값은 전부 styles/foundation — 여기서 새 값을 정하지 않음
export const kit = {
  bg: ui.tint, // 페이지
  card: ui.page,
  press: ui.press, // 눌렀을 때 줄 배경
  line: ui.line,
  text1: ui.ink, // 제목·주요 값
  text2: ui.body, // 본문
  text3: ui.sub, // 안 읽어도 되는 정보
  iconBg: ui.tint,
  weak: ui.line, // 보조 버튼 바탕(페이지 회색 위에서도 버튼으로 보이게)
  red: ui.red, // 타비 레드 — 화면당 주요 버튼 하나와 정말 중요한 값에만
  redWeak: ui.redWeak,
  blue: colors.fall, // 하락 등 값 표시
  radius: corner.card,
  gutter: ui.gutter,
  rowMin: 64, // 두 줄(이름 + 설명) 줄 최소 높이 — ListRow·알림 설정 스위치 줄·공지 줄이 같은 높이로
} as const;

export const type = text;

// 모든 터치의 공통 반응: 살짝 작아졌다 돌아옴(예전엔 opacity만 바뀌거나 반응이 없었음)
export function Press({
  onPress,
  disabled,
  style,
  outerStyle,
  children,
  scaleTo = 0.97,
  pressedBg,
  accessibilityLabel,
  hitSlop,
  testID,
  selected,
}: {
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  outerStyle?: StyleProp<ViewStyle>; // 부모 안에서의 크기(flex·width %)는 여기로 — style은 안쪽 박스라 %가 안 먹음
  children: React.ReactNode;
  scaleTo?: number;
  pressedBg?: string;
  accessibilityLabel?: string;
  /** 보이는 크기는 작게 두고 누르는 범위만 넓힐 때(손가락 기준 44 이상) */
  hitSlop?: number;
  /** maestro CI가 찾는 이름(글자가 매번 다른 목록 칸 등) — 화면엔 영향 없음 */
  testID?: string;
  /** 칩·탭처럼 '골라진' 상태가 있는 버튼 — 스크린리더가 "선택됨"을 읽음 */
  selected?: boolean;
}) {
  const v = useRef(new Animated.Value(0)).current;
  // 배경색 보간은 네이티브 드라이버가 못 해서 pressedBg가 있을 때만 JS에서 계산 — 나머지(대부분)는 축소만이라 네이티브로.
  // 예전엔 전부 JS라 목록을 받는 중(JS 바쁨)엔 눌러도 반응이 늦었음(코드 리뷰 '공통 컴포넌트' 7번)
  const native = useRef(!pressedBg).current; // 한 값에 두 드라이버를 섞으면 오류 → 처음 값으로 고정
  const to = (toValue: number) =>
    Animated.spring(v, { toValue, useNativeDriver: native, speed: 40, bounciness: 0 }).start();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || !onPress}
      onPressIn={() => to(1)}
      onPressOut={() => to(0)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={hitSlop}
      testID={testID}
      accessibilityState={{ disabled: !!disabled, selected }}
      style={outerStyle}
    >
      <Animated.View
        style={[
          style,
          { transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, scaleTo] }) }] },
          pressedBg ? { backgroundColor: v.interpolate({ inputRange: [0, 1], outputRange: [kit.card, pressedBg] }) } : null,
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}

// 위로 살짝 떠오르며 등장 — 짧게, 순서대로(index). 기다리게 하지 않음
// preset: item(기본, 목록이 차례로) / hero(화면 진입 때 큰 덩어리 하나) — 값은 foundation motion
export function FadeUp({ index = 0, preset = "item", children, style }: { index?: number; preset?: keyof typeof motion; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const m = motion[preset];
    const delay = preset === "hero" ? motion.hero.delay : index * motion.item.stagger;
    Animated.timing(v, { toValue: 1, duration: m.duration, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v, index, preset]);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [motion[preset].distance, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

// 회색 페이지 — 카드 사이 간격 12로 고정
export function Page({ children, bottomInset = 0, ...rest }: ScrollViewProps & { bottomInset?: number }) {
  return (
    <ScrollView
      style={s.page}
      contentContainerStyle={[s.pageBody, { paddingBottom: 24 + bottomInset }]}
      showsVerticalScrollIndicator={false}
      {...rest}
    >
      {children}
    </ScrollView>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}


// 구역 묶음 사이 회색 띠(8, 화면 끝까지) — 국내 앱(배민·여기어때)식 구역 끊기. 빈 공간 56보다 덜 휑하고 경계가 분명함.
// 화면당 1~2번, 성격이 바뀌는 곳만. 보통은 Section space="chapter"로 쓰고 직접 놓을 땐 좌우 여백 없는 곳에.
export function SectionBand({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[s.band, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />;
}

// 구역 하나 = 제목(선택) + 내용. 세로 간격은 foundation rhythm 세 칸만 쓴다(화면에서 margin 숫자를 쓰지 않게).
// space: 위 구역과의 거리 — block(기본, 24) / chapter(성격이 바뀌는 큰 묶음 → 8 회색 띠 SectionBand) / none(화면 첫 구역).
// onPress를 주면 제목이 곧 이동 버튼(제목 + ›, 두 겹 시스템의 LinkTitle 규칙) — "더 보기" 글자를 따로 두지 않는다.
// 내용은 좌우 여백을 넣지 않는다(사진 줄은 화면 끝까지 가야 해서) — 제목만 gutter.
// large: 표현 층(사진 줄·사진 표지) 구역 제목은 t3(20) — 예전 express LinkTitle과 같은 크기(홈 2026-12-02).
export function Section({
  title,
  right,
  onPress,
  space = "block",
  large = false,
  children,
  style,
}: {
  title?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  space?: "block" | "chapter" | "none";
  large?: boolean;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const top = space === "block" ? rhythm.block : 0;
  const titleType = large ? type.t3 : type.t4;
  return (
    <View style={[{ marginTop: top }, style]}>
      {space === "chapter" ? <SectionBand /> : null}
      {title ? (
        <View style={s.sectionHead}>
          {onPress ? (
            <Press onPress={onPress} style={s.sectionLink} scaleTo={0.98} accessibilityLabel={`${title} 더 보기`}>
              <Text style={titleType} numberOfLines={1}>{title}</Text>
              <Ionicons name="chevron-forward" size={iconSize.m} color={kit.text1} />
            </Press>
          ) : (
            <Text style={[titleType, s.sectionTitle]} numberOfLines={1}>{title}</Text>
          )}
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

// 왼쪽 에셋: 무채색 바탕 + 아이콘 글리프만 색(면을 색으로 덮지 않음)
export function Asset({ icon, color = kit.text2, image, size = 40 }: { icon?: keyof typeof Ionicons.glyphMap; color?: string; image?: ImageSourcePropType; size?: number }) {
  return (
    <View style={[s.asset, { width: size, height: size }]}>
      {image ? <Image source={image} style={{ width: size, height: size }} resizeMode="cover" /> : <Ionicons name={icon ?? "ellipse"} size={size * 0.5} color={color} />}
    </View>
  );
}

// 앱의 뼈대. 왼쪽 에셋 / 가운데 주요 정보 / 오른쪽 값·화살표
export function ListRow({
  left,
  title,
  sub,
  right,
  rightSub,
  rightSubColor,
  arrow,
  onPress,
  titleColor,
  numberOfLines = 1,
}: {
  left?: React.ReactNode;
  title: string;
  sub?: string | null;
  right?: React.ReactNode;
  rightSub?: string | null;
  rightSubColor?: string; // 변동값처럼 정말 중요한 값에만 색
  arrow?: boolean;
  onPress?: () => void;
  titleColor?: string;
  numberOfLines?: number;
}) {
  const body = (
    <View style={s.row}>
      {left}
      <View style={s.rowMain}>
        <Text style={[type.t5, titleColor ? { color: titleColor } : null]} numberOfLines={numberOfLines}>{title}</Text>
        {sub ? <Text style={type.t7} numberOfLines={1}>{sub}</Text> : null}
      </View>
      {typeof right === "string" ? (
        <View style={s.rowRight}>
          <Text style={type.t5}>{right}</Text>
          {rightSub ? <Text style={[type.t7, rightSubColor ? { color: rightSubColor } : null]}>{rightSub}</Text> : null}
        </View>
      ) : (
        right
      )}
      {arrow && <Ionicons name="chevron-forward" size={iconSize.s} color={kit.text3} />}
    </View>
  );
  if (!onPress) return body;
  return (
    <Press onPress={onPress} scaleTo={0.985} pressedBg={kit.press} style={s.rowPress}>
      {body}
    </Press>
  );
}

// 줄 목록 묶음 라벨 — 작은 회색 글자(t8) + 아래 8. 내 정보 하위 화면(알림 설정·고객센터·긴급 연락처)이 화면마다
// 크기(t4·t8)와 여백(8·마진 손 숫자)이 달랐음(사용자 #284 국내 앱다움, 2026-12-24) → 한 부품으로
export function ListLabel({ children }: { children: string }) {
  return <Text style={[type.t8, s.listLabel]}>{children}</Text>;
}

// 그 자리에서 펼쳐지는 한 줄(고객센터 질문·긴급 연락처 문장) — 오른쪽 ⌄/⌃. 예전엔 두 화면이 줄 높이(54·64)와 모양이 달랐음
export function ExpandRow({ title, open, onPress, accessibilityLabel }: { title: string; open: boolean; onPress: () => void; accessibilityLabel?: string }) {
  return (
    <Press onPress={onPress} scaleTo={0.985} pressedBg={kit.press} style={s.expand} accessibilityLabel={accessibilityLabel}>
      <Text style={[type.t5, s.rowMain]}>{title}</Text>
      <Ionicons name={open ? "chevron-up" : "chevron-down"} size={iconSize.s} color={kit.text3} />
    </Press>
  );
}

// 카드 맨 아래 "더 보기" 한 줄
export function MoreRow({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} scaleTo={0.985} pressedBg={kit.press} style={s.more}>
      <Text style={[type.t6, { fontWeight: "600" }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={iconSize.s} color={kit.text2} />
    </Press>
  );
}

// 버튼은 fill(강조)·weak(보조)·line(흰 화면의 보조) 세 종류뿐. 로딩 중에도 너비가 변하지 않음
// variant: fill(화면당 하나, 레드) / weak(회색 면) / line(테두리) / kakao(카카오 로그인 전용, 카카오 가이드 색)
// icon: 글자 앞 아이콘(iconSize.m). 소셜 로그인처럼 무엇인지 알려야 할 때만
export function Button({
  label,
  onPress,
  variant = "fill",
  icon,
  iconColor,
  disabled,
  loading,
  style,
  outerStyle,
  testID,
  size = "m",
}: {
  label: string;
  onPress?: () => void;
  variant?: "fill" | "weak" | "line" | "kakao";
  /** s = 보조 행동 줄(장소 상세 저장·길찾기·공유, 와이어프레임 btn2: 높이 40, t6 600, 옅은 테두리). 주 행동은 m(52) */
  size?: "m" | "s";
  icon?: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  /** 부모 줄 안에서의 크기(flex: 1로 나눠 갖기 등) — style은 안쪽 박스라 flex가 안 먹음(2026-12-17 상세 행동 줄이 글자 폭으로 줄어 있었음) */
  outerStyle?: StyleProp<ViewStyle>;
  /** maestro CI가 찾는 이름 — 버튼 글자가 바뀌어도 흐름이 깨지지 않게(여행 만들기 '여행 만들기'→'완료', 2026-12-17) */
  testID?: string;
}) {
  const fill = variant === "fill";
  const line = variant === "line";
  const kakao = variant === "kakao";
  const fg = fill ? colors.textInverse : kakao ? social.kakao.fg : line ? kit.text1 : kit.text2;
  const bg = fill ? kit.red : kakao ? social.kakao.bg : line ? "transparent" : kit.weak;
  const small = size === "s";
  const labelType = small ? [type.t6, { color: fg, fontWeight: "600" as const }] : [type.t5, { color: fg, fontWeight: "700" as const }];
  return (
    <Press onPress={onPress} disabled={disabled || loading} outerStyle={outerStyle} testID={testID} style={[s.btn, { backgroundColor: bg, opacity: disabled ? 0.35 : 1 }, line && s.btnLine, small && s.btnSmall, style]}>
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : icon ? (
        <View style={s.btnRow}>
          <Ionicons name={icon} size={small ? iconSize.s : iconSize.m} color={iconColor ?? (kakao ? social.kakao.symbol : fg)} />
          <Text style={labelType} numberOfLines={1}>{label}</Text>
        </View>
      ) : (
        // 글자만 있을 땐 버튼 너비를 다 쓰고 가운데 정렬. 글자 폭에 맞춰 줄이면 모달 안(여행 만들기)에서 폭이 실제보다
        // 좁게 재져 "여행 / 만들기" 두 줄로 꺾였음(2026-11-26 실기기)
        <Text style={[labelType, s.btnLabel]} numberOfLines={1}>{label}</Text>
      )}
    </Press>
  );
}

// 화면 하단 고정 — 주요 행동 하나(왼쪽 보조는 선택)
export const CTA_HEIGHT = 92;
// safe: 탭바가 없는 화면(모달 등)에서만 true — 탭 화면은 탭바가 아래를 받쳐 줌
export function BottomCTA({ children, safe = false, background = kit.bg }: { children: React.ReactNode; safe?: boolean; background?: string }) {
  const insets = useSafeAreaInsets();
  return <View style={[s.cta, { backgroundColor: background, paddingBottom: (safe ? insets.bottom : 0) + 12 }]}>{children}</View>;
}

// 탭 최상위 상단 바 — 경계선 없이 페이지와 한 면
export function Top({ right, background, suffix }: { right?: React.ReactNode; background?: string; suffix?: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.top, { paddingTop: insets.top, height: 56 + insets.top }, background ? { backgroundColor: background } : null]}>
      <View style={s.brand}>
        <TabiLogo />
        {suffix ? <Text style={s.suffix}>{suffix}</Text> : null}
      </View>
      {right ? <View style={s.topRight}>{right}</View> : null}
    </View>
  );
}

// 하위 화면 상단 바
// onBack을 안 주면 이전 화면으로(BackButton 기본) — 옛 Header(backwardButton="simple")를 한 줄로 바꿀 수 있게
export function SubTop({ onBack, title, right, background }: { onBack?: () => void; title?: string; right?: React.ReactNode; background?: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.sub, { paddingTop: insets.top, height: 56 + insets.top }, background ? { backgroundColor: background } : null]}>
      <BackButton onPress={onBack} />
      <Text style={[type.t3, s.subTitle]} numberOfLines={1}>{title ?? ""}</Text>
      <View style={s.topRight}>{right}</View>
    </View>
  );
}

// 뒤로 버튼은 이것 하나(2026-11-16 사용자 "투명·흰 배경이 제멋대로"). 기본은 배경 없음(44 터치, 24 아이콘).
// floating = 지도·사진 위에 떠 있을 때만 흰 원 + 그림자 — 배경이 지도라 대비가 필요한 경우가 유일한 이유.
// onPress를 안 주면 이전 화면으로. icon은 검색 모드 닫기처럼 같은 자리에 "close"를 쓸 때만
export function BackButton({ onPress, floating = false, icon = "chevron-back", label = "뒤로" }: { onPress?: () => void; floating?: boolean; icon?: "chevron-back" | "close"; label?: string }) {
  const navigation = useNavigation();
  const go = onPress ?? (() => navigation.goBack());
  if (floating) return <FloatButton icon={icon} label={label} onPress={go} />;
  return (
    <Press onPress={go} style={s.iconBtn} accessibilityLabel={label} scaleTo={0.9}>
      <Ionicons name={icon} size={iconSize.l} color={kit.text1} />
    </Press>
  );
}

// 지도·사진 위에 떠 있는 둥근 버튼(뒤로·공유·저장 등) — 흰 원 40 + float 그림자
export function FloatButton({ icon, label, onPress, color = kit.text1 }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; color?: string }) {
  return (
    <Press onPress={onPress} style={s.float} accessibilityLabel={label} scaleTo={0.9}>
      <Ionicons name={icon} size={iconSize.m} color={color} />
    </Press>
  );
}

// 아래 고정 줄(BottomCTA)에서 큰 버튼 옆에 붙는 네모 아이콘 버튼 — 저장·공유처럼 글자 없이 알 수 있는 동작.
// 높이는 Button과 같은 52, 테두리는 line 버튼과 같음(2026-11-26 장소 상세 A안)
export function SquareButton({ icon, label, onPress, color = kit.text1 }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; color?: string }) {
  return (
    <Press onPress={onPress} style={s.square} accessibilityLabel={label} scaleTo={0.92}>
      <Ionicons name={icon} size={iconSize.l} color={color} />
    </Press>
  );
}

export function IconBtn({ icon, onPress, label, color = kit.text1 }: { icon: keyof typeof Ionicons.glyphMap; onPress: () => void; label: string; color?: string }) {
  return (
    <Press onPress={onPress} style={s.iconBtn} accessibilityLabel={label} scaleTo={0.9}>
      <Ionicons name={icon} size={iconSize.l} color={color} />
    </Press>
  );
}

// 별점 — 별 다섯 개(반 개 단위). "★ 4.1" 한 개보다 다섯 개가 한눈에 읽힘(2026-11-26 마디아 영상 "별 다섯 개가 훨씬 직관적").
// 넓은 자리(장소 상세 제목 아래·리뷰 영역)에만 쓰고, 좁은 목록 카드는 "★ 4.1" 글자 그대로
export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 1 }} accessibilityLabel={`별점 ${value.toFixed(1)}점`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const icon = value >= i - 0.25 ? "star" : value >= i - 0.75 ? "star-half" : "star";
        const on = value >= i - 0.75;
        return <Ionicons key={i} name={icon} size={size} color={on ? tones.yellow.fg : ui.lineStrong} />;
      })}
    </View>
  );
}

// 필터 칩 — 선택은 잉크로 채움(탭 밑줄·날짜 선택과 같은 색)
// a11y: 보이는 글자가 짧을 때(Day 칩 "12.29") 스크린리더용 이름을 따로. 선택 상태는 selected로 알림(예전엔 안 알림)
// size: m(기본 32) / s(28, 지도 위처럼 좁은 곳). s는 높이가 낮아진 만큼 hitSlop을 늘려 터치 영역은 그대로 둠
// caret: 누르면 고르는 시트가 뜨는 칩(정렬 "추천순 ▾") — 글자 뒤 아래 화살표
export function Chip({ label, on, onPress, a11yLabel, size = "m", caret }: { label: string; on?: boolean; onPress: () => void; a11yLabel?: string; size?: "m" | "s"; caret?: boolean }) {
  const color = on ? colors.textInverse : kit.text1;
  return (
    <Press onPress={onPress} style={[s.chip, chipSize[size], on && s.chipOn, caret && s.chipCaret]} hitSlop={size === "s" ? 6 : 4} selected={!!on} accessibilityLabel={a11yLabel}>
      <Text style={[type.t7, { color, fontWeight: on ? "700" : "500" }]}>{label}</Text>
      {caret ? <Ionicons name="chevron-down" size={iconSize.s} color={color} /> : null}
    </Press>
  );
}

// 말풍선 — 바로 아래 버튼에 붙는 짧은 한마디("3초 만에 시작해요"). 잉크 바탕 + 흰 t8, 꼬리는 아래 가운데. 화면에 하나만
export function Tip({ label }: { label: string }) {
  return (
    <View style={s.tipWrap} pointerEvents="none">
      <View style={s.tip}>
        <Text style={[type.t8, { color: colors.textInverse }]}>{label}</Text>
      </View>
      <View style={s.tipTail} />
    </View>
  );
}

// 글자 링크(상단 바 오른쪽 등)
export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} style={s.link}>
      <Text style={[type.t6, { fontWeight: "600" }]}>{label}</Text>
    </Press>
  );
}

// 화면 큰 제목 블록 — 한 화면 메시지 하나
export function Title({ title, sub }: { title: string; sub?: string | null }) {
  return (
    <View style={s.title}>
      <Text style={type.t2}>{title}</Text>
      {sub ? <Text style={[type.t6, { marginTop: 2 }]}>{sub}</Text> : null}
    </View>
  );
}

const PLACE_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  attraction: "location",
  restaurant: "restaurant",
  cafe: "cafe",
  shopping: "bag-handle",
  locker: "lock-closed",
  charging: "battery-charging",
  anime: "film",
};

// 장소 썸네일 — 사진이 없거나 깨지면(더미 데이터) 회색 칸 + 카테고리 색 아이콘
export function PlaceAsset({ uri, category, size = 40 }: { uri?: string | null; category?: string | null; size?: number }) {
  const [broken, setBroken] = React.useState(false);
  if (uri && !broken) {
    return (
      <View style={[s.asset, { width: size, height: size }]}>
        <Image source={imgSrc(uri)} style={{ width: size, height: size }} resizeMode="cover" onError={() => setBroken(true)} />
      </View>
    );
  }
  return <Asset icon={PLACE_ICON[category ?? ""] ?? "location"} color={tones[CATEGORY_TONE[category ?? ""] ?? "blue"].fg} size={size} />;
}

// 구간 선택 — 움직이는 표시 막대(가로 스크롤 대신 한 줄에 다 보이는 경우만)
export function Segment({ items, index, onChange }: { items: string[]; index: number; onChange: (i: number) => void }) {
  const [w, setW] = React.useState(0);
  const x = useRef(new Animated.Value(index)).current;
  useEffect(() => {
    Animated.spring(x, { toValue: index, useNativeDriver: true, speed: 24, bounciness: 2 }).start();
  }, [x, index]);
  const cell = items.length ? w / items.length : 0;
  return (
    <View style={s.seg} onLayout={(e) => setW(e.nativeEvent.layout.width - 8)}>
      {w > 0 && <Animated.View style={[s.segThumb, { width: cell, transform: [{ translateX: Animated.multiply(x, cell) }] }]} />}
      {items.map((t, i) => (
        <Pressable key={t} style={s.segItem} onPress={() => onChange(i)}>
          <Text style={[type.t6, i === index ? { color: kit.text1, fontWeight: "700" } : { color: kit.text3 }]}>{t}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: kit.gutter, backgroundColor: kit.bg },
  brand: { flexDirection: "row", alignItems: "flex-end", gap: 4 },
  suffix: { ...type.t3, lineHeight: 28 }, // 타비톡 — 로고 옆 큰 글자로 탭을 구분
  topRight: { flexDirection: "row", alignItems: "center", gap: 4 },
  sub: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, backgroundColor: kit.bg },
  subTitle: { flex: 1 }, // 뒤로 버튼 바로 오른쪽, 왼쪽 정렬(2026-11-07 사용자)
  iconBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  float: { width: 40, height: 40, borderRadius: corner.full, backgroundColor: ui.page, alignItems: "center", justifyContent: "center", ...floatShadow },
  link: { height: 44, justifyContent: "center", paddingHorizontal: 4 },
  title: { paddingHorizontal: kit.gutter, paddingTop: 8, paddingBottom: 8 },
  page: { flex: 1, backgroundColor: kit.bg },
  pageBody: { gap: 12, paddingTop: 4 },
  card: { backgroundColor: kit.card, borderRadius: kit.radius, borderCurve: "continuous", overflow: "hidden", marginHorizontal: 12, paddingVertical: 8 },
  band: { height: rhythm.band, backgroundColor: ui.tint, marginVertical: rhythm.bandGap },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: kit.gutter, marginBottom: rhythm.inner, minHeight: 32 },
  sectionTitle: { flexShrink: 1 },
  sectionLink: { flexDirection: "row", alignItems: "center", gap: 2, flexShrink: 1 },
  asset: { borderRadius: corner.thumb, backgroundColor: kit.iconBg, alignItems: "center", justifyContent: "center", overflow: "hidden", borderCurve: "continuous" },
  rowPress: { backgroundColor: kit.card },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: kit.gutter, paddingVertical: 12, minHeight: kit.rowMin },
  rowMain: { flex: 1, gap: 1 },
  rowRight: { alignItems: "flex-end", gap: 1 },
  listLabel: { color: kit.text3, paddingHorizontal: kit.gutter, marginBottom: rhythm.inner },
  // 한 줄짜리 줄: 위아래 16(글자 22 + 32 ≈ 54) — 두 줄 ListRow(64)보다 낮게, 토스 한 줄 목록 높이
  expand: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: kit.gutter, paddingVertical: spacing.lg },
  more: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 2, height: 52, backgroundColor: kit.card },
  btn: { height: 52, borderRadius: corner.control, borderCurve: "continuous", alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  btnLine: { borderWidth: 1, borderColor: ui.lineStrong },
  btnSmall: { height: 40, borderColor: ui.line, paddingHorizontal: 12 },
  square: { width: 52, height: 52, borderRadius: corner.control, borderCurve: "continuous", borderWidth: 1, borderColor: ui.lineStrong, alignItems: "center", justifyContent: "center" },
  btnRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  btnLabel: { alignSelf: "stretch", textAlign: "center" },
  tipWrap: { alignItems: "center" },
  tip: { height: 30, paddingHorizontal: 12, justifyContent: "center", borderRadius: corner.full, backgroundColor: ui.ink },
  tipTail: { width: 10, height: 10, marginTop: -6, backgroundColor: ui.ink, transform: [{ rotate: "45deg" }] },
  // 46회차(design-loop): 36·14·진한 테두리 → 와이어프레임 칩(높이 약 30, 좌우 12, 옅은 line)에 맞춰 32·12·line.
  // CI 사진에서 게시판·금액·문장 칩이 버튼만큼 커서 내용보다 먼저 보였음. 누르는 범위는 hitSlop 4로 40 유지
  chip: { borderRadius: corner.full, borderWidth: 1, borderColor: ui.line, justifyContent: "center" },
  chipOn: { backgroundColor: ui.ink, borderColor: ui.ink },
  chipCaret: { flexDirection: "row", alignItems: "center", gap: 2, paddingRight: 10 },
  cta: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", gap: 8, paddingHorizontal: kit.gutter, paddingTop: 12, backgroundColor: kit.bg },
  seg: { flexDirection: "row", height: 44, padding: 4, borderRadius: corner.control, backgroundColor: kit.weak, marginHorizontal: kit.gutter },
  segThumb: { position: "absolute", top: 4, left: 4, bottom: 4, borderRadius: corner.small, backgroundColor: kit.card },
  segItem: { flex: 1, alignItems: "center", justifyContent: "center" },
});
