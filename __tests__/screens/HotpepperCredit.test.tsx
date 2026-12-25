// 핫페퍼 출처 줄(components/HotpepperCredit) — 약관 문구 그대로, 화면 읽기 이름은 한국어, 누르는 범위 44 이상
import React from "react";
import { Linking, StyleSheet } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { HotpepperCredit, HOTPEPPER_A11Y_LABEL } from "@/components/HotpepperCredit";
import { HOTPEPPER_CREDIT, HOTPEPPER_POWERED, HOTPEPPER_SITE } from "@/hooks/useHotpepperPhotos";

describe("HotpepperCredit", () => {
  afterEach(() => jest.restoreAllMocks());

  it("약관 문구 두 줄을 그대로 보이고, 링크 역할·한국어 이름을 가진다", () => {
    render(<HotpepperCredit />);
    expect(screen.getByText(HOTPEPPER_CREDIT)).toBeTruthy();
    expect(screen.getByText(HOTPEPPER_POWERED)).toBeTruthy();
    const link = screen.getByRole("link");
    expect(link.props.accessibilityLabel).toBe(HOTPEPPER_A11Y_LABEL);
    // 화면 읽기 이름에 일본어(가나)가 없어야 함
    expect(/[\u3040-\u30ff]/.test(HOTPEPPER_A11Y_LABEL)).toBe(false);
  });

  it("누르면 핫페퍼 웹서비스 주소를 연다", () => {
    const spy = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    render(<HotpepperCredit />);
    fireEvent.press(screen.getByTestId("hotpepper-credit"));
    expect(spy).toHaveBeenCalledWith(HOTPEPPER_SITE);
  });

  it("누르는 범위가 44 이상이고, 브라우저를 못 열어도 오류가 새지 않는다", async () => {
    jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("no browser"));
    render(<HotpepperCredit />);
    const box = screen.getByTestId("hotpepper-credit");
    const style = StyleSheet.flatten(typeof box.props.style === "function" ? box.props.style({ pressed: false }) : box.props.style);
    expect(style.minHeight).toBeGreaterThanOrEqual(44);
    expect(() => fireEvent.press(box)).not.toThrow();
    await Promise.resolve();
  });
});
