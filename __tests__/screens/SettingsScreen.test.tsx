// 내 정보(설정 탭 첫 화면) — container(로그아웃 상태 vs 로그인, 프로필 fetch 401·500이면 내 글 개수를 숨김(틀린 0 금지),
// 받으면 개수, 여행·저장 개수는 받기 전 숨김, 로그아웃·탈퇴 확인창, 탈퇴 실패 안내). 2026-12-24 오토파일럿 7차. 공통 목은 jest.setup.tsx
import React from "react";
import { Alert } from "react-native";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import SettingsScreenContainer from "@/screens/settings/SettingsScreen.container";

const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => mockNav,
    // 탭 루트라 포커스될 때마다 다시 받음 — 테스트에선 마운트 때 한 번
    useFocusEffect: (cb: () => void | (() => void)) => R.useEffect(cb, [cb]),
  };
});

const mockAuth = { user: null as null | Record<string, unknown>, logout: jest.fn(), deleteAccount: jest.fn() };
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => mockAuth }));
const mockTrip = { trips: [] as unknown[], tripsState: { status: "loading" } };
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => mockTrip }));
const mockFav = { favorites: [] as unknown[], loadState: "loading" };
jest.mock("@/contexts/FavoritesContext", () => ({ useFavorites: () => mockFav }));

const json = (status: number, body: unknown) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
let fetchMock: jest.Mock;

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  mockAuth.user = null;
  mockTrip.trips = [];
  mockTrip.tripsState = { status: "loading" };
  mockFav.favorites = [];
  mockFav.loadState = "loading";
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
});

// '내 글' 줄 오른쪽 개수 — MainRow는 accessibilityLabel이 줄 이름
const countIn = (label: string) => screen.getByLabelText(label);

describe("SettingsScreenContainer — 로그아웃 상태", () => {
  test("프로필 줄·'내 프로필' 줄 없음, 프로필 요청도 안 보냄, 저장 개수는 기기 사본 그대로(0)", async () => {
    render(<SettingsScreenContainer />);
    expect(screen.queryByLabelText("프로필 편집")).toBeNull();
    expect(screen.queryByLabelText("내 프로필")).toBeNull();
    expect(screen.getByText("지난 여행")).toBeTruthy();
    // 로그아웃이면 저장한 곳은 기기 사본이 전부 — 받는 중이어도 0을 보여 줌
    expect(countIn("저장한 곳")).toHaveTextContent(/0/);
    await waitFor(() => expect(fetchMock).not.toHaveBeenCalled());
  });

  test("설정 줄을 누르면 각 화면으로", () => {
    render(<SettingsScreenContainer />);
    fireEvent.press(screen.getByLabelText("알림"));
    fireEvent.press(screen.getByLabelText("긴급 연락처"));
    fireEvent.press(screen.getByLabelText("공지사항"));
    fireEvent.press(screen.getByLabelText("고객센터"));
    fireEvent.press(screen.getByLabelText("약관"));
    expect(mockNav.navigate.mock.calls.map((c) => c[0])).toEqual([
      "NotificationSettingsScreen",
      "EmergencyContactsScreen",
      "NoticeScreen",
      "SupportScreen",
      "PolicyScreen",
    ]);
  });
});

describe("SettingsScreenContainer — 로그인 상태", () => {
  beforeEach(() => {
    mockAuth.user = { id: 7, nickname: "동동", profile_image: null };
  });

  test("받기 전엔 '여행 N번'·'저장 N'과 개수를 숨김(틀린 0을 보이지 않음)", () => {
    fetchMock.mockImplementation(() => new Promise(() => {}));
    render(<SettingsScreenContainer />);
    expect(screen.getByText("동동")).toBeTruthy();
    expect(screen.queryByText(/여행 \d+번/)).toBeNull();
    expect(screen.queryByText(/저장 \d+/)).toBeNull();
    expect(countIn("저장한 곳")).not.toHaveTextContent(/\d/);
    expect(countIn("내 글")).not.toHaveTextContent(/\d/);
  });

  test("여행·저장을 받으면 프로필 줄에 '여행 0번 · 저장 0'", () => {
    fetchMock.mockImplementation(() => new Promise(() => {}));
    mockTrip.tripsState = { status: "success" };
    mockFav.loadState = "done";
    render(<SettingsScreenContainer />);
    expect(screen.getByText("여행 0번 · 저장 0")).toBeTruthy();
  });

  test.each([401, 500])("프로필 요청이 %i이면 내 글 개수를 숨기고 화면은 그대로", async (status) => {
    fetchMock.mockImplementation(() => json(status, { error: "x" }));
    render(<SettingsScreenContainer />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(String(fetchMock.mock.calls[0][0])).toBe("https://api.test/community/users/7/profile");
    await waitFor(() => expect(countIn("내 글")).not.toHaveTextContent(/\d/));
    expect(screen.getByText("동동")).toBeTruthy();
  });

  test("네트워크 오류(fetch reject)여도 깨지지 않고 개수 숨김", async () => {
    fetchMock.mockImplementation(() => Promise.reject(new Error("offline")));
    render(<SettingsScreenContainer />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(countIn("내 글")).not.toHaveTextContent(/\d/);
  });

  test("프로필을 받으면 내 글 개수, 저장된 토큰을 붙여 보냄", async () => {
    await AsyncStorage.setItem("accessToken", "tok");
    fetchMock.mockImplementation(() => json(200, { post_count: 5 }));
    render(<SettingsScreenContainer />);
    await waitFor(() => expect(countIn("내 글")).toHaveTextContent(/5/));
    expect(fetchMock.mock.calls[0][1].headers).toEqual({ Authorization: "Bearer tok" });
  });

  test("'내 프로필'은 니루톡 ProfileScreen으로, 프로필 줄은 프로필 편집으로", async () => {
    fetchMock.mockImplementation(() => json(200, {}));
    render(<SettingsScreenContainer />);
    fireEvent.press(screen.getByLabelText("내 프로필"));
    expect(mockNav.navigate).toHaveBeenCalledWith("타비톡", { screen: "ProfileScreen", params: { userId: 7, returnTo: "설정" }, initial: false });
    fireEvent.press(screen.getByLabelText("프로필 편집"));
    expect(mockNav.navigate).toHaveBeenCalledWith("ProfileEditScreen");
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  });

  test("탈퇴 요청 중엔 '탈퇴하는 중…'이고, 다시 눌러도 확인창·요청이 또 나가지 않음(내 정보 리뷰 1번)", async () => {
    fetchMock.mockImplementation(() => json(200, {}));
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    let finish!: () => void;
    mockAuth.deleteAccount.mockImplementationOnce(() => new Promise<void>((r) => (finish = r)));
    render(<SettingsScreenContainer />);
    fireEvent.press(screen.getByLabelText("회원 탈퇴"));
    const buttons = alert.mock.calls[0][2]!;
    let p!: Promise<void> | void;
    await act(async () => {
      p = buttons.find((b) => b.text === "탈퇴하기")!.onPress!();
    });
    expect(await screen.findByText("탈퇴하는 중…")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("회원 탈퇴"));
    await act(async () => {
      await buttons.find((b) => b.text === "탈퇴하기")!.onPress!();
    });
    expect(alert).toHaveBeenCalledTimes(1);
    expect(mockAuth.deleteAccount).toHaveBeenCalledTimes(1);
    await act(async () => {
      finish();
      await p;
    });
    expect(screen.getByText("회원 탈퇴")).toBeTruthy();
    alert.mockRestore();
  });

  test("로그아웃은 확인창의 '로그아웃'에서만, 탈퇴가 실패하면 '탈퇴하지 못했어요'", async () => {
    fetchMock.mockImplementation(() => json(200, {}));
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    render(<SettingsScreenContainer />);

    fireEvent.press(screen.getByLabelText("로그아웃"));
    expect(mockAuth.logout).not.toHaveBeenCalled();
    const logoutButtons = alert.mock.calls[0][2]!;
    logoutButtons.find((b) => b.text === "로그아웃")!.onPress!();
    expect(mockAuth.logout).toHaveBeenCalledTimes(1);

    mockAuth.deleteAccount.mockRejectedValueOnce(new Error("500"));
    fireEvent.press(screen.getByLabelText("회원 탈퇴"));
    const deleteButtons = alert.mock.calls[1][2]!;
    await deleteButtons.find((b) => b.text === "탈퇴하기")!.onPress!();
    expect(mockAuth.deleteAccount).toHaveBeenCalledTimes(1);
    expect(alert).toHaveBeenLastCalledWith("탈퇴하지 못했어요", "잠시 후 다시 해주세요.");
    alert.mockRestore();
  });
});
