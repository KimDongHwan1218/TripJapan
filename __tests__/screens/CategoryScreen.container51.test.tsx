// 둘러보기 카테고리 container 51차 — 기존 테스트가 안 본 갈래: 검색어 속 도시 이름의 부분 일치, 넓게 찾기 한 번만·칩 바꾸면 다시,
// 비배열 응답, 머리글(검색어+받는 중/실패), 다시 찾기 뒤 지역 이름, params가 바뀌면 고른 핀 풀림.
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

const fetchMock = () => (global as any).fetch as jest.Mock;
const submit = (text: string) => {
  act(() => mockLast.onChangeInput(text));
  act(() => mockLast.onSubmit());
};

describe("CategoryScreen.container 51 — 검색어 속 도시 이름", () => {
  it("도시 이름이 가운데 있어도 빼고 남은 말 사이 공백을 하나로", () => {
    render(<CategoryScreenContainer />);
    submit("맛있는  교토   말차");
    expect(lastQuery()).toBe("맛있는 말차");
    expect(mockLast.region).toEqual(categoryStartRegion("Kyoto"));
  });

  it("일본어 도시 이름(大阪)도 알아들음", () => {
    render(<CategoryScreenContainer />);
    submit("大阪 たこ焼き");
    expect(lastQuery()).toBe("たこ焼き");
    expect(mockLast.region).toEqual(categoryStartRegion("Osaka"));
  });

  it("도시 이름이 둘이면 CITY_META 앞쪽(도쿄)만 빼고 나머지는 검색어에 남음", () => {
    render(<CategoryScreenContainer />);
    submit("오사카 도쿄");
    expect(mockLast.region).toEqual(categoryStartRegion("Tokyo"));
    expect(lastQuery()).toBe("오사카");
  });

  it("현재 동작 고정: 낱말 속 부분 일치도 도시로 봄 — '우리나라 음식'은 나라(Nara)로 옮기고 '우리 음식'으로 찾음", () => {
    render(<CategoryScreenContainer />);
    submit("우리나라 음식");
    expect(mockLast.region).toEqual(categoryStartRegion("Nara"));
    expect(lastQuery()).toBe("우리 음식");
  });

  it("공백만 입력하고 엔터면 검색어가 빈 문자열(지도는 그대로)", () => {
    render(<CategoryScreenContainer />);
    const before = mockLast.region;
    submit("   ");
    expect(lastQuery()).toBe("");
    expect(mockLast.region).toEqual(before);
  });
});

describe("CategoryScreen.container 51 — 머리글", () => {
  it("검색어가 있고 받는 중이면 \"'검색어' 찾는 중\"", () => {
    mockParams = { categoryKey: "restaurant", initialQuery: "라멘" };
    mockPlacesState = { places: [], loading: true, error: null };
    render(<CategoryScreenContainer />);
    expect(mockLast.headline).toBe("'라멘' 찾는 중");
  });

  it("검색어가 있고 실패면 개수 없이 \"'검색어'\"만(끝 공백 잘림)", () => {
    mockParams = { categoryKey: "restaurant", initialQuery: "라멘" };
    mockPlacesState = { places: [], loading: false, error: "x" };
    render(<CategoryScreenContainer />);
    expect(mockLast.headline).toBe("'라멘'");
  });

  it("핀이 이미 있으면 받는 중이어도 개수를 보여 줌", () => {
    mockPlacesState = { places: [place(1)], loading: true, error: null };
    render(<CategoryScreenContainer />);
    expect(mockLast.headline).toBe("도쿄 1곳");
    expect(mockLast.loading).toBe(true);
  });
});

describe("CategoryScreen.container 51 — 넓게 다시 찾기", () => {
  it("같은 칩·검색어로는 한 번만 부르고, 칩을 바꾸면 그 칩으로 한 번 더", async () => {
    mockParams = { categoryKey: "restaurant", initialQuery: "라멘" };
    const { rerender } = render(<CategoryScreenContainer />);
    await act(async () => {});
    expect(fetchMock()).toHaveBeenCalledTimes(1);
    rerender(<CategoryScreenContainer />);
    await act(async () => {});
    expect(fetchMock()).toHaveBeenCalledTimes(1);
    act(() => mockLast.onSelectCat("cafe"));
    await act(async () => {});
    expect(fetchMock()).toHaveBeenCalledTimes(2);
    expect(String(fetchMock().mock.calls[1][0])).toContain("category=cafe");
  });

  it("limit=30으로 부름", async () => {
    mockParams = { categoryKey: "restaurant", initialQuery: "라멘" };
    render(<CategoryScreenContainer />);
    await act(async () => {});
    expect(String(fetchMock().mock.calls[0][0])).toContain("limit=30");
  });

  it("응답이 배열이 아니면 지도를 옮기지 않음", async () => {
    mockParams = { categoryKey: "restaurant", initialQuery: "라멘" };
    (global as any).fetch = jest.fn(async () => ({ ok: true, json: async () => ({ items: [{ latitude: 1, longitude: 2 }] }) }));
    render(<CategoryScreenContainer />);
    const before = mockLast.region;
    await act(async () => {});
    expect(mockLast.region).toEqual(before);
  });

  it("좌표 있는 결과가 하나도 없으면 지도를 옮기지 않음", async () => {
    mockParams = { categoryKey: "restaurant", initialQuery: "라멘" };
    (global as any).fetch = jest.fn(async () => ({ ok: true, json: async () => [{ id: 1, latitude: 35, longitude: null }] }));
    render(<CategoryScreenContainer />);
    const before = mockLast.region;
    await act(async () => {});
    expect(mockLast.region).toEqual(before);
  });

  it("결과로 옮긴 뒤엔 머리글 지역 이름이 '이 지역'(검색어를 지우면 보임)", async () => {
    mockParams = { categoryKey: "restaurant", initialQuery: "이치란" };
    (global as any).fetch = jest.fn(async () => ({ ok: true, json: async () => [{ id: 2, latitude: 33.59, longitude: 130.4 }] }));
    render(<CategoryScreenContainer />);
    await act(async () => {});
    submit("");
    expect(lastQuery()).toBe("");
    expect(mockLast.headline).toBe("이 지역 0곳");
  });
});

describe("CategoryScreen.container 51 — 고른 핀·params", () => {
  it("다시 찾기를 누르면 고른 핀이 풀림", () => {
    render(<CategoryScreenContainer />);
    act(() => mockLast.onSelect("3"));
    act(() => mockLast.onRedo());
    expect(mockLast.selected).toBeNull();
  });

  it("params(도시)가 바뀌면 고른 핀이 풀리고 지도가 새 도시 시작 영역", () => {
    const { rerender } = render(<CategoryScreenContainer />);
    act(() => mockLast.onSelect("3"));
    mockParams = { categoryKey: "restaurant", categoryLabel: "맛집", region: "Fukuoka" };
    rerender(<CategoryScreenContainer />);
    expect(mockLast.selected).toBeNull();
    expect(mockLast.region).toEqual(categoryStartRegion("Fukuoka"));
    expect(mockLast.paramsKey).toBe("restaurant||Fukuoka");
  });

  it("params가 그대로면 다시 그려도 입력한 검색어를 지우지 않음", () => {
    const { rerender } = render(<CategoryScreenContainer />);
    act(() => mockLast.onChangeInput("스시"));
    rerender(<CategoryScreenContainer />);
    expect(mockLast.input).toBe("스시");
  });
});
