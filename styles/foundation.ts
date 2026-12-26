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
  t1: { fontSize: 22, lineHeight: 30, fontWeight: "700", color: ui.ink }, // 26→22(12-24 사용자: 지명이 너무 커서 외국 앱 같다)
  t2: { fontSize: 20, lineHeight: 28, fontWeight: "700", color: ui.ink }, // 22→20(같은 이유)
  t3: { fontSize: 20, lineHeight: 28, fontWeight: "700", color: ui.ink },
  t4: { fontSize: 18, lineHeight: 25, fontWeight: "700", color: ui.ink },
  t5: { fontSize: 16, lineHeight: 23, fontWeight: "600", color: ui.ink },
  t6: { fontSize: 14, lineHeight: 21, fontWeight: "400", color: ui.body },
  t7: { fontSize: 13, lineHeight: 19, fontWeight: "400", color: ui.sub },
  t8: { fontSize: 12, lineHeight: 17, fontWeight: "600", color: ui.sub },
} as const;

// t8(12)보다 작은 글자 — 사진 저작자 표기·제공처 표기처럼 화면 정보가 아닌 "출처 줄"에만(2026-12-24 토큰 래칫: 손 숫자 10·11 → 토큰)
export const fine = {
  credit: { fontSize: 10, lineHeight: 14 } as TextStyle, // 사진 위 저작자 알약(흰 글자)
  note: { fontSize: 11, lineHeight: 15 } as TextStyle, // 바탕 위 제공처 표기(회색 글자)
} as const;
// 숫자 — 자릿수 폭을 고정해(tabular) D-12·912원·10:30이 바뀌어도 글자가 좌우로 흔들리지 않게.
// hero는 화면에 하나뿐인 큰 숫자(홈 D-N 카드) — 디자인 시스템 D7 "큰 숫자 40/48 예외"의 사이 값, 와이어프레임 v1 기준 44.
export const tabular: TextStyle = { fontVariant: ["tabular-nums"] };
// 단계(t1~t8) 굵기 400·600 사이 — 일정 Day 시간 열(와이어프레임 ⑤ 14·500)처럼 숫자를 본문보다 살짝 세울 때만
export const medium: TextStyle = { fontWeight: "500" };
export const figure = {
  hero: { fontSize: 44, lineHeight: 52, fontWeight: "700", color: ui.ink, fontVariant: ["tabular-nums"] } as TextStyle,
} as const;

// 세로 리듬은 세 칸만(2026-11-26 리듬 점검: 화면마다 구역 간격이 12~36 손 숫자라 흐름이 끊김).
// inner=구역 제목과 내용 사이, block=구역과 구역 사이, chapter=성격이 바뀌는 큰 묶음 사이(정보 층 → 표현 층 등).
// 화면에서 구역 간격을 숫자로 쓰지 말고 kit Section을 쓴다.
// 2026-12-24(korean-app-feel.md 4단계): 배민·여기어때처럼 구역 안은 촘촘하게 block 32→24,
// 성격이 바뀌는 곳은 빈 공간 56 대신 8 높이 회색 띠(kit SectionBand, 위아래 bandGap) — Section space="chapter"가 띠를 그린다.
// chapter(40)는 목록 맨 아래 여유(FAB 가림 방지 등)에만 남음.
export const rhythm = {
  inner: 8,
  // 32·56 → 24·40(사용자 #284, 2026-12-24 dense-cards): 구역 사이가 넓어 한 화면에 구역이 하나 반만 보였음(배민·당근 대비)
  block: 24,
  chapter: 40,
  band: 8, // 회색 띠 높이(section-band)
  bandGap: 20, // 띠 위아래 여백
} as const;

// 아이콘은 네 크기만. 기본은 -outline, 선택된 것만 채운 모양
export const iconSize = {
  s: 16, // 글자 옆, 화살표
  m: 20, // 줄 안의 아이콘
  l: 24, // 상단 바, 탭, 도구
  xl: 32, // 사진 자리표시
} as const;

// 종류 격자 그림(3D 컬러 그림, constants/categoryArt) — 글리프가 아니라 그림이라 iconSize 네 단계와 따로.
// 국내 앱 카테고리 격자는 그림 40~56 + 글자 12~13(docs/research/korean-app-feel.md 2절 '아이콘 크기')
export const artSize = {
  grid: 48, // 둘러보기 종류 칸 — 2026-12-24 회색 칸(64) 안 40 → 칸 없이 48(배민·NOL식 아이콘 격자)
} as const;

// 칩 높이 — m=기본(목록 위 필터), s=지도 위처럼 좁은 곳(당근 SEED small/medium 참고, korean-app-feel.md '칩 필터')
export const chipSize = {
  m: { height: 32, paddingHorizontal: 12 },
  s: { height: 28, paddingHorizontal: 10 },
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
  tile: { w: 128, h: 160 }, // 가로로 넘기는 사진 카드(4:5). 150→128(사용자 #284 정보 밀도: 한 화면에 2.5장 → 3장 가까이)
  cover: { tall: 1.4, short: 1.0 }, // 2열 표지 높이 = 칸 너비 × 비율, 번갈아 써서 메이슨리
  avatar: { s: 18, m: 40, l: 72 },
  stamp: { s: 18, l: 68 }, // 뱃지: 이름 옆 / 프로필
  explore: { cols: 3, gap: 2 },
  thumb: 64, // 글 목록 오른쪽 사진
  fab: 52, // 떠 있는 글쓰기 버튼(빨간 원 +) — 큰 버튼·네모 버튼 높이 52와 같게
  strip: { size: 104, gap: 4 }, // 홈 사진 가로 한 줄(정사각) // 사진만 격자(인스타 탐색식) — 화면 끝까지, 칸 사이 2
} as const;

// 띠배너(components/StripBanner) — 국내 앱(토스·배민·여기어때·마이리얼트립)식 얇은 가로 배너. 정책은 docs/research/strip-banner.md
// 높이 72: 64는 제목+한 줄 설명이 빠듯했고, 80이 넘으면 띠가 아니라 카드로 보임. 4초마다 다음 장(만지는 동안 멈춤)
export const stripBanner = {
  height: 72,
  art: 48, // 오른쪽 사진·아이콘 칸
  interval: 4000,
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

// 끌어올리는 시트(components/mix/SnapSheet) — 손잡이 자리·막대 크기와 위로 드리우는 그림자.
// 그림자는 float보다 넓고 위쪽(-2)으로: 시트는 지도 위 버튼보다 큰 면이라 경계가 더 부드러워야 함. 값은 예전 SnapSheet 그대로
export const sheet = {
  handleArea: 36,
  handle: { width: 36, height: 4 },
  shadow: {
    shadowColor: colors.shadow,
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -2 },
    elevation: 12,
  },
} as const;
