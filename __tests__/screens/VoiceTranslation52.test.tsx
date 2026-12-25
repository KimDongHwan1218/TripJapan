// 음성 번역 52차 — 기존 테스트가 안 본 갈래: .wav 녹음 파일 이름·형식, STT 요청 lang 칸, 토큰 없으면 Authorization 없음,
// 녹음 주소가 없으면 실패 알림, 번역 401은 로그인 알림, 번역 글자가 없으면 경고 문구, 녹음 시작 실패 알림,
// 준비 중 두 번 눌러도 녹음 하나, 인식 중 '인식 중...'·버튼 막힘, 녹음 중 화면을 떠나면 정리, 인식 중 떠나면 알림 없음,
// 인식 중 방향을 바꾸면 늦게 온 결과 버림, '설정 열기'는 설정 앱. 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { Alert, Linking } from "react-native";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";
import { Audio } from "expo-av";
import VoiceTranslationScreen from "@/screens/home/translation/VoiceTranslationScreen";

jest.mock("@/config/env", () => ({ ENV: { API_BASE_URL: "https://api.test", TRANSLATION_SERVER_URL: "https://tr.test" } }));
let mockToken: string | null = "tok";
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ accessToken: mockToken }) }));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: jest.fn(), canGoBack: () => true }),
}));

const mockRec = { stopAndUnloadAsync: jest.fn(async () => {}), getURI: jest.fn((): string | null => "file:///rec.amr") };
const mockPerm = jest.fn();
const mockCreate = jest.fn();
jest.mock("expo-av", () => ({
  Audio: {
    requestPermissionsAsync: (...a: unknown[]) => mockPerm(...a),
    setAudioModeAsync: jest.fn(async () => {}),
    Recording: { createAsync: (...a: unknown[]) => mockCreate(...a) },
    AndroidOutputFormat: { AMR_WB: 1 },
    AndroidAudioEncoder: { AMR_WB: 1 },
    IOSOutputFormat: { LINEARPCM: "lpcm" },
    IOSAudioQuality: { HIGH: 1 },
  },
}));

const res = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body });
const fetchMock = jest.fn();
let alertSpy: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  mockToken = "tok";
  mockPerm.mockResolvedValue({ status: "granted" });
  mockCreate.mockImplementation(async () => ({ recording: mockRec }));
  mockRec.getURI.mockImplementation(() => "file:///rec.amr");
  alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
});
afterEach(() => alertSpy.mockRestore());

const startRec = async () => {
  fireEvent.press(screen.getByLabelText("녹음 시작"));
  await screen.findByText("녹음 중... 탭하여 중지");
};
const record = async () => {
  await startRec();
  fireEvent.press(screen.getByLabelText("녹음 멈추기"));
};
// jest 환경의 FormData는 Node 것이라 객체 값을 글자로 바꿔 버림 → 넣은 값을 그대로 모으는 가짜로 바꿔 끼움
class FakeFormData {
  _parts: [string, unknown][] = [];
  append(k: string, v: unknown) {
    this._parts.push([k, v]);
  }
}
const realFormData = global.FormData;
beforeAll(() => {
  (global as unknown as { FormData: unknown }).FormData = FakeFormData;
});
afterAll(() => {
  global.FormData = realFormData;
});
const parts = (body: unknown) => Object.fromEntries((body as FakeFormData)._parts);

test("Android .amr 녹음은 recording.amr / audio/amr-wb, lang 칸은 지금 원문 언어(ja)", async () => {
  fetchMock.mockResolvedValueOnce(res(200, { text: "a" })).mockResolvedValueOnce(res(200, { translatedText: "가" }));
  render(<VoiceTranslationScreen />);
  await record();
  await screen.findByText("가");
  const p = parts(fetchMock.mock.calls[0][1].body);
  expect(p.audio).toMatchObject({ uri: "file:///rec.amr", name: "recording.amr", type: "audio/amr-wb" });
  expect(p.lang).toBe("ja");
});

test("대문자 .AMR도 amr로 봄, 그 밖의 확장자(.wav)는 recording.wav / audio/wav", async () => {
  mockRec.getURI.mockImplementationOnce(() => "file:///REC.AMR").mockImplementationOnce(() => "file:///rec.wav");
  fetchMock
    .mockResolvedValueOnce(res(200, { text: "a" }))
    .mockResolvedValueOnce(res(200, { translatedText: "첫" }))
    .mockResolvedValueOnce(res(200, { text: "b" }))
    .mockResolvedValueOnce(res(200, { translatedText: "둘" }));
  render(<VoiceTranslationScreen />);
  await record();
  await screen.findByText("첫");
  await record();
  await screen.findByText("둘");
  expect(parts(fetchMock.mock.calls[0][1].body).audio).toMatchObject({ name: "recording.amr", type: "audio/amr-wb" });
  expect(parts(fetchMock.mock.calls[2][1].body).audio).toMatchObject({ name: "recording.wav", type: "audio/wav" });
});

test("토큰이 없으면 STT·번역 요청에 Authorization을 붙이지 않음", async () => {
  mockToken = null;
  fetchMock.mockResolvedValueOnce(res(200, { text: "a" })).mockResolvedValueOnce(res(200, { translatedText: "번역" }));
  render(<VoiceTranslationScreen />);
  await record();
  await screen.findByText("번역");
  expect(fetchMock.mock.calls[0][1].headers).toEqual({});
  expect(fetchMock.mock.calls[1][1].headers).toEqual({ "Content-Type": "application/json" });
});

test("녹음 주소가 없으면 요청 없이 실패 알림, 다시 마이크로", async () => {
  mockRec.getURI.mockImplementation(() => null);
  render(<VoiceTranslationScreen />);
  await record();
  await waitFor(() => expect(alertSpy).toHaveBeenCalledWith("오류", "음성 인식에 실패했어요.\n다시 시도해주세요."));
  expect(fetchMock).not.toHaveBeenCalled();
  expect(await screen.findByText("마이크를 탭하여 시작")).toBeTruthy();
});

test("번역 401이면 로그인 알림, 인식된 글자는 남고 번역 결과는 없음", async () => {
  fetchMock.mockResolvedValueOnce(res(200, { text: "sumimasen" })).mockResolvedValueOnce(res(401, {}));
  render(<VoiceTranslationScreen />);
  await record();
  await waitFor(() => expect(alertSpy).toHaveBeenCalledWith("로그인이 필요해요", expect.any(String)));
  expect(screen.getByText("sumimasen")).toBeTruthy();
  expect(screen.queryByText("번역 결과")).toBeNull();
});

test("번역 응답에 translatedText가 없거나 빈 글자면 결과 칸 없이 '번역하지 못했어요' 안내(예전엔 '⚠️ 번역 결과가 없어요.'를 결과처럼)", async () => {
  for (const body of [{}, { translatedText: "  " }]) {
    alertSpy.mockClear();
    fetchMock.mockResolvedValueOnce(res(200, { text: "a" })).mockResolvedValueOnce(res(200, body));
    const { unmount } = render(<VoiceTranslationScreen />);
    await record();
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith("번역하지 못했어요", "잠시 후 다시 시도해 주세요."));
    expect(screen.queryByText("⚠️ 번역 결과가 없어요.")).toBeNull();
    expect(screen.queryByText("번역 결과")).toBeNull();
    unmount();
  }
});

test("STT가 글자 대신 숫자를 주면 '알아듣지 못했어요'", async () => {
  fetchMock.mockResolvedValueOnce(res(200, { text: 42 }));
  render(<VoiceTranslationScreen />);
  await record();
  await waitFor(() => expect(alertSpy).toHaveBeenCalledWith("알아듣지 못했어요", expect.any(String)));
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test("녹음 준비가 실패하면 '녹음을 시작할 수 없어요', 다시 누르면 다시 시도", async () => {
  mockCreate.mockRejectedValueOnce(new Error("busy"));
  render(<VoiceTranslationScreen />);
  fireEvent.press(screen.getByLabelText("녹음 시작"));
  await waitFor(() => expect(alertSpy).toHaveBeenCalledWith("오류", "녹음을 시작할 수 없어요."));
  expect(screen.getByText("마이크를 탭하여 시작")).toBeTruthy();
  await startRec();
  expect(mockCreate).toHaveBeenCalledTimes(2);
});

test("권한 창을 기다리는 동안 마이크를 또 눌러도 녹음은 하나만", async () => {
  let grant!: (v: unknown) => void;
  mockPerm.mockImplementationOnce(() => new Promise((r) => (grant = r)));
  render(<VoiceTranslationScreen />);
  fireEvent.press(screen.getByLabelText("녹음 시작"));
  fireEvent.press(screen.getByLabelText("녹음 시작"));
  await act(async () => grant({ status: "granted" }));
  await screen.findByText("녹음 중... 탭하여 중지");
  expect(mockPerm).toHaveBeenCalledTimes(1);
  expect(mockCreate).toHaveBeenCalledTimes(1);
});

test("인식 중엔 '인식 중...'이고 마이크 버튼이 막힘", async () => {
  fetchMock.mockImplementation(() => new Promise(() => {}));
  render(<VoiceTranslationScreen />);
  await record();
  expect(await screen.findByText("인식 중...")).toBeTruthy();
  expect(screen.getByLabelText("녹음 시작").props.accessibilityState?.disabled).toBe(true);
});

test("녹음 중에 화면을 떠나면 녹음을 멈추고 녹음 모드를 끔", async () => {
  const view = render(<VoiceTranslationScreen />);
  await startRec();
  (Audio.setAudioModeAsync as jest.Mock).mockClear();
  view.unmount();
  expect(mockRec.stopAndUnloadAsync).toHaveBeenCalledTimes(1);
  expect(Audio.setAudioModeAsync).toHaveBeenCalledWith({ allowsRecordingIOS: false });
});

test("인식 중에 화면을 떠나면 STT 실패가 와도 알림을 띄우지 않음", async () => {
  let fail!: (v: unknown) => void;
  fetchMock.mockImplementationOnce(() => new Promise((r) => (fail = r)));
  const view = render(<VoiceTranslationScreen />);
  await record();
  await screen.findByText("인식 중...");
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  view.unmount();
  await act(async () => fail(res(500, {})));
  expect(alertSpy).not.toHaveBeenCalled();
});

test("인식 중에 방향을 바꾸면 늦게 온 결과는 버리고 바로 마이크로 돌아옴", async () => {
  let done!: (v: unknown) => void;
  fetchMock.mockImplementationOnce(() => new Promise((r) => (done = r)));
  render(<VoiceTranslationScreen />);
  await record();
  await screen.findByText("인식 중...");
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  fireEvent.press(screen.getByLabelText(/번역 방향 바꾸기/));
  expect(screen.getByText("마이크를 탭하여 시작")).toBeTruthy();
  await act(async () => done(res(200, { text: "옛 방향 글자" })));
  expect(screen.queryByText("옛 방향 글자")).toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(alertSpy).not.toHaveBeenCalled();
});

test("마이크 거부 알림의 '설정 열기'는 설정 앱을 엶", async () => {
  mockPerm.mockResolvedValue({ status: "denied" });
  const open = jest.spyOn(Linking, "openSettings").mockResolvedValue(undefined as never);
  render(<VoiceTranslationScreen />);
  fireEvent.press(screen.getByLabelText("녹음 시작"));
  await waitFor(() => expect(alertSpy).toHaveBeenCalled());
  const btn = alertSpy.mock.calls[0][2].find((b: { text: string }) => b.text === "설정 열기");
  btn.onPress();
  expect(open).toHaveBeenCalled();
  expect(mockCreate).not.toHaveBeenCalled();
  open.mockRestore();
});
