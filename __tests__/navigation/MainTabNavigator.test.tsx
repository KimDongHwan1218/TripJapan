// MainTabNavigator — 탭 순서·보이는 이름·테스트 ID·탭바 숨김·뒤로(history)(테스트 29차)
// 각 탭 스택은 이름과 받은 params.screen만 그리는 가짜로 바꿈(스택 자체는 StackNavigators.test.tsx).
import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react-native";
import { NavigationContainer, createNavigationContainerRef } from "@react-navigation/native";

function mockStack(name: string) {
  const { Text } = jest.requireActual("react-native");
  return ({ route }: { route: { params?: { screen?: string } } }) => (
    <Text>{`stack:${name}:${route.params?.screen ?? "root"}`}</Text>
  );
}
jest.mock("@/navigation/HomeStackNavigator", () => mockStack("home"));
jest.mock("@/navigation/SearchStackNavigator", () => mockStack("search"));
jest.mock("@/navigation/CommunityStackNavigator", () => mockStack("talk"));
jest.mock("@/navigation/ScheduleStackNavigator", () => mockStack("schedule"));
jest.mock("@/navigation/SettingsStackNavigator", () => mockStack("settings"));
jest.mock("expo-status-bar", () => ({ StatusBar: () => null }));

import MainTabs from "@/navigation/MainTabNavigator";
import type { MainTabParamList } from "@/navigation/MainTabNavigator";

const navRef = createNavigationContainerRef<MainTabParamList>();

async function renderTabs() {
  const r = render(
    <NavigationContainer ref={navRef}>
      <MainTabs />
    </NavigationContainer>,
  );
  await act(async () => {});
  return r;
}

// 탭바가 display:none이면 버튼이 숨김 요소가 됨 → 기본 쿼리(숨김 제외)로는 안 보이고, 숨김 포함 쿼리로는 있음
function expectTabBarHidden(testID: string) {
  expect(screen.queryByTestId(testID)).toBeNull();
  expect(screen.getByTestId(testID, { includeHiddenElements: true })).not.toBeVisible();
}
function expectTabBarShown(testID: string) {
  expect(screen.getByTestId(testID)).toBeVisible();
}

// 탭 이동 — 타입이 탭마다 달라 테스트에선 느슨하게
async function go(name: string, params?: object) {
  await act(async () => {
    (navRef.navigate as (n: string, p?: object) => void)(name, params);
  });
}

// 탭 버튼 누름은 라이브러리(bottom-tabs 7) 안에서 옛 navigate({name}) 형태를 써서 deprecated 경고가 남 — 앱 코드 문제 아님, 그 문구만 거름
const realWarn = console.warn;
beforeAll(() => {
  jest.spyOn(console, "warn").mockImplementation((...args: unknown[]) => {
    if (String(args[0]).includes("Passing an object as the argument to 'navigate'")) return;
    realWarn(...args);
  });
});
afterAll(() => jest.restoreAllMocks());

describe("MainTabNavigator", () => {
  it("첫 탭은 홈(보이는 이름 '오늘')", async () => {
    await renderTabs();
    expect(screen.getByText("stack:home:root")).toBeTruthy();
    expect(navRef.getCurrentRoute()?.name).toBe("홈");
  });

  it("보이는 이름 5개가 정해진 순서(오늘·둘러보기·니루톡·일정·내 정보)", async () => {
    await renderTabs();
    const labels = ["오늘", "둘러보기", "니루톡", "일정", "내 정보"];
    for (const l of labels) expect(screen.getByText(l)).toBeTruthy();
    const ids = ["tab-home", "tab-search", "tab-talk", "tab-schedule", "tab-settings"];
    const all = screen.UNSAFE_root.findAll((n) => typeof n.props.testID === "string" && ids.includes(n.props.testID) && typeof n.type === "string");
    const order = all.map((n) => n.props.testID).filter((v, i, a) => a.indexOf(v) === i);
    expect(order).toEqual(ids);
  });

  it("라우트 이름 '홈'·'설정' 같은 글자는 탭 라벨로 보이지 않음(보이는 이름만 label)", async () => {
    await renderTabs();
    expect(screen.queryByText("홈")).toBeNull();
    expect(screen.queryByText("설정")).toBeNull();
    expect(screen.queryByText("타비톡")).toBeNull();
  });

  it("탭 버튼을 누르면 그 탭으로(둘러보기·니루톡·일정·내 정보)", async () => {
    await renderTabs();
    const cases: [string, string, string][] = [
      ["tab-search", "검색", "stack:search:root"],
      ["tab-talk", "타비톡", "stack:talk:root"],
      ["tab-schedule", "일정", "stack:schedule:root"],
      ["tab-settings", "설정", "stack:settings:root"],
    ];
    for (const [testID, route, text] of cases) {
      await act(async () => {
        fireEvent.press(screen.getByTestId(testID));
      });
      expect(navRef.getCurrentRoute()?.name).toBe(route);
      expect(screen.getByText(text)).toBeTruthy();
    }
  });

  it("접근성 이름은 보이는 이름(시스템 '홈' 버튼과 안 겹침)", async () => {
    await renderTabs();
    expect(screen.getByLabelText("오늘")).toBeTruthy();
    expect(screen.getByLabelText("내 정보")).toBeTruthy();
  });

  it("선택된 탭은 채운 아이콘, 나머지는 outline", async () => {
    await renderTabs();
    expect(screen.getByText("icon:today")).toBeTruthy();
    expect(screen.getByText("icon:compass-outline")).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByTestId("tab-search"));
    });
    expect(screen.getByText("icon:compass")).toBeTruthy();
    expect(screen.getByText("icon:today-outline")).toBeTruthy();
  });

  it("둘러보기 안 DetailScreen·ReviewWrite에선 탭바를 숨김", async () => {
    await renderTabs();
    for (const inner of ["DetailScreen", "ReviewWrite"]) {
      await go("검색", { screen: inner });
      expect(screen.getByText(`stack:search:${inner}`)).toBeTruthy();
      expectTabBarHidden("tab-home");
    }
  });

  it("니루톡 안 PostCreateScreen·PostDetailScreen에선 탭바를 숨김", async () => {
    await renderTabs();
    for (const inner of ["PostCreateScreen", "PostDetailScreen"]) {
      await go("타비톡", { screen: inner });
      expectTabBarHidden("tab-talk");
    }
  });

  it("내 정보 안 ProfileEditScreen·일정 안 TripEditScreen도 숨김", async () => {
    await renderTabs();
    await go("설정", { screen: "ProfileEditScreen" });
    expectTabBarHidden("tab-settings");
    await go("일정", { screen: "TripEditScreen" });
    expectTabBarHidden("tab-schedule");
  });

  it("숨김 목록에 없는 화면(FavoritesScreen·대소문자 다른 detailscreen)은 탭바 보임 — 경계값", async () => {
    await renderTabs();
    await go("검색", { screen: "FavoritesScreen" });
    expectTabBarShown("tab-home");
    await go("검색", { screen: "detailscreen" });
    expectTabBarShown("tab-home");
  });

  it("숨김 화면에서 같은 탭 루트로 돌아오면 탭바가 다시 보임", async () => {
    await renderTabs();
    await go("검색", { screen: "DetailScreen" });
    expectTabBarHidden("tab-search");
    await go("검색", { screen: "SearchHomeScreen" });
    expectTabBarShown("tab-search");
  });

  it("뒤로는 지나온 탭으로(backBehavior=history) — 홈이 아니라 직전 탭", async () => {
    await renderTabs();
    await go("일정");
    await go("타비톡");
    await act(async () => {
      navRef.goBack();
    });
    expect(navRef.getCurrentRoute()?.name).toBe("일정");
    await act(async () => {
      navRef.goBack();
    });
    expect(navRef.getCurrentRoute()?.name).toBe("홈");
    expect(navRef.canGoBack()).toBe(false);
  });
});
