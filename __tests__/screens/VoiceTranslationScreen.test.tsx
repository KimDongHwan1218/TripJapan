// 음성 번역(VoiceTranslationScreen) — expo-av 녹음·fetch를 목으로: 마이크 → 녹음 중 → 멈춤 → STT(토큰 붙임) → 번역 → 인식 글자·결과,
// 마이크 거부면 '설정 열기' 알림, 빈 인식은 '알아듣지 못했어요', STT·번역 401은 로그인 알림, 500은 실패 알림 후 다시 녹음 가능,
// 방향 바꾸기는 결과를 지우고 다음 요청 lang이 바뀜. 첫 화면에 가나 없음.
// 2026-12-24 오토파일럿(tests-screens-10). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { Alert } from "react-native";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import VoiceTranslationScreen from "@/screens/home/translation/VoiceTranslationScreen";

jest.mock("@/config/env", () => ({ ENV: { API_BASE_URL: "https://api.test", TRANSLATION_SERVER_URL: "https://tr.test" } }));
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ accessToken: "tok" }) }));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: jest.fn(), canGoBack: () => true }),
}));

const mockRec = { stopAndUnloadAsync: jest.fn(async () => {}), getURI: jest.fn(() => "file:///rec.amr") };
const mockPerm = jest.fn();
jest.mock("expo-av", () => ({
  Audio: {
    requestPermissionsAsync: (...a: unknown[]) => mockPerm(...a),
    setAudioModeAsync: jest.fn(async () => {}),
    Recording: { createAsync: jest.fn(async () => ({ recording: mockRec })) },
    AndroidOutputFormat: { AMR_WB: 1 },
    AndroidAudioEncoder: { AMR_WB: 1 },
    IOSOutputFormat: { LINEARPCM: "lpcm" },
    IOSAudioQuality: { HIGH: 1 },
  },
}));

const KANA = /[\u3040-\u30ff]/;
const res = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body });
const fetchMock = jest.fn();
let alertSpy: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  mockPerm.mockResolvedValue({ status: "granted" });
  alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
});
afterEach(() => alertSpy.mockRestore());

const record = async () => {
  fireEvent.press(screen.getByLabelText("녹음 시작"));
  await screen.findByText("녹음 중... 탭하여 중지");
  fireEvent.press(screen.getByLabelText("녹음 멈추기"));
};

describe("VoiceTranslationScreen", () => {
  test("첫 화면: 제목·마이크 안내, 가나 없음", () => {
    render(<VoiceTranslationScreen />);
    expect(screen.getByText("음성 번역")).toBeTruthy();
    expect(screen.getByText("마이크를 탭하여 시작")).toBeTruthy();
    expect(screen.queryByText("번역 결과")).toBeNull();
    expect(JSON.stringify(screen.toJSON())).not.toMatch(KANA);
  });

  test("녹음 → 멈춤 → STT·번역(토큰 붙임) → 인식 글자·결과", async () => {
    fetchMock.mockResolvedValueOnce(res(200, { text: "konnichiwa" })).mockResolvedValueOnce(res(200, { translatedText: "안녕하세요" }));
    render(<VoiceTranslationScreen />);
    await record();
    expect(await screen.findByText("안녕하세요")).toBeTruthy();
    expect(screen.getByText("konnichiwa")).toBeTruthy();
    expect(screen.getByText("인식된 텍스트")).toBeTruthy();
    // 인식 글자·결과는 회색 카드 한 장 안 두 칸(글자 번역과 같은 줄 구성), 결과는 길게 눌러 복사할 수 있게
    expect(screen.getByText("번역 결과")).toBeTruthy();
    expect(screen.getByText("안녕하세요").props.selectable).toBe(true);
    const [sttUrl, sttInit] = fetchMock.mock.calls[0];
    expect(sttUrl).toBe("https://tr.test/translate/stt");
    expect(sttInit.headers.Authorization).toBe("Bearer tok");
    const [trUrl, trInit] = fetchMock.mock.calls[1];
    expect(trUrl).toBe("https://tr.test/translate");
    expect(trInit.headers.Authorization).toBe("Bearer tok");
    expect(JSON.parse(trInit.body)).toEqual({ text: "konnichiwa", source: "ja", target: "ko" });
    expect(screen.getByText("마이크를 탭하여 시작")).toBeTruthy();
  });

  test("마이크 거부면 '설정 열기' 알림, 녹음 안 함", async () => {
    mockPerm.mockResolvedValue({ status: "denied" });
    render(<VoiceTranslationScreen />);
    fireEvent.press(screen.getByLabelText("녹음 시작"));
    await waitFor(() => expect(alertSpy).toHaveBeenCalled());
    expect(alertSpy.mock.calls[0][0]).toBe("마이크 접근이 필요해요");
    expect(alertSpy.mock.calls[0][2].map((b: { text: string }) => b.text)).toContain("설정 열기");
    expect(screen.getByText("마이크를 탭하여 시작")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("빈 인식이면 '알아듣지 못했어요', 번역 요청 안 함", async () => {
    fetchMock.mockResolvedValueOnce(res(200, { text: "  " }));
    render(<VoiceTranslationScreen />);
    await record();
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith("알아듣지 못했어요", expect.any(String)));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("마이크를 탭하여 시작")).toBeTruthy();
  });

  test("STT 401이면 로그인 알림", async () => {
    fetchMock.mockResolvedValueOnce(res(401, {}));
    render(<VoiceTranslationScreen />);
    await record();
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith("로그인이 필요해요", expect.any(String)));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("번역 500이면 실패 알림 → 다시 녹음하면 성공", async () => {
    fetchMock
      .mockResolvedValueOnce(res(200, { text: "arigatou" }))
      .mockResolvedValueOnce(res(500, {}))
      .mockResolvedValueOnce(res(200, { text: "arigatou" }))
      .mockResolvedValueOnce(res(200, { translatedText: "고마워요" }));
    render(<VoiceTranslationScreen />);
    await record();
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith("오류", "음성 인식에 실패했어요.\n다시 시도해주세요."));
    expect(screen.queryByText("번역 결과")).toBeNull();
    await screen.findByText("마이크를 탭하여 시작");
    await record();
    expect(await screen.findByText("고마워요")).toBeTruthy();
  });

  test("방향 바꾸기: 결과를 지우고 다음 요청은 ko → ja", async () => {
    fetchMock
      .mockResolvedValueOnce(res(200, { text: "a" }))
      .mockResolvedValueOnce(res(200, { translatedText: "첫 결과" }))
      .mockResolvedValueOnce(res(200, { text: "안녕" }))
      .mockResolvedValueOnce(res(200, { translatedText: "hello" }));
    render(<VoiceTranslationScreen />);
    await record();
    await screen.findByText("첫 결과");
    fireEvent.press(screen.getByLabelText(/번역 방향 바꾸기/));
    expect(screen.queryByText("첫 결과")).toBeNull();
    await record();
    await screen.findByText("hello");
    expect(JSON.parse(fetchMock.mock.calls[3][1].body)).toEqual({ text: "안녕", source: "ko", target: "ja" });
  });
});
