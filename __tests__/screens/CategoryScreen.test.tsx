// 둘러보기 카테고리(지도 + 목록 시트) — view(받는 중·실패·다시 시도·빈 목록·카드 누름)와 데이터 훅 usePlacesInBounds
// (fetch 목: 401·500이면 error, retry로 다시 받으면 장소). container는 지도·위치·여행 훅이 많아 훅 단위로 봄.
// 2026-12-24 오토파일럿, 공통 목(지도 포함)은 jest.setup.tsx
import React, { createRef } from "react";
import { render, screen, fireEvent, renderHook, waitFor, act } from "@testing-library/react-native";
import type MapView from "react-native-maps";
import CategoryScreenView from "@/screens/search/CategoryScreen.view";
import { usePlacesInBounds, keyOf, type Bounds } from "@/screens/search/hooks/usePlacesInBounds";
import type { Place } from "@/screens/search/hooks/usePlaces";
import { PLACE_SORTS, canSortByDistance, sortPlaces, type PlaceSort } from "@/domain/placeSort";

jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ goBack: jest.fn() }) }));
// 카드의 저장 버튼(SaveButton)이 즐겨찾기·토스트를 씀
jest.mock("@/contexts/FavoritesContext", () => ({ useFavorites: () => ({ isFavorite: () => false, toggleFavorite: jest.fn() }) }));
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: jest.fn() }) }));
// 유튜버 추천은 Supabase 직접 조회 — 이 테스트는 우리 서버 /places만 봄
jest.mock("@/screens/search/hooks/usePlaces", () => ({ fetchYoutuberPlaces: () => Promise.resolve([]) }));
// 로그인 상태 — 테스트마다 바꿈(null = 비로그인). 둘러보기 장소 요청에 토큰·사용자별 캐시 키(placeViewer.ts)
let mockAuth: { user: { id: string } | null; accessToken: string | null } | null = null;
jest.mock("@/contexts/AuthContext", () => ({ useOptionalAuth: () => mockAuth }));

const region = { latitude: 35.68, longitude: 139.76, latitudeDelta: 0.1, longitudeDelta: 0.1 };
const viewBase = {
  mapRef: createRef<MapView>(),
  initialRegion: region,
  region,
  places: [] as Place[],
  loading: false,
  error: false,
  onRetry: jest.fn(),
  me: null as { latitude: number; longitude: number } | null,
  cat: "attraction",
  input: "",
  autoFocus: false,
  paramsKey: "attraction||Tokyo",
  openSearch: false,
  headline: "",
  title: "관광",
  showRedo: false,
  selected: null,
  onBack: jest.fn(),
  onChangeInput: jest.fn(),
  onSubmit: jest.fn(),
  onSelectCat: jest.fn(),
  onRegionChange: jest.fn(),
  onRedo: jest.fn(),
  onSelect: jest.fn(),
  onOpen: jest.fn(),
  sort: "recommended" as PlaceSort,
  sortOptions: PLACE_SORTS,
  onSort: jest.fn(),
};

// 시트는 화면 높이를 잰 뒤(onLayout)에만 그림 — 테스트에선 높이를 직접 넣음
const renderView = (over: Partial<typeof viewBase> = {}) => {
  const r = render(<CategoryScreenView {...viewBase} {...over} />);
  fireEvent(screen.root, "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 800 } } });
  return r;
};

beforeEach(() => jest.clearAllMocks());

describe("CategoryScreenView", () => {
  test("처음 받는 중이면 로딩 표시만, 빈 문구·실패 문구 없음", () => {
    renderView({ loading: true });
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    expect(screen.queryByText("이 지역엔 찾는 곳이 없어요")).toBeNull();
    expect(screen.queryByText("불러오지 못했어요")).toBeNull();
  });

  test("실패면 빈 화면과 다른 안내 + '다시 시도'가 onRetry", () => {
    renderView({ error: true });
    expect(screen.getByText("불러오지 못했어요")).toBeTruthy();
    expect(screen.queryByText("이 지역엔 찾는 곳이 없어요")).toBeNull();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(viewBase.onRetry).toHaveBeenCalledTimes(1);
  });

  // 사용자 #284 정보 밀도: 카드에 별점·리뷰 수·거리·딱지가 있는 값만 보임
  test("카드 메타: ★별점 (리뷰 수) · 거리, 딱지는 배지가 있을 때만", () => {
    const places = [
      { id: 1, name: "a", name_ko: "가게", address: "", category: "restaurant", thumbnail_url: "", avg_rating: 4.25, review_count: 12345, latitude: 35.6827, longitude: 139.76, badges: ["YOUTUBER_PICK", "HOT"] },
      { id: 2, name: "b", name_ko: "절", address: "", category: "attraction", thumbnail_url: "", avg_rating: null, review_count: 0, latitude: null, longitude: null },
    ] as Place[];
    renderView({ places, me: { latitude: 35.68, longitude: 139.76 } });
    expect(screen.getByText(/★4\.3 \(1\.2만\)/)).toBeTruthy();
    expect(screen.getByText(/· 300m/)).toBeTruthy();
    expect(screen.getByText("유튜버 PICK")).toBeTruthy();
    expect(screen.getByText("인기")).toBeTruthy();
    expect(screen.getByText("절")).toBeTruthy();
  });

  test("받았는데 0곳이면 '이 지역엔 찾는 곳이 없어요'", () => {
    renderView();
    expect(screen.getByText("이 지역엔 찾는 곳이 없어요")).toBeTruthy();
  });

  test("장소 카드를 그리고 누르면 onOpen", () => {
    const p: Place = { id: 1, name: "Tokyo Tower", name_ko: "도쿄 타워", address: "", category: "attraction", thumbnail_url: "", latitude: 35.6586, longitude: 139.7454 };
    renderView({ places: [p] });
    fireEvent.press(screen.getByLabelText("도쿄 타워"));
    expect(viewBase.onOpen).toHaveBeenCalledWith(p);
  });
});

describe("정렬 칩", () => {
  test("칩 줄 맨 앞에 '추천순', 누르면 시트에서 고르고 onSort", () => {
    renderView();
    fireEvent.press(screen.getByLabelText("정렬 추천순, 바꾸기"));
    expect(screen.getByText("정렬")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("거리순"));
    expect(viewBase.onSort).toHaveBeenCalledWith("distance");
  });

  test("고른 정렬이 칩 이름으로, 고를 수 있는 것만 시트에", () => {
    renderView({ sort: "distance", sortOptions: PLACE_SORTS.filter((x) => x.key === "recommended") });
    fireEvent.press(screen.getByLabelText("정렬 거리순, 바꾸기"));
    expect(screen.getByLabelText("추천순")).toBeTruthy();
    expect(screen.queryByLabelText("거리순")).toBeNull();
  });
});

describe("sortPlaces / canSortByDistance", () => {
  const me = { latitude: 35.68, longitude: 139.76 };
  const far = { id: 1, latitude: 35.9, longitude: 139.9 };
  const near = { id: 2, latitude: 35.681, longitude: 139.761 };
  const noPos = { id: 3, latitude: null, longitude: null };
  test("추천순·내 위치 없음은 서버 순서 그대로, 거리순은 가까운 순 + 좌표 없는 곳 맨 뒤", () => {
    const list = [noPos, far, near];
    expect(sortPlaces(list, "recommended", me)).toBe(list);
    expect(sortPlaces(list, "distance", null)).toBe(list);
    expect(sortPlaces(list, "distance", me).map((x) => x.id)).toEqual([2, 1, 3]);
  });
  test("내 위치가 없거나 모든 곳이 300km 넘게 멀면 거리순을 안 보여 줌", () => {
    expect(canSortByDistance([near], null)).toBe(false);
    expect(canSortByDistance([near], { latitude: 37.56, longitude: 126.97 })).toBe(false); // 서울
    expect(canSortByDistance([noPos, near], me)).toBe(true);
  });
});

describe("usePlacesInBounds (fetch 목)", () => {
  const json = (status: number, body: unknown) =>
    Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
  let fetchMock: jest.Mock;
  beforeEach(() => {
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  // 성공 결과는 모듈 캐시(5분)에 남아서 테스트마다 다른 영역을 씀
  const box = (n: number): Bounds => ({ minLat: 35 + n, maxLat: 35.1 + n, minLng: 139, maxLng: 139.1 });

  test.each([[401, 0], [500, 1]])("서버가 %i이면 error, retry로 다시 받으면 장소가 들어옴", async (status, n) => {
    const b = box(n);
    fetchMock.mockImplementation(() => json(status, { error: "x" }));
    const { result } = renderHook(() => usePlacesInBounds(b, "attraction", ""));
    await waitFor(() => expect(result.current.error).toBe(true));
    expect(result.current.loading).toBe(false);
    expect(result.current.places).toEqual([]);
    expect(String(fetchMock.mock.calls[0][0])).toContain("https://api.test/places?");
    expect(String(fetchMock.mock.calls[0][0])).toContain("category=attraction");

    const p = { id: 7, name: "A", address: "", category: "attraction", thumbnail_url: "", latitude: b.minLat + 0.05, longitude: 139.05 };
    fetchMock.mockImplementation(() => json(200, [p]));
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.places).toHaveLength(1));
    expect(result.current.error).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  // ranking.md 사절 0번 작업 — 토큰이 없어 서버의 관심사 개인 항이 둘러보기 지도에선 늘 꺼져 있었음
  const headersOf = (call: unknown[]) => ((call[1] ?? {}) as RequestInit).headers as Record<string, string> | undefined;
  const okPlace = (b: Bounds) => [{ id: 1, name: "A", address: "", category: "attraction", thumbnail_url: "", latitude: b.minLat + 0.05, longitude: 139.05 }];

  test("로그인했으면 /places에 Bearer 토큰을 붙임", async () => {
    mockAuth = { user: { id: "u1" }, accessToken: "tok-1" };
    const b = box(10);
    fetchMock.mockImplementation(() => json(200, okPlace(b)));
    const { result } = renderHook(() => usePlacesInBounds(b, "attraction", ""));
    await waitFor(() => expect(result.current.places).toHaveLength(1));
    expect(headersOf(fetchMock.mock.calls[0])?.Authorization).toBe("Bearer tok-1");
    mockAuth = null;
  });

  test("비로그인이면 Authorization 없이 보냄", async () => {
    mockAuth = null;
    const b = box(11);
    fetchMock.mockImplementation(() => json(200, okPlace(b)));
    const { result } = renderHook(() => usePlacesInBounds(b, "attraction", ""));
    await waitFor(() => expect(result.current.places).toHaveLength(1));
    expect(headersOf(fetchMock.mock.calls[0])?.Authorization).toBeUndefined();
  });

  test("캐시 키가 사용자별 — 같은 영역이라도 다른 사람은 캐시를 안 쓰고 새로 받음", async () => {
    const b = box(12);
    expect(keyOf(b, "attraction", "", "u1")).not.toBe(keyOf(b, "attraction", "", "u2"));
    expect(keyOf(b, "attraction", "")).toBe(keyOf(b, "attraction", "", "anon"));
    fetchMock.mockImplementation(() => json(200, okPlace(b)));
    mockAuth = { user: { id: "u1" }, accessToken: "tok-1" };
    const first = renderHook(() => usePlacesInBounds(b, "attraction", ""));
    await waitFor(() => expect(first.result.current.places).toHaveLength(1));
    first.unmount();
    mockAuth = { user: { id: "u2" }, accessToken: "tok-2" };
    const second = renderHook(() => usePlacesInBounds(b, "attraction", ""));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(headersOf(fetchMock.mock.calls[1])?.Authorization).toBe("Bearer tok-2");
    await waitFor(() => expect(second.result.current.places).toHaveLength(1));
    // 같은 사람(u2)이 다시 열면 캐시를 씀 — 요청이 늘지 않음
    second.unmount();
    renderHook(() => usePlacesInBounds(b, "attraction", ""));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    mockAuth = null;
  });
});
