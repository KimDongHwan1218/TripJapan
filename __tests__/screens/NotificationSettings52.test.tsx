// 알림 설정 52차 — 기존 테스트가 안 본 갈래: 다시 물을 수 없으면 '설정 열기'(설정 앱), 권한 창 뒤 다시 확인해 경고가 사라짐,
// 앱으로 돌아오면(AppState active) 다시 확인, 꺼짐 → 허용으로 바뀌면 폰 토큰 조용히 등록(처음부터 허용이면 안 함·비로그인이면 안 함),
// 저장값 일부만 있으면 기본값과 합침, 종류 스위치 저장, 저장값 push false면 종류 스위치 막힘 + 안내,
// user는 있는데 토큰이 없으면 비로그인 취급. 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { AppState, Linking } from "react-native";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import NotificationSettingsScreen from "@/screens/settings/NotificationSettingsScreen";
import { requestNotificationPermission, registerPushToken, unregisterPushToken, syncPushTokenSilently } from "@/services/notifications";

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
}));
let mockAuth: { user: unknown; accessToken: string | null; refreshAccessToken: jest.Mock } = { user: null, accessToken: null, refreshAccessToken: jest.fn() };
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => mockAuth }));
jest.mock("expo-notifications", () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
}));
jest.mock("@/services/notifications", () => ({
  requestNotificationPermission: jest.fn(),
  registerPushToken: jest.fn(),
  unregisterPushToken: jest.fn(),
  syncPushTokenSilently: jest.fn(),
}));

const perm = Notifications.getPermissionsAsync as jest.Mock;
const switches = () => screen.getAllByRole("switch");
const WARN = "휴대폰 설정에서 알림이 꺼져 있어요";
let appStateCb: ((s: string) => void) | null = null;

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  perm.mockResolvedValue({ granted: true, canAskAgain: true });
  (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });
  mockAuth = { user: { id: 1 }, accessToken: "tok", refreshAccessToken: jest.fn() };
  appStateCb = null;
  jest.spyOn(AppState, "addEventListener").mockImplementation(((_: string, cb: (s: string) => void) => {
    appStateCb = cb;
    return { remove: jest.fn() };
  }) as never);
});
afterEach(() => jest.restoreAllMocks());

test("휴대폰 알림이 꺼져 있고 다시 물을 수 없으면 '설정 열기' → 설정 앱(권한 창 아님)", async () => {
  perm.mockResolvedValue({ granted: false, canAskAgain: false });
  const open = jest.spyOn(Linking, "openSettings").mockResolvedValue(undefined as never);
  render(<NotificationSettingsScreen />);
  expect(await screen.findByText(WARN)).toBeTruthy();
  expect(screen.getByText("여기 스위치를 켜도 알림이 오지 않아요. 눌러서 설정을 열어 주세요.")).toBeTruthy();
  fireEvent.press(screen.getByText("설정 열기"));
  expect(open).toHaveBeenCalled();
  expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
});

test("'허용하기'로 권한 창 뒤 허용되면 다시 확인해 경고가 사라지고 폰 토큰을 조용히 등록", async () => {
  perm.mockResolvedValueOnce({ granted: false, canAskAgain: true });
  render(<NotificationSettingsScreen />);
  expect(await screen.findByText("여기 스위치를 켜도 알림이 오지 않아요. 눌러서 알림을 허용해 주세요.")).toBeTruthy();
  perm.mockResolvedValue({ granted: true, canAskAgain: true });
  fireEvent.press(screen.getByText("허용하기"));
  await waitFor(() => expect(screen.queryByText(WARN)).toBeNull());
  expect(perm).toHaveBeenCalledTimes(2);
  expect(syncPushTokenSilently).toHaveBeenCalledWith("tok", mockAuth.refreshAccessToken);
});

test("처음부터 허용이면 조용한 토큰 등록은 하지 않음", async () => {
  render(<NotificationSettingsScreen />);
  await waitFor(() => expect(perm).toHaveBeenCalled());
  await act(async () => appStateCb?.("active"));
  expect(perm).toHaveBeenCalledTimes(2);
  expect(syncPushTokenSilently).not.toHaveBeenCalled();
});

test("설정 앱에 다녀와 앱이 다시 앞에 오면(active) 다시 확인해 경고를 지움", async () => {
  perm.mockResolvedValueOnce({ granted: false, canAskAgain: false });
  render(<NotificationSettingsScreen />);
  expect(await screen.findByText(WARN)).toBeTruthy();
  perm.mockResolvedValue({ granted: true, canAskAgain: false });
  await act(async () => appStateCb?.("active"));
  await waitFor(() => expect(screen.queryByText(WARN)).toBeNull());
  expect(syncPushTokenSilently).toHaveBeenCalledTimes(1);
});

test("백그라운드로 갈 때(background)는 다시 확인하지 않음", async () => {
  render(<NotificationSettingsScreen />);
  await waitFor(() => expect(perm).toHaveBeenCalledTimes(1));
  await act(async () => appStateCb?.("background"));
  expect(perm).toHaveBeenCalledTimes(1);
});

test("비로그인이면 꺼짐 → 허용으로 바뀌어도 토큰 등록 안 함", async () => {
  mockAuth = { user: null, accessToken: null, refreshAccessToken: jest.fn() };
  perm.mockResolvedValueOnce({ granted: false, canAskAgain: false });
  render(<NotificationSettingsScreen />);
  expect(await screen.findByText(WARN)).toBeTruthy();
  perm.mockResolvedValue({ granted: true, canAskAgain: false });
  await act(async () => appStateCb?.("active"));
  await waitFor(() => expect(screen.queryByText(WARN)).toBeNull());
  expect(syncPushTokenSilently).not.toHaveBeenCalled();
});

test("권한 확인이 실패(reject)해도 경고 없이 화면은 그대로", async () => {
  perm.mockRejectedValue(new Error("x"));
  render(<NotificationSettingsScreen />);
  await waitFor(() => expect(perm).toHaveBeenCalled());
  expect(screen.queryByText(WARN)).toBeNull();
  expect(switches()).toHaveLength(4);
});

test("저장값이 일부만 있으면 나머지는 기본값(이벤트만 켜 둔 경우)", async () => {
  await AsyncStorage.setItem("notification_settings", JSON.stringify({ event: true }));
  render(<NotificationSettingsScreen />);
  await waitFor(() => expect(switches()[2].props.value).toBe(true));
  expect(switches().map((s) => s.props.value)).toEqual([true, true, true, true]);
});

test("저장값 push false면 종류 스위치가 꺼진 채 막히고 '앱 푸시 알림이 꺼져 있어서…' 안내", async () => {
  await AsyncStorage.setItem("notification_settings", JSON.stringify({ push: false, travel: true, event: true, community: true }));
  render(<NotificationSettingsScreen />);
  expect(await screen.findByText("앱 푸시 알림이 꺼져 있어서 아무 알림도 오지 않아요.")).toBeTruthy();
  const [push, ...kinds] = switches();
  expect(push.props.value).toBe(false);
  expect(push.props.disabled).toBeFalsy();
  for (const k of kinds) {
    expect(k.props.value).toBe(false);
    expect(k.props.disabled).toBe(true);
  }
});

test("종류 스위치(커뮤니티)를 끄면 그 값만 저장, 토큰 요청은 없음", async () => {
  render(<NotificationSettingsScreen />);
  await waitFor(() => expect(perm).toHaveBeenCalled());
  fireEvent(switches()[3], "valueChange", false);
  await waitFor(() => expect(switches()[3].props.value).toBe(false));
  const saved = JSON.parse((await AsyncStorage.getItem("notification_settings")) as string);
  expect(saved).toEqual({ push: true, travel: true, event: false, community: false });
  expect(unregisterPushToken).not.toHaveBeenCalled();
  expect(requestNotificationPermission).not.toHaveBeenCalled();
  expect(registerPushToken).not.toHaveBeenCalled();
});

test("user는 있어도 토큰이 없으면 비로그인 취급 — 스위치 막힘 + 로그인 안내", async () => {
  mockAuth = { user: { id: 1 }, accessToken: null, refreshAccessToken: jest.fn() };
  render(<NotificationSettingsScreen />);
  expect(await screen.findByText("로그인하면 알림을 받을 수 있어요.")).toBeTruthy();
  for (const s of switches()) expect(s.props.disabled).toBe(true);
  expect(screen.queryByText("앱 푸시 알림이 꺼져 있어서 아무 알림도 오지 않아요.")).toBeNull();
});
