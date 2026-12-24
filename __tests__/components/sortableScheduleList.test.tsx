// 일정 편집의 끌어서 순서 바꾸기 목록(screens/schedules/components/SortableScheduleList) — 다른 테스트에선 늘 목으로 바뀌던 부품.
// 번호·시간("00:00"은 숨김)·이동 구간 줄·빈 목록 문구·⋯ 메뉴/삭제 확인, 그리고 PanResponder 설정을 직접 불러 끌기→놓기 순서 계산.
// 테스트 28차(tests-screens-28). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { Alert, PanResponder } from "react-native";
import { render, screen, fireEvent, act } from "@testing-library/react-native";
import SortableScheduleList from "@/screens/schedules/components/SortableScheduleList";
import type { Schedule } from "@/contexts/TripContext";

const sc = (id: number, activity: string, time = "00:00"): Schedule => ({
  id, trip_day_id: 1, activity, notes: null, time, place_name: "", latitude: null, longitude: null, place_id: null,
});

// PanResponder.create 설정을 panHandlers로 그대로 내보내 View에서 꺼내 씀(제스처 상태 계산 없이 콜백만 부름)
beforeEach(() => {
  jest.spyOn(PanResponder, "create").mockImplementation((cfg: any) => ({ panHandlers: { testCfg: cfg } }) as any);
});
afterEach(() => jest.restoreAllMocks());

const handles = () => screen.UNSAFE_root.findAll((n: any) => typeof n.type === "string" && !!n.props.testCfg).map((n: any) => n.props.testCfg);

const list = [sc(1, "센소지", "09:30:00"), sc(2, "스카이트리"), sc(3, "아키하바라", "15:00")];

it("순서대로 1·2·3 번호와 이름, 시간은 앞 다섯 글자만 · 00:00은 숨김", () => {
  render(<SortableScheduleList schedules={list} onReorder={jest.fn()} onDelete={jest.fn()} />);
  ["센소지", "스카이트리", "아키하바라", "1", "2", "3", "09:30", "15:00"].forEach((t) => expect(screen.getByText(t)).toBeTruthy());
  expect(screen.queryByText("00:00")).toBeNull();
  expect(screen.queryByText("일정이 없어요. 지도에서 장소를 추가해 보세요.")).toBeNull();
});

it("빈 목록이면 안내 문구", () => {
  render(<SortableScheduleList schedules={[]} onReorder={jest.fn()} onDelete={jest.fn()} />);
  expect(screen.getByText("일정이 없어요. 지도에서 장소를 추가해 보세요.")).toBeTruthy();
});

it("이동 구간은 줄 사이에만 — 마지막 줄 뒤 구간과 빈 칸은 그리지 않음", () => {
  const segs: any[] = [{ duration: "도보 5분", distance: "400m" }, undefined, { duration: "도보 9분", distance: "1km" }];
  render(<SortableScheduleList schedules={list} segments={segs} onReorder={jest.fn()} onDelete={jest.fn()} />);
  expect(screen.getByText("도보 5분 · 400m")).toBeTruthy();
  expect(screen.queryByText("도보 9분 · 1km")).toBeNull();
});

it("onMore가 없으면 '삭제' → 확인 창, 삭제를 누르면 그 id로 onDelete", () => {
  const onDelete = jest.fn();
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  render(<SortableScheduleList schedules={list} onReorder={jest.fn()} onDelete={onDelete} />);
  fireEvent.press(screen.getAllByText("삭제")[1]);
  expect(alert).toHaveBeenCalledWith("일정을 삭제할까요?", "", expect.any(Array));
  expect(onDelete).not.toHaveBeenCalled();
  const buttons = alert.mock.calls[0][2] as any[];
  expect(buttons.map((b) => b.text)).toEqual(["취소", "삭제"]);
  buttons[1].onPress();
  expect(onDelete).toHaveBeenCalledWith(2);
});

it("onMore가 있으면 삭제 대신 ⋯ 편집 버튼 하나, 누르면 그 줄 일정", () => {
  const onMore = jest.fn();
  render(<SortableScheduleList schedules={list} onReorder={jest.fn()} onDelete={jest.fn()} onMore={onMore} />);
  expect(screen.queryByText("삭제")).toBeNull();
  fireEvent.press(screen.getByLabelText("아키하바라 편집"));
  expect(onMore).toHaveBeenCalledWith(list[2]);
});

it("끌어서 아래로 놓으면 새 순서로 onReorder 한 번", () => {
  const onReorder = jest.fn();
  render(<SortableScheduleList schedules={list} onReorder={onReorder} onDelete={jest.fn()} />);
  const first = handles()[0];
  act(() => first.onPanResponderGrant());
  // 줄 높이 72 기준 — 세 번째 줄 가운데(72*2+36)
  act(() => handles()[0].onPanResponderMove({ nativeEvent: { pageY: 180 } }));
  act(() => first.onPanResponderRelease());
  expect(onReorder).toHaveBeenCalledTimes(1);
  expect(onReorder.mock.calls[0][0].map((s: Schedule) => s.id)).toEqual([2, 3, 1]);
  // 놓은 뒤 화면 순서도 바뀜
  expect(screen.getAllByText(/센소지|스카이트리|아키하바라/).map((n) => n.props.children)).toEqual(["스카이트리", "아키하바라", "센소지"]);
});

it("끄는 동안 유령 줄이 생기고 번호는 놓일 자리, 놓으면 사라짐", () => {
  render(<SortableScheduleList schedules={list} onReorder={jest.fn()} onDelete={jest.fn()} />);
  const third = handles()[2];
  act(() => third.onPanResponderGrant());
  expect(screen.getAllByText("아키하바라")).toHaveLength(2);
  act(() => third.onPanResponderMove({ nativeEvent: { pageY: 10 } }));
  expect(screen.getAllByText("1").length).toBeGreaterThanOrEqual(2);
  act(() => third.onPanResponderRelease());
  expect(screen.getAllByText("아키하바라")).toHaveLength(1);
});

it("제자리에 놓으면 onReorder를 부르지 않음", () => {
  const onReorder = jest.fn();
  render(<SortableScheduleList schedules={list} onReorder={onReorder} onDelete={jest.fn()} />);
  const second = handles()[1];
  act(() => second.onPanResponderGrant());
  act(() => second.onPanResponderMove({ nativeEvent: { pageY: 72 + 36 } }));
  act(() => second.onPanResponderRelease());
  expect(onReorder).not.toHaveBeenCalled();
});

it("손가락이 맨 아래 밖까지 가도 마지막 자리로 자름", () => {
  const onReorder = jest.fn();
  render(<SortableScheduleList schedules={list} onReorder={onReorder} onDelete={jest.fn()} />);
  const first = handles()[0];
  act(() => first.onPanResponderGrant());
  act(() => first.onPanResponderMove({ nativeEvent: { pageY: 99999 } }));
  act(() => first.onPanResponderRelease());
  expect(onReorder.mock.calls[0][0].map((s: Schedule) => s.id)).toEqual([2, 3, 1]);
});

it("끌기가 취소(terminate)되면 순서를 바꾸지 않고 유령 줄도 없앰", () => {
  const onReorder = jest.fn();
  render(<SortableScheduleList schedules={list} onReorder={onReorder} onDelete={jest.fn()} />);
  const first = handles()[0];
  act(() => first.onPanResponderGrant());
  act(() => first.onPanResponderMove({ nativeEvent: { pageY: 180 } }));
  act(() => first.onPanResponderTerminate());
  act(() => first.onPanResponderRelease());
  expect(onReorder).not.toHaveBeenCalled();
  expect(screen.getAllByText("센소지")).toHaveLength(1);
});

it("부모가 schedules를 바꾸면 새 목록을 그대로 그림", () => {
  const { rerender } = render(<SortableScheduleList schedules={list} onReorder={jest.fn()} onDelete={jest.fn()} />);
  rerender(<SortableScheduleList schedules={[sc(9, "우에노")]} onReorder={jest.fn()} onDelete={jest.fn()} />);
  expect(screen.getByText("우에노")).toBeTruthy();
  expect(screen.queryByText("센소지")).toBeNull();
});
