// "믹스형" 구경하기 부품(components/mix) — 검색바, 카테고리 바, 사진 카드, 도구 버튼.
// 2026-12-25 오토파일럿(tests-screens-49)
import React from "react";
import { Image, Text } from "react-native";
import { render, fireEvent, screen } from "@testing-library/react-native";
import { SearchPill, CategoryBar, PhotoCard, ToolButton } from "@/components/mix";

const images = () => screen.UNSAFE_queryAllByType(Image);


test("SearchPill: 글자·검색 아이콘, 누르면 onPress", () => {
  const onPress = jest.fn();
  render(<SearchPill label="어디로 갈까요?" onPress={onPress} />);
  expect(screen.getByText("어디로 갈까요?")).toBeTruthy();
  expect(screen.getByText("icon:search-outline")).toBeTruthy();
  fireEvent.press(screen.getByLabelText("어디로 갈까요?"));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test("CategoryBar: 항목 전부, 누르면 그 키(이미 고른 것도 다시 부름)", () => {
  const onChange = jest.fn();
  const items = [
    { key: "all", label: "전체" },
    { key: "cafe", label: "카페" },
  ];
  render(<CategoryBar items={items} value="all" onChange={onChange} />);
  fireEvent.press(screen.getByLabelText("카페"));
  fireEvent.press(screen.getByLabelText("전체"));
  expect(onChange.mock.calls).toEqual([["cafe"], ["all"]]);
});

test("CategoryBar: 고른 항목은 굵게(700), 나머지 500", () => {
  render(<CategoryBar items={[{ key: "a", label: "가" }, { key: "b", label: "나" }]} value="b" onChange={jest.fn()} />);
  const weight = (s: string) => [screen.getByText(s).props.style].flat(Infinity).reduce((w: string | undefined, x: any) => x?.fontWeight ?? w, undefined);
  expect(weight("나")).toBe("700");
  expect(weight("가")).toBe("500");
});

describe("PhotoCard", () => {
  test("uri 사진 + 제목·부제, 누르면 onPress", () => {
    const onPress = jest.fn();
    render(<PhotoCard uri="https://img.test/a.jpg" title="기요미즈데라" sub="교토" onPress={onPress} />);
    expect(images()[0].props.source).toEqual({ uri: "https://img.test/a.jpg" });
    expect(screen.getByText("교토")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("기요미즈데라"));
    expect(onPress).toHaveBeenCalled();
  });

  test("image(로컬 그림)가 uri보다 먼저", () => {
    render(<PhotoCard uri="https://img.test/a.jpg" image={42 as any} title="A" onPress={jest.fn()} />);
    expect(images()[0].props.source).toBe(42);
  });

  test("사진 없으면 종류 아이콘, 모르는 종류·없음은 location", () => {
    const { rerender } = render(<PhotoCard category="cafe" title="A" onPress={jest.fn()} />);
    expect(screen.getByText("icon:cafe")).toBeTruthy();
    rerender(<PhotoCard category="hotel" title="A" onPress={jest.fn()} />);
    expect(screen.getByText("icon:location")).toBeTruthy();
    rerender(<PhotoCard title="A" onPress={jest.fn()} />);
    expect(screen.getByText("icon:location")).toBeTruthy();
    expect(images()).toHaveLength(0);
  });

  test("사진이 깨지면 아이콘으로 — 현재 동작 고정: http·더미 주소도 거르지 않고 일단 그림", () => {
    render(<PhotoCard uri="https://dummy.image/place_1.jpg" category="shopping" title="A" onPress={jest.fn()} />);
    expect(images()).toHaveLength(1);
    fireEvent(images()[0], "error");
    expect(images()).toHaveLength(0);
    expect(screen.getByText("icon:bag-handle")).toBeTruthy();
  });

  test("overlay·부제 없음", () => {
    render(<PhotoCard title="A" overlay={<Text>♥</Text>} onPress={jest.fn()} />);
    expect(screen.getByText("♥")).toBeTruthy();
  });
});


test("ToolButton: 아이콘·이름, 누르면 onPress", () => {
  const onPress = jest.fn();
  render(<ToolButton icon="language" tone="blue" label="번역" onPress={onPress} />);
  expect(screen.getByText("icon:language")).toBeTruthy();
  fireEvent.press(screen.getByLabelText("번역"));
  expect(onPress).toHaveBeenCalled();
});
