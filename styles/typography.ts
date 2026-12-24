// ============================================================
// 타비 디자인 시스템 — Typography Tokens
// 피그마: 텍스트 스타일 시스템 (node 185:2276)
// 폰트: Pretendard (expo-font으로 로드 필요)
// ============================================================


// Pretendard 폰트 패밀리 상수
// expo-font에서 로드한 이름과 일치해야 함
export const FONT_FAMILY = {
  regular: "Pretendard-Regular",
  medium: "Pretendard-Medium",
  semibold: "Pretendard-SemiBold",
  bold: "Pretendard-Bold",
  title: "LINESeedKR-Regular", // 큰 제목 전용(components/ui/Text가 20px+굵게일 때 자동 적용). Bold는 너무 굵다는 피드백(12-24)으로 Regular
} as const;

// 글자 정의는 styles/foundation.ts text.t1~t8 하나(components/kit의 type). 옛 정의 셋 정리
// (docs/research/design-system-v2.md 5절): textStyles 삭제(18회차) → 의미 이름 typography.*(9화면)를 t단계로 옮기고
// 쓰는 곳 0이던 v1 역할 스케일 type(display·number…)과 함께 삭제(20회차). 여기엔 폰트 이름만 남김.
