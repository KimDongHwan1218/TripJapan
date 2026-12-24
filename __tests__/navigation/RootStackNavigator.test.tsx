// RootStackNavigator — 인트로·권한 안내·로그인·메인 탭 전환 규칙(테스트 29차)
// 화면 자체는 다른 테스트가 봄 → 여기선 이름만 그리는 가짜 화면으로 "어느 화면이 뜨는가"만 확인.
import React from "react";
import { render, screen, waitFor, fireEvent, act } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const mockAuth: { loading: boolean; user: unknown } = { loading: false, user: null };
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => mockAuth }));

jest.mock("@/screens/auth/IntroScreen", () => {
  const { Text } = jest.requireActual("react-native");
  return () => <Text>stub:Intro</Text>;
});
jest.mock("@/screens/auth/LoginScreen", () => {
  const { Text } = jest.requireActual("react-native");
  return () => <Text>stub:Login</Text>;
});
jest.mock("@/screens/settings/PolicyScreen", () => {
  const { Text } = jest.requireActual("react-native");
  return () => <Text>stub:Policy</Text>;
});
jest.mock("@/screens/auth/PermissionNoticeScreen", () => {
  const { Text, Pressable } = jest.requireActual("react-native");
  return ({ onConfirm }: { onConfirm: () => void }) => (
    <Pressable onPress={onConfirm}>
      <Text>stub:PermissionNotice</Text>
    </Pressable>
  );
});
jest.mock("@/navigation/MainTabNavigator", () => {
  const { Text } = jest.requireActual("react-native");
  return () => <Text>stub:MainTabs</Text>;
});

import RootStackNavigator from "@/navigation/RootStackNavigator";

const NOTICE_KEY = "@permission_notice_v1";

// 내비게이션 컨테이너가 첫 렌더 뒤 비동기로 상태를 바꿔 act 경고가 남 → 한 번 흘려보냄
async function renderRoot() {
  const r = render(
    <NavigationContainer>
      <RootStackNavigator />
    </NavigationContainer>,
  );
  await act(async () => {});
  return r;
}

beforeEach(async () => {
  mockAuth.loading = false;
  mockAuth.user = null;
  await AsyncStorage.clear();
  jest.restoreAllMocks();
});

describe("RootStackNavigator", () => {
  it("인증 확인 중(loading)이면 저장소와 관계없이 인트로", async () => {
    await AsyncStorage.setItem(NOTICE_KEY, "1");
    mockAuth.loading = true;
    await renderRoot();
    await waitFor(() => expect(screen.getByText("stub:Intro")).toBeTruthy());
    expect(screen.queryByText("stub:MainTabs")).toBeNull();
    expect(screen.queryByText("stub:PermissionNotice")).toBeNull();
  });

  it("권한 안내를 아직 안 봤으면(저장 값 없음) 로그인 여부와 관계없이 안내부터", async () => {
    mockAuth.user = { id: 1 };
    await renderRoot();
    expect(await screen.findByText("stub:PermissionNotice")).toBeTruthy();
    expect(screen.queryByText("stub:MainTabs")).toBeNull();
  });

  it("저장 값이 '1'이 아니면(예: '0'·'true') 본 것으로 치지 않음 — 경계값", async () => {
    await AsyncStorage.setItem(NOTICE_KEY, "true");
    await renderRoot();
    expect(await screen.findByText("stub:PermissionNotice")).toBeTruthy();
  });

  it("안내 확인을 누르면 키를 '1'로 저장하고 비로그인이면 인트로로", async () => {
    await renderRoot();
    fireEvent.press(await screen.findByText("stub:PermissionNotice"));
    expect(await screen.findByText("stub:Intro")).toBeTruthy();
    await waitFor(async () => expect(await AsyncStorage.getItem(NOTICE_KEY)).toBe("1"));
  });

  it("안내 확인 후 로그인 상태면 메인 탭으로", async () => {
    mockAuth.user = { id: 7 };
    await renderRoot();
    fireEvent.press(await screen.findByText("stub:PermissionNotice"));
    expect(await screen.findByText("stub:MainTabs")).toBeTruthy();
  });

  it("저장 실패(setItem 거절)해도 화면은 넘어감 — 오류를 삼킴", async () => {
    jest.spyOn(AsyncStorage, "setItem").mockRejectedValueOnce(new Error("disk full"));
    await renderRoot();
    fireEvent.press(await screen.findByText("stub:PermissionNotice"));
    expect(await screen.findByText("stub:Intro")).toBeTruthy();
  });

  it("저장소를 못 읽으면(getItem 거절) 안내로 막지 않음", async () => {
    jest.spyOn(AsyncStorage, "getItem").mockRejectedValueOnce(new Error("broken"));
    mockAuth.user = { id: 3 };
    await renderRoot();
    expect(await screen.findByText("stub:MainTabs")).toBeTruthy();
    expect(screen.queryByText("stub:PermissionNotice")).toBeNull();
  });

  it("안내를 봤고 로그인 상태면 메인 탭", async () => {
    await AsyncStorage.setItem(NOTICE_KEY, "1");
    mockAuth.user = { id: 1 };
    await renderRoot();
    expect(await screen.findByText("stub:MainTabs")).toBeTruthy();
  });

  it("안내를 봤고 비로그인이면 인트로가 첫 화면(로그인 아님)", async () => {
    await AsyncStorage.setItem(NOTICE_KEY, "1");
    await renderRoot();
    expect(await screen.findByText("stub:Intro")).toBeTruthy();
    expect(screen.queryByText("stub:Login")).toBeNull();
  });

  it("로딩이 끝나고 로그인되면 인트로 → 메인 탭으로 바뀜", async () => {
    await AsyncStorage.setItem(NOTICE_KEY, "1");
    mockAuth.loading = true;
    const r = await renderRoot();
    await screen.findByText("stub:Intro");
    mockAuth.loading = false;
    mockAuth.user = { id: 9 };
    await act(async () => {
      r.rerender(
        <NavigationContainer>
          <RootStackNavigator />
        </NavigationContainer>,
      );
    });
    expect(await screen.findByText("stub:MainTabs")).toBeTruthy();
  });
});
