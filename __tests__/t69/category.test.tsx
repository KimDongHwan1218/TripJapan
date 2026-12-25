// 69차: 둘러보기 카테고리 지도 컨테이너(CategoryScreen.container) — view는 가짜로 두고 넘기는 props만 본다.
// 로딩·빈·오류(시트 머리 개수), 검색어 안 도시 이름, 한 글자 검색, 0곳이면 일본 전체 재검색, 정렬 칩, 같은 화면 params 변경 위주.
// 코드 동작은 바꾸지 않음.
import React from "react";
import { render, act } from "@testing-library/react-native";

const mockNav: any = { navigate: jest.fn(), goBack: jest.fn() };
let mockParams: any = {};
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockParams }),
}));
jest.mock("react-native-maps", () => ({ __esModule: true, default: () => null }));
jest.mock("@/config/env", () => ({ ENV: { API_BASE_URL: "http://api" } }));
jest.mock("@/contexts/TripContext", () => ({ useTrip: jest.fn() }));
jest.mock("@/hooks/useExploreCity", () => ({ useExploreCity: jest.fn() }));
jest.mock("@/hooks/useMyLocation", () => ({ useMyLocation: jest.fn() }));
jest.mock("@/hooks/useHotpepperPhotos", () => ({
  ...jest.requireActual("@/hooks/useHotpepperPhotos"),
  useHotpepperPhotos: (l: any[]) => l,
}));
jest.mock("@/screens/search/hooks/usePlacesInBounds", () => ({
  ...jest.requireActual("@/screens/search/hooks/usePlacesInBounds"),
  usePlacesInBounds: jest.fn(),
}));

let mockViewProps: any = null;
jest.mock("@/screens/search/CategoryScreen.view", () => ({
  __esModule: true,
  default: (p: any) => {
    mockViewProps = p;
    return null;
  },
  CATS: [
    { key: "attraction", label: "관광" },
    { key: "restaurant", label: "맛집" },
    { key: "cafe", label: "카페" },
    { key: "shopping", label: "쇼핑" },
  ],
}));

import { useTrip } from "@/contexts/TripContext";
import { useExploreCity } from "@/hooks/useExploreCity";
import { useMyLocation } from "@/hooks/useMyLocation";
import { usePlacesInBounds, categoryStartRegion, toBounds } from "@/screens/search/hooks/usePlacesInBounds";
import CategoryContainer from "@/screens/search/CategoryScreen.container";

const mTrip = useTrip as jest.Mock;
const mCity = useExploreCity as jest.Mock;
const mMe = useMyLocation as jest.Mock;
const mPlaces = usePlacesInBounds as jest.Mock;

let placesState: any;
let retry: jest.Mock;
const fetchMock = jest.fn();

beforeEach(() => {
  jest.useFakeTimers();
  mockViewProps = null;
  mockParams = { categoryKey: "restaurant", categoryLabel: "맛집" };
  mockNav.navigate.mockReset();
  mockNav.goBack.mockReset();
  mTrip.mockReturnValue({ tripDays: [], schedules: [] });
  mCity.mockReturnValue({ city: "Tokyo" });
  mMe.mockReturnValue(null);
  retry = jest.fn();
  placesState = { places: [], loading: false, error: null, retry };
  mPlaces.mockImplementation(() => placesState);
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve([]) });
  (global as any).fetch = fetchMock;
});
afterEach(() => {
  jest.useRealTimers();
});

const P = (id: number, o: any = {}) => ({ id, name: `p${id}`, latitude: 35.68, longitude: 139.76, thumbnail_url: null, ...o });
const lastQuery = () => mPlaces.mock.calls.at(-1)[2];
const lastCat = () => mPlaces.mock.calls.at(-1)[1];

describe("시트 머리(headline)·제목", () => {
  it("받는 중이고 핀이 없으면 '도쿄 찾는 중'", () => {
    placesState = { ...placesState, loading: true };
    render(<CategoryContainer />);
    expect(mockViewProps.headline).toBe("도쿄 찾는 중");
  });

  it("실패이고 핀이 없으면 개수 없이 '도쿄'", () => {
    placesState = { ...placesState, error: "x" };
    render(<CategoryContainer />);
    expect(mockViewProps.headline).toBe("도쿄");
    mockViewProps.onRetry();
    expect(retry).toHaveBeenCalled();
  });

  it("빈 결과면 '도쿄 0곳'", () => {
    render(<CategoryContainer />);
    expect(mockViewProps.headline).toBe("도쿄 0곳");
  });

  it("받는 중이어도 핀이 이미 있으면 개수", () => {
    placesState = { ...placesState, loading: true, places: [P(1), P(2)] };
    render(<CategoryContainer />);
    expect(mockViewProps.headline).toBe("도쿄 2곳");
  });

  it("들어온 region이 도시면 그 도시, 아니면 둘러보기 도시", () => {
    mockParams = { ...mockParams, region: "Osaka" };
    const r = render(<CategoryContainer />);
    expect(mockViewProps.headline).toBe("오사카 0곳");
    expect(mockViewProps.initialRegion).toEqual(categoryStartRegion("Osaka"));
    r.unmount();
    mockParams = { ...mockParams, region: "Atlantis" };
    mCity.mockReturnValue({ city: "Kyoto" });
    render(<CategoryContainer />);
    expect(mockViewProps.headline).toBe("교토 0곳");
  });

  it("제목은 categoryLabel 우선, 없으면 CATS 라벨, 그것도 없으면 '둘러보기'", () => {
    mockParams = { categoryKey: "attraction", categoryLabel: "도쿄" };
    const r = render(<CategoryContainer />);
    expect(mockViewProps.title).toBe("도쿄");
    r.unmount();
    mockParams = { categoryKey: "cafe" };
    const r2 = render(<CategoryContainer />);
    expect(mockViewProps.title).toBe("카페");
    r2.unmount();
    mockParams = { categoryKey: "" };
    render(<CategoryContainer />);
    expect(mockViewProps.title).toBe("둘러보기");
  });

});

describe("검색어", () => {
  it("입력 후 350ms 지나야 검색어가 바뀜", () => {
    render(<CategoryContainer />);
    act(() => mockViewProps.onChangeInput("스시"));
    act(() => jest.advanceTimersByTime(349));
    expect(lastQuery()).toBe("");
    act(() => jest.advanceTimersByTime(1));
    expect(lastQuery()).toBe("스시");
  });

  it("한 글자는 자동 검색하지 않음(이전 검색어 유지)", () => {
    render(<CategoryContainer />);
    act(() => mockViewProps.onChangeInput("스시"));
    act(() => jest.advanceTimersByTime(400));
    act(() => mockViewProps.onChangeInput("스"));
    act(() => jest.advanceTimersByTime(1000));
    expect(lastQuery()).toBe("스시");
  });

  it("제출하면 한 글자도 바로 검색", () => {
    render(<CategoryContainer />);
    act(() => mockViewProps.onChangeInput("스"));
    act(() => mockViewProps.onSubmit());
    expect(lastQuery()).toBe("스");
  });

  it("도시 이름이 들어 있으면 지도를 그 도시로 옮기고 나머지 말로 검색", () => {
    render(<CategoryContainer />);
    act(() => mockViewProps.onChangeInput("오사카 라멘"));
    act(() => jest.advanceTimersByTime(400));
    expect(lastQuery()).toBe("라멘");
    expect(mockViewProps.region).toEqual(categoryStartRegion("Osaka"));
    expect(mPlaces.mock.calls.at(-1)[0]).toEqual(toBounds(categoryStartRegion("Osaka")));
    expect(mockViewProps.headline).toBe("'라멘' 0곳");
  });

  it("영어·일본어 도시 이름도(대소문자 무시)", () => {
    render(<CategoryContainer />);
    act(() => mockViewProps.onChangeInput("KYOTO matcha"));
    act(() => jest.advanceTimersByTime(400));
    expect(lastQuery()).toBe("matcha");
    expect(mockViewProps.region).toEqual(categoryStartRegion("Kyoto"));
    act(() => mockViewProps.onChangeInput("京都"));
    act(() => jest.advanceTimersByTime(400));
    expect(lastQuery()).toBe("");
  });

  it("도시 이름만 검색하면 검색어는 비고 머리는 그 도시 이름", () => {
    render(<CategoryContainer />);
    act(() => mockViewProps.onChangeInput("삿포로"));
    act(() => jest.advanceTimersByTime(400));
    expect(lastQuery()).toBe("");
    expect(mockViewProps.headline).toBe("삿포로 0곳");
  });

  it("의심점 기록: '우리나라' 같은 낱말 안의 '나라'도 나라(Nara)로 옮김", () => {
    render(<CategoryContainer />);
    act(() => mockViewProps.onChangeInput("우리나라 라멘"));
    act(() => jest.advanceTimersByTime(400));
    expect(mockViewProps.region).toEqual(categoryStartRegion("Nara"));
    expect(lastQuery()).toBe("우리 라멘");
  });
});

describe("0곳이면 일본 전체 재검색", () => {
  it("검색어가 있고 0곳이면 /places?keyword&category로 한 번 찾고 첫 좌표로 옮김", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve([{ id: 1, latitude: null, longitude: null }, { id: 2, latitude: 34, longitude: 135 }]) });
    render(<CategoryContainer />);
    act(() => mockViewProps.onChangeInput("타코야키"));
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    await act(async () => {});
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.searchParams.get("keyword")).toBe("타코야키");
    expect(url.searchParams.get("category")).toBe("restaurant");
    expect(url.searchParams.get("limit")).toBe("30");
    expect(mockViewProps.region).toEqual({ latitude: 34, longitude: 135, latitudeDelta: 0.05, longitudeDelta: 0.05 });
    expect(mockViewProps.headline).toBe("'타코야키' 0곳");
  });

  it("검색어 없음·받는 중·오류·결과 있음이면 재검색 안 함", async () => {
    render(<CategoryContainer />);
    await act(async () => {});
    expect(fetchMock).not.toHaveBeenCalled();
    for (const s of [{ loading: true }, { error: "x" }, { places: [P(1)] }]) {
      placesState = { places: [], loading: false, error: null, retry, ...s };
      mockParams = { categoryKey: "cafe", initialQuery: `q${JSON.stringify(s).length}` };
      const r = render(<CategoryContainer />);
      await act(async () => {});
      r.unmount();
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("카테고리 칩이 꺼져 있으면 category 없이 찾음", async () => {
    render(<CategoryContainer />);
    act(() => mockViewProps.onSelectCat("restaurant")); // 같은 칩 다시 → 끔
    expect(lastCat()).toBe("");
    act(() => mockViewProps.onSubmit());
    act(() => mockViewProps.onChangeInput("온천"));
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    expect(new URL(fetchMock.mock.calls[0][0]).searchParams.has("category")).toBe(false);
  });

  it("응답 실패·배열 아님·네트워크 오류면 지도 그대로", async () => {
    for (const res of [() => Promise.resolve({ ok: false }), () => Promise.resolve({ ok: true, json: () => Promise.resolve({ x: 1 }) }), () => Promise.reject(new Error("net"))]) {
      fetchMock.mockImplementationOnce(res);
      mockParams = { categoryKey: "cafe", initialQuery: "커피" };
      const r = render(<CategoryContainer />);
      const start = mockViewProps.region;
      await act(async () => {});
      await act(async () => {});
      expect(mockViewProps.region).toBe(start);
      r.unmount();
    }
  });
});

describe("지도 이동·다시 찾기·선택", () => {
  it("조금 움직이면 다시 찾기 없음, 30% 넘게 움직이면 보임", () => {
    render(<CategoryContainer />);
    const r0 = mockViewProps.initialRegion;
    expect(mockViewProps.showRedo).toBe(false);
    act(() => mockViewProps.onRegionChange({ ...r0, latitude: r0.latitude + r0.latitudeDelta * 0.29 }));
    expect(mockViewProps.showRedo).toBe(false);
    act(() => mockViewProps.onRegionChange({ ...r0, longitude: r0.longitude + r0.longitudeDelta * 0.31 }));
    expect(mockViewProps.showRedo).toBe(true);
  });

  it("1.6배 넘게 축소·0.5배 미만 확대도 다시 찾기", () => {
    render(<CategoryContainer />);
    const r0 = mockViewProps.initialRegion;
    act(() => mockViewProps.onRegionChange({ ...r0, latitudeDelta: r0.latitudeDelta * 1.7 }));
    expect(mockViewProps.showRedo).toBe(true);
    act(() => mockViewProps.onRegionChange({ ...r0, latitudeDelta: r0.latitudeDelta * 0.4 }));
    expect(mockViewProps.showRedo).toBe(true);
    act(() => mockViewProps.onRegionChange({ ...r0, latitudeDelta: r0.latitudeDelta * 1.5 }));
    expect(mockViewProps.showRedo).toBe(false);
  });

  it("다시 찾기 → 지금 영역으로 bounds, 머리는 '이 지역', 선택 해제", () => {
    render(<CategoryContainer />);
    const r0 = mockViewProps.initialRegion;
    const moved = { ...r0, latitude: r0.latitude + 1 };
    act(() => mockViewProps.onSelect("p1"));
    expect(mockViewProps.selected).toBe("p1");
    act(() => mockViewProps.onRegionChange(moved));
    act(() => mockViewProps.onRedo());
    expect(mPlaces.mock.calls.at(-1)[0]).toEqual(toBounds(moved));
    expect(mockViewProps.headline).toBe("이 지역 0곳");
    expect(mockViewProps.showRedo).toBe(false);
    expect(mockViewProps.selected).toBeNull();
  });

  it("칩: 다른 칩은 그 카테고리, 같은 칩은 끔(전체)", () => {
    render(<CategoryContainer />);
    expect(lastCat()).toBe("restaurant");
    act(() => mockViewProps.onSelectCat("cafe"));
    expect(lastCat()).toBe("cafe");
    expect(mockViewProps.cat).toBe("cafe");
    act(() => mockViewProps.onSelectCat("cafe"));
    expect(lastCat()).toBe("");
  });

});

describe("내 일정 딱지·정렬", () => {
  it("일차는 날짜 순서, 좌표 없거나 다른 여행 날의 일정은 뺌", () => {
    mTrip.mockReturnValue({
      tripDays: [
        { id: 2, date: "2027-01-02" },
        { id: 1, date: "2027-01-01" },
      ],
      schedules: [
        { id: 10, trip_day_id: 2, latitude: 35, longitude: 139 },
        { id: 11, trip_day_id: 1, latitude: 34, longitude: 135 },
        { id: 12, trip_day_id: 1, latitude: null, longitude: 135 },
        { id: 13, trip_day_id: 99, latitude: 34, longitude: 135 },
      ],
    });
    render(<CategoryContainer />);
    expect(mockViewProps.myPlan).toEqual([
      { id: 10, latitude: 35, longitude: 139, day: 2 },
      { id: 11, latitude: 34, longitude: 135, day: 1 },
    ]);
  });

  it("사진 있는 곳이 먼저(추천순)", () => {
    placesState = { ...placesState, places: [P(1), P(2, { thumbnail_url: "https://x/a.jpg" })] };
    render(<CategoryContainer />);
    expect(mockViewProps.places.map((p: any) => p.id)).toEqual([2, 1]);
    expect(mockViewProps.sort).toBe("recommended");
  });

  it("내 위치가 없으면 거리순 칩 없음", () => {
    placesState = { ...placesState, places: [P(1)] };
    render(<CategoryContainer />);
    expect(mockViewProps.sortOptions.map((x: any) => x.key)).toEqual(["recommended"]);
  });

  it("가까우면 거리순 고를 수 있고 가까운 순으로", () => {
    mMe.mockReturnValue({ latitude: 35.68, longitude: 139.76 });
    placesState = { ...placesState, places: [P(1, { latitude: 35.8 }), P(2, { latitude: 35.681 })] };
    render(<CategoryContainer />);
    expect(mockViewProps.sortOptions.map((x: any) => x.key)).toEqual(["recommended", "distance"]);
    act(() => mockViewProps.onSort("distance"));
    expect(mockViewProps.sort).toBe("distance");
    expect(mockViewProps.places.map((p: any) => p.id)).toEqual([2, 1]);
  });

  it("거리순을 고른 뒤 목록이 멀어지면 추천순으로 보임", () => {
    mMe.mockReturnValue({ latitude: 35.68, longitude: 139.76 });
    placesState = { ...placesState, places: [P(1, { latitude: 35.8 }), P(2, { latitude: 35.681 })] };
    const r = render(<CategoryContainer />);
    act(() => mockViewProps.onSort("distance"));
    mMe.mockReturnValue({ latitude: 37.56, longitude: 126.97 });
    r.rerender(<CategoryContainer />);
    expect(mockViewProps.sort).toBe("recommended");
    expect(mockViewProps.places.map((p: any) => p.id)).toEqual([1, 2]);
  });
});

describe("같은 화면에 params만 바뀔 때", () => {
  it("카테고리·검색어가 바뀌면 칩·입력·검색어·영역을 새 값으로", () => {
    const r = render(<CategoryContainer />);
    act(() => mockViewProps.onSelect("p1"));
    act(() => mockViewProps.onRegionChange({ ...mockViewProps.initialRegion, latitude: 0 }));
    mockParams = { categoryKey: "cafe", categoryLabel: "카페", initialQuery: "말차" };
    r.rerender(<CategoryContainer />);
    expect(mockViewProps.cat).toBe("cafe");
    expect(mockViewProps.input).toBe("말차");
    expect(lastQuery()).toBe("말차");
    expect(mockViewProps.region).toEqual(mockViewProps.initialRegion);
    expect(mockViewProps.selected).toBeNull();
    expect(mockViewProps.title).toBe("카페");
    expect(mockViewProps.paramsKey).toBe("cafe|말차|");
  });

});
