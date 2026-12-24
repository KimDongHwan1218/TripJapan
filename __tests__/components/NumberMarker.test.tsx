// 지도 번호 핀(components/NumberMarker) — pinSize 자르기, CountPin 크기 단계, SettledMarker의 tracksViewChanges 잠깐 켰다 끄기.
import React from "react";
import { Platform, StyleSheet, View } from "react-native";
import { act, render, screen } from "@testing-library/react-native";

// tracksViewChanges 값을 보려고 Marker를 props 노출 가짜로(공통 목은 자식만 그림)
jest.mock("react-native-maps", () => {
  const { View: V } = jest.requireActual("react-native");
  const Marker = (p: { tracksViewChanges?: boolean; children?: React.ReactNode }) => (
    <V testID="marker" accessibilityHint={String(p.tracksViewChanges)}>
      {p.children}
    </V>
  );
  return { __esModule: true, default: V, Marker };
});

import NumberMarker, { CountPin, pinSize, SettledMarker } from "@/components/NumberMarker";

const tracks = () => screen.getByTestId("marker").props.accessibilityHint;

describe("pinSize", () => {
  it("작은 값은 그대로, 큰 값은 플랫폼 최대치로 자름", () => {
    expect(pinSize(20)).toBe(20);
    const max = pinSize(1000);
    expect(max).toBeLessThan(1000);
    expect(pinSize(max + 5)).toBe(max);
    if (Platform.OS === "ios") expect(max).toBe(44);
  });
});

describe("CountPin", () => {
  const sizeOf = (count: number) => {
    render(<CountPin count={count} />);
    expect(screen.getByText(String(count))).toBeTruthy();
    const style = StyleSheet.flatten(screen.UNSAFE_root.findAllByType(View)[0].props.style);
    screen.unmount();
    return style.width;
  };
  it("한 자리 < 두 자리 < 세 자리 순으로 커지고(최대치 안), 숫자를 보여 줌", () => {
    const a = sizeOf(5);
    const b = sizeOf(42);
    const c = sizeOf(120);
    expect(a).toBe(pinSize(28));
    expect(b).toBe(pinSize(34));
    expect(c).toBe(pinSize(40));
  });
  it("색을 주면 배경색으로", () => {
    render(<CountPin count={3} color="#123456" />);
    const style = StyleSheet.flatten(screen.UNSAFE_root.findAllByType(View)[0].props.style);
    expect(style.backgroundColor).toBe("#123456");
  });
});

describe("SettledMarker / NumberMarker", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("처음엔 추적 켜짐 → 500ms 뒤 꺼짐(안드로이드 핀 깜빡임 방지)", () => {
    render(<NumberMarker latitude={35} longitude={139} n={1} />);
    expect(screen.getByText("1")).toBeTruthy();
    expect(tracks()).toBe("true");
    act(() => jest.advanceTimersByTime(500));
    expect(tracks()).toBe("false");
  });

  it("번호(changeKey)가 바뀌면 다시 잠깐 켜짐, 같은 값이면 그대로 꺼져 있음", () => {
    const { rerender } = render(
      <SettledMarker coordinate={{ latitude: 1, longitude: 1 }} changeKey={1}>
        <View />
      </SettledMarker>
    );
    act(() => jest.advanceTimersByTime(500));
    rerender(
      <SettledMarker coordinate={{ latitude: 1, longitude: 1 }} changeKey={1}>
        <View />
      </SettledMarker>
    );
    expect(tracks()).toBe("false");
    rerender(
      <SettledMarker coordinate={{ latitude: 1, longitude: 1 }} changeKey={2}>
        <View />
      </SettledMarker>
    );
    expect(tracks()).toBe("true");
    act(() => jest.advanceTimersByTime(500));
    expect(tracks()).toBe("false");
  });
});
