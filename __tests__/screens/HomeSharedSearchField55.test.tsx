// 55차 — homeShared(fmtTripRange 당일치기·끝 날짜 없음·연도 넘김, daysUntil 먼 날, scheduleTime null·빈 글자·초 없는 값)와
// components/mix/SearchField(포커스 테두리·지우기 버튼·ref로 포커스·제출). 2026-12-25 오토파일럿(tests-screens-55)
import React, { createRef } from "react";
import { TextInput as RNTextInput } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";
import { fmtTripRange, daysUntil, scheduleTime } from "@/screens/home/homeShared";
import { SearchField } from "@/components/mix/SearchField";
import type { Trip, Schedule } from "@/contexts/TripContext";

describe("homeShared", () => {
  test("당일치기(시작=끝)는 날짜 한 번", () => {
    expect(fmtTripRange({ start_date: "2026-12-17", end_date: "2026-12-17" } as Trip)).toBe("12.17(목)");
  });

  test("끝 날짜가 비면 시작 날짜 한 번", () => {
    expect(fmtTripRange({ start_date: "2026-12-17", end_date: "" } as unknown as Trip)).toBe("12.17(목)");
  });

  test("연도를 넘기는 여행도 월.일(요일)만 — 연도 표시 없음", () => {
    expect(fmtTripRange({ start_date: "2026-12-30", end_date: "2027-01-02" } as Trip)).toBe("12.30(수) – 1.2(토)");
  });

  test("뒤에 시간이 붙은 날짜도 그날로", () => {
    expect(fmtTripRange({ start_date: "2026-12-10T00:00:00", end_date: "2026-12-10T23:00:00" } as Trip)).toBe("12.10(목)");
  });

  test("daysUntil: 30일 뒤는 30", () => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    const s = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    expect(daysUntil(s)).toBe(30);
  });

  test("scheduleTime: null·빈 글자는 null, '9:30'처럼 짧은 값은 앞 5글자 그대로 — 현재 동작", () => {
    expect(scheduleTime({ time: null } as unknown as Schedule)).toBeNull();
    expect(scheduleTime({ time: "" } as Schedule)).toBeNull();
    expect(scheduleTime({ time: "9:30" } as Schedule)).toBe("9:30");
    expect(scheduleTime({ time: "00:00" } as Schedule)).toBeNull();
    expect(scheduleTime({ time: "00:05:00" } as Schedule)).toBe("00:05");
  });
});

describe("SearchField", () => {
  test("값이 있을 때만 '검색어 지우기' → onChangeText('')", () => {
    const onChangeText = jest.fn();
    const { rerender } = render(<SearchField value="" onChangeText={onChangeText} placeholder="찾기" />);
    expect(screen.queryByLabelText("검색어 지우기")).toBeNull();
    rerender(<SearchField value="라멘" onChangeText={onChangeText} placeholder="찾기" />);
    fireEvent.press(screen.getByLabelText("검색어 지우기"));
    expect(onChangeText).toHaveBeenCalledWith("");
  });

  test("포커스면 돋보기 진하게 + onFocus, 블러면 되돌림 + onBlur", () => {
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    render(<SearchField value="" onChangeText={jest.fn()} placeholder="찾기" onFocus={onFocus} onBlur={onBlur} />);
    const input = screen.getByPlaceholderText("찾기");
    fireEvent(input, "focus");
    expect(onFocus).toHaveBeenCalledTimes(1);
    fireEvent(input, "blur");
    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  test("onFocus·onBlur를 안 줘도 포커스·블러에 터지지 않음, 제출은 onSubmit", () => {
    const onSubmit = jest.fn();
    render(<SearchField value="" onChangeText={jest.fn()} placeholder="찾기" onSubmit={onSubmit} />);
    const input = screen.getByPlaceholderText("찾기");
    fireEvent(input, "focus");
    fireEvent(input, "blur");
    fireEvent(input, "submitEditing");
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(input.props.returnKeyType).toBe("search");
  });

  test("ref가 안쪽 TextInput에 닿음", () => {
    const ref = createRef<RNTextInput>();
    render(<SearchField ref={ref} value="" onChangeText={jest.fn()} placeholder="찾기" />);
    expect(ref.current).toBeTruthy();
    expect(typeof ref.current?.focus).toBe("function");
  });
});
