// 프로필 container 직접 테스트(36차) — useProfile·useReturnToTab·view를 가짜로 바꾸고 userId 전달, 로딩·실패·사진 실패 값,
// 다시 시도 = reload, 뒤로(returnTo 있으면 탭 복귀, 없으면 goBack), 사진 → 글 상세를 본다.
// 진짜 fetch로 그리는 테스트는 ProfileScreen.test.tsx
import React from "react";
import { render } from "@testing-library/react-native";

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
let mockParams: { userId: number } = { userId: 5 };
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: mockNavigate, goBack: mockGoBack }),
  useRoute: () => ({ params: mockParams }),
}));

let mockBackToTab: jest.Mock | null = null;
jest.mock("@/hooks/useReturnToTab", () => ({ useReturnToTab: () => mockBackToTab }));

let mockLast: any = null;
jest.mock("@/screens/community/ProfileScreen.view", () => ({
  __esModule: true,
  default: (props: any) => {
    mockLast = props;
    return null;
  },
}));

const mockReload = jest.fn();
let mockProfileState: any = {};
const mockUseProfile = jest.fn((_id: number) => ({ ...mockProfileState, reload: mockReload }));
jest.mock("@/screens/community/hooks/useProfile", () => ({ useProfile: (id: number) => mockUseProfile(id) }));

import ProfileScreenContainer from "@/screens/community/ProfileScreen.container";

beforeEach(() => {
  jest.clearAllMocks();
  mockLast = null;
  mockParams = { userId: 5 };
  mockBackToTab = null;
  mockProfileState = { profile: null, photos: [], loading: false, failed: false, photosFailed: false };
});

describe("ProfileScreen.container", () => {
  test("route의 userId로 useProfile을 부름", () => {
    mockParams = { userId: 42 };
    render(<ProfileScreenContainer />);
    expect(mockUseProfile).toHaveBeenCalledWith(42);
  });

  test("받는 중이면 loading=true, 프로필 없음", () => {
    mockProfileState = { ...mockProfileState, loading: true };
    render(<ProfileScreenContainer />);
    expect(mockLast.loading).toBe(true);
    expect(mockLast.profile).toBeNull();
    expect(mockLast.failed).toBe(false);
  });

  test("실패(401·500 등)면 failed=true, 다시 시도 = reload", () => {
    mockProfileState = { ...mockProfileState, failed: true };
    render(<ProfileScreenContainer />);
    expect(mockLast.failed).toBe(true);
    mockLast.onRetry();
    expect(mockReload).toHaveBeenCalledTimes(1);
  });

  test("프로필은 왔고 사진만 실패면 photosFailed만 true", () => {
    const profile = { id: 5, nickname: "여행자" };
    mockProfileState = { ...mockProfileState, profile, photosFailed: true };
    render(<ProfileScreenContainer />);
    expect(mockLast.profile).toBe(profile);
    expect(mockLast.failed).toBe(false);
    expect(mockLast.photosFailed).toBe(true);
  });

  test("사진 목록을 그대로, 누르면 글 상세(postId)", () => {
    const photos = [{ postId: 3, uri: "https://img.test/a.jpg" }];
    mockProfileState = { ...mockProfileState, photos };
    render(<ProfileScreenContainer />);
    expect(mockLast.photos).toBe(photos);
    mockLast.onPressPhoto(3);
    expect(mockNavigate).toHaveBeenCalledWith("PostDetailScreen", { postId: 3 });
  });

  test("타비톡 안에서 왔으면(returnTo 없음) 뒤로 = goBack", () => {
    render(<ProfileScreenContainer />);
    mockLast.onBack();
    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });

  test("내 정보에서 왔으면(returnTo) 뒤로 = 탭 복귀, goBack 안 함", () => {
    mockBackToTab = jest.fn();
    render(<ProfileScreenContainer />);
    expect(mockLast.onBack).toBe(mockBackToTab);
    mockLast.onBack();
    expect(mockBackToTab).toHaveBeenCalledTimes(1);
    expect(mockGoBack).not.toHaveBeenCalled();
  });
});
