// 공용 ui 부품 Button·IconButton·EmptyState 경계 — 종류·크기별 바탕/글자, 눌림 색, loading·disabled 합침,
// 아이콘 버튼 접근성 상태·hitSlop, 빈 화면 버튼은 이름과 콜백이 둘 다 있을 때만. 24·43차가 기본 경우를 봐서 여기선 갈래만.
// 2026-12-25 오토파일럿 화면 테스트 56차. 공통 목은 jest.setup.tsx
import React from "react";
import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { render, screen, fireEvent } from "@testing-library/react-native";
import Button from "@/components/ui/Button";
import IconButton from "@/components/ui/IconButton";
import EmptyState from "@/components/ui/EmptyState";
import { colors } from "@/styles";

// RN 0.81 Pressable은 memo라 UNSAFE_getByType로 안 잡힘 → android_ripple을 가진 첫 노드(우리 Pressable)
const ripples = () => screen.UNSAFE_root.findAll((n) => n.props.android_ripple !== undefined && typeof n.type !== "string");
const pressable = () => ripples()[0];
// Pressable style 함수를 눌림 여부로 펼쳐서 납작한 스타일로
const styleOf = (pressed: boolean) => {
  const st = pressable().props.style;
  return StyleSheet.flatten(typeof st === "function" ? st({ pressed }) : st);
};

describe("Button", () => {
  test("기본은 primary·md — 빨강 바탕, 흰 글자 14, 세로 여백 12, 테두리 없음", () => {
    render(<Button label="저장" />);
    const st = styleOf(false);
    expect(st.backgroundColor).toBe(colors.primary);
    expect(st.paddingVertical).toBe(12);
    expect(st.borderWidth).toBe(0);
    expect(st.opacity).toBe(1);
    const t = StyleSheet.flatten(screen.getByText("저장").props.style);
    expect(t.color).toBe(colors.textWhite);
    expect(t.fontSize).toBe(14);
  });

  test("눌리면 primaryHover 바탕", () => {
    render(<Button label="저장" />);
    expect(styleOf(true).backgroundColor).toBe(colors.primaryHover);
  });

  test("outline은 투명 바탕 + 테두리 1, 눌리면 neutral100", () => {
    render(<Button label="취소" variant="outline" />);
    const st = styleOf(false);
    expect(st.backgroundColor).toBe("transparent");
    expect(st.borderWidth).toBe(1);
    expect(st.borderColor).toBe(colors.border);
    expect(styleOf(true).backgroundColor).toBe(colors.neutral100);
  });

  test("ghost는 테두리 없음, secondary는 빨강 글자", () => {
    const { rerender } = render(<Button label="닫기" variant="ghost" />);
    expect(styleOf(false).borderWidth).toBe(0);
    rerender(<Button label="닫기" variant="secondary" />);
    expect(StyleSheet.flatten(screen.getByText("닫기").props.style).color).toBe(colors.primary);
  });

  test("크기 sm은 세로 8, lg는 세로 16·글자 16", () => {
    const { rerender } = render(<Button label="a" size="sm" />);
    expect(styleOf(false).paddingVertical).toBe(8);
    rerender(<Button label="a" size="lg" />);
    expect(styleOf(false).paddingVertical).toBe(16);
    expect(StyleSheet.flatten(screen.getByText("a").props.style).fontSize).toBe(16);
  });

  test("disabled면 불투명도 0.5, 눌러도 onPress 없음, 눌림 색도 안 바뀜", () => {
    const onPress = jest.fn();
    render(<Button label="저장" disabled onPress={onPress} />);
    expect(styleOf(false).opacity).toBe(0.5);
    expect(styleOf(true).backgroundColor).toBe(colors.primary);
    fireEvent.press(screen.getByText("저장"));
    expect(onPress).not.toHaveBeenCalled();
  });

  test("loading이면 글자 대신 스피너, 눌림도 막힘", () => {
    const onPress = jest.fn();
    render(<Button label="저장" loading onPress={onPress} />);
    expect(screen.queryByText("저장")).toBeNull();
    expect(pressable().props.disabled).toBe(true);
  });

  test("style·textStyle은 기본값 뒤에 덮어씀", () => {
    render(<Button label="a" style={{ paddingVertical: 2 }} textStyle={{ fontSize: 20 }} />);
    expect(styleOf(false).paddingVertical).toBe(2);
    expect(StyleSheet.flatten(screen.getByText("a").props.style).fontSize).toBe(20);
  });
});

describe("IconButton", () => {
  test("label을 접근성 이름으로, 누르면 onPress, 기본 크기 24", () => {
    const onPress = jest.fn();
    render(<IconButton name="close" label="닫기" onPress={onPress} />);
    fireEvent.press(screen.getByLabelText("닫기"));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.UNSAFE_getByType(Ionicons).props.size).toBe(24);
  });

  test("hitSlop 사방 8, 접근성 역할 button", () => {
    render(<IconButton name="close" label="닫기" />);
    const p = pressable();
    expect(p.props.hitSlop).toEqual({ top: 8, bottom: 8, left: 8, right: 8 });
    expect(p.props.accessibilityRole).toBe("button");
  });

  test("disabled면 접근성 상태 disabled, 불투명도 0.4, 눌러도 콜백 없음", () => {
    const onPress = jest.fn();
    render(<IconButton name="close" label="닫기" disabled onPress={onPress} />);
    expect(pressable().props.accessibilityState).toEqual({ disabled: true });
    expect(styleOf(false).opacity).toBe(0.4);
    fireEvent.press(screen.getByLabelText("닫기"));
    expect(onPress).not.toHaveBeenCalled();
  });

  test("눌린 동안만 neutral100 바탕(disabled면 없음)", () => {
    const { rerender } = render(<IconButton name="close" />);
    expect(styleOf(true).backgroundColor).toBe(colors.neutral100);
    expect(styleOf(false).backgroundColor).toBeUndefined();
    rerender(<IconButton name="close" disabled />);
    expect(styleOf(true).backgroundColor).toBeUndefined();
  });

  test("size·color를 아이콘에 그대로", () => {
    render(<IconButton name="heart" size={30} color="#123456" />);
    const icon = screen.UNSAFE_getByType(Ionicons);
    expect(icon.props.size).toBe(30);
    expect(icon.props.color).toBe("#123456");
  });
});

describe("EmptyState", () => {
  test("제목만이면 설명·버튼 없음, 기본 아이콘 alert-circle-outline", () => {
    render(<EmptyState title="아직 글이 없어요" />);
    expect(screen.getByText("아직 글이 없어요")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.UNSAFE_getByType(Ionicons).props.name).toBe("alert-circle-outline");
  });

  test("버튼 이름만 있고 onAction이 없으면 버튼 없음", () => {
    render(<EmptyState title="불러오지 못했어요" actionLabel="다시 시도" />);
    expect(screen.queryByText("다시 시도")).toBeNull();
  });

  test("onAction만 있고 이름이 없어도 버튼 없음", () => {
    render(<EmptyState title="불러오지 못했어요" onAction={jest.fn()} />);
    expect(ripples()).toHaveLength(0);
  });

  test("오류 + 다시 시도: 설명 한 줄, 버튼 누르면 onAction", () => {
    const onAction = jest.fn();
    render(<EmptyState icon="cloud-offline-outline" title="불러오지 못했어요" description="잠시 후 다시 해 주세요" actionLabel="다시 시도" onAction={onAction} />);
    expect(screen.getByText("잠시 후 다시 해 주세요")).toBeTruthy();
    expect(screen.UNSAFE_getByType(Ionicons).props.name).toBe("cloud-offline-outline");
    fireEvent.press(screen.getByText("다시 시도"));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  test("compact면 늘어나지 않음(flex 0), 기본은 flex 1", () => {
    const { rerender } = render(<EmptyState title="a" />);
    const root = () => StyleSheet.flatten(screen.UNSAFE_getAllByType(View)[0].props.style);
    expect(root().flex).toBe(1);
    rerender(<EmptyState title="a" compact />);
    expect(root().flex).toBe(0);
  });
});
