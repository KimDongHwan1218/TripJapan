// 사진 묶음(components/ui/ImageGrid) — 라이트박스는 받은 props만 보이는 목으로:
// 0장 null, 1장 바로, 2장·3장 이상은 폭을 받은 뒤 그림, +N 덮개, 저장 경로(빈 값) 칸은 크게 보기 막음.
// 2026-12-25 오토파일럿(tests-screens-47)
import React from "react";
import { render, fireEvent, screen } from "@testing-library/react-native";
import ImageGrid from "@/components/ui/ImageGrid";

jest.mock("@/components/ui/ImageLightbox", () => {
  const { Text } = jest.requireActual("react-native");
  return ({ visible, initialIndex, onClose }: { visible: boolean; initialIndex: number; onClose: () => void }) =>
    visible ? (
      <Text testID="lightbox" onPress={onClose}>{`lightbox:${initialIndex}`}</Text>
    ) : null;
});

const layout = (w: number) => ({ nativeEvent: { layout: { width: w, height: 100, x: 0, y: 0 } } });
const relayout = (w: number) => {
  // onLayout은 맨 바깥 View에 있음
  fireEvent(screen.root, "layout", layout(w));
};
const imgs = (n: number) => Array.from({ length: n }, (_, i) => `https://i/${i}.jpg`);

test("사진이 없으면 아무것도 안 그림", () => {
  render(<ImageGrid images={[]} />);
  expect(screen.toJSON()).toBeNull();
});

test("1장은 폭 없이도 바로 그리고, 누르면 0번으로 크게 보기 → 닫기", () => {
  render(<ImageGrid images={imgs(1)} />);
  fireEvent.press(screen.getByLabelText("사진 크게 보기"));
  expect(screen.getByTestId("lightbox")).toHaveTextContent("lightbox:0");
  fireEvent.press(screen.getByTestId("lightbox"));
  expect(screen.queryByTestId("lightbox")).toBeNull();
});

test("2장은 폭을 받기 전엔 안 그리고, 받으면 (폭-4)/2 정사각형 두 칸", () => {
  render(<ImageGrid images={imgs(2)} />);
  expect(screen.queryByLabelText("사진 1장째 크게 보기")).toBeNull();
  relayout(304);
  const second = screen.getByLabelText("사진 2장째 크게 보기");
  expect(second).toHaveStyle({ width: 150, height: 150 });
  fireEvent.press(second);
  expect(screen.getByTestId("lightbox")).toHaveTextContent("lightbox:1");
});

test("3장 이상: 큰 칸 (2W-4)/3, 4장째부터는 세 번째 칸에 +N", () => {
  render(<ImageGrid images={imgs(5)} />);
  relayout(302);
  expect(screen.getByLabelText("사진 1장째 크게 보기")).toHaveStyle({ width: 200, height: 200 });
  expect(screen.getByText("+2")).toBeTruthy();
});

test("딱 3장이면 +N 없음", () => {
  render(<ImageGrid images={imgs(3)} />);
  relayout(302);
  expect(screen.queryByText(/^\+\d/)).toBeNull();
});

test("저장 경로(주소 아님) 사진은 눌러도 크게 보기 안 열림", () => {
  render(<ImageGrid images={["u1/post/a.jpg"]} />);
  fireEvent.press(screen.getByLabelText("사진 크게 보기"));
  expect(screen.queryByTestId("lightbox")).toBeNull();
});

test("현재 동작 고정: 3장 이상일 때 작은 두 칸엔 접근성 이름이 없음(큰 칸만 '사진 1장째')", () => {
  render(<ImageGrid images={imgs(3)} />);
  relayout(302);
  expect(screen.getAllByLabelText(/크게 보기/)).toHaveLength(1);
  expect(screen.queryByLabelText("사진 2장째 크게 보기")).toBeNull();
});
