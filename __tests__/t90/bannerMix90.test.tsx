// 90차: 띠배너(StripBanner·StripBannerSlot), 최근 본 곳(RecentPlaces), 홈 유튜버 PICK 줄, 믹스 부품(mix),
// 기본 버튼(ui/Button), 글꼴 Text(굵기 → Pretendard 파일·자간·글자 크기 고정)
import React from "react";
import { AppState, FlatList, Linking, StyleSheet, Text as RNText } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { NavigationContext } from "@react-navigation/native";
import { StripBanner, StripBannerSlot } from "@/components/StripBanner";
import RecentPlaces from "@/screens/search/components/RecentPlaces";
import YoutuberPickRow from "@/screens/home/components/sections/YoutuberPickRow";
import { CategoryBar, PhotoCard, PhotoCardSkeleton, SearchPill, ToolButton } from "@/components/mix";
import Button from "@/components/ui/Button";
import Text, { TextInput } from "@/components/ui/Text";
import { stripBannersFor, type StripBannerItem } from "@/constants/stripBanners";

const mockNavigate = jest.fn();
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ navigate: mockNavigate }),
}));

const mockQuery = { data: undefined as StripBannerItem[] | undefined, keys: [] as string[] };
jest.mock("@/hooks/useCachedQuery", () => ({
  useCachedQuery: (key: string) => {
    mockQuery.keys.push(key);
    return { data: mockQuery.data, loading: false, error: null, refetch: jest.fn() };
  },
}));
jest.mock("@/services/stripBanners", () => ({
  ...jest.requireActual("@/services/stripBanners"),
  fetchStripBanners: jest.fn(),
}));

const mockRecent = { recent: [] as any[], clear: jest.fn() };
jest.mock("@/hooks/useRecentPlaces", () => ({ useRecentPlaces: () => mockRecent }));

const flat = (style: unknown) => StyleSheet.flatten(style as any) ?? {};

const item = (id: string, over: Partial<StripBannerItem> = {}): StripBannerItem => ({
  id,
  kind: "content",
  title: `제목${id}`,
  target: { tab: "홈" },
  ...over,
});

beforeEach(() => {
  mockNavigate.mockClear();
  mockQuery.data = undefined;
  mockQuery.keys = [];
  mockRecent.recent = [];
  mockRecent.clear = jest.fn();
});

describe("StripBanner", () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("항목이 없으면 아무것도 안 그림", () => {
    const { toJSON } = render(<StripBanner items={[]} onPressItem={jest.fn()} />);
    expect(toJSON()).toBeNull();
  });

  it("한 장이면 쪽 번호 없음, 여러 장이면 '1/3'", () => {
    const r = render(<StripBanner items={[item("a")]} onPressItem={jest.fn()} />);
    expect(screen.queryByText(/\/1/)).toBeNull();
    r.rerender(<StripBanner items={[item("a"), item("b"), item("c")]} onPressItem={jest.fn()} />);
    expect(screen.getByText("1/3")).toBeTruthy();
  });

  it("제목·설명, 누르면 그 항목으로 onPressItem", () => {
    const onPress = jest.fn();
    render(<StripBanner items={[item("a", { subtitle: "설명a" }), item("b")]} onPressItem={onPress} />);
    expect(screen.getByText("설명a")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("제목b"));
    expect(onPress).toHaveBeenCalledWith(expect.objectContaining({ id: "b" }));
  });

  it("광고는 '광고' 딱지와 '광고, 제목' 접근성 이름", () => {
    render(<StripBanner items={[item("ad", { kind: "ad", title: "숙소 특가" })]} onPressItem={jest.fn()} />);
    expect(screen.getByText("광고")).toBeTruthy();
    expect(screen.getByLabelText("광고, 숙소 특가")).toBeTruthy();
  });

  it("사진이 없고 아이콘만 있으면 아이콘을 그림", () => {
    render(<StripBanner items={[item("a", { icon: "film-outline", tone: "teal" })]} onPressItem={jest.fn()} />);
    expect(screen.getByText("icon:film-outline")).toBeTruthy();
  });

  it("4초마다 다음 장, 끝에서 처음으로(애니메이션 없이)", () => {
    jest.useFakeTimers();
    const spy = jest.spyOn(FlatList.prototype, "scrollToOffset").mockImplementation(() => {});
    render(<StripBanner items={[item("a"), item("b")]} onPressItem={jest.fn()} />);
    spy.mockClear();
    act(() => jest.advanceTimersByTime(4000));
    expect(screen.getByText("2/2")).toBeTruthy();
    expect(spy.mock.calls[0][0]).toEqual(expect.objectContaining({ animated: true }));
    act(() => jest.advanceTimersByTime(4000));
    expect(screen.getByText("1/2")).toBeTruthy();
    expect(spy.mock.calls[1][0]).toEqual(expect.objectContaining({ offset: 0, animated: false }));
  });

  it("손가락이 닿아 있는 동안은 넘기지 않음", () => {
    jest.useFakeTimers();
    jest.spyOn(FlatList.prototype, "scrollToOffset").mockImplementation(() => {});
    const { toJSON } = render(<StripBanner items={[item("a"), item("b")]} onPressItem={jest.fn()} />);
    const wrap = toJSON() as any;
    act(() => wrap.props.onTouchStart());
    act(() => jest.advanceTimersByTime(8000));
    expect(screen.getByText("1/2")).toBeTruthy();
    act(() => wrap.props.onTouchEnd());
    act(() => jest.advanceTimersByTime(4000));
    expect(screen.getByText("2/2")).toBeTruthy();
  });

  it("손으로 넘겨 멈추면 그 쪽 번호(범위 밖은 잘라냄)", () => {
    render(<StripBanner items={[item("a"), item("b"), item("c")]} onPressItem={jest.fn()} />);
    const wrap = screen.toJSON() as any;
    act(() => wrap.props.onLayout({ nativeEvent: { layout: { width: 300 } } }));
    const list = screen.UNSAFE_getByType(FlatList);
    act(() => list.props.onMomentumScrollEnd({ nativeEvent: { contentOffset: { x: 600 } } }));
    expect(screen.getByText("3/3")).toBeTruthy();
    act(() => list.props.onMomentumScrollEnd({ nativeEvent: { contentOffset: { x: 5000 } } }));
    expect(screen.getByText("3/3")).toBeTruthy();
    act(() => list.props.onMomentumScrollEnd({ nativeEvent: { contentOffset: { x: -100 } } }));
    expect(screen.getByText("1/3")).toBeTruthy();
  });

  it("항목이 바뀌면 첫 장으로(4/2 같은 번호 방지)", () => {
    const r = render(<StripBanner items={[item("a"), item("b"), item("c")]} onPressItem={jest.fn()} />);
    const list = screen.UNSAFE_getByType(FlatList);
    act(() => list.props.onMomentumScrollEnd({ nativeEvent: { contentOffset: { x: 99999 } } }));
    expect(screen.getByText("3/3")).toBeTruthy();
    r.rerender(<StripBanner items={[item("x"), item("y")]} onPressItem={jest.fn()} />);
    expect(screen.getByText("1/2")).toBeTruthy();
  });

  it("화면이 안 보이면(blur) 넘김 멈춤, 다시 focus면 돌아감", () => {
    jest.useFakeTimers();
    jest.spyOn(FlatList.prototype, "scrollToOffset").mockImplementation(() => {});
    const listeners: Record<string, () => void> = {};
    const nav: any = {
      isFocused: () => true,
      addListener: (e: string, cb: () => void) => {
        listeners[e] = cb;
        return () => delete listeners[e];
      },
    };
    render(
      <NavigationContext.Provider value={nav}>
        <StripBanner items={[item("a"), item("b")]} onPressItem={jest.fn()} />
      </NavigationContext.Provider>,
    );
    act(() => listeners.blur());
    act(() => jest.advanceTimersByTime(8000));
    expect(screen.getByText("1/2")).toBeTruthy();
    act(() => listeners.focus());
    act(() => jest.advanceTimersByTime(4000));
    expect(screen.getByText("2/2")).toBeTruthy();
  });

  it("앱이 백그라운드로 가면 넘김 멈춤", () => {
    jest.useFakeTimers();
    jest.spyOn(FlatList.prototype, "scrollToOffset").mockImplementation(() => {});
    let onChange: (s: string) => void = () => {};
    jest.spyOn(AppState, "addEventListener").mockImplementation((_t: any, cb: any) => {
      onChange = cb;
      return { remove: jest.fn() } as any;
    });
    render(<StripBanner items={[item("a"), item("b")]} onPressItem={jest.fn()} />);
    act(() => onChange("background"));
    act(() => jest.advanceTimersByTime(8000));
    expect(screen.getByText("1/2")).toBeTruthy();
    act(() => onChange("active"));
    act(() => jest.advanceTimersByTime(4000));
    expect(screen.getByText("2/2")).toBeTruthy();
  });
});

describe("StripBannerSlot", () => {
  it("서버 띠가 없으면 앱 상수(자리별 순서)로, 캐시 키는 자리 이름", () => {
    render(<StripBannerSlot placement="explore" />);
    expect(mockQuery.keys).toContain("strip-banners::explore");
    const first = stripBannersFor("explore")[0];
    expect(screen.getByLabelText(first.title)).toBeTruthy();
  });

  it("서버 띠가 있으면 그것만", () => {
    mockQuery.data = [item("srv", { title: "관리자 띠" })];
    render(<StripBannerSlot placement="talk" />);
    expect(screen.getByLabelText("관리자 띠")).toBeTruthy();
    expect(screen.queryByText(/\/\d/)).toBeNull();
  });

  it("홈(핫페퍼 자리)에서는 음식점 광고를 거르고 다른 광고는 둠", () => {
    mockQuery.data = [
      item("food", { kind: "ad", adCategory: "restaurant", title: "라멘 광고" }),
      item("hotel", { kind: "ad", adCategory: "hotel", title: "호텔 광고" }),
    ];
    render(<StripBannerSlot placement="home" />);
    expect(screen.queryByLabelText("광고, 라멘 광고")).toBeNull();
    expect(screen.getByLabelText("광고, 호텔 광고")).toBeTruthy();
  });

  it("둘러보기 자리에서는 음식점 광고도 그대로", () => {
    mockQuery.data = [item("food", { kind: "ad", adCategory: "restaurant", title: "라멘 광고" })];
    render(<StripBannerSlot placement="explore" />);
    expect(screen.getByLabelText("광고, 라멘 광고")).toBeTruthy();
  });

  it("주소 대상이면 바깥 주소 열기(실패는 삼킴)", async () => {
    const open = jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("x"));
    mockQuery.data = [item("u", { target: { url: "https://ex.test" } })];
    render(<StripBannerSlot placement="talk" />);
    fireEvent.press(screen.getByLabelText("제목u"));
    await act(async () => {});
    expect(open).toHaveBeenCalledWith("https://ex.test");
    expect(mockNavigate).not.toHaveBeenCalled();
    open.mockRestore();
  });

  it("탭+화면 대상이면 navigate(탭, {screen, params, initial:false}), 탭만이면 navigate(탭)", () => {
    mockQuery.data = [
      item("s", { target: { tab: "검색", screen: "AnimePilgrimageList", params: { a: 1 } } }),
      item("t", { target: { tab: "일정" } }),
    ];
    render(<StripBannerSlot placement="talk" />);
    fireEvent.press(screen.getByLabelText("제목s"));
    fireEvent.press(screen.getByLabelText("제목t"));
    expect(mockNavigate.mock.calls).toEqual([
      ["검색", { screen: "AnimePilgrimageList", params: { a: 1 }, initial: false }],
      ["일정"],
    ]);
  });
});

describe("RecentPlaces", () => {
  it("본 곳이 없으면 구역을 안 그림", () => {
    const { toJSON } = render(<RecentPlaces onOpen={jest.fn()} />);
    expect(toJSON()).toBeNull();
  });

  it("제목·이름·'다시 보기' 이름, 누르면 onOpen(그 장소)", () => {
    mockRecent.recent = [
      { placeId: 1, name: "센소지", category: "attraction" },
      { placeId: 1, source: "youtuber", name: "유튜버 라멘", category: "restaurant" },
    ];
    const onOpen = jest.fn();
    render(<RecentPlaces onOpen={onOpen} />);
    expect(screen.getByText("최근 본 곳")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("유튜버 라멘 다시 보기"));
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ source: "youtuber" }));
  });

  it("'지우기'는 clear", () => {
    mockRecent.recent = [{ placeId: 1, name: "센소지" }];
    render(<RecentPlaces onOpen={jest.fn()} />);
    fireEvent.press(screen.getByText("지우기"));
    expect(mockRecent.clear).toHaveBeenCalled();
  });
});

describe("YoutuberPickRow", () => {
  const pl = (id: number, over: any = {}) => ({ id, name: `place${id}`, name_ko: null, category: "cafe", thumbnail_url: null, ...over });

  it("읽는 중이거나 0개면 아무것도 안 그림", () => {
    const r = render(<YoutuberPickRow places={[pl(1)] as any} loading onPressPlace={jest.fn()} />);
    expect(r.toJSON()).toBeNull();
    r.rerender(<YoutuberPickRow places={[]} loading={false} onPressPlace={jest.fn()} />);
    expect(r.toJSON()).toBeNull();
  });

  it("제목 '유튜버 PICK', 한국어 이름 우선, 카테고리 한국어, 누르면 그 장소", () => {
    const onPress = jest.fn();
    render(<YoutuberPickRow places={[pl(1, { name_ko: "카페 한글" }), pl(2)] as any} loading={false} onPressPlace={onPress} />);
    expect(screen.getByText("유튜버 PICK")).toBeTruthy();
    expect(screen.getByText("카페 한글")).toBeTruthy();
    expect(screen.getByText("place2")).toBeTruthy();
    expect(screen.getAllByText("카페").length).toBeGreaterThan(0);
    fireEvent.press(screen.getByText("place2"));
    expect(onPress).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }));
  });
});

describe("mix 부품", () => {
  it("SearchPill: 라벨·접근성 이름·누름", () => {
    const onPress = jest.fn();
    render(<SearchPill label="장소 검색" onPress={onPress} />);
    fireEvent.press(screen.getByLabelText("장소 검색"));
    expect(onPress).toHaveBeenCalled();
    expect(screen.getByText("icon:search-outline")).toBeTruthy();
  });

  it("CategoryBar: 고른 칸은 굵게, 누르면 onChange(key)", () => {
    const onChange = jest.fn();
    render(<CategoryBar items={[{ key: "a", label: "관광" }, { key: "b", label: "맛집" }]} value="a" onChange={onChange} />);
    expect(flat(screen.getByText("관광").props.style).fontFamily).toBe("Pretendard-Bold");
    expect(flat(screen.getByText("맛집").props.style).fontFamily).toBe("Pretendard-Medium");
    fireEvent.press(screen.getByLabelText("맛집"));
    expect(onChange).toHaveBeenCalledWith("b");
  });

  it("PhotoCard: 사진·제목·부제, 사진이 깨지면 카테고리 아이콘", () => {
    render(<PhotoCard uri="https://x/a.jpg" category="cafe" title="카페A" sub="시부야" onPress={jest.fn()} />);
    expect(screen.getByText("시부야")).toBeTruthy();
    const { Image } = jest.requireActual("react-native");
    act(() => screen.UNSAFE_getByType(Image).props.onError());
    expect(screen.getByText("icon:cafe")).toBeTruthy();
  });

  it("PhotoCard: 주소 없고 모르는 카테고리면 location 아이콘, 부제 없음", () => {
    const onPress = jest.fn();
    render(<PhotoCard category="zzz" title="곳" onPress={onPress} />);
    expect(screen.getByText("icon:location")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("곳"));
    expect(onPress).toHaveBeenCalled();
  });

  it("PhotoCard: overlay를 사진 위에 그림, ratio 반영", () => {
    const { toJSON } = render(<PhotoCard image={1 as any} title="곳" ratio={1.5} overlay={<RNText>저장</RNText>} onPress={jest.fn()} />);
    expect(screen.getByText("저장")).toBeTruthy();
    expect(JSON.stringify(toJSON())).toContain('"aspectRatio":1.5');
  });

  it("PhotoCardSkeleton: 사진 칸 + 글줄 두 개(70%·40%)", () => {
    const { toJSON } = render(<PhotoCardSkeleton />);
    const json = JSON.stringify(toJSON());
    expect(json).toContain('"width":"70%"');
    expect(json).toContain('"width":"40%"');
  });

  it("ToolButton: 아이콘·이름, 누름", () => {
    const onPress = jest.fn();
    render(<ToolButton icon="language" tone="blue" label="번역" onPress={onPress} />);
    expect(screen.getByText("icon:language")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("번역"));
    expect(onPress).toHaveBeenCalled();
  });
});

describe("ui/Button", () => {
  it("라벨·누름", () => {
    const onPress = jest.fn();
    render(<Button label="확인" onPress={onPress} />);
    fireEvent.press(screen.getByText("확인"));
    expect(onPress).toHaveBeenCalled();
  });

  it("disabled면 누름 무시·반투명", () => {
    const onPress = jest.fn();
    const { toJSON } = render(<Button label="확인" onPress={onPress} disabled />);
    fireEvent.press(screen.getByText("확인"));
    expect(onPress).not.toHaveBeenCalled();
    expect(flat((toJSON() as any).props.style).opacity).toBe(0.5);
  });

  it("loading이면 라벨 대신 스피너, 누름 무시", () => {
    const onPress = jest.fn();
    render(<Button label="확인" onPress={onPress} loading />);
    expect(screen.queryByText("확인")).toBeNull();
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
  });

  it("크기 lg는 글자 16, outline은 테두리 1", () => {
    const { toJSON } = render(<Button label="큰" size="lg" variant="outline" />);
    expect(flat(screen.getByText("큰").props.style).fontSize).toBe(16);
    expect(flat((toJSON() as any).props.style).borderWidth).toBe(1);
  });
});

describe("ui/Text", () => {
  it("굵기에 맞는 Pretendard 파일, fontWeight는 지움", () => {
    render(
      <>
        <Text style={{ fontWeight: "700" }}>굵게</Text>
        <Text style={{ fontWeight: "600" }}>반굵게</Text>
        <Text>보통</Text>
      </>,
    );
    const b = flat(screen.getByText("굵게").props.style);
    expect(b.fontFamily).toBe("Pretendard-Bold");
    expect(b.fontWeight).toBeUndefined();
    expect(flat(screen.getByText("반굵게").props.style).fontFamily).toBe("Pretendard-SemiBold");
    expect(flat(screen.getByText("보통").props.style).fontFamily).toBe("Pretendard-Regular");
  });

  it("자간 기본 -2.5%(크기 비례), 지정하면 그 값", () => {
    render(
      <>
        <Text style={{ fontSize: 20 }}>a</Text>
        <Text>b</Text>
        <Text style={{ fontSize: 12, letterSpacing: 1 }}>c</Text>
      </>,
    );
    expect(flat(screen.getByText("a").props.style).letterSpacing).toBe(-0.5);
    expect(flat(screen.getByText("b").props.style).letterSpacing).toBe(-0.35);
    expect(flat(screen.getByText("c").props.style).letterSpacing).toBe(1);
  });

  it("다른 글꼴(고정폭 등)을 직접 주면 그대로", () => {
    render(<Text style={{ fontFamily: "monospace", fontWeight: "700" }}>m</Text>);
    const st = flat(screen.getByText("m").props.style);
    expect(st.fontFamily).toBe("monospace");
    expect(st.fontWeight).toBe("700");
  });

  it("폰 글자 크기를 따르지 않음(기본 false), 직접 주면 그 값", () => {
    render(
      <>
        <Text>x</Text>
        <Text allowFontScaling>y</Text>
      </>,
    );
    expect(screen.getByText("x").props.allowFontScaling).toBe(false);
    expect(screen.getByText("y").props.allowFontScaling).toBe(true);
  });

  it("TextInput도 Pretendard·글자 크기 고정", () => {
    render(<TextInput testID="in" style={{ fontWeight: "500" }} />);
    const el = screen.getByTestId("in");
    expect(flat(el.props.style).fontFamily).toBe("Pretendard-Medium");
    expect(el.props.allowFontScaling).toBe(false);
  });
});
