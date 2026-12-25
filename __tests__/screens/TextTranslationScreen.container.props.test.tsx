// 글자 번역 container — view·최근 번역 훅을 목으로 바꿔 container 규칙만 봄: 빈 글은 안 보냄, 토큰 없으면 헤더 없이,
// 방향 바꾸기(ja→ko 본문), 늦게 온 옛 응답 버리기(방향 바꿈·문장 누름·새 번역), 최근 기록은 성공 때만,
// 최근 줄 누르면 서버 없이 그대로, 복사·사진·말하기 이동. 2026-12-25 오토파일럿 화면 테스트 37차
import React from "react";
import { Clipboard } from "react-native";
import { render, act } from "@testing-library/react-native";
import TextTranslationContainer from "@/screens/home/translation/TextTranslationScreen.container";
import { PHRASES, PHRASE_GROUPS } from "@/constants/phrases";

jest.mock("@/config/env", () => ({ ENV: { API_BASE_URL: "https://api.test", TRANSLATION_SERVER_URL: "https://tr.test" } }));
let mockToken: string | null = "tok";
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ accessToken: mockToken }) }));
const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock("@react-navigation/native", () => ({ useNavigation: () => mockNav }));

const mockAddRecent = jest.fn();
let mockRecent: any[] = [];
jest.mock("@/screens/home/translation/hooks/useRecentTranslations", () => ({
  useRecentTranslations: () => ({ recent: mockRecent, add: mockAddRecent }),
}));

const mockScrollTo = jest.fn();
let mockViewProps: any = null;
jest.mock("@/screens/home/translation/TextTranslationScreen.view", () => ({
  __esModule: true,
  default: (props: any) => {
    if (!props.scrollRef.current) props.scrollRef.current = { scrollTo: mockScrollTo };
    mockViewProps = props;
    return null;
  },
}));

const json = (status: number, body: unknown) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
let fetchMock: jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockToken = "tok";
  mockRecent = [];
  mockViewProps = null;
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
});

const type = (t: string) => act(() => mockViewProps.onChangeText(t));
const send = () => act(async () => mockViewProps.onTranslate());

test("처음엔 한국어 → 일본어, 첫 묶음 문장, 최근 없음", () => {
  render(<TextTranslationContainer />);
  expect(mockViewProps.sourceLang).toBe("ko");
  expect(mockViewProps.group).toBe(PHRASE_GROUPS[0]);
  expect(mockViewProps.phrases).toBe(PHRASES[PHRASE_GROUPS[0]]);
  expect(mockViewProps.recent).toBeNull();
  expect(mockViewProps.loading).toBe(false);
});

test("빈 글·공백만이면 요청하지 않음", async () => {
  render(<TextTranslationContainer />);
  await send();
  await type("   ");
  await send();
  expect(fetchMock).not.toHaveBeenCalled();
});

test("토큰이 없으면 Authorization 없이 보냄", async () => {
  mockToken = null;
  fetchMock.mockImplementation(() => json(200, { translatedText: "はい" }));
  render(<TextTranslationContainer />);
  await type("네");
  await send();
  expect(fetchMock.mock.calls[0][1].headers).toEqual({ "Content-Type": "application/json" });
  expect(mockViewProps.result).toBe("はい");
});

test("보내는 동안 loading, 성공하면 결과와 최근 기록", async () => {
  let give!: (r: Response) => void;
  fetchMock.mockImplementation(() => new Promise<Response>((r) => (give = r)));
  render(<TextTranslationContainer />);
  await type("물 주세요");
  act(() => {
    mockViewProps.onTranslate();
  });
  expect(mockViewProps.loading).toBe(true);
  await act(async () => give({ ok: true, status: 200, json: () => Promise.resolve({ translatedText: "水をください" }) } as Response));
  expect(mockViewProps.loading).toBe(false);
  expect(mockViewProps.result).toBe("水をください");
  expect(mockViewProps.error).toBe("");
  expect(mockAddRecent).toHaveBeenCalledWith({ text: "물 주세요", result: "水をください", source: "ko" });
});

test.each([401, 500])("%i이면 오류만, 결과 비움·최근 기록 안 함", async (status) => {
  fetchMock.mockImplementation(() => json(status, { error: "x" }));
  render(<TextTranslationContainer />);
  await type("안녕");
  await send();
  expect(mockViewProps.result).toBe("");
  expect(mockViewProps.error).toMatch(/^⚠️/);
  expect(mockViewProps.loading).toBe(false);
  expect(mockAddRecent).not.toHaveBeenCalled();
});

test("응답 본문이 JSON이 아니어도(500 HTML) 오류 문구로", async () => {
  fetchMock.mockImplementation(() => Promise.resolve({ ok: false, status: 502, json: () => Promise.reject(new Error("html")) } as unknown as Response));
  render(<TextTranslationContainer />);
  await type("안녕");
  await send();
  expect(mockViewProps.error).toBe("⚠️ 번역하지 못했어요. 잠시 뒤 다시 해 주세요.");
});

test("다시 번역하면 이전 오류를 지우고 결과로", async () => {
  fetchMock.mockImplementationOnce(() => json(500, {})).mockImplementationOnce(() => json(200, { translatedText: "どうも" }));
  render(<TextTranslationContainer />);
  await type("고마워");
  await send();
  expect(mockViewProps.error).not.toBe("");
  await send();
  expect(mockViewProps.error).toBe("");
  expect(mockViewProps.result).toBe("どうも");
});

test("방향을 바꾸면 일본어 → 한국어로 보내고 입력·결과·오류를 비움", async () => {
  fetchMock.mockImplementationOnce(() => json(500, {})).mockImplementation(() => json(200, { translatedText: "감사합니다" }));
  render(<TextTranslationContainer />);
  await type("안녕");
  await send();
  act(() => mockViewProps.onSwap());
  expect(mockViewProps.sourceLang).toBe("ja");
  expect(mockViewProps.inputText).toBe("");
  expect(mockViewProps.error).toBe("");
  await type("ありがとう");
  await send();
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ text: "ありがとう", source: "ja", target: "ko" });
  expect(mockAddRecent).toHaveBeenCalledWith({ text: "ありがとう", result: "감사합니다", source: "ja" });
});

test("번역 중 방향을 바꾸면 늦게 온 옛 응답은 버리고 loading도 끔", async () => {
  let give!: (r: Response) => void;
  fetchMock.mockImplementation(() => new Promise<Response>((r) => (give = r)));
  render(<TextTranslationContainer />);
  await type("안녕");
  act(() => {
    mockViewProps.onTranslate();
  });
  act(() => mockViewProps.onSwap());
  expect(mockViewProps.loading).toBe(false);
  await act(async () => give({ ok: true, status: 200, json: () => Promise.resolve({ translatedText: "こんにちは" }) } as Response));
  expect(mockViewProps.result).toBe("");
  expect(mockAddRecent).not.toHaveBeenCalled();
});

test("번역 중 연결이 끊겨도 그 사이 문장을 눌렀으면 오류를 덮지 않음", async () => {
  let fail!: (e: Error) => void;
  fetchMock.mockImplementation(() => new Promise<Response>((_r, j) => (fail = j)));
  render(<TextTranslationContainer />);
  await type("안녕");
  act(() => {
    mockViewProps.onTranslate();
  });
  const phrase = PHRASES[PHRASE_GROUPS[0]][0];
  act(() => mockViewProps.onPhrase(phrase));
  await act(async () => fail(new Error("network")));
  expect(mockViewProps.error).toBe("");
  expect(mockViewProps.result).toBe(phrase.ja);
  expect(mockViewProps.loading).toBe(false);
});

test("새 번역을 보내면 먼저 보낸 늦은 응답은 버림", async () => {
  const gives: Array<(r: Response) => void> = [];
  fetchMock.mockImplementation(() => new Promise<Response>((r) => gives.push(r)));
  render(<TextTranslationContainer />);
  await type("하나");
  act(() => {
    mockViewProps.onTranslate();
  });
  await type("둘");
  act(() => {
    mockViewProps.onTranslate();
  });
  await act(async () => gives[1]({ ok: true, status: 200, json: () => Promise.resolve({ translatedText: "二" }) } as Response));
  await act(async () => gives[0]({ ok: true, status: 200, json: () => Promise.resolve({ translatedText: "一" }) } as Response));
  expect(mockViewProps.result).toBe("二");
  expect(mockAddRecent).toHaveBeenCalledTimes(1);
});

test("일본어 방향에서 문장을 누르면 한국어 방향으로 돌아와 결과를 채우고 맨 위로", () => {
  render(<TextTranslationContainer />);
  act(() => mockViewProps.onSwap());
  const phrase = PHRASES[PHRASE_GROUPS[1]][0];
  act(() => mockViewProps.onPhrase(phrase));
  expect(mockViewProps.sourceLang).toBe("ko");
  expect(mockViewProps.inputText).toBe(phrase.ko);
  expect(mockViewProps.result).toBe(phrase.ja);
  expect(mockAddRecent).toHaveBeenCalledWith({ text: phrase.ko, result: phrase.ja, source: "ko" });
  expect(mockScrollTo).toHaveBeenCalledWith({ y: 0, animated: true });
});

test("최근 줄은 첫 기록, 누르면 서버 없이 그 방향·글·결과로(다시 기록 안 함)", () => {
  mockRecent = [
    { text: "すみません", result: "실례합니다", source: "ja", at: 2 },
    { text: "네", result: "はい", source: "ko", at: 1 },
  ];
  render(<TextTranslationContainer />);
  expect(mockViewProps.recent).toBe(mockRecent[0]);
  act(() => mockViewProps.onRecent(mockRecent[0]));
  expect(mockViewProps.sourceLang).toBe("ja");
  expect(mockViewProps.inputText).toBe("すみません");
  expect(mockViewProps.result).toBe("실례합니다");
  expect(fetchMock).not.toHaveBeenCalled();
  expect(mockAddRecent).not.toHaveBeenCalled();
  expect(mockScrollTo).toHaveBeenCalled();
});

test("묶음을 바꾸면 그 묶음 문장", () => {
  render(<TextTranslationContainer />);
  act(() => mockViewProps.onGroup("급할 때"));
  expect(mockViewProps.phrases).toBe(PHRASES["급할 때"]);
});

test("복사는 결과가 있을 때만, 사진·말하기는 해당 화면으로", async () => {
  const copy = jest.spyOn(Clipboard, "setString").mockImplementation(() => {});
  render(<TextTranslationContainer />);
  mockViewProps.onCopy();
  expect(copy).not.toHaveBeenCalled();
  act(() => mockViewProps.onPhrase(PHRASES[PHRASE_GROUPS[0]][0]));
  mockViewProps.onCopy();
  expect(copy).toHaveBeenCalledWith(PHRASES[PHRASE_GROUPS[0]][0].ja);
  mockViewProps.onPhoto();
  mockViewProps.onVoice();
  expect(mockNav.navigate).toHaveBeenCalledWith("ImageTranslation");
  expect(mockNav.navigate).toHaveBeenCalledWith("VoiceTranslation");
  copy.mockRestore();
});
