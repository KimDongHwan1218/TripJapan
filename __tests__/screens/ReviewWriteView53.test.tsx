// 리뷰 쓰기(ReviewWriteScreen) 화면 갈래 — useReviewWrite를 목으로 바꿔 화면만 봄(저장·불러오기는 6차 ReviewWriteScreen.test):
// 장소 이름이 일본어면 '이 장소', 카테고리 라벨(코인락커·관광·모르는 key는 숨김), 별점 말(1~5)·안내, 별 누르면 setRating,
// 고치기 모드 제목·버튼, 별점+공백 아닌 내용일 때만 올리기, 사진 칸 개수·최대면 추가 칸 숨김·빼기, 취소·완료 뒤 goBack.
// 2026-12-25 오토파일럿(tests-screens-53). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import ReviewWriteScreen from "@/screens/home/ReviewWriteScreen";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
let mockParams: Record<string, unknown> = {};
jest.mock("@react-navigation/native", () => ({ useNavigation: () => mockNav, useRoute: () => ({ params: mockParams }) }));

type Hook = {
  isEditMode: boolean;
  rating: number;
  setRating: jest.Mock;
  content: string;
  setContent: jest.Mock;
  images: string[];
  maxImages: number;
  loading: boolean;
  pickImages: jest.Mock;
  removeImage: jest.Mock;
  submit: jest.Mock;
};
let mockHook: Hook;
const mockUseReviewWrite = jest.fn();
jest.mock("@/screens/home/hooks/useReviewWrite", () => ({
  useReviewWrite: (...args: unknown[]) => {
    mockUseReviewWrite(...args);
    return mockHook;
  },
}));

const KANA = /[\u3040-\u30ff]/;
const PLACEHOLDER = "무엇이 좋았는지, 다음 사람이 알면 좋을 것을 적어 주세요";
const mainBtn = () => screen.getByRole("button", { name: /리뷰 올리기|고친 내용 저장/ });
const isDisabled = () => !!mainBtn().props.accessibilityState?.disabled;

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { placeId: 7, placeName: "이치란 라멘", placeCategory: null };
  mockHook = {
    isEditMode: false,
    rating: 0,
    setRating: jest.fn(),
    content: "",
    setContent: jest.fn(),
    images: [],
    maxImages: 5,
    loading: false,
    pickImages: jest.fn(),
    removeImage: jest.fn(),
    submit: jest.fn(),
  };
});

test("일본어 장소 이름은 숨기고 '이 장소', 화면에 가나 없음", () => {
  mockParams = { placeId: 7, placeName: "マクドナルド 道頓堀店", placeCategory: null };
  render(<ReviewWriteScreen />);
  expect(screen.getByText("이 장소")).toBeTruthy();
  expect(JSON.stringify(screen.toJSON())).not.toMatch(KANA);
});

test("한글 이름은 그대로, 이름이 비면 '이 장소'", () => {
  const { rerender } = render(<ReviewWriteScreen />);
  expect(screen.getByText("이치란 라멘")).toBeTruthy();
  mockParams = { placeId: 7, placeName: "", placeCategory: null };
  rerender(<ReviewWriteScreen />);
  expect(screen.getByText("이 장소")).toBeTruthy();
});

test("카테고리: locker는 '코인락커', 모르는 key는 라벨 없음", () => {
  mockParams = { placeId: 7, placeName: "역 락커", placeCategory: "locker" };
  const { rerender } = render(<ReviewWriteScreen />);
  expect(screen.getByText("코인락커")).toBeTruthy();
  mockParams = { placeId: 7, placeName: "역 락커", placeCategory: "zzz_unknown" };
  rerender(<ReviewWriteScreen />);
  expect(screen.queryByText("코인락커")).toBeNull();
  expect(screen.queryByText("zzz_unknown")).toBeNull();
});

test("별점 0이면 '별을 눌러 골라 주세요', 별을 누르면 그 개수로 setRating", () => {
  render(<ReviewWriteScreen />);
  expect(screen.getByText("별을 눌러 골라 주세요")).toBeTruthy();
  fireEvent.press(screen.getByLabelText("별 3개"));
  expect(mockHook.setRating).toHaveBeenCalledWith(3);
});

test.each([
  [1, "별로예요"],
  [2, "그저 그래요"],
  [3, "괜찮아요"],
  [4, "좋아요"],
  [5, "최고예요"],
])("별점 %i이면 '%s'", (rating, word) => {
  mockHook.rating = rating;
  render(<ReviewWriteScreen />);
  expect(screen.getByText(word)).toBeTruthy();
  expect(screen.queryByText("별을 눌러 골라 주세요")).toBeNull();
});

test("새로 쓰기: 제목 '리뷰 쓰기'·버튼 '리뷰 올리기', 고치기: '리뷰 고치기'·'고친 내용 저장'", () => {
  const { rerender } = render(<ReviewWriteScreen />);
  expect(screen.getByText("리뷰 쓰기")).toBeTruthy();
  expect(screen.getByText("리뷰 올리기")).toBeTruthy();
  mockHook = { ...mockHook, isEditMode: true };
  rerender(<ReviewWriteScreen />);
  expect(screen.getByText("리뷰 고치기")).toBeTruthy();
  expect(screen.getByText("고친 내용 저장")).toBeTruthy();
});

test("별점만 있고 내용이 공백뿐이면 올리기 막힘, 내용만 있고 별점 0이어도 막힘", () => {
  mockHook.rating = 4;
  mockHook.content = "   \n ";
  const { rerender } = render(<ReviewWriteScreen />);
  expect(isDisabled()).toBe(true);
  mockHook = { ...mockHook, rating: 0, content: "좋았어요" };
  rerender(<ReviewWriteScreen />);
  expect(isDisabled()).toBe(true);
});

test("별점+내용이면 올리기 열림 → submit에 넘긴 완료 콜백이 goBack", () => {
  mockHook.rating = 5;
  mockHook.content = "직원이 친절했어요";
  render(<ReviewWriteScreen />);
  expect(isDisabled()).toBe(false);
  fireEvent.press(mainBtn());
  expect(mockHook.submit).toHaveBeenCalledTimes(1);
  const done = mockHook.submit.mock.calls[0][0] as () => void;
  expect(mockNav.goBack).not.toHaveBeenCalled();
  done();
  expect(mockNav.goBack).toHaveBeenCalledTimes(1);
});

test("훅에는 placeId·existingReview와 goBack 콜백을 넘김", () => {
  const existing = { id: 9, rating: 4, title: null, content: "a", image_urls: [] };
  mockParams = { placeId: 7, placeName: "이치란 라멘", existingReview: existing };
  render(<ReviewWriteScreen />);
  const [placeId, review, onDone] = mockUseReviewWrite.mock.calls[0];
  expect(placeId).toBe(7);
  expect(review).toBe(existing);
  (onDone as () => void)();
  expect(mockNav.goBack).toHaveBeenCalledTimes(1);
});

test("내용 칸에 쓰면 setContent, 취소는 goBack", () => {
  render(<ReviewWriteScreen />);
  fireEvent.changeText(screen.getByPlaceholderText(PLACEHOLDER), "맛있어요");
  expect(mockHook.setContent).toHaveBeenCalledWith("맛있어요");
  fireEvent.press(screen.getByLabelText("취소"));
  expect(mockNav.goBack).toHaveBeenCalledTimes(1);
});

test("사진 칸: 추가 칸에 'N / 최대', 누르면 pickImages, 사진마다 빼기 → removeImage(uri)", () => {
  mockHook.images = ["file:///a.jpg", "file:///b.jpg"];
  render(<ReviewWriteScreen />);
  expect(screen.getByText("2 / 5")).toBeTruthy();
  fireEvent.press(screen.getByLabelText("사진 추가"));
  expect(mockHook.pickImages).toHaveBeenCalledTimes(1);
  const removes = screen.getAllByLabelText("사진 빼기");
  expect(removes).toHaveLength(2);
  fireEvent.press(removes[1]);
  expect(mockHook.removeImage).toHaveBeenCalledWith("file:///b.jpg");
});

test("사진이 최대 개수면 추가 칸이 사라짐", () => {
  mockHook.images = ["1", "2", "3"].map((n) => `file:///${n}.jpg`);
  mockHook.maxImages = 3;
  render(<ReviewWriteScreen />);
  expect(screen.queryByLabelText("사진 추가")).toBeNull();
  expect(screen.getAllByLabelText("사진 빼기")).toHaveLength(3);
});
