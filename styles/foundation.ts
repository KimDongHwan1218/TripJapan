// ============================================================
// 타비 디자인 시스템 — 공용 기초 (탭이 달라도 같은 앱으로 보이게 하는 값)
// 믹스형은 탭마다 얼굴(구경/이야기/계획/도구)이 다르지만 색·글자·아이콘·모서리는 여기 하나로 쓴다.
// 예전엔 탭마다 값을 따로 정해 잉크 3종·글자 8종·아이콘 9종·모서리 12종이 섞였음(2026-11-05 사용자 "통일감이 너무 없어").
// 확정된 디자인 시스템 토큰(colors, radius)을 쓰되, 제목 잉크만 더 진하게 — #2F2F31은 흰 바탕에서 회색으로 보였음(사용자 "칙칙").
// ============================================================

import { colors } from "./colors";
import { radius } from "./radius";
import type { TextStyle } from "react-native";

export const ui = {
  ink: "#191C20", // 제목·주요 값
  body: colors.textSecondary, // 본문
  sub: colors.textTertiary, // 안 읽어도 되는 정보
  line: colors.borderSubtle, // 구분선
  lineStrong: colors.border, // 테두리 버튼·손잡이
  page: colors.surface,
  tint: colors.neutral100, // 회색 면(도구 화면 페이지, 사진 자리)
  press: colors.neutral050, // 눌렀을 때 줄 배경
  red: colors.primary,
  redWeak: colors.primarySoft,
  gutter: 20,
} as const;

// 글자는 이 여덟 단계만. t3=화면 제목, t4=섹션 제목, t5=항목 제목, t6=본문, t7=보조, t8=아주 작은 라벨
// 마디아 기준(2026-11-14, docs/research/madia.md): 제목–본문은 최소 2px 차이(16/15는 화면에서 같아 보임 → t5 17),
// 화면 제목은 24 이상, 행간은 큰 제목 약 130%·본문 140~147%. 자간 -2.5%는 components/ui/Text가 모든 글자에 넣는다.
export const text = {
  t1: { fontSize: 26, lineHeight: 34, fontWeight: "700", color: ui.ink },
  t2: { fontSize: 22, lineHeight: 29, fontWeight: "700", color: ui.ink },
  t3: { fontSize: 20, lineHeight: 28, fontWeight: "700", color: ui.ink },
  t4: { fontSize: 18, lineHeight: 25, fontWeight: "700", color: ui.ink },
  t5: { fontSize: 16, lineHeight: 23, fontWeight: "600", color: ui.ink },
  t6: { fontSize: 14, lineHeight: 21, fontWeight: "400", color: ui.body },
  t7: { fontSize: 13, lineHeight: 19, fontWeight: "400", color: ui.sub },
  t8: { fontSize: 12, lineHeight: 17, fontWeight: "600", color: ui.sub },
} as const;

// 세로 리듬은 세 칸만(2026-11-26 리듬 점검: 화면마다 구역 간격이 12~36 손 숫자라 흐름이 끊김).
// inner=구역 제목과 내용 사이, block=구역과 구역 사이, chapter=성격이 바뀌는 큰 묶음 사이(정보 층 → 표현 층 등).
// 화면에서 구역 간격을 숫자로 쓰지 말고 kit Section을 쓴다.
// tight·item·group은 구역 '안'의 간격(2026-12-17 사용자 #138, docs/research/type-space.md): 가까울수록 같은 정보로 읽힌다(근접).
// 안쪽 간격은 항상 바깥보다 작게 — tight 4 < inner 8 < item 12 < group 16 < block 32 < chapter 56.
export const rhythm = {
  tight: 4, // 한 덩어리 안의 줄(이름↔메타, 라벨↔값)
  inner: 8,
  item: 12, // 목록 줄과 줄 사이
  group: 16, // 같은 구역 안의 작은 묶음(내용↔버튼, 사실 정보끼리)
  block: 32,
  chapter: 56,
} as const;

// 글자 역할(2026-12-17 사용자 #138 "AI 디자인은 글자 역할마다 자간·행간을 다듬지 않는다", 근거 docs/research/type-space.md).
// 크기는 t1~t8 단계 그대로 쓰고, 역할에 따라 행간·자간·숫자 모양만 다르게 한다.
// - 자간: 클수록 좁게, 작을수록 0에 가깝게(애플 SF 자간표·한글 조판 관행). 예전엔 모든 글자에 -2.5% 하나 — 12px 메타까지 붙어 보였음.
// - 행간: 한 줄짜리 제목은 약 130%, 여러 줄 읽는 본문은 약 157%(한글은 글자 면이 꽉 차서 라틴보다 넓게).
// - 숫자(시간·날짜·가격·기온·거리): tabular-nums — 자릿수 폭이 같아 줄이 맞고, 값이 바뀌어도 글자가 흔들리지 않음.
// 적용: 홈·장소 상세(2026-12-17). 다른 화면은 아직 t1~t8 + Text의 -2.5%.
const TNUM: TextStyle["fontVariant"] = ["tabular-nums"];
export const role = {
  headline: { fontSize: 22, lineHeight: 30, fontWeight: "700", letterSpacing: -0.6, color: ui.ink }, // 홈 첫 문장(두 줄)
  placeName: { fontSize: 22, lineHeight: 29, fontWeight: "700", letterSpacing: -0.55, color: ui.ink }, // 상세의 주인공(2줄까지)
  sectionTitle: { fontSize: 18, lineHeight: 24, fontWeight: "700", letterSpacing: -0.4, color: ui.ink },
  cardTitle: { fontSize: 16, lineHeight: 22, fontWeight: "600", letterSpacing: -0.25, color: ui.ink }, // 카드·목록 항목 이름
  body: { fontSize: 14, lineHeight: 22, fontWeight: "400", letterSpacing: -0.15, color: ui.body }, // 여러 줄 읽는 글
  meta: { fontSize: 13, lineHeight: 18, fontWeight: "400", letterSpacing: -0.1, color: ui.sub }, // 보조 정보(종류·리뷰 수·안내)
  label: { fontSize: 13, lineHeight: 18, fontWeight: "600", letterSpacing: -0.1, color: ui.ink }, // 작은 칸 안의 이름
  time: { fontSize: 13, lineHeight: 18, fontWeight: "600", letterSpacing: 0, color: ui.sub, fontVariant: TNUM }, // 09:30
  date: { fontSize: 16, lineHeight: 22, fontWeight: "600", letterSpacing: -0.2, color: ui.ink, fontVariant: TNUM }, // 12.20 – 12.24
  figure: { fontSize: 13, lineHeight: 18, fontWeight: "600", letterSpacing: 0, color: ui.ink, fontVariant: TNUM }, // 줄 안 숫자: 도보 7분·1.2km·4.3
  number: { fontSize: 22, lineHeight: 28, fontWeight: "700", letterSpacing: -0.4, color: ui.ink, fontVariant: TNUM }, // 위젯 큰 값: 12°·915원
  price: { fontSize: 18, lineHeight: 24, fontWeight: "700", letterSpacing: -0.3, color: ui.ink, fontVariant: TNUM }, // 금액(원 단위 포함)
  badge: { fontSize: 11, lineHeight: 14, fontWeight: "700", letterSpacing: 0.2, color: ui.sub }, // 딱지·번호 점만
} satisfies Record<string, TextStyle>;

// 아이콘은 네 크기만. 기본은 -outline, 선택된 것만 채운 모양
export const iconSize = {
  s: 16, // 글자 옆, 화살표
  m: 20, // 줄 안의 아이콘
  l: 24, // 상단 바, 탭, 도구
  xl: 32, // 사진 자리표시
} as const;

// 모서리 규칙(design-system §05): 면이 작으면 작게. 사진 카드·시트=lg, 버튼·칸·썸네일=md, 작은 썸네일=sm, 칩·아바타=full
export const corner = {
  card: radius.lg,
  sheet: radius.lg,
  control: radius.md,
  thumb: radius.md,
  small: radius.sm,
  full: radius.full,
} as const;

// 움직임은 두 가지만. item=목록·카드가 차례로 뜸(kit FadeUp 기본), hero=화면 진입 때 큰 덩어리(로그인 버튼 등)
export const motion = {
  item: { duration: 240, stagger: 50, distance: 10 },
  hero: { duration: 420, delay: 120, distance: 24 },
} as const;

// 브랜드: 네이티브 스플래시(app.config imageWidth)·인트로·로그인이 같은 로고 크기·자리를 써서 전환이 끊기지 않게
export const brand = {
  splashSize: 200,
  tagline: "일본 여행, niru 하나로",
  loginLift: 88, // 로그인에서 로고가 스플래시 자리(정중앙)에서 위로 올라가는 거리 — 정중앙이면 위가 비고 버튼과 붙어 보임
} as const;

// 표현 층(두 겹 시스템, docs/research/attraction.md) — 사람·사진이 보이는 곳(홈 아래, 타비톡, 프로필)에만.
// 색은 사진이 담당해 새 색이 없다. 움직임·진동도 없다(장난스러워 보임, 2026-11-14 사용자).
export const express = {
  gap: 10, // 2열 피드·가로 카드 사이
  tile: { w: 150, h: 188 }, // 가로로 넘기는 사진 카드(4:5)
  cover: { tall: 1.4, short: 1.0 }, // 2열 표지 높이 = 칸 너비 × 비율, 번갈아 써서 메이슨리
  avatar: { s: 18, m: 40, l: 72 },
  stamp: { s: 18, l: 68 }, // 뱃지: 이름 옆 / 프로필
  explore: { cols: 3, gap: 2 },
  thumb: 64, // 글 목록 오른쪽 사진
  strip: { size: 104, gap: 4 }, // 홈 사진 가로 한 줄(정사각) // 사진만 격자(인스타 탐색식) — 화면 끝까지, 칸 사이 2
} as const;

// 소셜 로그인 색 — 각 회사 버튼 가이드가 정한 값이라 타비 색 규칙의 예외. 로그인 버튼에만 쓴다
export const social = {
  kakao: { bg: "#FEE500", fg: "rgba(0,0,0,0.85)", symbol: "#000000" },
  google: { mark: "#4285F4" },
} as const;

// 지도·사진 위에 떠 있는 것 공통 그림자
export const float = {
  shadowColor: colors.shadow,
  shadowOpacity: 0.15,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
  elevation: 4,
} as const;
