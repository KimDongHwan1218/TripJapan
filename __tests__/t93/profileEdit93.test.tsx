// 프로필 편집 — view는 props로(사진 있음·없음·업로드 중·저장 중·글자 수·이메일 없음),
// container는 기존 테스트(ProfileEditScreen.test)가 안 본 곳: 저장 중 겹쳐 누르기, 저장·업로드 중 사진 막기,
// 떠난 뒤 늦게 온 성공·실패, 한국어 오류 문구 그대로, 사진만 바꿔도 저장 가능, 그릴 수 없는 서버 경로는 기본 그림.
// 2026-12-26 오토파일럿(tests-screens-93). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { Alert } from "react-native";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";
import ProfileEditScreenView from "@/screens/settings/ProfileEditScreen.view";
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
const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
  mockUser = { id: "3", nickname: "도쿄러버", email: "me@example.com", profile_image: "" };
});
afterEach(() => (Alert.alert as jest.Mock).mockRestore?.());

describe("ProfileEditScreen.view (props)", () => {
  const base = {
    nickname: "하루",
    email: "a@b.com",
    profileImage: "",
    uploading: false,
    saving: false,
    canSave: true,
    onChangeNickname: jest.fn(),
    onPickImage: jest.fn(),
    onSave: jest.fn(),
    onBack: jest.fn(),
  };
  const view = (p: Partial<typeof base> = {}) => render(<ProfileEditScreenView {...base} {...p} />);

  test("제목 '프로필', 닉네임·글자 수·미리보기·로그인 계정, 가나 없음", () => {
    view();
    expect(screen.getByText("프로필")).toBeTruthy();
    expect(screen.getByDisplayValue("하루")).toBeTruthy();
    expect(screen.getByText("2/20")).toBeTruthy();
    expect(screen.getByText("하루 · 방금 · 댓글 0")).toBeTruthy();
    expect(screen.getByText("로그인 계정")).toBeTruthy();
    expect(screen.getByText("a@b.com")).toBeTruthy();
    expect(allText()).not.toMatch(KANA);
  });

  test("사진이 없으면 기본 사람 아이콘 + 카메라 배지", () => {
    view();
    expect(screen.getAllByText("icon:person").length).toBeGreaterThan(0);
    expect(screen.getByText("icon:camera")).toBeTruthy();
  });

  test("그릴 수 있는 사진 주소면 Image로, 사람 아이콘 없음", () => {
    view({ profileImage: "https://img.test/me.jpg" });
    expect(screen.queryByText("icon:person")).toBeNull();
    expect(allText()).toContain("https://img.test/me.jpg");
  });

  test("서버 경로(스킴 없음)는 그릴 수 없어 기본 아이콘", () => {
    view({ profileImage: "u3/profile/p.jpg" });
    expect(screen.getAllByText("icon:person").length).toBeGreaterThan(0);
  });

  test("업로드 중이면 안내 문구, 카메라 아이콘 대신 스피너", () => {
    view({ uploading: true });
    expect(screen.getByText("사진을 올리는 중이에요")).toBeTruthy();
    expect(screen.queryByText("icon:camera")).toBeNull();
  });

  test("업로드 중이면 사진 누르기·저장 모두 안 불림", () => {
    const onPickImage = jest.fn();
    const onSave = jest.fn();
    view({ uploading: true, onPickImage, onSave });
    fireEvent.press(screen.getByLabelText("프로필 사진 바꾸기"));
    fireEvent.press(screen.getByText("저장"));
    expect(onPickImage).not.toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });

  test("저장 중이면 저장 글자 대신 스피너, 사진 누르기 막힘", () => {
    const onPickImage = jest.fn();
    view({ saving: true, onPickImage });
    expect(screen.queryByText("저장")).toBeNull();
    fireEvent.press(screen.getByLabelText("프로필 사진 바꾸기"));
    expect(onPickImage).not.toHaveBeenCalled();
  });

  test("canSave false면 저장이 안 불림, true면 불림", () => {
    const onSave = jest.fn();
    const { rerender } = view({ canSave: false, onSave });
    fireEvent.press(screen.getByText("저장"));
    expect(onSave).not.toHaveBeenCalled();
    rerender(<ProfileEditScreenView {...base} canSave onSave={onSave} />);
    fireEvent.press(screen.getByText("저장"));
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  test("사진 누름·뒤로·닉네임 입력 → 각 콜백", () => {
    const onPickImage = jest.fn();
    const onChangeNickname = jest.fn();
    view({ onPickImage, onChangeNickname });
    fireEvent.press(screen.getByLabelText("프로필 사진 바꾸기"));
    fireEvent.changeText(screen.getByDisplayValue("하루"), "하루키");
    expect(onPickImage).toHaveBeenCalledTimes(1);
    expect(onChangeNickname).toHaveBeenCalledWith("하루키");
  });

  test("이메일이 비면 로그인 계정 줄 없음", () => {
    view({ email: "" });
    expect(screen.queryByText("로그인 계정")).toBeNull();
  });

  test("닉네임이 비면 미리보기는 '닉네임', 글자 수 0/20", () => {
    view({ nickname: "" });
    expect(screen.getByText("닉네임 · 방금 · 댓글 0")).toBeTruthy();
    expect(screen.getByText("0/20")).toBeTruthy();
  });

  test("닉네임 20자 경계: 20/20, 입력칸 maxLength 20", () => {
    view({ nickname: "가".repeat(20) });
    expect(screen.getByText("20/20")).toBeTruthy();
    expect(screen.getByDisplayValue("가".repeat(20)).props.maxLength).toBe(20);
  });

  test("미리보기 이름은 앞뒤 공백을 뺌, 글자 수는 공백 포함", () => {
    view({ nickname: "  하루 " });
    expect(screen.getByText("하루 · 방금 · 댓글 0")).toBeTruthy();
    expect(screen.getByText("5/20")).toBeTruthy();
  });
});

describe("ProfileEditScreen.container (겹침·떠남)", () => {
  test("저장 중에 다시 눌러도 updateProfile은 한 번", async () => {
    const d = deferred<void>();
    mockUpdateProfile.mockReturnValueOnce(d.promise);
    render(<ProfileEditScreen />);
    fireEvent.changeText(screen.getByDisplayValue("도쿄러버"), "새이름");
    fireEvent.press(screen.getByText("저장"));
    // 저장 중엔 버튼 글자가 스피너로 바뀜 — 같은 자리(사진)도 눌러 봄
    fireEvent.press(screen.getByLabelText("프로필 사진 바꾸기"));
    expect(mockUpdateProfile).toHaveBeenCalledTimes(1);
    expect(mockPerm).not.toHaveBeenCalled();
    await act(async () => d.resolve());
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });

  test("저장이 늦게 끝났는데 이미 떠났으면 goBack을 부르지 않음", async () => {
    const d = deferred<void>();
    mockUpdateProfile.mockReturnValueOnce(d.promise);
    const { unmount } = render(<ProfileEditScreen />);
    fireEvent.changeText(screen.getByDisplayValue("도쿄러버"), "새이름");
    fireEvent.press(screen.getByText("저장"));
    unmount();
    await act(async () => d.resolve());
    expect(mockNav.goBack).not.toHaveBeenCalled();
  });

  test("저장이 늦게 실패했는데 이미 떠났으면 알림 없음", async () => {
    const d = deferred<void>();
    mockUpdateProfile.mockReturnValueOnce(d.promise);
    const { unmount } = render(<ProfileEditScreen />);
    fireEvent.changeText(screen.getByDisplayValue("도쿄러버"), "새이름");
    fireEvent.press(screen.getByText("저장"));
    unmount();
    await act(async () => d.reject(new Error("로그인이 만료됐어요")));
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  test("한국어 오류 문구는 그대로 알림 본문에", async () => {
    mockUpdateProfile.mockRejectedValueOnce(new Error("이미 쓰는 닉네임이에요"));
    render(<ProfileEditScreen />);
    fireEvent.changeText(screen.getByDisplayValue("도쿄러버"), "중복");
    fireEvent.press(screen.getByText("저장"));
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith("저장하지 못했어요", "이미 쓰는 닉네임이에요"));
  });

  test("message 없는 throw(문자열)는 기본 안내", async () => {
    mockUpdateProfile.mockRejectedValueOnce("boom");
    render(<ProfileEditScreen />);
    fireEvent.changeText(screen.getByDisplayValue("도쿄러버"), "다른이름");
    fireEvent.press(screen.getByText("저장"));
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith("저장하지 못했어요", "잠시 후 다시 해 주세요."));
  });

  test("업로드 중엔 사진을 다시 눌러도 권한을 다시 묻지 않음", async () => {
    const up = deferred<string>();
    mockPerm.mockResolvedValue({ status: "granted" });
    mockLaunch.mockResolvedValueOnce({ canceled: false, assets: [{ uri: "file:///a.jpg" }] });
    mockUpload.mockReturnValueOnce(up.promise);
    render(<ProfileEditScreen />);
    fireEvent.press(screen.getByLabelText("프로필 사진 바꾸기"));
    await waitFor(() => expect(screen.getByText("사진을 올리는 중이에요")).toBeTruthy());
    fireEvent.press(screen.getByLabelText("프로필 사진 바꾸기"));
    expect(mockPerm).toHaveBeenCalledTimes(1);
    await act(async () => up.resolve("u3/profile/a.jpg"));
    await waitFor(() => expect(screen.queryByText("사진을 올리는 중이에요")).toBeNull());
  });

  test("업로드가 늦게 실패했는데 이미 떠났으면 알림 없음", async () => {
    const up = deferred<string>();
    mockPerm.mockResolvedValueOnce({ status: "granted" });
    mockLaunch.mockResolvedValueOnce({ canceled: false, assets: [{ uri: "file:///a.jpg" }] });
    mockUpload.mockReturnValueOnce(up.promise);
    const { unmount } = render(<ProfileEditScreen />);
    fireEvent.press(screen.getByLabelText("프로필 사진 바꾸기"));
    await waitFor(() => expect(mockUpload).toHaveBeenCalled());
    unmount();
    await act(async () => up.reject(new Error("500")));
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  test("앨범을 연 사이 떠났으면 업로드하지 않음", async () => {
    const pick = deferred<unknown>();
    mockPerm.mockResolvedValueOnce({ status: "granted" });
    mockLaunch.mockReturnValueOnce(pick.promise);
    const { unmount } = render(<ProfileEditScreen />);
    fireEvent.press(screen.getByLabelText("프로필 사진 바꾸기"));
    await waitFor(() => expect(mockLaunch).toHaveBeenCalled());
    unmount();
    await act(async () => pick.resolve({ canceled: false, assets: [{ uri: "file:///a.jpg" }] }));
    expect(mockUpload).not.toHaveBeenCalled();
  });

  test("닉네임 그대로 사진만 바꿔도 저장됨(새 경로로)", async () => {
    mockPerm.mockResolvedValueOnce({ status: "granted" });
    mockLaunch.mockResolvedValueOnce({ canceled: false, assets: [{ uri: "file:///b.jpg" }] });
    mockUpload.mockResolvedValueOnce("u3/profile/b.jpg");
    mockUpdateProfile.mockResolvedValueOnce(undefined);
    render(<ProfileEditScreen />);
    fireEvent.press(screen.getByLabelText("프로필 사진 바꾸기"));
    await waitFor(() => expect(allText()).toContain("file:///b.jpg"));
    fireEvent.press(screen.getByText("저장"));
    await waitFor(() => expect(mockUpdateProfile).toHaveBeenCalledWith({ nickname: "도쿄러버", profile_image: "u3/profile/b.jpg" }));
  });

  test("기존 프로필이 서버 경로(그릴 수 없음)면 기본 아이콘, 그 경로는 그대로 저장 값", async () => {
    mockUser = { id: "3", nickname: "도쿄러버", email: "", profile_image: "u3/profile/old.jpg" };
    mockUpdateProfile.mockResolvedValueOnce(undefined);
    render(<ProfileEditScreen />);
    expect(screen.getAllByText("icon:person").length).toBeGreaterThan(0);
    expect(screen.queryByText("로그인 계정")).toBeNull();
    fireEvent.changeText(screen.getByDisplayValue("도쿄러버"), "새이름");
    fireEvent.press(screen.getByText("저장"));
    await waitFor(() => expect(mockUpdateProfile).toHaveBeenCalledWith({ nickname: "새이름", profile_image: "u3/profile/old.jpg" }));
  });

  test("user.nickname이 null이면 빈 칸, 아무거나 쓰면 저장 가능", async () => {
    mockUser = { id: "3", nickname: null, email: null, profile_image: null };
    mockUpdateProfile.mockResolvedValueOnce(undefined);
    render(<ProfileEditScreen />);
    expect(screen.getByText("0/20")).toBeTruthy();
    fireEvent.changeText(screen.getByPlaceholderText("다른 여행자에게 보일 이름"), "첫이름");
    fireEvent.press(screen.getByText("저장"));
    await waitFor(() => expect(mockUpdateProfile).toHaveBeenCalledWith({ nickname: "첫이름", profile_image: "" }));
  });

  test("앞뒤 공백만 더한 닉네임은 바뀐 게 아님 — 저장 안 눌림", () => {
    render(<ProfileEditScreen />);
    fireEvent.changeText(screen.getByDisplayValue("도쿄러버"), " 도쿄러버  ");
    fireEvent.press(screen.getByText("저장"));
    expect(mockUpdateProfile).not.toHaveBeenCalled();
  });

  test("뒤로 → goBack", () => {
    render(<ProfileEditScreen />);
    fireEvent.press(screen.getByText("icon:chevron-back"));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });
});
