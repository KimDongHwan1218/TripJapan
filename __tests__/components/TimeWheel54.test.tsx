// 54차 — 일정 시간 휠(TimeWheelPicker) 세부: 처음 그릴 때 휠 위치(scrollToOffset, 애니메이션 없이), 사이 값(09:15) 위치,
// 값이 바뀌면 다시 맞춤, 목록에 없는 값이면 그 휠은 안 움직임, 형식이 깨진 값은 00:00, 고른 칸 굵게, 칸 높이 44.
// (21차 TimeWheelPicker·47차 TimeSheet와 겹치지 않는 갈래) 2026-12-25 오토파일럿(tests-screens-54)
import React from "react";
import { FlatList, StyleSheet } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";
import TimeWheelPicker from "@/screens/schedules/components/TimeWheelPicker";
import { FONT_FAMILY } from "@/styles/typography";

const ITEM = 44;
const lists = () => screen.UNSAFE_getAllByType(FlatList);
const stop = (list: unknown, y: number) =>
  fireEvent(list as never, "momentumScrollEnd", { nativeEvent: { contentOffset: { x: 0, y } } });

let spy: jest.SpyInstance;
beforeEach(() => {
  spy = jest.spyOn(FlatList.prototype, "scrollToOffset").mockImplementation(() => {});
});
afterEach(() => spy.mockRestore());
const offsets = () => spy.mock.calls.map((c) => c[0]);

describe("TimeWheelPicker 54", () => {
  test("처음 그리면 시·분 휠을 그 칸 위치로(애니메이션 없이)", () => {
    render(<TimeWheelPicker value="03:40" onChange={() => {}} />);
    expect(offsets()).toEqual([
      { offset: 3 * ITEM, animated: false },
      { offset: 4 * ITEM, animated: false },
    ]);
  });

  test("사이 값 09:15는 끼워 넣은 셋째 칸(88) 위치", () => {
    render(<TimeWheelPicker value="09:15" onChange={() => {}} />);
    expect(offsets()).toContainEqual({ offset: 2 * ITEM, animated: false });
    expect(offsets()).toContainEqual({ offset: 9 * ITEM, animated: false });
  });

  test("값이 바뀌면 다시 위치를 맞추고, 같은 값으로 다시 그리면 안 움직임", () => {
    const { rerender } = render(<TimeWheelPicker value="01:00" onChange={() => {}} />);
    spy.mockClear();
    rerender(<TimeWheelPicker value="01:00" onChange={() => {}} />);
    expect(spy).not.toHaveBeenCalled();
    rerender(<TimeWheelPicker value="05:00" onChange={() => {}} />);
    expect(offsets()).toContainEqual({ offset: 5 * ITEM, animated: false });
  });

  test("한 자리 시(9:30)도 09로 맞춰 시 휠·분 휠 모두 움직임(예전엔 시 휠 그대로)", () => {
    render(<TimeWheelPicker value="9:30" onChange={() => {}} />);
    expect(offsets()).toEqual([{ offset: 9 * ITEM, animated: false }, { offset: 3 * ITEM, animated: false }]);
  });

  test("한 자리 분(10:5)은 05로 맞춰 사이 값으로 끼워 넣음", () => {
    render(<TimeWheelPicker value="10:5" onChange={() => {}} />);
    expect(lists()[1].props.data).toEqual(["00", "05", "10", "20", "30", "40", "50"]);
    expect(offsets()).toEqual([{ offset: 10 * ITEM, animated: false }, { offset: 1 * ITEM, animated: false }]);
  });

  test("':' 없는 깨진 값이면 00:00으로 보고 시 휠을 돌리면 '03:00'(예전엔 '03:undefined')", () => {
    const onChange = jest.fn();
    render(<TimeWheelPicker value="abc" onChange={onChange} />);
    stop(lists()[0], 3 * ITEM);
    expect(onChange).toHaveBeenCalledWith("03:00");
  });

  test("사이 값에서 분 휠을 옆 칸으로 돌리면 10분 단위 값", () => {
    const onChange = jest.fn();
    render(<TimeWheelPicker value="09:15" onChange={onChange} />);
    stop(lists()[1], 3 * ITEM);
    expect(onChange).toHaveBeenLastCalledWith("09:20");
  });

  test("고른 시·분만 굵게", () => {
    render(<TimeWheelPicker value="03:20" onChange={() => {}} />);
    const fam = (t: string, i = 0) => StyleSheet.flatten(screen.getAllByText(t)[i].props.style).fontFamily;
    expect(fam("03")).toBe(FONT_FAMILY.bold);
    expect(fam("04")).not.toBe(FONT_FAMILY.bold);
    // "20"은 시 목록(20시)·분 목록 둘 다 있을 수 있음 — 분 휠의 것만 굵게
    const twenties = screen.getAllByText("20").map((n) => StyleSheet.flatten(n.props.style).fontFamily);
    expect(twenties).toContain(FONT_FAMILY.bold);
  });

  test("칸 높이 44 — getItemLayout·snapToInterval·위아래 여백 두 칸", () => {
    render(<TimeWheelPicker value="00:00" onChange={() => {}} />);
    const [h, m] = lists();
    expect(h.props.getItemLayout(null, 5)).toEqual({ length: ITEM, offset: 5 * ITEM, index: 5 });
    expect(m.props.snapToInterval).toBe(ITEM);
    expect(h.props.contentContainerStyle).toEqual({ paddingVertical: ITEM * 2 });
    expect(h.props.decelerationRate).toBe("fast");
  });
});
