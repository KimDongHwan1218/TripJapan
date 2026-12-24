// 편의점 탭(view) — 칩을 바꾸면 목록이 바뀌는지, 화면에 가나 문자가 없는지(#277)
import React, { useState } from "react";
jest.mock("react-native-safe-area-context", () => require("react-native-safe-area-context/jest/mock").default);
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ goBack: jest.fn() }) }));
jest.mock("@expo/vector-icons", () => {
  const { Text } = jest.requireActual("react-native");
  const Icon = ({ name }: { name: string }) => <Text>{`icon:${name}`}</Text>;
  return new Proxy({}, { get: () => Icon });
});
import { render, screen, fireEvent } from "@testing-library/react-native";
import ConbiniScreenView, { type CategoryFilter, type ChainFilter } from "@/screens/search/ConbiniScreen.view";
import { KONBINI_ITEMS, KONBINI_TIPS, filterKonbini } from "@/constants/konbini";

function Harness() {
  const [tab, setTab] = useState(0);
  const [chain, setChain] = useState<ChainFilter>("any");
  const [category, setCategory] = useState<CategoryFilter>("any");
  return (
    <ConbiniScreenView
      onBack={() => {}}
      tab={tab}
      onTab={setTab}
      chain={chain}
      onChain={setChain}
      category={category}
      onCategory={setCategory}
      items={filterKonbini(KONBINI_ITEMS, chain, category)}
      tips={KONBINI_TIPS}
    />
  );
}

const KANA = /[\u3040-\u30ff]/;

describe("ConbiniScreen.view", () => {
  it("상품이 60개 이상이고 이름·설명에 가나가 없다", () => {
    expect(KONBINI_ITEMS.length).toBeGreaterThanOrEqual(60);
    for (const it of KONBINI_ITEMS) expect(KANA.test(it.name + it.desc)).toBe(false);
  });

  it("체인 칩을 바꾸면 목록이 바뀐다", () => {
    render(<Harness />);
    expect(screen.getByText("파미치키")).toBeTruthy();
    expect(screen.getByText("가라아게쿤")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("체인 로손"));
    expect(screen.queryByText("파미치키")).toBeNull();
    expect(screen.getByText("가라아게쿤")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("종류 술"));
    expect(screen.getByText(/0개/)).toBeTruthy();
    fireEvent.press(screen.getByLabelText("체인 3사 공통"));
    expect(screen.getByText("호로요이")).toBeTruthy();
  });

  it("이용 팁 탭으로 바꾸면 팁이 보이고 화면 글자에 가나가 없다", () => {
    const { toJSON } = render(<Harness />);
    fireEvent.press(screen.getByText("이용 팁"));
    expect(screen.getByText("현금 인출(ATM)")).toBeTruthy();
    expect(KANA.test(JSON.stringify(toJSON()))).toBe(false);
  });
});
