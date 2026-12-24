// 공통 오류 경계(ErrorBoundary)와 빈 화면·오류 안내 부품(EmptyState)
// 테스트 23차: 테스트가 없던 곳
import React from "react";
import { Text } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";
import ErrorBoundary from "@/components/ErrorBoundary";
import EmptyState from "@/components/ui/EmptyState";

describe("ErrorBoundary", () => {
  beforeEach(() => jest.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => jest.restoreAllMocks());

  it("문제없으면 자식을 그대로 그린다", () => {
    render(
      <ErrorBoundary>
        <Text>내용</Text>
      </ErrorBoundary>,
    );
    expect(screen.getByText("내용")).toBeTruthy();
  });

  it("렌더 중 예외가 나면 복구 화면, '다시 시도'로 자식을 다시 그린다", () => {
    let broken = true;
    const Child = () => {
      if (broken) throw new Error("boom");
      return <Text>복구됨</Text>;
    };
    render(
      <ErrorBoundary>
        <Child />
      </ErrorBoundary>,
    );
    expect(screen.getByText("문제가 생겼어요")).toBeTruthy();
    expect(screen.getByText("일시적인 오류일 수 있어요. 다시 시도해주세요.")).toBeTruthy();
    expect(screen.getByText("icon:warning-outline")).toBeTruthy();
    expect(console.error).toHaveBeenCalledWith("ErrorBoundary caught an error", expect.any(Error));
    broken = false;
    fireEvent.press(screen.getByText("다시 시도"));
    expect(screen.getByText("복구됨")).toBeTruthy();
    expect(screen.queryByText("문제가 생겼어요")).toBeNull();
  });

  it("다시 시도했는데 또 깨지면 복구 화면이 다시 나온다", () => {
    const Child = () => {
      throw new Error("always");
    };
    render(
      <ErrorBoundary>
        <Child />
      </ErrorBoundary>,
    );
    fireEvent.press(screen.getByText("다시 시도"));
    expect(screen.getByText("문제가 생겼어요")).toBeTruthy();
  });
});

describe("EmptyState", () => {
  it("제목만 주면 기본 아이콘·제목만, 버튼 없음", () => {
    render(<EmptyState title="아직 저장한 곳이 없어요" />);
    expect(screen.getByText("아직 저장한 곳이 없어요")).toBeTruthy();
    expect(screen.getByText("icon:alert-circle-outline")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("설명·버튼을 주면 그리고 누르면 onAction", () => {
    const onAction = jest.fn();
    render(<EmptyState icon="cloud-offline-outline" title="불러오지 못했어요" description="잠시 뒤 다시" actionLabel="다시 시도" onAction={onAction} />);
    expect(screen.getByText("잠시 뒤 다시")).toBeTruthy();
    expect(screen.getByText("icon:cloud-offline-outline")).toBeTruthy();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("actionLabel만 있고 onAction이 없으면 버튼을 그리지 않는다", () => {
    render(<EmptyState title="없음" actionLabel="다시 시도" />);
    expect(screen.queryByText("다시 시도")).toBeNull();
  });
});
