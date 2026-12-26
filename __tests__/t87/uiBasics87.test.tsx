// 87차: 공통 부품 — 빈 화면/오류 안내(EmptyState), 화면 오류 막이(ErrorBoundary), 아이콘 버튼, 검색창, 둘러보기 두 칸, 탭 헤더
import React, { useState } from "react";
import { Text as RNText } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import EmptyState from "@/components/ui/EmptyState";
import ErrorBoundary from "@/components/ErrorBoundary";
import IconButton from "@/components/ui/IconButton";
import { SearchField } from "@/components/mix/SearchField";
import ExploreSwitch from "@/components/ExploreSwitch";
import TabHeader from "@/components/Header/TabHeader";

const JA = /[\u3040-\u30ff]/;

describe("EmptyState", () => {
  it("제목과 기본 아이콘(alert-circle-outline)을 그림", () => {
    render(<EmptyState title="아직 글이 없어요" />);
    expect(screen.getByText("아직 글이 없어요")).toBeTruthy();
    expect(screen.getByText("icon:alert-circle-outline")).toBeTruthy();
  });

  it("icon을 주면 그 아이콘", () => {
    render(<EmptyState title="t" icon="cloud-offline-outline" />);
    expect(screen.getByText("icon:cloud-offline-outline")).toBeTruthy();
    expect(screen.queryByText("icon:alert-circle-outline")).toBeNull();
  });

  it("설명이 있으면 보이고 없으면 안 그림", () => {
    const { rerender } = render(<EmptyState title="불러오지 못했어요" description="잠시 뒤 다시 시도해 주세요" />);
    expect(screen.getByText("잠시 뒤 다시 시도해 주세요")).toBeTruthy();
    rerender(<EmptyState title="불러오지 못했어요" />);
    expect(screen.queryByText("잠시 뒤 다시 시도해 주세요")).toBeNull();
  });

  it("버튼 라벨과 onAction이 둘 다 있을 때만 버튼, 누르면 onAction", () => {
    const onAction = jest.fn();
    render(<EmptyState title="불러오지 못했어요" actionLabel="다시 시도" onAction={onAction} />);
    fireEvent.press(screen.getByText("다시 시도"));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("라벨만 있고 onAction이 없으면 버튼 없음", () => {
    render(<EmptyState title="t" actionLabel="다시 시도" />);
    expect(screen.queryByText("다시 시도")).toBeNull();
  });

  it("onAction만 있고 라벨이 없으면 버튼 없음", () => {
    render(<EmptyState title="t" onAction={jest.fn()} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("compact여도 같은 글자를 그림", () => {
    render(<EmptyState title="이 근처엔 없어요" description="지도를 옮겨 보세요" compact />);
    expect(screen.getByText("이 근처엔 없어요")).toBeTruthy();
    expect(screen.getByText("지도를 옮겨 보세요")).toBeTruthy();
  });
});

describe("ErrorBoundary", () => {
  let errSpy: jest.SpyInstance;
  beforeEach(() => {
    errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => errSpy.mockRestore());

  let shouldThrow = true;
  function Boom() {
    if (shouldThrow) throw new Error("터짐");
    return <RNText>정상 화면</RNText>;
  }

  it("오류가 없으면 자식을 그대로 그림", () => {
    render(
      <ErrorBoundary>
        <RNText>자식</RNText>
      </ErrorBoundary>,
    );
    expect(screen.getByText("자식")).toBeTruthy();
    expect(screen.queryByText("문제가 생겼어요")).toBeNull();
  });

  it("자식이 던지면 복구 화면(제목·설명·경고 아이콘·다시 시도)", () => {
    shouldThrow = true;
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );
    expect(screen.getByText("문제가 생겼어요")).toBeTruthy();
    expect(screen.getByText("일시적인 오류일 수 있어요. 다시 시도해주세요.")).toBeTruthy();
    expect(screen.getByText("icon:warning-outline")).toBeTruthy();
    expect(screen.getByText("다시 시도")).toBeTruthy();
  });

  it("componentDidCatch가 console.error로 남김", () => {
    shouldThrow = true;
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );
    expect(errSpy.mock.calls.some((c) => c[0] === "ErrorBoundary caught an error")).toBe(true);
  });

  it("원인이 사라진 뒤 다시 시도하면 자식이 돌아옴", () => {
    shouldThrow = true;
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );
    shouldThrow = false;
    fireEvent.press(screen.getByText("다시 시도"));
    expect(screen.getByText("정상 화면")).toBeTruthy();
    expect(screen.queryByText("문제가 생겼어요")).toBeNull();
  });

  it("다시 시도해도 계속 던지면 복구 화면 유지", () => {
    shouldThrow = true;
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );
    fireEvent.press(screen.getByText("다시 시도"));
    expect(screen.getByText("문제가 생겼어요")).toBeTruthy();
  });
});

describe("IconButton", () => {
  it("아이콘을 그리고 누르면 onPress", () => {
    const onPress = jest.fn();
    render(<IconButton name="close" onPress={onPress} label="닫기" />);
    expect(screen.getByText("icon:close")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("닫기"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("button 역할과 label을 접근성 이름으로", () => {
    render(<IconButton name="share-outline" label="공유" />);
    expect(screen.getByRole("button", { name: "공유" })).toBeTruthy();
  });

  it("disabled면 누름 무시, 접근성 상태 disabled", () => {
    const onPress = jest.fn();
    render(<IconButton name="trash-outline" onPress={onPress} label="삭제" disabled />);
    const btn = screen.getByLabelText("삭제");
    fireEvent.press(btn);
    expect(onPress).not.toHaveBeenCalled();
    expect(btn.props.accessibilityState).toEqual({ disabled: true });
  });

  it("기본은 접근성 상태 disabled:false", () => {
    render(<IconButton name="add" label="추가" />);
    expect(screen.getByLabelText("추가").props.accessibilityState).toEqual({ disabled: false });
  });
});

describe("SearchField", () => {
  function Controlled({ onSubmit, onFocus, onBlur }: { onSubmit?: () => void; onFocus?: () => void; onBlur?: () => void }) {
    const [v, setV] = useState("");
    return <SearchField value={v} onChangeText={setV} placeholder="장소 검색" onSubmit={onSubmit} onFocus={onFocus} onBlur={onBlur} />;
  }

  it("자리 글자와 검색 아이콘", () => {
    render(<SearchField value="" onChangeText={jest.fn()} placeholder="장소 검색" />);
    expect(screen.getByPlaceholderText("장소 검색")).toBeTruthy();
    expect(screen.getByText("icon:search-outline")).toBeTruthy();
  });

  it("빈 값이면 지우기 버튼 없음", () => {
    render(<SearchField value="" onChangeText={jest.fn()} placeholder="p" />);
    expect(screen.queryByLabelText("검색어 지우기")).toBeNull();
  });

  it("입력하면 지우기 버튼이 생기고 누르면 빈 값", () => {
    render(<Controlled />);
    fireEvent.changeText(screen.getByPlaceholderText("장소 검색"), "라멘");
    expect(screen.getByDisplayValue("라멘")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("검색어 지우기"));
    expect(screen.queryByDisplayValue("라멘")).toBeNull();
    expect(screen.queryByLabelText("검색어 지우기")).toBeNull();
  });

  it("지우기 버튼은 onChangeText('')를 부름", () => {
    const onChangeText = jest.fn();
    render(<SearchField value="스시" onChangeText={onChangeText} placeholder="p" />);
    fireEvent.press(screen.getByLabelText("검색어 지우기"));
    expect(onChangeText).toHaveBeenCalledWith("");
  });

  it("제출하면 onSubmit, returnKeyType은 search", () => {
    const onSubmit = jest.fn();
    render(<Controlled onSubmit={onSubmit} />);
    const input = screen.getByPlaceholderText("장소 검색");
    expect(input.props.returnKeyType).toBe("search");
    fireEvent(input, "submitEditing");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("focus·blur 콜백을 그대로 전달", () => {
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    render(<Controlled onFocus={onFocus} onBlur={onBlur} />);
    const input = screen.getByPlaceholderText("장소 검색");
    fireEvent(input, "focus");
    expect(onFocus).toHaveBeenCalledTimes(1);
    fireEvent(input, "blur");
    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it("콜백 없이 focus·blur해도 터지지 않음", () => {
    render(<SearchField value="" onChangeText={jest.fn()} placeholder="p" />);
    const input = screen.getByPlaceholderText("p");
    expect(() => {
      fireEvent(input, "focus");
      fireEvent(input, "blur");
    }).not.toThrow();
  });
});

describe("ExploreSwitch", () => {
  it("두 칸 라벨과 CI용 testID", () => {
    render(<ExploreSwitch active="places" onChange={jest.fn()} />);
    expect(screen.getByText("장소")).toBeTruthy();
    expect(screen.getByText("여행자 이야기")).toBeTruthy();
    expect(screen.getByTestId("explore-places")).toBeTruthy();
    expect(screen.getByTestId("tab-talk")).toBeTruthy();
  });

  it("켠 칸만 selected", () => {
    render(<ExploreSwitch active="stories" onChange={jest.fn()} />);
    expect(screen.getByTestId("tab-talk").props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByTestId("explore-places").props.accessibilityState).toEqual({ selected: false });
  });

  it("다른 칸을 누르면 onChange(그 칸)", () => {
    const onChange = jest.fn();
    render(<ExploreSwitch active="places" onChange={onChange} />);
    fireEvent.press(screen.getByTestId("tab-talk"));
    expect(onChange).toHaveBeenCalledWith("stories");
  });

  it("이미 켠 칸을 누르면 onChange 안 부름", () => {
    const onChange = jest.fn();
    render(<ExploreSwitch active="places" onChange={onChange} />);
    fireEvent.press(screen.getByTestId("explore-places"));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("tab 역할 두 개, 일본어 글자 없음", () => {
    render(<ExploreSwitch active="places" onChange={jest.fn()} />);
    expect(screen.getAllByRole("tab")).toHaveLength(2);
    expect(JA.test(JSON.stringify(screen.toJSON()))).toBe(false);
  });
});

describe("TabHeader", () => {
  it("niru 로고를 그림", () => {
    render(<TabHeader />);
    expect(screen.getByLabelText("niru")).toBeTruthy();
  });

  it("rightContent가 있으면 오른쪽에 그림", () => {
    render(<TabHeader rightContent={<RNText>알림</RNText>} />);
    expect(screen.getByText("알림")).toBeTruthy();
  });

  it("rightContent가 없으면 로고만", () => {
    const { toJSON } = render(<TabHeader />);
    expect(JSON.stringify(toJSON())).not.toContain("알림");
  });
});
