// 60차: 번역 화면 view(로딩·오류·결과·최근)와 시간 바퀴
import React from "react";
import { render, fireEvent, screen } from "@testing-library/react-native";

jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }) }));

import TextTranslationView from "@/screens/home/translation/TextTranslationScreen.view";
import TimeWheelPicker from "@/screens/schedules/components/TimeWheelPicker";
import { PHRASE_GROUPS, PHRASES } from "@/constants/phrases";

const base = () => ({
  scrollRef: { current: null },
  sourceLang: "ko" as const,
  inputText: "",
  result: "",
  error: "",
  loading: false,
  groups: PHRASE_GROUPS,
  group: PHRASE_GROUPS[0],
  phrases: PHRASES[PHRASE_GROUPS[0]],
  recent: null,
  onSwap: jest.fn(),
  onChangeText: jest.fn(),
  onTranslate: jest.fn(),
  onCopy: jest.fn(),
  onPhoto: jest.fn(),
  onVoice: jest.fn(),
  onGroup: jest.fn(),
  onPhrase: jest.fn(),
  onRecent: jest.fn(),
});

describe("TextTranslationScreen.view", () => {
  it("빈 입력이면 말로 번역 버튼, 결과·복사 없음, 최근 없음", () => {
    const p = base();
    render(<TextTranslationView {...p} />);
    fireEvent.press(screen.getByLabelText("말로 번역"));
    expect(p.onVoice).toHaveBeenCalled();
    expect(screen.queryByLabelText("결과 복사")).toBeNull();
    expect(screen.queryByText("최근")).toBeNull();
  });
  it("글이 있으면 번역하기, 결과가 있으면 복사", () => {
    const p = base();
    render(<TextTranslationView {...p} inputText="안녕" result="こんにちは" />);
    fireEvent.press(screen.getByLabelText("번역하기"));
    expect(p.onTranslate).toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText("결과 복사"));
    expect(p.onCopy).toHaveBeenCalled();
  });
  it("로딩 중이면 결과·복사 대신 표시, 번역하기 막힘", () => {
    const p = base();
    render(<TextTranslationView {...p} inputText="안녕" result="옛 결과" loading />);
    expect(screen.queryByText("옛 결과")).toBeNull();
    fireEvent.press(screen.getByLabelText("번역하기"));
    expect(p.onTranslate).not.toHaveBeenCalled();
  });
  it("오류면 오류 문구만", () => {
    render(<TextTranslationView {...base()} inputText="안녕" result="x" error="번역하지 못했어요" />);
    expect(screen.getByText("번역하지 못했어요")).toBeTruthy();
    expect(screen.queryByLabelText("결과 복사")).toBeNull();
  });
  it("문장·최근 누르면 콜백", () => {
    const p = base();
    const recent = { text: "물 주세요", result: "水ください", source: "ko" as const, at: Date.now() };
    render(<TextTranslationView {...p} recent={recent} />);
    const ph = PHRASES[PHRASE_GROUPS[0]][0];
    fireEvent.press(screen.getByLabelText(`${ph.ko} 번역`));
    expect(p.onPhrase).toHaveBeenCalledWith(ph);
    fireEvent.press(screen.getByLabelText("최근 번역 물 주세요"));
    expect(p.onRecent).toHaveBeenCalledWith(recent);
  });
});

describe("TimeWheelPicker", () => {
  it("값으로 그려지고 던지지 않음", () => {
    const r = render(<TimeWheelPicker value="09:30" onChange={() => {}} />);
    expect(r.toJSON()).toBeTruthy();
  });
});
