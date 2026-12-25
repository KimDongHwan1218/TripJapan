// 탭 최상위 공통 헤더(components/Header/TabHeader) — niru 로고, 오른쪽 액션은 있을 때만. 2026-12-25 오토파일럿(tests-screens-58)
import React from "react";
import { Text } from "react-native";
import { render, screen } from "@testing-library/react-native";
import TabHeader, { TabiLogo } from "@/components/Header/TabHeader";

test("로고는 niru로 읽힘", () => {
  render(<TabiLogo />);
  expect(screen.getByLabelText("niru")).toBeTruthy();
});

test("오른쪽 액션을 그림", () => {
  render(<TabHeader rightContent={<Text>검색</Text>} />);
  expect(screen.getByLabelText("niru")).toBeTruthy();
  expect(screen.getByText("검색")).toBeTruthy();
});

test("액션이 없으면 로고만", () => {
  const { toJSON } = render(<TabHeader />);
  expect(screen.getByLabelText("niru")).toBeTruthy();
  expect(JSON.stringify(toJSON())).not.toContain("검색");
});
