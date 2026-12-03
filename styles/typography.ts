// ============================================================
// 타비 디자인 시스템 — Typography Tokens
// 피그마: 텍스트 스타일 시스템 (node 185:2276)
// 폰트: Pretendard (expo-font으로 로드 필요)
// ============================================================

import { TextStyle } from "react-native";
import { colors } from "./colors";

// Pretendard 폰트 패밀리 상수
// expo-font에서 로드한 이름과 일치해야 함
export const FONT_FAMILY = {
  regular: "Pretendard-Regular",
  medium: "Pretendard-Medium",
  semibold: "Pretendard-SemiBold",
  bold: "Pretendard-Bold",
} as const;

// Figma 스케일 textStyles(display·h1~h6·label 52개)는 쓰는 곳이 0이라 지움 — 글자 정의가 셋이던 것 정리 첫걸음
// (docs/research/design-system-v2.md 5절, 2026-12-03 오토파일럿 18회차). 정본은 styles/foundation.ts text.t1~t8

// ── 시맨틱 alias (기존 코드 호환 + 의미 기반 사용) ───────────
export const typography: {
  title: TextStyle;
  subtitle: TextStyle;
  body: TextStyle;
  caption: TextStyle;
  emphasis: TextStyle;
  strongbutton: TextStyle;
  smallbutton: TextStyle;
  navigation: TextStyle;
} = {
  // 화면 타이틀, 네비게이션 헤더 → H1/semibold
  title: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 24,
    fontWeight: "600",
    lineHeight: 34,
    color: colors.textPrimary,
  },
  // 섹션 제목, 카드 헤더 → H4/semibold
  subtitle: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 18,
    fontWeight: "600",
    lineHeight: 26,
    color: colors.textPrimary,
  },
  // 본문, 설명 텍스트 → H6/regular
  body: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 14,
    fontWeight: "400",
    lineHeight: 20,
    color: colors.textSecondary,
  },
  // 메타정보, 날짜, 부가설명 → Label/medium
  caption: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
    fontWeight: "500",
    lineHeight: 16,
    color: colors.textTertiary,
  },
  // 강조 본문, 리스트 아이템 제목 → H6/semibold
  emphasis: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
    color: colors.textPrimary,
  },
  // 주요 버튼 텍스트 → H5/semibold
  strongbutton: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 16,
    fontWeight: "600",
    lineHeight: 22,
    color: colors.textWhite,
  },
  // 작은 버튼 텍스트 → Label/medium
  smallbutton: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
    fontWeight: "500",
    lineHeight: 16,
    color: colors.textWhite,
  },
  // 탭바, 네비 레이블 → Label/bold
  navigation: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 14,
    color: colors.textPrimary,
  },
};

// ── v1 역할 스케일 (docs/design-system.html §03) ─────────────
// 크기가 아니라 역할을 고른다. 굵기는 400/500/600/700 네 가지만 — 폰트 파일은 components/ui/Text가
// fontWeight를 보고 Pretendard-Regular/Medium/SemiBold/Bold 중에서 골라 줌.
// 자간은 여기서 정하지 않는다 — components/ui/Text가 모든 글자에 -2.5%를 넣음(마디아 기준, 2026-11-14).
// micro(11px)는 배지·딱지 전용. 읽어야 하는 글자는 12 이상.
export const type = {
  display: { fontSize: 28, lineHeight: 36, fontWeight: "700" },
  number: { fontSize: 36, lineHeight: 44, fontWeight: "700" }, // D7 예외: 환율·기온 같은 큰 숫자만
  title: { fontSize: 20, lineHeight: 28, fontWeight: "700" },
  heading: { fontSize: 18, lineHeight: 25, fontWeight: "700" },
  section: { fontSize: 16, lineHeight: 23, fontWeight: "700" },
  bodyStrong: { fontSize: 16, lineHeight: 23, fontWeight: "600" },
  body: { fontSize: 14, lineHeight: 20, fontWeight: "400" },
  caption: { fontSize: 12, lineHeight: 17, fontWeight: "500" },
  micro: { fontSize: 11, lineHeight: 14, fontWeight: "700", letterSpacing: 0.22 },
} as const satisfies Record<string, TextStyle>;
