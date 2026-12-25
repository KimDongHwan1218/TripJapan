// 지도 번호 핀(components/NumberMarker) — react-native-maps 목(jest.setup)의 Marker를 props가 보이게 다시 목으로:
// pinSize 자르기, SettledMarker 추적 켰다 끄기(번호 바뀔 때만), 번호·좌표·anchor, CountPin 크기 단계.
// 2026-12-25 오토파일럿(tests-screens-47)
import React from "react";
import { Platform, PixelRatio } from "react-native";
import { render, screen, act } from "@testing-library/react-native";
import NumberMarker, { pinSize, CountPin, SettledMarker } from "@/components/NumberMarker";

const mockMarkerProps: any[] = [];
jest.mock("react-native-maps", () => {
  const { View } = jest.requireActual("react-native");
  return {
    __esModule: true,
    Marker: (props: any) => {
      mockMarkerProps.push(props);
      return <View testID="marker">{props.children}</View>;
    },
  };
});

const last = () => mockMarkerProps[mockMarkerProps.length - 1];
const MAX = Platform.OS === "android" ? Math.floor(100 / PixelRatio.get()) : 44;

beforeEach(() => {
  mockMarkerProps.length = 0;
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

test("pinSize는 플랫폼 최대 크기로 자르고 작은 값은 그대로", () => {
  expect(pinSize(10)).toBe(10);
  expect(pinSize(1000)).toBe(MAX);
});

test("번호 핀: 번호 글자, 좌표·anchor 가운데, 처음엔 추적 켬 → 0.5초 뒤 끔", () => {
  render(<NumberMarker latitude={35} longitude={139} n={3} title="센소지" />);
  expect(screen.getByText("3")).toBeTruthy();
  expect(last()).toMatchObject({ coordinate: { latitude: 35, longitude: 139 }, title: "센소지", anchor: { x: 0.5, y: 0.5 }, tracksViewChanges: true });
  act(() => jest.advanceTimersByTime(500));
  expect(last().tracksViewChanges).toBe(false);
});

test("번호가 바뀌면 다시 잠깐 추적, 같은 번호로 다시 그리면 안 켬", () => {
  const { rerender } = render(<SettledMarker changeKey={1} coordinate={{ latitude: 0, longitude: 0 }}><></></SettledMarker>);
  act(() => jest.advanceTimersByTime(500));
  rerender(<SettledMarker changeKey={1} coordinate={{ latitude: 0, longitude: 0 }}><></></SettledMarker>);
  expect(last().tracksViewChanges).toBe(false);
  rerender(<SettledMarker changeKey={2} coordinate={{ latitude: 0, longitude: 0 }}><></></SettledMarker>);
  expect(last().tracksViewChanges).toBe(true);
  act(() => jest.advanceTimersByTime(500));
  expect(last().tracksViewChanges).toBe(false);
});

test("CountPin 크기: 9개 28, 10개 34, 100개 40(최대에서 자름)·색 지정", () => {
  const size = (count: number) => {
    const { toJSON, unmount } = render(<CountPin count={count} color="#123456" />);
    const style = Object.assign({}, ...[(toJSON() as any).props.style].flat(2));
    unmount();
    return style;
  };
  expect(size(9).width).toBe(pinSize(28));
  expect(size(10).width).toBe(pinSize(34));
  const big = size(100);
  expect(big.width).toBe(pinSize(40));
  expect(big.borderRadius).toBe(pinSize(40) / 2);
  expect(big.backgroundColor).toBe("#123456");
});

test("CountPin은 숫자를 그대로 보임", () => {
  render(<CountPin count={123} />);
  expect(screen.getByText("123")).toBeTruthy();
});
