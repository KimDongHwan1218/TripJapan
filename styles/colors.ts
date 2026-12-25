// ============================================================
// 타비 디자인 시스템 — Color Tokens
// 피그마: 컬러 스타일 시스템 (node 185:2028)
// ============================================================

export const colors = {
  // ── Brand ──────────────────────────────────────────────
  primary: "#E30003",         // Brand Primary Red
  primaryHover: "#CC0003",    // Brand Hover Red
  primarySoft: "#FFE5E3",     // Brand Soft Red (light bg, badges)

  // ── Neutral Scale ──────────────────────────────────────
  neutral900: "#2F2F31",
  neutral800: "#3A3A3D",
  neutral700: "#55575B",
  neutral500: "#8E9196",
  neutral300: "#D9D9DB",
  neutral200: "#E9E9EA",
  neutral100: "#F4F4F5",
  neutral050: "#FAFAFA",

  // ── Background ─────────────────────────────────────────
  background: "#FAFAFA",      // 스크린 기본 배경 (Figma: neutral050)
  backgroundSubtle: "#F5F5F5",// 연한 배경 구분선용
  backgroundBase: "#ECECEC",  // 구분 영역 배경

  // ── Surface ────────────────────────────────────────────
  surface: "#FFFFFF",         // 카드, 입력창, 탭바 배경
  whitebackground: "#FFFFFF", // alias (surface와 동일)

  // ── Text ───────────────────────────────────────────────
  // 명암비는 흰 배경 / 회색 면(#F4F4F5) 기준. 읽어야 하는 글자는 둘 다 4.5:1 이상(마디아 기준, docs/research/madia.md)
  textPrimary: "#191C20",     // 제목 / 주요 텍스트 17.1:1 — 예전 #2F2F31은 foundation ui.ink와 달라 잉크가 두 가지였음
  textSecondary: "#55575B",   // 본문 / 보조 텍스트 7.2:1 / 6.6:1 (neutral700)
  textTertiary: "#6B6F74",    // 메타정보 5.1:1 / 4.6:1 — #6E7277은 회색 면에서 4.41:1로 미달. 아이콘·placeholder·비활성만 neutral500(3.2:1)
  textWhite: "#FFFFFF",       // 흰색 텍스트 (버튼 위, 이미지 위)
  textInverse: "#FFFFFF",     // alias (textWhite)

  // ── Border / Divider ───────────────────────────────────
  border: "#D9D9DB",          // 기본 테두리 (neutral300)
  borderSubtle: "#E9E9EA",    // 연한 테두리 (neutral200)
  divider: "#E9E9EA",         // 섹션 구분선 (neutral200)

  // ── Status ─────────────────────────────────────────────
  danger: "#F20D0D",          // 에러 / 삭제
  dangerSoft: "#FFE5E3",      // 에러 배경 (primarySoft와 동일)
  warning: "#F4B400",         // 경고 / 주의
  success: "#34A853",         // 성공 / 완료 (아이콘·점·배경용)
  successText: "#1E7E34",     // 성공 글자색 (흰 배경 5.1:1)
  info: "#1D4ED8",            // 정보·링크 계열 파랑(번역 아이콘 등)
  fall: "#1D4ED8",            // 하락(환율 등) — 한국 금융 관례: 상승 빨강 / 하락 파랑 (6.7:1)
  shadow: "#000000",          // shadowColor 전용
  black: "#000000",           // 사진 뷰어 등 검은 배경
  scrim: "rgba(0,0,0,0.32)",  // 사진 위 흰 글자 받침(둘러보기 도시 카드) — 밝은 하늘 사진에서 흰 제목이 안 읽혔음
  scrimHero: "rgba(0,0,0,0.42)", // 홈 주인공 사진 받침 — 큰 D-day·두 줄 글이 올라가 도시 카드보다 진하게
  glass: "rgba(255,255,255,0.2)", // 사진 위 반투명 알약(홈 주인공의 다음 일정·할 일)
  onPhotoMuted: "rgba(255,255,255,0.5)", // 사진 위 꺼진 점(인디케이터) — 켜진 점은 textInverse
  backdrop: "rgba(0,0,0,0.4)", // 모달·시트 뒤 어둡게(시간 고르기, 일정 메뉴·이름 바꾸기) — 3곳이 같은 값을 손으로 썼음
  onPhotoButton: "rgba(0,0,0,0.55)", // 사진 위 작은 버튼 바탕(첨부 사진 지우기 X) — 3곳이 같은 값을 손으로 썼음

  // ── Interactive ────────────────────────────────────────
  strongbutton: "#E30003",    // 주요 CTA 버튼 (Figma: Brand Primary)
  lightbutton: "#FFE5E3",     // 연한 버튼 배경 (Figma: primarySoft)
  focused: "#E30003",         // 포커스 / 활성 상태 (탭바 active, input border)
  secondary: "#3A3A3D",       // 보조 인터랙션 색 (neutral800)

  // ── Legacy (점진적 제거 예정) ──────────────────────────
  textColored: "#E30003",     // 링크형 텍스트 "더보기" 등 → primary 사용 권장
} as const;

export type ColorKey = keyof typeof colors;
