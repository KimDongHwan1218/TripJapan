// 탭별 스택 5개(오늘·둘러보기·니루톡·일정·내 정보) — 첫 화면, 라우트 이름 ↔ 화면 연결, 뒤로(테스트 29차)
// 라우트 이름은 navigate 호출이 많은 곳에서 문자열로 쓰여, 이름이 바뀌거나 빠지면 런타임에야 "not handled" 오류가 남 → 여기서 고정.
// 화면은 모듈 경로와 받은 params만 그리는 가짜.
import React from "react";
import { render, screen, act } from "@testing-library/react-native";
import { NavigationContainer, createNavigationContainerRef } from "@react-navigation/native";

function mockScreen(id: string) {
  const { Text } = jest.requireActual("react-native");
  return ({ route }: { route: { params?: unknown } }) => <Text>{`screen:${id}:${JSON.stringify(route.params ?? null)}`}</Text>;
}
// 오늘
jest.mock("@/screens/home/HomeScreen.container", () => mockScreen("HomeContainer"));
jest.mock("@/screens/home/ReviewWriteScreen", () => mockScreen("ReviewWrite"));
jest.mock("@/screens/home/translation/TextTranslationScreen", () => mockScreen("TextTranslation"));
jest.mock("@/screens/home/translation/ImageTranslationScreen", () => mockScreen("ImageTranslation"));
jest.mock("@/screens/home/translation/VoiceTranslationScreen", () => mockScreen("VoiceTranslation"));
jest.mock("@/screens/home/WeatherDetailScreen", () => mockScreen("WeatherDetail"));
jest.mock("@/screens/home/ExchangeRateDetailScreen", () => mockScreen("ExchangeRateDetail"));
jest.mock("@/screens/home/TravelAlertDetailScreen", () => mockScreen("TravelAlertDetail"));
jest.mock("@/screens/settings/EmergencyContactsScreen", () => mockScreen("EmergencyContacts"));
// 니루톡
jest.mock("@/screens/community/CommunityScreen", () => mockScreen("Community"));
jest.mock("@/screens/community/PostCreateScreen", () => mockScreen("PostCreate"));
jest.mock("@/screens/community/PostSearchScreen", () => mockScreen("PostSearch"));
jest.mock("@/screens/community/redesign/TaviTalkPostDetailContainer", () => mockScreen("PostDetail"));
jest.mock("@/screens/community/BoardScreen", () => mockScreen("Board"));
jest.mock("@/screens/community/HotPostsScreen", () => mockScreen("HotPosts"));
jest.mock("@/screens/community/MyPostsScreen", () => mockScreen("MyPosts"));
jest.mock("@/screens/community/ProfileScreen", () => mockScreen("Profile"));
// 일정
jest.mock("@/screens/schedules/SchedulingScreen", () => mockScreen("Scheduling"));
jest.mock("@/screens/schedules/TripHistoryScreen", () => mockScreen("TripHistory"));
jest.mock("@/screens/schedules/TripEditScreen", () => mockScreen("TripEdit"));
jest.mock("@/screens/schedules/PastTripScreen", () => mockScreen("PastTrip"));
// 둘러보기
jest.mock("@/screens/search/SearchHubScreen", () => mockScreen("SearchHub"));
jest.mock("@/screens/search/CategoryScreen", () => mockScreen("Category"));
jest.mock("@/screens/search/AnimePilgrimageListScreen", () => mockScreen("AnimeList"));
jest.mock("@/screens/search/FavoritesScreen", () => mockScreen("Favorites"));
jest.mock("@/screens/search/ConbiniScreen", () => mockScreen("Conbini"));
jest.mock("@/screens/search/FacilityScreen", () => mockScreen("Facility"));
jest.mock("@/screens/search/DetailScreen", () => mockScreen("Detail"));
jest.mock("@/screens/search/AnimePilgrimageDetailScreen", () => mockScreen("AnimeDetail"));
// 내 정보
jest.mock("@/screens/settings/SettingsScreen", () => mockScreen("Settings"));
jest.mock("@/screens/settings/NoticeScreen", () => mockScreen("Notice"));
jest.mock("@/screens/settings/SupportScreen", () => mockScreen("Support"));
jest.mock("@/screens/settings/PolicyScreen", () => mockScreen("Policy"));
jest.mock("@/screens/settings/NoticeDetailScreen", () => mockScreen("NoticeDetail"));
jest.mock("@/screens/settings/ProfileEditScreen", () => mockScreen("ProfileEdit"));
jest.mock("@/screens/settings/NotificationSettingsScreen", () => mockScreen("NotificationSettings"));

import HomeStackNavigator from "@/navigation/HomeStackNavigator";
import CommunityStackNavigator from "@/navigation/CommunityStackNavigator";
import ScheduleStackNavigator from "@/navigation/ScheduleStackNavigator";
import SearchStackNavigator from "@/navigation/SearchStackNavigator";
import SettingsStackNavigator from "@/navigation/SettingsStackNavigator";

const navRef = createNavigationContainerRef<Record<string, object | undefined>>();

async function renderStack(Stack: React.ComponentType) {
  const r = render(
    <NavigationContainer ref={navRef}>
      <Stack />
    </NavigationContainer>,
  );
  await act(async () => {});
  return r;
}

async function go(name: string, params?: object) {
  await act(async () => {
    (navRef.navigate as (n: string, p?: object) => void)(name, params);
  });
}

// [라우트 이름, 가짜 화면 id] — 첫 줄이 스택의 첫 화면
type Case = [string, string];
const STACKS: [string, React.ComponentType, Case[]][] = [
  [
    "오늘(Home)",
    HomeStackNavigator,
    [
      ["Home", "HomeContainer"],
      ["TextTranslation", "TextTranslation"],
      ["ImageTranslation", "ImageTranslation"],
      ["VoiceTranslation", "VoiceTranslation"],
      ["ReviewWrite", "ReviewWrite"],
      ["WeatherDetail", "WeatherDetail"],
      ["ExchangeRateDetail", "ExchangeRateDetail"],
      ["TravelAlertDetail", "TravelAlertDetail"],
      ["EmergencyContacts", "EmergencyContacts"],
    ],
  ],
  [
    "니루톡(Community)",
    CommunityStackNavigator,
    [
      ["CommunityScreen", "Community"],
      ["BoardScreen", "Board"],
      ["HotPostsScreen", "HotPosts"],
      ["PostSearchScreen", "PostSearch"],
      ["MyPostsScreen", "MyPosts"],
      ["ProfileScreen", "Profile"],
      ["PostCreateScreen", "PostCreate"],
      ["PostDetailScreen", "PostDetail"],
      ["ReviewWrite", "ReviewWrite"],
    ],
  ],
  [
    "일정(Schedule)",
    ScheduleStackNavigator,
    [
      ["SchedulingScreen", "Scheduling"],
      ["TripHistoryScreen", "TripHistory"],
      ["TripEditScreen", "TripEdit"],
      ["PastTripScreen", "PastTrip"],
      ["ReviewWrite", "ReviewWrite"],
    ],
  ],
  [
    "둘러보기(Search)",
    SearchStackNavigator,
    [
      ["SearchHomeScreen", "SearchHub"],
      ["CategoryScreen", "Category"],
      ["AnimePilgrimageList", "AnimeList"],
      ["FavoritesScreen", "Favorites"],
      ["ConbiniScreen", "Conbini"],
      ["FacilityScreen", "Facility"],
      ["DetailScreen", "Detail"],
      ["ReviewWrite", "ReviewWrite"],
      ["AnimePilgrimageDetail", "AnimeDetail"],
    ],
  ],
  [
    "내 정보(Settings)",
    SettingsStackNavigator,
    [
      ["SettingsScreen", "Settings"],
      ["NotificationSettingsScreen", "NotificationSettings"],
      ["NoticeScreen", "Notice"],
      ["ProfileEditScreen", "ProfileEdit"],
      ["NoticeDetailScreen", "NoticeDetail"],
      ["SupportScreen", "Support"],
      ["PolicyScreen", "Policy"],
      ["EmergencyContactsScreen", "EmergencyContacts"],
    ],
  ],
];

describe.each(STACKS)("%s 스택", (_label, Stack, cases) => {
  const [rootRoute, rootId] = cases[0];

  it(`첫 화면은 ${rootRoute}, params 없음, 뒤로 갈 곳 없음`, async () => {
    await renderStack(Stack);
    expect(navRef.getCurrentRoute()?.name).toBe(rootRoute);
    expect(screen.getByText(`screen:${rootId}:null`)).toBeTruthy();
    expect(navRef.canGoBack()).toBe(false);
  });

  it("등록된 라우트 목록이 정확히 이것뿐(빠지거나 남는 이름 없음)", async () => {
    await renderStack(Stack);
    expect((navRef.getRootState()?.routeNames ?? [])).toEqual(cases.map((c) => c[0]));
  });

  it.each(cases.slice(1))("%s → %s 화면, params 전달, 뒤로 = 첫 화면", async (route, id) => {
    await renderStack(Stack);
    await go(route, { probe: 1 });
    expect(navRef.getCurrentRoute()?.name).toBe(route);
    expect(screen.getByText(`screen:${id}:{"probe":1}`)).toBeTruthy();
    await act(async () => {
      navRef.goBack();
    });
    expect(navRef.getCurrentRoute()?.name).toBe(rootRoute);
  });
});

describe("스택 사이 공통", () => {
  it("리뷰 쓰기(ReviewWrite)는 오늘·둘러보기·니루톡·일정 네 스택에 같은 이름으로 있음(내 정보엔 없음)", async () => {
    const has = async (Stack: React.ComponentType) => {
      const r = await renderStack(Stack);
      const names = (navRef.getRootState()?.routeNames ?? []);
      r.unmount();
      return names.includes("ReviewWrite");
    };
    expect(await has(HomeStackNavigator)).toBe(true);
    expect(await has(SearchStackNavigator)).toBe(true);
    expect(await has(CommunityStackNavigator)).toBe(true);
    expect(await has(ScheduleStackNavigator)).toBe(true);
    expect(await has(SettingsStackNavigator)).toBe(false);
  });

  it("같은 상세 화면을 두 번 열면 쌓여서 뒤로 두 번에 첫 화면(push)", async () => {
    await renderStack(SearchStackNavigator);
    await act(async () => {
      navRef.dispatch({ type: "PUSH", payload: { name: "DetailScreen", params: { placeId: 1 } } });
    });
    await act(async () => {
      navRef.dispatch({ type: "PUSH", payload: { name: "DetailScreen", params: { placeId: 2 } } });
    });
    expect(screen.getByText('screen:Detail:{"placeId":2}')).toBeTruthy();
    await act(async () => navRef.goBack());
    expect(navRef.getCurrentRoute()?.params).toEqual({ placeId: 1 });
    await act(async () => navRef.goBack());
    expect(navRef.getCurrentRoute()?.name).toBe("SearchHomeScreen");
  });

  it("없는 라우트로 navigate하면 화면이 바뀌지 않음", async () => {
    const err = jest.spyOn(console, "error").mockImplementation(() => {});
    await renderStack(HomeStackNavigator);
    await go("FlightSearch");
    expect(navRef.getCurrentRoute()?.name).toBe("Home");
    err.mockRestore();
  });
});
