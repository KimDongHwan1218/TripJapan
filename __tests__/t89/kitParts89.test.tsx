// 화면 테스트 89차 — components/kit 공용 부품(토스형 정보 층). 88차 '다음 차수' 메모의 Chip·ListRow·TextLink·Top 단독과
// 같은 파일의 Section·Button·Stars·PlaceAsset·Segment·SubTop/BackButton 등.
// 2026-12-26 오토파일럿(tests-screens-89). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { Image, Text as RNText } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";
import {
  Asset,
  BackButton,
  BottomCTA,
  Button,
  Card,
  Chip,
  FadeUp,
  IconBtn,
  ListRow,
  MoreRow,
  Page,
  PlaceAsset,
  Press,
  Section,
  Segment,
  SquareButton,
  Stars,
  SubTop,
  TextLink,
  Tip,
  Title,
  Top,
} from "@/components/kit";

const mockGoBack = jest.fn();
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: mockGoBack, navigate: jest.fn() }),
}));

beforeEach(() => jest.clearAllMocks());

describe("Press", () => {
  test("누르면 onPress, button 역할·라벨·testID", () => {
    const fn = jest.fn();
    render(<Press onPress={fn} accessibilityLabel="눌러" testID="p1"><RNText>안</RNText></Press>);
    const b = screen.getByRole("button", { name: "눌러" });
    fireEvent.press(b);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("p1")).toBeTruthy();
  });

  test("disabled면 눌러도 안 불리고 disabled 상태를 알림", () => {
    const fn = jest.fn();
    render(<Press onPress={fn} disabled accessibilityLabel="막힘"><RNText>x</RNText></Press>);
    const b = screen.getByLabelText("막힘");
    fireEvent.press(b);
    expect(fn).not.toHaveBeenCalled();
    expect(b.props.accessibilityState).toMatchObject({ disabled: true });
  });

  test("selected를 주면 선택 상태를 알림", () => {
    render(<Press onPress={() => {}} selected accessibilityLabel="골라짐"><RNText>x</RNText></Press>);
    expect(screen.getByLabelText("골라짐").props.accessibilityState).toMatchObject({ selected: true });
  });
});

describe("Chip", () => {
  test("라벨·누름·선택 상태", () => {
    const fn = jest.fn();
    render(<Chip label="맛집" on onPress={fn} />);
    const b = screen.getByRole("button");
    expect(b.props.accessibilityState).toMatchObject({ selected: true });
    fireEvent.press(screen.getByText("맛집"));
    expect(fn).toHaveBeenCalled();
  });

  test("꺼진 칩은 selected false", () => {
    render(<Chip label="카페" onPress={() => {}} />);
    expect(screen.getByRole("button").props.accessibilityState).toMatchObject({ selected: false });
  });

  test("a11yLabel이 있으면 스크린리더 이름으로(보이는 글자는 그대로)", () => {
    render(<Chip label="12.29" a11yLabel="Day 1, 12월 29일" onPress={() => {}} />);
    expect(screen.getByRole("button", { name: "Day 1, 12월 29일" })).toBeTruthy();
    expect(screen.getByText("12.29")).toBeTruthy();
  });

  test("caret이면 아래 화살표, 없으면 없음", () => {
    const { rerender } = render(<Chip label="추천순" caret onPress={() => {}} />);
    expect(screen.getByText("icon:chevron-down")).toBeTruthy();
    rerender(<Chip label="추천순" onPress={() => {}} />);
    expect(screen.queryByText("icon:chevron-down")).toBeNull();
  });
});

describe("ListRow", () => {
  test("제목·부제, 오른쪽 글자 값과 rightSub", () => {
    render(<ListRow title="엔화" sub="100엔" right="912원" rightSub="+3.2" />);
    expect(screen.getByText("엔화")).toBeTruthy();
    expect(screen.getByText("100엔")).toBeTruthy();
    expect(screen.getByText("912원")).toBeTruthy();
    expect(screen.getByText("+3.2")).toBeTruthy();
  });

  test("sub가 null이면 부제 줄 없음, onPress 없으면 버튼 아님", () => {
    render(<ListRow title="제목만" sub={null} />);
    expect(screen.getByText("제목만")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  test("right가 노드면 그대로, arrow면 › 아이콘", () => {
    render(<ListRow title="공지" right={<RNText>새 글</RNText>} arrow />);
    expect(screen.getByText("새 글")).toBeTruthy();
    expect(screen.getByText("icon:chevron-forward")).toBeTruthy();
  });

  test("onPress가 있으면 줄 전체가 버튼", () => {
    const fn = jest.fn();
    render(<ListRow title="알림 설정" onPress={fn} />);
    fireEvent.press(screen.getByRole("button"));
    expect(fn).toHaveBeenCalled();
  });

  test("left 에셋을 그림", () => {
    render(<ListRow title="x" left={<Asset icon="cafe" />} />);
    expect(screen.getByText("icon:cafe")).toBeTruthy();
  });
});

describe("Section", () => {
  test("onPress가 있으면 제목이 '제목 더 보기' 버튼", () => {
    const fn = jest.fn();
    render(<Section title="인기 글" onPress={fn}><RNText>내용</RNText></Section>);
    fireEvent.press(screen.getByRole("button", { name: "인기 글 더 보기" }));
    expect(fn).toHaveBeenCalled();
    expect(screen.getByText("내용")).toBeTruthy();
  });

  test("onPress가 없으면 제목은 글자만, right 노드 표시", () => {
    render(<Section title="가볼 곳" right={<RNText>오른쪽</RNText>}><RNText>c</RNText></Section>);
    expect(screen.getByText("가볼 곳")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("오른쪽")).toBeTruthy();
  });

  test("title이 없으면 머리 줄 없이 내용만", () => {
    render(<Section><RNText>본문만</RNText></Section>);
    expect(screen.getByText("본문만")).toBeTruthy();
  });

  test("space=chapter면 회색 띠(스크린리더에서 숨김)가 들어감", () => {
    const { toJSON } = render(<Section space="chapter" title="t"><RNText>c</RNText></Section>);
    expect(JSON.stringify(toJSON())).toContain('"accessibilityElementsHidden":true');
  });
});

describe("Button", () => {
  test("라벨을 누르면 onPress", () => {
    const fn = jest.fn();
    render(<Button label="여행 만들기" onPress={fn} testID="make" />);
    fireEvent.press(screen.getByText("여행 만들기"));
    expect(fn).toHaveBeenCalled();
    expect(screen.getByTestId("make")).toBeTruthy();
  });

  test("disabled면 안 눌림", () => {
    const fn = jest.fn();
    render(<Button label="완료" onPress={fn} disabled />);
    fireEvent.press(screen.getByText("완료"));
    expect(fn).not.toHaveBeenCalled();
  });

  test("loading이면 라벨 대신 스피너, 눌러도 안 불림", () => {
    const fn = jest.fn();
    render(<Button label="저장" onPress={fn} loading testID="b" />);
    expect(screen.queryByText("저장")).toBeNull();
    fireEvent.press(screen.getByTestId("b"));
    expect(fn).not.toHaveBeenCalled();
  });

  test("icon이 있으면 아이콘 + 글자", () => {
    render(<Button label="카카오로 시작하기" variant="kakao" icon="chatbubble" onPress={() => {}} />);
    expect(screen.getByText("icon:chatbubble")).toBeTruthy();
    expect(screen.getByText("카카오로 시작하기")).toBeTruthy();
  });
});

describe("Stars", () => {
  test("3.5점 = 꽉 찬 별 3 + 반 별 1 + 빈 별 1, 라벨은 소수 한 자리", () => {
    render(<Stars value={3.5} />);
    expect(screen.getByLabelText("별점 3.5점")).toBeTruthy();
    expect(screen.getAllByText("icon:star")).toHaveLength(4);
    expect(screen.getAllByText("icon:star-half")).toHaveLength(1);
  });

  test("4.8점은 별 다섯 개 모두 꽉 참(반올림 경계 0.25)", () => {
    render(<Stars value={4.8} />);
    expect(screen.getAllByText("icon:star")).toHaveLength(5);
    expect(screen.queryByText("icon:star-half")).toBeNull();
  });
});

describe("PlaceAsset·Asset", () => {
  test("사진 주소가 있으면 사진, 깨지면 카테고리 아이콘으로 바뀜", () => {
    render(<PlaceAsset uri="https://example.com/a.jpg" category="restaurant" />);
    const img = screen.UNSAFE_getByType(Image);
    expect(img.props.source).toEqual({ uri: "https://example.com/a.jpg" });
    fireEvent(img, "error");
    expect(screen.UNSAFE_queryByType(Image)).toBeNull();
    expect(screen.getByText("icon:restaurant")).toBeTruthy();
  });

  test("사진이 없으면 카테고리 아이콘, 모르는 카테고리는 location", () => {
    const { rerender } = render(<PlaceAsset category="cafe" />);
    expect(screen.getByText("icon:cafe")).toBeTruthy();
    rerender(<PlaceAsset category="unknown" />);
    expect(screen.getByText("icon:location")).toBeTruthy();
  });

  test("위키미디어 사진은 User-Agent 머리를 붙여 부름", () => {
    render(<PlaceAsset uri="https://upload.wikimedia.org/x.jpg" />);
    expect(screen.UNSAFE_getByType(Image).props.source.headers["User-Agent"]).toMatch(/^niru\//);
  });

  test("Asset은 icon이 없으면 ellipse", () => {
    render(<Asset />);
    expect(screen.getByText("icon:ellipse")).toBeTruthy();
  });
});

describe("Segment", () => {
  test("칸 글자를 그리고 누른 칸 번호로 onChange", () => {
    const fn = jest.fn();
    render(<Segment items={["텍스트", "사진", "음성"]} index={0} onChange={fn} />);
    fireEvent.press(screen.getByText("음성"));
    expect(fn).toHaveBeenCalledWith(2);
  });
});

describe("상단 바·뒤로 버튼", () => {
  test("Top: 로고(niru) + suffix + 오른쪽", () => {
    render(<Top suffix="톡" right={<RNText>검색</RNText>} />);
    expect(screen.getByLabelText("niru")).toBeTruthy();
    expect(screen.getByText("톡")).toBeTruthy();
    expect(screen.getByText("검색")).toBeTruthy();
  });

  test("Top: suffix·right가 없으면 로고만", () => {
    render(<Top />);
    expect(screen.getByLabelText("niru")).toBeTruthy();
    expect(screen.queryByText("톡")).toBeNull();
  });

  test("SubTop: onBack이 없으면 '뒤로'가 navigation.goBack", () => {
    render(<SubTop title="공지사항" />);
    expect(screen.getByText("공지사항")).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "뒤로" }));
    expect(mockGoBack).toHaveBeenCalled();
  });

  test("SubTop: onBack을 주면 그것만 부름", () => {
    const back = jest.fn();
    render(<SubTop title="x" onBack={back} />);
    fireEvent.press(screen.getByRole("button", { name: "뒤로" }));
    expect(back).toHaveBeenCalled();
    expect(mockGoBack).not.toHaveBeenCalled();
  });

  test("BackButton floating·close 아이콘·라벨", () => {
    const fn = jest.fn();
    render(<BackButton floating icon="close" label="닫기" onPress={fn} />);
    expect(screen.getByText("icon:close")).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "닫기" }));
    expect(fn).toHaveBeenCalled();
  });
});

describe("작은 부품", () => {
  test("TextLink 누르면 onPress", () => {
    const fn = jest.fn();
    render(<TextLink label="편집" onPress={fn} />);
    fireEvent.press(screen.getByText("편집"));
    expect(fn).toHaveBeenCalled();
  });

  test("MoreRow 라벨과 화살표, 누름", () => {
    const fn = jest.fn();
    render(<MoreRow label="전체 보기" onPress={fn} />);
    expect(screen.getByText("icon:chevron-forward")).toBeTruthy();
    fireEvent.press(screen.getByText("전체 보기"));
    expect(fn).toHaveBeenCalled();
  });

  test("Title: sub 있으면 두 줄, null이면 제목만", () => {
    const { rerender } = render(<Title title="어디로 가요?" sub="도시를 골라 주세요" />);
    expect(screen.getByText("도시를 골라 주세요")).toBeTruthy();
    rerender(<Title title="어디로 가요?" sub={null} />);
    expect(screen.queryByText("도시를 골라 주세요")).toBeNull();
  });

  test("SquareButton·IconBtn 라벨로 찾고 누름", () => {
    const a = jest.fn();
    const b = jest.fn();
    render(
      <>
        <SquareButton icon="heart" label="저장" onPress={a} />
        <IconBtn icon="share" label="공유" onPress={b} />
      </>
    );
    fireEvent.press(screen.getByRole("button", { name: "저장" }));
    fireEvent.press(screen.getByRole("button", { name: "공유" }));
    expect(a).toHaveBeenCalled();
    expect(b).toHaveBeenCalled();
  });

  test("Tip·Card·Page·BottomCTA·FadeUp은 자식을 그림", () => {
    render(
      <Page bottomInset={10}>
        <FadeUp index={2}>
          <Card>
            <Tip label="3초 만에 시작해요" />
          </Card>
        </FadeUp>
        <BottomCTA safe>
          <RNText>아래 버튼</RNText>
        </BottomCTA>
      </Page>
    );
    expect(screen.getByText("3초 만에 시작해요")).toBeTruthy();
    expect(screen.getByText("아래 버튼")).toBeTruthy();
  });
});
