// 아무 테스트도 부르지 않던 상수·작은 부품 — 편의점 체인·분류·태그 표(constants/konbini)와 꿀템 목록의 맞물림,
// 달력 한국어(config/calendarLocale), MAP_STYLE, 핫페퍼 자리(HOTPEPPER_PLACEMENTS), setExploreCity 저장 늦추기,
// kit FadeUp, 탭 머리 로고(TabiLogo), 니루톡 글쓰기 버튼(WriteButton).
// 테스트 28차(tests-screens-28). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { Text } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";
import { KONBINI_CATEGORIES, KONBINI_CHAINS, KONBINI_ITEMS, KONBINI_TAG_LABEL } from "@/constants/konbini";
import { tones } from "@/styles/tones";
import { hasJapanese } from "@/utils/korean";

describe("편의점 표(constants/konbini)", () => {
  it("체인은 세븐·로손·패밀리 세 곳, key·이름 겹침 없음, 'all'은 표에 없음", () => {
    expect(KONBINI_CHAINS.map((c) => c.key)).toEqual(["seven", "lawson", "family"]);
    expect(new Set(KONBINI_CHAINS.map((c) => c.label)).size).toBe(3);
    expect(KONBINI_CHAINS.some((c) => (c.key as string) === "all")).toBe(false);
  });

  it("체인·분류의 색(tone)은 모두 tones에 있는 이름", () => {
    [...KONBINI_CHAINS, ...KONBINI_CATEGORIES].forEach((x) => expect(Object.keys(tones)).toContain(x.tone));
  });

  it("분류 key는 겹치지 않고, 꿀템이 쓰는 분류는 전부 표에 있음", () => {
    const keys = KONBINI_CATEGORIES.map((c) => c.key);
    expect(new Set(keys).size).toBe(keys.length);
    KONBINI_ITEMS.forEach((it) => expect(keys).toContain(it.category));
  });

  it("꿀템 체인은 표의 체인이거나 'all'", () => {
    const chains = [...KONBINI_CHAINS.map((c) => c.key), "all"];
    KONBINI_ITEMS.forEach((it) => expect(chains).toContain(it.chain));
  });

  it("체인 전용 상품엔 'only' 태그가 붙고 공통(all)엔 없음, 모든 태그는 라벨이 있음", () => {
    KONBINI_ITEMS.forEach((it) => {
      expect(it.tags.includes("only")).toBe(it.chain !== "all");
      it.tags.forEach((t) => expect(KONBINI_TAG_LABEL[t]).toBeTruthy());
    });
  });

  it("화면에 그리는 글자(체인·분류·태그 라벨, 상품 이름·설명)엔 일본어가 없음, id는 겹치지 않음", () => {
    const shown = [
      ...KONBINI_CHAINS.flatMap((c) => [c.label, c.short, c.strength]),
      ...KONBINI_CATEGORIES.map((c) => c.label),
      ...Object.values(KONBINI_TAG_LABEL),
      ...KONBINI_ITEMS.flatMap((i) => [i.name, i.desc]),
    ];
    expect(shown.filter(hasJapanese)).toEqual([]);
    const ids = KONBINI_ITEMS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("가격이 있으면 양의 정수(엔)", () => {
    KONBINI_ITEMS.filter((i) => i.price !== undefined).forEach((i) => {
      expect(Number.isInteger(i.price)).toBe(true);
      expect(i.price!).toBeGreaterThan(0);
    });
  });
});

describe("config — 달력 한국어·지도 스타일", () => {
  it("불러오면 react-native-calendars 기본 언어가 ko, 달·요일 이름이 한국어 12개·7개", () => {
    const { LocaleConfig } = require("react-native-calendars");
    require("@/config/calendarLocale");
    expect(LocaleConfig.defaultLocale).toBe("ko");
    const ko = LocaleConfig.locales.ko;
    expect(ko.monthNames).toHaveLength(12);
    expect(ko.monthNames[0]).toBe("1월");
    expect(ko.monthNames[11]).toBe("12월");
    expect(ko.dayNamesShort).toEqual(["일", "월", "화", "수", "목", "금", "토"]);
    expect(ko.dayNames[0]).toBe("일요일");
    expect(ko.today).toBe("오늘");
  });

  it("MAP_STYLE은 빈 배열(지도 글자를 끄지 않음)", () => {
    expect(require("@/config/mapStyle").MAP_STYLE).toEqual([]);
  });
});

describe("HOTPEPPER_PLACEMENTS", () => {
  it("홈만 핫페퍼 사진 자리 — 둘러보기·니루톡은 아님", () => {
    const { HOTPEPPER_PLACEMENTS } = require("@/constants/stripBanners");
    expect(HOTPEPPER_PLACEMENTS.has("home")).toBe(true);
    expect(HOTPEPPER_PLACEMENTS.has("explore")).toBe(false);
    expect(HOTPEPPER_PLACEMENTS.has("talk")).toBe(false);
    expect(HOTPEPPER_PLACEMENTS.size).toBe(1);
  });
});

describe("setExploreCity(hooks/useExploreCity)", () => {
  let AsyncStorage: any;
  let setExploreCity: (c: any) => void;
  beforeEach(() => {
    jest.useFakeTimers();
    jest.isolateModules(() => {
      jest.doMock("@/contexts/TripContext", () => ({ useTrip: () => ({ activeTrip: null }) }));
      setExploreCity = require("@/hooks/useExploreCity").setExploreCity;
      // 같은 모듈 묶음 안의 저장소 — 밖에서 부르면 다른 인스턴스라 호출이 안 보임
      const as = require("@react-native-async-storage/async-storage");
      AsyncStorage = as.default ?? as;
    });
    (AsyncStorage.setItem as jest.Mock).mockClear();
  });
  afterEach(() => jest.useRealTimers());

  it("300ms 전엔 저장하지 않고, 지나면 한 번 저장", () => {
    setExploreCity("Osaka");
    jest.advanceTimersByTime(299);
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(AsyncStorage.setItem).toHaveBeenCalledTimes(1);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith("exploreCity:v1", "Osaka");
  });

  it("연달아 넘기면 마지막 도시만 한 번 저장", () => {
    setExploreCity("Osaka");
    jest.advanceTimersByTime(200);
    setExploreCity("Kyoto");
    jest.advanceTimersByTime(200);
    setExploreCity("Fukuoka");
    jest.advanceTimersByTime(300);
    expect(AsyncStorage.setItem).toHaveBeenCalledTimes(1);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith("exploreCity:v1", "Fukuoka");
  });

  it("같은 도시를 다시 고르면 아무것도 하지 않음(저장 예약도 다시 안 함)", () => {
    setExploreCity("Nara");
    jest.advanceTimersByTime(300);
    setExploreCity("Nara");
    jest.advanceTimersByTime(1000);
    expect(AsyncStorage.setItem).toHaveBeenCalledTimes(1);
  });

  it("저장이 실패해도 던지지 않음", async () => {
    (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(new Error("disk full"));
    setExploreCity("Kobe");
    jest.advanceTimersByTime(300);
    await Promise.resolve();
    expect(AsyncStorage.setItem).toHaveBeenCalledTimes(1);
  });
});

describe("작은 부품 — FadeUp·TabiLogo·WriteButton", () => {
  it("FadeUp은 자식을 그대로 그리고 처음엔 투명(opacity 0)", () => {
    const { FadeUp } = require("@/components/kit");
    render(
      <FadeUp index={3} style={{ margin: 4 }}>
        <Text>떠오르는 칸</Text>
      </FadeUp>,
    );
    expect(screen.getByText("떠오르는 칸")).toBeTruthy();
    const host = screen.UNSAFE_root.findAll((n: any) => typeof n.type === "string" && n.props.style && JSON.stringify(n.props.style).includes('"opacity"'))[0];
    expect(JSON.stringify(host.props.style)).toMatch(/"opacity":0/);
  });

  it("FadeUp hero 프리셋도 자식을 그림", () => {
    const { FadeUp } = require("@/components/kit");
    render(
      <FadeUp preset="hero">
        <Text>큰 덩어리</Text>
      </FadeUp>,
    );
    expect(screen.getByText("큰 덩어리")).toBeTruthy();
  });

  it("TabiLogo는 접근성 이름 niru인 그림", () => {
    const { TabiLogo } = require("@/components/Header/TabHeader");
    render(<TabiLogo />);
    expect(screen.getByLabelText("niru")).toBeTruthy();
  });

  it("WriteButton은 '글쓰기' 버튼, 누르면 onPress", () => {
    const { WriteButton } = require("@/screens/community/CommunityScreen.view");
    const onPress = jest.fn();
    render(<WriteButton onPress={onPress} />);
    fireEvent.press(screen.getByLabelText("글쓰기"));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByText("icon:add")).toBeTruthy();
  });
});
