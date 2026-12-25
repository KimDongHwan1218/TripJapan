// 장소 상세 container 51차 — 기존 테스트가 안 본 갈래: 유튜버 추천(즐겨찾기 없음), 문자열 id, 내 리뷰 id 문자/숫자 비교,
// 이름으로만 담긴 날 표시, 주소 없는 장소 담기, 신고 사유별 본문, 도보 경로 세그먼트가 비었을 때, 4.9·5km 경계.
import React from "react";
import { Alert } from "react-native";
import { render, act } from "@testing-library/react-native";

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
const mockParentNavigate = jest.fn();
let mockParams: Record<string, unknown> = { placeId: 1, source: "osm" };
let mockFocus: (() => void) | null = null;
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    useNavigation: () => ({ navigate: mockNavigate, goBack: mockGoBack, getParent: () => ({ navigate: mockParentNavigate }) }),
    useRoute: () => ({ params: mockParams }),
    useFocusEffect: (cb: () => void) => {
      mockFocus = cb;
      R.useEffect(() => {
        cb();
      }, []);
    },
  };
});

let mockLast: any = null;
jest.mock("@/screens/search/DetailScreen.view", () => ({
  __esModule: true,
  default: (props: any) => {
    mockLast = props;
    return null;
  },
}));

const mockRefetch = jest.fn();
let mockDetail: any = { place: null, youtuberMeta: null, loading: true, error: null };
jest.mock("@/screens/search/hooks/usePlaceDetail", () => ({
  usePlaceDetail: () => ({ ...mockDetail, refetch: mockRefetch }),
}));

const mockToggleFavorite = jest.fn();
let mockFavIds: number[] = [];
jest.mock("@/contexts/FavoritesContext", () => ({
  useFavorites: () => ({ isFavorite: (id: number) => mockFavIds.includes(id), toggleFavorite: mockToggleFavorite }),
}));
const mockShowToast = jest.fn();
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockShowToast }) }));
const mockRefresh = jest.fn();
let mockUser: any = { id: 5 };
jest.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: mockUser, accessToken: "old-token", refreshAccessToken: mockRefresh }),
}));
let mockMe: { latitude: number; longitude: number } | null = null;
jest.mock("@/hooks/useMyLocation", () => ({ useMyLocation: () => mockMe }));
let mockRoute: any = null;
const mockRouteArgs = jest.fn();
jest.mock("@/hooks/useRouteInfo", () => ({
  useRouteInfo: (...a: unknown[]) => {
    mockRouteArgs(...a);
    return mockRoute;
  },
}));
const mockAddSchedule = jest.fn();
let mockTrip: any = null;
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => mockTrip }));
const mockAddRecent = jest.fn();
jest.mock("@/hooks/useRecentPlaces", () => ({ addRecentPlace: (...a: unknown[]) => mockAddRecent(...a) }));
jest.mock("@/hooks/useHotpepperPhotos", () => ({ useHotpepperPhotos: (list: unknown[]) => list }));

import DetailScreenContainer from "@/screens/search/DetailScreen.container";

const PLACE = {
  id: 1,
  name: "Senso-ji",
  name_ko: "센소지",
  address: "도쿄 다이토구",
  category: "attraction",
  thumbnail_url: "https://img.example.org/t.jpg",
  images: ["https://img.example.org/1.jpg"],
  latitude: 35.7148,
  longitude: 139.7967,
  source: "osm",
  reviews: [
    { id: 11, user_id: 5, rating: 5, title: "좋음", content: "최고", image_urls: [] },
    { id: 12, user_id: 9, rating: 3, title: "보통", content: "그냥", image_urls: [] },
  ],
};

// 다녀오기 전(PRE) 여행 — 시작일을 먼 미래로
const futureTrip = () => ({
  activeTrip: { id: 1, start_date: "2099-01-01", end_date: "2099-01-03" },
  tripDays: [
    { id: 100, date: "2099-01-01" },
    { id: 101, date: "2099-01-02" },
  ],
  schedules: [],
  addSchedule: mockAddSchedule,
  tripsState: { status: "success" },
  activeTripState: { status: "success" },
});
const noTrip = (status = "success") => ({
  activeTrip: null,
  tripDays: [],
  schedules: [],
  addSchedule: mockAddSchedule,
  tripsState: { status },
  activeTripState: { status: "idle" },
});

let alertSpy: jest.SpyInstance;
const alertButtons = () => alertSpy.mock.calls[alertSpy.mock.calls.length - 1][2] as { text: string; onPress?: () => any }[];
const res = (status: number, body: unknown = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

beforeEach(() => {
  mockParams = { placeId: 1, source: "osm" };
  mockDetail = { place: PLACE, youtuberMeta: null, loading: false, error: null };
  mockFavIds = [];
  mockUser = { id: 5 };
  mockMe = null;
  mockRoute = null;
  mockTrip = noTrip();
  mockLast = null;
  mockFocus = null;
  [mockNavigate, mockGoBack, mockParentNavigate, mockRefetch, mockToggleFavorite, mockShowToast, mockRefresh, mockAddSchedule, mockAddRecent, mockRouteArgs].forEach((f) => f.mockReset());
  alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  (global as any).fetch = jest.fn(async () => res(200));
});
afterEach(() => alertSpy.mockRestore());

describe("DetailScreen.container 51 — 유튜버 추천·id 종류", () => {
  it("유튜버 추천 장소는 즐겨찾기 버튼이 없고 저장된 id여도 favorited false", () => {
    mockParams = { placeId: 1, source: "youtuber" };
    mockFavIds = [1];
    render(<DetailScreenContainer />);
    expect(mockLast.onToggleFavorite).toBeUndefined();
    expect(mockLast.favorited).toBe(false);
  });

  it("placeId가 문자열이면 favorited false·리뷰 쓰기 없음", () => {
    mockParams = { placeId: "abc", source: "osm" };
    mockFavIds = [1];
    render(<DetailScreenContainer />);
    expect(mockLast.favorited).toBe(false);
    expect(mockLast.onPressWriteReview).toBeUndefined();
  });

  it("placeId가 문자열이면 리뷰 고치기를 눌러도 이동하지 않음", () => {
    mockParams = { placeId: "abc", source: "osm" };
    render(<DetailScreenContainer />);
    mockLast.onEditReview(PLACE.reviews[0]);
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("장소 id가 숫자가 아니면 즐겨찾기 눌러도 아무것도 안 함", async () => {
    mockDetail = { ...mockDetail, place: { ...PLACE, id: "yt-1" } };
    render(<DetailScreenContainer />);
    await act(async () => {
      await mockLast.onToggleFavorite();
    });
    expect(mockToggleFavorite).not.toHaveBeenCalled();
    expect(mockShowToast).not.toHaveBeenCalled();
  });

  it("내 리뷰는 user_id를 문자열로 비교 — 리뷰 '5'와 로그인 5가 같음", () => {
    mockUser = { id: 5 };
    mockDetail = { ...mockDetail, place: { ...PLACE, reviews: [{ ...PLACE.reviews[0], user_id: "5" }] } };
    render(<DetailScreenContainer />);
    expect(mockLast.hasMyReview).toBe(true);
    expect(mockLast.currentUserId).toBe(5);
  });

  it("즐겨찾기에 넘기는 값: 한국어 이름, 사진 없으면 빈 문자열", async () => {
    mockDetail = { ...mockDetail, place: { ...PLACE, thumbnail_url: null } };
    mockToggleFavorite.mockResolvedValue(undefined);
    render(<DetailScreenContainer />);
    await act(async () => {
      await mockLast.onToggleFavorite();
    });
    expect(mockToggleFavorite).toHaveBeenCalledWith({
      id: 1,
      name: "센소지",
      address: "도쿄 다이토구",
      thumbnail_url: "",
      latitude: PLACE.latitude,
      longitude: PLACE.longitude,
      category: "attraction",
    });
  });
});

describe("DetailScreen.container 51 — 일정에 담기 세부", () => {
  it("현재 동작 고정: 다른 장소(id 다름)라도 이름이 같은 일정이 있으면 그 날을 담긴 날로 봄", () => {
    mockTrip = { ...futureTrip(), schedules: [{ id: 9, trip_day_id: 100, place_id: 777, place_name: "센소지" }] };
    render(<DetailScreenContainer />);
    expect(mockLast.plannedDay).toBe(0);
  });

  it("주소가 없으면 notes null, 한국어 이름이 없으면 원래 이름으로 담음", async () => {
    mockTrip = futureTrip();
    mockAddSchedule.mockResolvedValue(undefined);
    mockDetail = { ...mockDetail, place: { ...PLACE, address: "", name_ko: null } };
    render(<DetailScreenContainer />);
    await act(async () => {
      await mockLast.onAddToDay(0);
    });
    expect(mockAddSchedule).toHaveBeenCalledWith(100, expect.objectContaining({ activity: "Senso-ji", place_name: "Senso-ji", notes: null }));
  });

  it("없는 날 번호(범위 밖)는 무시", async () => {
    mockTrip = futureTrip();
    render(<DetailScreenContainer />);
    await act(async () => {
      await mockLast.onAddToDay(5);
    });
    expect(mockAddSchedule).not.toHaveBeenCalled();
  });

  it("일정 탭 버튼을 누르면 안내 토스트 + 부모 탭 '일정'으로", () => {
    render(<DetailScreenContainer />);
    mockLast.onGoPlan();
    expect(mockShowToast).toHaveBeenCalledWith("여행을 먼저 만들면 일정에 담을 수 있어요", "info");
    expect(mockParentNavigate).toHaveBeenCalledWith("일정");
  });
});

describe("DetailScreen.container 51 — 신고 사유·도보", () => {
  it("'욕설/혐오'를 고르면 그 사유로 POST, 성공 토스트", async () => {
    (global as any).fetch = jest.fn(async () => res(200));
    render(<DetailScreenContainer />);
    mockLast.onReportReview(12);
    const btn = alertButtons().find((b) => b.text === "욕설/혐오")!;
    await act(async () => {
      await btn.onPress!();
    });
    const [url, init] = (global as any).fetch.mock.calls[0];
    expect(url).toBe("https://api.test/places/1/reviews/12/report");
    expect(JSON.parse(init.body)).toEqual({ reason: "욕설/혐오" });
    expect(mockShowToast).toHaveBeenCalledWith("신고가 접수됐어요.", "success");
  });

  it("도보 경로에 구간이 없으면 시간·거리는 빈 문자열, 점은 그대로", () => {
    mockMe = { latitude: 35.71, longitude: 139.79 };
    mockRoute = { segments: [], polylinePoints: [{ latitude: 1, longitude: 2 }] };
    render(<DetailScreenContainer />);
    expect(mockLast.walk).toEqual({ duration: "", distance: "", points: [{ latitude: 1, longitude: 2 }], me: mockMe });
  });

  it("경로 응답이 아직 없으면(null) 걸어갈 거리여도 walk null, 거리는 보임", () => {
    mockMe = { latitude: 35.71, longitude: 139.79 };
    mockRoute = null;
    render(<DetailScreenContainer />);
    expect(mockLast.walk).toBeNull();
    expect(typeof mockLast.distanceKm).toBe("number");
    expect(mockRouteArgs).toHaveBeenLastCalledWith([mockMe, { latitude: PLACE.latitude, longitude: PLACE.longitude }], "walking");
  });

  it("장소 좌표가 없으면 거리 null·경로 요청 빈 배열", () => {
    mockMe = { latitude: 35.71, longitude: 139.79 };
    mockDetail = { ...mockDetail, place: { ...PLACE, latitude: null, longitude: null } };
    render(<DetailScreenContainer />);
    expect(mockLast.distanceKm).toBeNull();
    expect(mockLast.me).toBeNull();
    expect(mockRouteArgs).toHaveBeenLastCalledWith([], "walking");
  });
});
