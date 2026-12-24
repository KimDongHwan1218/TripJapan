// 띠배너(components/StripBanner) — 쪽 번호·누름·광고 딱지·자동 넘김·핫페퍼 옆 음식점 광고 거르기(2026-12-24, 사용자 #284)
import React from "react";
import { AppState } from "react-native";
import { NavigationContext } from "@react-navigation/native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { StripBanner } from "@/components/StripBanner";
import { filterStripBanners, stripBannersFor, type StripBannerItem } from "@/constants/stripBanners";

const items: StripBannerItem[] = [
  { id: "a", kind: "content", title: "애니 성지순례 특집", subtitle: "작품 속 그 장소", icon: "film-outline", target: { tab: "검색", screen: "AnimePilgrimageList" } },
  { id: "b", kind: "notice", title: "니루 공지사항", target: { tab: "설정", screen: "NoticeScreen" } },
  { id: "c", kind: "ad", adCategory: "restaurant", title: "라멘집 쿠폰", target: { url: "https://example.com" } },
];

describe("StripBanner", () => {
  afterEach(() => jest.useRealTimers());

  it("쪽 번호 1/N과 제목·설명을 보여 줌", () => {
    render(<StripBanner items={items} onPressItem={jest.fn()} />);
    expect(screen.getByText("1/3")).toBeTruthy();
    expect(screen.getByText("애니 성지순례 특집")).toBeTruthy();
    expect(screen.getByText("작품 속 그 장소")).toBeTruthy();
  });

  it("누르면 그 항목으로 콜백", () => {
    const onPressItem = jest.fn();
    render(<StripBanner items={items} onPressItem={onPressItem} />);
    fireEvent.press(screen.getByText("니루 공지사항"));
    expect(onPressItem).toHaveBeenCalledWith(items[1]);
  });

  it("광고 항목에만 '광고' 딱지", () => {
    render(<StripBanner items={items} onPressItem={jest.fn()} />);
    expect(screen.getAllByText("광고")).toHaveLength(1);
  });

  it("4초마다 다음 장, 끝에서 처음으로", () => {
    jest.useFakeTimers();
    render(<StripBanner items={items} onPressItem={jest.fn()} interval={4000} />);
    act(() => jest.advanceTimersByTime(4000));
    expect(screen.getByText("2/3")).toBeTruthy();
    act(() => jest.advanceTimersByTime(8000));
    expect(screen.getByText("1/3")).toBeTruthy();
  });

  it("다른 탭으로 가면(blur) 멈추고, 돌아오면(focus) 다시 넘김", () => {
    jest.useFakeTimers();
    const listeners: Record<string, () => void> = {};
    const nav = {
      isFocused: () => true,
      addListener: (e: string, cb: () => void) => {
        listeners[e] = cb;
        return () => delete listeners[e];
      },
    };
    render(
      <NavigationContext.Provider value={nav as never}>
        <StripBanner items={items} onPressItem={jest.fn()} interval={4000} />
      </NavigationContext.Provider>,
    );
    act(() => listeners.blur());
    act(() => jest.advanceTimersByTime(12000));
    expect(screen.getByText("1/3")).toBeTruthy();
    act(() => listeners.focus());
    act(() => jest.advanceTimersByTime(4000));
    expect(screen.getByText("2/3")).toBeTruthy();
  });

  it("앱이 백그라운드면 멈춤", () => {
    jest.useFakeTimers();
    let onChange: (s: string) => void = () => {};
    const spy = jest.spyOn(AppState, "addEventListener").mockImplementation(((_: string, cb: (s: string) => void) => {
      onChange = cb;
      return { remove: jest.fn() };
    }) as never);
    render(<StripBanner items={items} onPressItem={jest.fn()} interval={4000} />);
    act(() => onChange("background"));
    act(() => jest.advanceTimersByTime(12000));
    expect(screen.getByText("1/3")).toBeTruthy();
    act(() => onChange("active"));
    act(() => jest.advanceTimersByTime(4000));
    expect(screen.getByText("2/3")).toBeTruthy();
    spy.mockRestore();
  });

  it("항목이 바뀌면 첫 장으로 — 줄어도 '3/2' 같은 번호가 안 나옴", () => {
    jest.useFakeTimers();
    const view = render(<StripBanner items={items} onPressItem={jest.fn()} interval={4000} />);
    act(() => jest.advanceTimersByTime(8000));
    expect(screen.getByText("3/3")).toBeTruthy();
    view.rerender(<StripBanner items={items.slice(0, 2)} onPressItem={jest.fn()} interval={4000} />);
    expect(screen.getByText("1/2")).toBeTruthy();
  });

  it("한 장뿐이면 쪽 번호를 숨김", () => {
    render(<StripBanner items={items.slice(0, 1)} onPressItem={jest.fn()} />);
    expect(screen.queryByText("1/1")).toBeNull();
  });
});

describe("filterStripBanners", () => {
  it("핫페퍼 사진 옆이면 음식점·카페 광고만 뺌", () => {
    expect(filterStripBanners(items, { nearHotpepper: true }).map((i) => i.id)).toEqual(["a", "b"]);
    expect(filterStripBanners(items).map((i) => i.id)).toEqual(["a", "b", "c"]);
  });

  it("자리마다 우리 콘텐츠만(광고 없음)", () => {
    for (const p of ["home", "explore", "talk"] as const) {
      expect(stripBannersFor(p, new Date(2026, 11, 24)).some((i) => i.kind === "ad")).toBe(false);
    }
  });
});
