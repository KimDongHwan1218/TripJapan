// 프로필 편집 container 직접 테스트(35차) — view·이미지 피커·업로드는 가짜로. 저장 가능 판정(바뀜·빈 닉네임),
// 저장 성공·실패·겹쳐 누르기, 사진 권한 거부·취소·업로드 성공(미리보기는 로컬 uri)·실패, 떠난 뒤 늦은 결과 무시를 본다.
import React from "react";
import { Alert } from "react-native";
import { render, act } from "@testing-library/react-native";

const mockGoBack = jest.fn();
jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ goBack: mockGoBack }) }));

let mockLast: any = null;
const mockViewRender = jest.fn();
jest.mock("@/screens/settings/ProfileEditScreen.view", () => ({
  __esModule: true,
  default: (props: any) => {
    mockLast = props;
    mockViewRender();
    return null;
  },
}));

const mockUpdate = jest.fn();
let mockUser: any = null;
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: mockUser, updateProfile: mockUpdate }) }));
const mockUpload = jest.fn();
jest.mock("@/screens/settings/hooks/useProfileUpload", () => ({ uploadProfileImage: (...a: unknown[]) => mockUpload(...a) }));
const mockPerm = jest.fn();
const mockLaunch = jest.fn();
jest.mock("expo-image-picker", () => ({
  requestMediaLibraryPermissionsAsync: () => mockPerm(),
  launchImageLibraryAsync: (o: unknown) => mockLaunch(o),
  MediaTypeOptions: { Images: "Images" },
}));

import ProfileEditScreenContainer from "@/screens/settings/ProfileEditScreen.container";

const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

let alertSpy: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  mockLast = null;
  mockUser = { id: "12", nickname: "하늘", email: "sky@example.com", profile_image: "https://img.example.org/me.jpg" };
  mockPerm.mockResolvedValue({ status: "granted" });
  mockLaunch.mockResolvedValue({ canceled: false, assets: [{ uri: "file:///new.jpg" }] });
  mockUpload.mockResolvedValue("u12/profile/new.jpg");
  mockUpdate.mockResolvedValue(undefined);
  alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
});
afterEach(() => alertSpy.mockRestore());

describe("ProfileEditScreen.container", () => {
  test("로그인 안 됐으면 아무것도 안 그림", () => {
    mockUser = null;
    render(<ProfileEditScreenContainer />);
    expect(mockViewRender).not.toHaveBeenCalled();
  });

  test("처음 값 — 닉네임·이메일·사진, 바뀐 게 없어 저장 불가", () => {
    render(<ProfileEditScreenContainer />);
    expect(mockLast).toMatchObject({
      nickname: "하늘",
      email: "sky@example.com",
      profileImage: "https://img.example.org/me.jpg",
      uploading: false,
      saving: false,
      canSave: false,
    });
  });

  test("그릴 수 없는 저장 경로(u1/profile/..)는 빈 사진으로", () => {
    mockUser = { ...mockUser, profile_image: "u12/profile/old.jpg" };
    render(<ProfileEditScreenContainer />);
    expect(mockLast.profileImage).toBe("");
  });

  test("이메일·닉네임이 없어도 빈 글자로", () => {
    mockUser = { id: "12" };
    render(<ProfileEditScreenContainer />);
    expect(mockLast.nickname).toBe("");
    expect(mockLast.email).toBe("");
    expect(mockLast.canSave).toBe(false);
  });

  test("닉네임을 바꾸면 저장 가능, 공백뿐이거나 앞뒤 공백만 다르면 불가", () => {
    render(<ProfileEditScreenContainer />);
    act(() => mockLast.onChangeNickname("바다"));
    expect(mockLast.canSave).toBe(true);
    act(() => mockLast.onChangeNickname("   "));
    expect(mockLast.canSave).toBe(false);
    act(() => mockLast.onChangeNickname(" 하늘 "));
    expect(mockLast.canSave).toBe(false);
  });

  test("저장 — 다듬은 닉네임과 사진으로 updateProfile 뒤 뒤로", async () => {
    render(<ProfileEditScreenContainer />);
    act(() => mockLast.onChangeNickname("  바다 "));
    await act(async () => {
      await mockLast.onSave();
    });
    expect(mockUpdate).toHaveBeenCalledWith({ nickname: "바다", profile_image: "https://img.example.org/me.jpg" });
    expect(mockGoBack).toHaveBeenCalledTimes(1);
    expect(mockLast.saving).toBe(false);
  });

  test("저장 실패 — 알림, 뒤로 안 감, saving 풀림", async () => {
    mockUpdate.mockRejectedValueOnce(new Error("Network request failed"));
    render(<ProfileEditScreenContainer />);
    act(() => mockLast.onChangeNickname("바다"));
    await act(async () => {
      await mockLast.onSave();
    });
    expect(alertSpy).toHaveBeenCalledWith("저장하지 못했어요", expect.any(String));
    expect(mockGoBack).not.toHaveBeenCalled();
    expect(mockLast.saving).toBe(false);
  });

  test("저장 중 겹쳐 누르면 한 번만, 저장 중엔 사진 고르기도 막힘", async () => {
    const d = deferred<void>();
    mockUpdate.mockReturnValueOnce(d.promise);
    render(<ProfileEditScreenContainer />);
    act(() => mockLast.onChangeNickname("바다"));
    let p!: Promise<void>;
    act(() => {
      p = mockLast.onSave();
    });
    expect(mockLast.saving).toBe(true);
    await act(async () => {
      await mockLast.onSave();
      await mockLast.onPickImage();
    });
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    expect(mockPerm).not.toHaveBeenCalled();
    await act(async () => {
      d.resolve();
      await p;
    });
    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });

  test("저장 중 화면을 떠나면 늦게 온 성공이 goBack을 또 부르지 않음", async () => {
    const d = deferred<void>();
    mockUpdate.mockReturnValueOnce(d.promise);
    const { unmount } = render(<ProfileEditScreenContainer />);
    act(() => mockLast.onChangeNickname("바다"));
    let p!: Promise<void>;
    act(() => {
      p = mockLast.onSave();
    });
    unmount();
    await act(async () => {
      d.resolve();
      await p;
    });
    expect(mockGoBack).not.toHaveBeenCalled();
  });

  test("사진 권한 거부 — 알림만, 피커 안 열림", async () => {
    mockPerm.mockResolvedValueOnce({ status: "denied" });
    render(<ProfileEditScreenContainer />);
    await act(async () => {
      await mockLast.onPickImage();
    });
    expect(alertSpy).toHaveBeenCalledWith("사진 권한이 필요해요", expect.any(String));
    expect(mockLaunch).not.toHaveBeenCalled();
  });

  test("피커 옵션은 정사각 편집, 취소하면 업로드 안 함", async () => {
    mockLaunch.mockResolvedValueOnce({ canceled: true, assets: [] });
    render(<ProfileEditScreenContainer />);
    await act(async () => {
      await mockLast.onPickImage();
    });
    expect(mockLaunch).toHaveBeenCalledWith(expect.objectContaining({ allowsEditing: true, aspect: [1, 1], mediaTypes: "Images" }));
    expect(mockUpload).not.toHaveBeenCalled();
    expect(mockLast.uploading).toBe(false);
  });

  test("업로드 성공 — 숫자 id로 올리고 미리보기는 로컬 uri, 저장엔 받은 경로", async () => {
    render(<ProfileEditScreenContainer />);
    await act(async () => {
      await mockLast.onPickImage();
    });
    expect(mockUpload).toHaveBeenCalledWith(12, "file:///new.jpg");
    expect(mockLast.profileImage).toBe("file:///new.jpg");
    expect(mockLast.canSave).toBe(true);
    expect(mockLast.uploading).toBe(false);
    await act(async () => {
      await mockLast.onSave();
    });
    expect(mockUpdate).toHaveBeenCalledWith({ nickname: "하늘", profile_image: "u12/profile/new.jpg" });
  });

  test("업로드 중엔 uploading true, 그동안 저장 막힘", async () => {
    const d = deferred<string>();
    mockUpload.mockReturnValueOnce(d.promise);
    render(<ProfileEditScreenContainer />);
    let p!: Promise<void>;
    await act(async () => {
      p = mockLast.onPickImage();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(mockLast.uploading).toBe(true);
    await act(async () => {
      await mockLast.onSave();
    });
    expect(mockUpdate).not.toHaveBeenCalled();
    await act(async () => {
      d.resolve("u12/profile/x.jpg");
      await p;
    });
    expect(mockLast.uploading).toBe(false);
  });

  test("업로드 실패 — 알림, 사진 그대로", async () => {
    mockUpload.mockRejectedValueOnce(new Error("500"));
    render(<ProfileEditScreenContainer />);
    await act(async () => {
      await mockLast.onPickImage();
    });
    expect(alertSpy).toHaveBeenCalledWith("사진을 올리지 못했어요", expect.any(String));
    expect(mockLast.profileImage).toBe("https://img.example.org/me.jpg");
    expect(mockLast.uploading).toBe(false);
  });

  test("뒤로", () => {
    render(<ProfileEditScreenContainer />);
    mockLast.onBack();
    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });
});
