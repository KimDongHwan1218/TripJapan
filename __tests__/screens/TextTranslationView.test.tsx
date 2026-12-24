// 번역(텍스트) 화면 view 단독 — 언어 이름·바꾸기 라벨, 자리 표시 문구, 결과/오류/로딩 칸, 복사, 빨간 원(말하기 ↔ 번역하기),
// 자주 쓰는 문장 칩·줄, 최근 한 줄(오늘/어제/n일 전). container 테스트(TextTranslationScreen.test)는 흐름만 봐서 칸 분기는 여기서.
// 2026-12-24 오토파일럿 화면 테스트 32차. 공통 목은 jest.setup.tsx
import React from "react";
import { ScrollView } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";
import TextTranslationView from "@/screens/home/translation/TextTranslationScreen.view";
import type { Phrase, PhraseGroup } from "@/constants/phrases";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({ useNavigation: () => mockNav }));

const PHRASES: Phrase[] = [
  { ko: "메뉴판 주세요", ja: "メニューをください" },
  { ko: "계산해 주세요", ja: "お会計お願いします" },
];
const GROUPS: PhraseGroup[] = ["식당", "교통", "쇼핑"];

function setup(over: Partial<React.ComponentProps<typeof TextTranslationView>> = {}) {
  const props: React.ComponentProps<typeof TextTranslationView> = {
    scrollRef: React.createRef<ScrollView>(),
    sourceLang: "ko",
    inputText: "",
    result: "",
    error: "",
    loading: false,
    groups: GROUPS,
    group: "식당",
    phrases: PHRASES,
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
    ...over,
  };
  render(<TextTranslationView {...props} />);
  return props;
}

beforeEach(() => jest.clearAllMocks());

describe("머리·언어 줄", () => {
  it("제목 '번역'과 뒤로 버튼(누르면 goBack)", () => {
    setup();
    expect(screen.getByText("번역")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("뒤로"));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });

  it("한국어 → 일본어 방향이면 왼쪽 한국어, 오른쪽 일본어", () => {
    setup({ sourceLang: "ko" });
    const texts = screen.getAllByText(/^(한국어|일본어)$/).map((n) => n.props.children);
    expect(texts).toEqual(["한국어", "일본어"]);
  });

  it("일본어 → 한국어 방향이면 순서가 바뀜", () => {
    setup({ sourceLang: "ja" });
    const texts = screen.getAllByText(/^(한국어|일본어)$/).map((n) => n.props.children);
    expect(texts).toEqual(["일본어", "한국어"]);
  });

  it("바꾸기 버튼 라벨은 (대상)에서 (원문)로 — 누르면 onSwap", () => {
    const p = setup({ sourceLang: "ko" });
    fireEvent.press(screen.getByLabelText("일본어에서 한국어로 번역 방향 바꾸기"));
    expect(p.onSwap).toHaveBeenCalledTimes(1);
  });

  it("ja 방향 바꾸기 라벨", () => {
    setup({ sourceLang: "ja" });
    expect(screen.getByLabelText("한국어에서 일본어로 번역 방향 바꾸기")).toBeTruthy();
  });
});

describe("입력칸", () => {
  it("한국어 방향 자리 표시는 '무엇을 물어볼까요'", () => {
    setup({ sourceLang: "ko" });
    expect(screen.getByPlaceholderText("무엇을 물어볼까요")).toBeTruthy();
  });

  it("일본어 방향 자리 표시는 '받은 글을 넣어 주세요'", () => {
    setup({ sourceLang: "ja" });
    expect(screen.getByPlaceholderText("받은 글을 넣어 주세요")).toBeTruthy();
  });

  it("글을 바꾸면 onChangeText, 값은 inputText", () => {
    const p = setup({ inputText: "안녕" });
    const input = screen.getByLabelText("번역할 글");
    expect(input.props.value).toBe("안녕");
    fireEvent.changeText(input, "안녕하세요");
    expect(p.onChangeText).toHaveBeenCalledWith("안녕하세요");
  });
});

describe("결과 칸", () => {
  it("결과·오류·로딩이 모두 없으면 결과 칸·복사 버튼 없음", () => {
    setup();
    expect(screen.queryByLabelText("결과 복사")).toBeNull();
  });

  it("결과가 있으면 글과 복사 버튼, 누르면 onCopy", () => {
    const p = setup({ result: "こんにちは" });
    expect(screen.getByText("こんにちは")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("결과 복사"));
    expect(p.onCopy).toHaveBeenCalledTimes(1);
  });

  it("오류가 있으면 오류 문구만, 복사 버튼은 없음", () => {
    setup({ error: "번역하지 못했어요", result: "" });
    expect(screen.getByText("번역하지 못했어요")).toBeTruthy();
    expect(screen.queryByLabelText("결과 복사")).toBeNull();
  });

  it("오류와 결과가 같이 있으면 오류가 이김(옛 결과·복사 숨김)", () => {
    setup({ error: "실패", result: "옛 결과" });
    expect(screen.getByText("실패")).toBeTruthy();
    expect(screen.queryByText("옛 결과")).toBeNull();
    expect(screen.queryByLabelText("결과 복사")).toBeNull();
  });

  it("로딩 중이면 오류가 있어도 오류 문구 대신 로딩(복사 없음)", () => {
    setup({ loading: true, error: "실패", result: "옛 결과" });
    expect(screen.queryByText("실패")).toBeNull();
    expect(screen.queryByText("옛 결과")).toBeNull();
    expect(screen.queryByLabelText("결과 복사")).toBeNull();
  });
});

describe("아래 행동 줄", () => {
  it("사진 버튼 → onPhoto", () => {
    const p = setup();
    expect(screen.getByText("사진")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("사진으로 번역"));
    expect(p.onPhoto).toHaveBeenCalledTimes(1);
  });

  it("입력이 비면 빨간 원은 말하기(onVoice), 번역하기 버튼 없음", () => {
    const p = setup({ inputText: "" });
    expect(screen.queryByLabelText("번역하기")).toBeNull();
    fireEvent.press(screen.getByLabelText("말로 번역"));
    expect(p.onVoice).toHaveBeenCalledTimes(1);
  });

  it("공백만 있으면 여전히 말하기", () => {
    setup({ inputText: "   \n " });
    expect(screen.getByLabelText("말로 번역")).toBeTruthy();
    expect(screen.queryByLabelText("번역하기")).toBeNull();
  });

  it("글을 넣으면 같은 자리가 번역하기(onTranslate)", () => {
    const p = setup({ inputText: "물 주세요" });
    expect(screen.queryByLabelText("말로 번역")).toBeNull();
    fireEvent.press(screen.getByLabelText("번역하기"));
    expect(p.onTranslate).toHaveBeenCalledTimes(1);
  });

  it("번역 중이면 번역하기를 눌러도 다시 부르지 않음", () => {
    const p = setup({ inputText: "물 주세요", loading: true });
    fireEvent.press(screen.getByLabelText("번역하기"));
    expect(p.onTranslate).not.toHaveBeenCalled();
  });
});

describe("자주 쓰는 문장", () => {
  it("머리글과 상황 칩 전부, 지금 상황만 선택 상태", () => {
    setup({ group: "교통" });
    expect(screen.getByText("자주 쓰는 문장")).toBeTruthy();
    GROUPS.forEach((g) => expect(screen.getByText(g)).toBeTruthy());
    const selected = screen.getAllByRole("button").filter((b) => b.props.accessibilityState?.selected);
    expect(selected).toHaveLength(1);
    expect(screen.getAllByRole("button", { selected: true })[0]).toBeTruthy();
  });

  it("칩을 누르면 그 상황으로 onGroup", () => {
    const p = setup();
    fireEvent.press(screen.getByText("쇼핑"));
    expect(p.onGroup).toHaveBeenCalledWith("쇼핑");
  });

  it("문장 줄은 한국어만 보이고(일본어 숨김) 누르면 그 문장으로 onPhrase", () => {
    const p = setup();
    expect(screen.getByText("메뉴판 주세요")).toBeTruthy();
    expect(screen.queryByText("メニューをください")).toBeNull();
    fireEvent.press(screen.getByLabelText("계산해 주세요 번역"));
    expect(p.onPhrase).toHaveBeenCalledWith(PHRASES[1]);
  });

  it("문장이 없으면 줄 없이 칩만", () => {
    setup({ phrases: [] });
    PHRASES.forEach((ph) => expect(screen.queryByLabelText(`${ph.ko} 번역`)).toBeNull());
    expect(screen.getByText("식당")).toBeTruthy();
  });
});

describe("최근 한 줄", () => {
  it("기록이 없으면 '최근' 구역째 숨김", () => {
    setup({ recent: null });
    expect(screen.queryByText("최근")).toBeNull();
  });

  it("오늘 기록이면 글과 '오늘', 누르면 그 기록으로 onRecent", () => {
    const recent = { text: "화장실 어디예요", result: "トイレはどこですか", source: "ko" as const, at: Date.now() };
    const p = setup({ recent });
    expect(screen.getByText("최근")).toBeTruthy();
    expect(screen.getByText("오늘")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("최근 번역 화장실 어디예요"));
    expect(p.onRecent).toHaveBeenCalledWith(recent);
  });

  it("어제 기록이면 '어제'", () => {
    setup({ recent: { text: "a", result: "b", source: "ko", at: Date.now() - 86400000 } });
    expect(screen.getByText("어제")).toBeTruthy();
  });

  it("사흘 전 기록이면 '3일 전'", () => {
    setup({ recent: { text: "a", result: "b", source: "ja", at: Date.now() - 3 * 86400000 } });
    expect(screen.getByText("3일 전")).toBeTruthy();
  });
});
