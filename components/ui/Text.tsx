import React, { forwardRef } from "react";
import {
  Text as RNText,
  TextInput as RNTextInput,
  StyleSheet,
  type TextProps,
  type TextInputProps,
  type TextStyle,
} from "react-native";
import { FONT_FAMILY } from "@/styles/typography";

// 앱 전체 글꼴(Pretendard) 적용 지점. React Native에는 "기본 글꼴" 설정이 없고, Android는 커스텀 폰트에
// fontWeight만 주면 굵기별 파일을 못 골라서 가짜 볼드가 되거나 기본 글꼴로 빠짐 → fontWeight를 보고
// 굵기별 폰트 파일을 직접 지정하고 fontWeight는 지운다(이중 볼드 방지).
// 예전엔 토큰이 "Pretendard-Bold" 같은 이름을 쓰는데 폰트 파일 자체가 앱에 없어서 효과가 없었음.
const FAMILY_BY_WEIGHT: Record<string, string> = {
  "100": FONT_FAMILY.regular,
  "200": FONT_FAMILY.regular,
  "300": FONT_FAMILY.regular,
  "400": FONT_FAMILY.regular,
  normal: FONT_FAMILY.regular,
  "500": FONT_FAMILY.medium,
  "600": FONT_FAMILY.semibold,
  "700": FONT_FAMILY.bold,
  "800": FONT_FAMILY.bold,
  "900": FONT_FAMILY.bold,
  bold: FONT_FAMILY.bold,
};

// 자간 기본값 -2.5%(글자 크기 비례). 마디아 기준(docs/research/madia.md) — 한글 Pretendard는 기본 자간이면
// 벌어져 보여 거의 모든 텍스트를 -2.5%로 좁힌다. 스타일에 letterSpacing이 있으면 그 값을 쓴다(배지 대문자 등).
const LETTER_SPACING_RATIO = -0.025;
// 큰 제목만 LINE Seed KR(2026-12-24 사용자 지시 — 국내 여행 앱 조사: 본문은 Pretendard, 제목·배너에서 인상을 낸다).
// 20px 이상 + 굵게(700~900)인 글자만 바꾼다. 본문·가격·작은 숫자는 그대로 Pretendard(읽기 편한 게 우선).
// LINE Seed는 Pretendard보다 글자 사이가 좁아 자간을 덜 줄인다.
const TITLE_MIN_SIZE = 20;
const TITLE_WEIGHTS = new Set(["700", "800", "900", "bold"]);
const TITLE_LETTER_SPACING_RATIO = -0.01;
const RN_DEFAULT_FONT_SIZE = 14;

function withPretendard(style: TextProps["style"]) {
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  // 직접 fontFamily를 지정한 경우(고정폭 글꼴 등)는 그대로 둠
  if (flat.fontFamily && !flat.fontFamily.startsWith("Pretendard")) return style;
  const weight = String(flat.fontWeight ?? "400");
  const size = flat.fontSize ?? RN_DEFAULT_FONT_SIZE;
  const isTitle = size >= TITLE_MIN_SIZE && TITLE_WEIGHTS.has(weight);
  const family = isTitle ? FONT_FAMILY.title : FAMILY_BY_WEIGHT[weight] ?? FONT_FAMILY.regular;
  const extra: TextStyle = { fontFamily: family, fontWeight: undefined };
  if (flat.letterSpacing == null) {
    extra.letterSpacing = Math.round(size * (isTitle ? TITLE_LETTER_SPACING_RATIO : LETTER_SPACING_RATIO) * 100) / 100;
  }
  return [style, extra];
}

// 폰 설정 '글자 크기'를 따르지 않는다(2026-12-03 사용자 #83, #71 반려: "폰 글자 크기에 영향을 안 받게 — 디자인이 다 뒤틀린다").
// 높이가 정해진 칸(탭 바, 칩, 검색창 44, 날씨·환율 숫자)이 큰 글씨에서 잘리거나 밀렸음. 앱 글자는 모두 이 컴포넌트를 거치므로 여기 한 곳에서 끈다.
// 화면에서 꼭 키워야 하는 글자가 있으면 allowFontScaling을 직접 넘기면 그 값을 씀.
const Text = forwardRef<RNText, TextProps>(function Text({ style, allowFontScaling = false, ...rest }, ref) {
  return <RNText ref={ref} style={withPretendard(style)} allowFontScaling={allowFontScaling} {...rest} />;
});

export const TextInput = forwardRef<RNTextInput, TextInputProps>(function TextInput({ style, allowFontScaling = false, ...rest }, ref) {
  return <RNTextInput ref={ref} style={withPretendard(style) as TextInputProps["style"]} allowFontScaling={allowFontScaling} {...rest} />;
});

export default Text;
