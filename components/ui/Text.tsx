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

// 폰 설정 '글자 크기'를 최대 1.3배까지만 따른다. 상한이 없으면 큰 글씨(갤럭시 1.6~2배) 사용자에게
// 높이가 정해진 칸(탭 바, 칩, 검색창 44, 날씨·환율 위젯 숫자)의 글자가 잘리거나 두 줄로 밀림.
// 1.3배까지는 그대로 커져서 큰 글씨가 필요한 사람도 읽기 편함. 화면마다 maxFontSizeMultiplier를 주면 그 값을 씀.
const MAX_FONT_SCALE = 1.3;
const RN_DEFAULT_FONT_SIZE = 14;

function withPretendard(style: TextProps["style"]) {
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  // 직접 fontFamily를 지정한 경우(SpaceMono 등)는 그대로 둠
  if (flat.fontFamily && !flat.fontFamily.startsWith("Pretendard")) return style;
  const family = FAMILY_BY_WEIGHT[String(flat.fontWeight ?? "400")] ?? FONT_FAMILY.regular;
  const extra: TextStyle = { fontFamily: family, fontWeight: undefined };
  if (flat.letterSpacing == null) {
    extra.letterSpacing = Math.round((flat.fontSize ?? RN_DEFAULT_FONT_SIZE) * LETTER_SPACING_RATIO * 100) / 100;
  }
  return [style, extra];
}

const Text = forwardRef<RNText, TextProps>(function Text({ style, maxFontSizeMultiplier = MAX_FONT_SCALE, ...rest }, ref) {
  return <RNText ref={ref} style={withPretendard(style)} maxFontSizeMultiplier={maxFontSizeMultiplier} {...rest} />;
});

export const TextInput = forwardRef<RNTextInput, TextInputProps>(function TextInput(
  { style, maxFontSizeMultiplier = MAX_FONT_SCALE, ...rest },
  ref,
) {
  return (
    <RNTextInput
      ref={ref}
      style={withPretendard(style) as TextInputProps["style"]}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      {...rest}
    />
  );
});

export default Text;
