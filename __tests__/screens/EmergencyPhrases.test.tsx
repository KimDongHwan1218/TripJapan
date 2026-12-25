// 긴급 연락처(screens/settings/EmergencyContactsScreen) 더 — '일본어로 말하기' 펼침(한 번에 하나, 다시 누르면 접힘, 화살표 방향),
// '그 밖에' 번호(JNTO 국내번호·118), 대사관 번호의 하이픈·괄호 정리, 뒤로. 기존 SupportEmergencyScreen.test는 119·110·영사콜센터·실패 알림만 봄. 테스트 42차
import React from "react";
import { Linking } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";
import EmergencyContactsScreen from "@/screens/settings/EmergencyContactsScreen";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => mockNav }));

let openURL: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
});
afterEach(() => openURL.mockRestore());

const JA_AMB = "救急車を呼んでください。";
const JA_FIRE = "火事です。";

describe("일본어로 말하기", () => {
  test("처음엔 일본어 문장이 모두 접혀 있음(화살표 ⌄)", () => {
    render(<EmergencyContactsScreen />);
    expect(screen.queryByText(JA_AMB)).toBeNull();
    expect(screen.queryByText(JA_FIRE)).toBeNull();
    expect(screen.getAllByText("icon:chevron-down")).toHaveLength(4);
    expect(screen.queryByText("icon:chevron-up")).toBeNull();
  });

  test("한국어 문장을 누르면 그 일본어가 펼쳐지고 화살표가 ⌃, 다시 누르면 접힘", () => {
    render(<EmergencyContactsScreen />);
    fireEvent.press(screen.getByText("구급차를 불러 주세요."));
    expect(screen.getByText(JA_AMB)).toBeTruthy();
    expect(screen.getAllByText("icon:chevron-up")).toHaveLength(1);
    fireEvent.press(screen.getByText("구급차를 불러 주세요."));
    expect(screen.queryByText(JA_AMB)).toBeNull();
    expect(screen.queryByText("icon:chevron-up")).toBeNull();
  });

  test("다른 문장을 누르면 앞 문장은 접힘(한 번에 하나)", () => {
    render(<EmergencyContactsScreen />);
    fireEvent.press(screen.getByText("구급차를 불러 주세요."));
    fireEvent.press(screen.getByText("불이 났어요."));
    expect(screen.queryByText(JA_AMB)).toBeNull();
    expect(screen.getByText(JA_FIRE)).toBeTruthy();
  });

  test("문장을 눌러도 전화를 걸지 않음", () => {
    render(<EmergencyContactsScreen />);
    fireEvent.press(screen.getByText("한국어 할 수 있는 분 있나요?"));
    expect(screen.getByText("韓国語を話せる人はいますか？")).toBeTruthy();
    expect(openURL).not.toHaveBeenCalled();
  });
});

describe("번호", () => {
  test("대사관은 하이픈을 뺀 국제번호", () => {
    render(<EmergencyContactsScreen />);
    fireEvent.press(screen.getByText("주일 한국 대사관"));
    expect(openURL).toHaveBeenCalledWith("tel:+81334552601");
  });

  test("'그 밖에': JNTO 핫라인은 국내번호 그대로(하이픈만 뺌), 해상 사고는 118", () => {
    render(<EmergencyContactsScreen />);
    fireEvent.press(screen.getByText("방일 외국인 안내 핫라인(JNTO)"));
    expect(openURL).toHaveBeenLastCalledWith("tel:05038162787");
    fireEvent.press(screen.getByText("해상 사고"));
    expect(openURL).toHaveBeenLastCalledWith("tel:118");
  });

  test("줄마다 번호가 보조 글로 보임(전화가 안 돼도 읽고 걸 수 있게)", () => {
    render(<EmergencyContactsScreen />);
    expect(screen.getByText("해상보안청 · 118")).toBeTruthy();
    expect(screen.getByText("한국어 · 24시간 · +82-2-3210-0404")).toBeTruthy();
  });

  test("뒤로를 누르면 goBack", () => {
    render(<EmergencyContactsScreen />);
    fireEvent.press(screen.getByLabelText("뒤로"));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });
});
