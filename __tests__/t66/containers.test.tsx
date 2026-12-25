// 66차: 여행 기록 컨테이너(TripHistoryScreen.container), 저장한 곳 컨테이너(FavoritesScreen.container),
// 날씨 상세 컨테이너(WeatherDetailScreen.container) — view는 가짜로 두고 넘기는 props만 본다.
// 로딩·빈·오류·경계값(깨진 날짜, 좌표 없음, 칩 사라짐, 늦게 온 응답) 위주. 코드 동작은 바꾸지 않음.
import React from "react";
import { Alert, BackHandler } from "react-native";
import { render, act, waitFor } from "@testing-library/react-native";

const mockNav: any = { navigate: jest.fn(), goBack: jest.fn(), dispatch: jest.fn(), getParent: jest.fn() };
let mockParams: any = {};
jest.mock("@react-navigation/native", () => {
  const R = require("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => mockNav,
    useRoute: () => ({ params: mockParams }),
    // 포커스 = 마운트로 본다(정리 함수는 언마운트·의존값 변화 때)
    useFocusEffect: (cb: () => void | (() => void)) => R.useEffect(cb, [cb]),
  };
});
jest.mock("@/contexts/TripContext", () => ({ useTrip: jest.fn() }));
jest.mock("@/contexts/FavoritesContext", () => ({ useFavorites: jest.fn() }));
jest.mock("@/utils/weatherApi", () => ({ fetchWeather: jest.fn() }));

let mockViewProps: any = null;
jest.mock("@/screens/schedules/TripHistoryScreen.view", () => (p: any) => {
  mockViewProps = p;
  return null;
});
jest.mock("@/screens/search/FavoritesScreen.view", () => (p: any) => {
  mockViewProps = p;
  return null;
});
jest.mock("@/screens/home/WeatherDetailScreen.view", () => (p: any) => {
  mockViewProps = p;
  return null;
});

import { useTrip } from "@/contexts/TripContext";
import { useFavorites } from "@/contexts/FavoritesContext";
import { fetchWeather } from "@/utils/weatherApi";
import TripHistoryContainer from "@/screens/schedules/TripHistoryScreen.container";
import FavoritesContainer from "@/screens/search/FavoritesScreen.container";
import WeatherDetailContainer from "@/screens/home/WeatherDetailScreen.container";
import { CITY_META } from "@/constants/cities";

const mUseTrip = useTrip as jest.Mock;
const mUseFav = useFavorites as jest.Mock;
const mFetch = fetchWeather as jest.Mock;

// 기기 시간대 기준 오늘 ± n일 "YYYY-MM-DD"
const day = (n: number) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  const p = (v: number) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

let backHandlers: Array<() => boolean>;
let backRemove: jest.Mock;
beforeEach(() => {
  mockViewProps = null;
  mockParams = {};
  mockNav.navigate.mockReset();
  mockNav.goBack.mockReset();
  mockNav.dispatch.mockReset();
  mockNav.getParent.mockReset();
  mFetch.mockReset();
  backHandlers = [];
  backRemove = jest.fn();
  jest.spyOn(BackHandler, "addEventListener").mockImplementation(((_: string, h: () => boolean) => {
    backHandlers.push(h);
    return { remove: backRemove };
  }) as any);
});
afterEach(() => {
  jest.restoreAllMocks();
});

// ───────────────────────── 여행 기록 ─────────────────────────
describe("TripHistoryScreen.container", () => {
  const trip = (id: number, city: string, s: string, e: string) => ({ id, city, start_date: s, end_date: e });
  const setup = (trips: any[], status = "success", extra: any = {}) => {
    const ctx = {
      trips,
      tripsState: { status },
      deleteTrip: jest.fn().mockResolvedValue(undefined),
      loadTrips: jest.fn(),
      setActiveTripById: jest.fn().mockResolvedValue(undefined),
      ...extra,
    };
    mUseTrip.mockReturnValue(ctx);
    render(<TripHistoryContainer />);
    return ctx;
  };

  it("불러오는 중 + 여행 0개 → loading", () => {
    setup([], "loading");
    expect(mockViewProps.status).toBe("loading");
  });

  it("불러오는 중이어도 캐시된 여행이 있으면 ready(스켈레톤으로 덮지 않음)", () => {
    setup([trip(1, "Tokyo", day(10), day(12))], "loading");
    expect(mockViewProps.status).toBe("ready");
  });

  it("오류 + 여행 0개 → error, 다시 시도는 loadTrips", () => {
    const ctx = setup([], "error");
    expect(mockViewProps.status).toBe("error");
    act(() => mockViewProps.onRetry());
    expect(ctx.loadTrips).toHaveBeenCalledTimes(1);
  });

  it("오류여도 여행이 있으면 ready", () => {
    setup([trip(1, "Tokyo", day(-5), day(-3))], "error");
    expect(mockViewProps.status).toBe("ready");
  });

  it("성공 + 0개 → empty, 세 묶음 모두 빈 배열", () => {
    setup([]);
    expect(mockViewProps.status).toBe("empty");
    expect(mockViewProps.ongoing).toEqual([]);
    expect(mockViewProps.upcoming).toEqual([]);
    expect(mockViewProps.past).toEqual([]);
  });

  it("여행 중/앞으로/다녀온 여행으로 나누고 도시 이름은 한국어", () => {
    setup([trip(1, "Tokyo", day(-1), day(2)), trip(2, "Osaka", day(5), day(7)), trip(3, "Kyoto", day(-10), day(-8))]);
    expect(mockViewProps.ongoing.map((x: any) => x.title)).toEqual(["도쿄"]);
    expect(mockViewProps.upcoming.map((x: any) => x.title)).toEqual(["오사카"]);
    expect(mockViewProps.past.map((x: any) => x.title)).toEqual(["교토"]);
    expect(mockViewProps.ongoing[0].key).toBe("1");
  });

  it("여행 중 값은 N일째, 부제는 'N박 N+1일'", () => {
    setup([trip(1, "Tokyo", day(-1), day(2))]);
    const o = mockViewProps.ongoing[0];
    expect(o.value).toBe("2일째");
    expect(o.sub).toMatch(/ · 3박 4일$/);
    expect(o.sub).not.toMatch(/\d{4}\./); // 여행 중 카드엔 연도 없음
  });

  it("시작=끝인 오늘 여행은 '당일치기', 1일째", () => {
    setup([trip(1, "Tokyo", day(0), day(0))]);
    expect(mockViewProps.ongoing[0].sub).toMatch(/ · 당일치기$/);
    expect(mockViewProps.ongoing[0].value).toBe("1일째");
  });

  it("앞으로 여행: 가까운 순, D-숫자, 시작일에만 연도", () => {
    setup([trip(1, "Osaka", day(30), day(32)), trip(2, "Kyoto", day(1), day(2))]);
    expect(mockViewProps.upcoming.map((x: any) => x.value)).toEqual(["D-1", "D-30"]);
    const [y] = day(1).split("-");
    expect(mockViewProps.upcoming[0].sub.startsWith(`${y}.`)).toBe(true);
    expect(mockViewProps.upcoming[0].sub.split(" – ")[1]).not.toContain(".".repeat(2));
    expect(mockViewProps.upcoming[0].sub.split(" – ")[1].split(".").length).toBe(2);
  });

  it("다녀온 여행: 최근에 끝난 순, 오른쪽 값 없음", () => {
    setup([trip(1, "Tokyo", day(-30), day(-28)), trip(2, "Osaka", day(-5), day(-3))]);
    expect(mockViewProps.past.map((x: any) => x.key)).toEqual(["2", "1"]);
    expect(mockViewProps.past.every((x: any) => x.value === null)).toBe(true);
  });

  it("날짜가 빈 여행은 '앞으로'로 가고 '날짜 없음', 값은 null(NaN 표기 없음)", () => {
    setup([trip(1, "Tokyo", "", "")]);
    const u = mockViewProps.upcoming[0];
    expect(u.sub).toBe("날짜 없음 – 날짜 없음");
    expect(u.value).toBeNull();
    expect(u.sub).not.toContain("NaN");
  });

  it("CITY_META에 없는 도시는 코드 그대로 이름, 사진 없음", () => {
    setup([trip(1, "Atlantis", day(-5), day(-3))]);
    expect(mockViewProps.past[0].title).toBe("Atlantis");
    expect(mockViewProps.past[0].image).toBeUndefined();
  });

  it("다녀온 여행을 누르면 PastTripScreen으로 여행 정보 전달", () => {
    setup([trip(7, "Tokyo", day(-5), day(-3))]);
    act(() => mockViewProps.past[0].onPress());
    expect(mockNav.navigate).toHaveBeenCalledWith("PastTripScreen", { tripId: 7, city: "Tokyo", start_date: day(-5), end_date: day(-3) });
  });

  it("예정 여행을 누르면 활성 여행을 바꾸고 일정 화면으로(활성 전환 실패도 삼킴)", async () => {
    const ctx = setup([trip(4, "Osaka", day(3), day(4))], "success", {
      setActiveTripById: jest.fn().mockRejectedValue(new Error("x")),
    });
    await act(async () => mockViewProps.upcoming[0].onPress());
    expect(ctx.setActiveTripById).toHaveBeenCalledWith(4);
    expect(mockNav.navigate).toHaveBeenCalledWith("SchedulingScreen");
  });

  it("지우기: 확인 창의 '지우기'를 눌러야 deleteTrip, 실패하면 안내 창", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const ctx = setup([trip(9, "Tokyo", day(-5), day(-3))], "success", {
      deleteTrip: jest.fn().mockRejectedValue(new Error("net")),
    });
    act(() => mockViewProps.past[0].onDelete());
    expect(alert.mock.calls[0][1]).toBe("도쿄 여행의 일정도 함께 지워져요.");
    expect(ctx.deleteTrip).not.toHaveBeenCalled();
    const btns = alert.mock.calls[0][2] as any[];
    expect(btns.map((b) => b.text)).toEqual(["닫기", "지우기"]);
    await act(async () => btns[1].onPress());
    expect(ctx.deleteTrip).toHaveBeenCalledWith(9);
    expect(alert).toHaveBeenLastCalledWith("지우지 못했어요", "잠시 후 다시 해주세요.");
  });

  it("새 여행 시트 열고 닫기", () => {
    setup([]);
    expect(mockViewProps.creating).toBe(false);
    act(() => mockViewProps.onCreate());
    expect(mockViewProps.creating).toBe(true);
    act(() => mockViewProps.onCloseCreate());
    expect(mockViewProps.creating).toBe(false);
  });

  it("returnTo 없으면 뒤로 = goBack", () => {
    setup([]);
    act(() => mockViewProps.onBack());
    expect(mockNav.goBack).toHaveBeenCalled();
  });

  it("returnTo가 있으면 뒤로 = 스택에서 빼고 그 탭으로", () => {
    const parent = { navigate: jest.fn() };
    mockNav.getParent.mockReturnValue(parent);
    mockParams = { returnTo: "내 정보" };
    setup([]);
    act(() => mockViewProps.onBack());
    expect(mockNav.dispatch).toHaveBeenCalled();
    expect(parent.navigate).toHaveBeenCalledWith("내 정보");
    expect(mockNav.goBack).not.toHaveBeenCalled();
  });

  it("returnTo가 있어도 새 여행 시트가 열리면 폰 뒤로 처리기를 내려놓음", () => {
    mockNav.getParent.mockReturnValue({ navigate: jest.fn() });
    mockParams = { returnTo: "내 정보" };
    setup([]);
    expect(backHandlers.length).toBe(1);
    act(() => mockViewProps.onCreate());
    expect(backRemove).toHaveBeenCalled();
  });
});

// ───────────────────────── 저장한 곳 ─────────────────────────
describe("FavoritesScreen.container", () => {
  const TOKYO = { latitude: 35.68, longitude: 139.76 };
  const OSAKA = { latitude: 34.69, longitude: 135.5 };
  const fav = (id: number, category: string | null, pos: any = TOKYO, thumb = "") => ({
    id,
    name: `곳${id}`,
    address: "",
    thumbnail_url: thumb,
    category,
    ...pos,
  });
  const setup = (favorites: any[], loadState = "success", activeTrip: any = null) => {
    const reload = jest.fn();
    mUseFav.mockReturnValue({ favorites, loadState, reload });
    mUseTrip.mockReturnValue({ activeTrip });
    const r = render(<FavoritesContainer />);
    return { reload, ...r };
  };

  it("0개 + 불러오는 중 → loading", () => {
    setup([], "loading");
    expect(mockViewProps.status).toBe("loading");
  });

  it("0개 + 오류 → error, 다시 시도 = reload", () => {
    const { reload } = setup([], "error");
    expect(mockViewProps.status).toBe("error");
    mockViewProps.onRetry();
    expect(reload).toHaveBeenCalled();
  });

  it("0개 + 성공 → empty, 칩 줄 둘 다 숨김", () => {
    setup([]);
    expect(mockViewProps.status).toBe("empty");
    expect(mockViewProps.cities).toEqual([]);
    expect(mockViewProps.categories).toEqual([]);
  });

  it("저장한 곳이 있으면 불러오는 중이어도 ready", () => {
    setup([fav(1, "cafe")], "loading");
    expect(mockViewProps.status).toBe("ready");
  });

  it("한 도시·한 종류뿐이면 칩 줄을 숨김", () => {
    setup([fav(1, "cafe"), fav(2, "cafe")]);
    expect(mockViewProps.cities).toEqual([]);
    expect(mockViewProps.categories).toEqual([]);
  });

  it("도시 칩: 많은 순, '그 밖의 지역'(좌표 없음)은 맨 끝", () => {
    setup([fav(1, "cafe", OSAKA), fav(2, "cafe", { latitude: null, longitude: null }), fav(3, "cafe", TOKYO), fav(4, "cafe", TOKYO)]);
    expect(mockViewProps.cities).toEqual(["전체", "도쿄", "오사카", "그 밖의 지역"]);
  });

  it("도시 칩: 내 여행 도시가 적어도 맨 앞", () => {
    setup([fav(1, "cafe", OSAKA), fav(3, "cafe", TOKYO), fav(4, "cafe", TOKYO)], "success", { city: "Osaka" });
    expect(mockViewProps.cities).toEqual(["전체", "오사카", "도쿄"]);
  });

  it("종류 칩은 표 순서(관광·맛집·카페·쇼핑) + 애니성지, 모르는 종류는 칩 없음", () => {
    setup([fav(1, "anime"), fav(2, "shopping"), fav(3, "attraction"), fav(4, "coin_locker")]);
    expect(mockViewProps.categories).toEqual(["전체", "관광", "쇼핑", "애니성지"]);
  });

  it("'전체'에선 애니성지를 맨 뒤로", () => {
    setup([fav(1, "anime"), fav(2, "anime"), fav(3, "cafe"), fav(4, "restaurant")]);
    expect(mockViewProps.cards.map((c: any) => c.id)).toEqual([3, 4, 1, 2]);
  });

  it("종류 칩을 고르면 그 종류만", () => {
    setup([fav(1, "anime"), fav(3, "cafe"), fav(4, "restaurant")]);
    act(() => mockViewProps.onCategory("맛집"));
    expect(mockViewProps.category).toBe("맛집");
    expect(mockViewProps.cards.map((c: any) => c.id)).toEqual([4]);
    expect(mockViewProps.mapItems.map((c: any) => c.id)).toEqual([4]);
  });

  it("도시 칩을 고르면 그 도시만", () => {
    setup([fav(1, "cafe", OSAKA), fav(2, "cafe", TOKYO)]);
    act(() => mockViewProps.onCity("오사카"));
    expect(mockViewProps.cards.map((c: any) => c.id)).toEqual([1]);
  });

  it("고른 칩이 사라지면(마지막 곳 저장 해제) '전체'로 돌아감", () => {
    const { rerender } = setup([fav(1, "cafe", OSAKA), fav(2, "cafe", TOKYO)]);
    act(() => mockViewProps.onCity("오사카"));
    mUseFav.mockReturnValue({ favorites: [fav(2, "cafe", TOKYO)], loadState: "success", reload: jest.fn() });
    rerender(<FavoritesContainer />);
    expect(mockViewProps.city).toBe("전체");
    expect(mockViewProps.cards.map((c: any) => c.id)).toEqual([2]);
  });

  it("카드 부제: 종류 · 도시, 그 밖의 지역·모르는 종류는 뺌", () => {
    setup([fav(1, "cafe", TOKYO), fav(2, "coin_locker", { latitude: null, longitude: null }), fav(3, null, OSAKA)]);
    const sub = Object.fromEntries(mockViewProps.cards.map((c: any) => [c.id, c.sub]));
    expect(sub[1]).toBe("카페 · 도쿄");
    expect(sub[2]).toBe("");
    expect(sub[3]).toBe("오사카");
  });

  it("사진: https만, 더미·http 주소는 null", () => {
    setup([
      fav(1, "cafe", TOKYO, "https://example.com/a.jpg"),
      fav(2, "cafe", TOKYO, "https://dummy.image/place_1.jpg"),
      fav(3, "cafe", TOKYO, "http://example.com/a.jpg"),
    ]);
    expect(mockViewProps.cards.map((c: any) => c.uri)).toEqual(["https://example.com/a.jpg", null, null]);
  });

  it("위도만 있고 경도 null이면 그 밖의 지역", () => {
    setup([fav(1, "cafe", { latitude: 35.68, longitude: null }), fav(2, "cafe", TOKYO)]);
    expect(mockViewProps.cities).toEqual(["전체", "도쿄", "그 밖의 지역"]);
  });

  it("장소를 누르면 DetailScreen으로 placeId", () => {
    setup([fav(5, "cafe")]);
    mockViewProps.onPressPlace(5);
    expect(mockNav.navigate).toHaveBeenCalledWith("DetailScreen", { placeId: 5 });
  });

  it("지도 보기에서 뒤로 = 목록으로(화면은 안 닫음)", () => {
    setup([fav(5, "cafe")]);
    act(() => mockViewProps.onOpenMap());
    expect(mockViewProps.view).toBe("map");
    act(() => mockViewProps.onBack());
    expect(mockViewProps.view).toBe("list");
    expect(mockNav.goBack).not.toHaveBeenCalled();
  });

  it("지도 보기에서 폰 뒤로도 목록으로", () => {
    setup([fav(5, "cafe")]);
    expect(backHandlers.length).toBe(0); // 목록 보기 땐 등록 안 함
    act(() => mockViewProps.onOpenMap());
    const h = backHandlers[backHandlers.length - 1];
    let handled = false;
    act(() => {
      handled = h();
    });
    expect(handled).toBe(true);
    expect(mockViewProps.view).toBe("list");
    expect(backRemove).toHaveBeenCalled();
  });

  it("목록에서 뒤로: returnTo 없으면 goBack, 있으면 그 탭으로", () => {
    setup([fav(5, "cafe")]);
    act(() => mockViewProps.onBack());
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);

    const parent = { navigate: jest.fn() };
    mockNav.getParent.mockReturnValue(parent);
    mockParams = { returnTo: "내 정보" };
    setup([fav(5, "cafe")]);
    act(() => mockViewProps.onBack());
    expect(parent.navigate).toHaveBeenCalledWith("내 정보");
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });
});

// ───────────────────────── 날씨 상세 ─────────────────────────
describe("WeatherDetailScreen.container", () => {
  const daily = (n: number, start = 0, over: any = {}) => ({
    time: Array.from({ length: n }, (_, i) => day(start + i)),
    temperature_2m_max: Array.from({ length: n }, (_, i) => 10.6 + i),
    temperature_2m_min: Array.from({ length: n }, (_, i) => 2.4 + i),
    weather_code: Array.from({ length: n }, () => 0),
    precipitation_probability_max: Array.from({ length: n }, () => 10),
    ...over,
  });
  const setup = (activeTrip: any = null, route?: any) => {
    mUseTrip.mockReturnValue({ activeTrip });
    return render(<WeatherDetailContainer route={route} />);
  };

  it("처음엔 로딩, 기본 도시는 도쿄", async () => {
    mFetch.mockReturnValue(new Promise(() => {}));
    setup();
    expect(mockViewProps.loading).toBe(true);
    expect(mockViewProps.city).toBe("도쿄");
    expect(mFetch.mock.calls[0][0]).toMatchObject({ lat: CITY_META.Tokyo.center.lat, lon: CITY_META.Tokyo.center.lng, forecastDays: 14 });
  });

  it("route의 도시가 우선, 모르는 도시면 도쿄", () => {
    mFetch.mockReturnValue(new Promise(() => {}));
    setup({ id: 1, city: "Osaka", start_date: day(1), end_date: day(2) }, { params: { city: "삿포로" } });
    expect(mockViewProps.city).toBe("삿포로");
    setup(null, { params: { city: "서울" } });
    expect(mockViewProps.city).toBe("도쿄");
  });

  it("여행 도시가 기본, 칩 목록 맨 앞에 여행 도시(중복 없음)", () => {
    mFetch.mockReturnValue(new Promise(() => {}));
    setup({ id: 1, city: "Fukuoka", start_date: day(1), end_date: day(2) });
    expect(mockViewProps.city).toBe("후쿠오카");
    expect(mockViewProps.cities[0]).toBe("후쿠오카");
    expect(mockViewProps.cities.filter((c: string) => c === "후쿠오카").length).toBe(1);
    expect(mockViewProps.cities.length).toBe(Object.keys(CITY_META).length);
  });

  it("실패하면 failed, 다시 시도로 재요청 후 성공", async () => {
    mFetch.mockRejectedValueOnce(new Error("net")).mockResolvedValueOnce({ daily: daily(3) });
    setup();
    await waitFor(() => expect(mockViewProps.loading).toBe(false));
    expect(mockViewProps.failed).toBe(true);
    expect(mockViewProps.now).toBeNull();
    act(() => mockViewProps.onRetry());
    expect(mockViewProps.loading).toBe(true);
    await waitFor(() => expect(mockViewProps.loading).toBe(false));
    expect(mFetch).toHaveBeenCalledTimes(2);
    expect(mockViewProps.failed).toBe(false);
    expect(mockViewProps.rows.length).toBe(3);
  });

  it("daily가 빠진 응답은 실패로 처리(무한 로딩 없음)", async () => {
    mFetch.mockResolvedValue({});
    setup();
    await waitFor(() => expect(mockViewProps.loading).toBe(false));
    expect(mockViewProps.failed).toBe(true);
  });

  it("빈 예보(time 0개)는 failed로 보여 줌, today null", async () => {
    mFetch.mockResolvedValue({ daily: daily(0) });
    setup();
    await waitFor(() => expect(mockViewProps.loading).toBe(false));
    expect(mockViewProps.failed).toBe(true);
    expect(mockViewProps.today).toBeNull();
    expect(mockViewProps.todayStr).toBe("");
  });

  it("여행 없으면 7일만, 기온 반올림·비 확률 그대로", async () => {
    mFetch.mockResolvedValue({ daily: daily(14), current: { temperature_2m: 5.5, weather_code: 3 } });
    setup();
    await waitFor(() => expect(mockViewProps.loading).toBe(false));
    expect(mockViewProps.rows.length).toBe(7);
    expect(mockViewProps.rows[0]).toEqual({ date: day(0), maxTemp: 11, minTemp: 2, code: 0, rainProb: 10 });
    expect(mockViewProps.now).toEqual({ temp: 6, code: 3 });
    expect(mockViewProps.range).toBeNull();
    expect(mockViewProps.onTrip).toBe(false);
  });

  it("기온·비 확률 칸이 빠지면 null(0으로 지어내지 않음)", async () => {
    mFetch.mockResolvedValue({
      daily: daily(2, 0, { temperature_2m_max: [null, "x"], temperature_2m_min: undefined, precipitation_probability_max: undefined }),
    });
    setup();
    await waitFor(() => expect(mockViewProps.loading).toBe(false));
    expect(mockViewProps.rows.map((r: any) => [r.maxTemp, r.minTemp, r.rainProb])).toEqual([
      [null, null, null],
      [null, null, null],
    ]);
  });

  it("current 기온이 숫자가 아니면 now null, weather_code 없으면 code null", async () => {
    mFetch.mockResolvedValueOnce({ daily: daily(1), current: { temperature_2m: "7" } });
    setup();
    await waitFor(() => expect(mockViewProps.loading).toBe(false));
    expect(mockViewProps.now).toBeNull();

    mFetch.mockResolvedValueOnce({ daily: daily(1), current: { temperature_2m: 7.2 } });
    setup();
    await waitFor(() => expect(mockViewProps.now).toEqual({ temp: 7, code: null }));
  });

  it("여행 도시를 보면 여행 기간 축, 예보 밖 날 수는 missing", async () => {
    mFetch.mockResolvedValue({ daily: daily(14) });
    setup({ id: 1, city: "Tokyo", start_date: day(10), end_date: day(16) });
    await waitFor(() => expect(mockViewProps.loading).toBe(false));
    expect(mockViewProps.onTrip).toBe(true);
    expect(mockViewProps.range).toEqual({ start: day(10), end: day(16) });
    expect(mockViewProps.rows.map((r: any) => r.date)).toEqual([day(10), day(11), day(12), day(13)]);
    expect(mockViewProps.missing).toBe(3);
  });

  it("여행이 예보 밖이면 range는 있지만 onTrip=false, 7일 목록", async () => {
    mFetch.mockResolvedValue({ daily: daily(14) });
    setup({ id: 1, city: "Tokyo", start_date: day(40), end_date: day(42) });
    await waitFor(() => expect(mockViewProps.loading).toBe(false));
    expect(mockViewProps.range).toEqual({ start: day(40), end: day(42) });
    expect(mockViewProps.onTrip).toBe(false);
    expect(mockViewProps.missing).toBe(0);
    expect(mockViewProps.rows.length).toBe(7);
  });

  it("끝난 여행은 여행 축에서 제외", async () => {
    mFetch.mockResolvedValue({ daily: daily(14) });
    setup({ id: 1, city: "Tokyo", start_date: day(-5), end_date: day(-1) });
    await waitFor(() => expect(mockViewProps.loading).toBe(false));
    expect(mockViewProps.range).toBeNull();
    expect(mockViewProps.onTrip).toBe(false);
  });

  it("여행 중이면 오늘부터 끝날까지만", async () => {
    mFetch.mockResolvedValue({ daily: daily(14) });
    setup({ id: 1, city: "Tokyo", start_date: day(-2), end_date: day(1) });
    await waitFor(() => expect(mockViewProps.loading).toBe(false));
    expect(mockViewProps.rows.map((r: any) => r.date)).toEqual([day(0), day(1)]);
    expect(mockViewProps.missing).toBe(0);
  });

  it("다른 도시를 고르면 여행 축을 끄고 그 도시 좌표로 재요청", async () => {
    mFetch.mockResolvedValue({ daily: daily(14) });
    setup({ id: 1, city: "Tokyo", start_date: day(2), end_date: day(3) });
    await waitFor(() => expect(mockViewProps.onTrip).toBe(true));
    act(() => mockViewProps.onSelectCity("오사카"));
    await waitFor(() => expect(mockViewProps.loading).toBe(false));
    expect(mFetch.mock.calls[1][0]).toMatchObject({ lat: CITY_META.Osaka.center.lat, lon: CITY_META.Osaka.center.lng });
    expect(mockViewProps.range).toBeNull();
    expect(mockViewProps.rows.length).toBe(7);
  });

  it("도시를 빠르게 바꾸면 늦게 온 앞 도시 응답은 버림", async () => {
    let resolveFirst: (v: any) => void = () => {};
    mFetch
      .mockReturnValueOnce(new Promise((r) => (resolveFirst = r)))
      .mockResolvedValueOnce({ daily: daily(2, 0, { weather_code: [61, 61] }) });
    setup();
    act(() => mockViewProps.onSelectCity("오사카"));
    await waitFor(() => expect(mockViewProps.loading).toBe(false));
    await act(async () => resolveFirst({ daily: daily(5) }));
    expect(mockViewProps.city).toBe("오사카");
    expect(mockViewProps.rows.length).toBe(2);
    expect(mockViewProps.rows[0].code).toBe(61);
  });

  it("언마운트 뒤 응답이 와도 오류 없음", async () => {
    let resolve: (v: any) => void = () => {};
    mFetch.mockReturnValue(new Promise((r) => (resolve = r)));
    const err = jest.spyOn(console, "error").mockImplementation(() => {});
    const { unmount } = setup();
    unmount();
    await act(async () => resolve({ daily: daily(3) }));
    expect(err).not.toHaveBeenCalled();
  });
});
