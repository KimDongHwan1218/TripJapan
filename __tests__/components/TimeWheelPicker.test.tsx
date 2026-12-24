// 21차 — 일정 시간 휠(TimeWheelPicker): 시 24칸·분 10분 단위, 멈춘 위치(44px 한 칸)로 값 바꾸기.
// 지켜야 할 과거 버그: 저장된 09:15처럼 10분 사이 값이면 휠은 00, 값은 15로 화면과 값이 달랐음(2026-12-03) → 그 값을 목록에 끼워 넣음.
// 경계: 첫·끝 칸, 범위 밖 멈춤 위치(지금은 undefined가 들어감 — 관찰, 재현 어려워 앱 코드는 안 고침).
// 2026-12-24 오토파일럿(tests-screens-21). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { FlatList } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";
import TimeWheelPicker from "@/screens/schedules/components/TimeWheelPicker";

const ITEM = 44;
const stop = (list: unknown, y: number) =>
  fireEvent(list as never, "momentumScrollEnd", { nativeEvent: { contentOffset: { x: 0, y } } });
const lists = () => screen.UNSAFE_getAllByType(FlatList);

describe("TimeWheelPicker", () => {
  test("시 00~23, 분 00~50 10분 단위", () => {
    render(<TimeWheelPicker value="10:30" onChange={() => {}} />);
    const [h, m] = lists();
    expect(h.props.data).toHaveLength(24);
    expect(h.props.data[0]).toBe("00");
    expect(h.props.data[23]).toBe("23");
    expect(m.props.data).toEqual(["00", "10", "20", "30", "40", "50"]);
  });

  test("시 휠을 3칸째에서 멈추면 03:분 그대로, 분 휠 4칸째면 시:40", () => {
    const onChange = jest.fn();
    render(<TimeWheelPicker value="10:30" onChange={onChange} />);
    const [h, m] = lists();
    stop(h, 3 * ITEM);
    stop(m, 4 * ITEM + 10); // 반 칸 안쪽은 반올림
    expect(onChange.mock.calls).toEqual([["03:30"], ["10:40"]]);
  });

  test("저장값이 09:15(사이 값)면 분 목록에 15를 끼워 정렬하고, 그 칸에서 멈추면 그대로", () => {
    const onChange = jest.fn();
    render(<TimeWheelPicker value="09:15" onChange={onChange} />);
    const m = lists()[1];
    expect(m.props.data).toEqual(["00", "10", "15", "20", "30", "40", "50"]);
    stop(m, 2 * ITEM);
    expect(onChange).toHaveBeenLastCalledWith("09:15");
  });

  test("분이 숫자 두 자리가 아니면(깨진 값) 끼워 넣지 않음", () => {
    render(<TimeWheelPicker value="09:5" onChange={() => {}} />);
    expect(lists()[1].props.data).toEqual(["00", "10", "20", "30", "40", "50"]);
  });

  test("첫 칸(0)·끝 칸(스크롤 최대 = (개수-1)×44)에서 멈추면 00·23·50", () => {
    const onChange = jest.fn();
    render(<TimeWheelPicker value="10:30" onChange={onChange} />);
    const [h, m] = lists();
    stop(h, 0);
    stop(h, 23 * ITEM);
    stop(m, 5 * ITEM);
    expect(onChange.mock.calls).toEqual([["00:30"], ["23:30"], ["10:50"]]);
  });

  // 관찰(앱 코드 안 고침): 범위 밖 위치(-30, 끝 너머)로 멈춤 이벤트가 오면 "undefined:30"이 그대로 onChange로 감.
  // 실제 스크롤은 위아래 여백(2칸) 덕에 0~(개수-1)×44 안에서 끝나 재현은 어려움 — 지금 동작을 고정해 두고 보고만.
  test("범위 밖 위치에서 멈춤 이벤트가 오면 지금은 undefined가 들어감(관찰용 고정)", () => {
    const onChange = jest.fn();
    render(<TimeWheelPicker value="10:30" onChange={onChange} />);
    stop(lists()[0], -30);
    expect(onChange).toHaveBeenLastCalledWith("undefined:30");
  });

  test("고른 시·분이 굵게(활성 글자) — 두 휠 모두", () => {
    render(<TimeWheelPicker value="07:20" onChange={() => {}} />);
    const bold = (t: string) =>
      screen.getAllByText(t).some((n) => [n.props.style].flat(3).some((s: { fontWeight?: string } | undefined) => s?.fontWeight === "700"));
    expect(bold("07")).toBe(true);
    expect(bold("20")).toBe(true);
  });
});
