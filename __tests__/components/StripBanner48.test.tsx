// 띠배너(components/StripBanner) — 가짜 타이머로: 0개 null, 쪽 번호·4초 넘김·끝에서 처음, 손가락 닿으면 멈춤,
// 넘긴 위치로 번호, 항목 바뀌면 첫 장, 앱 백그라운드면 멈춤, 광고 딱지, 자리(Slot)의 서버/상수 고르기·핫페퍼 거르기·이동.
// 2026-12-25 오토파일럿(tests-screens-48)
import React from "react";
import { AppState, Linking } from "react-native";
import { render, fireEvent, screen, act } from "@testing-library/react-native";
import { StripBanner, StripBannerSlot } from "@/components/StripBanner";
import type { StripBannerItem } from "@/constants/stripBanners";

const mockNavigate = jest.fn();
jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }) }));
let mockRemote: StripBannerItem[] | null = null;
jest.mock("@/hooks/useCachedQuery", () => ({ useCachedQuery: () => ({ data: mockRemote }) }));
jest.mock("@/services/stripBanners", () => ({
  fetchStripBanners: jest.fn(),
  pickStripBanners: (r: StripBannerItem[] | null, f: StripBannerItem[]) => (r && r.length ? r : f),
}));
jest.mock("@/constants/stripBanners", () => {
  const actual = jest.requireActual("@/constants/stripBanners");
  return { ...actual, stripBannersFor: () => [{ id: "fb", kind: "content", title: "앱 상수 띠", target: { tab: "홈" } }] };
});

const item = (id: string, over: Partial<StripBannerItem> = {}): StripBannerItem => ({ id, kind: "content", title: `띠 ${id}`, target: { tab: "홈" }, ...over });
const three = [item("a"), item("b"), item("c")];

// 손가락 이벤트를 받는 바깥 View(카운터 글자에서 위로 올라가며 찾음)
const wrapOf = () => {
  let n: any = screen.getByText(/^\d+\/\d+$/);
  while (n && !n.props.onTouchStart) n = n.parent;
  return n;
};

beforeEach(() => {
  jest.useFakeTimers();
  mockNavigate.mockClear();
  mockRemote = null;
});
afterEach(() => jest.useRealTimers());

describe("StripBanner", () => {
  test("항목이 없으면 아무것도 안 그림", () => {
    render(<StripBanner items={[]} onPressItem={jest.fn()} />);
    expect(screen.toJSON()).toBeNull();
  });

  test("한 장이면 쪽 번호 없음, 시간이 지나도 그대로", () => {
    render(<StripBanner items={[item("a", { subtitle: "설명" })]} onPressItem={jest.fn()} />);
    expect(screen.getByText("띠 a")).toBeTruthy();
    expect(screen.getByText("설명")).toBeTruthy();
    act(() => jest.advanceTimersByTime(20000));
    expect(screen.queryByText(/^\d+\/\d+$/)).toBeNull();
  });

  test("4초마다 다음 장, 끝에서 처음으로", () => {
    render(<StripBanner items={three} onPressItem={jest.fn()} />);
    expect(screen.getByText("1/3")).toBeTruthy();
    act(() => jest.advanceTimersByTime(3999));
    expect(screen.getByText("1/3")).toBeTruthy();
    act(() => jest.advanceTimersByTime(1));
    expect(screen.getByText("2/3")).toBeTruthy();
    act(() => jest.advanceTimersByTime(8000));
    expect(screen.getByText("1/3")).toBeTruthy();
  });

  test("interval을 주면 그 간격", () => {
    render(<StripBanner items={three} onPressItem={jest.fn()} interval={1000} />);
    act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByText("2/3")).toBeTruthy();
  });

  test("손가락이 닿아 있으면 멈추고, 떼면 다시 넘김", () => {
    render(<StripBanner items={three} onPressItem={jest.fn()} />);
    fireEvent(wrapOf(), "touchStart");
    act(() => jest.advanceTimersByTime(12000));
    expect(screen.getByText("1/3")).toBeTruthy();
    fireEvent(wrapOf(), "touchEnd");
    act(() => jest.advanceTimersByTime(4000));
    expect(screen.getByText("2/3")).toBeTruthy();
  });

  test("손으로 넘긴 뒤 멈춘 위치로 번호(폭 기준, 끝을 넘으면 마지막)", () => {
    render(<StripBanner items={three} onPressItem={jest.fn()} />);
    fireEvent(wrapOf(), "layout", { nativeEvent: { layout: { width: 300, height: 72 } } });
    const list = screen.UNSAFE_getByType(require("react-native").FlatList);
    fireEvent(list, "momentumScrollEnd", { nativeEvent: { contentOffset: { x: 310, y: 0 } } });
    expect(screen.getByText("2/3")).toBeTruthy();
    fireEvent(list, "momentumScrollEnd", { nativeEvent: { contentOffset: { x: 99999, y: 0 } } });
    expect(screen.getByText("3/3")).toBeTruthy();
    fireEvent(list, "momentumScrollEnd", { nativeEvent: { contentOffset: { x: -500, y: 0 } } });
    expect(screen.getByText("1/3")).toBeTruthy();
  });

  test("항목(id 묶음)이 바뀌면 첫 장으로, 개수도 새로", () => {
    const { rerender } = render(<StripBanner items={three} onPressItem={jest.fn()} />);
    act(() => jest.advanceTimersByTime(8000));
    expect(screen.getByText("3/3")).toBeTruthy();
    rerender(<StripBanner items={[item("x"), item("y")]} onPressItem={jest.fn()} />);
    expect(screen.getByText("1/2")).toBeTruthy();
  });

  test("앱이 백그라운드로 가면 넘김 멈춤, 돌아오면 다시", () => {
    const listeners: ((s: string) => void)[] = [];
    const spy = jest.spyOn(AppState, "addEventListener").mockImplementation(((_: string, cb: (s: string) => void) => {
      listeners.push(cb);
      return { remove: jest.fn() };
    }) as any);
    render(<StripBanner items={three} onPressItem={jest.fn()} />);
    act(() => listeners.forEach((cb) => cb("background")));
    act(() => jest.advanceTimersByTime(12000));
    expect(screen.getByText("1/3")).toBeTruthy();
    act(() => listeners.forEach((cb) => cb("active")));
    act(() => jest.advanceTimersByTime(4000));
    expect(screen.getByText("2/3")).toBeTruthy();
    spy.mockRestore();
  });

  test("광고는 '광고' 딱지·접근성 이름 '광고, 제목', 누르면 그 항목", () => {
    const onPressItem = jest.fn();
    const ad = item("ad", { kind: "ad", title: "환전 특가", target: { url: "https://ad.test" } });
    render(<StripBanner items={[ad, item("b")]} onPressItem={onPressItem} />);
    expect(screen.getByText("광고")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("광고, 환전 특가"));
    expect(onPressItem).toHaveBeenCalledWith(ad);
    expect(screen.getByLabelText("띠 b")).toBeTruthy();
  });
});

describe("StripBannerSlot", () => {
  test("서버 띠가 없으면 앱 상수 띠", () => {
    render(<StripBannerSlot placement="explore" />);
    expect(screen.getByText("앱 상수 띠")).toBeTruthy();
  });

  test("홈(핫페퍼 자리)이면 서버의 음식점·카페 광고를 빼고, 둘러보기는 그대로", () => {
    mockRemote = [item("food", { kind: "ad", title: "라멘 광고", adCategory: "restaurant" }), item("hotel", { kind: "ad", title: "호텔 광고", adCategory: "hotel" })];
    const { unmount } = render(<StripBannerSlot placement="home" />);
    expect(screen.queryByText("라멘 광고")).toBeNull();
    expect(screen.getByText("호텔 광고")).toBeTruthy();
    unmount();
    render(<StripBannerSlot placement="explore" />);
    expect(screen.getByText("라멘 광고")).toBeTruthy();
  });

  test("누르면 주소는 Linking, 탭+화면은 initial:false로, 탭만이면 탭 이름만", () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true as any);
    mockRemote = [
      item("u", { title: "바깥", target: { url: "https://x.test" } }),
      item("s", { title: "화면", target: { tab: "일정", screen: "SchedulingScreen", params: { from: "home" } } }),
      item("t", { title: "탭만", target: { tab: "니루톡" as any } }),
    ];
    render(<StripBannerSlot placement="talk" />);
    fireEvent.press(screen.getByLabelText("바깥"));
    expect(open).toHaveBeenCalledWith("https://x.test");
    expect(mockNavigate).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText("화면"));
    expect(mockNavigate).toHaveBeenCalledWith("일정", { screen: "SchedulingScreen", params: { from: "home" }, initial: false });
    fireEvent.press(screen.getByLabelText("탭만"));
    expect(mockNavigate).toHaveBeenLastCalledWith("니루톡");
    open.mockRestore();
  });

  test("주소 열기가 실패해도 던지지 않음", async () => {
    const open = jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("no app"));
    mockRemote = [item("u", { title: "바깥", target: { url: "bad://x" } })];
    render(<StripBannerSlot placement="talk" />);
    fireEvent.press(screen.getByLabelText("바깥"));
    await act(async () => {});
    expect(open).toHaveBeenCalled();
    open.mockRestore();
  });
});
