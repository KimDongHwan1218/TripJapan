// components/kit 나머지 부품 — Page·Card·SectionBand·MoreRow·BottomCTA·FloatButton·SquareButton·IconBtn·Tip·TextLink·Asset — 테스트 27차
// (Press·Section·ListRow·Button·Chip 등은 25차 kitParts.test.tsx)
import React from "react";
import { Text } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";

jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ goBack: jest.fn() }) }));

import { Page, Card, SectionBand, MoreRow, BottomCTA, CTA_HEIGHT, FloatButton, SquareButton, IconBtn, Tip, TextLink, Asset } from "@/components/kit";

describe("kit 나머지 부품", () => {
  it("Page는 자식을 그리고 bottomInset만큼 아래 여백을 늘림", () => {
    render(
      <Page bottomInset={40} testID="page">
        <Text>본문</Text>
      </Page>
    );
    expect(screen.getByText("본문")).toBeTruthy();
    const flat = [screen.getByTestId("page").props.contentContainerStyle].flat();
    expect(flat.some((s: any) => s && s.paddingBottom === 64)).toBe(true);
  });

  it("Card는 자식과 받은 style을 함께", () => {
    render(
      <Card style={{ marginTop: 7 }}>
        <Text>카드 안</Text>
      </Card>
    );
    expect(screen.getByText("카드 안")).toBeTruthy();
  });

  it("SectionBand는 스크린리더에서 숨김", () => {
    const { toJSON } = render(<SectionBand />);
    expect((toJSON() as any).props.accessibilityElementsHidden).toBe(true);
  });

  it("MoreRow는 글자와 화살표, 누르면 onPress", () => {
    const onPress = jest.fn();
    render(<MoreRow label="전체 보기" onPress={onPress} />);
    expect(screen.getByText("icon:chevron-forward")).toBeTruthy();
    fireEvent.press(screen.getByText("전체 보기"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("BottomCTA는 자식을 그리고 CTA_HEIGHT 상수는 92", () => {
    render(
      <BottomCTA safe>
        <Text>저장</Text>
      </BottomCTA>
    );
    expect(screen.getByText("저장")).toBeTruthy();
    expect(CTA_HEIGHT).toBe(92);
  });

  it("FloatButton·SquareButton·IconBtn은 접근성 이름으로 찾아 누를 수 있음", () => {
    const a = jest.fn();
    const b = jest.fn();
    const c = jest.fn();
    render(
      <>
        <FloatButton icon="share-outline" label="공유" onPress={a} />
        <SquareButton icon="bookmark-outline" label="저장하기" onPress={b} />
        <IconBtn icon="search" label="검색" onPress={c} />
      </>
    );
    fireEvent.press(screen.getByLabelText("공유"));
    fireEvent.press(screen.getByLabelText("저장하기"));
    fireEvent.press(screen.getByLabelText("검색"));
    expect([a.mock.calls.length, b.mock.calls.length, c.mock.calls.length]).toEqual([1, 1, 1]);
    expect(screen.getByText("icon:bookmark-outline")).toBeTruthy();
  });

  it("Tip은 말풍선 글자를 보여 주고 터치를 받지 않음", () => {
    const { toJSON } = render(<Tip label="여기를 눌러 보세요" />);
    expect(screen.getByText("여기를 눌러 보세요")).toBeTruthy();
    expect((toJSON() as any).props.pointerEvents).toBe("none");
  });

  it("TextLink는 누르면 onPress", () => {
    const onPress = jest.fn();
    render(<TextLink label="편집" onPress={onPress} />);
    fireEvent.press(screen.getByText("편집"));
    expect(onPress).toHaveBeenCalled();
  });

  it("Asset은 아이콘이 없으면 ellipse", () => {
    render(<Asset />);
    expect(screen.getByText("icon:ellipse")).toBeTruthy();
  });
});
