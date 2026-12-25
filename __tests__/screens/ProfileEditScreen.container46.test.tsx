// 프로필 편집 container(ProfileEditScreen.container) — useAuth·이미지 피커·업로드·view 목으로:
// 비로그인 null, canSave(바뀜·빈 닉네임), 저장 trim·goBack·실패 알림, 사진 권한 거부·취소·업로드 성공(미리보기)·실패,
// 저장 중 사진 막기, 떠난 뒤 늦은 성공은 goBack 안 함, 경로 값은 그리지 않음. 2026-12-25 오토파일럿(tests-screens-46)
import React from "react";
import { Alert } from "react-native";
import { render, act } from "@testing-library/react-native";
import * as ImagePicker from "expo-image-picker";
import ProfileEditScreenContainer from "@/screens/settings/ProfileEditScreen.container";

const mockNav = { goBack: jest.fn() };
jest.mock("@react-navigation/native", () => ({ useNavigation: () => mockNav }));

const mockUpdateProfile = jest.fn();
let mockUser: any = null;
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: mockUser, updateProfile: mockUpdateProfile }) }));

jest.mock("expo-image-picker", () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
  MediaTypeOptions: { Images: "Images" },
}));
const mockUpload = jest.fn();
jest.mock("@/screens/settings/hooks/useProfileUpload", () => ({ uploadProfileImage: (...a: unknown[]) => mockUpload(...a) }));

let mockProps: any = null;
jest.mock("@/screens/settings/ProfileEditScreen.view", () => ({
  __esModule: true,
  default: (p: any) => {
    mockProps = p;
    return null;
  },
}));

const perm = ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock;
const launch = ImagePicker.launchImageLibraryAsync as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockProps = null;
  mockUser = { id: "3", nickname: "여행자", email: "a@b.c", profile_image: "https://img/p.jpg" };
  perm.mockResolvedValue({ status: "granted" });
  launch.mockResolvedValue({ canceled: false, assets: [{ uri: "file:///new.jpg" }] });
});

test("비로그인이면 아무것도 그리지 않음", () => {
  mockUser = null;
  const r = render(<ProfileEditScreenContainer />);
  expect(mockProps).toBeNull();
  expect(r.toJSON()).toBeNull();
});

test("초기값: 닉네임·이메일·사진, 바뀐 게 없으면 저장 못 함", () => {
  render(<ProfileEditScreenContainer />);
  expect(mockProps.nickname).toBe("여행자");
  expect(mockProps.email).toBe("a@b.c");
  expect(mockProps.profileImage).toBe("https://img/p.jpg");
  expect(mockProps.canSave).toBe(false);
});

test("이메일·사진이 없으면 빈 문자열, 저장 경로 값(u1/…)은 그리지 않음", () => {
  mockUser = { id: "3", nickname: "a", email: null, profile_image: "u1/profile/x.jpg" };
  render(<ProfileEditScreenContainer />);
  expect(mockProps.email).toBe("");
  expect(mockProps.profileImage).toBe("");
});

test("닉네임을 바꾸면 저장 가능, 앞뒤 공백만 다르면 불가, 빈 닉네임 불가", () => {
  render(<ProfileEditScreenContainer />);
  act(() => mockProps.onChangeNickname("새이름"));
  expect(mockProps.canSave).toBe(true);
  act(() => mockProps.onChangeNickname("  여행자 "));
  expect(mockProps.canSave).toBe(false);
  act(() => mockProps.onChangeNickname("   "));
  expect(mockProps.canSave).toBe(false);
});

test("저장: 닉네임 trim해서 보내고 goBack", async () => {
  mockUpdateProfile.mockResolvedValue(undefined);
  render(<ProfileEditScreenContainer />);
  act(() => mockProps.onChangeNickname("  새이름  "));
  await act(async () => {
    await mockProps.onSave();
  });
  expect(mockUpdateProfile).toHaveBeenCalledWith({ nickname: "새이름", profile_image: "https://img/p.jpg" });
  expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  expect(mockProps.saving).toBe(false);
});

test("저장 실패: 한글 메시지는 그대로 알림, goBack 안 함", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  mockUpdateProfile.mockRejectedValue(new Error("로그인이 만료됐어요."));
  render(<ProfileEditScreenContainer />);
  await act(async () => {
    await mockProps.onSave();
  });
  expect(alert).toHaveBeenCalledWith("저장하지 못했어요", "로그인이 만료됐어요.");
  expect(mockNav.goBack).not.toHaveBeenCalled();
});

test("저장 실패: 영어 메시지는 기본 문구로", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  mockUpdateProfile.mockRejectedValue(new Error("Network request failed"));
  render(<ProfileEditScreenContainer />);
  await act(async () => {
    await mockProps.onSave();
  });
  expect(alert).toHaveBeenCalledWith("저장하지 못했어요", "잠시 후 다시 해 주세요.");
});

test("저장 중에 다시 누르면 무시, 저장 중엔 사진도 못 고름", async () => {
  let resolve!: () => void;
  mockUpdateProfile.mockReturnValue(new Promise<void>((r) => (resolve = r)));
  render(<ProfileEditScreenContainer />);
  act(() => {
    mockProps.onSave();
  });
  expect(mockProps.saving).toBe(true);
  await act(async () => {
    await mockProps.onSave();
    await mockProps.onPickImage();
  });
  expect(mockUpdateProfile).toHaveBeenCalledTimes(1);
  expect(perm).not.toHaveBeenCalled();
  await act(async () => resolve());
  expect(mockProps.saving).toBe(false);
});

test("저장이 끝나기 전에 화면을 떠나면 늦은 성공이 goBack을 부르지 않음", async () => {
  let resolve!: () => void;
  mockUpdateProfile.mockReturnValue(new Promise<void>((r) => (resolve = r)));
  const r = render(<ProfileEditScreenContainer />);
  act(() => {
    mockProps.onSave();
  });
  r.unmount();
  await act(async () => resolve());
  expect(mockNav.goBack).not.toHaveBeenCalled();
});

test("사진 권한 거부: 안내 알림, 피커 안 엶", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  perm.mockResolvedValue({ status: "denied" });
  render(<ProfileEditScreenContainer />);
  await act(async () => {
    await mockProps.onPickImage();
  });
  expect(alert.mock.calls[0][0]).toBe("사진 권한이 필요해요");
  expect(launch).not.toHaveBeenCalled();
});

test("피커 취소면 업로드 안 함", async () => {
  launch.mockResolvedValue({ canceled: true, assets: [] });
  render(<ProfileEditScreenContainer />);
  await act(async () => {
    await mockProps.onPickImage();
  });
  expect(mockUpload).not.toHaveBeenCalled();
  expect(mockProps.uploading).toBe(false);
});

test("업로드 성공: 숫자 userId로 올리고, 경로 값을 저장하되 화면은 로컬 미리보기", async () => {
  mockUpload.mockResolvedValue("u1/profile/new.jpg");
  mockUpdateProfile.mockResolvedValue(undefined);
  render(<ProfileEditScreenContainer />);
  await act(async () => {
    await mockProps.onPickImage();
  });
  expect(mockUpload).toHaveBeenCalledWith(3, "file:///new.jpg");
  expect(launch).toHaveBeenCalledWith(expect.objectContaining({ allowsEditing: true, aspect: [1, 1], quality: 0.8 }));
  expect(mockProps.profileImage).toBe("file:///new.jpg");
  expect(mockProps.canSave).toBe(true);
  await act(async () => {
    await mockProps.onSave();
  });
  expect(mockUpdateProfile).toHaveBeenCalledWith({ nickname: "여행자", profile_image: "u1/profile/new.jpg" });
});

test("업로드 실패: 알림, 사진 그대로, uploading 해제", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  mockUpload.mockRejectedValue(new Error("x"));
  render(<ProfileEditScreenContainer />);
  await act(async () => {
    await mockProps.onPickImage();
  });
  expect(alert).toHaveBeenCalledWith("사진을 올리지 못했어요", "잠시 후 다시 해 주세요.");
  expect(mockProps.profileImage).toBe("https://img/p.jpg");
  expect(mockProps.uploading).toBe(false);
});

test("뒤로는 goBack", () => {
  render(<ProfileEditScreenContainer />);
  act(() => mockProps.onBack());
  expect(mockNav.goBack).toHaveBeenCalledTimes(1);
});
