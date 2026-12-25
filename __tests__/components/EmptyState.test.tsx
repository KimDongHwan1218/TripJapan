// 공용 빈 화면·오류 안내(components/ui/EmptyState) — 2026-12-25 깎기(회색 칸 아이콘 + 회색 버튼) 뒤에도 동작이 같은지
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import EmptyState from "@/components/ui/EmptyState";

jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }) }));

describe("EmptyState", () => {
  it("제목·설명·아이콘을 그리고 버튼을 누르면 onAction", () => {
    const onAction = jest.fn();
    render(<EmptyState icon="heart-outline" title="저장한 곳이 없어요" description="하트를 누르면 모여요" actionLabel="다시 시도" onAction={onAction} />);
    expect(screen.getByText("저장한 곳이 없어요")).toBeTruthy();
    expect(screen.getByText("하트를 누르면 모여요")).toBeTruthy();
    expect(screen.getByText("icon:heart-outline")).toBeTruthy();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("onAction이 없으면 버튼을 그리지 않음, 아이콘 기본값", () => {
    render(<EmptyState title="아직 글이 없어요" actionLabel="글쓰기" />);
    expect(screen.queryByText("글쓰기")).toBeNull();
    expect(screen.getByText("icon:alert-circle-outline")).toBeTruthy();
  });
});
