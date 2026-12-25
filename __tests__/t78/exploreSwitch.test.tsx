// ExploreSwitch — 둘러보기 두 칸(장소·여행자 이야기) 탭: 접근성(tab 역할·선택 상태·라벨), CI testID,
// 이미 켜진 칸을 다시 누르면 onChange 안 부름. 2026-12-25 오토파일럿(tests-screens-78)
import React from "react";
import { render, fireEvent, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import ExploreSwitch from "@/components/ExploreSwitch";
import { FONT_FAMILY } from "@/styles/typography";

const setup = (active: "places" | "stories") => {
  const onChange = jest.fn();
  render(<ExploreSwitch active={active} onChange={onChange} />);
  return onChange;
};

it("두 칸을 '장소'·'여행자 이야기' 순서로 그린다", () => {
  setup("places");
  const tabs = screen.getAllByRole("tab");
  expect(tabs).toHaveLength(2);
  expect(tabs[0].props.accessibilityLabel).toBe("장소");
  expect(tabs[1].props.accessibilityLabel).toBe("여행자 이야기");
});

it("CI가 찾는 testID — 장소는 explore-places, 이야기는 tab-talk", () => {
  setup("places");
  expect(screen.getByTestId("explore-places")).toBeTruthy();
  expect(screen.getByTestId("tab-talk")).toBeTruthy();
});

it("active=places면 장소 칸만 selected", () => {
  setup("places");
  expect(screen.getByTestId("explore-places").props.accessibilityState).toEqual({ selected: true });
  expect(screen.getByTestId("tab-talk").props.accessibilityState).toEqual({ selected: false });
});

it("active=stories면 이야기 칸만 selected", () => {
  setup("stories");
  expect(screen.getByTestId("explore-places").props.accessibilityState).toEqual({ selected: false });
  expect(screen.getByTestId("tab-talk").props.accessibilityState).toEqual({ selected: true });
});

it("꺼진 칸을 누르면 그 칸 이름으로 onChange 한 번", () => {
  const onChange = setup("places");
  fireEvent.press(screen.getByTestId("tab-talk"));
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith("stories");
});

it("반대 방향도 — stories에서 장소를 누르면 places", () => {
  const onChange = setup("stories");
  fireEvent.press(screen.getByLabelText("장소"));
  expect(onChange).toHaveBeenCalledWith("places");
});

it("이미 켜진 칸을 다시 누르면 onChange 안 부름(같은 화면 다시 열기 방지)", () => {
  const onChange = setup("places");
  fireEvent.press(screen.getByTestId("explore-places"));
  fireEvent.press(screen.getByTestId("explore-places"));
  expect(onChange).not.toHaveBeenCalled();
});

it("보이는 글자도 라벨과 같다(스크린리더와 화면이 다르지 않게)", () => {
  setup("stories");
  expect(screen.getByText("장소")).toBeTruthy();
  expect(screen.getByText("여행자 이야기")).toBeTruthy();
});

it("켜진 칸 글자는 굵게(700 → bold 글꼴), 꺼진 칸은 500(medium 글꼴)", () => {
  setup("places");
  // 공통 Text가 fontWeight를 굵기별 Pretendard 파일로 바꿈(components/ui/Text)
  const family = (label: string) => StyleSheet.flatten(screen.getByText(label).props.style).fontFamily;
  expect(family("장소")).toBe(FONT_FAMILY.bold);
  expect(family("여행자 이야기")).toBe(FONT_FAMILY.medium);
});
