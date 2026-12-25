// ImageLightbox — 사진 크게 보기: 닫기 버튼 접근성, 장 수 표시(1장이면 숨김), 넘기면 번호 갱신,
// 다시 열면 시작 번호로 되돌림, 아주 많은 사진. 범위 밖 시작 번호는 43차 #560에서 다룸(여기선 범위 안만).
// 2026-12-25 오토파일럿(tests-screens-78)
import React from "react";
import { FlatList } from "react-native";
import { render, fireEvent, screen, act } from "@testing-library/react-native";
import ImageLightbox from "@/components/ui/ImageLightbox";

const imgs = (n: number) => Array.from({ length: n }, (_, i) => `https://img.test/${i}.jpg`);

const scrollTo = (page: number, width: number) => {
  const list = screen.UNSAFE_getByType(FlatList);
  act(() => {
    list.props.onMomentumScrollEnd({ nativeEvent: { contentOffset: { x: page * width } } });
  });
};

it("visible=false면 아무것도 안 보인다", () => {
  render(<ImageLightbox images={imgs(3)} visible={false} initialIndex={0} onClose={jest.fn()} />);
  expect(screen.queryByLabelText("사진 닫기")).toBeNull();
  expect(screen.queryByText("1 / 3")).toBeNull();
});

it("닫기 버튼 — button 역할, '사진 닫기' 라벨, 누르면 onClose", () => {
  const onClose = jest.fn();
  render(<ImageLightbox images={imgs(2)} visible initialIndex={0} onClose={onClose} />);
  const btn = screen.getByLabelText("사진 닫기");
  expect(btn.props.accessibilityRole).toBe("button");
  fireEvent.press(btn);
  expect(onClose).toHaveBeenCalledTimes(1);
});

it("여러 장이면 '시작번호+1 / 장수'", () => {
  render(<ImageLightbox images={imgs(5)} visible initialIndex={2} onClose={jest.fn()} />);
  expect(screen.getByText("3 / 5")).toBeTruthy();
});

it("한 장이면 번호를 숨긴다", () => {
  render(<ImageLightbox images={imgs(1)} visible initialIndex={0} onClose={jest.fn()} />);
  expect(screen.queryByText("1 / 1")).toBeNull();
});

it("0장이어도 깨지지 않고 닫기 버튼은 있다", () => {
  render(<ImageLightbox images={[]} visible initialIndex={0} onClose={jest.fn()} />);
  expect(screen.getByLabelText("사진 닫기")).toBeTruthy();
  expect(screen.queryByText(/ \/ /)).toBeNull();
});

it("옆으로 넘기면(스크롤 끝) 번호가 바뀐다", () => {
  render(<ImageLightbox images={imgs(4)} visible initialIndex={0} onClose={jest.fn()} />);
  const list = screen.UNSAFE_getByType(FlatList);
  const width = list.props.getItemLayout(null, 1).length;
  scrollTo(3, width);
  expect(screen.getByText("4 / 4")).toBeTruthy();
});

it("getItemLayout은 화면 너비 × 번호(시작 번호로 바로 이동 가능)", () => {
  render(<ImageLightbox images={imgs(3)} visible initialIndex={1} onClose={jest.fn()} />);
  const list = screen.UNSAFE_getByType(FlatList);
  const w = list.props.getItemLayout(null, 1).length;
  expect(list.props.getItemLayout(null, 2)).toEqual({ length: w, offset: w * 2, index: 2 });
  expect(list.props.initialScrollIndex).toBe(1);
});

it("넘긴 뒤 닫았다 다시 열면 시작 번호로 돌아간다", () => {
  const props = { images: imgs(4), initialIndex: 1, onClose: jest.fn() };
  const { rerender } = render(<ImageLightbox {...props} visible />);
  const w = screen.UNSAFE_getByType(FlatList).props.getItemLayout(null, 1).length;
  scrollTo(3, w);
  expect(screen.getByText("4 / 4")).toBeTruthy();
  rerender(<ImageLightbox {...props} visible={false} />);
  rerender(<ImageLightbox {...props} visible />);
  expect(screen.getByText("2 / 4")).toBeTruthy();
});

it("같은 주소가 여러 장이어도 key가 겹치지 않는다(주소-번호)", () => {
  render(<ImageLightbox images={["a", "a", "a"]} visible initialIndex={0} onClose={jest.fn()} />);
  const list = screen.UNSAFE_getByType(FlatList);
  const keys = ["a", "a", "a"].map((u, i) => list.props.keyExtractor(u, i));
  expect(new Set(keys).size).toBe(3);
});

it("아주 많은 사진(200장)도 마지막 번호까지 표시", () => {
  render(<ImageLightbox images={imgs(200)} visible initialIndex={199} onClose={jest.fn()} />);
  expect(screen.getByText("200 / 200")).toBeTruthy();
});
