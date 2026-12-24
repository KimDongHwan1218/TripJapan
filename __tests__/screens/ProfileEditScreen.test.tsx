// 프로필 편집 — container를 통째로(AuthContext·expo-image-picker·업로드 훅 목).
// 바꾼 게 없거나 닉네임이 비면 저장이 안 눌림, 저장하면 앞뒤 공백을 뺀 닉네임으로 updateProfile → 뒤로,
// 저장 실패(401 만료·500)면 알림 + 화면에 남음(뒤로 안 감), 사진 권한 거부면 안내, 업로드 실패면 알림, 성공이면 미리보기는 로컬 사진.
// 비로그인이면 아무것도 안 그림. 화면 글자에 가나 없음. 2026-12-24 오토파일럿(tests-screens-9). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { Alert } from "react-native";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import ProfileEditScreen from "@/screens/settings/ProfileEditScreen";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
}));

const mockUpdateProfile = jest.fn();
let mockUser: Record<string, unknown> | null = null;
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: mockUser, updateProfile: mockUpdateProfile }) }));

const mockPerm = jest.fn();
const mockLaunch = jest.fn();
jest.mock("expo-image-picker", () => ({
  requestMediaLibraryPermissionsAsync: () => mockPerm(),
  launchImageLibraryAsync: () => mockLaunch(),
  MediaTypeOptions: { Images: "Images" },
}));
const mockUpload = jest.fn();
jest.mock("@/screens/settings/hooks/useProfileUpload", () => ({ uploadProfileImage: (...a: unknown[]) => mockUpload(...a) }));

const KANA = /[\u3040-\u30ff]/;
const allText = () => JSON.stringify(screen.toJSON());

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
  mockUser = { id: "3", nickname: "도쿄러버", email: "me@example.com", profile_image: "" };
});

test("비로그인이면 아무것도 그리지 않음", () => {
  mockUser = null;
  render(<ProfileEditScreen />);
  expect(screen.toJSON()).toBeNull();
});

test("처음엔 닉네임·이메일·미리보기 줄을 그리고, 바꾼 게 없으면 저장이 안 눌림. 가나 없음", () => {
  render(<ProfileEditScreen />);
  expect(screen.getByDisplayValue("도쿄러버")).toBeTruthy();
  expect(screen.getByText("me@example.com")).toBeTruthy();
  expect(screen.getByText("도쿄러버 · 방금 · 댓글 0")).toBeTruthy();
  expect(screen.getByText("4/20")).toBeTruthy();
  fireEvent.press(screen.getByText("저장"));
  expect(mockUpdateProfile).not.toHaveBeenCalled();
  expect(allText()).not.toMatch(KANA);
});

test("닉네임을 공백만 남기면 저장이 안 눌리고 미리보기는 '닉네임'", () => {
  render(<ProfileEditScreen />);
  fireEvent.changeText(screen.getByDisplayValue("도쿄러버"), "   ");
  expect(screen.getByText("닉네임 · 방금 · 댓글 0")).toBeTruthy();
  fireEvent.press(screen.getByText("저장"));
  expect(mockUpdateProfile).not.toHaveBeenCalled();
});

test("닉네임을 바꿔 저장하면 앞뒤 공백을 빼서 updateProfile → 뒤로", async () => {
  mockUpdateProfile.mockResolvedValueOnce(undefined);
  render(<ProfileEditScreen />);
  fireEvent.changeText(screen.getByDisplayValue("도쿄러버"), "  오사카러버 ");
  fireEvent.press(screen.getByText("저장"));
  await waitFor(() => expect(mockNav.goBack).toHaveBeenCalledTimes(1));
  expect(mockUpdateProfile).toHaveBeenCalledWith({ nickname: "오사카러버", profile_image: "" });
  expect(Alert.alert).not.toHaveBeenCalled();
});

test.each([
  ["401(로그인 만료)", "로그인이 만료됐어요"],
  ["500", "Internal Server Error"],
])("저장이 %s로 실패하면 알림 + 화면에 남음(뒤로 안 감), 다시 누르면 다시 저장", async (_label, message) => {
  mockUpdateProfile.mockRejectedValueOnce(new Error(message)).mockResolvedValueOnce(undefined);
  render(<ProfileEditScreen />);
  fireEvent.changeText(screen.getByDisplayValue("도쿄러버"), "새이름");
  fireEvent.press(screen.getByText("저장"));
  await waitFor(() => expect(Alert.alert).toHaveBeenCalledTimes(1));
  const [title, body] = (Alert.alert as jest.Mock).mock.calls[0];
  expect(title).toBe("저장하지 못했어요");
  // 영어 오류는 그대로 보이지 않고 한국어 안내로(errorText)
  expect(body).not.toMatch(/[A-Za-z]{4,}/);
  expect(mockNav.goBack).not.toHaveBeenCalled();
  // 다시 시도
  await waitFor(() => expect(screen.getByText("저장")).toBeTruthy());
  fireEvent.press(screen.getByText("저장"));
  await waitFor(() => expect(mockNav.goBack).toHaveBeenCalledTimes(1));
  expect(mockUpdateProfile).toHaveBeenCalledTimes(2);
});

test("사진 권한을 거부하면 안내 알림, 앨범은 안 열림", async () => {
  mockPerm.mockResolvedValueOnce({ status: "denied" });
  render(<ProfileEditScreen />);
  fireEvent.press(screen.getByLabelText("프로필 사진 바꾸기"));
  await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith("사진 권한이 필요해요", expect.any(String)));
  expect(mockLaunch).not.toHaveBeenCalled();
});

test("사진 업로드가 실패하면 알림, 저장은 여전히 안 눌림(바뀐 게 없음)", async () => {
  mockPerm.mockResolvedValueOnce({ status: "granted" });
  mockLaunch.mockResolvedValueOnce({ canceled: false, assets: [{ uri: "file:///p.jpg" }] });
  mockUpload.mockRejectedValueOnce(new Error("500"));
  render(<ProfileEditScreen />);
  fireEvent.press(screen.getByLabelText("프로필 사진 바꾸기"));
  await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith("사진을 올리지 못했어요", expect.any(String)));
  expect(mockUpload).toHaveBeenCalledWith(3, "file:///p.jpg");
  await waitFor(() => expect(screen.queryByText("사진을 올리는 중이에요")).toBeNull());
  fireEvent.press(screen.getByText("저장"));
  expect(mockUpdateProfile).not.toHaveBeenCalled();
});

test("사진을 올리면 미리보기는 고른 로컬 사진, 저장 값은 서버 경로", async () => {
  mockPerm.mockResolvedValueOnce({ status: "granted" });
  mockLaunch.mockResolvedValueOnce({ canceled: false, assets: [{ uri: "file:///p.jpg" }] });
  mockUpload.mockResolvedValueOnce("u3/profile/p.jpg");
  mockUpdateProfile.mockResolvedValueOnce(undefined);
  render(<ProfileEditScreen />);
  fireEvent.press(screen.getByLabelText("프로필 사진 바꾸기"));
  await waitFor(() => expect(screen.queryByText("사진을 올리는 중이에요")).toBeNull());
  await waitFor(() => expect(allText()).toContain("file:///p.jpg"));
  fireEvent.press(screen.getByText("저장"));
  await waitFor(() => expect(mockUpdateProfile).toHaveBeenCalledWith({ nickname: "도쿄러버", profile_image: "u3/profile/p.jpg" }));
});

test("앨범에서 취소하면 업로드 안 함", async () => {
  mockPerm.mockResolvedValueOnce({ status: "granted" });
  mockLaunch.mockResolvedValueOnce({ canceled: true, assets: [] });
  render(<ProfileEditScreen />);
  fireEvent.press(screen.getByLabelText("프로필 사진 바꾸기"));
  await waitFor(() => expect(mockLaunch).toHaveBeenCalled());
  expect(mockUpload).not.toHaveBeenCalled();
});
