// 둘러보기 지역 고르기(CityPager) — 도시 카드·점 인디케이터·누름 콜백 검사(2026-12-23)
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import CityPager from "@/screens/search/components/CityPager";
import { CITY_META } from "@/constants/cities";

const cities = (["Tokyo", "Osaka", "Fukuoka"] as const).map((k) => ({
  key: k,
  name: CITY_META[k].label.ko,
  image: CITY_META[k].image,
  sub: k === "Osaka" ? "내 여행 · 1.10 – 1.13" : null,
}));

describe("CityPager", () => {
  it("도시 이름과 여행 날짜를 보여 주고, 지금 칸의 점만 선택 상태", () => {
    render(<CityPager cities={cities} index={1} onChange={jest.fn()} onPress={jest.fn()} />);
    expect(screen.getByText("도쿄")).toBeTruthy();
    expect(screen.getByText("오사카")).toBeTruthy();
    expect(screen.getByText("내 여행 · 1.10 – 1.13")).toBeTruthy();
    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(3);
    expect(tabs.map((t) => !!t.props.accessibilityState?.selected)).toEqual([false, true, false]);
  });

  it("점을 누르면 그 칸으로, 카드를 누르면 그 도시로", () => {
    const onChange = jest.fn();
    const onPress = jest.fn();
    render(<CityPager cities={cities} index={0} onChange={onChange} onPress={onPress} />);
    fireEvent.press(screen.getByRole("tab", { name: "후쿠오카" }));
    expect(onChange).toHaveBeenCalledWith(2);
    fireEvent.press(screen.getByLabelText("오사카 둘러보기"));
    expect(onPress).toHaveBeenCalledWith("Osaka");
  });

  it("사진은 지금 칸 앞뒤 2장까지만 그림(16장 한꺼번에 그리지 않게)", () => {
    const many = (Object.keys(CITY_META) as (keyof typeof CITY_META)[]).slice(0, 8).map((k) => ({
      key: k,
      name: CITY_META[k].label.ko,
      image: CITY_META[k].image,
    }));
    const { UNSAFE_getAllByType, rerender } = render(<CityPager cities={many} index={0} onChange={jest.fn()} onPress={jest.fn()} />);
    const { Image } = require("react-native");
    expect(UNSAFE_getAllByType(Image)).toHaveLength(3); // 0,1,2
    rerender(<CityPager cities={many} index={4} onChange={jest.fn()} onPress={jest.fn()} />);
    expect(UNSAFE_getAllByType(Image)).toHaveLength(5); // 2~6
    // 먼 칸도 이름·누름은 그대로
    expect(screen.getByLabelText(`${many[7].name} 둘러보기`)).toBeTruthy();
  });
});
