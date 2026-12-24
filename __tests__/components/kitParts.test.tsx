// components/kit — 토스형 공용 부품(Press·Section·ListRow·Button·Chip·Stars·BackButton·PlaceAsset·Segment). 테스트 25차
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { BackButton, Button, Chip, ListRow, PlaceAsset, Press, Section, Segment, Stars, SubTop, Title } from "@/components/kit";
import { Text as RNText } from "react-native";

const mockGoBack = jest.fn();
jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ goBack: mockGoBack }) }));

beforeEach(() => mockGoBack.mockClear());

describe("Press", () => {
  it("onPress가 없으면 비활성(눌러도 아무 일 없음)", () => {
    render(
      <Press accessibilityLabel="빈 버튼">
        <RNText>x</RNText>
      </Press>,
    );
    // disabled prop을 안 줘도 Pressable에는 disabled(=!onPress)가 넘어감
    expect(screen.getByLabelText("빈 버튼")).toBeDisabled();
  });

  it("selected를 스크린리더 상태로 알림", () => {
    render(
      <Press onPress={() => {}} selected accessibilityLabel="골라짐">
        <RNText>x</RNText>
      </Press>,
    );
    expect(screen.getByLabelText("골라짐")).toBeSelected();
  });
});

describe("Section", () => {
  it("onPress가 있으면 제목이 곧 '더 보기' 버튼", () => {
    const onPress = jest.fn();
    render(
      <Section title="인기 장소" onPress={onPress}>
        <RNText>내용</RNText>
      </Section>,
    );
    fireEvent.press(screen.getByLabelText("인기 장소 더 보기"));
    expect(onPress).toHaveBeenCalled();
    expect(screen.getByText("icon:chevron-forward")).toBeTruthy();
  });

  it("onPress가 없으면 제목만(버튼 없음), 제목이 없으면 내용만", () => {
    render(
      <>
        <Section title="그냥 제목">
          <RNText>내용1</RNText>
        </Section>
        <Section>
          <RNText>내용2</RNText>
        </Section>
      </>,
    );
    expect(screen.getByText("그냥 제목")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("내용2")).toBeTruthy();
  });
});

describe("ListRow", () => {
  it("문자열 right면 값과 rightSub를 같이, arrow면 화살표", () => {
    render(<ListRow title="환율" sub="100엔" right="912원" rightSub="+3.1" arrow />);
    expect(screen.getByText("환율")).toBeTruthy();
    expect(screen.getByText("100엔")).toBeTruthy();
    expect(screen.getByText("912원")).toBeTruthy();
    expect(screen.getByText("+3.1")).toBeTruthy();
    expect(screen.getByText("icon:chevron-forward")).toBeTruthy();
  });

  it("sub가 null이면 안 그림, onPress 없으면 버튼 아님", () => {
    render(<ListRow title="제목만" sub={null} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.toJSON()).toBeTruthy();
  });

  it("onPress가 있으면 줄 전체가 버튼", () => {
    const onPress = jest.fn();
    render(<ListRow title="누름" onPress={onPress} />);
    fireEvent.press(screen.getByText("누름"));
    expect(onPress).toHaveBeenCalled();
  });
});

describe("Button", () => {
  it("누르면 onPress", () => {
    const onPress = jest.fn();
    render(<Button label="저장" onPress={onPress} testID="save" />);
    fireEvent.press(screen.getByTestId("save"));
    expect(onPress).toHaveBeenCalled();
  });

  it("loading이면 글자 대신 로딩 표시, 눌러도 안 불림", () => {
    const onPress = jest.fn();
    render(<Button label="저장" onPress={onPress} loading />);
    expect(screen.queryByText("저장")).toBeNull();
    fireEvent.press(screen.getByRole("button"));
    expect(onPress).not.toHaveBeenCalled();
  });

  it("disabled면 비활성", () => {
    const onPress = jest.fn();
    render(<Button label="완료" onPress={onPress} disabled />);
    expect(screen.getByRole("button")).toBeDisabled();
    fireEvent.press(screen.getByText("완료"));
    expect(onPress).not.toHaveBeenCalled();
  });

  it("icon을 주면 아이콘 + 글자", () => {
    render(<Button label="카카오로 시작" variant="kakao" icon="chatbubble" onPress={() => {}} />);
    expect(screen.getByText("icon:chatbubble")).toBeTruthy();
    expect(screen.getByText("카카오로 시작")).toBeTruthy();
  });
});

describe("Chip", () => {
  it("on이면 선택됨, a11yLabel이 스크린리더 이름, caret이면 아래 화살표", () => {
    const onPress = jest.fn();
    render(<Chip label="12.29" on a11yLabel="Day 1, 12월 29일" caret onPress={onPress} />);
    const chip = screen.getByLabelText("Day 1, 12월 29일");
    expect(chip).toBeSelected();
    expect(screen.getByText("icon:chevron-down")).toBeTruthy();
    fireEvent.press(chip);
    expect(onPress).toHaveBeenCalled();
  });
});

describe("Stars", () => {
  const icons = () => screen.getAllByText(/^icon:/).map((n) => n.props.children);

  it("4.5점 → 별 넷 + 반 개, 이름은 '별점 4.5점'", () => {
    render(<Stars value={4.5} />);
    expect(screen.getByLabelText("별점 4.5점")).toBeTruthy();
    expect(icons()).toEqual(["icon:star", "icon:star", "icon:star", "icon:star", "icon:star-half"]);
  });

  it("4.8점은 다섯 번째가 꽉 찬 별(반올림 0.25 기준)", () => {
    render(<Stars value={4.8} />);
    expect(icons()[4]).toBe("icon:star");
  });

  it("0점도 별 다섯 칸(빈 별), 이름은 소수 한 자리", () => {
    render(<Stars value={0} />);
    expect(icons()).toHaveLength(5);
    expect(screen.getByLabelText("별점 0.0점")).toBeTruthy();
  });
});

describe("BackButton·SubTop", () => {
  it("onPress를 안 주면 navigation.goBack", () => {
    render(<BackButton />);
    fireEvent.press(screen.getByLabelText("뒤로"));
    expect(mockGoBack).toHaveBeenCalled();
  });

  it("onPress를 주면 그것만, floating·close·label도 반영", () => {
    const onPress = jest.fn();
    render(<BackButton onPress={onPress} floating icon="close" label="닫기" />);
    fireEvent.press(screen.getByLabelText("닫기"));
    expect(onPress).toHaveBeenCalled();
    expect(mockGoBack).not.toHaveBeenCalled();
    expect(screen.getByText("icon:close")).toBeTruthy();
  });

  it("SubTop은 제목과 오른쪽 자리, 제목 없으면 빈 글자", () => {
    render(<SubTop title="장소 상세" right={<RNText>공유</RNText>} />);
    expect(screen.getByText("장소 상세")).toBeTruthy();
    expect(screen.getByText("공유")).toBeTruthy();
  });
});

describe("Title", () => {
  it("sub가 있을 때만 두 번째 줄", () => {
    render(<Title title="어디로 떠나세요?" sub="도시를 골라 주세요" />);
    expect(screen.getByText("도시를 골라 주세요")).toBeTruthy();
  });
});

describe("PlaceAsset", () => {
  it("사진이 없으면 카테고리 아이콘(카페 → cafe, 모르는 종류 → location)", () => {
    render(
      <>
        <PlaceAsset category="cafe" />
        <PlaceAsset category="zzz" />
      </>,
    );
    expect(screen.getByText("icon:cafe")).toBeTruthy();
    expect(screen.getByText("icon:location")).toBeTruthy();
  });

  it("사진이 깨지면(onError) 아이콘으로 바뀜", () => {
    const { UNSAFE_getByType } = render(<PlaceAsset uri="https://img.test/a.jpg" category="restaurant" />);
    expect(screen.queryByText("icon:restaurant")).toBeNull();
    const { Image } = jest.requireActual("react-native");
    fireEvent(UNSAFE_getByType(Image), "error");
    expect(screen.getByText("icon:restaurant")).toBeTruthy();
  });
});

describe("Segment", () => {
  it("항목을 누르면 그 순번으로 onChange", () => {
    const onChange = jest.fn();
    render(<Segment items={["리스트", "지도"]} index={0} onChange={onChange} />);
    fireEvent.press(screen.getByText("지도"));
    expect(onChange).toHaveBeenCalledWith(1);
  });
});
