// 둘러보기 "최근 본 곳" 가로 줄 — 빈 상태(아무것도 안 그림), 누르면 onOpen·지우기, 일본어 이름 거르기.
// 2026-12-25 오토파일럿 디자인 다듬기. 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import RecentPlaces from "@/screens/search/components/RecentPlaces";

const mockClear = jest.fn();
let mockRecent: any[] = [];
jest.mock("@/hooks/useRecentPlaces", () => ({
  useRecentPlaces: () => ({ recent: mockRecent, clear: mockClear }),
}));

beforeEach(() => {
  mockClear.mockReset();
  mockRecent = [];
});

test("본 곳이 없으면 구역 자체를 그리지 않는다", () => {
  render(<RecentPlaces onOpen={jest.fn()} />);
  expect(screen.queryByText("최근 본 곳")).toBeNull();
});

test("장소를 누르면 onOpen, 지우기를 누르면 clear", () => {
  const onOpen = jest.fn();
  mockRecent = [{ placeId: 1, name: "센소지", category: "관광" }];
  render(<RecentPlaces onOpen={onOpen} />);
  expect(screen.getByText("최근 본 곳")).toBeTruthy();
  fireEvent.press(screen.getByLabelText("센소지 다시 보기"));
  expect(onOpen).toHaveBeenCalledWith(mockRecent[0]);
  fireEvent.press(screen.getByText("지우기"));
  expect(mockClear).toHaveBeenCalled();
});

test("일본어 이름은 보이지 않고 대체 문구로, 목록 접근성 이름에 개수", () => {
  mockRecent = [
    { placeId: 2, name: "浅草寺" },
    { placeId: 3, name: "도쿄타워", source: "youtuber" },
  ];
  render(<RecentPlaces onOpen={jest.fn()} />);
  expect(screen.queryByText("浅草寺")).toBeNull();
  expect(screen.getByText("이름 없는 장소")).toBeTruthy();
  expect(screen.getByLabelText("이름 없는 장소 다시 보기")).toBeTruthy();
  expect(screen.getByLabelText("최근 본 곳 2곳")).toBeTruthy();
});
