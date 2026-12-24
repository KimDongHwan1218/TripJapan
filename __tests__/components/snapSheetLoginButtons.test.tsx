// 지도 위 끌어올리는 시트(components/mix/SnapSheet)와 카카오·구글 로그인 버튼(screens/auth/components) —
// 시트: 높이·처음 단계(중간)·level로 단계 이동·누르기/끌기 후 가까운 단계·부모 높이 변경. 버튼: 글자·누르면 start·로그인 중 잠금.
// 2026-12-24 오토파일럿(tests-screens-26). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { ActivityIndicator, Animated, PanResponder, StyleSheet, Text } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";

const mockPolling = jest.fn();
jest.mock("@/screens/auth/hooks/useOAuthPolling", () => ({
  useOAuthPolling: (...a: unknown[]) => mockPolling(...a),
}));

import { SnapSheet } from "@/components/mix/SnapSheet";
import KakaoLoginButton from "@/screens/auth/components/KakaoLogin";
import GoogleLoginButton from "@/screens/auth/components/GoogleLogin";

// 시트의 translateY 값(Animated.Value)을 읽음
const sheetStyle = () => StyleSheet.flatten(screen.getByTestId("sheet-child").parent!.props.style ?? {});
function sheetNode() {
  // children의 부모 쪽으로 올라가며 transform이 있는 Animated.View를 찾음
  let n: any = screen.getByTestId("sheet-child");
  while (n && !StyleSheet.flatten(n.props.style ?? {})?.transform) n = n.parent;
  return StyleSheet.flatten(n.props.style);
}

let springTo: number[] = [];
let panConfig: any;
beforeEach(() => {
  jest.clearAllMocks();
  springTo = [];
  jest.spyOn(Animated, "spring").mockImplementation(((_v: unknown, cfg: { toValue: number }) => {
    springTo.push(cfg.toValue);
    return { start: () => {}, stop: () => {}, reset: () => {} } as any;
  }) as any);
  const realCreate = PanResponder.create;
  jest.spyOn(PanResponder, "create").mockImplementation((cfg) => {
    panConfig = cfg;
    return realCreate(cfg);
  });
});
afterEach(() => jest.restoreAllMocks());

const Sheet = (p: Partial<React.ComponentProps<typeof SnapSheet>>) => (
  <SnapSheet h={1000} header={<Text>시트 머리</Text>} {...p}>
    <Text testID="sheet-child">내용</Text>
  </SnapSheet>
);
// 기본값(high 0.85, low 0.45, min 0.16, h 1000): 단계 이동량 [0, 400, 690]
const ty = () => {
  // 그려진 쪽 style은 렌더 때 값으로 굳어 있어 setValue가 안 보임 → Animated.View가 받은 Animated.Value를 직접 읽음
  const st = StyleSheet.flatten(screen.UNSAFE_getByType(Animated.View).props.style) as any;
  return st.transform[0].translateY.__getValue();
};

describe("SnapSheet", () => {
  it("머리·내용을 그리고 높이는 h×high, 처음엔 중간 단계", () => {
    render(<Sheet />);
    expect(screen.getByText("시트 머리")).toBeTruthy();
    expect(screen.getByText("내용")).toBeTruthy();
    expect(sheetNode().height).toBe(850);
    expect(ty()).toBe(400);
    expect(sheetStyle()).toBeTruthy();
  });

  it("높이를 재기 전(h=0)엔 이동 없이 그렸다가, 재면 중간 단계로", () => {
    const { rerender } = render(<Sheet h={0} />);
    expect(ty()).toBe(0);
    rerender(<Sheet h={1000} />);
    expect(ty()).toBe(400);
  });

  it("level을 주면 그 단계로 움직이고, 바뀔 때마다 따라감", () => {
    const { rerender } = render(<Sheet level={2} />);
    expect(springTo[springTo.length - 1]).toBe(690);
    rerender(<Sheet level={0} />);
    expect(springTo[springTo.length - 1]).toBe(0);
  });

  it("누르기만 하면 중간→올림→중간", () => {
    render(<Sheet />);
    panConfig.onPanResponderRelease(null, { dy: 0, vy: 0 });
    expect(springTo[springTo.length - 1]).toBe(0);
    panConfig.onPanResponderRelease(null, { dy: 0, vy: 0 });
    expect(springTo[springTo.length - 1]).toBe(400);
  });

  it("아래로 크게 끌어 놓으면 가장 가까운 단계(내림)로, 끄는 동안은 범위 안에서만", () => {
    render(<Sheet />);
    panConfig.onPanResponderMove(null, { dy: 5000 });
    expect(ty()).toBe(690);
    panConfig.onPanResponderMove(null, { dy: -5000 });
    expect(ty()).toBe(0);
    panConfig.onPanResponderRelease(null, { dy: 250, vy: 0.5 });
    expect(springTo[springTo.length - 1]).toBe(690);
  });

  it("조금만 움직이면(4 이하) 끌기로 잡지 않음", () => {
    render(<Sheet />);
    expect(panConfig.onMoveShouldSetPanResponder(null, { dy: 3 })).toBe(false);
    expect(panConfig.onMoveShouldSetPanResponder(null, { dy: -10 })).toBe(true);
  });

  it("level 없이 부모 높이가 바뀌면 지금 단계의 새 위치로 바로 옮김", () => {
    const { rerender } = render(<Sheet />);
    rerender(<Sheet h={800} />);
    // 새 이동량: 800×0.85 − 800×0.45 = 320
    expect(ty()).toBeCloseTo(320);
    expect(sheetNode().height).toBe(680);
  });
});

describe("로그인 버튼", () => {
  it("카카오: 글자·provider 'kakao'로 훅을 쓰고 누르면 start", () => {
    const start = jest.fn();
    mockPolling.mockReturnValue({ loading: false, start });
    const onSuccess = jest.fn();
    render(<KakaoLoginButton onSuccess={onSuccess} />);
    expect(mockPolling).toHaveBeenCalledWith("kakao", "카카오", onSuccess, undefined);
    fireEvent.press(screen.getByText("카카오로 시작하기"));
    expect(start).toHaveBeenCalledTimes(1);
  });

  it("구글: 글자·provider 'google'·onError 전달, 누르면 start", () => {
    const start = jest.fn();
    mockPolling.mockReturnValue({ loading: false, start });
    const onSuccess = jest.fn();
    const onError = jest.fn();
    render(<GoogleLoginButton onSuccess={onSuccess} onError={onError} />);
    expect(mockPolling).toHaveBeenCalledWith("google", "구글", onSuccess, onError);
    expect(screen.getByText("icon:logo-google")).toBeTruthy();
    fireEvent.press(screen.getByText("Google로 시작하기"));
    expect(start).toHaveBeenCalledTimes(1);
  });

  it("로그인 중(loading)엔 글자 대신 빙글이, 눌러도 start가 다시 불리지 않음", () => {
    const start = jest.fn();
    mockPolling.mockReturnValue({ loading: true, start });
    render(
      <>
        <KakaoLoginButton onSuccess={jest.fn()} />
        <GoogleLoginButton onSuccess={jest.fn()} />
      </>
    );
    expect(screen.queryByText("카카오로 시작하기")).toBeNull();
    expect(screen.queryByText("Google로 시작하기")).toBeNull();
    const spinners = screen.UNSAFE_getAllByType(ActivityIndicator);
    expect(spinners).toHaveLength(2);
    // 누르는 부품(kit Press)이 disabled로 잠겨 있음
    const locked = screen.UNSAFE_root.findAll((n: any) => n.props?.disabled === true && n.props?.onPress === start);
    expect(locked.length).toBeGreaterThanOrEqual(2);
    expect(start).not.toHaveBeenCalled();
  });
});
