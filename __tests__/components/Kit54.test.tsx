// 54차 — components/kit 세부 갈래: Press 비활성 상태 알림, Button 종류별 바탕·불투명도·아이콘, Stars 반 별 경계,
// Segment 선택·누름, Section 간격(chapter·none)·큰 제목, Chip caret·선택, Top 접미어·오른쪽, PlaceAsset 사진·깨짐·종류, Title.
// (25차 kitParts·27차 kitExtras와 겹치지 않는 경계 위주) 2026-12-25 오토파일럿(tests-screens-54)
import React from "react";
import { Image, StyleSheet, Text as RNText } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";

const mockGoBack = jest.fn();
jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ goBack: mockGoBack }) }));

import { Press, Button, Stars, Segment, Section, Chip, Top, PlaceAsset, Title, BackButton, kit } from "@/components/kit";
import { social } from "@/styles/foundation";
import { FONT_FAMILY } from "@/styles/typography";

// Press 안쪽 Animated.View(버튼의 첫 자식)의 펼친 style
const innerStyle = (label?: string) => {
  const btn = label ? screen.getByLabelText(label) : screen.getByRole("button");
  return StyleSheet.flatten((btn.children[0] as any).props.style);
};
const iconCount = (name: string) => screen.queryAllByText(`icon:${name}`).length;

beforeEach(() => mockGoBack.mockClear());

describe("Press", () => {
  test("disabled면 눌러도 안 부르고 접근성 상태 disabled", () => {
    const onPress = jest.fn();
    render(<Press onPress={onPress} disabled accessibilityLabel="버튼"><RNText>가</RNText></Press>);
    fireEvent.press(screen.getByLabelText("버튼"));
    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByLabelText("버튼").props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
  });

  test("onPress가 없으면 Pressable이 disabled로 합쳐 접근성 상태도 disabled", () => {
    render(<Press accessibilityLabel="빈"><RNText>가</RNText></Press>);
    expect(screen.getByLabelText("빈").props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
  });

  test("testID·hitSlop·selected를 Pressable로 넘김", () => {
    render(<Press onPress={() => {}} testID="p1" hitSlop={12} selected><RNText>가</RNText></Press>);
    const b = screen.getByTestId("p1");
    expect(b.props.hitSlop).toBe(12);
    expect(b.props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
  });
});

describe("Button", () => {
  test("fill(기본)은 빨강 바탕, weak는 회색, line은 투명", () => {
    const { rerender } = render(<Button label="확인" onPress={() => {}} />);
    expect(innerStyle().backgroundColor).toBe(kit.red);
    rerender(<Button label="확인" onPress={() => {}} variant="weak" />);
    expect(innerStyle().backgroundColor).toBe(kit.weak);
    rerender(<Button label="확인" onPress={() => {}} variant="line" />);
    expect(innerStyle().backgroundColor).toBe("transparent");
  });

  test("kakao는 카카오 노랑 바탕, 아이콘이 있으면 기호 색", () => {
    render(<Button label="카카오로 시작" onPress={() => {}} variant="kakao" icon="chatbubble" />);
    expect(innerStyle().backgroundColor).toBe(social.kakao.bg);
    expect(screen.getByText("icon:chatbubble")).toBeTruthy();
    expect(screen.getByText("카카오로 시작")).toBeTruthy();
  });

  test("disabled면 불투명도 0.35, 아니면 1", () => {
    const { rerender } = render(<Button label="저장" onPress={() => {}} disabled />);
    expect(innerStyle().opacity).toBe(0.35);
    rerender(<Button label="저장" onPress={() => {}} />);
    expect(innerStyle().opacity).toBe(1);
  });

  test("현재 동작 고정: loading은 눌림만 막고 흐리게 하지 않음(불투명도 1)", () => {
    const onPress = jest.fn();
    render(<Button label="저장" onPress={onPress} loading />);
    fireEvent.press(screen.getByRole("button"));
    expect(onPress).not.toHaveBeenCalled();
    expect(innerStyle().opacity).toBe(1);
    expect(screen.queryByText("저장")).toBeNull();
  });

  test("testID를 넘김, 눌러서 onPress", () => {
    const onPress = jest.fn();
    render(<Button label="완료" onPress={onPress} testID="done" size="s" />);
    fireEvent.press(screen.getByTestId("done"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe("Stars", () => {
  test("4.2점은 반 별 없이 별 다섯 모양(다섯째는 빈 색)", () => {
    render(<Stars value={4.2} />);
    expect(iconCount("star")).toBe(5);
    expect(iconCount("star-half")).toBe(0);
    expect(screen.getByLabelText("별점 4.2점")).toBeTruthy();
  });

  test("4.25점부터 다섯째가 반 별", () => {
    render(<Stars value={4.25} />);
    expect(iconCount("star-half")).toBe(1);
  });

  test("0.3점은 첫째가 반 별, 0.2점은 반 별 없음", () => {
    const { rerender } = render(<Stars value={0.3} />);
    expect(iconCount("star-half")).toBe(1);
    rerender(<Stars value={0.2} />);
    expect(iconCount("star-half")).toBe(0);
  });

  test("현재 동작 고정: 5점 넘는 값도 그대로 소수 한 자리로 읽음", () => {
    render(<Stars value={7} />);
    expect(screen.getByLabelText("별점 7.0점")).toBeTruthy();
    expect(iconCount("star")).toBe(5);
  });
});

describe("Segment", () => {
  test("고른 칸만 굵게, 누르면 그 순번(이미 고른 칸도 다시 부름)", () => {
    const onChange = jest.fn();
    render(<Segment items={["목록", "지도"]} index={1} onChange={onChange} />);
    // ui/Text가 fontWeight를 굵기별 글꼴로 바꿈 — 굵게 = FONT_FAMILY.bold
    expect(StyleSheet.flatten(screen.getByText("지도").props.style).fontFamily).toBe(FONT_FAMILY.bold);
    expect(StyleSheet.flatten(screen.getByText("목록").props.style).fontFamily).not.toBe(FONT_FAMILY.bold);
    fireEvent.press(screen.getByText("목록"));
    fireEvent.press(screen.getByText("지도"));
    expect(onChange.mock.calls).toEqual([[0], [1]]);
  });

  test("빈 목록도 오류 없이 그림", () => {
    render(<Segment items={[]} index={0} onChange={() => {}} />);
    expect(screen.toJSON()).not.toBeNull();
  });
});

describe("Section", () => {
  test("space='chapter'면 띠(스크린리더 숨김)를 넣고 위 여백 0", () => {
    const r = render(<Section title="가" space="chapter"><RNText>내용</RNText></Section>);
    const root = r.toJSON() as any;
    expect(StyleSheet.flatten(root.props.style).marginTop).toBe(0);
    expect(r.UNSAFE_root.findAll((n: any) => n.props.accessibilityElementsHidden === true && typeof n.type === "string").length).toBe(1);
  });

  test("space='none'은 띠 없이 위 여백 0, 기본(block)은 여백 있음", () => {
    const r = render(<Section title="가" space="none"><RNText>내용</RNText></Section>);
    expect(StyleSheet.flatten((r.toJSON() as any).props.style).marginTop).toBe(0);
    r.rerender(<Section title="가"><RNText>내용</RNText></Section>);
    expect(StyleSheet.flatten((r.toJSON() as any).props.style).marginTop).toBeGreaterThan(0);
  });

  test("onPress와 right가 같이 있으면 둘 다 — 제목 버튼과 오른쪽 내용", () => {
    const onPress = jest.fn();
    render(<Section title="인기" onPress={onPress} right={<RNText>전체</RNText>}><RNText>내용</RNText></Section>);
    fireEvent.press(screen.getByLabelText("인기 더 보기"));
    expect(onPress).toHaveBeenCalled();
    expect(screen.getByText("전체")).toBeTruthy();
  });
});

describe("Chip·Top·Title·BackButton", () => {
  test("Chip caret이면 아래 화살표, size s는 hitSlop 6, m은 4", () => {
    const { rerender } = render(<Chip label="정렬" onPress={() => {}} caret size="s" />);
    expect(screen.getByText("icon:chevron-down")).toBeTruthy();
    expect(screen.getByRole("button").props.hitSlop).toBe(6);
    rerender(<Chip label="정렬" onPress={() => {}} />);
    expect(screen.queryByText("icon:chevron-down")).toBeNull();
    expect(screen.getByRole("button").props.hitSlop).toBe(4);
  });

  test("Chip on이 아니면 selected:false로 알림", () => {
    render(<Chip label="전체" onPress={() => {}} />);
    expect(screen.getByRole("button").props.accessibilityState).toEqual(expect.objectContaining({ selected: false }));
  });

  test("Top: 접미어가 있으면 로고 옆 글자, right가 없으면 오른쪽 자리 없음", () => {
    const { rerender } = render(<Top suffix="톡" />);
    expect(screen.getByText("톡")).toBeTruthy();
    expect(screen.queryByText("오른쪽")).toBeNull();
    rerender(<Top right={<RNText>오른쪽</RNText>} />);
    expect(screen.getByText("오른쪽")).toBeTruthy();
    expect(screen.queryByText("톡")).toBeNull();
  });

  test("Title: sub가 빈 글자면 둘째 줄 없음", () => {
    render(<Title title="제목" sub="" />);
    expect(screen.getByText("제목")).toBeTruthy();
    expect(screen.toJSON()).toMatchObject({ children: [expect.anything()] });
  });

  test("BackButton floating+close+label: 그 이름으로 찾고, onPress 없으면 goBack", () => {
    render(<BackButton floating icon="close" label="닫기" />);
    expect(screen.getByText("icon:close")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("닫기"));
    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });
});

describe("PlaceAsset", () => {
  test("uri가 있으면 사진(크기 그대로), 깨지면 종류 아이콘", () => {
    render(<PlaceAsset uri="https://x.test/a.jpg" category="restaurant" size={56} />);
    const img = screen.UNSAFE_getByType(Image);
    expect(StyleSheet.flatten(img.props.style)).toEqual(expect.objectContaining({ width: 56, height: 56 }));
    expect(screen.queryByText("icon:restaurant")).toBeNull();
    fireEvent(img, "error");
    expect(screen.UNSAFE_queryAllByType(Image)).toHaveLength(0);
    expect(screen.getByText("icon:restaurant")).toBeTruthy();
  });

  test("현재 동작 고정: kit PlaceAsset은 http·더미 주소도 거르지 않고 사진으로 그림", () => {
    render(<PlaceAsset uri="http://dummy.image/x" category="cafe" />);
    expect(screen.UNSAFE_getAllByType(Image)).toHaveLength(1);
  });

  test("사진 없음: 코인락커는 자물쇠, 모르는 종류·null은 location", () => {
    const { rerender } = render(<PlaceAsset category="locker" />);
    expect(screen.getByText("icon:lock-closed")).toBeTruthy();
    rerender(<PlaceAsset category="zoo" />);
    expect(screen.getByText("icon:location")).toBeTruthy();
    rerender(<PlaceAsset category={null} uri="" />);
    expect(screen.getByText("icon:location")).toBeTruthy();
  });
});
