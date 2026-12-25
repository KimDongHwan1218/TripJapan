// 일정 시간 고르기 시트(screens/schedules/components/TimeSheet) — 휠은 값만 보이고 바꾸는 버튼이 있는 목으로:
// 기본 10:00, 받은 값, 다시 열 때 초기화, 저장·시간 없음·바깥 누르기. 2026-12-25 오토파일럿(tests-screens-47)
import React from "react";
import { render, fireEvent, screen } from "@testing-library/react-native";
import TimeSheet from "@/screens/schedules/components/TimeSheet";

jest.mock("@/screens/schedules/components/TimeWheelPicker", () => {
  const { Text } = jest.requireActual("react-native");
  return ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <Text testID="wheel" onPress={() => onChange("14:30")}>{`wheel:${value}`}</Text>
  );
});

const setup = (over: Partial<React.ComponentProps<typeof TimeSheet>> = {}) => {
  const props = { visible: true, title: "시간 정하기", value: null as string | null, onClose: jest.fn(), onSave: jest.fn(), ...over };
  const utils = render(<TimeSheet {...props} />);
  return { props, ...utils };
};

test("값이 없으면 10:00으로 시작, 제목 보임", () => {
  setup();
  expect(screen.getByText("시간 정하기")).toBeTruthy();
  expect(screen.getByTestId("wheel")).toHaveTextContent("wheel:10:00");
  expect(screen.getByText("10:00 저장")).toBeTruthy();
});

test("휠을 돌리면 저장 버튼 글자가 바뀌고, 저장하면 그 시간", () => {
  const { props } = setup({ value: "09:00" });
  fireEvent.press(screen.getByTestId("wheel"));
  fireEvent.press(screen.getByText("14:30 저장"));
  expect(props.onSave).toHaveBeenCalledWith("14:30");
});

test("'시간 없음'은 null로 저장", () => {
  const { props } = setup({ value: "09:00" });
  fireEvent.press(screen.getByText("시간 없음"));
  expect(props.onSave).toHaveBeenCalledWith(null);
});

test("닫았다 다시 열면 돌리던 값은 버리고 받은 값으로", () => {
  const { props, rerender } = setup({ value: "08:15" });
  fireEvent.press(screen.getByTestId("wheel"));
  rerender(<TimeSheet {...props} visible={false} />);
  rerender(<TimeSheet {...props} visible />);
  expect(screen.getByTestId("wheel")).toHaveTextContent("wheel:08:15");
});

test("현재 동작 고정: 열린 채로 다시 그려도 value가 같으면 돌리던 값 유지", () => {
  const { props, rerender } = setup({ value: "08:15" });
  fireEvent.press(screen.getByTestId("wheel"));
  rerender(<TimeSheet {...props} title="다른 제목" />);
  expect(screen.getByTestId("wheel")).toHaveTextContent("wheel:14:30");
});
