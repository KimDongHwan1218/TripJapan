// 홈(오늘) view 55차 — 10·15차가 덮지 않은 갈래: 주인공 사진 단계별 글자(D-DAY·일정 채우기·첫 일정 시간 없음·place_name 대체·
// 일차 기본값·다음 일정 순번·시간 미정·끝난 여행 meta 없음·접근성 라벨), 첫날/오늘 일정 줄(시간 칸·'다음'·'외 N곳'·끝난 여행은 숨김),
// 작은 칸 값('—'·실패 아이콘·값이 있으면 실패 무시), 가볼 곳/먹을 곳 나누기(3곳 경계·사진 먼저·8개), 여행자 사진 줄(12장·누름),
// 유튜버 PICK 간격(chapter/block), 이맘때 도시 누름.
// 2026-12-25 오토파일럿(tests-screens-55). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import HomeScreenView from "@/screens/home/HomeScreen.view";
import type { HomeProps } from "@/screens/home/homeShared";
import type { TripPhase } from "@/domain/tripPhase";
import { seasonalCities } from "@/domain/seasonalCities";

const mockOpenPlace = jest.fn();
const mockOpenMore = jest.fn();
let mockPlaces: unknown[] = [];
let mockPosts: unknown[] = [];
jest.mock("@/components/StripBanner", () => ({ StripBannerSlot: () => null }));
jest.mock("@/screens/home/components/sections/shared", () => ({
  useTaviPick: () => ({ places: mockPlaces, openPlace: mockOpenPlace, openMore: mockOpenMore }),
  useLatestTalk: () => ({ posts: mockPosts, loading: false }),
}));
// 유튜버 PICK 줄은 자기 테스트가 있음 — 여기선 받은 간격(space)만 글자로
jest.mock("@/screens/home/components/sections/YoutuberPickRow", () => {
  const { Text } = jest.requireActual("react-native");
  return { __esModule: true, default: ({ space }: { space: string }) => <Text>{`youtuber:${space}`}</Text> };
});

const pad = (n: number) => String(n).padStart(2, "0");
const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
type TripT = NonNullable<HomeProps["activeTrip"]>;
type Sched = HomeProps["todaySchedules"][number];
const trip = (start: number, end: number) => ({ id: 7, city: "Osaka", start_date: day(start), end_date: day(end) }) as unknown as TripT;
const sched = (id: number, activity: string, time: string, place_name = activity) =>
  ({ id, trip_day_id: 1, activity, place_name, time, latitude: null, longitude: null }) as unknown as Sched;
const phase = (status: TripPhase["status"], totalDays: number, dayNumber: number | null = null) => ({ status, totalDays, dayNumber }) as TripPhase;
const pl = (id: number, category: string, thumbnail_url: string | null = null) => ({ id, name: `곳${id}`, name_ko: `곳${id}`, category, thumbnail_url, source: "osm" });

const fns = () => ({
  onRetryTrip: jest.fn(), onPressMyTrip: jest.fn(), onPressSearch: jest.fn(), onPressReview: jest.fn(), onPressCity: jest.fn(),
  onPressWeather: jest.fn(), onPressExchange: jest.fn(), onPressTranslation: jest.fn(), onPressTravelAlert: jest.fn(),
  onPressEmergency: jest.fn(), onPressTaviTalk: jest.fn(), onPressTaviTalkPost: jest.fn(), onPressPlace: jest.fn(),
});
let cb: ReturnType<typeof fns>;
const base = (over: Partial<HomeProps> = {}): HomeProps => ({
  nickname: "여행자", city: "Tokyo", activeTrip: null, tripPhase: null, todaySchedules: [], plannedCount: 0, filledDays: 0, dayDate: null,
  tripLoading: false, tripLoadFailed: false, temperature: 12.4, weatherCode: 0, weatherFailed: false, exchangeRateFailed: false,
  exchangeRate: 912.6, exchangeRateDiff: 1, youtuberPicks: [], youtuberPicksLoading: false, ...cb, ...over,
});
const withTrip = (t: TripT, ph: TripPhase, over: Partial<HomeProps> = {}) => base({ activeTrip: t, tripPhase: ph, city: t.city, ...over });

beforeEach(() => {
  jest.clearAllMocks();
  cb = fns();
  mockPlaces = [];
  mockPosts = [];
});
afterEach(() => jest.useRealTimers());

describe("주인공 사진", () => {
  test("떠나기 전인데 시작일이 오늘·지났으면 'D-DAY'(음수 D 없음)", () => {
    render(<HomeScreenView {...withTrip(trip(-1, 2), phase("PRE", 4))} />);
    expect(screen.getByText("D-DAY")).toBeTruthy();
    expect(screen.queryByText(/D--/)).toBeNull();
  });

  test("떠나기 전 일정 0곳: '일정 채우기' + 'N일 중 M일 채움', 첫날 일정 구역 없음", () => {
    render(<HomeScreenView {...withTrip(trip(3, 6), phase("PRE", 4), { filledDays: 0 })} />);
    expect(screen.getByText("일정 채우기")).toBeTruthy();
    expect(screen.getByText("4일 중 0일 채움")).toBeTruthy();
    expect(screen.queryByText("첫날 일정")).toBeNull();
    fireEvent.press(screen.getByText("일정 채우기"));
    expect(cb.onPressMyTrip).toHaveBeenCalledTimes(1);
  });

  test("첫 일정이 시간 없음(00:00)이면 시간 없이, activity가 비면 place_name", () => {
    const t = trip(3, 6);
    render(<HomeScreenView {...withTrip(t, phase("PRE", 4), { todaySchedules: [sched(1, "", "00:00:00", "오사카성")], dayDate: t.start_date })} />);
    expect(screen.getByText("첫 일정 · 오사카성")).toBeTruthy();
    // 첫날 일정 줄의 시간 칸은 순번
    expect(screen.getByText("1")).toBeTruthy();
  });

  test("여행 중인데 dayNumber가 없으면 '1일차', 일정 없으면 '오늘 남은 일정이 없어요'·'오늘 일정 보기'", () => {
    render(<HomeScreenView {...withTrip(trip(0, 2), phase("ONGOING", 3, null))} />);
    expect(screen.getByText("1일차")).toBeTruthy();
    expect(screen.getByText("오늘 남은 일정이 없어요")).toBeTruthy();
    expect(screen.getByText("오늘 일정 보기")).toBeTruthy();
    expect(screen.queryByText("오늘 일정")).toBeNull();
  });

  test("여행 중 다음 일정: 지난 곳 다음 순번·'다음 · 이름 시간', 줄에 '다음' 표시", () => {
    jest.useFakeTimers({ now: new Date(2027, 0, 10, 12, 0) });
    const t = { id: 7, city: "Osaka", start_date: "2027-01-09", end_date: "2027-01-11" } as unknown as TripT;
    const list = [sched(1, "아침", "09:00:00"), sched(2, "점심", "13:00:00"), sched(3, "저녁", "18:00:00")];
    render(<HomeScreenView {...withTrip(t, phase("ONGOING", 3, 2), { todaySchedules: list, dayDate: "2027-01-10" })} />);
    expect(screen.getByText("2일차")).toBeTruthy();
    expect(screen.getByText("오늘 3곳 중 2번째")).toBeTruthy();
    expect(screen.getByText("다음 · 점심 13:00")).toBeTruthy();
    expect(screen.getByText("오늘 일정")).toBeTruthy();
    expect(screen.getByText("다음")).toBeTruthy();
    expect(screen.getByText("09:00")).toBeTruthy();
  });

  test("여행 중 일정이 모두 시간 없음: 첫 곳이 다음, '시간 미정', 줄 '다음' 표시 없음·시간 칸은 순번", () => {
    jest.useFakeTimers({ now: new Date(2027, 0, 10, 12, 0) });
    const t = { id: 7, city: "Osaka", start_date: "2027-01-09", end_date: "2027-01-11" } as unknown as TripT;
    render(<HomeScreenView {...withTrip(t, phase("ONGOING", 3, 2), { todaySchedules: [sched(1, "가", "00:00:00"), sched(2, "나", "00:00:00")], dayDate: "2027-01-10" })} />);
    expect(screen.getByText("다음 · 가 시간 미정")).toBeTruthy();
    expect(screen.getByText("오늘 2곳 중 1번째")).toBeTruthy();
    expect(screen.queryByText("다음")).toBeNull();
    expect(screen.getByText("2")).toBeTruthy();
  });

  test("여행 중 하루가 다 지났으면(지난 날짜 dayDate) 다음 없음 → '오늘 남은 일정이 없어요'인데 줄은 보임", () => {
    const t = trip(-2, 0);
    render(<HomeScreenView {...withTrip(t, phase("ONGOING", 3, 3), { todaySchedules: [sched(1, "가", "09:00:00")], dayDate: day(-1) })} />);
    expect(screen.getByText("오늘 남은 일정이 없어요")).toBeTruthy();
    expect(screen.getByText("오늘 일정")).toBeTruthy();
  });

  test("일정 5곳이면 4곳만 + '외 1곳'", () => {
    const t = trip(3, 6);
    const list = [1, 2, 3, 4, 5].map((i) => sched(i, `곳${i}`, "00:00:00"));
    render(<HomeScreenView {...withTrip(t, phase("PRE", 4), { todaySchedules: list, dayDate: t.start_date })} />);
    expect(screen.getByText("외 1곳")).toBeTruthy();
    expect(screen.getByText("곳4")).toBeTruthy();
    expect(screen.queryByText("곳5")).toBeNull();
  });

  test("끝난 여행: 제목·전체 일수, plannedCount 0이면 다녀온 곳 줄 없음, 일정이 있어도 일정 구역 숨김", () => {
    const t = trip(-5, -2);
    render(<HomeScreenView {...withTrip(t, phase("POST", 4), { todaySchedules: [sched(1, "가", "09:00:00")], dayDate: t.start_date, plannedCount: 0 })} />);
    expect(screen.getByText("오사카 여행 끝")).toBeTruthy();
    expect(screen.getByText("4일")).toBeTruthy();
    expect(screen.queryByText(/곳을 다녀왔어요/)).toBeNull();
    expect(screen.queryByText("첫날 일정")).toBeNull();
    expect(screen.queryByText("오늘 일정")).toBeNull();
  });

  test("끝난 여행 plannedCount 3이면 '3곳을 다녀왔어요'", () => {
    render(<HomeScreenView {...withTrip(trip(-5, -2), phase("POST", 4), { plannedCount: 3 })} />);
    expect(screen.getByText("3곳을 다녀왔어요")).toBeTruthy();
  });

  test("카드 접근성 라벨은 eyebrow·title·big·action을 ', '로(meta는 빠짐)", () => {
    render(<HomeScreenView {...base()} />);
    expect(screen.getByLabelText("다음 여행, 아직 만든 여행이 없어요, 새 여행 만들기")).toBeTruthy();
  });

  test("여행이 있는데 phase가 null이면(단계 모름) 여행 없음 카드가 뜸 — 현재 동작", () => {
    render(<HomeScreenView {...base({ activeTrip: trip(3, 5), tripPhase: null })} />);
    expect(screen.getByText("아직 만든 여행이 없어요")).toBeTruthy();
    // 아래는 여행 기준(가볼 곳)
    expect(screen.getByText("오사카에서 가볼 곳")).toBeTruthy();
  });
});

describe("작은 칸", () => {
  test("값이 없고 실패도 아니면 '—'(불러오지 못했어요 아님)", () => {
    render(<HomeScreenView {...base({ temperature: null, exchangeRate: null })} />);
    expect(screen.getAllByText("—")).toHaveLength(2);
    expect(screen.queryByText("불러오지 못했어요")).toBeNull();
  });

  test("실패 표시가 있어도 값이 있으면 값(반올림)을 보임", () => {
    render(<HomeScreenView {...base({ temperature: -0.6, weatherFailed: true, exchangeRate: 900.4, exchangeRateFailed: true })} />);
    expect(screen.getByText("-1°")).toBeTruthy();
    expect(screen.getByText("900원")).toBeTruthy();
    expect(screen.queryByText("불러오지 못했어요")).toBeNull();
  });

  test("날씨 실패면 오프라인 구름 아이콘, 아니면 날씨 아이콘", () => {
    const { unmount } = render(<HomeScreenView {...base({ temperature: null, weatherFailed: true })} />);
    expect(screen.getByText("icon:cloud-offline-outline")).toBeTruthy();
    unmount();
    render(<HomeScreenView {...base()} />);
    expect(screen.queryByText("icon:cloud-offline-outline")).toBeNull();
  });

  test("여행 중 긴급 연락처 칸 → onPressEmergency, 날씨 칸 이름은 여행 도시", () => {
    render(<HomeScreenView {...withTrip(trip(0, 2), phase("ONGOING", 3, 1))} />);
    fireEvent.press(screen.getByLabelText("긴급 연락처"));
    expect(cb.onPressEmergency).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("오사카 날씨")).toBeTruthy();
    expect(screen.queryByLabelText("환율 100엔")).toBeNull();
  });
});

describe("가볼 곳·먹을 곳", () => {
  test("먹을 곳 3·볼 곳 3이면 두 줄로 나누고, 제목 누름은 openMore, 칸 누름은 openPlace", () => {
    mockPlaces = [pl(1, "restaurant"), pl(2, "cafe"), pl(3, "restaurant"), pl(4, "tourism"), pl(5, "shopping"), pl(6, "tourism")];
    render(<HomeScreenView {...withTrip(trip(3, 5), phase("PRE", 3))} />);
    expect(screen.getByText("오사카에서 먹을 곳")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("오사카에서 먹을 곳 더 보기"));
    fireEvent.press(screen.getByLabelText("오사카에서 가볼 곳 더 보기"));
    expect(mockOpenMore).toHaveBeenCalledTimes(2);
    fireEvent.press(screen.getByLabelText("곳2"));
    expect(mockOpenPlace).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }));
  });

  test("먹을 곳이 2곳뿐이면 나누지 않고 한 줄(가볼 곳)에 전부", () => {
    mockPlaces = [pl(1, "restaurant"), pl(2, "cafe"), pl(3, "tourism"), pl(4, "tourism"), pl(5, "tourism")];
    render(<HomeScreenView {...withTrip(trip(3, 5), phase("PRE", 3))} />);
    expect(screen.queryByText("오사카에서 먹을 곳")).toBeNull();
    for (const n of [1, 2, 3, 4, 5]) expect(screen.getByLabelText(`곳${n}`)).toBeTruthy();
  });

  test("사진 있는 곳이 앞으로, 더미 주소는 사진 없음 취급", () => {
    mockPlaces = [pl(1, "tourism", "https://dummy.image/a.jpg"), pl(2, "tourism", null), pl(3, "tourism", "https://x.test/a.jpg")];
    render(<HomeScreenView {...withTrip(trip(3, 5), phase("PRE", 3))} />);
    const order = screen.getAllByLabelText(/^곳\d$/).map((n) => n.props.accessibilityLabel);
    expect(order[0]).toBe("곳3");
  });

  test("한 줄은 8칸까지", () => {
    mockPlaces = Array.from({ length: 12 }, (_, i) => pl(i + 1, "tourism"));
    render(<HomeScreenView {...withTrip(trip(3, 5), phase("PRE", 3))} />);
    expect(screen.getAllByLabelText(/^곳\d+$/)).toHaveLength(8);
  });
});

describe("여행자 사진·유튜버 PICK·도시", () => {
  test("사진 있는 글만 최대 12장, 누르면 그 글 id, 제목 누름은 니루톡", () => {
    mockPosts = [
      { id: 99, image_urls: [] },
      ...Array.from({ length: 14 }, (_, i) => ({ id: i + 1, image_urls: [`https://x.test/${i}.jpg`] })),
    ];
    render(<HomeScreenView {...base()} />);
    const tiles = screen.getAllByLabelText("사진 글 보기");
    expect(tiles).toHaveLength(12);
    fireEvent.press(tiles[0]);
    expect(cb.onPressTaviTalkPost).toHaveBeenCalledWith(1);
    fireEvent.press(screen.getByLabelText("여행자들의 사진 더 보기"));
    expect(cb.onPressTaviTalk).toHaveBeenCalledTimes(1);
  });

  test("유튜버 PICK 간격: 여행 못 읽음 + 사진 없음이면 chapter, 여행 없음이면 block", () => {
    const { unmount } = render(<HomeScreenView {...base({ tripLoadFailed: true })} />);
    expect(screen.getByText("youtuber:chapter")).toBeTruthy();
    unmount();
    render(<HomeScreenView {...base()} />);
    expect(screen.getByText("youtuber:block")).toBeTruthy();
  });

  test("여행 읽는 중이면 카드·도시 추천 없음, 유튜버 PICK은 chapter", () => {
    render(<HomeScreenView {...base({ tripLoading: true })} />);
    expect(screen.queryByText("새 여행 만들기")).toBeNull();
    expect(screen.getByText("youtuber:chapter")).toBeTruthy();
  });

  test("이맘때 도시 카드 누름 → 그 도시 키로 onPressCity", () => {
    render(<HomeScreenView {...base()} />);
    const first = seasonalCities(new Date().getMonth() + 1)[0];
    fireEvent.press(screen.getByLabelText(first.title));
    expect(cb.onPressCity).toHaveBeenCalledWith(first.city);
  });
});
