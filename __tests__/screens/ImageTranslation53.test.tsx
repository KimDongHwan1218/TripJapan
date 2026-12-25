// 이미지 번역(ImageTranslationScreen) 세부 갈래 — 13차 기본 테스트에 이어서:
// 고르기 취소면 그대로, 사진 칸을 눌러도 앨범, 권한 거부 알림의 '설정 열기'는 설정 앱·카메라 문구, 번역 중 새 사진·방향 바꾸기면
// 늦은 결과 버림(로딩 풀림), 새 사진 고르면 결과 지움, 원문 없으면 원문 칸 없이 결과만, 200인데 JSON 아니면 '번역 결과가 없어요',
// 대문자 .PNG는 image/jpeg(현재 동작 고정), 보낸 칸(image uri·이름)·multipart 헤더.
// 2026-12-25 오토파일럿(tests-screens-53). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { Alert, Linking } from "react-native";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";
import ImageTranslationScreen from "@/screens/home/translation/ImageTranslationScreen";

jest.mock("@/config/env", () => ({ ENV: { API_BASE_URL: "https://api.test", TRANSLATION_SERVER_URL: "https://tr.test" } }));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
}));
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ accessToken: "tok" }) }));

const mockLibPerm = jest.fn();
const mockCamPerm = jest.fn();
const mockLib = jest.fn();
const mockCam = jest.fn();
jest.mock("expo-image-picker", () => ({
  requestMediaLibraryPermissionsAsync: () => mockLibPerm(),
  requestCameraPermissionsAsync: () => mockCamPerm(),
  launchImageLibraryAsync: (o: unknown) => mockLib(o),
  launchCameraAsync: (o: unknown) => mockCam(o),
}));

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fetchMock = jest.fn();
class FakeFormData {
  _parts: [string, unknown][] = [];
  append(k: string, v: unknown) {
    this._parts.push([k, v]);
  }
}
const PLACEHOLDER = "메뉴판·간판 사진을 골라 주세요";
let alertSpy: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  global.FormData = FakeFormData as unknown as typeof FormData;
  alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  mockLibPerm.mockResolvedValue({ status: "granted" });
  mockCamPerm.mockResolvedValue({ status: "granted" });
  mockLib.mockResolvedValue({ canceled: false, assets: [{ uri: "file:///cache/menu.jpg" }] });
  mockCam.mockResolvedValue({ canceled: false, assets: [{ uri: "file:///cache/sign.PNG" }] });
});
afterEach(() => alertSpy.mockRestore());

async function pick() {
  fireEvent.press(screen.getByText("앨범에서 고르기"));
  await waitFor(() => expect(screen.queryByText(PLACEHOLDER)).toBeNull());
}
const parts = (i = 0) => (fetchMock.mock.calls[i][1].body as FakeFormData)._parts;

test("고르기를 취소하면 안내 칸 그대로, 번역 요청 없음", async () => {
  mockLib.mockResolvedValueOnce({ canceled: true, assets: null });
  render(<ImageTranslationScreen />);
  fireEvent.press(screen.getByText("앨범에서 고르기"));
  await waitFor(() => expect(mockLib).toHaveBeenCalled());
  expect(screen.getByText(PLACEHOLDER)).toBeTruthy();
  fireEvent.press(screen.getByText("번역하기"));
  expect(fetchMock).not.toHaveBeenCalled();
});

test("사진 칸을 눌러도 앨범(편집 허용·quality 0.7), 카메라는 안 엶", async () => {
  render(<ImageTranslationScreen />);
  fireEvent.press(screen.getByLabelText("앨범에서 사진 고르기"));
  await waitFor(() => expect(mockLib).toHaveBeenCalledWith({ allowsEditing: true, quality: 0.7 }));
  expect(mockCamPerm).not.toHaveBeenCalled();
  expect(mockCam).not.toHaveBeenCalled();
});

test("카메라 권한 거부 알림: '찍으려면' 문구, 닫기·설정 열기 → 설정 앱", async () => {
  mockCamPerm.mockResolvedValueOnce({ status: "denied" });
  const settings = jest.spyOn(Linking, "openSettings").mockResolvedValue(undefined as never);
  render(<ImageTranslationScreen />);
  fireEvent.press(screen.getByText("사진 찍기"));
  await waitFor(() => expect(alertSpy).toHaveBeenCalled());
  const [title, msg, buttons] = alertSpy.mock.calls[0];
  expect(title).toBe("카메라 접근이 필요해요");
  expect(msg).toBe("번역할 사진을 찍으려면 설정에서 카메라 접근을 허용해 주세요.");
  expect(buttons.map((b: { text: string }) => b.text)).toEqual(["닫기", "설정 열기"]);
  buttons[1].onPress();
  expect(settings).toHaveBeenCalledTimes(1);
  settings.mockRestore();
});

test("앨범 권한 거부 문구는 '고르려면'", async () => {
  mockLibPerm.mockResolvedValueOnce({ status: "denied" });
  render(<ImageTranslationScreen />);
  fireEvent.press(screen.getByText("앨범에서 고르기"));
  await waitFor(() => expect(alertSpy).toHaveBeenCalled());
  expect(alertSpy.mock.calls[0][1]).toBe("번역할 사진을 고르려면 설정에서 사진 접근을 허용해 주세요.");
});

test("보낸 칸: image(uri·파일 이름·jpeg)·source·target, multipart 헤더 + 토큰", async () => {
  fetchMock.mockResolvedValueOnce(ok({ originalText: "a", translatedText: "b" }));
  render(<ImageTranslationScreen />);
  await pick();
  fireEvent.press(screen.getByText("번역하기"));
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  expect(parts()).toEqual([
    ["image", { uri: "file:///cache/menu.jpg", name: "menu.jpg", type: "image/jpeg" }],
    ["source", "ja"],
    ["target", "ko"],
  ]);
  expect(fetchMock.mock.calls[0][1].headers).toEqual({ "Content-Type": "multipart/form-data", Authorization: "Bearer tok" });
});

test("현재 동작 고정: 대문자 .PNG는 png로 못 알아보고 image/jpeg로 보냄", async () => {
  fetchMock.mockResolvedValueOnce(ok({ originalText: "a", translatedText: "b" }));
  render(<ImageTranslationScreen />);
  fireEvent.press(screen.getByText("사진 찍기"));
  await waitFor(() => expect(screen.queryByText(PLACEHOLDER)).toBeNull());
  fireEvent.press(screen.getByText("번역하기"));
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  expect(parts()[0][1]).toMatchObject({ name: "sign.PNG", type: "image/jpeg" });
});

test("번역 중 새 사진을 고르면 늦게 온 이전 결과는 버리고 로딩이 풀림", async () => {
  let resolve!: (v: unknown) => void;
  fetchMock.mockReturnValueOnce(new Promise((r) => (resolve = r)));
  render(<ImageTranslationScreen />);
  await pick();
  fireEvent.press(screen.getByText("번역하기"));
  await waitFor(() => expect(screen.queryByText("번역하기")).toBeNull());
  mockLib.mockResolvedValueOnce({ canceled: false, assets: [{ uri: "file:///cache/second.jpg" }] });
  fireEvent.press(screen.getByText("앨범에서 고르기"));
  await waitFor(() => expect(screen.getByText("번역하기")).toBeTruthy());
  await act(async () => resolve(ok({ originalText: "古い", translatedText: "옛 결과" })));
  expect(screen.queryByText("옛 결과")).toBeNull();
  expect(screen.queryByText("번역 결과")).toBeNull();
});

test("번역 중 방향을 바꾸면 늦은 결과·늦은 네트워크 오류 모두 버림", async () => {
  let reject!: (e: unknown) => void;
  fetchMock.mockReturnValueOnce(new Promise((_, r) => (reject = r)));
  render(<ImageTranslationScreen />);
  await pick();
  fireEvent.press(screen.getByText("번역하기"));
  await waitFor(() => expect(screen.queryByText("번역하기")).toBeNull());
  fireEvent.press(screen.getByLabelText("한국어에서 일본어로 번역 방향 바꾸기"));
  expect(screen.getByText("번역하기")).toBeTruthy();
  await act(async () => reject(new TypeError("Network request failed")));
  expect(screen.queryByText(/번역 요청 중 오류/)).toBeNull();
});

test("결과가 있을 때 새 사진을 고르면 원문·결과를 지움", async () => {
  fetchMock.mockResolvedValueOnce(ok({ originalText: "ラーメン", translatedText: "라멘" }));
  render(<ImageTranslationScreen />);
  await pick();
  fireEvent.press(screen.getByText("번역하기"));
  await screen.findByText("라멘");
  fireEvent.press(screen.getByText("앨범에서 고르기"));
  await waitFor(() => expect(screen.queryByText("라멘")).toBeNull());
  expect(screen.queryByText("원문")).toBeNull();
});

test("원문이 없으면 원문 칸 없이 번역 결과만", async () => {
  fetchMock.mockResolvedValueOnce(ok({ translatedText: "영업 중" }));
  render(<ImageTranslationScreen />);
  await pick();
  fireEvent.press(screen.getByText("번역하기"));
  expect(await screen.findByText("영업 중")).toBeTruthy();
  expect(screen.getByText("번역 결과")).toBeTruthy();
  expect(screen.queryByText("원문")).toBeNull();
});

test("200인데 본문이 JSON이 아니면 '번역 결과가 없어요'(오류 안내 아님)", async () => {
  fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => { throw new SyntaxError("bad"); } });
  render(<ImageTranslationScreen />);
  await pick();
  fireEvent.press(screen.getByText("번역하기"));
  expect(await screen.findByText("⚠️ 번역 결과가 없어요.")).toBeTruthy();
});

test("400인데 본문이 JSON이 아니어도 글자 없음 안내", async () => {
  fetchMock.mockResolvedValueOnce({ ok: false, status: 400, json: async () => { throw new SyntaxError("bad"); } });
  render(<ImageTranslationScreen />);
  await pick();
  fireEvent.press(screen.getByText("번역하기"));
  expect(await screen.findByText(/사진에서 글자를 찾지 못했어요/)).toBeTruthy();
});
