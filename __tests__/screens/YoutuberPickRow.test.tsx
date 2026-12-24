// 홈 '유튜버 PICK' 가로 줄(view) — 읽는 중·0개면 숨김, 있으면 이름·종류를 그리고 누르면 그 장소로(2026-12-24 오토파일럿)
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import YoutuberPickRow from "@/screens/home/components/sections/YoutuberPickRow";
import type { Place } from "@/screens/search/hooks/usePlaces";

const place = (id: string, name: string, category = "restaurant"): Place => ({
  id,
  name,
  address: "",
  category,
  thumbnail_url: "",
  badges: ["YOUTUBER_PICK"],
  source: "youtuber",
});

describe("YoutuberPickRow", () => {
  it("0개면 줄 전체를 숨김(빈 안내 없음)", () => {
    render(<YoutuberPickRow places={[]} loading={false} onPressPlace={jest.fn()} />);
    expect(screen.queryByText("유튜버 PICK")).toBeNull();
  });

  it("읽는 중에도 숨김", () => {
    render(<YoutuberPickRow places={[place("a", "이치란 라멘")]} loading onPressPlace={jest.fn()} />);
    expect(screen.queryByText("유튜버 PICK")).toBeNull();
  });

  it("장소가 있으면 제목·이름·종류를 그리고, 누르면 그 장소를 넘김", () => {
    const onPress = jest.fn();
    const items = [place("a", "이치란 라멘"), place("b", "센소지", "attraction")];
    render(<YoutuberPickRow places={items} loading={false} onPressPlace={onPress} />);
    expect(screen.getByText("유튜버 PICK")).toBeTruthy();
    expect(screen.getByText("이치란 라멘")).toBeTruthy();
    expect(screen.getByText("센소지")).toBeTruthy();
    expect(screen.getByText("관광")).toBeTruthy();
    expect(screen.queryByLabelText("유튜버 PICK 더 보기")).toBeNull(); // 전체보기 목록이 없어 링크 없음
    fireEvent.press(screen.getByLabelText("센소지"));
    expect(onPress).toHaveBeenCalledWith(items[1]);
  });
});
