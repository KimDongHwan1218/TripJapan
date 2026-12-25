// 홈 '유튜버 PICK' 가로 줄(screens/home/components/sections/YoutuberPickRow) — 읽는 중·0개면 안 그림,
// 한국어 이름 우선, 종류 라벨, 누르면 그 장소. 2026-12-25 오토파일럿(tests-screens-48)
import React from "react";
import { render, fireEvent, screen } from "@testing-library/react-native";
import YoutuberPickRow from "@/screens/home/components/sections/YoutuberPickRow";

jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }) }));

const place = (over: Record<string, unknown> = {}) => ({ id: 1, name: "Ichiran", name_ko: "이치란", category: "restaurant", thumbnail_url: null, ...over }) as any;

test("읽는 중이면 아무것도 안 그림(장소가 있어도)", () => {
  render(<YoutuberPickRow places={[place()]} loading onPressPlace={jest.fn()} />);
  expect(screen.queryByText("유튜버 PICK")).toBeNull();
  expect(screen.toJSON()).toBeNull();
});

test("0개면 아무것도 안 그림", () => {
  render(<YoutuberPickRow places={[]} loading={false} onPressPlace={jest.fn()} />);
  expect(screen.toJSON()).toBeNull();
});

test("제목과 장소 카드 — 한국어 이름, 종류 라벨", () => {
  render(<YoutuberPickRow places={[place(), place({ id: 2, name: "Senso-ji", name_ko: "센소지", category: "attraction" })]} loading={false} onPressPlace={jest.fn()} />);
  expect(screen.getByText("유튜버 PICK")).toBeTruthy();
  expect(screen.getByLabelText("이치란")).toBeTruthy();
  expect(screen.getByLabelText("센소지")).toBeTruthy();
  expect(screen.getByText("맛집")).toBeTruthy();
  expect(screen.getByText("관광")).toBeTruthy();
});

test("name_ko가 비면 원래 이름, 모르는 종류·종류 없음이면 라벨 없음", () => {
  render(
    <YoutuberPickRow
      places={[place({ name_ko: "", category: "hotel" }), place({ id: 3, name: "Bar", name_ko: null, category: null })]}
      loading={false}
      onPressPlace={jest.fn()}
    />,
  );
  expect(screen.getByLabelText("Ichiran")).toBeTruthy();
  expect(screen.getByLabelText("Bar")).toBeTruthy();
  expect(screen.queryByText("맛집")).toBeNull();
});

test("카드를 누르면 그 장소 객체로 onPressPlace", () => {
  const onPressPlace = jest.fn();
  const b = place({ id: 2, name_ko: "센소지" });
  render(<YoutuberPickRow places={[place(), b]} loading={false} onPressPlace={onPressPlace} />);
  fireEvent.press(screen.getByLabelText("센소지"));
  expect(onPressPlace).toHaveBeenCalledWith(b);
});

test("'더 보기' 링크는 없음(전체 목록 화면이 없어서)", () => {
  render(<YoutuberPickRow places={[place()]} loading={false} onPressPlace={jest.fn()} />);
  expect(screen.queryByLabelText("유튜버 PICK 더 보기")).toBeNull();
});
