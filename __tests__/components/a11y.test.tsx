// 접근성 — 스크린리더가 읽는 이름·역할·상태와 누름 범위(2026-12-24 오토파일럿 a11y-labels-2, docs/research/code-review.md 접근성 점검)
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Chip, FloatButton, Segment } from "@/components/kit";
import Button from "@/components/ui/Button";
import ImageGrid from "@/components/ui/ImageGrid";

test("Segment: 칸마다 tab 역할 + 고른 칸만 선택됨", () => {
  render(<Segment items={["일정", "지도"]} index={1} onChange={jest.fn()} />);
  const tabs = screen.getAllByRole("tab");
  expect(tabs).toHaveLength(2);
  expect(tabs.map((t) => t.props.accessibilityState?.selected)).toEqual([false, true]);
});

test("Chip: 누름 범위가 위아래 44(m 32+6+6, s 28+8+8), 좌우는 옆 칩과 안 겹치게 4", () => {
  render(
    <>
      <Chip label="전체" onPress={jest.fn()} on a11yLabel="전체 게시판" />
      <Chip label="맛집" size="s" onPress={jest.fn()} />
    </>,
  );
  const m = screen.getByLabelText("전체 게시판");
  expect(m.props.hitSlop).toEqual({ top: 6, bottom: 6, left: 4, right: 4 });
  expect(m.props.accessibilityState).toMatchObject({ selected: true });
  const s = screen.getByRole("button", { name: "맛집" });
  expect(s.props.hitSlop).toEqual({ top: 8, bottom: 8, left: 4, right: 4 });
});

test("FloatButton: 40짜리 원이라 hitSlop 4로 48, 이름으로 찾힘", () => {
  const onPress = jest.fn();
  render(<FloatButton icon="share-outline" label="공유" onPress={onPress} />);
  const b = screen.getByLabelText("공유");
  expect(b.props.hitSlop).toBe(4);
  fireEvent.press(b);
  expect(onPress).toHaveBeenCalled();
});

test("ui/Button: button 역할 + 로딩이면 막힘·바쁨 상태", () => {
  render(<Button label="저장" onPress={jest.fn()} loading />);
  const b = screen.getByRole("button");
  expect(b.props.accessibilityState).toMatchObject({ disabled: true, busy: true });
});

test("ImageGrid: 3장 이상이면 작은 칸도 '사진 N장째 크게 보기', 남은 장수 덮개는 이름에 포함", () => {
  render(<ImageGrid images={["https://a/1.jpg", "https://a/2.jpg", "https://a/3.jpg", "https://a/4.jpg", "https://a/5.jpg"]} />);
  // 칸 크기를 재야 격자가 그려짐
  fireEvent(screen.UNSAFE_root.findAll((n) => typeof n.props?.onLayout === "function")[0], "layout", { nativeEvent: { layout: { width: 300, height: 300 } } });
  expect(screen.getByLabelText("사진 1장째 크게 보기")).toBeTruthy();
  expect(screen.getByLabelText("사진 2장째 크게 보기")).toBeTruthy();
  expect(screen.getByLabelText("사진 3장째 크게 보기, 2장 더 있음")).toBeTruthy();
});
