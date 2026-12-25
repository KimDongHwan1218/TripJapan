// 내 정보(설정 탭 첫 화면) container — 개수·사진·'내가 남긴 것' 이동(38차). 기존 SettingsScreen.test.tsx가 안 본 것:
// 지난 여행 개수(getTripPhase POST 기준), 여행이 이미 있으면 받기 전이어도 개수, 저장한 곳이 있으면 받는 중이어도 개수,
// 프로필 API의 서명 사진 주소가 로컬 경로보다 먼저, 경로만 있으면 사진 없음, 이름 없으면 name으로,
// 지난 여행·저장한 곳·내 글 줄이 각 탭 화면으로 returnTo "설정"을 들고 감. 2026-12-25 오토파일럿. 공통 목은 jest.setup.tsx
import React from "react";
import { Image } from "react-native";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import SettingsScreenContainer from "@/screens/settings/SettingsScreen.container";

const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => mockNav,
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
const countIn = (label: string) => screen.getByLabelText(label);
const imageUris = () => screen.UNSAFE_queryAllByType(Image).map((i) => (i.props.source as { uri?: string })?.uri).filter((u): u is string => typeof u === "string");

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  mockAuth.user = { id: 7, nickname: "동동", profile_image: null };
  mockTrip.trips = [];
  mockTrip.tripsState = { status: "loading" };
  mockFav.favorites = [];
  mockFav.loadState = "loading";
  fetchMock = jest.fn(() => json(200, {}));
  global.fetch = fetchMock as unknown as typeof fetch;
});

test("지난 여행 개수는 끝난 여행만, 여행이 이미 있으면 받는 중이어도 '여행 N번'", async () => {
  mockTrip.trips = [
    { id: 1, city: "Osaka", start_date: "2020-01-01", end_date: "2020-01-03" },
    { id: 2, city: "Tokyo", start_date: "2021-05-01", end_date: "2021-05-02" },
    { id: 3, city: "Kyoto", start_date: "2099-01-01", end_date: "2099-01-05" },
  ];
  render(<SettingsScreenContainer />);
  expect(countIn("지난 여행")).toHaveTextContent(/2/);
  expect(screen.getByText("여행 3번")).toBeTruthy();
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
});

test("저장한 곳이 있으면 받는 중이어도 개수를 보여 줌(0만 숨김)", async () => {
  mockFav.favorites = [{ id: 1 }, { id: 2 }];
  render(<SettingsScreenContainer />);
  expect(countIn("저장한 곳")).toHaveTextContent(/2/);
  expect(screen.getByText("저장 2")).toBeTruthy();
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
});

test("프로필 API의 사진 주소가 로컬 user.profile_image보다 먼저", async () => {
  mockAuth.user = { id: 7, nickname: "동동", profile_image: "https://old.example/expired.jpg" };
  fetchMock.mockImplementation(() => json(200, { post_count: 0, profile_image_url: "https://cdn.example/signed.jpg?t=1" }));
  render(<SettingsScreenContainer />);
  expect(imageUris()).toEqual(["https://old.example/expired.jpg"]);
  await waitFor(() => expect(imageUris()).toEqual(["https://cdn.example/signed.jpg?t=1"]));
  // 0개도 숫자로(받은 값이니 틀린 0이 아님)
  expect(countIn("내 글")).toHaveTextContent(/0/);
});

test("로컬에 경로(u1/profile/…)만 있고 프로필 API가 실패하면 사진 없이 회색 원", async () => {
  mockAuth.user = { id: 7, nickname: "", name: "김여행", profile_image: "u1/profile/a.jpg" };
  fetchMock.mockImplementation(() => json(500, null));
  render(<SettingsScreenContainer />);
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  expect(imageUris()).toEqual([]);
  // 닉네임이 비면 name
  expect(screen.getByText("김여행")).toBeTruthy();
});

test("지난 여행·저장한 곳·내 글 줄은 각 탭 화면으로 returnTo '설정'을 들고 감", async () => {
  render(<SettingsScreenContainer />);
  fireEvent.press(screen.getByLabelText("지난 여행"));
  fireEvent.press(screen.getByLabelText("저장한 곳"));
  fireEvent.press(screen.getByLabelText("내 글"));
  expect(mockNav.navigate.mock.calls).toEqual([
    ["일정", { screen: "TripHistoryScreen", params: { returnTo: "설정" }, initial: false }],
    ["검색", { screen: "FavoritesScreen", params: { returnTo: "설정" }, initial: false }],
    ["타비톡", { screen: "MyPostsScreen", params: { returnTo: "설정" }, initial: false }],
  ]);
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
});

test("로그인 → 로그아웃으로 바뀌면 받은 내 글 개수를 지움", async () => {
  fetchMock.mockImplementation(() => json(200, { post_count: 4 }));
  const r = render(<SettingsScreenContainer />);
  await waitFor(() => expect(countIn("내 글")).toHaveTextContent(/4/));
  mockAuth.user = null;
  r.rerender(<SettingsScreenContainer />);
  await waitFor(() => expect(countIn("내 글")).not.toHaveTextContent(/\d/));
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
