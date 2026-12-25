// 프로필 — view(로딩·실패·다시 시도·사진 실패)와 container(fetch 목: 401이면 실패 화면, 다시 시도하면 다시 요청)
// RNTL 시범(2026-12-23 오토파일럿)
import React from "react";
// SubTop이 useSafeAreaInsets를 씀 — Provider 없이 렌더하려고 라이브러리 공식 목
jest.mock("react-native-safe-area-context", () => require("react-native-safe-area-context/jest/mock").default);
// 아이콘 폰트 비동기 로딩이 act() 밖 setState 경고를 내서 이름만 그리는 가짜로
jest.mock("@expo/vector-icons", () => {
  const { Text } = jest.requireActual("react-native");
  const Icon = ({ name }: { name: string }) => <Text>{`icon:${name}`}</Text>;
  return new Proxy({}, { get: () => Icon });
});
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import ProfileView, { type ProfileData } from "@/screens/community/ProfileScreen.view";
import ProfileScreenContainer from "@/screens/community/ProfileScreen.container";

// config/env.ts는 .env 값이 없으면 throw — 테스트에는 .env가 없어서 목으로
jest.mock("@/config/env", () => ({ ENV: { API_BASE_URL: "https://api.test" } }));
// 읽기 요청이 저장된 토큰을 붙임(utils/sessionFetch, 사진 접근 7절 ③) — 라이브러리 공식 목(빈 저장소 = 비로그인)
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockNav,
  useRoute: () => ({ params: { userId: 7 } }),
  // design-loop에서 ProfileScreen이 useReturnToTab(useFocusEffect)을 쓰게 됨 — 테스트에선 뒤로 처리 불필요
  useFocusEffect: () => {},
}));

const profile: ProfileData = { nickname: "도쿄러버", profile_image_url: null, post_count: 2, badges: [{ city: "tokyo", count: 2 }] };
const viewBase = {
  profile: null as ProfileData | null,
  loading: false,
  failed: false,
  onRetry: jest.fn(),
  photos: [] as { id: number; uri: string }[],
  onBack: jest.fn(),
  onPressPhoto: jest.fn(),
};

beforeEach(() => jest.clearAllMocks());

describe("ProfileView", () => {
  test("불러오는 중이면 로딩 표시만, 실패 문구는 없음", () => {
    render(<ProfileView {...viewBase} loading />);
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    expect(screen.queryByText("프로필을 불러오지 못했어요")).toBeNull();
  });

  test("실패면 안내 + '다시 시도'가 onRetry, 가짜 '글 0'을 그리지 않음", () => {
    render(<ProfileView {...viewBase} failed />);
    expect(screen.getByText("프로필을 불러오지 못했어요")).toBeTruthy();
    expect(screen.queryByText("도쿄러버")).toBeNull();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(viewBase.onRetry).toHaveBeenCalledTimes(1);
  });

  test("프로필이 있으면 닉네임을 그림", () => {
    render(<ProfileView {...viewBase} profile={profile} />);
    expect(screen.getByText("도쿄러버")).toBeTruthy();
  });

  test("숫자 줄: 다녀온 도시·글·뱃지(간 곳/전체)를 숫자로, 큰 수는 쉼표", () => {
    render(<ProfileView {...viewBase} profile={{ ...profile, post_count: 1234 }} />);
    expect(screen.getByLabelText("다녀온 도시 1")).toBeTruthy();
    expect(screen.getByLabelText("글 1,234")).toBeTruthy();
    expect(screen.getByLabelText(/^뱃지 1\/\d+$/)).toBeTruthy();
  });
});

describe("ProfileScreenContainer (fetch 목)", () => {
  const json = (status: number, body: unknown) =>
    Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
  let fetchMock: jest.Mock;
  beforeEach(() => {
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  test("프로필 API가 401이면 실패 화면, 다시 시도하면 다시 요청해서 프로필을 그림", async () => {
    fetchMock.mockImplementation((url: string) => (url.includes("/profile") ? json(401, { error: "unauthorized" }) : json(200, [])));
    render(<ProfileScreenContainer />);
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    expect(await screen.findByText("프로필을 불러오지 못했어요")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/community/users/7/profile", expect.anything());

    fetchMock.mockImplementation((url: string) => (url.includes("/profile") ? json(200, profile) : json(200, [])));
    fireEvent.press(screen.getByText("다시 시도"));
    expect(await screen.findByText("도쿄러버")).toBeTruthy();
    expect(fetchMock.mock.calls.filter(([u]) => String(u).includes("/profile"))).toHaveLength(2);
  });

  test("글 목록만 실패(500)하면 프로필은 보여 줌", async () => {
    fetchMock.mockImplementation((url: string) => (url.includes("/profile") ? json(200, profile) : json(500, null)));
    render(<ProfileScreenContainer />);
    expect(await screen.findByText("도쿄러버")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText("프로필을 불러오지 못했어요")).toBeNull());
  });
});
