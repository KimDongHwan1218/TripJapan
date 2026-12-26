// 홈(오늘) 첫 화면(HomeScreen.view) — props만으로: 여행 읽는 중이면 카드 자리만(여행 없음 문구 안 뜸), 못 읽으면 '여행을 불러오지 못했어요'
// → 다시 시도, 여행 없음은 '새 여행 만들기' + 이맘때 도시, 떠나기 전은 D-day·첫 일정, 여행 중은 일차·번역·긴급 연락처 칸,
// 끝난 여행은 후기 남기기, 날씨·환율 실패는 '불러오지 못했어요', 작은 칸·검색 누름. 추천·니루톡 훅은 목. 가나 없음(일본어 이름 추천은 걸러짐).
// 2026-12-24 오토파일럿(tests-screens-10). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import HomeScreenView from "@/screens/home/HomeScreen.view";
import type { HomeProps } from "@/screens/home/homeShared";
import { getTripPhase } from "@/domain/tripPhase";

const mockOpenPlace = jest.fn();
const mockOpenMore = jest.fn();
let mockPlaces: unknown[] = [];
let mockTaviPickArgs: unknown[][] = [];
// 띠배너 자리는 navigation을 직접 써서 view 테스트에선 비움(strip-banner #357)
jest.mock("@/components/StripBanner", () => ({ StripBannerSlot: () => null }));
jest.mock("@/screens/home/components/sections/shared", () => ({
  useTaviPick: (...args: unknown[]) => {
    mockTaviPickArgs.push(args);
    return { places: mockPlaces, openPlace: mockOpenPlace, openMore: mockOpenMore };
  },
  useLatestTalk: () => ({ posts: [], loading: false }),
}));

const KANA = /[\u3040-\u30ff]/;
const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const trip = (start: number, end: number) => ({ id: 7, city: "Osaka", start_date: day(start), end_date: day(end) }) as unknown as NonNullable<HomeProps["activeTrip"]>;
const sched = (id: number, name: string, time: string) =>
  ({ id, trip_day_id: 1, activity: name, place_name: name, time, latitude: null, longitude: null }) as unknown as HomeProps["todaySchedules"][number];

const fns = () => ({
  onRetryTrip: jest.fn(), onPressMyTrip: jest.fn(), onPressSearch: jest.fn(), onPressReview: jest.fn(), onPressCity: jest.fn(),
  onPressWeather: jest.fn(), onPressExchange: jest.fn(), onPressTranslation: jest.fn(), onPressTravelAlert: jest.fn(),
  onPressEmergency: jest.fn(), onPressTaviTalk: jest.fn(), onPressTaviTalkPost: jest.fn(), onPressPlace: jest.fn(),
});
let cb: ReturnType<typeof fns>;
const base = (over: Partial<HomeProps> = {}): HomeProps => ({
  city: "Tokyo", activeTrip: null, tripPhase: null, todaySchedules: [], plannedCount: 0, filledDays: 0, dayDate: null,
  tripLoading: false, tripLoadFailed: false, temperature: 12.4, weatherCode: 0, weatherFailed: false, exchangeRateFailed: false,
  exchangeRate: 912.6, youtuberPicks: [], youtuberPicksLoading: false, ...cb, ...over,
});
const withTrip = (t: ReturnType<typeof trip>, over: Partial<HomeProps> = {}) => base({ activeTrip: t, tripPhase: getTripPhase(t), city: t.city, ...over });
const noKana = () => expect(JSON.stringify(screen.toJSON())).not.toMatch(KANA);

beforeEach(() => {
  jest.clearAllMocks();
  cb = fns();
  mockPlaces = [];
  mockTaviPickArgs = [];
});

describe("HomeScreen.view", () => {
  // code-review 12-26 홈 1번 — 저장본을 읽기 전 지역 없는 /places를 먼저 받지 않게 가볼 곳 훅에 skip을 넘김
  test("여행 읽는 중엔 가볼 곳 훅에 skip=true, 다 읽으면 false", () => {
    render(<HomeScreenView {...base({ tripLoading: true })} />);
    expect(mockTaviPickArgs.at(-1)).toEqual(["", true]);
    mockTaviPickArgs = [];
    render(<HomeScreenView {...withTrip(trip(3, 5))} />);
    expect(mockTaviPickArgs.at(-1)).toEqual(["Osaka", false]);
  });

  // code-review 12-26 홈 4번 — CITY_META에 없는 키(소문자 tokyo 등)여도 홈이 죽지 않음
  test("CITY_META에 없는 도시 키여도 그려짐", () => {
    const t = { ...trip(3, 5), city: "tokyo" } as unknown as ReturnType<typeof trip>;
    expect(() => render(<HomeScreenView {...withTrip(t)} />)).not.toThrow();
  });

  test("여행 읽는 중: 카드 자리만 — '여행 없음'·오류 문구 안 뜸", () => {
    render(<HomeScreenView {...base({ tripLoading: true })} />);
    expect(screen.queryByText("아직 만든 여행이 없어요")).toBeNull();
    expect(screen.queryByText("여행을 불러오지 못했어요")).toBeNull();
    expect(screen.queryByText("이맘때 가기 좋은 도시")).toBeNull();
    expect(screen.getByText("환율 100엔")).toBeTruthy();
  });

  test("여행 못 읽음: '여행을 불러오지 못했어요' → 누르면 다시 시도, 도시 추천은 숨김", () => {
    render(<HomeScreenView {...base({ tripLoadFailed: true })} />);
    expect(screen.getByText("여행을 불러오지 못했어요")).toBeTruthy();
    expect(screen.queryByText("아직 만든 여행이 없어요")).toBeNull();
    expect(screen.queryByText("이맘때 가기 좋은 도시")).toBeNull();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(cb.onRetryTrip).toHaveBeenCalled();
    expect(cb.onPressMyTrip).not.toHaveBeenCalled();
  });

  test("여행 없음: '새 여행 만들기' → 일정, 이맘때 도시, 환율·날씨 값, 가나 없음", () => {
    render(<HomeScreenView {...base()} />);
    expect(screen.getByText("아직 만든 여행이 없어요")).toBeTruthy();
    expect(screen.getByText("이맘때 가기 좋은 도시")).toBeTruthy();
    expect(screen.getByText("913원")).toBeTruthy();
    expect(screen.getByText("12°")).toBeTruthy();
    fireEvent.press(screen.getByText("새 여행 만들기"));
    expect(cb.onPressMyTrip).toHaveBeenCalled();
    noKana();
  });

  test("날씨·환율 실패면 값 자리에 '불러오지 못했어요'", () => {
    render(<HomeScreenView {...base({ temperature: null, weatherFailed: true, exchangeRate: null, exchangeRateFailed: true })} />);
    expect(screen.getAllByText("불러오지 못했어요")).toHaveLength(2);
    expect(screen.queryByText("913원")).toBeNull();
  });

  test("작은 칸·검색 누름 → 각 상세", () => {
    render(<HomeScreenView {...base()} />);
    fireEvent.press(screen.getByLabelText("환율 100엔"));
    fireEvent.press(screen.getByLabelText("도쿄 날씨"));
    fireEvent.press(screen.getByLabelText("번역"));
    fireEvent.press(screen.getByLabelText("여행 경보"));
    fireEvent.press(screen.getByLabelText("둘러보기"));
    expect(cb.onPressExchange).toHaveBeenCalled();
    expect(cb.onPressWeather).toHaveBeenCalled();
    expect(cb.onPressTranslation).toHaveBeenCalled();
    expect(cb.onPressTravelAlert).toHaveBeenCalled();
    expect(cb.onPressSearch).toHaveBeenCalled();
  });

  test("떠나기 전: D-5·첫 일정, 첫날 일정 구역, 일본어 이름 추천은 숨김", () => {
    mockPlaces = [
      { id: 1, name: "大阪城", name_ko: "오사카성", category: "tourism", thumbnail_url: null },
      { id: 2, name: "なんば", name_ko: null, category: "tourism", thumbnail_url: null },
    ];
    const t = trip(5, 8);
    render(<HomeScreenView {...withTrip(t, { todaySchedules: [sched(1, "도톤보리", "10:00:00")], dayDate: t.start_date, filledDays: 1, plannedCount: 1 })} />);
    expect(screen.getByText("D-5")).toBeTruthy();
    expect(screen.getByText("첫 일정 · 도톤보리 10:00")).toBeTruthy();
    expect(screen.getByText("첫날 일정")).toBeTruthy();
    expect(screen.getByText("오사카에서 가볼 곳")).toBeTruthy();
    expect(screen.getByText("오사카성")).toBeTruthy();
    noKana();
    fireEvent.press(screen.getByText("오사카성"));
    expect(mockOpenPlace).toHaveBeenCalled();
  });

  test("여행 중: N일차·남은 일정 없음, 번역·긴급 연락처 칸(환율 칸 빠짐)", () => {
    const t = trip(-1, 1);
    render(<HomeScreenView {...withTrip(t, { dayDate: day(0) })} />);
    expect(screen.getByText("2일차")).toBeTruthy();
    expect(screen.getByText("오늘 남은 일정이 없어요")).toBeTruthy();
    expect(screen.queryByText("환율 100엔")).toBeNull();
    fireEvent.press(screen.getByLabelText("긴급 연락처"));
    expect(cb.onPressEmergency).toHaveBeenCalled();
  });

  test("끝난 여행: '후기 남기기' → onPressReview", () => {
    render(<HomeScreenView {...withTrip(trip(-6, -3), { plannedCount: 4 })} />);
    expect(screen.getByText("오사카 여행 끝")).toBeTruthy();
    expect(screen.getByText("4곳을 다녀왔어요")).toBeTruthy();
    fireEvent.press(screen.getByText("후기 남기기"));
    expect(cb.onPressReview).toHaveBeenCalled();
    expect(cb.onPressMyTrip).not.toHaveBeenCalled();
  });

  test("유튜버 추천(source=youtuber)은 가볼 곳 줄에 안 나옴 — 아래 유튜버 PICK 줄과 중복 방지", () => {
    mockPlaces = [
      { id: 1, name: "大阪城", name_ko: "오사카성", category: "tourism", thumbnail_url: null },
      { id: 900, name: "유튜버 라멘", name_ko: "유튜버 라멘", category: "restaurant", thumbnail_url: null, source: "youtuber" },
    ];
    render(<HomeScreenView {...withTrip(trip(5, 8))} />);
    expect(screen.getByText("오사카성")).toBeTruthy();
    expect(screen.queryByText("유튜버 라멘")).toBeNull();
  });
});
