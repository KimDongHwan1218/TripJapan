// 글 사진 칸(components/ui/ImageGrid) — 장수별 배치(1·2·3+), "+n" 덮개, 빈 주소(만료 서명 주소를 뺀 자리)는 크게 보기를 막음.
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import ImageGrid from "@/components/ui/ImageGrid";

// 크게 보기 모달은 네이티브 Modal·제스처라 열림 여부와 시작 장만 글자로
jest.mock("@/components/ui/ImageLightbox", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: ({ visible, initialIndex }: { visible: boolean; initialIndex: number }) =>
      visible ? <Text>{`lightbox:${initialIndex}`}</Text> : null,
  };
});

const url = (n: number) => `https://img.test/${n}.jpg`;

// 2장 이상은 폭을 잰 뒤에만 그림(onLayout) — 폭 0이면 칸 크기를 못 정함
function layout(width = 300) {
  fireEvent(screen.UNSAFE_root.findAll((n: any) => typeof n.props?.onLayout === "function")[0], "layout", {
    nativeEvent: { layout: { width, height: 0, x: 0, y: 0 } },
  });
}

describe("ImageGrid", () => {
  it("사진이 없으면 아무것도 그리지 않음", () => {
    render(<ImageGrid images={[]} />);
    expect(screen.toJSON()).toBeNull();
  });

  it("1장: 바로 그리고 누르면 0번부터 크게 보기", () => {
    render(<ImageGrid images={[url(1)]} />);
    fireEvent.press(screen.getByLabelText("사진 크게 보기"));
    expect(screen.getByText("lightbox:0")).toBeTruthy();
  });

  it("2장: 폭을 재기 전엔 칸이 없고, 잰 뒤 두 칸 — 두 번째를 누르면 1번부터", () => {
    render(<ImageGrid images={[url(1), url(2)]} />);
    expect(screen.queryByLabelText("사진 2장째 크게 보기")).toBeNull();
    layout();
    fireEvent.press(screen.getByLabelText("사진 2장째 크게 보기"));
    expect(screen.getByText("lightbox:1")).toBeTruthy();
  });

  it("5장: 큰 칸 1 + 작은 칸 2, 마지막 칸에 남은 수 +2", () => {
    render(<ImageGrid images={[1, 2, 3, 4, 5].map(url)} />);
    layout();
    expect(screen.getByLabelText("사진 1장째 크게 보기")).toBeTruthy();
    expect(screen.getByText("+2")).toBeTruthy();
    fireEvent.press(screen.getByText("+2"));
    expect(screen.getByText("lightbox:2")).toBeTruthy();
  });

  it("3장 딱이면 +n 덮개 없음", () => {
    render(<ImageGrid images={[1, 2, 3].map(url)} />);
    layout();
    expect(screen.queryByText(/^\+\d/)).toBeNull();
  });

  it("빈 주소 칸은 눌러도 크게 보기가 열리지 않음", () => {
    render(<ImageGrid images={["", url(2)]} />);
    layout();
    fireEvent.press(screen.getByLabelText("사진 1장째 크게 보기"));
    expect(screen.queryByText(/^lightbox:/)).toBeNull();
    fireEvent.press(screen.getByLabelText("사진 2장째 크게 보기"));
    expect(screen.getByText("lightbox:1")).toBeTruthy();
  });
});
