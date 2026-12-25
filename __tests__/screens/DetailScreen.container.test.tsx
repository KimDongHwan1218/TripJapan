// 장소 상세 container 테스트 — view는 props만 받아 두는 가짜로 바꾸고, 즐겨찾기·리뷰 삭제/신고(fetch 401·500)·
// 일정에 담기·도보 길찾기·최근 본 곳 기록이 어떻게 넘어가는지 본다.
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

describe("DetailScreen.container — 기본 props", () => {
  it("받는 중·오류·다시 시도를 그대로 넘김", () => {
    mockDetail = { place: null, youtuberMeta: null, loading: false, error: "불러오지 못했어요" };
    render(<DetailScreenContainer />);
    expect(mockLast.error).toBe("불러오지 못했어요");
    expect(mockLast.place).toBeNull();
    mockLast.onRetry();
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it("첫 포커스는 다시 받지 않고, 돌아왔을 때(두 번째 포커스)만 refetch", () => {
    render(<DetailScreenContainer />);
    expect(mockRefetch).not.toHaveBeenCalled();
    act(() => mockFocus!());
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it("장소를 받으면 최근 본 곳에 한 번 기록(한국어 이름)", () => {
    render(<DetailScreenContainer />);
    expect(mockAddRecent).toHaveBeenCalledWith({
      placeId: 1,
      source: "osm",
      name: "센소지",
      category: "attraction",
      thumbnail_url: PLACE.thumbnail_url,
    });
  });

  it("장소가 없으면 최근 본 곳에 기록하지 않음", () => {
    mockDetail = { place: null, youtuberMeta: null, loading: true, error: null };
    render(<DetailScreenContainer />);
    expect(mockAddRecent).not.toHaveBeenCalled();
  });

  it("내 리뷰가 있으면 hasMyReview, 비로그인이면 false", () => {
    const { unmount } = render(<DetailScreenContainer />);
    expect(mockLast.hasMyReview).toBe(true);
    expect(mockLast.currentUserId).toBe(5);
    unmount();
    mockUser = null;
    render(<DetailScreenContainer />);
    expect(mockLast.hasMyReview).toBe(false);
  });

  it("뒤로", () => {
    render(<DetailScreenContainer />);
    mockLast.onBack();
    expect(mockGoBack).toHaveBeenCalled();
  });
});

describe("DetailScreen.container — 리뷰 쓰기·고치기", () => {
  it("리뷰 쓰기는 ReviewWrite로(이름·첫 사진·종류)", () => {
    render(<DetailScreenContainer />);
    mockLast.onPressWriteReview();
    expect(mockNavigate).toHaveBeenCalledWith("ReviewWrite", {
      placeId: 1,
      placeName: "센소지",
      placeThumb: "https://img.example.org/1.jpg",
      placeCategory: "attraction",
    });
  });

  it("유튜버 추천·편의시설·애니 성지는 리뷰 쓰기 없음", () => {
    mockParams = { placeId: "yt-1", source: "youtuber" };
    const a = render(<DetailScreenContainer />);
    expect(mockLast.onPressWriteReview).toBeUndefined();
    expect(mockLast.onToggleFavorite).toBeUndefined();
    a.unmount();
    mockParams = { placeId: 1, source: "facility" };
    mockDetail = { ...mockDetail, place: { ...PLACE, source: "facility" } };
    const b = render(<DetailScreenContainer />);
    expect(mockLast.onPressWriteReview).toBeUndefined();
    b.unmount();
    mockDetail = { ...mockDetail, place: { ...PLACE, source: "anime" } };
    render(<DetailScreenContainer />);
    expect(mockLast.onPressWriteReview).toBeUndefined();
  });

  it("리뷰 고치기는 기존 리뷰를 담아 ReviewWrite로", () => {
    render(<DetailScreenContainer />);
    mockLast.onEditReview(PLACE.reviews[0]);
    expect(mockNavigate).toHaveBeenCalledWith(
      "ReviewWrite",
      expect.objectContaining({
        placeId: 1,
        existingReview: { id: 11, rating: 5, title: "좋음", content: "최고", image_urls: [] },
      })
    );
  });

  it("사진이 없으면 placeThumb은 thumbnail_url, 그것도 없으면 null", () => {
    mockDetail = { ...mockDetail, place: { ...PLACE, images: [], thumbnail_url: null } };
    render(<DetailScreenContainer />);
    mockLast.onPressWriteReview();
    expect(mockNavigate.mock.calls[0][1].placeThumb).toBeNull();
  });
});

describe("DetailScreen.container — 즐겨찾기", () => {
  it("저장 안 된 곳을 누르면 저장 + '저장했어요.'", async () => {
    mockToggleFavorite.mockResolvedValue(undefined);
    render(<DetailScreenContainer />);
    expect(mockLast.favorited).toBe(false);
    await act(async () => {
      await mockLast.onToggleFavorite();
    });
    expect(mockToggleFavorite).toHaveBeenCalledWith(expect.objectContaining({ id: 1, name: "센소지", category: "attraction" }));
    expect(mockShowToast).toHaveBeenCalledWith("저장했어요.", "success");
  });

  it("이미 저장된 곳은 '저장을 취소했어요.'", async () => {
    mockFavIds = [1];
    mockToggleFavorite.mockResolvedValue(undefined);
    render(<DetailScreenContainer />);
    expect(mockLast.favorited).toBe(true);
    await act(async () => {
      await mockLast.onToggleFavorite();
    });
    expect(mockShowToast).toHaveBeenCalledWith("저장을 취소했어요.", "info");
  });

  it("실패하면 오류 토스트", async () => {
    mockToggleFavorite.mockRejectedValue(new Error("x"));
    render(<DetailScreenContainer />);
    await act(async () => {
      await mockLast.onToggleFavorite();
    });
    expect(mockShowToast).toHaveBeenCalledWith("즐겨찾기 저장에 실패했어요. 다시 시도해주세요.", "error");
  });
});

describe("DetailScreen.container — 리뷰 삭제(fetch)", () => {
  const runDelete = async () => {
    render(<DetailScreenContainer />);
    mockLast.onDeleteReview(11);
    const del = alertButtons().find((b) => b.text === "삭제")!;
    await act(async () => {
      await del.onPress!();
    });
  };

  it("삭제 확인 창에 취소·삭제", () => {
    render(<DetailScreenContainer />);
    mockLast.onDeleteReview(11);
    expect(alertSpy.mock.calls[0][0]).toBe("리뷰 삭제");
    expect(alertButtons().map((b) => b.text)).toEqual(["취소", "삭제"]);
  });

  it("성공하면 DELETE(Bearer) → 토스트 + 다시 받기", async () => {
    await runDelete();
    const [url, init] = (global as any).fetch.mock.calls[0];
    expect(url).toBe("https://api.test/places/1/reviews/11");
    expect(init.method).toBe("DELETE");
    expect(init.headers.Authorization).toBe("Bearer old-token");
    expect(mockShowToast).toHaveBeenCalledWith("리뷰가 삭제됐어요.", "success");
    expect(mockRefetch).toHaveBeenCalled();
  });

  it("401이면 토큰을 갱신해 한 번 더 보냄", async () => {
    mockRefresh.mockResolvedValue("new-token");
    (global as any).fetch = jest.fn().mockResolvedValueOnce(res(401)).mockResolvedValueOnce(res(200));
    await runDelete();
    expect((global as any).fetch).toHaveBeenCalledTimes(2);
    expect((global as any).fetch.mock.calls[1][1].headers.Authorization).toBe("Bearer new-token");
    expect(mockShowToast).toHaveBeenCalledWith("리뷰가 삭제됐어요.", "success");
  });

  it("401인데 갱신도 못 하면 실패 토스트(다시 받지 않음)", async () => {
    mockRefresh.mockResolvedValue(null);
    (global as any).fetch = jest.fn(async () => res(401, { message: "Invalid token" }));
    await runDelete();
    expect(mockShowToast).toHaveBeenCalledWith("리뷰 삭제에 실패했어요. 다시 시도해주세요.", "error");
    expect(mockRefetch).not.toHaveBeenCalled();
  });

  it("500에 한국어 메시지가 있으면 그 메시지", async () => {
    (global as any).fetch = jest.fn(async () => res(500, { message: "작성 7일이 지나 지울 수 없어요" }));
    await runDelete();
    expect(mockShowToast).toHaveBeenCalledWith("작성 7일이 지나 지울 수 없어요", "error");
  });

  it("500 본문이 JSON이 아니면 기본 문구", async () => {
    (global as any).fetch = jest.fn(async () => ({ ok: false, status: 500, json: async () => { throw new Error("html"); } }));
    await runDelete();
    expect(mockShowToast).toHaveBeenCalledWith("리뷰 삭제에 실패했어요. 다시 시도해주세요.", "error");
  });

  it("네트워크 실패도 기본 문구", async () => {
    (global as any).fetch = jest.fn(async () => {
      throw new TypeError("Network request failed");
    });
    await runDelete();
    expect(mockShowToast).toHaveBeenCalledWith("리뷰 삭제에 실패했어요. 다시 시도해주세요.", "error");
  });
});

describe("DetailScreen.container — 리뷰 신고(fetch)", () => {
  const report = async (reason: string) => {
    render(<DetailScreenContainer />);
    mockLast.onReportReview(12);
    const b = alertButtons().find((x) => x.text === reason)!;
    await act(async () => {
      await b.onPress!();
    });
  };

  it("사유 선택지 다섯 개", () => {
    render(<DetailScreenContainer />);
    mockLast.onReportReview(12);
    expect(alertButtons().map((b) => b.text)).toEqual(["스팸", "욕설/혐오", "음란물", "기타", "취소"]);
  });

  it("사유를 고르면 POST /report 본문에 reason", async () => {
    await report("욕설/혐오");
    const [url, init] = (global as any).fetch.mock.calls[0];
    expect(url).toBe("https://api.test/places/1/reviews/12/report");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ reason: "욕설/혐오" });
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(mockShowToast).toHaveBeenCalledWith("신고가 접수됐어요.", "success");
  });

  it("500이면 실패 토스트", async () => {
    (global as any).fetch = jest.fn(async () => res(500, { message: "server error" }));
    await report("스팸");
    expect(mockShowToast).toHaveBeenCalledWith("신고 접수에 실패했어요. 다시 시도해주세요.", "error");
  });

  it("이미 신고했다는 한국어 메시지는 그대로", async () => {
    (global as any).fetch = jest.fn(async () => res(409, { message: "이미 신고한 리뷰예요" }));
    await report("기타");
    expect(mockShowToast).toHaveBeenCalledWith("이미 신고한 리뷰예요", "error");
  });
});

describe("DetailScreen.container — 일정에 담기", () => {
  it("다녀오기 전 여행이 있으면 'N일차 · M.D' 목록과 담기", () => {
    mockTrip = futureTrip();
    render(<DetailScreenContainer />);
    expect(mockLast.planDays).toEqual(["1일차 · 1.1", "2일차 · 1.2"]);
    expect(mockLast.plannedDay).toBe(-1);
    expect(typeof mockLast.onAddToDay).toBe("function");
    expect(mockLast.onGoPlan).toBeUndefined();
  });

  it("날을 고르면 addSchedule + 'N일차에 담았어요'", async () => {
    mockTrip = futureTrip();
    mockAddSchedule.mockResolvedValue(undefined);
    render(<DetailScreenContainer />);
    await act(async () => {
      await mockLast.onAddToDay(1);
    });
    expect(mockAddSchedule).toHaveBeenCalledWith(101, {
      activity: "센소지",
      notes: "도쿄 다이토구",
      place_name: "센소지",
      latitude: PLACE.latitude,
      longitude: PLACE.longitude,
      place_id: 1,
    });
    expect(mockShowToast).toHaveBeenCalledWith("2일차에 담았어요", "success");
  });

  it("담기 실패면 오류 토스트", async () => {
    mockTrip = futureTrip();
    mockAddSchedule.mockRejectedValue(new Error("500"));
    render(<DetailScreenContainer />);
    await act(async () => {
      await mockLast.onAddToDay(0);
    });
    expect(mockShowToast).toHaveBeenCalledWith("일정에 담지 못했어요. 다시 시도해 주세요.", "error");
  });

  it("이미 담긴 날은 plannedDay로 표시되고 다시 눌러도 무시", async () => {
    mockTrip = { ...futureTrip(), schedules: [{ id: 1, trip_day_id: 101, place_id: 1, place_name: "다른 이름" }] };
    render(<DetailScreenContainer />);
    expect(mockLast.plannedDay).toBe(1);
    await act(async () => {
      await mockLast.onAddToDay(1);
    });
    expect(mockAddSchedule).not.toHaveBeenCalled();
  });

  it("요청 중에 연타하면 한 번만 담음", async () => {
    mockTrip = futureTrip();
    let resolve!: () => void;
    mockAddSchedule.mockImplementation(() => new Promise<void>((r) => (resolve = r)));
    render(<DetailScreenContainer />);
    let p1: Promise<void>;
    await act(async () => {
      p1 = mockLast.onAddToDay(0);
      mockLast.onAddToDay(0);
    });
    expect(mockAddSchedule).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolve();
      await p1;
    });
  });

  it("여행이 없으면 일정 탭으로 보내는 버튼(토스트 안내)", () => {
    render(<DetailScreenContainer />);
    expect(mockLast.planDays).toBeNull();
    expect(mockLast.onAddToDay).toBeUndefined();
    act(() => mockLast.onGoPlan());
    expect(mockShowToast).toHaveBeenCalledWith("여행을 먼저 만들면 일정에 담을 수 있어요", "info");
    expect(mockParentNavigate).toHaveBeenCalledWith("일정");
  });

  it("여행 목록을 받는 중이면 '먼저 만들라' 버튼을 숨김", () => {
    mockTrip = noTrip("loading");
    render(<DetailScreenContainer />);
    expect(mockLast.onGoPlan).toBeUndefined();
  });

  it("여행 상세를 받는 중이어도 숨김", () => {
    mockTrip = { ...noTrip(), activeTripState: { status: "loading" } };
    render(<DetailScreenContainer />);
    expect(mockLast.onGoPlan).toBeUndefined();
  });

  it("다녀온(POST) 여행뿐이면 담기 대신 일정 탭 버튼", () => {
    mockTrip = { ...futureTrip(), activeTrip: { id: 1, start_date: "2020-01-01", end_date: "2020-01-03" } };
    render(<DetailScreenContainer />);
    expect(mockLast.planDays).toBeNull();
    expect(typeof mockLast.onGoPlan).toBe("function");
  });

  it("좌표 없는 곳·편의시설은 담기도 일정 탭 버튼도 없음", () => {
    mockTrip = futureTrip();
    mockDetail = { ...mockDetail, place: { ...PLACE, latitude: null } };
    const a = render(<DetailScreenContainer />);
    expect(mockLast.planDays).toBeNull();
    expect(mockLast.onGoPlan).toBeUndefined();
    a.unmount();
    mockDetail = { ...mockDetail, place: { ...PLACE, source: "facility" } };
    render(<DetailScreenContainer />);
    expect(mockLast.planDays).toBeNull();
    expect(mockLast.onGoPlan).toBeUndefined();
  });
});

describe("DetailScreen.container — 거리·도보 길찾기", () => {
  it("내 위치가 없으면 거리·도보 없음", () => {
    render(<DetailScreenContainer />);
    expect(mockLast.distanceKm).toBeNull();
    expect(mockLast.walk).toBeNull();
    expect(mockRouteArgs).toHaveBeenCalledWith([], "walking");
  });

  it("5km 안이면 도보 경로를 받아 시간·거리를 넘김", () => {
    mockMe = { latitude: 35.71, longitude: 139.79 };
    mockRoute = { segments: [{ duration: "12분", distance: "900m" }], polylinePoints: [{ latitude: 1, longitude: 2 }] };
    render(<DetailScreenContainer />);
    expect(mockLast.distanceKm).toBeLessThan(5);
    expect(mockLast.walk).toEqual({ duration: "12분", distance: "900m", points: mockRoute.polylinePoints, me: mockMe });
    expect(mockRouteArgs).toHaveBeenCalledWith([mockMe, { latitude: PLACE.latitude, longitude: PLACE.longitude }], "walking");
  });

  it("5km 넘으면 도보 경로를 부르지 않음(거리는 보임)", () => {
    mockMe = { latitude: 35.45, longitude: 139.64 }; // 요코하마
    mockRoute = { segments: [{ duration: "x", distance: "y" }], polylinePoints: [] };
    render(<DetailScreenContainer />);
    expect(mockLast.distanceKm).toBeGreaterThan(5);
    expect(mockLast.walk).toBeNull();
    expect(mockRouteArgs).toHaveBeenLastCalledWith([], "walking");
  });

  it("300km 넘으면(한국) 거리와 내 위치를 숨김", () => {
    mockMe = { latitude: 37.56, longitude: 126.97 };
    render(<DetailScreenContainer />);
    expect(mockLast.distanceKm).toBeNull();
    expect(mockLast.me).toBeNull();
  });
});
