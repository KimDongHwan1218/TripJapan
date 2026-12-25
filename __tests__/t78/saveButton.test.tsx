// SaveButton — 하트 저장 버튼: 라벨(저장/저장 취소)·아이콘, 누르면 toggleFavorite에 장소 그대로,
// 실패하면 오류 토스트. 2026-12-25 오토파일럿(tests-screens-78)
import React from "react";
import { render, fireEvent, screen, waitFor } from "@testing-library/react-native";
import SaveButton from "@/components/SaveButton";
import type { FavoritePlace } from "@/contexts/FavoritesContext";

const mockFav = { isFavorite: jest.fn(), toggleFavorite: jest.fn() };
const mockToast = { showToast: jest.fn() };
jest.mock("@/contexts/FavoritesContext", () => ({ useFavorites: () => mockFav }));
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => mockToast }));

const place: FavoritePlace = {
  id: 7,
  name: "아주아주긴이름".repeat(30),
  address: "",
  thumbnail_url: "",
  latitude: null,
  longitude: null,
  category: null,
};

beforeEach(() => {
  mockFav.isFavorite.mockReset().mockReturnValue(false);
  mockFav.toggleFavorite.mockReset().mockResolvedValue(undefined);
  mockToast.showToast.mockReset();
});

it("저장 안 한 곳 — '저장' 라벨, 빈 하트", () => {
  render(<SaveButton place={place} />);
  expect(screen.getByLabelText("저장")).toBeTruthy();
  expect(screen.getByText("icon:heart-outline")).toBeTruthy();
});

it("저장한 곳 — '저장 취소' 라벨, 찬 하트", () => {
  mockFav.isFavorite.mockReturnValue(true);
  render(<SaveButton place={place} />);
  expect(screen.getByLabelText("저장 취소")).toBeTruthy();
  expect(screen.getByText("icon:heart")).toBeTruthy();
});

it("isFavorite에 장소 id를 묻는다", () => {
  render(<SaveButton place={place} />);
  expect(mockFav.isFavorite).toHaveBeenCalledWith(7);
});

it("버튼 역할 — 스크린리더가 버튼으로 읽음", () => {
  render(<SaveButton place={place} />);
  expect(screen.getByRole("button").props.accessibilityLabel).toBe("저장");
});

it("누르면 장소 객체 그대로 toggleFavorite(긴 이름도 자르지 않음)", () => {
  render(<SaveButton place={place} />);
  fireEvent.press(screen.getByRole("button"));
  expect(mockFav.toggleFavorite).toHaveBeenCalledWith(place);
  expect(mockToast.showToast).not.toHaveBeenCalled();
});

it("저장 실패면 오류 토스트", async () => {
  mockFav.toggleFavorite.mockRejectedValue(new Error("500"));
  render(<SaveButton place={place} />);
  fireEvent.press(screen.getByRole("button"));
  await waitFor(() => expect(mockToast.showToast).toHaveBeenCalledWith("저장하지 못했어요. 잠시 후 다시 해주세요.", "error"));
});

it("여러 번 누르면 누른 만큼 부른다(가는 중 무시는 Context 몫)", () => {
  render(<SaveButton place={place} />);
  fireEvent.press(screen.getByRole("button"));
  fireEvent.press(screen.getByRole("button"));
  expect(mockFav.toggleFavorite).toHaveBeenCalledTimes(2);
});
