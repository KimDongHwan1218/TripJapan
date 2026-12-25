// 둘러보기 카테고리(지도 + 사진 시트) container 테스트 — view는 props만 받아 두는 가짜로 바꾸고,
// 들어온 params·검색어·정렬·영역 이동·넓게 다시 찾기(fetch)가 view에 어떻게 넘어가는지 본다.
import React from "react";
import { render, act } from "@testing-library/react-native";

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
let mockParams: Record<string, unknown> = { categoryKey: "restaurant", categoryLabel: "맛집" };
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: mockNavigate, goBack: mockGoBack }),
  useRoute: () => ({ params: mockParams }),
}));

let mockLast: any = null;
jest.mock("@/screens/search/CategoryScreen.view", () => ({
  __esModule: true,
  CATS: [
    { key: "attraction", label: "관광" },
    { key: "restaurant", label: "맛집" },
    { key: "cafe", label: "카페" },
    { key: "shopping", label: "쇼핑" },
  ],
  default: (props: any) => {
    mockLast = props;
    return null;
  },
}));

let mockTrip: any = { tripDays: [], schedules: [] };
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => mockTrip }));
let mockCity = "Tokyo";
jest.mock("@/hooks/useExploreCity", () => ({ useExploreCity: () => ({ city: mockCity }) }));
let mockMe: { latitude: number; longitude: number } | null = null;
jest.mock("@/hooks/useMyLocation", () => ({ useMyLocation: () => mockMe }));
jest.mock("@/hooks/useHotpepperPhotos", () => ({
  ...jest.requireActual("@/hooks/useHotpepperPhotos"),
  useHotpepperPhotos: (list: unknown[]) => list,
}));

const mockRetry = jest.fn();
let mockPlacesState: any = { places: [], loading: false, error: null };
const mockInBounds = jest.fn();
jest.mock("@/screens/search/hooks/usePlacesInBounds", () => ({
  ...jest.requireActual("@/screens/search/hooks/usePlacesInBounds"),
  usePlacesInBounds: (...args: unknown[]) => {
    mockInBounds(...args);
    return { ...mockPlacesState, retry: mockRetry };
  },
}));

import CategoryScreenContainer from "@/screens/search/CategoryScreen.container";
import { categoryStartRegion } from "@/screens/search/hooks/usePlacesInBounds";

const place = (id: number, extra: Record<string, unknown> = {}) => ({
  id,
  name: `place${id}`,
  latitude: 35.68,
  longitude: 139.76,
  thumbnail_url: null,
  source: "osm",
  ...extra,
});
const lastQuery = () => mockInBounds.mock.calls[mockInBounds.mock.calls.length - 1][2];
const lastCat = () => mockInBounds.mock.calls[mockInBounds.mock.calls.length - 1][1];

beforeEach(() => {
  jest.useFakeTimers();
  mockParams = { categoryKey: "restaurant", categoryLabel: "맛집" };
  mockTrip = { tripDays: [], schedules: [] };
  mockCity = "Tokyo";
  mockMe = null;
  mockPlacesState = { places: [], loading: false, error: null };
  mockLast = null;
  mockInBounds.mockClear();
  mockNavigate.mockClear();
  mockGoBack.mockClear();
  mockRetry.mockClear();
  (global as any).fetch = jest.fn(async () => ({ ok: true, json: async () => [] }));
});
afterEach(() => {
  jest.useRealTimers();
});

describe("CategoryScreen.container — 제목·머리글", () => {
  it("제목은 들어온 categoryLabel 그대로", () => {
    mockParams = { categoryKey: "attraction", categoryLabel: "도쿄" };
    render(<CategoryScreenContainer />);
    expect(mockLast.title).toBe("도쿄");
  });

  it("categoryLabel이 없으면 CATS 이름, 그것도 없으면 '둘러보기'", () => {
    mockParams = { categoryKey: "cafe" };
    const { unmount } = render(<CategoryScreenContainer />);
    expect(mockLast.title).toBe("카페");
    unmount();
    mockParams = { categoryKey: "nope" };
    render(<CategoryScreenContainer />);
    expect(mockLast.title).toBe("둘러보기");
  });

  it("처음 받는 중이고 핀이 없으면 개수 대신 '찾는 중'", () => {
    mockPlacesState = { places: [], loading: true, error: null };
    render(<CategoryScreenContainer />);
    expect(mockLast.headline).toBe("도쿄 찾는 중");
  });

  it("실패했고 핀이 없으면 '0곳' 대신 지역 이름만", () => {
    mockPlacesState = { places: [], loading: false, error: "네트워크 오류" };
    render(<CategoryScreenContainer />);
    expect(mockLast.headline).toBe("도쿄");
    expect(mockLast.error).toBe("네트워크 오류");
  });

  it("다 받으면 'N곳', 100곳 이상이면 '100곳+'", () => {
    mockPlacesState = { places: [place(1), place(2)], loading: false, error: null };
    const { unmount } = render(<CategoryScreenContainer />);
    expect(mockLast.headline).toBe("도쿄 2곳");
    unmount();
    mockPlacesState = { places: Array.from({ length: 120 }, (_, i) => place(i)), loading: false, error: null };
    render(<CategoryScreenContainer />);
    expect(mockLast.headline).toBe("도쿄 100곳+");
  });

  it("들어온 region이 여행 도시면 둘러보기 도시보다 먼저", () => {
    mockParams = { categoryKey: "restaurant", region: "Osaka" };
    mockPlacesState = { places: [place(1)], loading: false, error: null };
    render(<CategoryScreenContainer />);
    expect(mockLast.headline).toBe("오사카 1곳");
    expect(mockLast.initialRegion).toEqual(categoryStartRegion("Osaka"));
  });

  it("region이 도시 키가 아니면 무시하고 둘러보기 도시", () => {
    mockParams = { categoryKey: "restaurant", region: "Atlantis" };
    mockCity = "Kyoto";
    render(<CategoryScreenContainer />);
    expect(mockLast.headline).toBe("교토 0곳");
  });

  it("다시 시도는 usePlacesInBounds의 retry", () => {
    render(<CategoryScreenContainer />);
    mockLast.onRetry();
    expect(mockRetry).toHaveBeenCalledTimes(1);
  });
});

describe("CategoryScreen.container — 검색어", () => {
  it("initialQuery가 있으면 바로 그 검색어로 찾고 검색창을 열어 둠", () => {
    mockParams = { categoryKey: "restaurant", initialQuery: "라멘" };
    render(<CategoryScreenContainer />);
    expect(lastQuery()).toBe("라멘");
    expect(mockLast.openSearch).toBe(true);
    expect(mockLast.input).toBe("라멘");
    expect(mockLast.headline).toBe("'라멘' 0곳");
  });

  it("autoFocusSearch면 autoFocus·openSearch", () => {
    mockParams = { categoryKey: "restaurant", autoFocusSearch: true };
    render(<CategoryScreenContainer />);
    expect(mockLast.autoFocus).toBe(true);
    expect(mockLast.openSearch).toBe(true);
  });

  it("입력은 350ms 멈춘 뒤에 검색어가 됨", () => {
    render(<CategoryScreenContainer />);
    act(() => mockLast.onChangeInput("스시"));
    expect(lastQuery()).toBe("");
    act(() => {
      jest.advanceTimersByTime(349);
    });
    expect(lastQuery()).toBe("");
    act(() => {
      jest.advanceTimersByTime(2);
    });
    expect(lastQuery()).toBe("스시");
  });

  it("한 글자는 찾지 않음", () => {
    render(<CategoryScreenContainer />);
    act(() => mockLast.onChangeInput("라"));
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(lastQuery()).toBe("");
  });

  it("엔터(onSubmit)는 기다리지 않고 바로 찾음(앞뒤 공백 제거)", () => {
    render(<CategoryScreenContainer />);
    act(() => mockLast.onChangeInput("  우동 "));
    act(() => mockLast.onSubmit());
    expect(lastQuery()).toBe("우동");
  });

  it("검색어 속 도시 이름은 지도를 그 도시로 옮기고 나머지 말로 찾음", () => {
    render(<CategoryScreenContainer />);
    act(() => mockLast.onChangeInput("오사카 라멘"));
    act(() => mockLast.onSubmit());
    expect(lastQuery()).toBe("라멘");
    expect(mockLast.region).toEqual(categoryStartRegion("Osaka"));
  });

  it("영어·일본어 도시 이름도 알아들음(대소문자 무시)", () => {
    render(<CategoryScreenContainer />);
    act(() => mockLast.onChangeInput("KYOTO matcha"));
    act(() => mockLast.onSubmit());
    expect(lastQuery()).toBe("matcha");
    expect(mockLast.region).toEqual(categoryStartRegion("Kyoto"));
  });

  it("도시로 옮긴 뒤 검색어를 지우면 머리글에 그 도시 이름", () => {
    mockPlacesState = { places: [place(1)], loading: false, error: null };
    render(<CategoryScreenContainer />);
    act(() => mockLast.onChangeInput("교토"));
    act(() => mockLast.onSubmit());
    expect(lastQuery()).toBe("");
    expect(mockLast.headline).toBe("교토 1곳");
  });
});

describe("CategoryScreen.container — 칩·정렬·영역", () => {
  it("칩을 누르면 그 종류, 같은 칩을 다시 누르면 전체('')", () => {
    render(<CategoryScreenContainer />);
    act(() => mockLast.onSelectCat("cafe"));
    expect(lastCat()).toBe("cafe");
    expect(mockLast.cat).toBe("cafe");
    act(() => mockLast.onSelectCat("cafe"));
    expect(lastCat()).toBe("");
  });

  it("칩을 바꾸면 고른 핀이 풀림", () => {
    render(<CategoryScreenContainer />);
    act(() => mockLast.onSelect("1"));
    expect(mockLast.selected).toBe("1");
    act(() => mockLast.onSelectCat("cafe"));
    expect(mockLast.selected).toBeNull();
  });

  it("내 위치가 없으면 거리순 칩이 없음", () => {
    mockPlacesState = { places: [place(1)], loading: false, error: null };
    render(<CategoryScreenContainer />);
    expect(mockLast.sortOptions.map((x: any) => x.key)).toEqual(["recommended"]);
  });

  it("내 위치가 가까우면 거리순으로 줄 세움", () => {
    mockMe = { latitude: 35.68, longitude: 139.76 };
    const far = place(1, { latitude: 35.9, longitude: 139.9 });
    const near = place(2, { latitude: 35.681, longitude: 139.761 });
    mockPlacesState = { places: [far, near], loading: false, error: null };
    render(<CategoryScreenContainer />);
    expect(mockLast.sortOptions.map((x: any) => x.key)).toEqual(["recommended", "distance"]);
    expect(mockLast.places.map((p: any) => p.id)).toEqual([1, 2]);
    act(() => mockLast.onSort("distance"));
    expect(mockLast.sort).toBe("distance");
    expect(mockLast.places.map((p: any) => p.id)).toEqual([2, 1]);
  });

  it("거리순을 골랐어도 300km 넘게 멀면 추천순으로 보임", () => {
    mockMe = { latitude: 37.56, longitude: 126.97 }; // 서울
    mockPlacesState = { places: [place(1)], loading: false, error: null };
    render(<CategoryScreenContainer />);
    act(() => mockLast.onSort("distance"));
    expect(mockLast.sort).toBe("recommended");
  });

  it("추천순은 사진 있는 곳 먼저", () => {
    mockPlacesState = {
      places: [place(1), place(2, { thumbnail_url: "https://img.example.org/a.jpg" })],
      loading: false,
      error: null,
    };
    render(<CategoryScreenContainer />);
    expect(mockLast.places.map((p: any) => p.id)).toEqual([2, 1]);
  });

  it("지도를 조금 움직이면 다시 찾기 없음, 많이 움직이면 보임 → 누르면 그 영역으로 찾음", () => {
    render(<CategoryScreenContainer />);
    const r0 = mockLast.initialRegion;
    act(() => mockLast.onRegionChange({ ...r0, latitude: r0.latitude + r0.latitudeDelta * 0.1 }));
    expect(mockLast.showRedo).toBe(false);
    const moved = { ...r0, latitude: r0.latitude + r0.latitudeDelta * 0.5 };
    act(() => mockLast.onRegionChange(moved));
    expect(mockLast.showRedo).toBe(true);
    act(() => mockLast.onRedo());
    expect(mockLast.showRedo).toBe(false);
    const b = mockInBounds.mock.calls[mockInBounds.mock.calls.length - 1][0];
    expect(b.minLat).toBeCloseTo(moved.latitude - moved.latitudeDelta / 2);
    expect(mockLast.headline).toBe("이 지역 0곳");
  });

  it("많이 확대·축소해도 다시 찾기가 보임", () => {
    render(<CategoryScreenContainer />);
    const r0 = mockLast.initialRegion;
    act(() => mockLast.onRegionChange({ ...r0, latitudeDelta: r0.latitudeDelta * 2 }));
    expect(mockLast.showRedo).toBe(true);
    act(() => mockLast.onRegionChange({ ...r0, latitudeDelta: r0.latitudeDelta * 0.4 }));
    expect(mockLast.showRedo).toBe(true);
  });

  it("카드를 누르면 장소 상세로(placeId·source)", () => {
    render(<CategoryScreenContainer />);
    mockLast.onOpen(place(7, { source: "youtuber" }));
    expect(mockNavigate).toHaveBeenCalledWith("DetailScreen", { placeId: 7, source: "youtuber" });
  });

  it("뒤로", () => {
    render(<CategoryScreenContainer />);
    mockLast.onBack();
    expect(mockGoBack).toHaveBeenCalled();
  });

  it("내 일정 장소는 여행 날짜 순서로 'N일' — 좌표 없는 것·모르는 날은 뺌", () => {
    mockTrip = {
      tripDays: [
        { id: 20, date: "2027-01-02" },
        { id: 10, date: "2027-01-01" },
      ],
      schedules: [
        { id: 1, trip_day_id: 20, latitude: 35, longitude: 139 },
        { id: 2, trip_day_id: 10, latitude: 35.1, longitude: 139.1 },
        { id: 3, trip_day_id: 10, latitude: null, longitude: 139 },
        { id: 4, trip_day_id: 99, latitude: 35, longitude: 139 },
      ],
    };
    render(<CategoryScreenContainer />);
    expect(mockLast.myPlan).toEqual([
      { id: 1, latitude: 35, longitude: 139, day: 2 },
      { id: 2, latitude: 35.1, longitude: 139.1, day: 1 },
    ]);
  });
});

describe("CategoryScreen.container — 같은 화면에 새 params", () => {
  it("params가 바뀌면 칩·검색어를 새 값으로 맞춤", () => {
    const { rerender } = render(<CategoryScreenContainer />);
    act(() => mockLast.onChangeInput("스시"));
    mockParams = { categoryKey: "cafe", categoryLabel: "카페", initialQuery: "말차" };
    rerender(<CategoryScreenContainer />);
    expect(mockLast.cat).toBe("cafe");
    expect(mockLast.input).toBe("말차");
    expect(lastQuery()).toBe("말차");
    expect(mockLast.title).toBe("카페");
  });
});

describe("CategoryScreen.container — 이 영역에 0곳이면 일본 전체에서", () => {
  it("검색어가 있고 0곳이면 /places를 한 번 불러 첫 결과로 지도를 옮김", async () => {
    mockParams = { categoryKey: "restaurant", initialQuery: "이치란" };
    (global as any).fetch = jest.fn(async () => ({
      ok: true,
      json: async () => [{ id: 1, latitude: null, longitude: null }, { id: 2, latitude: 33.59, longitude: 130.4 }],
    }));
    render(<CategoryScreenContainer />);
    await act(async () => {});
    expect((global as any).fetch).toHaveBeenCalledTimes(1);
    const url = String((global as any).fetch.mock.calls[0][0]);
    expect(url).toContain("https://api.test/places?");
    expect(url).toContain("keyword=%EC%9D%B4%EC%B9%98%EB%9E%80");
    expect(url).toContain("category=restaurant");
    expect(mockLast.region).toMatchObject({ latitude: 33.59, longitude: 130.4, latitudeDelta: 0.05 });
  });

  it("검색어가 없거나 받는 중·오류면 부르지 않음", async () => {
    render(<CategoryScreenContainer />);
    await act(async () => {});
    expect((global as any).fetch).not.toHaveBeenCalled();
  });

  it("오류 중이면 부르지 않음", async () => {
    mockParams = { categoryKey: "restaurant", initialQuery: "라멘" };
    mockPlacesState = { places: [], loading: false, error: "x" };
    render(<CategoryScreenContainer />);
    await act(async () => {});
    expect((global as any).fetch).not.toHaveBeenCalled();
  });

  it("500 응답이면 지도를 그대로 둠(오류 없이)", async () => {
    mockParams = { categoryKey: "restaurant", initialQuery: "라멘" };
    (global as any).fetch = jest.fn(async () => ({ ok: false, status: 500, json: async () => ({}) }));
    render(<CategoryScreenContainer />);
    const before = mockLast.region;
    await act(async () => {});
    expect((global as any).fetch).toHaveBeenCalledTimes(1);
    expect(mockLast.region).toEqual(before);
  });

  it("네트워크 실패도 조용히 넘어감", async () => {
    mockParams = { categoryKey: "restaurant", initialQuery: "라멘" };
    (global as any).fetch = jest.fn(async () => {
      throw new Error("offline");
    });
    render(<CategoryScreenContainer />);
    await act(async () => {});
    expect(mockLast).not.toBeNull();
  });

  it("칩이 전체('')면 category 없이 부름", async () => {
    mockParams = { categoryKey: "", initialQuery: "라멘" };
    render(<CategoryScreenContainer />);
    await act(async () => {});
    expect(String((global as any).fetch.mock.calls[0][0])).not.toContain("category=");
  });
});
