// 표현 층 부품(components/express) 남은 경계 — 스탬프 테두리 굵기(40 기준)·잠금(0번) 막, 사진 칸 별점만/부가만 구분점,
// 딱지만, 아바타 기본 크기·아이콘 절반, 표지 격자 열 나누기(높이 비율 번갈아), 큰 칸 좌우 번갈아. 18·49차가 기본 경우를 봐서 여기선 갈래만.
// 2026-12-25 오토파일럿 화면 테스트 56차
import React from "react";
import { Image, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { render, screen } from "@testing-library/react-native";
import { Avatar, StampBadge, PhotoTile, CoverGrid, ExploreBlock, type CoverItem, type ExploreItem } from "@/components/express";

jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }) }));

const flat = (st: unknown) => StyleSheet.flatten(st as never) as Record<string, unknown>;
const stampBox = () => screen.UNSAFE_getAllByType(View).find((v) => typeof flat(v.props.style).borderWidth === "number")!;

describe("StampBadge", () => {
  test("크기 40 미만은 테두리 1.5, 40 이상은 3", () => {
    const { rerender } = render(<StampBadge city="Tokyo" size={39} />);
    expect(flat(stampBox().props.style).borderWidth).toBe(1.5);
    rerender(<StampBadge city="Tokyo" size={40} />);
    expect(flat(stampBox().props.style).borderWidth).toBe(3);
  });

  test("0번이면 사진을 옅게(0.45) + 막 한 겹, 1번이면 막 없음", () => {
    const { rerender } = render(<StampBadge city="Tokyo" count={0} />);
    expect(flat(screen.UNSAFE_getByType(Image).props.style).opacity).toBe(0.45);
    const veils = () => screen.UNSAFE_getAllByType(View).filter((v) => flat(v.props.style).backgroundColor === "rgba(244,244,245,0.55)");
    expect(veils()).toHaveLength(1);
    rerender(<StampBadge city="Tokyo" count={1} />);
    expect(veils()).toHaveLength(0);
    expect(flat(screen.UNSAFE_getByType(Image).props.style).opacity).toBeUndefined();
  });
});

describe("Avatar", () => {
  test("사진 없으면 기본 크기 40 원 + 사람 아이콘 20", () => {
    render(<Avatar />);
    expect(screen.UNSAFE_getByType(Ionicons).props.size).toBe(20);
    const box = screen.UNSAFE_getAllByType(View).find((v) => flat(v.props.style).width === 40);
    expect(box).toBeTruthy();
  });

  test("크기를 주면 사진 칸도 그 크기", () => {
    render(<Avatar uri="https://img.test/a.jpg" size={72} />);
    const st = flat(screen.UNSAFE_getByType(Image).props.style);
    expect(st.width).toBe(72);
    expect(st.height).toBe(72);
  });
});

describe("PhotoTile 부가 줄", () => {
  test("별점만 있으면 구분점 없이 별점", () => {
    render(<PhotoTile title="라멘" rating="★4.3 (128)" onPress={jest.fn()} />);
    expect(screen.getByText("★4.3 (128)")).toBeTruthy();
    expect(screen.queryByText(/ · /)).toBeNull();
  });

  test("부가만 있으면 그 글자만", () => {
    render(<PhotoTile title="라멘" sub="신주쿠" onPress={jest.fn()} />);
    expect(screen.getByText("신주쿠")).toBeTruthy();
    expect(screen.queryByText(/★/)).toBeNull();
  });

  test("둘 다면 '별점 · 부가' 한 줄", () => {
    render(<PhotoTile title="라멘" rating="★4.0" sub="신주쿠" onPress={jest.fn()} />);
    expect(screen.getByText(/· 신주쿠/)).toBeTruthy();
  });

  test("딱지만 있고 사진이 없어도 딱지는 보임, 접근성 이름은 제목", () => {
    render(<PhotoTile title="스시" badge="인기" onPress={jest.fn()} />);
    expect(screen.getByText("인기")).toBeTruthy();
    expect(screen.getByLabelText("스시")).toBeTruthy();
    expect(screen.UNSAFE_queryAllByType(Image)).toHaveLength(0);
  });
});

describe("CoverGrid 열 나누기", () => {
  const cover = (n: number): CoverItem[] =>
    Array.from({ length: n }, (_, i) => ({ key: `c${i}`, uri: `https://img.test/${i}.jpg`, title: `글${i}`, onPress: jest.fn() }));

  test("둘째 칸(i%3===1)은 정사각(short 1.0), 나머지는 1.4 비율", () => {
    render(<CoverGrid items={cover(3)} />);
    const imgs = screen.UNSAFE_getAllByType(Image).map((im) => flat(im.props.style));
    const byRatio = imgs.map((s) => Math.round(((s.height as number) / (s.width as number)) * 10) / 10);
    // 0번 왼쪽(1.4), 1번 오른쪽(1.0), 2번은 오른쪽이 낮아 오른쪽 → 그리는 순서: 왼 열 [0], 오른 열 [1, 2]
    expect(byRatio).toEqual([1.4, 1.0, 1.4]);
    expect(screen.getAllByText(/^글\d$/).map((t) => t.props.children)).toEqual(["글0", "글1", "글2"]);
  });

  test("4장이면 왼 열 [0, 3], 오른 열 [1, 2](높이가 같으면 왼쪽)", () => {
    render(<CoverGrid items={cover(4)} />);
    expect(screen.getAllByText(/^글\d$/).map((t) => t.props.children)).toEqual(["글0", "글3", "글1", "글2"]);
  });
});

describe("ExploreBlock 큰 칸 위치", () => {
  const ex = (n: number): ExploreItem[] => Array.from({ length: n }, (_, i) => ({ key: `e${i}`, uri: `https://img.test/${i}.jpg`, onPress: jest.fn() }));
  const sizes = () => screen.UNSAFE_getAllByType(Image).map((im) => flat(im.props.style).width as number);

  test("짝수 덩어리는 큰 칸이 먼저(왼쪽), 홀수는 작은 칸 둘 뒤(오른쪽)", () => {
    const { rerender } = render(<ExploreBlock items={ex(3)} index={0} />);
    const even = sizes();
    expect(even[0]).toBeGreaterThan(even[1]);
    rerender(<ExploreBlock items={ex(3)} index={1} />);
    const odd = sizes();
    expect(odd[2]).toBeGreaterThan(odd[0]);
    expect(odd[0]).toBe(odd[1]);
  });
});
