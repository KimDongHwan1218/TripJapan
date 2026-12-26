// 번역 방향 막대(LanguageBar)와 둘러보기 "최근 본 곳"(RecentPlaces) — 글자·접근성 라벨·누름 콜백·빈 목록이면 안 그림.
// 2026-12-26 오토파일럿 화면 테스트 86차, 공통 목은 jest.setup.tsx(아이콘은 "icon:이름" 글자)
import React from "react";
import { Image } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";
import LanguageBar from "@/screens/home/translation/components/LanguageBar";
import RecentPlaces from "@/screens/search/components/RecentPlaces";
import type { RecentPlace } from "@/hooks/useRecentPlaces";

let mockRecent: RecentPlace[] = [];
const mockClear = jest.fn();
jest.mock("@/hooks/useRecentPlaces", () => ({ useRecentPlaces: () => ({ recent: mockRecent, clear: mockClear }) }));

beforeEach(() => {
  jest.clearAllMocks();
  mockRecent = [];
});

describe("LanguageBar", () => {
  test("일본어→한국어면 왼쪽 일본어, 오른쪽 한국어", () => {
    render(<LanguageBar source="ja" onSwap={jest.fn()} />);
    const texts = screen.getAllByText(/어$/).map((n) => n.props.children);
    expect(texts).toEqual(["일본어", "한국어"]);
  });

  test("한국어→일본어면 순서가 뒤집힘", () => {
    render(<LanguageBar source="ko" onSwap={jest.fn()} />);
    const texts = screen.getAllByText(/어$/).map((n) => n.props.children);
    expect(texts).toEqual(["한국어", "일본어"]);
  });

  test("가운데 바꾸기 아이콘을 그림", () => {
    render(<LanguageBar source="ja" onSwap={jest.fn()} />);
    expect(screen.getByText("icon:swap-horizontal")).toBeTruthy();
  });

  test("일본어→한국어일 때 바꾸기 버튼 라벨은 바뀐 뒤 방향(한국어→일본어)을 읽음", () => {
    render(<LanguageBar source="ja" onSwap={jest.fn()} />);
    expect(screen.getByLabelText("한국어에서 일본어로 번역 방향 바꾸기")).toBeTruthy();
  });

  test("한국어→일본어일 때 라벨은 일본어→한국어", () => {
    render(<LanguageBar source="ko" onSwap={jest.fn()} />);
    expect(screen.getByLabelText("일본어에서 한국어로 번역 방향 바꾸기")).toBeTruthy();
  });

  test("바꾸기 버튼을 누르면 onSwap 한 번", () => {
    const onSwap = jest.fn();
    render(<LanguageBar source="ja" onSwap={onSwap} />);
    fireEvent.press(screen.getByLabelText(/번역 방향 바꾸기/));
    expect(onSwap).toHaveBeenCalledTimes(1);
  });

  test("여러 번 누르면 그만큼 부름(막지 않음 — 방향은 부모가 관리)", () => {
    const onSwap = jest.fn();
    render(<LanguageBar source="ko" onSwap={onSwap} />);
    const btn = screen.getByLabelText(/번역 방향 바꾸기/);
    fireEvent.press(btn);
    fireEvent.press(btn);
    fireEvent.press(btn);
    expect(onSwap).toHaveBeenCalledTimes(3);
  });

  test("부모가 source를 바꾸면 글자와 라벨이 함께 바뀜", () => {
    const { rerender } = render(<LanguageBar source="ja" onSwap={jest.fn()} />);
    rerender(<LanguageBar source="ko" onSwap={jest.fn()} />);
    expect(screen.getByLabelText("일본어에서 한국어로 번역 방향 바꾸기")).toBeTruthy();
    expect(screen.getAllByText(/어$/).map((n) => n.props.children)).toEqual(["한국어", "일본어"]);
  });

  test("화면에 일본어 글자(가나·한자)가 없음", () => {
    render(<LanguageBar source="ja" onSwap={jest.fn()} />);
    expect(screen.queryByText(/[\u3040-\u30ff]|日/)).toBeNull();
  });
});

describe("RecentPlaces", () => {
  const places: RecentPlace[] = [
    { placeId: 1, name: "후시미 이나리", category: "attraction", thumbnail_url: "https://img.test/inari.jpg" },
    { placeId: 2, name: "이치란 라멘", category: "restaurant", thumbnail_url: null },
    { placeId: 1, source: "youtuber", name: "유튜버 픽 카페", category: "cafe" },
  ];

  test("본 곳이 없으면 아무것도 그리지 않음(제목·지우기도 없음)", () => {
    render(<RecentPlaces onOpen={jest.fn()} />);
    expect(screen.toJSON()).toBeNull();
    expect(screen.queryByText("최근 본 곳")).toBeNull();
  });

  test("본 곳이 있으면 제목과 '지우기'", () => {
    mockRecent = places;
    render(<RecentPlaces onOpen={jest.fn()} />);
    expect(screen.getByText("최근 본 곳")).toBeTruthy();
    expect(screen.getByText("지우기")).toBeTruthy();
  });

  test("장소 이름을 순서대로 모두 그림", () => {
    mockRecent = places;
    render(<RecentPlaces onOpen={jest.fn()} />);
    expect(screen.getAllByText(/라멘|이나리|카페/).map((n) => n.props.children)).toEqual([
      "후시미 이나리",
      "이치란 라멘",
      "유튜버 픽 카페",
    ]);
  });

  test("칸마다 '<이름> 다시 보기' 접근성 라벨", () => {
    mockRecent = places;
    render(<RecentPlaces onOpen={jest.fn()} />);
    expect(screen.getByLabelText("후시미 이나리 다시 보기")).toBeTruthy();
    expect(screen.getByLabelText("이치란 라멘 다시 보기")).toBeTruthy();
    expect(screen.getByLabelText("유튜버 픽 카페 다시 보기")).toBeTruthy();
  });

  test("칸을 누르면 그 장소 그대로 onOpen", () => {
    mockRecent = places;
    const onOpen = jest.fn();
    render(<RecentPlaces onOpen={onOpen} />);
    fireEvent.press(screen.getByLabelText("이치란 라멘 다시 보기"));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledWith(places[1]);
  });

  test("placeId가 같아도 출처(유튜버)가 다르면 따로 그리고 각자 열림", () => {
    mockRecent = places;
    const onOpen = jest.fn();
    render(<RecentPlaces onOpen={onOpen} />);
    fireEvent.press(screen.getByLabelText("유튜버 픽 카페 다시 보기"));
    expect(onOpen).toHaveBeenCalledWith(places[2]);
    fireEvent.press(screen.getByLabelText("후시미 이나리 다시 보기"));
    expect(onOpen).toHaveBeenLastCalledWith(places[0]);
  });

  test("'지우기'를 누르면 clear, onOpen은 안 부름", () => {
    mockRecent = places;
    const onOpen = jest.fn();
    render(<RecentPlaces onOpen={onOpen} />);
    fireEvent.press(screen.getByText("지우기"));
    expect(mockClear).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });

  test("사진이 있으면 사진, 없으면 종류 아이콘(맛집·카페)", () => {
    mockRecent = places;
    const { UNSAFE_getAllByType } = render(<RecentPlaces onOpen={jest.fn()} />);
    const imgs = UNSAFE_getAllByType(Image);
    expect(imgs).toHaveLength(1);
    expect(JSON.stringify(imgs[0].props.source)).toContain("inari.jpg");
    expect(screen.getByText("icon:restaurant")).toBeTruthy();
    expect(screen.getByText("icon:cafe")).toBeTruthy();
  });

  test("사진이 깨지면 종류 아이콘으로 바꿈", () => {
    mockRecent = [places[0]];
    const { UNSAFE_getByType } = render(<RecentPlaces onOpen={jest.fn()} />);
    fireEvent(UNSAFE_getByType(Image), "error");
    expect(screen.getByText("icon:location")).toBeTruthy();
  });

  test("종류를 모르는 장소는 기본 위치 아이콘", () => {
    mockRecent = [{ placeId: 9, name: "어딘가", category: null }];
    render(<RecentPlaces onOpen={jest.fn()} />);
    expect(screen.getByText("icon:location")).toBeTruthy();
  });

  test("목록이 비면(지운 뒤 다시 그림) 구역이 통째로 사라짐", () => {
    mockRecent = places;
    const { rerender } = render(<RecentPlaces onOpen={jest.fn()} />);
    expect(screen.getByText("최근 본 곳")).toBeTruthy();
    mockRecent = [];
    rerender(<RecentPlaces onOpen={jest.fn()} />);
    expect(screen.queryByText("최근 본 곳")).toBeNull();
  });

  test.each(["block", "chapter", "none"] as const)("space=%s여도 제목과 칸을 그림", (space) => {
    mockRecent = [places[1]];
    render(<RecentPlaces onOpen={jest.fn()} space={space} />);
    expect(screen.getByText("최근 본 곳")).toBeTruthy();
    expect(screen.getByLabelText("이치란 라멘 다시 보기")).toBeTruthy();
  });
});
