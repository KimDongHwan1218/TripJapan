// 62차: 글쓰기 컨테이너(PostCreateScreen.container), 프로필 편집 컨테이너(ProfileEditScreen.container),
// 홈 컨테이너(HomeScreen.container), 편의점 컨테이너(ConbiniScreen.container) — view는 가짜로 두고 넘기는 props만 본다
import React from "react";
import { Alert } from "react-native";
import { render, act } from "@testing-library/react-native";

const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
let mockParams: any = {};
let mockFocus: (() => void) | null = null;
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockParams }),
  useFocusEffect: (cb: () => void) => {
    mockFocus = cb;
  },
}));
jest.mock("@/contexts/AuthContext", () => ({ useAuth: jest.fn() }));
jest.mock("@/contexts/ToastContext", () => ({ useToast: jest.fn() }));
jest.mock("@/contexts/CommunityContext", () => ({ useCommunity: jest.fn() }));
jest.mock("@/contexts/TripContext", () => ({ useTrip: jest.fn() }));
jest.mock("@/screens/community/hooks/usePostCreate", () => ({ usePostCreate: jest.fn() }));
jest.mock("@/screens/settings/hooks/useProfileUpload", () => ({ uploadProfileImage: jest.fn() }));
jest.mock("@/screens/home/hooks/useWeather", () => ({ useWeather: jest.fn() }));
jest.mock("@/screens/home/hooks/useExchangeRate", () => ({ useExchangeRate: jest.fn() }));
jest.mock("@/screens/home/hooks/useYoutuberPicks", () => ({ useYoutuberPicks: jest.fn() }));
jest.mock("expo-image-picker", () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
  MediaTypeOptions: { Images: "Images" },
}));

let mockViewProps: any = null;
let mockReviewCompose = 0;
jest.mock("@/screens/community/PostCreateScreen.view", () => (p: any) => {
  mockViewProps = p;
  return null;
});
jest.mock("@/screens/community/TripReviewComposeScreen", () => () => {
  mockReviewCompose++;
  return null;
});
jest.mock("@/screens/settings/ProfileEditScreen.view", () => (p: any) => {
  mockViewProps = p;
  return null;
});
jest.mock("@/screens/home/HomeScreen.view", () => (p: any) => {
  mockViewProps = p;
  return null;
});
jest.mock("@/screens/search/ConbiniScreen.view", () => (p: any) => {
  mockViewProps = p;
  return null;
});

import * as ImagePicker from "expo-image-picker";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { useCommunity } from "@/contexts/CommunityContext";
import { useTrip } from "@/contexts/TripContext";
import { usePostCreate } from "@/screens/community/hooks/usePostCreate";
import { uploadProfileImage } from "@/screens/settings/hooks/useProfileUpload";
import { useWeather } from "@/screens/home/hooks/useWeather";
import { useExchangeRate } from "@/screens/home/hooks/useExchangeRate";
import { useYoutuberPicks } from "@/screens/home/hooks/useYoutuberPicks";
import PostCreateScreenContainer from "@/screens/community/PostCreateScreen.container";
import ProfileEditScreenContainer from "@/screens/settings/ProfileEditScreen.container";
import HomeScreenContainer from "@/screens/home/HomeScreen.container";
import ConbiniScreenContainer from "@/screens/search/ConbiniScreen.container";
import { KONBINI_ITEMS, KONBINI_TIPS } from "@/constants/konbini";
import { ymd } from "@/domain/scheduleStatus";

beforeEach(() => {
  mockViewProps = null;
  mockReviewCompose = 0;
  mockFocus = null;
  mockParams = {};
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

describe("PostCreateScreen.container", () => {
  const showToast = jest.fn();
  const markAllStale = jest.fn();
  const submitPost = jest.fn();
  const hook = (over: any = {}) => ({ loading: false, images: [], pickImages: jest.fn(), removeImage: jest.fn(), submitPost, ...over });
  beforeEach(() => {
    (useAuth as jest.Mock).mockReturnValue({ user: { id: "12" } });
    (useToast as jest.Mock).mockReturnValue({ showToast });
    (useCommunity as jest.Mock).mockReturnValue({ markAllStale });
    (usePostCreate as jest.Mock).mockReturnValue(hook());
  });

  it("새 글: 빈 제목·본문, 게시판은 params, 수정 아님, 사진은 빈 배열로 훅 부름", () => {
    mockParams = { boardType: "free" };
    render(<PostCreateScreenContainer />);
    expect(usePostCreate).toHaveBeenCalledWith([]);
    expect(mockViewProps).toMatchObject({ boardType: "free", title: "", body: "", editing: false, loading: false });
  });
  it("수정: 원래 글의 제목·본문·사진으로 시작", () => {
    mockParams = { boardType: "free", editPost: { id: 5, title: "T", content: "B", image_urls: ["https://a/1.jpg"] } };
    render(<PostCreateScreenContainer />);
    expect(usePostCreate).toHaveBeenCalledWith(["https://a/1.jpg"]);
    expect(mockViewProps).toMatchObject({ title: "T", body: "B", editing: true });
  });
  it("새 글 등록 성공: 목록 굳힘 해제·토스트·새 글과 함께 목록으로", () => {
    mockParams = { boardType: "free" };
    render(<PostCreateScreenContainer />);
    act(() => mockViewProps.onChangeTitle("제목"));
    act(() => mockViewProps.onChangeBody("본문"));
    act(() => mockViewProps.onSubmit());
    const arg = submitPost.mock.calls[0][0];
    expect(arg).toMatchObject({ userId: 12, boardType: "free", title: "제목", body: "본문", editPostId: undefined });
    arg.onSuccess({ id: 99 });
    expect(markAllStale).toHaveBeenCalled();
    expect(showToast).toHaveBeenCalledWith("게시글이 등록됐어요.", "success");
    expect(mockNav.navigate).toHaveBeenCalledWith("CommunityScreen", { newPost: { id: 99 }, fromCreate: true });
  });
  it("수정 성공: 수정 토스트 + 뒤로(목록으로 이동 안 함)", () => {
    mockParams = { boardType: "free", editPost: { id: 5, title: "T", content: "B" } };
    render(<PostCreateScreenContainer />);
    act(() => mockViewProps.onSubmit());
    const arg = submitPost.mock.calls[0][0];
    expect(arg.editPostId).toBe(5);
    arg.onSuccess({ id: 5 });
    expect(showToast).toHaveBeenCalledWith("게시글이 수정됐어요.", "success");
    expect(mockNav.goBack).toHaveBeenCalled();
    expect(mockNav.navigate).not.toHaveBeenCalled();
  });
  it("비로그인이면 userId undefined", () => {
    (useAuth as jest.Mock).mockReturnValue({ user: null });
    mockParams = { boardType: "free" };
    render(<PostCreateScreenContainer />);
    act(() => mockViewProps.onSubmit());
    expect(submitPost.mock.calls[0][0].userId).toBeUndefined();
  });
  it("쓴 게 없으면 '여행후기' 칩은 묻지 않고 전용 화면으로", () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    mockParams = { boardType: "free" };
    render(<PostCreateScreenContainer />);
    act(() => mockViewProps.onChangeBoardType("review"));
    expect(alert).not.toHaveBeenCalled();
    expect(mockReviewCompose).toBeGreaterThan(0);
  });
  it("쓴 글이 있으면 묻고, '그대로 쓰기'면 그대로, '여행후기로'면 바꿈", () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    mockParams = { boardType: "free" };
    render(<PostCreateScreenContainer />);
    act(() => mockViewProps.onChangeBody("쓰던 글"));
    act(() => mockViewProps.onChangeBoardType("review"));
    expect(alert).toHaveBeenCalledTimes(1);
    expect(mockReviewCompose).toBe(0);
    const buttons = alert.mock.calls[0][2] as any[];
    expect(buttons[0]).toMatchObject({ text: "그대로 쓰기", style: "cancel" });
    act(() => buttons[1].onPress());
    expect(mockReviewCompose).toBeGreaterThan(0);
  });
  it("사진만 있어도 묻는다", () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    (usePostCreate as jest.Mock).mockReturnValue(hook({ images: ["file://a.jpg"] }));
    mockParams = { boardType: "free" };
    render(<PostCreateScreenContainer />);
    act(() => mockViewProps.onChangeBoardType("review"));
    expect(alert).toHaveBeenCalled();
  });
  it("다른 게시판으로는 묻지 않고 바꿈", () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    mockParams = { boardType: "free" };
    render(<PostCreateScreenContainer />);
    act(() => mockViewProps.onChangeBody("쓰던 글"));
    act(() => mockViewProps.onChangeBoardType("question"));
    expect(alert).not.toHaveBeenCalled();
    expect(mockViewProps.boardType).toBe("question");
  });
  it("수정 중엔 후기 게시판이어도 전용 화면을 띄우지 않음", () => {
    mockParams = { boardType: "review", editPost: { id: 3, title: "옛 후기", content: "x" } };
    render(<PostCreateScreenContainer />);
    expect(mockReviewCompose).toBe(0);
    expect(mockViewProps.boardType).toBe("review");
  });
  it("params가 처음부터 review면 전용 화면", () => {
    mockParams = { boardType: "review" };
    render(<PostCreateScreenContainer />);
    expect(mockReviewCompose).toBeGreaterThan(0);
    expect(mockViewProps).toBeNull();
  });
});

describe("ProfileEditScreen.container", () => {
  const updateProfile = jest.fn();
  const user = { id: "7", nickname: "니루", profile_image: "https://img/a.jpg", email: "a@b.c" };
  beforeEach(() => {
    (useAuth as jest.Mock).mockReturnValue({ user, updateProfile });
    (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValue({ status: "granted" });
  });

  it("비로그인이면 아무것도 그리지 않음", () => {
    (useAuth as jest.Mock).mockReturnValue({ user: null, updateProfile });
    render(<ProfileEditScreenContainer />);
    expect(mockViewProps).toBeNull();
  });
  it("처음엔 바뀐 게 없어 저장 불가, 이메일 없으면 빈 문자열", () => {
    (useAuth as jest.Mock).mockReturnValue({ user: { ...user, email: null }, updateProfile });
    render(<ProfileEditScreenContainer />);
    expect(mockViewProps).toMatchObject({ nickname: "니루", email: "", profileImage: "https://img/a.jpg", canSave: false });
  });
  it("닉네임 앞뒤 공백만 바꾸면 저장 불가, 빈 닉네임도 불가", () => {
    render(<ProfileEditScreenContainer />);
    act(() => mockViewProps.onChangeNickname("  니루  "));
    expect(mockViewProps.canSave).toBe(false);
    act(() => mockViewProps.onChangeNickname("   "));
    expect(mockViewProps.canSave).toBe(false);
    act(() => mockViewProps.onChangeNickname("새이름"));
    expect(mockViewProps.canSave).toBe(true);
  });
  it("그릴 수 없는 경로(u1/profile/x.jpg)는 빈 사진으로", () => {
    (useAuth as jest.Mock).mockReturnValue({ user: { ...user, profile_image: "u1/profile/x.jpg" }, updateProfile });
    render(<ProfileEditScreenContainer />);
    expect(mockViewProps.profileImage).toBe("");
  });
  it("저장 성공: 공백 뺀 닉네임으로 보내고 뒤로", async () => {
    updateProfile.mockResolvedValue(undefined);
    render(<ProfileEditScreenContainer />);
    act(() => mockViewProps.onChangeNickname(" 새이름 "));
    await act(async () => mockViewProps.onSave());
    expect(updateProfile).toHaveBeenCalledWith({ nickname: "새이름", profile_image: "https://img/a.jpg" });
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
    expect(mockViewProps.saving).toBe(false);
  });
  it("저장 실패: 한국어 오류는 그대로, 영어는 기본 문구, 뒤로 안 감", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    updateProfile.mockRejectedValueOnce(new Error("로그인이 만료됐어요")).mockRejectedValueOnce(new Error("Network failed"));
    render(<ProfileEditScreenContainer />);
    await act(async () => mockViewProps.onSave());
    await act(async () => mockViewProps.onSave());
    expect(alert.mock.calls[0]).toEqual(["저장하지 못했어요", "로그인이 만료됐어요"]);
    expect(alert.mock.calls[1]).toEqual(["저장하지 못했어요", "잠시 후 다시 해 주세요."]);
    expect(mockNav.goBack).not.toHaveBeenCalled();
  });
  it("저장 중 연타는 한 번만", async () => {
    let resolve!: () => void;
    updateProfile.mockReturnValue(new Promise<void>((r) => (resolve = r)));
    render(<ProfileEditScreenContainer />);
    await act(async () => {
      mockViewProps.onSave();
    });
    expect(mockViewProps.saving).toBe(true);
    await act(async () => mockViewProps.onSave());
    expect(updateProfile).toHaveBeenCalledTimes(1);
    await act(async () => resolve());
  });
  it("저장 중 떠나면 늦은 성공이 뒤로를 부르지 않음", async () => {
    let resolve!: () => void;
    updateProfile.mockReturnValue(new Promise<void>((r) => (resolve = r)));
    const r = render(<ProfileEditScreenContainer />);
    await act(async () => {
      mockViewProps.onSave();
    });
    r.unmount();
    await act(async () => resolve());
    expect(mockNav.goBack).not.toHaveBeenCalled();
  });
  it("사진 권한 거부면 안내, 고르기 화면 안 엶", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValue({ status: "denied" });
    render(<ProfileEditScreenContainer />);
    await act(async () => mockViewProps.onPickImage());
    expect(alert.mock.calls[0][0]).toBe("사진 권한이 필요해요");
    expect(ImagePicker.launchImageLibraryAsync).not.toHaveBeenCalled();
  });
  it("고르기 취소면 올리지 않음", async () => {
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({ canceled: true });
    render(<ProfileEditScreenContainer />);
    await act(async () => mockViewProps.onPickImage());
    expect(uploadProfileImage).not.toHaveBeenCalled();
  });
  it("사진 업로드 성공: 미리보기는 로컬 uri, 저장 값은 서버 경로, 저장 가능", async () => {
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({ canceled: false, assets: [{ uri: "file://new.jpg" }] });
    (uploadProfileImage as jest.Mock).mockResolvedValue("u7/profile/new.jpg");
    updateProfile.mockResolvedValue(undefined);
    render(<ProfileEditScreenContainer />);
    await act(async () => mockViewProps.onPickImage());
    expect(uploadProfileImage).toHaveBeenCalledWith(7, "file://new.jpg");
    expect(mockViewProps).toMatchObject({ profileImage: "file://new.jpg", uploading: false, canSave: true });
    await act(async () => mockViewProps.onSave());
    expect(updateProfile).toHaveBeenCalledWith({ nickname: "니루", profile_image: "u7/profile/new.jpg" });
  });
  it("사진 업로드 실패면 안내하고 원래 사진 유지", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({ canceled: false, assets: [{ uri: "file://new.jpg" }] });
    (uploadProfileImage as jest.Mock).mockRejectedValue(new Error("x"));
    render(<ProfileEditScreenContainer />);
    await act(async () => mockViewProps.onPickImage());
    expect(alert.mock.calls[0][0]).toBe("사진을 올리지 못했어요");
    expect(mockViewProps).toMatchObject({ profileImage: "https://img/a.jpg", uploading: false, canSave: false });
  });
  it("업로드 중엔 저장·다른 사진 고르기 막음", async () => {
    let resolve!: (v: string) => void;
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({ canceled: false, assets: [{ uri: "file://n.jpg" }] });
    (uploadProfileImage as jest.Mock).mockReturnValue(new Promise<string>((r) => (resolve = r)));
    render(<ProfileEditScreenContainer />);
    await act(async () => {
      mockViewProps.onPickImage();
    });
    expect(mockViewProps.uploading).toBe(true);
    await act(async () => mockViewProps.onSave());
    await act(async () => mockViewProps.onPickImage());
    expect(updateProfile).not.toHaveBeenCalled();
    expect(ImagePicker.requestMediaLibraryPermissionsAsync).toHaveBeenCalledTimes(1);
    await act(async () => resolve("u7/p.jpg"));
  });
});

describe("HomeScreen.container", () => {
  const loadTrips = jest.fn();
  const refreshWeather = jest.fn();
  const refreshRate = jest.fn();
  const today = new Date();
  const dayStr = (offset: number) => ymd(new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset));
  const trip = (s: number, e: number) => ({ id: 1, city: "Osaka", start_date: dayStr(s), end_date: dayStr(e) });
  const trip0 = { activeTrip: null, tripDays: [], schedules: [], tripsState: { status: "success" }, activeTripState: { status: "idle" }, loadTrips };
  beforeEach(() => {
    (useAuth as jest.Mock).mockReturnValue({ user: { nickname: "동환" } });
    (useWeather as jest.Mock).mockReturnValue({ weatherCode: 1, temperature: 10, failed: false, refreshIfStale: refreshWeather });
    (useExchangeRate as jest.Mock).mockReturnValue({ exchangeRate: 9.1, exchangeRateDiff: 0.1, failed: false, refreshIfStale: refreshRate });
    (useYoutuberPicks as jest.Mock).mockReturnValue({ places: [], loading: false });
    (useTrip as jest.Mock).mockReturnValue(trip0);
  });

  it("여행 없음: 도시는 도쿄, 유튜버 PICK은 빈 도시로, 로딩·실패 아님", () => {
    render(<HomeScreenContainer />);
    expect(useWeather).toHaveBeenCalledWith("Tokyo");
    expect(useYoutuberPicks).toHaveBeenCalledWith("");
    expect(mockViewProps).toMatchObject({ city: "Tokyo", tripPhase: null, tripLoading: false, tripLoadFailed: false, todaySchedules: [], dayDate: null });
  });
  it("여행 목록 idle·loading이면 로딩, 활성 여행 loading이어도 로딩", () => {
    for (const [a, b] of [["idle", "idle"], ["loading", "idle"], ["success", "loading"]]) {
      (useTrip as jest.Mock).mockReturnValue({ ...trip0, tripsState: { status: a }, activeTripState: { status: b } });
      render(<HomeScreenContainer />);
      expect(mockViewProps.tripLoading).toBe(true);
    }
  });
  it("불러오기 실패면 실패 표시 + 다시 시도는 loadTrips", () => {
    (useTrip as jest.Mock).mockReturnValue({ ...trip0, tripsState: { status: "error" } });
    render(<HomeScreenContainer />);
    expect(mockViewProps.tripLoadFailed).toBe(true);
    expect(mockViewProps.tripLoading).toBe(false);
    mockViewProps.onRetryTrip();
    expect(loadTrips).toHaveBeenCalled();
  });
  it("활성 여행이 있으면 목록 오류여도 실패·로딩 아님", () => {
    (useTrip as jest.Mock).mockReturnValue({ ...trip0, activeTrip: trip(0, 2), tripsState: { status: "error" }, activeTripState: { status: "loading" } });
    render(<HomeScreenContainer />);
    expect(mockViewProps).toMatchObject({ tripLoadFailed: false, tripLoading: false, city: "Osaka" });
  });
  it("여행 중: 오늘 날짜의 일정만, 채운 날 수·전체 일정 수", () => {
    const days = [{ id: 10, date: `${dayStr(-1)}T00:00:00` }, { id: 11, date: dayStr(0) }, { id: 12, date: dayStr(1) }];
    const schedules = [{ id: 1, trip_day_id: 11 }, { id: 2, trip_day_id: 10 }, { id: 3, trip_day_id: 11 }];
    (useTrip as jest.Mock).mockReturnValue({ ...trip0, activeTrip: trip(-1, 1), tripDays: days, schedules });
    render(<HomeScreenContainer />);
    expect(mockViewProps.todaySchedules.map((s: any) => s.id).sort()).toEqual([1, 3]);
    expect(mockViewProps).toMatchObject({ plannedCount: 3, filledDays: 2, dayDate: dayStr(0) });
    expect(mockViewProps.tripPhase.status).toBe("ONGOING");
  });
  it("떠나기 전이면 첫날 일정", () => {
    const days = [{ id: 20, date: dayStr(3) }, { id: 21, date: dayStr(4) }];
    (useTrip as jest.Mock).mockReturnValue({ ...trip0, activeTrip: trip(3, 4), tripDays: days, schedules: [{ id: 5, trip_day_id: 20 }] });
    render(<HomeScreenContainer />);
    expect(mockViewProps.dayDate).toBe(dayStr(3));
    expect(mockViewProps.todaySchedules).toHaveLength(1);
  });
  it("떠나기 전인데 날(trip_days)이 없으면 오늘 일정 없음", () => {
    (useTrip as jest.Mock).mockReturnValue({ ...trip0, activeTrip: trip(3, 4) });
    render(<HomeScreenContainer />);
    expect(mockViewProps).toMatchObject({ dayDate: null, todaySchedules: [], filledDays: 0 });
  });
  it("포커스 때 날씨·환율 오래됐는지 확인", () => {
    render(<HomeScreenContainer />);
    act(() => mockFocus!());
    expect(refreshWeather).toHaveBeenCalledTimes(1);
    expect(refreshRate).toHaveBeenCalledTimes(1);
  });
  it("날씨·환율 실패를 그대로 넘김", () => {
    (useWeather as jest.Mock).mockReturnValue({ weatherCode: null, temperature: null, failed: true, refreshIfStale: refreshWeather });
    (useExchangeRate as jest.Mock).mockReturnValue({ exchangeRate: null, exchangeRateDiff: null, failed: true, refreshIfStale: refreshRate });
    render(<HomeScreenContainer />);
    expect(mockViewProps).toMatchObject({ weatherFailed: true, exchangeRateFailed: true, temperature: null, exchangeRate: null });
  });
  it("날씨 상세는 한국어 도시 이름, 모르는 도시면 도쿄", () => {
    (useTrip as jest.Mock).mockReturnValue({ ...trip0, activeTrip: trip(3, 4) });
    render(<HomeScreenContainer />);
    mockViewProps.onPressWeather();
    expect(mockNav.navigate).toHaveBeenLastCalledWith("WeatherDetail", { city: "오사카" });
    (useTrip as jest.Mock).mockReturnValue({ ...trip0, activeTrip: { ...trip(3, 4), city: "Atlantis" } });
    render(<HomeScreenContainer />);
    mockViewProps.onPressWeather();
    expect(mockNav.navigate).toHaveBeenLastCalledWith("WeatherDetail", { city: "도쿄" });
  });
  it("리뷰: 여행이 있으면 지난 여행 화면, 없으면 일정 탭", () => {
    render(<HomeScreenContainer />);
    mockViewProps.onPressReview();
    expect(mockNav.navigate).toHaveBeenLastCalledWith("일정");
    const t = trip(-3, -1);
    (useTrip as jest.Mock).mockReturnValue({ ...trip0, activeTrip: t });
    render(<HomeScreenContainer />);
    mockViewProps.onPressReview();
    expect(mockNav.navigate).toHaveBeenLastCalledWith("일정", {
      screen: "PastTripScreen",
      params: { tripId: 1, city: "Osaka", start_date: t.start_date, end_date: t.end_date },
      initial: false,
    });
  });
  it("장소·글·도시 이동 경로", () => {
    render(<HomeScreenContainer />);
    mockViewProps.onPressPlace({ id: 3, source: "youtuber" });
    expect(mockNav.navigate).toHaveBeenLastCalledWith("검색", { screen: "DetailScreen", params: { placeId: 3, source: "youtuber" }, initial: false });
    mockViewProps.onPressTaviTalkPost(8);
    expect(mockNav.navigate).toHaveBeenLastCalledWith("타비톡", { screen: "PostDetailScreen", params: { postId: 8 }, initial: false });
    mockViewProps.onPressCity("Kyoto");
    expect(mockNav.navigate).toHaveBeenLastCalledWith("일정", { screen: "SchedulingScreen", params: { createCity: "Kyoto", from: "home" } });
    mockViewProps.onPressEmergency();
    expect(mockNav.navigate).toHaveBeenLastCalledWith("EmergencyContacts");
  });
});

describe("ConbiniScreen.container", () => {
  it("처음엔 전체·첫 탭, 한국인 인기 먼저, 팁 전달", () => {
    render(<ConbiniScreenContainer />);
    expect(mockViewProps).toMatchObject({ tab: 0, chain: "any", category: "any", tips: KONBINI_TIPS });
    expect(mockViewProps.items).toHaveLength(KONBINI_ITEMS.length);
    const pop = mockViewProps.items.map((i: any) => i.tags.includes("popular"));
    expect(pop.indexOf(false) === -1 || pop.lastIndexOf(true) < pop.indexOf(false)).toBe(true);
  });
  it("체인·종류로 거르고, 공통(all)은 공통만", () => {
    render(<ConbiniScreenContainer />);
    act(() => mockViewProps.onChain("seven"));
    expect(mockViewProps.items.length).toBeGreaterThan(0);
    expect(mockViewProps.items.every((i: any) => i.chain === "seven")).toBe(true);
    act(() => mockViewProps.onChain("all"));
    expect(mockViewProps.items.every((i: any) => i.chain === "all")).toBe(true);
    act(() => mockViewProps.onChain("any"));
    act(() => mockViewProps.onCategory("onigiri"));
    expect(mockViewProps.items.every((i: any) => i.category === "onigiri")).toBe(true);
  });
  it("탭 바꾸기·뒤로", () => {
    render(<ConbiniScreenContainer />);
    act(() => mockViewProps.onTab(1));
    expect(mockViewProps.tab).toBe(1);
    mockViewProps.onBack();
    expect(mockNav.goBack).toHaveBeenCalled();
  });
});
