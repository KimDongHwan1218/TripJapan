// 글자 번역 — container를 fetch 목으로: 번역 중 표시, 성공이면 결과 + 복사 버튼, 401·413·429·500·연결 실패는 결과 칸이 아니라 오류 문구(복사 없음)
// 자주 쓰는 문장은 서버를 안 부름(2026-12-24 오토파일럿 화면 테스트 6차)
import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";
import TextTranslationContainer from "@/screens/home/translation/TextTranslationScreen.container";
import { PHRASES, PHRASE_GROUPS } from "@/constants/phrases";

// 공통 목(jest.setup)의 env엔 번역 서버 주소가 없음 — 이 화면은 TRANSLATION_SERVER_URL을 씀
jest.mock("@/config/env", () => ({ ENV: { API_BASE_URL: "https://api.test", TRANSLATION_SERVER_URL: "https://tr.test" } }));
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ accessToken: "tok" }) }));
const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock("@react-navigation/native", () => ({ useNavigation: () => mockNav }));

const json = (status: number, body: unknown) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);

let fetchMock: jest.Mock;
beforeEach(() => {
  jest.clearAllMocks();
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
});

// 최근 번역(useRecentTranslations)이 저장소를 비동기로 읽어 렌더 뒤 setState — act 경고가 안 나게 한 번 흘려 보냄
const renderScreen = async () => {
  render(<TextTranslationContainer />);
  await act(async () => {});
};

const typeAndSend = (text: string) => {
  fireEvent.changeText(screen.getByLabelText("번역할 글"), text);
  fireEvent.press(screen.getByLabelText("번역하기"));
};

test("글을 넣기 전엔 보낼 버튼 대신 말로 번역, 넣으면 번역하기", async () => {
  await renderScreen();
  expect(screen.getByLabelText("말로 번역")).toBeTruthy();
  expect(screen.queryByLabelText("번역하기")).toBeNull();
  fireEvent.changeText(screen.getByLabelText("번역할 글"), "화장실 어디예요");
  expect(screen.getByLabelText("번역하기")).toBeTruthy();
});

test("성공이면 결과와 복사 버튼, 토큰·본문(text/source/target)을 붙여 보냄", async () => {
  fetchMock.mockImplementation(() => json(200, { translatedText: "トイレはどこですか" }));
  await renderScreen();
  typeAndSend("화장실 어디예요");
  expect(await screen.findByText("トイレはどこですか")).toBeTruthy();
  expect(screen.getByLabelText("결과 복사")).toBeTruthy();
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("https://tr.test/translate");
  expect(init.headers.Authorization).toBe("Bearer tok");
  expect(JSON.parse(init.body)).toEqual({ text: "화장실 어디예요", source: "ko", target: "ja" });
});

test.each([
  [401, "⚠️ 로그인이 풀렸어요. 앱을 다시 켜서 로그인한 뒤 해 주세요."],
  [429, "⚠️ 잠시 요청이 많았어요. 조금 뒤 다시 해 주세요."],
  [413, "⚠️ 2000자까지 번역할 수 있어요."],
  [500, "⚠️ 번역하지 못했어요. 잠시 뒤 다시 해 주세요."],
])("서버가 %i이면 오류 문구만, 복사 버튼 없음", async (status, message) => {
  fetchMock.mockImplementation(() => json(status as number, { error: "x" }));
  await renderScreen();
  typeAndSend("안녕하세요");
  expect(await screen.findByText(message as string)).toBeTruthy();
  expect(screen.queryByLabelText("결과 복사")).toBeNull();
});

test("입력칸은 서버 제한(2000자)까지만 받음", async () => {
  await renderScreen();
  expect(screen.getByLabelText("번역할 글").props.maxLength).toBe(2000);
});

test("200인데 번역 결과가 비면 '결과가 없어요', 연결 실패면 요청 오류 — 다시 누르면 다시 요청해 성공", async () => {
  fetchMock.mockImplementationOnce(() => json(200, {}));
  await renderScreen();
  typeAndSend("안녕하세요");
  expect(await screen.findByText("⚠️ 번역 결과가 없어요.")).toBeTruthy();

  fetchMock.mockImplementationOnce(() => Promise.reject(new Error("network")));
  fireEvent.press(screen.getByLabelText("번역하기"));
  expect(await screen.findByText("⚠️ 번역 요청 중 오류가 생겼어요.")).toBeTruthy();

  fetchMock.mockImplementationOnce(() => json(200, { translatedText: "こんにちは" }));
  fireEvent.press(screen.getByLabelText("번역하기"));
  expect(await screen.findByText("こんにちは")).toBeTruthy();
  expect(screen.queryByText("⚠️ 번역 요청 중 오류가 생겼어요.")).toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

test("자주 쓰는 문장을 누르면 서버 없이 바로 결과", async () => {
  await renderScreen();
  const phrase = PHRASES[PHRASE_GROUPS[0]][0];
  fireEvent.press(screen.getByLabelText(`${phrase.ko} 번역`));
  await waitFor(() => expect(screen.getByLabelText("결과 복사")).toBeTruthy());
  expect(screen.getAllByText(phrase.ja).length).toBeGreaterThan(0);
  expect(fetchMock).not.toHaveBeenCalled();
});
