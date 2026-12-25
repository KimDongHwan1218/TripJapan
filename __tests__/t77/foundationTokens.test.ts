// 77차 — styles/foundation(공용 기초 토큰)·tones 일관성. 50차 Styles50은 colors·spacing·radius·layout·shadows·tones 모양까지,
// 여기선 foundation의 단계 규칙(글자 여덟 단계·리듬·아이콘·모서리)과 colors·radius와의 연결을 본다.
import {
  ui,
  text,
  fine,
  tabular,
  medium,
  figure,
  rhythm,
  iconSize,
  artSize,
  chipSize,
  corner,
  motion,
  brand,
  express,
  stripBanner,
  social,
  float,
} from "@/styles/foundation";
import { colors } from "@/styles/colors";
import { radius } from "@/styles/radius";
import { spacing } from "@/styles/spacing";
import { tones } from "@/styles/tones";

const HEX = /^#[0-9A-F]{6}$/i;
const lum = (h: string) => {
  const c = [1, 3, 5]
    .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a: string, b: string) => {
  const x = lum(a);
  const y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
const STEPS = ["t1", "t2", "t3", "t4", "t5", "t6", "t7", "t8"] as const;

describe("ui 잉크·면", () => {
  it("제목 잉크는 colors.textPrimary와 같은 값(잉크 두 가지 방지)", () => {
    expect(ui.ink).toBe(colors.textPrimary);
  });

  it("본문·보조·선·면·빨강이 colors 토큰을 그대로 가리킴", () => {
    expect(ui.body).toBe(colors.textSecondary);
    expect(ui.sub).toBe(colors.textTertiary);
    expect(ui.line).toBe(colors.borderSubtle);
    expect(ui.lineStrong).toBe(colors.border);
    expect(ui.page).toBe(colors.surface);
    expect(ui.tint).toBe(colors.neutral100);
    expect(ui.red).toBe(colors.primary);
    expect(ui.redWeak).toBe(colors.primarySoft);
  });

  it("좌우 여백 ui.gutter는 spacing.gutter와 같음", () => {
    expect(ui.gutter).toBe(spacing.gutter);
  });
});

describe("글자 여덟 단계", () => {
  it("t1~t8 여덟 개, 크기는 위에서 아래로 줄거나 같음", () => {
    expect(Object.keys(text)).toEqual([...STEPS]);
    for (let i = 1; i < STEPS.length; i++) expect(text[STEPS[i]].fontSize).toBeLessThanOrEqual(text[STEPS[i - 1]].fontSize);
  });

  it("행간은 글자 크기의 130~150%(마디아 기준)", () => {
    for (const s of STEPS) {
      const r = text[s].lineHeight / text[s].fontSize;
      expect(r).toBeGreaterThanOrEqual(1.3);
      expect(r).toBeLessThanOrEqual(1.5);
    }
  });

  it("t5(항목 제목)와 t6(본문)은 2px 이상 차이", () => {
    expect(text.t5.fontSize - text.t6.fontSize).toBeGreaterThanOrEqual(2);
  });

  it("제목 단계(t1~t5)는 ink, 본문 t6은 body, t7·t8은 sub 색", () => {
    for (const s of ["t1", "t2", "t3", "t4", "t5"] as const) expect(text[s].color).toBe(ui.ink);
    expect(text.t6.color).toBe(ui.body);
    expect(text.t7.color).toBe(ui.sub);
    expect(text.t8.color).toBe(ui.sub);
  });

  it("현재 동작 고정: t2와 t3이 같은 크기(20/28) — 12-24 t2를 줄이며 겹침", () => {
    expect(text.t2).toEqual(text.t3);
  });

  it("출처 줄 fine은 t8(12)보다 작고, credit < note", () => {
    expect(fine.credit.fontSize as number).toBeLessThan(text.t8.fontSize);
    expect(fine.note.fontSize as number).toBeLessThan(text.t8.fontSize);
    expect(fine.credit.fontSize as number).toBeLessThan(fine.note.fontSize as number);
  });

  it("숫자 토큰: tabular·hero는 tabular-nums, medium은 500, hero는 t1보다 큼", () => {
    expect(tabular.fontVariant).toEqual(["tabular-nums"]);
    expect(figure.hero.fontVariant).toEqual(["tabular-nums"]);
    expect(medium.fontWeight).toBe("500");
    expect(figure.hero.fontSize as number).toBeGreaterThan(text.t1.fontSize);
  });
});

describe("리듬·아이콘·칩·모서리", () => {
  it("세로 리듬은 inner < block < chapter, 띠는 8", () => {
    expect(rhythm.inner).toBeLessThan(rhythm.block);
    expect(rhythm.block).toBeLessThan(rhythm.chapter);
    expect(rhythm.band).toBe(8);
    expect(rhythm.bandGap).toBe(spacing.gutter);
  });

  it("아이콘은 네 크기 s<m<l<xl, 종류 그림 48은 아이콘 단계와 따로", () => {
    expect(Object.keys(iconSize)).toEqual(["s", "m", "l", "xl"]);
    expect(iconSize.s).toBeLessThan(iconSize.m);
    expect(iconSize.m).toBeLessThan(iconSize.l);
    expect(iconSize.l).toBeLessThan(iconSize.xl);
    expect(Object.values(iconSize)).not.toContain(artSize.grid);
  });

  it("칩: s가 m보다 낮고 좁음, 높이 40 이하(작은 면)", () => {
    expect(chipSize.s.height).toBeLessThan(chipSize.m.height);
    expect(chipSize.s.paddingHorizontal).toBeLessThan(chipSize.m.paddingHorizontal);
    expect(chipSize.m.height).toBeLessThanOrEqual(40);
  });

  it("모서리 규칙은 radius 토큰만 가리킴(카드·시트=lg, 버튼·썸네일=md, 작은=sm, 원=full)", () => {
    expect(corner).toEqual({ card: radius.lg, sheet: radius.lg, control: radius.md, thumb: radius.md, small: radius.sm, full: radius.full });
    const allowed = new Set(Object.values(radius));
    for (const v of Object.values(corner)) expect(allowed.has(v)).toBe(true);
  });

  it("움직임: hero가 item보다 길고 멀리, stagger는 duration보다 짧음", () => {
    expect(motion.hero.duration).toBeGreaterThan(motion.item.duration);
    expect(motion.hero.distance).toBeGreaterThan(motion.item.distance);
    expect(motion.item.stagger).toBeLessThan(motion.item.duration);
  });
});

describe("브랜드·표현 층·띠배너·소셜", () => {
  it("브랜드 문구에 niru, 일본어 없음", () => {
    expect(brand.tagline).toContain("niru");
    expect(brand.tagline).not.toMatch(/[\u3040-\u30ff]/);
    expect(brand.splashSize).toBeGreaterThan(brand.loginLift);
  });

  it("표현 층: 사진 카드 4:5, 아바타 s<m<l, 표지 tall>short, 글쓰기 버튼 52", () => {
    expect(express.tile.w / express.tile.h).toBeCloseTo(0.8);
    expect(express.avatar.s).toBeLessThan(express.avatar.m);
    expect(express.avatar.m).toBeLessThan(express.avatar.l);
    expect(express.cover.tall).toBeGreaterThan(express.cover.short);
    expect(express.fab).toBe(52);
  });

  it("띠배너: 높이 72(64 초과·80 미만), 사진 칸은 높이보다 작음, 넘김 4초", () => {
    expect(stripBanner.height).toBeGreaterThan(64);
    expect(stripBanner.height).toBeLessThan(80);
    expect(stripBanner.art).toBeLessThan(stripBanner.height);
    expect(stripBanner.interval).toBe(4000);
  });

  it("카카오 노란 바탕과 검은 심볼 명암 4.5:1 이상, 구글 마크는 #RRGGBB", () => {
    expect(social.kakao.bg).toMatch(HEX);
    expect(contrast(social.kakao.bg, social.kakao.symbol)).toBeGreaterThan(4.5);
    expect(social.google.mark).toMatch(HEX);
  });

  it("떠 있는 그림자 float은 colors.shadow를 쓰고 투명도 0~1", () => {
    expect(float.shadowColor).toBe(colors.shadow);
    expect(float.shadowOpacity).toBeGreaterThan(0);
    expect(float.shadowOpacity).toBeLessThan(1);
    expect(float.elevation).toBeGreaterThan(0);
  });
});

describe("tones 명암", () => {
  const keys = Object.keys(tones) as (keyof typeof tones)[];

  it("fg·bg 값이 톤끼리 겹치지 않음", () => {
    expect(new Set(keys.map((k) => tones[k].fg.toUpperCase())).size).toBe(keys.length);
    expect(new Set(keys.map((k) => tones[k].bg.toUpperCase())).size).toBe(keys.length);
  });

  it("bg는 fg보다 밝음(연한 배경)", () => {
    for (const k of keys) expect(lum(tones[k].bg)).toBeGreaterThan(lum(tones[k].fg));
  });

  it("노랑 빼고 아이콘 fg/bg 명암 3:1 이상(그래픽 요소 기준)", () => {
    for (const k of keys.filter((x) => x !== "yellow")) expect(contrast(tones[k].fg, tones[k].bg)).toBeGreaterThanOrEqual(3);
  });

  it("현재 동작 고정: 노랑 fg/bg 명암은 3:1 미만(약 2.1)", () => {
    expect(contrast(tones.yellow.fg, tones.yellow.bg)).toBeLessThan(3);
  });
});
