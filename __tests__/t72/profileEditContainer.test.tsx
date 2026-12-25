// 72차: 프로필 편집 컨테이너(ProfileEditScreen.container) — view는 가짜로 두고 넘기는 props만 본다.
// 로그인 없음, 저장 가능 여부(공백·바뀐 것 없음), 사진 권한·취소·업로드 실패, 저장 실패 문구, 겹쳐 누르기,
// 화면 떠난 뒤 늦게 온 결과 무시 위주. 코드 동작은 바꾸지 않음.
import React from "react";
import { Alert } from "react-native";
import { render, act } from "@testing-library/react-native";

const mockNav: any = { goBack: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
}));
jest.mock("@/contexts/AuthContext", () => ({ useAuth: jest.fn() }));
jest.mock("expo-image-picker", () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
  MediaTypeOptions: { Images: "Images" },
}));
jest.mock("@/screens/settings/hooks/useProfileUpload", () => ({ uploadProfileImage: jest.fn() }));

let mockViewProps: any = null;
jest.mock("@/screens/settings/ProfileEditScreen.view", () => (p: any) => {
  mockViewProps = p;
  return null;
});

import * as ImagePicker from "expo-image-picker";
import { useAuth } from "@/contexts/AuthContext";
import { uploadProfileImage } from "@/screens/settings/hooks/useProfileUpload";
import ProfileEditContainer from "@/screens/settings/ProfileEditScreen.container";

const mUseAuth = useAuth as jest.Mock;
const mPerm = ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock;
const mLaunch = ImagePicker.launchImageLibraryAsync as jest.Mock;
const mUpload = uploadProfileImage as jest.Mock;

let updateProfile: jest.Mock;
let alertSpy: jest.SpyInstance;

const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: any) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const setUser = (user: any) => mUseAuth.mockReturnValue({ user, updateProfile });

beforeEach(() => {
  jest.clearAllMocks();
  mockViewProps = null;
  updateProfile = jest.fn(async () => {});
  setUser({ id: "3", nickname: "동환", email: "a@b.c", profile_image: "https://x/p.jpg" });
  mPerm.mockResolvedValue({ status: "granted" });
  mLaunch.mockResolvedValue({ canceled: false, assets: [{ uri: "file:///new.jpg" }] });
  mUpload.mockResolvedValue("u3/profile/new.jpg");
  alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
});
afterEach(() => alertSpy.mockRestore());

const typeNick = (v: string) => act(() => mockViewProps.onChangeNickname(v));

describe("처음 값", () => {
  it("로그인 정보가 없으면 아무것도 그리지 않음", () => {
    setUser(null);
    const r = render(<ProfileEditContainer />);
    expect(mockViewProps).toBeNull();
    expect(r.toJSON()).toBeNull();
  });
  it("닉네임·이메일·사진을 넘기고 처음엔 저장 못 함", () => {
    render(<ProfileEditContainer />);
    expect(mockViewProps).toMatchObject({ nickname: "동환", email: "a@b.c", profileImage: "https://x/p.jpg", uploading: false, saving: false, canSave: false });
  });
  it("이메일·닉네임·사진이 없으면 빈 문자열", () => {
    setUser({ id: "3" });
    render(<ProfileEditContainer />);
    expect(mockViewProps).toMatchObject({ nickname: "", email: "", profileImage: "" });
  });
  it("저장된 사진이 주소가 아닌 경로(u3/profile/…)면 그리지 않음", () => {
    setUser({ id: "3", nickname: "동환", profile_image: "u3/profile/old.jpg" });
    render(<ProfileEditContainer />);
    expect(mockViewProps.profileImage).toBe("");
  });
});

describe("저장 가능 여부", () => {
  it("닉네임을 바꾸면 저장 가능", () => {
    render(<ProfileEditContainer />);
    typeNick("새이름");
    expect(mockViewProps.canSave).toBe(true);
  });
  it("앞뒤 공백만 붙이면 바뀐 게 아님", () => {
    render(<ProfileEditContainer />);
    typeNick("  동환  ");
    expect(mockViewProps.canSave).toBe(false);
  });
  it("공백만 남기면 저장 못 함", () => {
    render(<ProfileEditContainer />);
    typeNick("   ");
    expect(mockViewProps.canSave).toBe(false);
  });
  it("원래 닉네임이 없을 때 새로 쓰면 저장 가능", () => {
    setUser({ id: "3", nickname: null, profile_image: null });
    render(<ProfileEditContainer />);
    typeNick("처음");
    expect(mockViewProps.canSave).toBe(true);
  });
  it("원래 닉네임이 없고 사진만 바꾸면 닉네임이 비어 저장 못 함", async () => {
    setUser({ id: "3", nickname: null, profile_image: null });
    render(<ProfileEditContainer />);
    await act(async () => mockViewProps.onPickImage());
    expect(mockViewProps.canSave).toBe(false);
  });
});

describe("사진 고르기", () => {
  it("권한이 없으면 안내만 하고 고르기 창을 열지 않음", async () => {
    mPerm.mockResolvedValue({ status: "denied" });
    render(<ProfileEditContainer />);
    await act(async () => mockViewProps.onPickImage());
    expect(alertSpy).toHaveBeenCalledWith("사진 권한이 필요해요", expect.any(String));
    expect(mLaunch).not.toHaveBeenCalled();
  });
  it("고르기 창은 정사각형 편집·0.8 품질", async () => {
    render(<ProfileEditContainer />);
    await act(async () => mockViewProps.onPickImage());
    expect(mLaunch).toHaveBeenCalledWith({ mediaTypes: "Images", allowsEditing: true, aspect: [1, 1], quality: 0.8 });
  });
  it("취소하면 업로드 안 함", async () => {
    mLaunch.mockResolvedValue({ canceled: true, assets: null });
    render(<ProfileEditContainer />);
    await act(async () => mockViewProps.onPickImage());
    expect(mUpload).not.toHaveBeenCalled();
    expect(mockViewProps.uploading).toBe(false);
  });
  it("사용자 id를 숫자로 바꿔 업로드, 화면엔 로컬 사진", async () => {
    render(<ProfileEditContainer />);
    await act(async () => mockViewProps.onPickImage());
    expect(mUpload).toHaveBeenCalledWith(3, "file:///new.jpg");
    expect(mockViewProps.profileImage).toBe("file:///new.jpg");
    expect(mockViewProps.canSave).toBe(true);
  });
  it("업로드 중엔 uploading, 끝나면 내림", async () => {
    const d = deferred<string>();
    mUpload.mockReturnValue(d.promise);
    render(<ProfileEditContainer />);
    await act(async () => {
      mockViewProps.onPickImage();
    });
    expect(mockViewProps.uploading).toBe(true);
    await act(async () => d.resolve("u3/profile/n.jpg"));
    expect(mockViewProps.uploading).toBe(false);
  });
  it("업로드 실패면 안내, 사진은 그대로·저장 못 함", async () => {
    mUpload.mockRejectedValue(new Error("x"));
    render(<ProfileEditContainer />);
    await act(async () => mockViewProps.onPickImage());
    expect(alertSpy).toHaveBeenCalledWith("사진을 올리지 못했어요", "잠시 후 다시 해 주세요.");
    expect(mockViewProps.profileImage).toBe("https://x/p.jpg");
    expect(mockViewProps.uploading).toBe(false);
    expect(mockViewProps.canSave).toBe(false);
  });
  it("업로드 중에 또 누르면 무시", async () => {
    const d = deferred<string>();
    mUpload.mockReturnValue(d.promise);
    render(<ProfileEditContainer />);
    await act(async () => {
      mockViewProps.onPickImage();
    });
    await act(async () => mockViewProps.onPickImage());
    expect(mPerm).toHaveBeenCalledTimes(1);
    await act(async () => d.resolve("s"));
  });
  it("고르기 창이 열려 있는 동안엔 막지 않아 두 번 열림(의심점)", async () => {
    const d = deferred<any>();
    mLaunch.mockReturnValueOnce(d.promise);
    render(<ProfileEditContainer />);
    await act(async () => {
      mockViewProps.onPickImage();
      mockViewProps.onPickImage();
    });
    expect(mLaunch).toHaveBeenCalledTimes(2);
    await act(async () => d.resolve({ canceled: true }));
  });
  it("두 번째 업로드 실패 뒤에도 처음 성공한 사진 유지", async () => {
    render(<ProfileEditContainer />);
    await act(async () => mockViewProps.onPickImage());
    mLaunch.mockResolvedValueOnce({ canceled: false, assets: [{ uri: "file:///b.jpg" }] });
    mUpload.mockRejectedValueOnce(new Error("x"));
    await act(async () => mockViewProps.onPickImage());
    expect(mockViewProps.profileImage).toBe("file:///new.jpg");
  });
  it("고르는 중에 화면을 떠나면 업로드 안 함", async () => {
    const d = deferred<any>();
    mLaunch.mockReturnValue(d.promise);
    const r = render(<ProfileEditContainer />);
    await act(async () => {
      mockViewProps.onPickImage();
    });
    r.unmount();
    await act(async () => d.resolve({ canceled: false, assets: [{ uri: "file:///z.jpg" }] }));
    expect(mUpload).not.toHaveBeenCalled();
  });
  it("업로드 중에 떠난 뒤 실패해도 알림 없음", async () => {
    const d = deferred<string>();
    mUpload.mockReturnValue(d.promise);
    const r = render(<ProfileEditContainer />);
    await act(async () => {
      mockViewProps.onPickImage();
    });
    r.unmount();
    await act(async () => d.reject(new Error("x")));
    expect(alertSpy).not.toHaveBeenCalled();
  });
});

describe("저장", () => {
  it("다듬은 닉네임과 사진 경로로 저장 후 뒤로", async () => {
    render(<ProfileEditContainer />);
    await act(async () => mockViewProps.onPickImage());
    typeNick("  새이름 ");
    await act(async () => mockViewProps.onSave());
    expect(updateProfile).toHaveBeenCalledWith({ nickname: "새이름", profile_image: "u3/profile/new.jpg" });
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });
  it("원래 사진이 null이면 빈 문자열로 보냄", async () => {
    setUser({ id: "3", nickname: "a", profile_image: null });
    render(<ProfileEditContainer />);
    typeNick("b");
    await act(async () => mockViewProps.onSave());
    expect(updateProfile).toHaveBeenCalledWith({ nickname: "b", profile_image: "" });
  });
  it("저장 중엔 saving, 겹쳐 누르면 한 번만", async () => {
    const d = deferred<void>();
    updateProfile.mockReturnValue(d.promise);
    render(<ProfileEditContainer />);
    typeNick("x");
    await act(async () => {
      mockViewProps.onSave();
    });
    expect(mockViewProps.saving).toBe(true);
    await act(async () => mockViewProps.onSave());
    expect(updateProfile).toHaveBeenCalledTimes(1);
    await act(async () => d.resolve());
    expect(mockViewProps.saving).toBe(false);
  });
  it("저장 중엔 사진 고르기도 막음", async () => {
    const d = deferred<void>();
    updateProfile.mockReturnValue(d.promise);
    render(<ProfileEditContainer />);
    await act(async () => {
      mockViewProps.onSave();
    });
    await act(async () => mockViewProps.onPickImage());
    expect(mPerm).not.toHaveBeenCalled();
    await act(async () => d.resolve());
  });
  it("업로드 중엔 저장 막음", async () => {
    const d = deferred<string>();
    mUpload.mockReturnValue(d.promise);
    render(<ProfileEditContainer />);
    await act(async () => {
      mockViewProps.onPickImage();
    });
    await act(async () => mockViewProps.onSave());
    expect(updateProfile).not.toHaveBeenCalled();
    await act(async () => d.resolve("s"));
  });
  it("한글 오류는 그대로 보여 주고 뒤로 가지 않음", async () => {
    updateProfile.mockRejectedValue(new Error("로그인이 만료됐어요"));
    render(<ProfileEditContainer />);
    await act(async () => mockViewProps.onSave());
    expect(alertSpy).toHaveBeenCalledWith("저장하지 못했어요", "로그인이 만료됐어요");
    expect(mockNav.goBack).not.toHaveBeenCalled();
    expect(mockViewProps.saving).toBe(false);
  });
  it("영어 오류는 기본 문구", async () => {
    updateProfile.mockRejectedValue(new Error("Network request failed"));
    render(<ProfileEditContainer />);
    await act(async () => mockViewProps.onSave());
    expect(alertSpy).toHaveBeenCalledWith("저장하지 못했어요", "잠시 후 다시 해 주세요.");
  });
  it("실패 뒤 다시 누르면 다시 저장", async () => {
    updateProfile.mockRejectedValueOnce(new Error("x"));
    render(<ProfileEditContainer />);
    await act(async () => mockViewProps.onSave());
    await act(async () => mockViewProps.onSave());
    expect(updateProfile).toHaveBeenCalledTimes(2);
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });
  it("저장 중에 떠나면 늦은 성공이 goBack을 부르지 않음", async () => {
    const d = deferred<void>();
    updateProfile.mockReturnValue(d.promise);
    const r = render(<ProfileEditContainer />);
    await act(async () => {
      mockViewProps.onSave();
    });
    r.unmount();
    await act(async () => d.resolve());
    expect(mockNav.goBack).not.toHaveBeenCalled();
  });
  it("저장 중에 떠난 뒤 실패해도 알림 없음", async () => {
    const d = deferred<void>();
    updateProfile.mockReturnValue(d.promise);
    const r = render(<ProfileEditContainer />);
    await act(async () => {
      mockViewProps.onSave();
    });
    r.unmount();
    await act(async () => d.reject(new Error("로그인이 만료됐어요")));
    expect(alertSpy).not.toHaveBeenCalled();
  });
});
