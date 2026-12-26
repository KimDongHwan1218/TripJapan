// 88차: 공통 부품 — Spinner·Skeleton, 지도 번호 핀(NumberMarker·CountPin·pinSize·SettledMarker), 브랜드(SplashMark·Tagline),
// 핫페퍼 출처, 구글 지도 아이콘, 카카오·구글 로그인 버튼, 시간 휠(TimeWheelPicker), 끌어올리는 시트(SnapSheet)
import React from "react";
import { Animated, FlatList, Image, Linking, StyleSheet, Text as RNText, View } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import Spinner from "@/components/ui/Spinner";
import Skeleton from "@/components/ui/Skeleton";
import NumberMarker, { CountPin, pinSize, SettledMarker } from "@/components/NumberMarker";
import { SplashMark, Tagline } from "@/components/Brand";
import { HotpepperCredit } from "@/components/HotpepperCredit";
import GoogleMapsIcon from "@/components/GoogleMapsIcon";
import KakaoLoginButton from "@/screens/auth/components/KakaoLogin";
import GoogleLoginButton from "@/screens/auth/components/GoogleLogin";
import TimeWheelPicker from "@/screens/schedules/components/TimeWheelPicker";
import { SnapSheet } from "@/components/mix/SnapSheet";
import { HOTPEPPER_CREDIT, HOTPEPPER_POWERED, HOTPEPPER_SITE } from "@/hooks/useHotpepperPhotos";
import { brand } from "@/styles/foundation";

// 로그인 흐름(세션·브라우저·폴링)은 훅 테스트 범위 — 버튼은 훅이 준 loading·start만 씀
const mockPolling = { loading: false, start: jest.fn() };
const mockPollingArgs: unknown[][] = [];
jest.mock("@/screens/auth/hooks/useOAuthPolling", () => ({
  useOAuthPolling: (...args: unknown[]) => {
    mockPollingArgs.push(args);
    return mockPolling;
  },
}));

const flat = (style: unknown) => StyleSheet.flatten(style as any) ?? {};

beforeEach(() => {
  mockPolling.loading = false;
  mockPolling.start = jest.fn();
  mockPollingArgs.length = 0;
});

describe("Spinner", () => {
  afterEach(() => jest.useRealTimers());

  it("progressbar 역할·'불러오는 중' 이름, 점 세 개", () => {
    render(<Spinner />);
    const bar = screen.getByLabelText("불러오는 중");
    expect(bar.props.accessibilityRole).toBe("progressbar");
    expect(bar.children).toHaveLength(3);
  });

  it("onRetry 없으면 오래 지나도 다시 불러오기 버튼 없음", () => {
    jest.useFakeTimers();
    render(<Spinner />);
    act(() => jest.advanceTimersByTime(20000));
    expect(screen.queryByText("다시 불러오기")).toBeNull();
  });

  it("onRetry가 있으면 8초 뒤에 '다시 불러오기'가 나타남(그 전엔 없음)", () => {
    jest.useFakeTimers();
    render(<Spinner onRetry={jest.fn()} />);
    act(() => jest.advanceTimersByTime(7999));
    expect(screen.queryByText("다시 불러오기")).toBeNull();
    act(() => jest.advanceTimersByTime(1));
    expect(screen.getByLabelText("다시 불러오기").props.accessibilityRole).toBe("button");
  });

  it("누르면 onRetry 호출, 버튼이 숨고 8초 타이머가 다시 시작", () => {
    jest.useFakeTimers();
    const onRetry = jest.fn();
    render(<Spinner onRetry={onRetry} />);
    act(() => jest.advanceTimersByTime(8000));
    fireEvent.press(screen.getByText("다시 불러오기"));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("다시 불러오기")).toBeNull();
    act(() => jest.advanceTimersByTime(8000));
    expect(screen.getByText("다시 불러오기")).toBeTruthy();
  });

  it("onRetry가 렌더마다 새 함수여도 타이머가 다시 시작되지 않음", () => {
    jest.useFakeTimers();
    const { rerender } = render(<Spinner onRetry={() => {}} />);
    act(() => jest.advanceTimersByTime(5000));
    rerender(<Spinner onRetry={() => {}} />);
    act(() => jest.advanceTimersByTime(3000));
    expect(screen.getByText("다시 불러오기")).toBeTruthy();
  });

  it("fullscreen이면 flex:1 가운데 정렬 바깥 칸, style 이어 붙임", () => {
    const { toJSON } = render(<Spinner fullscreen style={{ marginTop: 3 }} />);
    const root = toJSON() as any;
    expect(flat(root.props.style)).toMatchObject({ flex: 1, alignItems: "center", justifyContent: "center", marginTop: 3 });
  });
});

describe("Skeleton", () => {
  it("기본 폭 100%·높이 16, 지정 값과 style 반영", () => {
    const { toJSON, rerender } = render(<Skeleton />);
    expect(flat((toJSON() as any).props.style)).toMatchObject({ width: "100%", height: 16 });
    rerender(<Skeleton width={80} height={20} radius={4} style={{ marginBottom: 2 }} />);
    expect(flat((toJSON() as any).props.style)).toMatchObject({ width: 80, height: 20, borderRadius: 4, marginBottom: 2 });
  });

  it("깜빡임 루프를 시작하고 언마운트하면 멈춤", () => {
    const stop = jest.fn();
    const start = jest.fn();
    const spy = jest.spyOn(Animated, "loop").mockReturnValue({ start, stop, reset: jest.fn() } as any);
    const { unmount } = render(<Skeleton />);
    expect(start).toHaveBeenCalledTimes(1);
    unmount();
    expect(stop).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
});

describe("NumberMarker·CountPin·pinSize", () => {
  it("pinSize는 작은 값은 그대로, 큰 값은 안드로이드 칸(100px/밀도) 안으로 자름", () => {
    expect(pinSize(10)).toBe(10);
    expect(pinSize(1000)).toBeLessThan(1000);
    expect(pinSize(1000)).toBe(pinSize(2000));
  });

  it("번호를 그림", () => {
    render(<NumberMarker latitude={35} longitude={139} n={7} title="센소지" />);
    expect(screen.getByText("7")).toBeTruthy();
  });

  it("CountPin: 숫자, 1·2·3자리에 따라 크기가 커지되 pinSize 안", () => {
    const size = (count: number) => {
      const { toJSON, unmount } = render(<CountPin count={count} />);
      const w = flat((toJSON() as any).props.style).width;
      unmount();
      return w;
    };
    expect(size(5)).toBe(pinSize(28));
    expect(size(42)).toBe(pinSize(34));
    expect(size(150)).toBe(pinSize(40));
  });

  it("CountPin color를 주면 바탕색", () => {
    const { toJSON } = render(<CountPin count={3} color="#123456" />);
    expect(flat((toJSON() as any).props.style).backgroundColor).toBe("#123456");
    expect(screen.getByText("3")).toBeTruthy();
  });

  it("SettledMarker: 자식을 그리고 언마운트 때 타이머 정리(경고 없음)", () => {
    jest.useFakeTimers();
    const { unmount } = render(
      <SettledMarker coordinate={{ latitude: 1, longitude: 2 }} changeKey={1}>
        <RNText>핀</RNText>
      </SettledMarker>
    );
    expect(screen.getByText("핀")).toBeTruthy();
    unmount();
    expect(jest.getTimerCount()).toBe(0);
    jest.useRealTimers();
  });
});

describe("Brand", () => {
  it("Tagline은 foundation brand.tagline", () => {
    render(<Tagline />);
    expect(screen.getByText(brand.tagline)).toBeTruthy();
  });

  it("SplashMark: 로고 그림(splashSize)과 아래 자식, 손 안 받음", () => {
    const { toJSON } = render(
      <SplashMark>
        <RNText>아래 글</RNText>
      </SplashMark>
    );
    expect(screen.getByText("아래 글")).toBeTruthy();
    expect((toJSON() as any).props.pointerEvents).toBe("none");
    const img = screen.UNSAFE_getByType(Image);
    expect(flat(img.props.style)).toMatchObject({ width: brand.splashSize, height: brand.splashSize });
  });
});

describe("HotpepperCredit", () => {
  it("약관 문구 두 줄을 그대로, 링크 역할", () => {
    render(<HotpepperCredit />);
    expect(screen.getByText(HOTPEPPER_CREDIT)).toBeTruthy();
    expect(screen.getByText(HOTPEPPER_POWERED)).toBeTruthy();
    expect(screen.getByLabelText(HOTPEPPER_POWERED).props.accessibilityRole).toBe("link");
  });

  it("누르면 핫페퍼 웹서비스 주소를 엶", () => {
    const spy = jest.spyOn(Linking, "openURL").mockResolvedValue(true as any);
    render(<HotpepperCredit />);
    fireEvent.press(screen.getByText(HOTPEPPER_CREDIT));
    expect(spy).toHaveBeenCalledWith(HOTPEPPER_SITE);
    spy.mockRestore();
  });
});

describe("GoogleMapsIcon", () => {
  it("기본 20, size 반영해 그려짐", () => {
    const a = render(<GoogleMapsIcon />);
    expect(JSON.stringify(a.toJSON())).toContain("20");
    a.unmount();
    const b = render(<GoogleMapsIcon size={32} />);
    expect(b.toJSON()).toBeTruthy();
    expect(JSON.stringify(b.toJSON())).toContain("32");
  });
});

describe("KakaoLogin·GoogleLogin 버튼", () => {
  it("카카오: 훅에 ('kakao','카카오', onSuccess, onError), 라벨·말풍선 아이콘", () => {
    const onSuccess = jest.fn();
    const onError = jest.fn();
    render(<KakaoLoginButton onSuccess={onSuccess} onError={onError} />);
    expect(mockPollingArgs[0]).toEqual(["kakao", "카카오", onSuccess, onError]);
    expect(screen.getByText("카카오로 시작하기")).toBeTruthy();
    expect(screen.getByText("icon:chatbubble")).toBeTruthy();
  });

  it("카카오: 누르면 start", () => {
    render(<KakaoLoginButton onSuccess={jest.fn()} />);
    fireEvent.press(screen.getByText("카카오로 시작하기"));
    expect(mockPolling.start).toHaveBeenCalledTimes(1);
  });

  it("구글: 훅에 ('google','구글'), 라벨·구글 아이콘, 누르면 start", () => {
    render(<GoogleLoginButton onSuccess={jest.fn()} />);
    expect(mockPollingArgs[0].slice(0, 2)).toEqual(["google", "구글"]);
    expect(screen.getByText("icon:logo-google")).toBeTruthy();
    fireEvent.press(screen.getByText("Google로 시작하기"));
    expect(mockPolling.start).toHaveBeenCalledTimes(1);
  });

  it("loading이면 라벨 대신 도는 표시(글자 없음)", () => {
    mockPolling.loading = true;
    render(<KakaoLoginButton onSuccess={jest.fn()} />);
    expect(screen.queryByText("카카오로 시작하기")).toBeNull();
    render(<GoogleLoginButton onSuccess={jest.fn()} />);
    expect(screen.queryByText("Google로 시작하기")).toBeNull();
  });
});

describe("TimeWheelPicker", () => {
  const lists = () => screen.UNSAFE_getAllByType(FlatList);
  const scrollEnd = (list: any, y: number) =>
    act(() => list.props.onMomentumScrollEnd({ nativeEvent: { contentOffset: { y } } }));

  it("시 24개·분 10분 단위 6개", () => {
    render(<TimeWheelPicker value="09:30" onChange={jest.fn()} />);
    const [h, m] = lists();
    expect(h.props.data).toHaveLength(24);
    expect(h.props.data[0]).toBe("00");
    expect(m.props.data).toEqual(["00", "10", "20", "30", "40", "50"]);
  });

  it("10분 단위 사이 값(09:15)은 분 목록에 끼워 넣어 정렬", () => {
    render(<TimeWheelPicker value="09:15" onChange={jest.fn()} />);
    expect(lists()[1].props.data).toEqual(["00", "10", "15", "20", "30", "40", "50"]);
  });

  it("시 휠을 멈추면 그 칸의 시 + 지금 분", () => {
    const onChange = jest.fn();
    render(<TimeWheelPicker value="09:30" onChange={onChange} />);
    scrollEnd(lists()[0], 44 * 14 + 10);
    expect(onChange).toHaveBeenCalledWith("14:30");
  });

  it("분 휠을 멈추면 지금 시 + 그 칸의 분", () => {
    const onChange = jest.fn();
    render(<TimeWheelPicker value="09:30" onChange={onChange} />);
    scrollEnd(lists()[1], 44 * 5);
    expect(onChange).toHaveBeenCalledWith("09:50");
  });

  it("열린 값으로 스크롤 위치를 맞춤(시 index*44)", () => {
    const spy = jest.spyOn(FlatList.prototype, "scrollToOffset").mockImplementation(() => {});
    render(<TimeWheelPicker value="03:20" onChange={jest.fn()} />);
    expect(spy).toHaveBeenCalledWith({ offset: 3 * 44, animated: false });
    expect(spy).toHaveBeenCalledWith({ offset: 2 * 44, animated: false });
    spy.mockRestore();
  });

  it("(현재 동작) 끝을 넘겨 멈추면 'undefined'가 섞인 값이 그대로 나감", () => {
    const onChange = jest.fn();
    render(<TimeWheelPicker value="09:30" onChange={onChange} />);
    scrollEnd(lists()[0], 44 * 30);
    expect(onChange).toHaveBeenCalledWith("undefined:30");
  });
});

describe("SnapSheet", () => {
  const sheetStyle = (json: any) => flat(json.props.style);

  it("header·children을 그리고 높이 = h*high, 처음엔 중간(low) 위치", () => {
    const { toJSON } = render(
      <SnapSheet h={1000} header={<RNText>머리</RNText>}>
        <RNText>내용</RNText>
      </SnapSheet>
    );
    expect(screen.getByText("머리")).toBeTruthy();
    expect(screen.getByText("내용")).toBeTruthy();
    const st = sheetStyle(toJSON());
    expect(st.height).toBe(850);
    expect(st.transform[0].translateY).toBe(400);
  });

  it("h가 0이면(재기 전) 높이 0·이동 0", () => {
    const { toJSON } = render(
      <SnapSheet h={0}>
        <View />
      </SnapSheet>
    );
    const st = sheetStyle(toJSON());
    expect(st.height).toBe(0);
    expect(st.transform[0].translateY).toBe(0);
  });

  it("low·high·background 지정 반영", () => {
    const { toJSON } = render(
      <SnapSheet h={1000} low={0.5} high={0.9} background="#abcdef">
        <View />
      </SnapSheet>
    );
    const st = sheetStyle(toJSON());
    expect(st.height).toBe(900);
    expect(st.transform[0].translateY).toBe(400);
    expect(st.backgroundColor).toBe("#abcdef");
  });

  it("level을 주면 그 단계로 spring(2=내림 → h*high - h*min)", () => {
    const spy = jest.spyOn(Animated, "spring");
    render(
      <SnapSheet h={1000} level={2}>
        <View />
      </SnapSheet>
    );
    expect(spy).toHaveBeenCalled();
    expect((spy.mock.calls[spy.mock.calls.length - 1][1] as any).toValue).toBe(850 - 160);
    spy.mockRestore();
  });

  it("level 없이 h가 바뀌면 지금 단계(중간)의 새 위치로 바로 옮김", () => {
    const { toJSON, rerender } = render(
      <SnapSheet h={1000}>
        <View />
      </SnapSheet>
    );
    rerender(
      <SnapSheet h={600}>
        <View />
      </SnapSheet>
    );
    const st = sheetStyle(toJSON());
    expect(st.height).toBeCloseTo(510);
    expect(st.transform[0].translateY).toBeCloseTo(510 - 270);
  });
});
