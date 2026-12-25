// 디자인 토큰(styles/*) — 별칭끼리 같은 값, 읽는 글자색 명암비 4.5:1(흰 바탕·회색 면), 간격 오름차순,
// 반경 호환 별칭, layout·shadows 모양, 카테고리/게시판 색 짝이 tones 안에 있음, index 다시 내보내기.
// 2026-12-25 오토파일럿(tests-screens-50)
import { Platform } from "react-native";
import * as S from "@/styles";
import { colors } from "@/styles/colors";
import { spacing } from "@/styles/spacing";
import { radius, continuousCurve } from "@/styles/radius";
import { layout } from "@/styles/layout";
import { shadows } from "@/styles/shadows";
import { FONT_FAMILY } from "@/styles/typography";
import { tones, CATEGORY_TONE, BOARD_TONE } from "@/styles/tones";

// WCAG 상대 휘도 명암비
function lum(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
function contrast(a: string, b: string) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

describe("colors", () => {
  it("브랜드 빨강과 별칭들이 같은 값", () => {
    expect(colors.primary).toBe("#E30003");
    expect(colors.strongbutton).toBe(colors.primary);
    expect(colors.focused).toBe(colors.primary);
    expect(colors.textColored).toBe(colors.primary);
    expect(colors.lightbutton).toBe(colors.primarySoft);
    expect(colors.dangerSoft).toBe(colors.primarySoft);
  });

  it("회색·면 별칭이 원래 단계와 같음", () => {
    expect(colors.surface).toBe(colors.whitebackground);
    expect(colors.textWhite).toBe(colors.textInverse);
    expect(colors.border).toBe(colors.neutral300);
    expect(colors.borderSubtle).toBe(colors.neutral200);
    expect(colors.divider).toBe(colors.neutral200);
    expect(colors.secondary).toBe(colors.neutral800);
    expect(colors.textSecondary).toBe(colors.neutral700);
    expect(colors.background).toBe(colors.neutral050);
  });

  it("모든 값이 #RRGGBB 또는 rgba(...)", () => {
    for (const v of Object.values(colors)) expect(v).toMatch(/^(#[0-9A-F]{6}|rgba\(\d+,\d+,\d+,0?\.\d+\))$/);
  });

  it("읽는 글자색(주·보조·메타)은 흰 바탕·회색 면 둘 다 4.5:1 이상", () => {
    for (const fg of [colors.textPrimary, colors.textSecondary, colors.textTertiary]) {
      expect(contrast(fg, colors.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(fg, colors.neutral100)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(colors.successText, colors.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.fall, colors.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it("neutral500은 4.5:1 미만 — 아이콘·placeholder 전용인 이유(주석과 맞음)", () => {
    expect(contrast(colors.neutral500, colors.surface)).toBeLessThan(4.5);
  });
});

describe("spacing·radius·typography", () => {
  it("간격은 작은 것부터 큰 것 순서, 화면 좌우 여백 gutter는 20", () => {
    const vals = Object.values(spacing);
    expect([...vals].sort((a, b) => a - b)).toEqual(vals);
    expect(spacing.gutter).toBe(20);
  });

  it("반경: xl=lg, pill=full(호환 별칭), 연속 곡률 값", () => {
    expect(radius.xl).toBe(radius.lg);
    expect(radius.pill).toBe(radius.full);
    expect(continuousCurve).toEqual({ borderCurve: "continuous" });
  });

  it("폰트 이름은 전부 Pretendard-", () => {
    expect(Object.values(FONT_FAMILY).every((f) => f.startsWith("Pretendard-"))).toBe(true);
  });
});

describe("layout·shadows", () => {
  it("layout: 화면 배경·주요 버튼(높이 50, 알약)·카드(반경 md, 안쪽 lg)", () => {
    expect(layout.screen).toEqual({ flex: 1, backgroundColor: colors.background });
    expect(layout.strongbutton).toMatchObject({ height: 50, borderRadius: radius.pill, backgroundColor: colors.primary });
    expect(layout.card).toEqual({ backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.lg });
    expect(layout.row).toEqual({ flexDirection: "row", alignItems: "center" });
  });

  it("shadows: 플랫폼에 맞는 모양(iOS는 shadow*, Android는 elevation), 탭바 그림자는 위로", () => {
    if (Platform.OS === "ios") {
      expect(shadows.sm).toMatchObject({ shadowColor: "#000000", shadowOpacity: 0.06, shadowRadius: 4 });
      expect((shadows.tabBar as { shadowOffset: { height: number } }).shadowOffset.height).toBeLessThan(0);
    } else if (Platform.OS === "android") {
      expect(shadows.lg).toEqual({ elevation: 8 });
    } else {
      expect(shadows.md).toEqual({});
    }
  });
});

describe("tones", () => {
  it("모든 톤이 fg·bg 둘 다 #RRGGBB", () => {
    for (const t of Object.values(tones)) {
      expect(t.fg).toMatch(/^#[0-9A-F]{6}$/);
      expect(t.bg).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it("카테고리·게시판 색 짝은 전부 tones 안의 이름", () => {
    for (const k of [...Object.values(CATEGORY_TONE), ...Object.values(BOARD_TONE)]) expect(Object.keys(tones)).toContain(k);
  });

  it("현재 동작 고정: 락커는 관광과 같은 파랑, 충전은 편의점과 같은 초록(종류 색이 겹침)", () => {
    expect(CATEGORY_TONE.locker).toBe(CATEGORY_TONE.attraction);
    expect(CATEGORY_TONE.charging).toBe(CATEGORY_TONE.conbini);
    expect(BOARD_TONE.free).toBe("yellow");
  });
});

describe("styles index", () => {
  it("colors·spacing·radius·layout·shadows·FONT_FAMILY를 한곳에서 내보냄", () => {
    expect(S.colors).toBe(colors);
    expect(S.spacing).toBe(spacing);
    expect(S.radius).toBe(radius);
    expect(S.layout).toBe(layout);
    expect(S.shadows).toBe(shadows);
    expect(S.FONT_FAMILY).toBe(FONT_FAMILY);
  });
});
