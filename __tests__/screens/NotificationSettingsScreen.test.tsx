// 알림 설정 — 한 파일 화면: 비로그인이면 스위치 4개가 모두 꺼진 채 막히고 안내, 로그인이면 푸시를 끄면 서버 토큰 지우기 +
// 종류 스위치 막힘, 다시 켰는데 권한 거절이면 꺼진 채로 되돌림, 휴대폰 알림이 꺼져 있으면 경고 줄(누르면 권한 창),
// 저장값이 깨져 있어도 기본값으로. 2026-12-24 오토파일럿(tests-screens-4). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import NotificationSettingsScreen from "@/screens/settings/NotificationSettingsScreen";
import { requestNotificationPermission, registerPushToken, unregisterPushToken } from "@/services/notifications";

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

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  perm.mockResolvedValue({ granted: true, canAskAgain: true });
  (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });
  mockAuth = { user: { id: 1 }, accessToken: "tok", refreshAccessToken: jest.fn() };
});

test("비로그인이면 스위치가 모두 꺼진 채 막히고 로그인 안내", async () => {
  mockAuth = { user: null, accessToken: null, refreshAccessToken: jest.fn() };
  render(<NotificationSettingsScreen />);
  expect(await screen.findByText("로그인하면 알림을 받을 수 있어요.")).toBeTruthy();
  expect(switches()).toHaveLength(4);
  for (const s of switches()) {
    expect(s.props.value).toBe(false);
    expect(s.props.disabled).toBe(true);
  }
});

test("로그인 + 기본값: 푸시·여행·커뮤니티 켜짐, 이벤트 꺼짐, 경고 없음", async () => {
  render(<NotificationSettingsScreen />);
  await waitFor(() => expect(perm).toHaveBeenCalled());
  expect(switches().map((s) => s.props.value)).toEqual([true, true, false, true]);
  expect(screen.queryByText("휴대폰 설정에서 알림이 꺼져 있어요")).toBeNull();
});

test("푸시를 끄면 서버 토큰 지우기 + 종류 스위치가 꺼진 채 막히고 저장됨", async () => {
  render(<NotificationSettingsScreen />);
  await waitFor(() => expect(perm).toHaveBeenCalled());
  fireEvent(switches()[0], "valueChange", false);
  expect(await screen.findByText("앱 푸시 알림이 꺼져 있어서 아무 알림도 오지 않아요.")).toBeTruthy();
  expect(unregisterPushToken).toHaveBeenCalledWith("tok", mockAuth.refreshAccessToken);
  for (const s of switches().slice(1)) {
    expect(s.props.value).toBe(false);
    expect(s.props.disabled).toBe(true);
  }
  expect(JSON.parse((await AsyncStorage.getItem("notification_settings")) as string).push).toBe(false);
});

test("푸시를 다시 켰는데 권한 거절이면 꺼진 채로 되돌리고 토큰 등록 안 함", async () => {
  await AsyncStorage.setItem("notification_settings", JSON.stringify({ push: false }));
  (requestNotificationPermission as jest.Mock).mockResolvedValue(false);
  render(<NotificationSettingsScreen />);
  await waitFor(() => expect(switches()[0].props.value).toBe(false));
  fireEvent(switches()[0], "valueChange", true);
  await waitFor(() => expect(requestNotificationPermission).toHaveBeenCalled());
  await waitFor(() => expect(switches()[0].props.value).toBe(false));
  expect(registerPushToken).not.toHaveBeenCalled();
});

test("푸시를 켜고 권한 허용이면 토큰 등록", async () => {
  await AsyncStorage.setItem("notification_settings", JSON.stringify({ push: false }));
  (requestNotificationPermission as jest.Mock).mockResolvedValue(true);
  render(<NotificationSettingsScreen />);
  await waitFor(() => expect(switches()[0].props.value).toBe(false));
  fireEvent(switches()[0], "valueChange", true);
  await waitFor(() => expect(registerPushToken).toHaveBeenCalledWith("tok", mockAuth.refreshAccessToken));
  expect(switches()[0].props.value).toBe(true);
});

test("휴대폰 알림이 꺼져 있으면 경고 줄, 다시 물을 수 있으면 '허용하기'가 권한 창", async () => {
  perm.mockResolvedValue({ granted: false, canAskAgain: true });
  render(<NotificationSettingsScreen />);
  expect(await screen.findByText("휴대폰 설정에서 알림이 꺼져 있어요")).toBeTruthy();
  fireEvent.press(screen.getByText("허용하기"));
  await waitFor(() => expect(Notifications.requestPermissionsAsync).toHaveBeenCalled());
});

test("저장값이 깨져 있어도 기본값으로 그림", async () => {
  await AsyncStorage.setItem("notification_settings", "{깨짐");
  render(<NotificationSettingsScreen />);
  await waitFor(() => expect(AsyncStorage.getItem).toHaveBeenCalled());
  expect(switches().map((s) => s.props.value)).toEqual([true, true, false, true]);
});
