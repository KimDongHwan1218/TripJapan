// ui/Text(Pretendard 굵기·자간·글자 크기 고정)·ui/Spinner(늦으면 다시 불러오기)·Brand·HotpepperCredit·GoogleMapsIcon. 테스트 25차
import React from "react";
import { Linking, StyleSheet } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import Text, { TextInput } from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import { SplashMark, Tagline } from "@/components/Brand";
import { HotpepperCredit } from "@/components/HotpepperCredit";
import GoogleMapsIcon from "@/components/GoogleMapsIcon";
import { HOTPEPPER_CREDIT, HOTPEPPER_POWERED, HOTPEPPER_SITE } from "@/hooks/useHotpepperPhotos";
import { brand } from "@/styles/foundation";

const flat = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

describe("ui/Text", () => {
  it("굵기 없으면 Regular, fontWeight는 지움", () => {
    render(<Text>보통</Text>);
    const st = flat(screen.getByText("보통"));
    expect(st.fontFamily).toBe("Pretendard-Regular");
    expect(st.fontWeight).toBeUndefined();
  });

  it.each([
    ["500", "Pretendard-Medium"],
    ["600", "Pretendard-SemiBold"],
    ["700", "Pretendard-Bold"],
    ["bold", "Pretendard-Bold"],
    ["300", "Pretendard-Regular"],
  ] as const)("fontWeight %s → %s", (w, fam) => {
    render(<Text style={{ fontWeight: w }}>굵기</Text>);
    expect(flat(screen.getByText("굵기")).fontFamily).toBe(fam);
  });

  it("자간은 글자 크기의 -2.5%(기본 14 → -0.35), 직접 준 자간은 그대로", () => {
    render(
      <>
        <Text>기본</Text>
        <Text style={{ fontSize: 20 }}>스물</Text>
        <Text style={{ fontSize: 20, letterSpacing: 1 }}>직접</Text>
      </>,
    );
    expect(flat(screen.getByText("기본")).letterSpacing).toBe(-0.35);
    expect(flat(screen.getByText("스물")).letterSpacing).toBe(-0.5);
    expect(flat(screen.getByText("직접")).letterSpacing).toBe(1);
  });

  it("Pretendard가 아닌 글꼴을 직접 주면 손대지 않음", () => {
    render(<Text style={{ fontFamily: "monospace", fontWeight: "700" }}>고정폭</Text>);
    const st = flat(screen.getByText("고정폭"));
    expect(st.fontFamily).toBe("monospace");
    expect(st.fontWeight).toBe("700");
    expect(st.letterSpacing).toBeUndefined();
  });

  it("폰 글자 크기를 따르지 않음(allowFontScaling 기본 false), 직접 주면 그 값", () => {
    render(
      <>
        <Text>고정</Text>
        <Text allowFontScaling>키움</Text>
      </>,
    );
    expect(screen.getByText("고정").props.allowFontScaling).toBe(false);
    expect(screen.getByText("키움").props.allowFontScaling).toBe(true);
  });

  it("TextInput도 같은 규칙(글꼴·글자 크기 고정)", () => {
    render(<TextInput testID="in" style={{ fontWeight: "600" }} />);
    const el = screen.getByTestId("in");
    expect(flat(el).fontFamily).toBe("Pretendard-SemiBold");
    expect(el.props.allowFontScaling).toBe(false);
  });
});

describe("ui/Spinner", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("점 세 개 진행 표시(불러오는 중), onRetry 없으면 다시 불러오기 버튼 안 나옴", () => {
    render(<Spinner />);
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    act(() => jest.advanceTimersByTime(20000));
    expect(screen.queryByText("다시 불러오기")).toBeNull();
  });

  it("onRetry가 있으면 8초 뒤 '다시 불러오기', 누르면 부르고 숨겼다가 8초 뒤 다시", () => {
    const onRetry = jest.fn();
    render(<Spinner onRetry={onRetry} />);
    act(() => jest.advanceTimersByTime(7999));
    expect(screen.queryByText("다시 불러오기")).toBeNull();
    act(() => jest.advanceTimersByTime(1));
    fireEvent.press(screen.getByLabelText("다시 불러오기"));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("다시 불러오기")).toBeNull();
    act(() => jest.advanceTimersByTime(8000));
    expect(screen.getByText("다시 불러오기")).toBeTruthy();
  });

  it("fullscreen이면 바깥 상자에 flex:1", () => {
    const { toJSON } = render(<Spinner fullscreen />);
    const root = toJSON() as unknown as { props: { style: unknown } };
    expect(StyleSheet.flatten(root.props.style as never)).toMatchObject({ flex: 1 });
  });
});

describe("Brand", () => {
  it("Tagline은 foundation brand.tagline", () => {
    render(<Tagline />);
    expect(screen.getByText(brand.tagline)).toBeTruthy();
  });

  it("SplashMark는 자식(소개)을 로고 아래에 그림", () => {
    render(
      <SplashMark>
        <Tagline />
      </SplashMark>,
    );
    expect(screen.getByText(brand.tagline)).toBeTruthy();
  });
});

describe("HotpepperCredit", () => {
  it("약관 문구 두 줄, 누르면 핫페퍼 웹서비스로", () => {
    const spy = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    render(<HotpepperCredit />);
    expect(screen.getByText(HOTPEPPER_CREDIT)).toBeTruthy();
    fireEvent.press(screen.getByLabelText(HOTPEPPER_POWERED));
    expect(spy).toHaveBeenCalledWith(HOTPEPPER_SITE);
    spy.mockRestore();
  });
});

describe("GoogleMapsIcon", () => {
  it("크기를 주면 그 크기, 안 주면 20", () => {
    const a = render(<GoogleMapsIcon size={32} />).toJSON();
    expect(JSON.stringify(a)).toContain("32");
    const b = render(<GoogleMapsIcon />).toJSON();
    expect(b).toBeTruthy();
    expect(JSON.stringify(b)).toContain("20");
  });
});
