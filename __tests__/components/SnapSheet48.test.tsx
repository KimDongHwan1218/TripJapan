// 지도 위 끌어올리는 시트(components/mix/SnapSheet) — PanResponder 설정을 가로채 손 동작을 직접 부르고,
// Animated.spring 목표값으로 단계(올림·중간·내림)를 확인: 처음 중간, 누르기 전환, 끌어 놓은 위치·속도, level, 높이 변경.
// 2026-12-25 오토파일럿(tests-screens-48)
import React from "react";
import { Animated, PanResponder, Text } from "react-native";
import { render, screen } from "@testing-library/react-native";
import { SnapSheet } from "@/components/mix/SnapSheet";

// h=1000, high .85 → 시트 850. 단계 이동량: 올림 0, 중간 850-450=400, 내림 850-160=690
let cfg: any;
let springTargets: number[];
let createSpy: jest.SpyInstance;
let springSpy: jest.SpyInstance;

beforeEach(() => {
  springTargets = [];
  const realCreate = PanResponder.create;
  createSpy = jest.spyOn(PanResponder, "create").mockImplementation((c: any) => {
    cfg = c;
    return realCreate(c);
  });
  springSpy = jest.spyOn(Animated, "spring").mockImplementation(((_v: any, o: any) => {
    springTargets.push(o.toValue);
    return { start: jest.fn(), stop: jest.fn(), reset: jest.fn() } as any;
  }) as any);
});
afterEach(() => {
  createSpy.mockRestore();
  springSpy.mockRestore();
});

const sheet = () => screen.toJSON() as any;
const styleOf = (n: any) => Object.assign({}, ...[n.props.style].flat(Infinity).filter(Boolean));
const translateY = () => styleOf(sheet()).transform[0].translateY;
const release = (dy: number, vy = 0) => cfg.onPanResponderRelease({}, { dy, vy });

test("시트 높이 = h×high, 처음엔 중간 단계, header·자식 그림", () => {
  render(
    <SnapSheet h={1000} header={<Text>머리</Text>}>
      <Text>내용</Text>
    </SnapSheet>,
  );
  expect(styleOf(sheet()).height).toBe(850);
  expect(translateY()).toBe(400);
  expect(screen.getByText("머리")).toBeTruthy();
  expect(screen.getByText("내용")).toBeTruthy();
});

test("현재 동작 고정: h=0(재기 전)이면 높이 0·이동 0, 나중에 h가 와도 중간으로 맞춤", () => {
  const { rerender } = render(<SnapSheet h={0}><Text>내용</Text></SnapSheet>);
  expect(styleOf(sheet()).height).toBe(0);
  expect(translateY()).toBe(0);
  rerender(<SnapSheet h={1000}><Text>내용</Text></SnapSheet>);
  expect(translateY()).toBe(400);
});

test("누르기만 하면: 중간→올림→중간, 내림에서 누르면 중간", () => {
  render(<SnapSheet h={1000}><Text>x</Text></SnapSheet>);
  release(0);
  expect(springTargets.at(-1)).toBe(0);
  release(2);
  expect(springTargets.at(-1)).toBe(400);
  release(400); // 중간(400)+400=800 → 내림(690)이 가장 가까움
  expect(springTargets.at(-1)).toBe(690);
  release(0);
  expect(springTargets.at(-1)).toBe(400);
});

test("끌어 놓으면 위치 + 속도×120으로 가장 가까운 단계", () => {
  render(<SnapSheet h={1000}><Text>x</Text></SnapSheet>);
  release(-150); // 250 → 중간(400)
  expect(springTargets.at(-1)).toBe(400);
  release(-150, -1); // 400-150-120=130 → 올림
  expect(springTargets.at(-1)).toBe(0);
  release(10, 5); // 0+10+600=610 → 내림
  expect(springTargets.at(-1)).toBe(690);
});

test("끄는 중엔 0~내림 사이로 잘라서 따라감, 4 넘게 움직여야 잡음", () => {
  const { rerender } = render(<SnapSheet h={1000}><Text>x</Text></SnapSheet>);
  const again = () => rerender(<SnapSheet h={1000}><Text>x</Text></SnapSheet>);
  expect(cfg.onMoveShouldSetPanResponder({}, { dy: 4 })).toBe(false);
  expect(cfg.onMoveShouldSetPanResponder({}, { dy: -5 })).toBe(true);
  cfg.onPanResponderMove({}, { dy: -9999 });
  again();
  expect(translateY()).toBe(0);
  cfg.onPanResponderMove({}, { dy: 9999 });
  again();
  expect(translateY()).toBe(690);
});

test("level을 주면 그 단계로 움직이고, 바뀔 때만 다시", () => {
  const { rerender } = render(<SnapSheet h={1000} level={2}><Text>x</Text></SnapSheet>);
  expect(springTargets).toEqual([690]);
  rerender(<SnapSheet h={1000} level={2}><Text>y</Text></SnapSheet>);
  expect(springTargets).toEqual([690]);
  rerender(<SnapSheet h={1000} level={0}><Text>y</Text></SnapSheet>);
  expect(springTargets).toEqual([690, 0]);
});

test("level 없이 부모 높이가 바뀌면 지금 단계의 새 위치로 바로 옮김(애니메이션 없이)", () => {
  const { rerender } = render(<SnapSheet h={1000}><Text>x</Text></SnapSheet>);
  rerender(<SnapSheet h={800}><Text>x</Text></SnapSheet>);
  // 800: 시트 680, 중간 680-360=320
  expect(styleOf(sheet()).height).toBe(680);
  expect(translateY()).toBe(320);
  expect(springTargets).toEqual([]);
});

test("low·high·min·background를 바꾸면 그 비율로", () => {
  render(<SnapSheet h={1000} low={0.5} high={0.9} min={0.1} background="#123456"><Text>x</Text></SnapSheet>);
  expect(styleOf(sheet()).height).toBe(900);
  expect(styleOf(sheet()).backgroundColor).toBe("#123456");
  expect(translateY()).toBe(400);
  release(9999);
  expect(springTargets.at(-1)).toBe(800);
});
