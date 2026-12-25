// 여행 만들기 단계 조각(screens/schedules/components/AddTripSteps) — 달력은 받은 props를 보이는 목으로:
// 위 줄 '취소'·"n / 2"·막대, 도시 목록(지역별), 날짜 단계(도시 줄·변경·달력 props), 요약 줄. 2026-12-25 오토파일럿(tests-screens-48)
import React from "react";
import { render, fireEvent, screen } from "@testing-library/react-native";
import { CityStep, DateStep, DateSummary, FlowHeader } from "@/screens/schedules/components/AddTripSteps";
import { CITY_AREAS, CITY_META } from "@/constants/cities";

jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }) }));
const calendarProps: any[] = [];
jest.mock("react-native-calendars", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    Calendar: (props: any) => {
      calendarProps.push(props);
      return <Text testID="calendar" onPress={() => props.onDayPress({ dateString: "2027-01-05" })}>{`cal:${props.minDate}`}</Text>;
    },
  };
});

beforeEach(() => (calendarProps.length = 0));

describe("FlowHeader", () => {
  test("'취소'와 단계 글자, 누르면 onCancel", () => {
    const onCancel = jest.fn();
    render(<FlowHeader step={1} onCancel={onCancel} />);
    expect(screen.getByText("1 / 2")).toBeTruthy();
    fireEvent.press(screen.getByText("취소"));
    expect(onCancel).toHaveBeenCalled();
  });

  test("막대 두 개, 지금 단계까지만 빨강", () => {
    const { toJSON, rerender } = render(<FlowHeader step={1} onCancel={jest.fn()} />);
    const colorsOf = () => {
      const json: any = toJSON();
      const bars = json.children[1].children;
      return bars.map((b: any) => (Array.isArray(b.props.style) ? b.props.style[1] : b.props.style).backgroundColor);
    };
    const [a, b] = colorsOf();
    expect(colorsOf()).toHaveLength(2);
    expect(a).not.toBe(b);
    rerender(<FlowHeader step={2} onCancel={jest.fn()} />);
    expect(screen.getByText("2 / 2")).toBeTruthy();
    expect(colorsOf()).toEqual([a, a]);
  });
});

describe("CityStep", () => {
  test("질문·설명, 지역 이름 전부, CITY_META의 도시 전부(빠짐·중복 없이)", () => {
    render(<CityStep onPick={jest.fn()} />);
    expect(screen.getByText("어디로 떠나세요?")).toBeTruthy();
    expect(screen.getByText("도시를 누르면 날짜를 고를 수 있어요")).toBeTruthy();
    for (const area of CITY_AREAS) expect(screen.getAllByText(area.label).length).toBeGreaterThan(0);
    const keys = CITY_AREAS.flatMap((a) => a.cities);
    expect(new Set(keys).size).toBe(Object.keys(CITY_META).length);
    for (const k of keys) expect(screen.getAllByText(CITY_META[k].label.ko).length).toBeGreaterThan(0);
    expect(screen.getByText("도쿄")).toBeTruthy();
    expect(screen.getByText("삿포로")).toBeTruthy();
  });

  test("도시를 누르면 그 키로 onPick", () => {
    const onPick = jest.fn();
    render(<CityStep onPick={onPick} />);
    fireEvent.press(screen.getByText("교토"));
    expect(onPick).toHaveBeenCalledWith("Kyoto");
  });

  test("현재 동작 고정: 지역 이름 '오키나와'와 도시 이름 '오키나와'가 같은 글자로 두 번 나옴", () => {
    render(<CityStep onPick={jest.fn()} />);
    expect(screen.getAllByText("오키나와")).toHaveLength(2);
  });
});

describe("DateStep", () => {
  const base = { title: "언제 가세요?", cityLabel: "도쿄", marks: { "2027-01-05": { startingDay: true } }, minDate: "2026-12-25", onDayPress: jest.fn() };

  test("제목·도시 줄, 설명이 있으면 보임", () => {
    render(<DateStep {...base} sub="같은 기간에 다른 여행이 있어요" onChangeCity={jest.fn()} />);
    expect(screen.getByText("언제 가세요?")).toBeTruthy();
    expect(screen.getByText("도쿄")).toBeTruthy();
    expect(screen.getByText("같은 기간에 다른 여행이 있어요")).toBeTruthy();
  });

  test("'도시 변경'을 누르면 onChangeCity, 없으면 '변경' 숨김", () => {
    const onChangeCity = jest.fn();
    const { rerender } = render(<DateStep {...base} onChangeCity={onChangeCity} />);
    fireEvent.press(screen.getByTestId("trip-create-change-city"));
    expect(onChangeCity).toHaveBeenCalled();
    rerender(<DateStep {...base} />);
    expect(screen.queryByLabelText("도시 변경")).toBeNull();
    expect(screen.queryByText("변경")).toBeNull();
  });

  test("달력에 기간 표시·표시 날짜·최소 날짜·한국어 달 이름을 넘김", () => {
    render(<DateStep {...base} />);
    const p = calendarProps[calendarProps.length - 1];
    expect(p.markingType).toBe("period");
    expect(p.markedDates).toBe(base.marks);
    expect(p.minDate).toBe("2026-12-25");
    expect(p.monthFormat).toBe("yyyy년 M월");
  });

  test("날짜를 누르면 dateString 글자로 onDayPress", () => {
    const onDayPress = jest.fn();
    render(<DateStep {...base} onDayPress={onDayPress} />);
    fireEvent.press(screen.getByTestId("calendar"));
    expect(onDayPress).toHaveBeenCalledWith("2027-01-05");
  });

  test("설명이 null·빈 글자면 설명 줄 없음", () => {
    render(<DateStep {...base} sub="" />);
    expect(screen.queryByText("같은 기간에 다른 여행이 있어요")).toBeNull();
  });
});

test("DateSummary는 받은 글자를 그대로", () => {
  render(<DateSummary label="12.29(월) – 1.2(금) · 4박 5일" />);
  expect(screen.getByText("12.29(월) – 1.2(금) · 4박 5일")).toBeTruthy();
});
