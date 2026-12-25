// 탭 공통 헤더(components/Header/TabHeader) — niru 로고(접근성 이름), 오른쪽 액션은 줄 때만, 액션 누르기.
// 2026-12-25 오토파일럿(tests-screens-45). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { Text, Pressable } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";
import TabHeader, { TabiLogo } from "@/components/Header/TabHeader";

test("로고는 'niru' 이름의 그림", () => {
  render(<TabiLogo />);
  expect(screen.getByLabelText("niru")).toBeTruthy();
});

test("오른쪽 액션이 없으면 로고만", () => {
  const { toJSON } = render(<TabHeader />);
  expect(screen.getByLabelText("niru")).toBeTruthy();
  expect(JSON.stringify(toJSON())).not.toContain("알림");
});

test("오른쪽 액션을 주면 그리고, 누르면 그 동작", () => {
  const onPress = jest.fn();
  render(
    <TabHeader
      rightContent={
        <Pressable onPress={onPress}>
          <Text>알림</Text>
        </Pressable>
      }
    />,
  );
  fireEvent.press(screen.getByText("알림"));
  expect(onPress).toHaveBeenCalledTimes(1);
});
