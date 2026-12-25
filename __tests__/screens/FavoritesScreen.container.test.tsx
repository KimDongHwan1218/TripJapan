// 저장한 곳 container 직접 테스트(36차) — view는 props만 받아 두는 가짜로 바꾸고, 상태(loading·error·empty·ready) 판정,
// 도시 칩(내 여행 도시 먼저·많은 순·그 밖의 지역 끝·한 도시면 숨김), 종류 칩(표 순서 + 애니성지), 거르기·애니성지 뒤로,
// 고른 칩이 사라지면 '전체'로, 카드 sub·사진 주소, 지도 보기·뒤로(폰 뒤로 포함)·returnTo를 본다.
// 진짜 FavoritesProvider + fetch(401·500)로 그리는 테스트는 FavoritesScreen.test.tsx
import React from "react";
import { BackHandler } from "react-native";
import { render, act } from "@testing-library/react-native";
import type { FavoritePlace } from "@/contexts/FavoritesContext";

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
const mockNavObj = { navigate: (...a: unknown[]) => mockNavigate(...a), goBack: () => mockGoBack() };
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    useNavigation: () => mockNavObj,
    useRoute: () => ({ params: {} }),
    // 포커스 = 콜백이 바뀔 때마다 실행, 정리 함수도 진짜처럼 돌림
    useFocusEffect: (cb: () => void | (() => void)) => {
      R.useEffect(() => cb(), [cb]);
    },
  };
});

let mockBackToTab: jest.Mock | null = null;
const mockUseReturnToTab = jest.fn((_enabled?: boolean) => mockBackToTab);
jest.mock("@/hooks/useReturnToTab", () => ({ useReturnToTab: (e?: boolean) => mockUseReturnToTab(e) }));

let mockLast: any = null;
jest.mock("@/screens/search/FavoritesScreen.view", () => ({
  __esModule: true,
  default: (props: any) => {
    mockLast = props;
    return null;
  },
}));

let mockFavs: FavoritePlace[] = [];
let mockLoadState: "idle" | "loading" | "error" | "ready" = "ready";
const mockReload = jest.fn();
jest.mock("@/contexts/FavoritesContext", () => ({
  useFavorites: () => ({ favorites: mockFavs, loadState: mockLoadState, reload: mockReload }),
}));

let mockActiveTrip: { city: string } | null = null;
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => ({ activeTrip: mockActiveTrip }) }));

import FavoritesContainer from "@/screens/search/FavoritesScreen.container";

// 도시 중심 좌표(constants/cities CITY_META) — nearestCity가 그 도시로 고름
const AT = {
  tokyo: { latitude: 35.681236, longitude: 139.767125 },
  osaka: { latitude: 34.6937, longitude: 135.5023 },
  kyoto: { latitude: 35.0116, longitude: 135.7681 },
  nowhere: { latitude: 39.7, longitude: 141.15 }, // 모리오카 쪽 — 80km 안에 CITY_META 도시 없음
};
let nextId = 1;
const fav = (category: string | null, at: { latitude: number | null; longitude: number | null }, over: Partial<FavoritePlace> = {}): FavoritePlace => ({
  id: nextId++,
  name: `곳 ${nextId}`,
  address: "",
  thumbnail_url: "https://img.test/a.jpg",
  category,
  ...at,
  ...over,
});

let addSpy: jest.SpyInstance;
let backHandlers: (() => boolean)[] = [];
const removeMock = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  mockLast = null;
  mockFavs = [];
  mockLoadState = "ready";
  mockActiveTrip = null;
  mockBackToTab = null;
  nextId = 1;
  backHandlers = [];
  addSpy = jest.spyOn(BackHandler, "addEventListener").mockImplementation(((_e: string, h: () => boolean) => {
    backHandlers.push(h);
    return { remove: () => { removeMock(); backHandlers = backHandlers.filter((x) => x !== h); } };
  }) as any);
});
afterEach(() => addSpy.mockRestore());

describe("FavoritesScreen.container — 상태", () => {
  test("비었고 받는 중이면 loading", () => {
    mockLoadState = "loading";
    render(<FavoritesContainer />);
    expect(mockLast.status).toBe("loading");
  });

  test("비었고 실패(401·500 등)면 error, 다시 시도는 reload", () => {
    mockLoadState = "error";
    render(<FavoritesContainer />);
    expect(mockLast.status).toBe("error");
    mockLast.onRetry();
    expect(mockReload).toHaveBeenCalledTimes(1);
  });

  test("비었고 다 받았으면 empty", () => {
    render(<FavoritesContainer />);
    expect(mockLast.status).toBe("empty");
  });

  test("받아 둔 곳이 있으면 다시 받는 중이어도 ready(목록 유지)", () => {
    mockFavs = [fav("cafe", AT.tokyo)];
    mockLoadState = "loading";
    render(<FavoritesContainer />);
    expect(mockLast.status).toBe("ready");
  });

  test("받아 둔 곳이 있으면 다시 받기가 실패해도 ready(실패 화면으로 덮지 않음)", () => {
    mockFavs = [fav("cafe", AT.tokyo)];
    mockLoadState = "error";
    render(<FavoritesContainer />);
    expect(mockLast.status).toBe("ready");
    expect(mockLast.cards).toHaveLength(1);
  });
});

describe("FavoritesScreen.container — 도시 칩", () => {
  test("한 도시뿐이면 도시 칩 줄 숨김(빈 배열)", () => {
    mockFavs = [fav("cafe", AT.tokyo), fav("restaurant", AT.tokyo)];
    render(<FavoritesContainer />);
    expect(mockLast.cities).toEqual([]);
  });

  test("여러 도시면 '전체' + 많은 순", () => {
    mockFavs = [fav("cafe", AT.tokyo), fav("cafe", AT.osaka), fav("cafe", AT.osaka)];
    render(<FavoritesContainer />);
    expect(mockLast.cities).toEqual(["전체", "오사카", "도쿄"]);
  });

  test("내 여행 도시가 적어도 맨 앞", () => {
    mockActiveTrip = { city: "Tokyo" };
    mockFavs = [fav("cafe", AT.tokyo), fav("cafe", AT.osaka), fav("cafe", AT.osaka)];
    render(<FavoritesContainer />);
    expect(mockLast.cities).toEqual(["전체", "도쿄", "오사카"]);
  });

  test("'그 밖의 지역'(좌표 없음·도시 밖)은 많아도 맨 끝", () => {
    mockFavs = [fav("cafe", AT.nowhere), fav("cafe", { latitude: null, longitude: null }), fav("cafe", AT.nowhere), fav("cafe", AT.kyoto)];
    render(<FavoritesContainer />);
    expect(mockLast.cities).toEqual(["전체", "교토", "그 밖의 지역"]);
  });

  test("도시를 고르면 그 도시 곳만 카드", async () => {
    mockFavs = [fav("cafe", AT.tokyo, { name: "도쿄 카페" }), fav("cafe", AT.osaka, { name: "오사카 카페" })];
    render(<FavoritesContainer />);
    await act(async () => mockLast.onCity("오사카"));
    expect(mockLast.city).toBe("오사카");
    expect(mockLast.cards.map((c: any) => c.name)).toEqual(["오사카 카페"]);
    expect(mockLast.mapItems.map((f: FavoritePlace) => f.name)).toEqual(["오사카 카페"]);
  });

  test("고른 도시의 마지막 곳을 저장 해제하면 '전체'로(0곳에 갇히지 않음)", async () => {
    const osaka = fav("cafe", AT.osaka);
    mockFavs = [fav("cafe", AT.tokyo), fav("cafe", AT.tokyo), osaka];
    const { rerender } = render(<FavoritesContainer />);
    await act(async () => mockLast.onCity("오사카"));
    mockFavs = mockFavs.filter((f) => f !== osaka);
    rerender(<FavoritesContainer />);
    expect(mockLast.city).toBe("전체");
    expect(mockLast.cards).toHaveLength(2);
  });
});

describe("FavoritesScreen.container — 종류 칩·거르기", () => {
  test("종류 칩은 표 순서(관광·맛집·카페·쇼핑) + 애니성지, 저장한 것만", () => {
    mockFavs = [fav("anime", AT.tokyo), fav("shopping", AT.tokyo), fav("attraction", AT.tokyo), fav("cafe", AT.tokyo)];
    render(<FavoritesContainer />);
    expect(mockLast.categories).toEqual(["전체", "관광", "카페", "쇼핑", "애니성지"]);
  });

  test("한 종류뿐이면 종류 칩 줄 숨김", () => {
    mockFavs = [fav("cafe", AT.tokyo), fav("cafe", AT.osaka)];
    render(<FavoritesContainer />);
    expect(mockLast.categories).toEqual([]);
  });

  test("모르는 종류(시설·null)는 칩을 만들지 않지만 '전체' 카드엔 나옴", () => {
    mockFavs = [fav("coin_locker", AT.tokyo), fav(null, AT.tokyo), fav("cafe", AT.tokyo)];
    render(<FavoritesContainer />);
    expect(mockLast.categories).toEqual([]);
    expect(mockLast.cards).toHaveLength(3);
  });

  test("'전체'에선 애니성지를 맨 뒤로", () => {
    mockFavs = [fav("anime", AT.tokyo, { name: "성지1" }), fav("cafe", AT.tokyo, { name: "카페" }), fav("anime", AT.tokyo, { name: "성지2" }), fav("restaurant", AT.tokyo, { name: "맛집" })];
    render(<FavoritesContainer />);
    expect(mockLast.cards.map((c: any) => c.name)).toEqual(["카페", "맛집", "성지1", "성지2"]);
  });

  test("'애니성지' 칩이면 성지만", async () => {
    mockFavs = [fav("anime", AT.tokyo, { name: "성지" }), fav("cafe", AT.tokyo, { name: "카페" })];
    render(<FavoritesContainer />);
    await act(async () => mockLast.onCategory("애니성지"));
    expect(mockLast.category).toBe("애니성지");
    expect(mockLast.cards.map((c: any) => c.name)).toEqual(["성지"]);
  });

  test("도시와 종류를 같이 고르면 둘 다 맞는 곳만", async () => {
    mockFavs = [
      fav("cafe", AT.tokyo, { name: "도쿄 카페" }),
      fav("restaurant", AT.tokyo, { name: "도쿄 맛집" }),
      fav("cafe", AT.osaka, { name: "오사카 카페" }),
    ];
    render(<FavoritesContainer />);
    await act(async () => mockLast.onCity("도쿄"));
    await act(async () => mockLast.onCategory("카페"));
    expect(mockLast.cards.map((c: any) => c.name)).toEqual(["도쿄 카페"]);
  });

  test("고른 종류의 마지막 곳이 사라지면 '전체'로", async () => {
    const shop = fav("shopping", AT.tokyo);
    mockFavs = [fav("cafe", AT.tokyo), shop];
    const { rerender } = render(<FavoritesContainer />);
    await act(async () => mockLast.onCategory("쇼핑"));
    mockFavs = mockFavs.filter((f) => f !== shop);
    rerender(<FavoritesContainer />);
    expect(mockLast.category).toBe("전체");
    expect(mockLast.cards).toHaveLength(1);
  });
});

describe("FavoritesScreen.container — 카드", () => {
  test("sub = '종류 · 도시', 그 밖의 지역이면 도시 빼고", () => {
    mockFavs = [fav("cafe", AT.kyoto, { name: "a" }), fav("restaurant", AT.nowhere, { name: "b" })];
    render(<FavoritesContainer />);
    const sub = Object.fromEntries(mockLast.cards.map((c: any) => [c.name, c.sub]));
    expect(sub).toEqual({ a: "카페 · 교토", b: "맛집" });
  });

  test("모르는 종류면 sub는 도시만", () => {
    mockFavs = [fav("coin_locker", AT.osaka)];
    render(<FavoritesContainer />);
    expect(mockLast.cards[0].sub).toBe("오사카");
  });

  test("사진: https만 쓰고 http·더미·빈 값은 null(회색 칸 방지)", () => {
    mockFavs = [
      fav("cafe", AT.tokyo, { thumbnail_url: "https://img.test/ok.jpg" }),
      fav("cafe", AT.tokyo, { thumbnail_url: "http://img.test/no.jpg" }),
      fav("cafe", AT.tokyo, { thumbnail_url: "https://dummy.image/x.jpg" }),
      fav("cafe", AT.tokyo, { thumbnail_url: "" }),
    ];
    render(<FavoritesContainer />);
    expect(mockLast.cards.map((c: any) => c.uri)).toEqual(["https://img.test/ok.jpg", null, null, null]);
  });

  test("카드 누르면 장소 상세(placeId)", () => {
    mockFavs = [fav("cafe", AT.tokyo, { id: 77 })];
    render(<FavoritesContainer />);
    mockLast.onPressPlace(77);
    expect(mockNavigate).toHaveBeenCalledWith("DetailScreen", { placeId: 77 });
  });
});

describe("FavoritesScreen.container — 지도 보기·뒤로", () => {
  test("처음은 목록, 지도에서 보기 누르면 map", async () => {
    render(<FavoritesContainer />);
    expect(mockLast.view).toBe("list");
    await act(async () => mockLast.onOpenMap());
    expect(mockLast.view).toBe("map");
  });

  test("목록에서 뒤로 = 화면 닫기(goBack)", () => {
    render(<FavoritesContainer />);
    mockLast.onBack();
    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });

  test("지도에서 뒤로 = 목록으로(화면 안 닫음)", async () => {
    render(<FavoritesContainer />);
    await act(async () => mockLast.onOpenMap());
    await act(async () => mockLast.onBack());
    expect(mockLast.view).toBe("list");
    expect(mockGoBack).not.toHaveBeenCalled();
  });

  test("목록일 땐 폰 뒤로 버튼을 가로채지 않음", () => {
    render(<FavoritesContainer />);
    expect(backHandlers).toHaveLength(0);
  });

  test("지도일 땐 폰 뒤로 = 목록으로(true로 삼킴), 목록이 되면 해제", async () => {
    render(<FavoritesContainer />);
    await act(async () => mockLast.onOpenMap());
    expect(backHandlers).toHaveLength(1);
    let handled = false;
    await act(async () => {
      handled = backHandlers[0]();
    });
    expect(handled).toBe(true);
    expect(mockLast.view).toBe("list");
    expect(removeMock).toHaveBeenCalled();
    expect(backHandlers).toHaveLength(0);
  });

  test("returnTo로 왔으면 목록에서 뒤로 = 건너오기 전 탭(goBack 아님)", () => {
    mockBackToTab = jest.fn();
    render(<FavoritesContainer />);
    mockLast.onBack();
    expect(mockBackToTab).toHaveBeenCalledTimes(1);
    expect(mockGoBack).not.toHaveBeenCalled();
  });

  test("returnTo로 왔어도 지도에서 뒤로는 목록으로, 탭 복귀 훅은 지도 동안 꺼 둠", async () => {
    mockBackToTab = jest.fn();
    render(<FavoritesContainer />);
    expect(mockUseReturnToTab).toHaveBeenLastCalledWith(true);
    await act(async () => mockLast.onOpenMap());
    expect(mockUseReturnToTab).toHaveBeenLastCalledWith(false);
    await act(async () => mockLast.onBack());
    expect(mockBackToTab).not.toHaveBeenCalled();
    expect(mockLast.view).toBe("list");
  });
});
