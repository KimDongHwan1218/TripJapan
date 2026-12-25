// 이미지 번역 — 한 파일 화면이라 fetch·expo-image-picker 목으로 통째로.
// 사진 없으면 번역하기가 안 눌림, 권한 거부면 안내(카메라·앨범 따로), 번역 중엔 버튼 대신 로딩,
// 401·400·413·500·네트워크 오류마다 다른 한국어 안내(다시 누르면 다시 요청), 성공이면 원문·번역 결과, 토큰을 Authorization에 붙임,
// 언어를 바꾸면 결과를 지움. 화면 글자에 가나 없음. 2026-12-24 오토파일럿(tests-screens-9). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { Alert } from "react-native";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import ImageTranslationScreen from "@/screens/home/translation/ImageTranslationScreen";

// 이 화면은 번역 서버 주소(TRANSLATION_SERVER_URL)를 씀 — 공통 목엔 없어서 덮음
jest.mock("@/config/env", () => ({ ENV: { API_BASE_URL: "https://api.test", TRANSLATION_SERVER_URL: "https://tr.test" } }));
const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
}));
let mockToken: string | null = "tok";
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ accessToken: mockToken }) }));

const mockLibPerm = jest.fn();
const mockCamPerm = jest.fn();
const mockLib = jest.fn();
const mockCam = jest.fn();
jest.mock("expo-image-picker", () => ({
  requestMediaLibraryPermissionsAsync: () => mockLibPerm(),
  requestCameraPermissionsAsync: () => mockCamPerm(),
  launchImageLibraryAsync: () => mockLib(),
  launchCameraAsync: () => mockCam(),
}));

const KANA = /[\u3040-\u30ff]/;
const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = (status: number) => ({ ok: false, status, json: async () => ({ error: "x" }) });
const fetchMock = jest.fn();
// jest(node)의 FormData는 RN과 달라 {uri,name,type} 객체를 글자로 바꿈 — 보낸 칸을 그대로 모으는 가짜로
class FakeFormData {
  _parts: [string, unknown][] = [];
  append(k: string, v: unknown) {
    this._parts.push([k, v]);
  }
}

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  global.FormData = FakeFormData as unknown as typeof FormData;
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
  mockToken = "tok";
  mockLibPerm.mockResolvedValue({ status: "granted" });
  mockCamPerm.mockResolvedValue({ status: "granted" });
  mockLib.mockResolvedValue({ canceled: false, assets: [{ uri: "file:///menu.jpg" }] });
  mockCam.mockResolvedValue({ canceled: false, assets: [{ uri: "file:///cam.png" }] });
});

async function pickFromLibrary() {
  fireEvent.press(screen.getByText("앨범에서 고르기"));
  await waitFor(() => expect(screen.queryByText("메뉴판·간판 사진을 골라 주세요")).toBeNull());
}

test("처음엔 안내 칸 + 일본어→한국어, 사진이 없으면 번역하기가 요청을 안 보냄. 가나 없음", () => {
  render(<ImageTranslationScreen />);
  expect(screen.getByText("메뉴판·간판 사진을 골라 주세요")).toBeTruthy();
  expect(screen.getByText("일본어")).toBeTruthy();
  expect(screen.getByText("한국어")).toBeTruthy();
  fireEvent.press(screen.getByText("번역하기"));
  expect(fetchMock).not.toHaveBeenCalled();
  expect(JSON.stringify(screen.toJSON())).not.toMatch(KANA);
});

test("앨범 권한 거부면 '사진 접근이 필요해요', 카메라 거부면 '카메라 접근이 필요해요'", async () => {
  mockLibPerm.mockResolvedValueOnce({ status: "denied" });
  mockCamPerm.mockResolvedValueOnce({ status: "denied" });
  render(<ImageTranslationScreen />);
  fireEvent.press(screen.getByText("앨범에서 고르기"));
  await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith("사진 접근이 필요해요", expect.any(String), expect.any(Array)));
  fireEvent.press(screen.getByText("사진 찍기"));
  await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith("카메라 접근이 필요해요", expect.any(String), expect.any(Array)));
  expect(mockLib).not.toHaveBeenCalled();
  expect(mockCam).not.toHaveBeenCalled();
});

test("성공이면 원문·번역 결과를 그리고, 토큰·방향(ja→ko)을 보냄", async () => {
  let resolve!: (v: unknown) => void;
  fetchMock.mockReturnValueOnce(new Promise((r) => (resolve = r)));
  render(<ImageTranslationScreen />);
  await pickFromLibrary();
  fireEvent.press(screen.getByText("번역하기"));
  // 번역 중엔 버튼 글자 대신 로딩
  await waitFor(() => expect(screen.queryByText("번역하기")).toBeNull());
  resolve(ok({ originalText: "ラーメン", translatedText: "라멘" }));
  await waitFor(() => expect(screen.getByText("라멘")).toBeTruthy());
  expect(screen.getByText("원문")).toBeTruthy();
  expect(screen.getByText("번역하기")).toBeTruthy();
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("https://tr.test/translate/image");
  expect(init.headers.Authorization).toBe("Bearer tok");
  const form = init.body as FakeFormData;
  expect(form._parts).toEqual(expect.arrayContaining([["source", "ja"], ["target", "ko"]]));
});

test.each([
  [401, "로그인이 풀렸어요"],
  [400, "글자를 찾지 못했어요"],
  [413, "사진이 너무 커요"],
  [500, "번역하지 못했어요"],
])("%i이면 그에 맞는 안내, 다시 누르면 다시 요청해 결과를 그림", async (status, msg) => {
  fetchMock.mockResolvedValueOnce(fail(status)).mockResolvedValueOnce(ok({ originalText: "x", translatedText: "다시 됨" }));
  render(<ImageTranslationScreen />);
  await pickFromLibrary();
  fireEvent.press(screen.getByText("번역하기"));
  await waitFor(() => expect(screen.getByText(new RegExp(msg))).toBeTruthy());
  // 오류에서 원문 칸은 안 그림
  expect(screen.queryByText("원문")).toBeNull();
  fireEvent.press(screen.getByText("번역하기"));
  await waitFor(() => expect(screen.getByText("다시 됨")).toBeTruthy());
  expect(screen.queryByText(new RegExp(msg))).toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test("네트워크 오류면 '번역 요청 중 오류가 생겼어요'", async () => {
  fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
  render(<ImageTranslationScreen />);
  await pickFromLibrary();
  fireEvent.press(screen.getByText("번역하기"));
  await waitFor(() => expect(screen.getByText(/번역 요청 중 오류가 생겼어요/)).toBeTruthy());
});

test("200인데 번역 글자가 없으면 '번역 결과가 없어요'", async () => {
  fetchMock.mockResolvedValueOnce(ok({}));
  render(<ImageTranslationScreen />);
  await pickFromLibrary();
  fireEvent.press(screen.getByText("번역하기"));
  await waitFor(() => expect(screen.getByText(/번역 결과가 없어요/)).toBeTruthy());
});

test("언어를 바꾸면 결과를 지우고 다음 요청은 ko→ja, 비로그인이면 Authorization 없음", async () => {
  mockToken = null;
  fetchMock.mockResolvedValue(ok({ originalText: "a", translatedText: "첫 결과" }));
  render(<ImageTranslationScreen />);
  await pickFromLibrary();
  fireEvent.press(screen.getByText("번역하기"));
  await waitFor(() => expect(screen.getByText("첫 결과")).toBeTruthy());
  fireEvent.press(screen.getByLabelText("한국어에서 일본어로 번역 방향 바꾸기"));
  expect(screen.queryByText("첫 결과")).toBeNull();
  fireEvent.press(screen.getByText("번역하기"));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  const [, init] = fetchMock.mock.calls[1];
  expect(init.headers.Authorization).toBeUndefined();
  expect((init.body as { _parts: [string, unknown][] })._parts).toEqual(expect.arrayContaining([["source", "ko"], ["target", "ja"]]));
});

test("카메라로 찍은 png는 image/png로 보냄", async () => {
  fetchMock.mockResolvedValueOnce(ok({ originalText: "a", translatedText: "b" }));
  render(<ImageTranslationScreen />);
  fireEvent.press(screen.getByText("사진 찍기"));
  await waitFor(() => expect(screen.queryByText("메뉴판·간판 사진을 골라 주세요")).toBeNull());
  fireEvent.press(screen.getByText("번역하기"));
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  const parts = (fetchMock.mock.calls[0][1].body as { _parts: [string, { name: string; type: string }][] })._parts;
  expect(parts[0][1]).toMatchObject({ name: "cam.png", type: "image/png" });
});

// 2026-12-25 design-trim-image-translation: 오류는 '번역 결과' 칸이 아니라 따로(알림 역할), 안내 글에 ⚠️ 없음
test("오류면 '번역 결과' 칸 없이 알림 역할 안내만, ⚠️ 글자 없음", async () => {
  fetchMock.mockResolvedValueOnce(fail(500));
  render(<ImageTranslationScreen />);
  await pickFromLibrary();
  fireEvent.press(screen.getByText("번역하기"));
  await waitFor(() => expect(screen.getByText(/번역하지 못했어요/)).toBeTruthy());
  expect(screen.queryByText("번역 결과")).toBeNull();
  expect(screen.getByRole("alert")).toBeTruthy();
  expect(JSON.stringify(screen.toJSON())).not.toMatch(/⚠️/);
});

test("버튼마다 읽기 이름 — 사진 없으면 번역하기가 막힘으로 읽히고, 고른 뒤엔 사진 칸 이름이 바뀜", async () => {
  render(<ImageTranslationScreen />);
  expect(screen.getByRole("button", { name: "사진 찍기" })).toBeTruthy();
  expect(screen.getByLabelText("앨범에서 사진 고르기")).toBeTruthy();
  expect(screen.getByRole("button", { name: "번역하기" }).props.accessibilityState).toMatchObject({ disabled: true });
  await pickFromLibrary();
  expect(screen.getByLabelText("고른 사진, 눌러서 다른 사진 고르기")).toBeTruthy();
  expect(screen.getByRole("button", { name: "번역하기" }).props.accessibilityState).toMatchObject({ disabled: false });
});

test("번역 중엔 버튼이 '번역 중'(busy)으로 읽힘", async () => {
  fetchMock.mockReturnValueOnce(new Promise(() => {}));
  render(<ImageTranslationScreen />);
  await pickFromLibrary();
  fireEvent.press(screen.getByText("번역하기"));
  await waitFor(() => expect(screen.getByRole("button", { name: "번역 중" })).toBeTruthy());
  expect(screen.getByRole("button", { name: "번역 중" }).props.accessibilityState).toMatchObject({ busy: true });
});
