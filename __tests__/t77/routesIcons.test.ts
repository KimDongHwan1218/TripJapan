// 77차 — 띠배너가 가리키는 화면·아이콘 이름이 실제로 있는지(navigation 소스·Ionicons 글리프 표와 맞춤).
// 라우트 이름이나 아이콘 이름을 오타 내면 TS가 못 잡는 곳(screen?: string)이 있어 눌러도 아무 일이 없다.
import fs from "fs";
import path from "path";
import { stripBannersFor, filterStripBanners, type StripBannerItem } from "@/constants/stripBanners";
import { KONBINI_CHAINS, KONBINI_CATEGORIES, KONBINI_TIPS } from "@/constants/konbini";
import { tones } from "@/styles/tones";

const ROOT = path.join(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const GLYPHS: Record<string, number> = JSON.parse(
  read("node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json"),
);

// 탭 라우트 이름 → 스택 파일(MainTabNavigator TABS의 component)
const TAB_STACK: Record<string, string> = {
  홈: "navigation/HomeStackNavigator.tsx",
  검색: "navigation/SearchStackNavigator.tsx",
  타비톡: "navigation/CommunityStackNavigator.tsx",
  일정: "navigation/ScheduleStackNavigator.tsx",
  설정: "navigation/SettingsStackNavigator.tsx",
};
const screensOf = (file: string) => {
  const src = read(file);
  return new Set([...src.matchAll(/name="([^"]+)"/g)].map((m) => m[1]));
};

const ALL_PLACEMENTS = ["home", "explore", "talk"] as const;
const ALL_MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2026, i, 15));
const allItems = (): StripBannerItem[] =>
  ALL_PLACEMENTS.flatMap((p) => ALL_MONTHS.flatMap((d) => stripBannersFor(p, d)));

describe("MainTabNavigator TABS", () => {
  const src = read("navigation/MainTabNavigator.tsx");

  it("TABS의 탭 다섯 개가 TAB_STACK 표와 같은 이름", () => {
    const names = [...src.matchAll(/\{ name: "([^"]+)", label:/g)].map((m) => m[1]);
    expect(names.sort()).toEqual(Object.keys(TAB_STACK).sort());
  });

  it("탭 보이는 이름은 오늘·둘러보기·니루톡·일정·내 정보 순서", () => {
    const labels = [...src.matchAll(/label: "([^"]+)"/g)].map((m) => m[1]);
    expect(labels).toEqual(["오늘", "둘러보기", "니루톡", "일정", "내 정보"]);
  });

  it("탭 아이콘(켜짐·꺼짐) 이름이 모두 Ionicons에 있고, 꺼짐 = 켜짐 + -outline", () => {
    const pairs = [...src.matchAll(/iconActive: "([^"]+)", iconInactive: "([^"]+)"/g)];
    expect(pairs).toHaveLength(5);
    for (const [, on, off] of pairs) {
      expect(GLYPHS[on]).toBeDefined();
      expect(GLYPHS[off]).toBeDefined();
      expect(off).toBe(`${on}-outline`);
    }
  });

  it("스택마다 화면 이름이 한 파일 안에서 겹치지 않음", () => {
    for (const file of Object.values(TAB_STACK)) {
      const names = [...read(file).matchAll(/name="([^"]+)"/g)].map((m) => m[1]);
      expect(new Set(names).size).toBe(names.length);
    }
  });

  it("리뷰 쓰기(ReviewWrite)는 설정을 뺀 네 스택에 모두 있음(어느 탭에서든 같은 탭 안에서 열림)", () => {
    for (const tab of ["홈", "검색", "타비톡", "일정"]) expect(screensOf(TAB_STACK[tab]).has("ReviewWrite")).toBe(true);
    expect(screensOf(TAB_STACK["설정"]).has("ReviewWrite")).toBe(false);
  });
});

describe("띠배너 목적지·모양", () => {
  it("모든 자리·모든 달의 탭 목적지가 TABS에 있고 screen은 그 스택에 있는 화면", () => {
    for (const it of allItems()) {
      if (!("tab" in it.target)) continue;
      expect(TAB_STACK[it.target.tab]).toBeDefined();
      if (it.target.screen) expect(screensOf(TAB_STACK[it.target.tab]).has(it.target.screen)).toBe(true);
    }
  });

  it("자리마다 네 장, 한 자리 안에서 id 겹침 없음", () => {
    for (const p of ALL_PLACEMENTS)
      for (const d of ALL_MONTHS) {
        const ids = stripBannersFor(p, d).map((x) => x.id);
        expect(ids).toHaveLength(4);
        expect(new Set(ids).size).toBe(4);
      }
  });

  it("아이콘이 있으면 Ionicons 글리프, tone이 있으면 tones 이름, 사진·아이콘 중 하나는 있음", () => {
    for (const it of allItems()) {
      if (it.icon) expect(GLYPHS[it.icon]).toBeDefined();
      if (it.tone) expect(tones[it.tone]).toBeDefined();
      expect(Boolean(it.icon) || Boolean(it.image)).toBe(true);
    }
  });

  it("지금 띠배너엔 유료 광고가 없어서 핫페퍼 옆 거르기를 해도 그대로", () => {
    for (const p of ALL_PLACEMENTS) {
      const items = stripBannersFor(p, new Date(2026, 0, 1));
      expect(items.some((x) => x.kind === "ad")).toBe(false);
      expect(filterStripBanners(items, { nearHotpepper: true })).toEqual(items);
    }
  });

  it("띠배너 제목·설명엔 일본어(가나)가 없음", () => {
    for (const it of allItems()) {
      expect(it.title).not.toMatch(/[\u3040-\u30ff]/);
      expect(it.subtitle ?? "").not.toMatch(/[\u3040-\u30ff]/);
    }
  });
});

describe("편의점 아이콘", () => {
  it("체인·분류·이용 팁의 아이콘이 모두 Ionicons 글리프", () => {
    for (const c of KONBINI_CHAINS) expect(GLYPHS[c.icon]).toBeDefined();
    for (const c of KONBINI_CATEGORIES) expect(GLYPHS[c.icon]).toBeDefined();
    for (const t of KONBINI_TIPS) expect(GLYPHS[t.icon]).toBeDefined();
  });

  it("이용 팁 id 겹침 없음, 제목·본문 빈칸 아님, 일본어 없음", () => {
    expect(new Set(KONBINI_TIPS.map((t) => t.id)).size).toBe(KONBINI_TIPS.length);
    for (const t of KONBINI_TIPS) {
      expect(t.title.trim().length).toBeGreaterThan(0);
      expect(t.body.trim().length).toBeGreaterThan(10);
      expect(t.title + t.body).not.toMatch(/[\u3040-\u30ff]/);
    }
  });
});
