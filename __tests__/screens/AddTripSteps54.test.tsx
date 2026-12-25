// 54차 — 여행 만들기 단계 조각(AddTripSteps) 경계: 단계 0·2·3의 막대 색과 글자(현재 동작 고정: 3 / 2도 그대로),
// 도시 줄 한 줄 자르기·'변경' 누르는 범위, 달력 테마(오늘 빨강·화살표 색)와 날짜 누름에 객체 대신 글자만, 도시 목록 순서.
// (24차·48차와 겹치지 않는 갈래) 2026-12-25 오토파일럿(tests-screens-54)
import React from "react";
import { StyleSheet, View } from "react-native";
import { render, fireEvent, screen } from "@testing-library/react-native";

jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }) }));
const calendarProps: any[] = [];
jest.mock("react-native-calendars", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    Calendar: (props: any) => {
      calendarProps.push(props);
      return <Text testID="calendar">cal</Text>;
    },
  };
});

import { CityStep, DateStep, FlowHeader } from "@/screens/schedules/components/AddTripSteps";
import { CITY_AREAS, CITY_META } from "@/constants/cities";
import { kit } from "@/components/kit";

beforeEach(() => (calendarProps.length = 0));

// 막대 = height 4인 View들의 배경색
const barColors = () =>
  screen
    .UNSAFE_getAllByType(View)
    .map((v) => StyleSheet.flatten(v.props.style))
    .filter((st: any) => st && st.height === 4 && st.flex === 1)
    .map((st: any) => st.backgroundColor);

const dateProps = (over: Record<string, unknown> = {}) => ({
  title: "언제 가세요?",
  cityLabel: "도쿄",
  marks: {},
  minDate: "2027-01-01",
  onDayPress: jest.fn(),
  ...over,
});

describe("FlowHeader 경계", () => {
  test("단계 0이면 막대 둘 다 회색, 2면 둘 다 빨강", () => {
    const { rerender } = render(<FlowHeader step={0} onCancel={() => {}} />);
    expect(barColors()).toEqual([kit.line, kit.line]);
    rerender(<FlowHeader step={2} onCancel={() => {}} />);
    expect(barColors()).toEqual([kit.red, kit.red]);
  });

  test("현재 동작 고정: 전체보다 큰 단계(3)도 막대는 두 개, 글자는 '3 / 2'", () => {
    render(<FlowHeader step={3} onCancel={() => {}} />);
    expect(barColors()).toHaveLength(2);
    expect(screen.getByText("3 / 2")).toBeTruthy();
  });
});

describe("DateStep 경계", () => {
  test("도시 줄은 한 줄로 자르고, '변경'은 hitSlop 12·testID", () => {
    render(<DateStep {...dateProps({ cityLabel: "아주 긴 도시 이름 ".repeat(5), onChangeCity: jest.fn() })} />);
    expect(screen.getByText("아주 긴 도시 이름 ".repeat(5)).props.numberOfLines).toBe(1);
    const btn = screen.getByTestId("trip-create-change-city");
    expect(btn.props.hitSlop).toBe(12);
  });

  test("달력 테마: 오늘 빨강, 화살표·날짜 글자는 진한 색, 달 이름 형식", () => {
    render(<DateStep {...dateProps()} />);
    const p = calendarProps[calendarProps.length - 1];
    expect(p.theme).toEqual(expect.objectContaining({ todayTextColor: kit.red, arrowColor: kit.text1, dayTextColor: kit.text1 }));
    expect(p.monthFormat).toBe("yyyy년 M월");
    expect(p.markingType).toBe("period");
  });

  test("날짜를 누르면 객체의 다른 값은 버리고 dateString 글자만", () => {
    const onDayPress = jest.fn();
    render(<DateStep {...dateProps({ onDayPress })} />);
    calendarProps[calendarProps.length - 1].onDayPress({ dateString: "2027-02-03", day: 3, month: 2, year: 2027, timestamp: 1 });
    expect(onDayPress).toHaveBeenCalledWith("2027-02-03");
    expect(onDayPress.mock.calls[0]).toHaveLength(1);
  });

  test("marks 객체를 그대로 달력에 넘김", () => {
    const marks = { "2027-01-02": { startingDay: true }, "2027-01-03": { endingDay: true } };
    render(<DateStep {...dateProps({ marks })} />);
    expect(calendarProps[calendarProps.length - 1].markedDates).toBe(marks);
  });
});

describe("CityStep 순서", () => {
  test("도시 버튼 순서가 CITY_AREAS 순서 그대로(지역 안 순서 유지)", () => {
    const onPick = jest.fn();
    render(<CityStep onPick={onPick} />);
    const expected = CITY_AREAS.flatMap((a) => a.cities);
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(expected.length);
    fireEvent.press(buttons[buttons.length - 1]);
    expect(onPick).toHaveBeenLastCalledWith(expected[expected.length - 1]);
    fireEvent.press(buttons[0]);
    expect(onPick).toHaveBeenLastCalledWith(expected[0]);
    expect(screen.getAllByText(CITY_META[expected[0]].label.ko).length).toBeGreaterThan(0);
  });
});
