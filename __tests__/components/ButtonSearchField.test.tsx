// 공용 입력 부품 — ui/Button(로딩·비활성 시 누름 막기), mix/SearchField(지우기 버튼·포커스 콜백·검색 제출).
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import Button from "@/components/ui/Button";
import { SearchField } from "@/components/mix/SearchField";

describe("ui/Button", () => {
  it("글자를 보여 주고 누르면 onPress", () => {
    const onPress = jest.fn();
    render(<Button label="저장" onPress={onPress} />);
    fireEvent.press(screen.getByText("저장"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("disabled면 눌러도 안 불림", () => {
    const onPress = jest.fn();
    render(<Button label="저장" onPress={onPress} disabled />);
    fireEvent.press(screen.getByText("저장"));
    expect(onPress).not.toHaveBeenCalled();
  });

  it("loading이면 글자 대신 스피너, 누름도 막힘", () => {
    const onPress = jest.fn();
    render(<Button label="저장" onPress={onPress} loading />);
    expect(screen.queryByText("저장")).toBeNull();
    const pressable = screen.UNSAFE_root.findAll((n: any) => typeof n.type === "string" && n.props?.accessibilityState?.disabled === true)[0];
    expect(pressable).toBeTruthy();
    fireEvent.press(pressable);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe("mix/SearchField", () => {
  it("값이 없으면 지우기 버튼이 없고, 있으면 눌러 빈 문자열로", () => {
    const onChangeText = jest.fn();
    const { rerender } = render(<SearchField value="" onChangeText={onChangeText} placeholder="장소 검색" />);
    expect(screen.queryByLabelText("검색어 지우기")).toBeNull();
    rerender(<SearchField value="라멘" onChangeText={onChangeText} placeholder="장소 검색" />);
    fireEvent.press(screen.getByLabelText("검색어 지우기"));
    expect(onChangeText).toHaveBeenCalledWith("");
  });

  it("입력·제출·포커스·블러를 그대로 넘김", () => {
    const p = { onChangeText: jest.fn(), onSubmit: jest.fn(), onFocus: jest.fn(), onBlur: jest.fn() };
    render(<SearchField value="" placeholder="장소 검색" {...p} />);
    const input = screen.getByPlaceholderText("장소 검색");
    fireEvent.changeText(input, "스시");
    fireEvent(input, "submitEditing");
    fireEvent(input, "focus");
    fireEvent(input, "blur");
    expect(p.onChangeText).toHaveBeenCalledWith("스시");
    expect(p.onSubmit).toHaveBeenCalled();
    expect(p.onFocus).toHaveBeenCalled();
    expect(p.onBlur).toHaveBeenCalled();
  });

  it("포커스 중엔 돋보기 아이콘 색이 진해짐(테두리와 함께)", () => {
    render(<SearchField value="" onChangeText={jest.fn()} placeholder="장소 검색" />);
    const input = screen.getByPlaceholderText("장소 검색");
    const box = () => screen.UNSAFE_root.findAll((n: any) => Array.isArray(n.props?.style) && n.props.style.length === 3)[0];
    const before = JSON.stringify(box().props.style);
    fireEvent(input, "focus");
    expect(JSON.stringify(box().props.style)).not.toBe(before);
    fireEvent(input, "blur");
    expect(JSON.stringify(box().props.style)).toBe(before);
  });
});
