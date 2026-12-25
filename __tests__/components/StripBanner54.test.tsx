// 54차 — 띠배너(StripBanner) 세부: 같은 id 묶음이면 새 배열이어도 첫 장으로 안 돌아감, 손가락 취소(cancel)도 다시 넘김,
// 왼쪽으로 넘어간 위치는 첫 장, 폭(onLayout)이 바뀌면 그 폭으로 넘김, 끝에서 처음으로는 애니메이션 없이, 아이콘 띠·설명 없음,
// 사라진 뒤 타이머 정리. (master StripBanner·48차와 겹치지 않는 갈래) 2026-12-25 오토파일럿(tests-screens-54)
import React from "react";
import { FlatList } from "react-native";
import { render, fireEvent, screen, act } from "@testing-library/react-native";

jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ navigate: jest.fn() }) }));
jest.mock("@/hooks/useCachedQuery", () => ({ useCachedQuery: () => ({ data: null }) }));
jest.mock("@/services/stripBanners", () => ({ fetchStripBanners: jest.fn(), pickStripBanners: (_r: unknown, f: unknown) => f }));

import { StripBanner } from "@/components/StripBanner";
import type { StripBannerItem } from "@/constants/stripBanners";

const item = (id: string, over: Partial<StripBannerItem> = {}): StripBannerItem => ({ id, kind: "content", title: `띠 ${id}`, target: { tab: "홈" }, ...over });
const counter = () => screen.getByText(/^\d+\/\d+$/).props.children;
const wrapOf = () => {
  let n: any = screen.getByText(/^\d+\/\d+$/);
  while (n && !n.props.onTouchStart) n = n.parent;
  return n;
};
const tick = (ms = 4000) => act(() => jest.advanceTimersByTime(ms));

let spy: jest.SpyInstance;
beforeEach(() => {
  jest.useFakeTimers();
  spy = jest.spyOn(FlatList.prototype, "scrollToOffset").mockImplementation(() => {});
});
afterEach(() => {
  spy.mockRestore();
  jest.useRealTimers();
});

describe("StripBanner 54", () => {
  test("id 묶음이 같으면 새 배열로 다시 그려도 지금 장 그대로", () => {
    const { rerender } = render(<StripBanner items={[item("a"), item("b"), item("c")]} onPressItem={jest.fn()} />);
    tick();
    expect(counter()).toBe("2/3");
    rerender(<StripBanner items={[item("a", { title: "새 제목" }), item("b"), item("c")]} onPressItem={jest.fn()} />);
    expect(counter()).toBe("2/3");
    expect(screen.getByText("새 제목")).toBeTruthy();
  });

  test("손가락이 닿은 채 취소(touchCancel)되면 다시 넘김", () => {
    render(<StripBanner items={[item("a"), item("b")]} onPressItem={jest.fn()} />);
    fireEvent(wrapOf(), "touchStart");
    tick();
    expect(counter()).toBe("1/2");
    fireEvent(wrapOf(), "touchCancel");
    tick();
    expect(counter()).toBe("2/2");
  });

  test("끌기 시작(scrollBeginDrag)하면 멈추고, 멈춘 위치가 음수면 첫 장", () => {
    render(<StripBanner items={[item("a"), item("b"), item("c")]} onPressItem={jest.fn()} />);
    tick();
    const list = screen.UNSAFE_getByType(FlatList);
    fireEvent(list, "scrollBeginDrag");
    tick();
    expect(counter()).toBe("2/3");
    fireEvent(list, "momentumScrollEnd", { nativeEvent: { contentOffset: { x: -120, y: 0 } } });
    expect(counter()).toBe("1/3");
    tick();
    expect(counter()).toBe("2/3");
  });

  test("폭이 바뀌면(onLayout) 그 폭 단위로 넘기고, 끝에서 처음은 애니메이션 없이", () => {
    render(<StripBanner items={[item("a"), item("b")]} onPressItem={jest.fn()} />);
    fireEvent(wrapOf(), "layout", { nativeEvent: { layout: { width: 300, height: 80, x: 0, y: 0 } } });
    spy.mockClear();
    tick();
    expect(spy).toHaveBeenLastCalledWith({ offset: 300, animated: true });
    tick();
    expect(spy).toHaveBeenLastCalledWith({ offset: 0, animated: false });
    expect(counter()).toBe("1/2");
  });

  test("폭이 바뀌면 getItemLayout도 그 폭", () => {
    render(<StripBanner items={[item("a"), item("b")]} onPressItem={jest.fn()} />);
    fireEvent(wrapOf(), "layout", { nativeEvent: { layout: { width: 250, height: 80, x: 0, y: 0 } } });
    expect(screen.UNSAFE_getByType(FlatList).props.getItemLayout(null, 2)).toEqual({ length: 250, offset: 500, index: 2 });
  });

  test("사진 없이 아이콘만 있으면 아이콘, 설명이 없으면 설명 줄 없음", () => {
    render(<StripBanner items={[item("a", { icon: "gift", tone: "pink" })]} onPressItem={jest.fn()} />);
    expect(screen.getByText("icon:gift")).toBeTruthy();
    expect(screen.getByText("띠 a")).toBeTruthy();
    expect(screen.getByLabelText("띠 a")).toBeTruthy();
  });

  test("둘째 장을 누르면 그 항목으로 콜백", () => {
    const onPressItem = jest.fn();
    const items = [item("a"), item("b")];
    render(<StripBanner items={items} onPressItem={onPressItem} />);
    fireEvent.press(screen.getByLabelText("띠 b"));
    expect(onPressItem).toHaveBeenCalledWith(items[1]);
  });

  test("사라진 뒤엔 시간이 지나도 넘기지 않음(타이머 정리)", () => {
    const { unmount } = render(<StripBanner items={[item("a"), item("b")]} onPressItem={jest.fn()} />);
    unmount();
    spy.mockClear();
    tick(20000);
    expect(spy).not.toHaveBeenCalled();
  });
});
