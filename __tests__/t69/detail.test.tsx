// 69차: 장소 상세 컨테이너(DetailScreen.container) — view는 가짜로 두고 넘기는 props만 본다.
// 로딩·빈·오류·경계값(좌표 없음, 유튜버·편의시설·애니 장소, 끝난 여행, 5km·300km 경계, 리뷰 삭제·신고 실패) 위주.
// 코드 동작은 바꾸지 않음.
import React from "react";
import { Alert } from "react-native";
import { render, act } from "@testing-library/react-native";

const mockNav: any = { navigate: jest.fn(), goBack: jest.fn(), getParent: jest.fn() };
let mockParams: any = {};
jest.mock("@react-navigation/native", () => {
  const R = require("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => mockNav,
    useRoute: () => ({ params: mockParams }),
    useFocusEffect: (cb: () => void | (() => void)) => R.useEffect(cb, [cb]),
  };
});
jest.mock("@/config/env", () => ({ ENV: { API_BASE_URL: "http://api" } }));
jest.mock("@/screens/search/hooks/usePlaceDetail", () => ({ usePlaceDetail: jest.fn() }));
jest.mock("@/contexts/FavoritesContext", () => ({ useFavorites: jest.fn() }));
jest.mock("@/contexts/ToastContext", () => ({ useToast: jest.fn() }));
jest.mock("@/contexts/AuthContext", () => ({ useAuth: jest.fn() }));
jest.mock("@/contexts/TripContext", () => ({ useTrip: jest.fn() }));
jest.mock("@/hooks/useMyLocation", () => ({ useMyLocation: jest.fn() }));
jest.mock("@/hooks/useRouteInfo", () => ({ useRouteInfo: jest.fn() }));
jest.mock("@/hooks/useRecentPlaces", () => ({ addRecentPlace: jest.fn() }));
jest.mock("@/hooks/useHotpepperPhotos", () => ({ useHotpepperPhotos: (l: any[]) => l }));
jest.mock("@/utils/authFetch", () => ({ authFetch: jest.fn() }));

let mockViewProps: any = null;
jest.mock("@/screens/search/DetailScreen.view", () => (p: any) => {
  mockViewProps = p;
  return null;
});

import { usePlaceDetail } from "@/screens/search/hooks/usePlaceDetail";
import { useFavorites } from "@/contexts/FavoritesContext";
import { useToast } from "@/contexts/ToastContext";
import { useAuth } from "@/contexts/AuthContext";
import { useTrip } from "@/contexts/TripContext";
import { useMyLocation } from "@/hooks/useMyLocation";
import { useRouteInfo } from "@/hooks/useRouteInfo";
import { addRecentPlace } from "@/hooks/useRecentPlaces";
import { authFetch } from "@/utils/authFetch";
import DetailContainer from "@/screens/search/DetailScreen.container";

const mDetail = usePlaceDetail as jest.Mock;
const mFav = useFavorites as jest.Mock;
const mToast = useToast as jest.Mock;
const mAuth = useAuth as jest.Mock;
const mTrip = useTrip as jest.Mock;
const mMe = useMyLocation as jest.Mock;
const mRoute = useRouteInfo as jest.Mock;
const mRecent = addRecentPlace as jest.Mock;
const mAuthFetch = authFetch as jest.Mock;

const day = (n: number) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  const p = (v: number) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const place = (o: any = {}) => ({
  id: 7,
  name: "Ichiran",
  name_ko: "이치란",
  address: "시부야 1-1",
  category: "restaurant",
  latitude: 35.66,
  longitude: 139.7,
  thumbnail_url: "https://x/t.jpg",
  images: [],
  reviews: [],
  source: undefined,
  ...o,
});

let showToast: jest.Mock;
let toggleFavorite: jest.Mock;
let isFavorite: jest.Mock;
let refetch: jest.Mock;
let addSchedule: jest.Mock;
let refreshAccessToken: jest.Mock;
let tripState: any;

const setDetail = (o: any = {}) =>
  mDetail.mockReturnValue({ place: place(), youtuberMeta: null, loading: false, error: null, refetch, ...o });

beforeEach(() => {
  mockViewProps = null;
  mockParams = { placeId: 7 };
  Object.values(mockNav).forEach((f: any) => f.mockReset());
  showToast = jest.fn();
  toggleFavorite = jest.fn().mockResolvedValue(undefined);
  isFavorite = jest.fn().mockReturnValue(false);
  refetch = jest.fn();
  addSchedule = jest.fn().mockResolvedValue(undefined);
  refreshAccessToken = jest.fn().mockResolvedValue(null);
  mToast.mockReturnValue({ showToast });
  mFav.mockReturnValue({ isFavorite, toggleFavorite });
  mAuth.mockReturnValue({ user: { id: 1 }, accessToken: "tok", refreshAccessToken });
  tripState = {
    activeTrip: null,
    tripDays: [],
    schedules: [],
    addSchedule,
    tripsState: { status: "success" },
    activeTripState: { status: "success" },
  };
  mTrip.mockImplementation(() => tripState);
  mMe.mockReturnValue(null);
  mRoute.mockReturnValue(null);
  mRecent.mockReset();
  mAuthFetch.mockReset();
  setDetail();
});
afterEach(() => jest.restoreAllMocks());

const withTrip = (start = day(1), end = day(3)) => {
  tripState.activeTrip = { id: 1, start_date: start, end_date: end };
  tripState.tripDays = [
    { id: 11, date: start },
    { id: 12, date: day(2) },
  ];
};

describe("로딩·오류·기본 props", () => {
  it("로딩 중(place 없음)이면 loading·place null을 그대로 넘기고 최근 본 곳에 기록하지 않음", () => {
    setDetail({ place: null, loading: true });
    render(<DetailContainer />);
    expect(mockViewProps.loading).toBe(true);
    expect(mockViewProps.place).toBeNull();
    expect(mRecent).not.toHaveBeenCalled();
    expect(mockViewProps.planDays).toBeNull();
    expect(mockViewProps.onGoPlan).toBeUndefined();
  });

  it("오류면 error와 onRetry(refetch)를 넘김", () => {
    setDetail({ place: null, error: "실패" });
    render(<DetailContainer />);
    expect(mockViewProps.error).toBe("실패");
    mockViewProps.onRetry();
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("장소를 받으면 최근 본 곳에 name_ko 우선으로 한 번 기록", () => {
    render(<DetailContainer />);
    expect(mRecent).toHaveBeenCalledTimes(1);
    expect(mRecent).toHaveBeenCalledWith({ placeId: 7, source: undefined, name: "이치란", category: "restaurant", thumbnail_url: "https://x/t.jpg" });
  });

  it("다시 그려도 같은 장소면 다시 기록하지 않음", () => {
    const r = render(<DetailContainer />);
    r.rerender(<DetailContainer />);
    expect(mRecent).toHaveBeenCalledTimes(1);
  });

  it("첫 포커스에는 refetch를 부르지 않음", () => {
    render(<DetailContainer />);
    expect(refetch).not.toHaveBeenCalled();
  });
});

describe("즐겨찾기", () => {
  it("저장 안 된 곳 → 저장 후 '저장했어요.' success", async () => {
    render(<DetailContainer />);
    expect(mockViewProps.favorited).toBe(false);
    await act(async () => mockViewProps.onToggleFavorite());
    expect(toggleFavorite).toHaveBeenCalledWith(expect.objectContaining({ id: 7, name: "이치란", thumbnail_url: "https://x/t.jpg" }));
    expect(showToast).toHaveBeenCalledWith("저장했어요.", "success");
  });

  it("이미 저장된 곳 → '저장을 취소했어요.' info", async () => {
    isFavorite.mockReturnValue(true);
    render(<DetailContainer />);
    expect(mockViewProps.favorited).toBe(true);
    await act(async () => mockViewProps.onToggleFavorite());
    expect(showToast).toHaveBeenCalledWith("저장을 취소했어요.", "info");
  });

  it("저장 실패 → 오류 토스트", async () => {
    toggleFavorite.mockRejectedValue(new Error("x"));
    render(<DetailContainer />);
    await act(async () => mockViewProps.onToggleFavorite());
    expect(showToast).toHaveBeenCalledWith("즐겨찾기 저장에 실패했어요. 다시 시도해주세요.", "error");
  });

  it("유튜버 장소는 하트 없음·favorited false(isFavorite 참이어도)", () => {
    mockParams = { placeId: 7, source: "youtuber" };
    isFavorite.mockReturnValue(true);
    render(<DetailContainer />);
    expect(mockViewProps.onToggleFavorite).toBeUndefined();
    expect(mockViewProps.favorited).toBe(false);
  });

  it("장소 id가 숫자가 아니면 눌러도 저장하지 않음", async () => {
    setDetail({ place: place({ id: "abc" }) });
    render(<DetailContainer />);
    await act(async () => mockViewProps.onToggleFavorite());
    expect(toggleFavorite).not.toHaveBeenCalled();
  });
});

describe("리뷰 쓰기·내 리뷰", () => {
  it("리뷰 쓰기는 ReviewWrite로 — 사진은 images[0] 우선", () => {
    setDetail({ place: place({ images: ["https://x/a.jpg"] }) });
    render(<DetailContainer />);
    mockViewProps.onPressWriteReview();
    expect(mockNav.navigate).toHaveBeenCalledWith("ReviewWrite", { placeId: 7, placeName: "이치란", placeThumb: "https://x/a.jpg", placeCategory: "restaurant" });
  });

  it("편의시설·애니 성지·유튜버·문자 placeId는 리뷰 쓰기 없음", () => {
    for (const [params, p] of [
      [{ placeId: 7 }, place({ source: "facility" })],
      [{ placeId: 7 }, place({ source: "anime" })],
      [{ placeId: 7, source: "youtuber" }, place()],
      [{ placeId: "7" }, place()],
    ] as any[]) {
      mockParams = params;
      setDetail({ place: p });
      const r = render(<DetailContainer />);
      expect(mockViewProps.onPressWriteReview).toBeUndefined();
      r.unmount();
    }
  });

  it("내 리뷰는 user_id를 문자열로 비교해 찾음", () => {
    setDetail({ place: place({ reviews: [{ id: 1, user_id: "1" }] }) });
    render(<DetailContainer />);
    expect(mockViewProps.hasMyReview).toBe(true);
    expect(mockViewProps.currentUserId).toBe(1);
  });

  it("리뷰 수정은 기존 리뷰를 담아 ReviewWrite로", () => {
    render(<DetailContainer />);
    mockViewProps.onEditReview({ id: 3, rating: 4, title: null, content: "좋음", image_urls: [], user_id: "1" });
    expect(mockNav.navigate).toHaveBeenCalledWith("ReviewWrite", expect.objectContaining({ existingReview: { id: 3, rating: 4, title: null, content: "좋음", image_urls: [] } }));
  });

});

describe("리뷰 삭제·신고", () => {
  const pressAlert = (label: string) => {
    const buttons = (Alert.alert as jest.Mock).mock.calls.at(-1)[2];
    return buttons.find((b: any) => b.text === label).onPress();
  };
  beforeEach(() => jest.spyOn(Alert, "alert").mockImplementation(() => {}));

  it("삭제 확인 → DELETE 성공이면 토스트 + refetch", async () => {
    mAuthFetch.mockResolvedValue({ ok: true });
    render(<DetailContainer />);
    mockViewProps.onDeleteReview(5);
    expect(Alert.alert).toHaveBeenCalledWith("리뷰 삭제", "정말 지울까요?", expect.any(Array));
    await act(async () => pressAlert("삭제"));
    expect(mAuthFetch).toHaveBeenCalledWith("http://api/places/7/reviews/5", { method: "DELETE" }, { token: "tok" }, refreshAccessToken);
    expect(showToast).toHaveBeenCalledWith("리뷰가 삭제됐어요.", "success");
    expect(refetch).toHaveBeenCalled();
  });

  it("삭제 실패 응답에 한글 메시지가 있으면 그 문구", async () => {
    mAuthFetch.mockResolvedValue({ ok: false, json: () => Promise.resolve({ message: "7일이 지나 지울 수 없어요" }) });
    render(<DetailContainer />);
    mockViewProps.onDeleteReview(5);
    await act(async () => pressAlert("삭제"));
    expect(showToast).toHaveBeenCalledWith("7일이 지나 지울 수 없어요", "error");
    expect(refetch).not.toHaveBeenCalled();
  });

  it("삭제 중 네트워크 예외(영어 메시지)는 기본 문구", async () => {
    mAuthFetch.mockRejectedValue(new Error("Network request failed"));
    render(<DetailContainer />);
    mockViewProps.onDeleteReview(5);
    await act(async () => pressAlert("삭제"));
    expect(showToast).toHaveBeenCalledWith("리뷰 삭제에 실패했어요. 다시 시도해주세요.", "error");
  });

  it("신고는 사유 4개 + 취소, 고른 사유를 POST 본문에", async () => {
    mAuthFetch.mockResolvedValue({ ok: true });
    render(<DetailContainer />);
    mockViewProps.onReportReview(9);
    const buttons = (Alert.alert as jest.Mock).mock.calls.at(-1)[2];
    expect(buttons.map((b: any) => b.text)).toEqual(["스팸", "욕설/혐오", "음란물", "기타", "취소"]);
    await act(async () => pressAlert("욕설/혐오"));
    const [url, init] = mAuthFetch.mock.calls[0];
    expect(url).toBe("http://api/places/7/reviews/9/report");
    expect(JSON.parse(init.body)).toEqual({ reason: "욕설/혐오" });
    expect(showToast).toHaveBeenCalledWith("신고가 접수됐어요.", "success");
  });

  it("신고 실패(본문 없음) → 기본 문구", async () => {
    mAuthFetch.mockResolvedValue({ ok: false, json: () => Promise.resolve(null) });
    render(<DetailContainer />);
    mockViewProps.onReportReview(9);
    await act(async () => pressAlert("기타"));
    expect(showToast).toHaveBeenCalledWith("신고 접수에 실패했어요. 다시 시도해주세요.", "error");
  });
});

describe("거리·도보 길찾기", () => {
  it("내 위치가 없으면 거리·me·walk 모두 null, 경로 요청 좌표는 빈 배열", () => {
    render(<DetailContainer />);
    expect(mockViewProps.distanceKm).toBeNull();
    expect(mockViewProps.me).toBeNull();
    expect(mockViewProps.walk).toBeNull();
    expect(mRoute).toHaveBeenLastCalledWith([], "walking");
  });

  it("가까우면(5km 안) 도보 경로를 요청하고 첫 구간 시간·거리를 넘김", () => {
    const me = { latitude: 35.661, longitude: 139.701 };
    mMe.mockReturnValue(me);
    mRoute.mockReturnValue({ segments: [{ duration: "3분", distance: "200m" }], polylinePoints: [me] });
    render(<DetailContainer />);
    expect(mRoute).toHaveBeenLastCalledWith([me, { latitude: 35.66, longitude: 139.7 }], "walking");
    expect(mockViewProps.walk).toEqual({ duration: "3분", distance: "200m", points: [me], me });
    expect(mockViewProps.distanceKm).toBeLessThan(1);
  });

  it("5km 넘으면 도보 경로 없음(거리는 보임)", () => {
    mMe.mockReturnValue({ latitude: 35.75, longitude: 139.7 }); // 약 10km
    mRoute.mockReturnValue({ segments: [{ duration: "x", distance: "y" }], polylinePoints: [] });
    render(<DetailContainer />);
    expect(mRoute).toHaveBeenLastCalledWith([], "walking");
    expect(mockViewProps.walk).toBeNull();
    expect(mockViewProps.distanceKm).toBeGreaterThan(5);
  });

  it("300km 넘으면(서울) 거리·me 숨김", () => {
    mMe.mockReturnValue({ latitude: 37.56, longitude: 126.97 });
    render(<DetailContainer />);
    expect(mockViewProps.distanceKm).toBeNull();
    expect(mockViewProps.me).toBeNull();
  });

  it("장소 좌표가 없으면 거리 없음", () => {
    mMe.mockReturnValue({ latitude: 35.661, longitude: 139.701 });
    setDetail({ place: place({ latitude: null }) });
    render(<DetailContainer />);
    expect(mockViewProps.distanceKm).toBeNull();
  });
});

describe("일정에 담기", () => {
  it("다녀오기 전 여행이 있으면 일차 라벨 'N일차 · M.D'", () => {
    withTrip();
    render(<DetailContainer />);
    const d1 = new Date();
    d1.setDate(d1.getDate() + 1);
    expect(mockViewProps.planDays[0]).toBe(`1일차 · ${d1.getMonth() + 1}.${d1.getDate()}`);
    expect(mockViewProps.planDays).toHaveLength(2);
    expect(mockViewProps.plannedDay).toBe(-1);
    expect(mockViewProps.onGoPlan).toBeUndefined();
  });

  it("담기 성공 → addSchedule 인자·'2일차에 담았어요'", async () => {
    withTrip();
    render(<DetailContainer />);
    await act(async () => mockViewProps.onAddToDay(1));
    expect(addSchedule).toHaveBeenCalledWith(12, {
      activity: "이치란",
      notes: "시부야 1-1",
      place_name: "이치란",
      latitude: 35.66,
      longitude: 139.7,
      place_id: 7,
    });
    expect(showToast).toHaveBeenCalledWith("2일차에 담았어요", "success");
  });

  it("담기 실패 → 오류 토스트, 다음 시도는 다시 가능", async () => {
    withTrip();
    addSchedule.mockRejectedValueOnce(new Error("x"));
    render(<DetailContainer />);
    await act(async () => mockViewProps.onAddToDay(0));
    expect(showToast).toHaveBeenCalledWith("일정에 담지 못했어요. 다시 시도해 주세요.", "error");
    await act(async () => mockViewProps.onAddToDay(0));
    expect(addSchedule).toHaveBeenCalledTimes(2);
  });

  it("요청 중 연타는 한 번만", async () => {
    withTrip();
    let resolve!: () => void;
    addSchedule.mockReturnValue(new Promise<void>((r) => (resolve = r)));
    render(<DetailContainer />);
    let p1: any;
    act(() => {
      p1 = mockViewProps.onAddToDay(0);
      mockViewProps.onAddToDay(1);
    });
    await act(async () => {
      resolve();
      await p1;
    });
    expect(addSchedule).toHaveBeenCalledTimes(1);
  });

  it("이미 담긴 날(place_id 일치)은 plannedDay, 다시 눌러도 무시", async () => {
    withTrip();
    tripState.schedules = [{ trip_day_id: 12, place_id: 7, place_name: "다른 이름" }];
    render(<DetailContainer />);
    expect(mockViewProps.plannedDay).toBe(1);
    await act(async () => mockViewProps.onAddToDay(1));
    expect(addSchedule).not.toHaveBeenCalled();
  });

  it("place_id가 달라도 이름이 같으면 담긴 날로 봄", () => {
    withTrip();
    tripState.schedules = [{ trip_day_id: 11, place_id: 999, place_name: "이치란" }];
    render(<DetailContainer />);
    expect(mockViewProps.plannedDay).toBe(0);
  });

  it("끝난 여행이면 담기 없음 → onGoPlan(토스트 + 일정 탭)", () => {
    withTrip(day(-5), day(-2));
    const parentNav = { navigate: jest.fn() };
    mockNav.getParent.mockReturnValue(parentNav);
    render(<DetailContainer />);
    expect(mockViewProps.planDays).toBeNull();
    expect(mockViewProps.onAddToDay).toBeUndefined();
    mockViewProps.onGoPlan();
    expect(showToast).toHaveBeenCalledWith("여행을 먼저 만들면 일정에 담을 수 있어요", "info");
    expect(parentNav.navigate).toHaveBeenCalledWith("일정");
  });

  it("여행 목록·상세를 받는 중이면 onGoPlan 없음", () => {
    tripState.tripsState = { status: "loading" };
    const r = render(<DetailContainer />);
    expect(mockViewProps.onGoPlan).toBeUndefined();
    r.unmount();
    tripState.tripsState = { status: "success" };
    tripState.activeTripState = { status: "loading" };
    render(<DetailContainer />);
    expect(mockViewProps.onGoPlan).toBeUndefined();
  });

  it("좌표 없는 장소·편의시설은 담기도 onGoPlan도 없음", () => {
    withTrip();
    for (const p of [place({ longitude: null }), place({ source: "facility" })]) {
      setDetail({ place: p });
      const r = render(<DetailContainer />);
      expect(mockViewProps.planDays).toBeNull();
      expect(mockViewProps.onGoPlan).toBeUndefined();
      r.unmount();
    }
  });

});
