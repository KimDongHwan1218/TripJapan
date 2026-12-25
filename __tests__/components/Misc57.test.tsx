// 화면 테스트 57차 — import 2번뿐이던 작은 공용 부품: ErrorBoundary(오류 → 다시 시도), SaveButton(저장 실패 토스트),
// HotpepperCredit(약관 문구·링크), ExploreSwitch(두 칸 전환·같은 칸 무시), LanguageBar(번역 방향). 2026-12-25 오토파일럿(tests-screens-57)
import React from "react";
import { Linking, Text as RNText } from "react-native";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";

const mockToggle = jest.fn();
const mockIsFav = jest.fn();
const mockToast = jest.fn();
jest.mock("@/contexts/FavoritesContext", () => ({
  useFavorites: () => ({ isFavorite: mockIsFav, toggleFavorite: mockToggle }),
}));
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockToast }) }));

import ErrorBoundary from "@/components/ErrorBoundary";
import SaveButton from "@/components/SaveButton";
import { HotpepperCredit } from "@/components/HotpepperCredit";
import ExploreSwitch from "@/components/ExploreSwitch";
import LanguageBar from "@/screens/home/translation/components/LanguageBar";
import { HOTPEPPER_CREDIT, HOTPEPPER_POWERED, HOTPEPPER_SITE } from "@/hooks/useHotpepperPhotos";

beforeEach(() => {
  mockToggle.mockReset();
  mockIsFav.mockReset();
  mockToast.mockReset();
});

describe("ErrorBoundary", () => {
  let boom = true;
  function Bomb() {
    if (boom) throw new Error("렌더 실패");
    return <RNText>정상 화면</RNText>;
  }
  let errSpy: jest.SpyInstance;
  beforeEach(() => {
    boom = true;
    errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => errSpy.mockRestore());

  it("오류가 없으면 자식을 그대로 그림", () => {
    boom = false;
    render(<ErrorBoundary><Bomb /></ErrorBoundary>);
    expect(screen.getByText("정상 화면")).toBeTruthy();
    expect(screen.queryByText("문제가 생겼어요")).toBeNull();
  });

  it("렌더 중 예외면 복구 화면 + console.error로 남김", () => {
    render(<ErrorBoundary><Bomb /></ErrorBoundary>);
    expect(screen.getByText("문제가 생겼어요")).toBeTruthy();
    expect(screen.getByText("일시적인 오류일 수 있어요. 다시 시도해주세요.")).toBeTruthy();
    expect(errSpy.mock.calls.some((c) => c[0] === "ErrorBoundary caught an error")).toBe(true);
  });

  it("다시 시도 — 원인이 사라졌으면 자식이 다시 보임", () => {
    render(<ErrorBoundary><Bomb /></ErrorBoundary>);
    boom = false;
    fireEvent.press(screen.getByText("다시 시도"));
    expect(screen.getByText("정상 화면")).toBeTruthy();
  });

  it("다시 시도해도 또 터지면 복구 화면에 머무름(무한 루프 없음)", () => {
    render(<ErrorBoundary><Bomb /></ErrorBoundary>);
    fireEvent.press(screen.getByText("다시 시도"));
    expect(screen.getByText("문제가 생겼어요")).toBeTruthy();
  });
});

describe("SaveButton", () => {
  const place = { id: 7, name: "센소지" } as any;

  it("저장 안 됨 — 빈 하트, 이름 '저장'", () => {
    mockIsFav.mockReturnValue(false);
    render(<SaveButton place={place} />);
    expect(screen.getByLabelText("저장")).toBeTruthy();
    expect(screen.getByText("icon:heart-outline")).toBeTruthy();
    expect(mockIsFav).toHaveBeenCalledWith(7);
  });

  it("저장됨 — 채운 하트, 이름 '저장 취소', 누르면 toggleFavorite(place)", async () => {
    mockIsFav.mockReturnValue(true);
    mockToggle.mockResolvedValue(undefined);
    render(<SaveButton place={place} />);
    expect(screen.getByText("icon:heart")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("저장 취소"));
    expect(mockToggle).toHaveBeenCalledWith(place);
    await Promise.resolve();
    expect(mockToast).not.toHaveBeenCalled();
  });

  it("저장 실패(로그인 만료·500)면 오류 토스트", async () => {
    mockIsFav.mockReturnValue(false);
    mockToggle.mockRejectedValue(new Error("HTTP 401"));
    render(<SaveButton place={place} />);
    fireEvent.press(screen.getByLabelText("저장"));
    await waitFor(() => expect(mockToast).toHaveBeenCalledWith("저장하지 못했어요. 잠시 후 다시 해주세요.", "error"));
  });
});

describe("HotpepperCredit", () => {
  it("약관 문구 두 줄 그대로 + 누르면 핫페퍼 웹서비스 링크", () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true as any);
    render(<HotpepperCredit />);
    expect(screen.getByText(HOTPEPPER_CREDIT)).toBeTruthy();
    expect(screen.getByText(HOTPEPPER_POWERED)).toBeTruthy();
    fireEvent.press(screen.getByRole("link"));
    expect(open).toHaveBeenCalledWith(HOTPEPPER_SITE);
    open.mockRestore();
  });
});

describe("ExploreSwitch", () => {
  it("두 칸 — CI가 찾는 testID와 선택 상태", () => {
    render(<ExploreSwitch active="places" onChange={jest.fn()} />);
    expect(screen.getByTestId("explore-places").props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByTestId("tab-talk").props.accessibilityState).toEqual({ selected: false });
    expect(screen.getByText("여행자 이야기")).toBeTruthy();
  });

  it("다른 칸을 누르면 onChange(그 칸)", () => {
    const onChange = jest.fn();
    render(<ExploreSwitch active="places" onChange={onChange} />);
    fireEvent.press(screen.getByTestId("tab-talk"));
    expect(onChange).toHaveBeenCalledWith("stories");
  });

  it("이미 켠 칸을 다시 누르면 아무 일 없음", () => {
    const onChange = jest.fn();
    render(<ExploreSwitch active="stories" onChange={onChange} />);
    fireEvent.press(screen.getByTestId("tab-talk"));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId("explore-places"));
    expect(onChange).toHaveBeenCalledWith("places");
  });
});

describe("LanguageBar", () => {
  it("일본어 → 한국어 순서 + 바꾸기 버튼 이름", () => {
    const onSwap = jest.fn();
    render(<LanguageBar source="ja" onSwap={onSwap} />);
    const texts = screen.getAllByText(/일본어|한국어/).map((t) => t.props.children);
    expect(texts).toEqual(["일본어", "한국어"]);
    fireEvent.press(screen.getByLabelText("한국어에서 일본어로 번역 방향 바꾸기"));
    expect(onSwap).toHaveBeenCalledTimes(1);
  });

  it("한국어가 원문이면 순서가 뒤집힘", () => {
    render(<LanguageBar source="ko" onSwap={jest.fn()} />);
    const texts = screen.getAllByText(/^(일본어|한국어)$/).map((t) => t.props.children);
    expect(texts).toEqual(["한국어", "일본어"]);
    expect(screen.getByLabelText("일본어에서 한국어로 번역 방향 바꾸기")).toBeTruthy();
  });
});
