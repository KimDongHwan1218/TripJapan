// RootStackNavigator 51차 — 29차가 안 본 갈래: 로그아웃하면 메인 탭 → 인트로, 비로그인 스택의 인트로 → 로그인 → 약관 이동,
// 로딩 중엔 안내를 안 봤어도 인트로, 저장소는 마운트 때 한 번만 읽음, 확인 뒤 다시 그려도 안내가 다시 안 뜸.
import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const mockAuth: { loading: boolean; user: unknown } = { loading: false, user: null };
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => mockAuth }));

// 인트로·로그인 가짜 화면은 다음 화면으로 가는 버튼을 가짐
jest.mock("@/screens/auth/IntroScreen", () => {
  const { Text } = jest.requireActual("react-native");
  const { useNavigation: useNav } = jest.requireActual("@react-navigation/native");
  return () => {
    const nav = useNav();
    return <Text onPress={() => nav.navigate("Login")}>stub:Intro</Text>;
  };
});
jest.mock("@/screens/auth/LoginScreen", () => {
  const { Text } = jest.requireActual("react-native");
  const { useNavigation: useNav } = jest.requireActual("@react-navigation/native");
  return () => {
    const nav = useNav();
    return <Text onPress={() => nav.navigate("Policy")}>stub:Login</Text>;
  };
});
jest.mock("@/screens/settings/PolicyScreen", () => {
  const { Text } = jest.requireActual("react-native");
  return () => <Text>stub:Policy</Text>;
});
jest.mock("@/screens/auth/PermissionNoticeScreen", () => {
  const { Text } = jest.requireActual("react-native");
  return ({ onConfirm }: { onConfirm: () => void }) => <Text onPress={onConfirm}>stub:PermissionNotice</Text>;
});
jest.mock("@/navigation/MainTabNavigator", () => {
  const { Text } = jest.requireActual("react-native");
  return () => <Text>stub:MainTabs</Text>;
});

import RootStackNavigator from "@/navigation/RootStackNavigator";

const NOTICE_KEY = "@permission_notice_v1";

const tree = () => (
  <NavigationContainer>
    <RootStackNavigator />
  </NavigationContainer>
);
async function renderRoot() {
  const r = render(tree());
  await act(async () => {});
  return r;
}

beforeEach(async () => {
  mockAuth.loading = false;
  mockAuth.user = null;
  await AsyncStorage.clear();
  jest.restoreAllMocks();
});

describe("RootStackNavigator 51", () => {
  it("로그인 상태에서 로그아웃(user null)하면 메인 탭 → 인트로", async () => {
    await AsyncStorage.setItem(NOTICE_KEY, "1");
    mockAuth.user = { id: 1 };
    const r = await renderRoot();
    await screen.findByText("stub:MainTabs");
    mockAuth.user = null;
    await act(async () => r.rerender(tree()));
    expect(await screen.findByText("stub:Intro")).toBeTruthy();
    expect(screen.queryByText("stub:MainTabs")).toBeNull();
  });

  it("비로그인: 인트로 → 로그인 → 약관으로 이동할 수 있음", async () => {
    await AsyncStorage.setItem(NOTICE_KEY, "1");
    await renderRoot();
    fireEvent.press(await screen.findByText("stub:Intro"));
    fireEvent.press(await screen.findByText("stub:Login"));
    expect(await screen.findByText("stub:Policy")).toBeTruthy();
  });

  it("로딩 중이면 안내를 안 봤어도 인트로(안내 먼저 아님)", async () => {
    mockAuth.loading = true;
    await renderRoot();
    expect(await screen.findByText("stub:Intro")).toBeTruthy();
    expect(screen.queryByText("stub:PermissionNotice")).toBeNull();
  });

  it("저장소는 마운트 때 한 번만 읽음(다시 그려도 안 읽음)", async () => {
    const spy = jest.spyOn(AsyncStorage, "getItem");
    spy.mockClear(); // 목 AsyncStorage의 getItem은 jest.fn이라 앞 테스트 호출이 남아 있음
    const r = await renderRoot();
    await act(async () => r.rerender(tree()));
    // 다른 모듈(AsyncStorage 목 내부 등)의 읽기는 빼고 안내 키만 셈
    expect(spy.mock.calls.filter((c) => c[0] === NOTICE_KEY)).toHaveLength(1);
  });

  it("확인 뒤 로그인돼도 안내가 다시 뜨지 않고 메인 탭", async () => {
    const r = await renderRoot();
    fireEvent.press(await screen.findByText("stub:PermissionNotice"));
    await screen.findByText("stub:Intro");
    mockAuth.user = { id: 2 };
    await act(async () => r.rerender(tree()));
    expect(await screen.findByText("stub:MainTabs")).toBeTruthy();
    expect(screen.queryByText("stub:PermissionNotice")).toBeNull();
  });
});
