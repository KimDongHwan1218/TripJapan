// 여행 만들기 단계 부품(screens/schedules/components/AddTripSteps) — 단계 머리(취소·n/2), 도시 고르기, 날짜 단계(도시 변경 숨김), 요약 줄.
import React from "react";
import { Text as RNText } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { CITY_AREAS, CITY_META } from "@/constants/cities";

// 달력은 날짜 하나를 누르는 버튼만 두고 받은 props를 글자로
jest.mock("react-native-calendars", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return {
    Calendar: (p: { minDate: string; onDayPress: (d: { dateString: string }) => void }) => (
      <Pressable onPress={() => p.onDayPress({ dateString: "2027-01-05" })}>
        <Text>{`calendar min:${p.minDate}`}</Text>
      </Pressable>
    ),
  };
});

import { CityStep, DateStep, DateSummary, FlowHeader } from "@/screens/schedules/components/AddTripSteps";

describe("FlowHeader", () => {
  it("n / 2를 보여 주고 '취소'로 흐름을 닫음", () => {
    const onCancel = jest.fn();
    render(<FlowHeader step={1} onCancel={onCancel} />);
    expect(screen.getByText(/1\s*\/\s*2/)).toBeTruthy();
    fireEvent.press(screen.getByText("취소"));
    expect(onCancel).toHaveBeenCalled();
  });
});

describe("CityStep", () => {
  it("지역 이름과 모든 도시를 한국어로 보여 줌", () => {
    render(<CityStep onPick={jest.fn()} />);
    expect(screen.getByText("어디로 떠나세요?")).toBeTruthy();
    for (const area of CITY_AREAS) {
      // '오키나와'는 지역 이름이자 도시 이름이라 둘 이상일 수 있음
      expect(screen.getAllByText(area.label).length).toBeGreaterThanOrEqual(1);
      for (const c of area.cities) expect(screen.getAllByText(CITY_META[c].label.ko).length).toBeGreaterThanOrEqual(1);
    }
  });

  it("도시를 누르면 그 키로 바로 onPick(다음 버튼 없음)", () => {
    const onPick = jest.fn();
    render(<CityStep onPick={onPick} />);
    fireEvent.press(screen.getByText(CITY_META.Kyoto.label.ko));
    expect(onPick).toHaveBeenCalledWith("Kyoto");
  });

  it("도시 화면에 일본어(가나)가 없음", () => {
    render(<CityStep onPick={jest.fn()} />);
    const texts = screen.UNSAFE_root.findAllByType(RNText).map((n) => String(n.props.children));
    expect(texts.join(" ")).not.toMatch(/[\u3040-\u30ff]/);
  });
});

describe("DateStep", () => {
  const base = { title: "언제 떠나세요?", cityLabel: "도쿄", marks: {}, minDate: "2026-12-24", onDayPress: jest.fn() };

  it("제목·설명·도시·달력 최소 날짜를 보여 주고 날짜를 누르면 onDayPress", () => {
    const onDayPress = jest.fn();
    render(<DateStep {...base} sub="같은 기간에 다른 여행이 있어요" onDayPress={onDayPress} onChangeCity={jest.fn()} />);
    expect(screen.getByText("언제 떠나세요?")).toBeTruthy();
    expect(screen.getByText("같은 기간에 다른 여행이 있어요")).toBeTruthy();
    expect(screen.getByText("도쿄")).toBeTruthy();
    fireEvent.press(screen.getByText("calendar min:2026-12-24"));
    expect(onDayPress).toHaveBeenCalledWith("2027-01-05");
  });

  it("onChangeCity가 있으면 '변경'으로 앞 단계, 없으면(지난 여행 복사) 숨김", () => {
    const onChangeCity = jest.fn();
    const { rerender } = render(<DateStep {...base} onChangeCity={onChangeCity} />);
    fireEvent.press(screen.getByTestId("trip-create-change-city"));
    expect(onChangeCity).toHaveBeenCalled();
    rerender(<DateStep {...base} />);
    expect(screen.queryByTestId("trip-create-change-city")).toBeNull();
    expect(screen.queryByText("변경")).toBeNull();
  });

  it("sub가 null이면 설명 줄 없음", () => {
    render(<DateStep {...base} sub={null} />);
    expect(screen.queryByText("같은 기간에 다른 여행이 있어요")).toBeNull();
  });
});

describe("DateSummary", () => {
  it("받은 요약 글자를 그대로", () => {
    render(<DateSummary label="12.29(월) – 1.2(금) · 4박 5일" />);
    expect(screen.getByText("12.29(월) – 1.2(금) · 4박 5일")).toBeTruthy();
  });
});
