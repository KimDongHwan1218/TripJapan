// 화면 테스트 84차 — 일정 끌어서 순서 바꾸기 목록(SortableScheduleList): 줄 번호·시간(00:00 숨김)·이동 구간 줄,
// 빈 목록 안내, ⋯(onMore) / 삭제(확인 창 → onDelete), 끌기(PanResponder 설정을 가로채 grant → move → release 직접 호출)
// → 미리보기 순서·유령 줄·onReorder, 같은 자리면 호출 없음, terminate면 원래대로, schedules prop이 바뀌면 다시 그림
import React from "react";
jest.mock("@expo/vector-icons", () => {
  const { Text } = jest.requireActual("react-native");
  const Icon = ({ name }: { name: string }) => <Text>{`icon:${name}`}</Text>;
  return new Proxy({}, { get: () => Icon });
});
import { Alert, PanResponder } from "react-native";
import { render, screen, fireEvent, act } from "@testing-library/react-native";
import SortableScheduleList from "@/screens/schedules/components/SortableScheduleList";
import type { Schedule } from "@/contexts/TripContext";

const mk = (id: number, activity: string, extra: Partial<Schedule> = {}): Schedule => ({
  id, trip_day_id: 1, activity, notes: null, time: "00:00:00", place_name: activity,
  latitude: null, longitude: null, place_id: null, ...extra,
});
const A = mk(1, "오사카성", { time: "09:30:00" });
const B = mk(2, "도톤보리", { notes: "저녁 먹기" });
const C = mk(3, "우메다");
const list = [A, B, C];
const segs = [{ duration: "도보 5분", distance: "400m" }, { duration: "지하철 12분", distance: "3.2km" }] as any[];

// 줄마다 만든 PanResponder 설정(렌더마다 새로 만듦) — 마지막 렌더 기준 itemId → 설정
let cfgs: Record<number, any> = {};
let createSpy: jest.SpyInstance;
const origCreate = PanResponder.create;
beforeEach(() => {
  jest.clearAllMocks();
  cfgs = {};
  let order: any[] = [];
  createSpy = jest.spyOn(PanResponder, "create").mockImplementation((c: any) => {
    order.push(c);
    return origCreate(c);
  });
  // 렌더 순서와 줄 id를 맞추려고, 렌더 뒤에 화면의 줄 이름 순서로 매핑
  (global as any).__mapCfgs = (ids: number[]) => {
    const last = order.slice(-ids.length);
    ids.forEach((id, i) => (cfgs[id] = last[i]));
    order = [];
  };
});
afterEach(() => createSpy.mockRestore());
const mapCfgs = (ids: number[]) => (global as any).__mapCfgs(ids);
const names = () => screen.queryAllByText(/^(오사카성|도톤보리|우메다)$/).map((n) => n.props.children);
const ev = (pageY: number) => ({ nativeEvent: { pageY } });

describe("그리기", () => {
  test("줄 번호 1·2·3과 장소 이름", () => {
    render(<SortableScheduleList schedules={list} onReorder={jest.fn()} onDelete={jest.fn()} />);
    expect(names()).toEqual(["오사카성", "도톤보리", "우메다"]);
    ["1", "2", "3"].forEach((n) => expect(screen.getByText(n)).toBeTruthy());
  });

  test("시간: 09:30만 보이고 00:00은 숨김", () => {
    render(<SortableScheduleList schedules={list} onReorder={jest.fn()} onDelete={jest.fn()} />);
    expect(screen.getByText("09:30")).toBeTruthy();
    expect(screen.queryByText("00:00")).toBeNull();
  });

  test("이동 구간 줄: 줄 사이에만(마지막 뒤엔 없음)", () => {
    render(<SortableScheduleList schedules={list} segments={[...segs, { duration: "x", distance: "y" } as any]} onReorder={jest.fn()} onDelete={jest.fn()} />);
    expect(screen.getByText("도보 5분 · 400m")).toBeTruthy();
    expect(screen.getByText("지하철 12분 · 3.2km")).toBeTruthy();
    expect(screen.queryByText("x · y")).toBeNull();
  });

  test("구간 값이 없는(undefined) 자리는 줄을 그리지 않음", () => {
    render(<SortableScheduleList schedules={list} segments={[undefined, segs[1]]} onReorder={jest.fn()} onDelete={jest.fn()} />);
    expect(screen.queryByText("도보 5분 · 400m")).toBeNull();
    expect(screen.getByText("지하철 12분 · 3.2km")).toBeTruthy();
  });

  test("빈 목록 → 안내 문구", () => {
    render(<SortableScheduleList schedules={[]} onReorder={jest.fn()} onDelete={jest.fn()} />);
    expect(screen.getByText("일정이 없어요. 지도에서 장소를 추가해 보세요.")).toBeTruthy();
  });

  test("일정이 있으면 빈 안내 없음", () => {
    render(<SortableScheduleList schedules={[A]} onReorder={jest.fn()} onDelete={jest.fn()} />);
    expect(screen.queryByText("일정이 없어요. 지도에서 장소를 추가해 보세요.")).toBeNull();
  });

  test("schedules prop이 바뀌면 새 목록으로 다시 그림", () => {
    const { rerender } = render(<SortableScheduleList schedules={list} onReorder={jest.fn()} onDelete={jest.fn()} />);
    rerender(<SortableScheduleList schedules={[C, A]} onReorder={jest.fn()} onDelete={jest.fn()} />);
    expect(names()).toEqual(["우메다", "오사카성"]);
  });
});

describe("⋯ / 삭제", () => {
  test("onMore가 있으면 '⋯ 편집' 버튼 → onMore(그 일정), 삭제 글자는 없음", () => {
    const onMore = jest.fn();
    render(<SortableScheduleList schedules={list} onReorder={jest.fn()} onDelete={jest.fn()} onMore={onMore} />);
    fireEvent.press(screen.getByLabelText("도톤보리 편집"));
    expect(onMore).toHaveBeenCalledWith(B);
    expect(screen.queryByText("삭제")).toBeNull();
  });

  test("onMore가 없으면 '삭제' → 확인 창(취소·삭제)", () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    render(<SortableScheduleList schedules={list} onReorder={jest.fn()} onDelete={jest.fn()} />);
    fireEvent.press(screen.getAllByText("삭제")[1]);
    expect(alert).toHaveBeenCalledWith("일정을 삭제할까요?", "", expect.any(Array));
    const btns = alert.mock.calls[0][2]!;
    expect(btns.map((b) => b.text)).toEqual(["취소", "삭제"]);
    alert.mockRestore();
  });

  test("확인 창의 '삭제' → onDelete(id), '취소'는 아무것도 안 함", () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const onDelete = jest.fn();
    render(<SortableScheduleList schedules={list} onReorder={jest.fn()} onDelete={onDelete} />);
    fireEvent.press(screen.getAllByText("삭제")[2]);
    const btns = alert.mock.calls[0][2]!;
    btns[0].onPress?.();
    expect(onDelete).not.toHaveBeenCalled();
    btns[1].onPress?.();
    expect(onDelete).toHaveBeenCalledWith(3);
    alert.mockRestore();
  });
});

describe("끌어서 순서 바꾸기", () => {
  // 줄 높이 72 → 가운데 y: 36, 108, 180 (onLayout이 없으면 index × 72)
  const setup = (onReorder = jest.fn(), props: any = {}) => {
    render(<SortableScheduleList schedules={list} onReorder={onReorder} onDelete={jest.fn()} {...props} />);
    mapCfgs([1, 2, 3]);
    return onReorder;
  };

  test("줄마다 PanResponder — 시작·이동 응답을 받음", () => {
    setup();
    expect(cfgs[1].onStartShouldSetPanResponder()).toBe(true);
    expect(cfgs[1].onMoveShouldSetPanResponder()).toBe(true);
  });

  test("잡으면 유령 줄(같은 이름 하나 더)이 생김", () => {
    setup();
    act(() => cfgs[1].onPanResponderGrant());
    expect(screen.getAllByText("오사카성")).toHaveLength(2);
  });

  test("첫 줄을 맨 아래로 끌면 미리보기 순서가 바뀌고, 놓으면 onReorder(새 순서)", () => {
    const onReorder = setup();
    const cfg = cfgs[1];
    act(() => cfg.onPanResponderGrant());
    act(() => cfg.onPanResponderMove(ev(185)));
    // 미리보기: 유령 줄 + 바뀐 순서
    expect(names().slice(0, 3)).toEqual(["도톤보리", "우메다", "오사카성"]);
    act(() => cfg.onPanResponderRelease());
    expect(onReorder).toHaveBeenCalledWith([B, C, A]);
    expect(names()).toEqual(["도톤보리", "우메다", "오사카성"]);
  });

  test("마지막 줄을 맨 위로", () => {
    const onReorder = setup();
    act(() => cfgs[3].onPanResponderGrant());
    act(() => cfgs[3].onPanResponderMove(ev(10)));
    act(() => cfgs[3].onPanResponderRelease());
    expect(onReorder).toHaveBeenCalledWith([C, A, B]);
  });

  test("가운데로 끌기(가장 가까운 줄 = 2번째)", () => {
    const onReorder = setup();
    act(() => cfgs[1].onPanResponderGrant());
    act(() => cfgs[1].onPanResponderMove(ev(110)));
    act(() => cfgs[1].onPanResponderRelease());
    expect(onReorder).toHaveBeenCalledWith([B, A, C]);
  });

  test("제자리에서 놓으면 onReorder 안 부름, 유령 줄 사라짐", () => {
    const onReorder = setup();
    act(() => cfgs[2].onPanResponderGrant());
    act(() => cfgs[2].onPanResponderMove(ev(100)));
    act(() => cfgs[2].onPanResponderRelease());
    expect(onReorder).not.toHaveBeenCalled();
    expect(screen.getAllByText("도톤보리")).toHaveLength(1);
  });

  test("끄는 동안 구간 글자는 숨김(opacity 0), 놓으면 다시 보임", () => {
    setup(jest.fn(), { segments: segs });
    const opacityOf = () => {
      const t = screen.getByText("도보 5분 · 400m");
      const flat = [t.props.style].flat(Infinity).filter(Boolean);
      return flat.reduce((o: any, s: any) => (s.opacity !== undefined ? s.opacity : o), undefined);
    };
    expect(opacityOf()).toBeUndefined();
    act(() => cfgs[1].onPanResponderGrant());
    expect(opacityOf()).toBe(0);
    act(() => cfgs[1].onPanResponderRelease());
    expect(opacityOf()).toBeUndefined();
  });

  test("terminate(다른 제스처가 가져감) → 순서 그대로, onReorder 없음", () => {
    const onReorder = setup();
    act(() => cfgs[1].onPanResponderGrant());
    act(() => cfgs[1].onPanResponderMove(ev(185)));
    act(() => cfgs[1].onPanResponderTerminate());
    expect(onReorder).not.toHaveBeenCalled();
    expect(names()).toEqual(["오사카성", "도톤보리", "우메다"]);
  });

  test("잡지 않고 move/release만 오면 무시", () => {
    const onReorder = setup();
    act(() => cfgs[1].onPanResponderMove(ev(185)));
    act(() => cfgs[1].onPanResponderRelease());
    expect(onReorder).not.toHaveBeenCalled();
  });

  test("유령 줄 부제목: 메모(한글)가 있으면 메모", () => {
    setup();
    act(() => cfgs[2].onPanResponderGrant());
    expect(screen.getByText("저녁 먹기")).toBeTruthy();
  });

  test("일본어 메모·장소명은 유령 줄 부제목에 안 보임", () => {
    const J = mk(9, "신사", { notes: "伏見稲荷大社", place_name: "伏見稲荷" });
    render(<SortableScheduleList schedules={[J, A]} onReorder={jest.fn()} onDelete={jest.fn()} />);
    mapCfgs([9, 1]);
    act(() => cfgs[9].onPanResponderGrant());
    expect(screen.queryByText("伏見稲荷大社")).toBeNull();
    expect(screen.queryByText("伏見稲荷")).toBeNull();
  });

  test("onLayout으로 받은 실제 줄 위치를 씀(구간 줄 때문에 어긋나도 맞는 자리)", () => {
    const onReorder = setup(jest.fn(), { segments: segs });
    // 실제 y: 0, 112, 224(구간 줄 40씩) → 줄 가운데 36·148·260, 손가락 200은 2번째(148)에 더 가까움
    const rows = screen.UNSAFE_root.findAll((n: any) => typeof n.type === "string" && n.props.onLayout && n.props.style && [n.props.style].flat().some((s: any) => s?.height === 72));
    const ys = [0, 112, 224];
    rows.slice(0, 3).forEach((r: any, i: number) => act(() => r.props.onLayout({ nativeEvent: { layout: { y: ys[i] } } })));
    act(() => cfgs[1].onPanResponderGrant());
    act(() => cfgs[1].onPanResponderMove(ev(200)));
    act(() => cfgs[1].onPanResponderRelease());
    // index × 72 계산이었다면 200은 3번째(180)에 가까워 [B, C, A]가 됐을 것
    expect(onReorder).toHaveBeenCalledWith([B, A, C]);
  });
});
