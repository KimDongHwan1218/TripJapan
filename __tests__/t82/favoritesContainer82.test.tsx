// 저장한 곳 container(FavoritesScreen.container) — view는 목으로 props만 받음.
// 받기 상태 → status(로딩·실패·빈·준비), 도시 칩(내 여행 도시 먼저·많은 순·'그 밖의 지역' 맨 끝·한 도시면 숨김),
// 종류 칩(장소 종류 표 순서 + 애니성지·모르는 종류 제외), 고른 칩이 사라지면 '전체', '전체'에선 애니성지 맨 뒤,
// 카드 sub·사진 주소 거르기, 지도 보기·폰 뒤로·내 정보로 돌아가기. 2026-12-26 오토파일럿(tests-screens-82)
import React from "react";
import { BackHandler } from "react-native";
import { render, act } from "@testing-library/react-native";
import FavoritesContainer from "@/screens/search/FavoritesScreen.container";
import type { FavoritePlace } from "@/contexts/FavoritesContext";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => mockNav,
    useRoute: () => ({ params: {} }),
    // 포커스 효과는 렌더 뒤 바로 한 번(정리 함수도 그대로) — 화면이 보이는 상태로 봄
    useFocusEffect: (cb: () => void | (() => void)) => R.useEffect(() => cb(), [cb]),
  };
});

let mockFavs: FavoritePlace[] = [];
let mockLoadState: "idle" | "loading" | "error" | "done" = "done";
const mockReload = jest.fn();
jest.mock("@/contexts/FavoritesContext", () => ({
  useFavorites: () => ({ favorites: mockFavs, loadState: mockLoadState, reload: mockReload }),
}));

let mockTrip: { city: string } | null = null;
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => ({ activeTrip: mockTrip }) }));

let mockBackToTab: jest.Mock | null = null;
const mockReturnEnabled: boolean[] = [];
jest.mock("@/hooks/useReturnToTab", () => ({
  useReturnToTab: (enabled: boolean) => {
    mockReturnEnabled.push(enabled);
    return mockBackToTab;
  },
}));

let props: any;
jest.mock("@/screens/search/FavoritesScreen.view", () => ({
  __esModule: true,
  default: (p: any) => {
    props = p;
    return null;
  },
}));

// 도시 중심 좌표(constants/cities CITY_META)
const AT = {
  tokyo: { latitude: 35.681236, longitude: 139.767125 },
  osaka: { latitude: 34.6937, longitude: 135.5023 },
  kyoto: { latitude: 35.0116, longitude: 135.7681 },
  sapporo: { latitude: 43.0618, longitude: 141.3545 },
  far: { latitude: 30.0, longitude: 145.0 }, // 태평양 한가운데 — 어느 도시에서도 80km 밖
};
let nextId = 1;
const fav = (where: keyof typeof AT | null, category: string | null, extra: Partial<FavoritePlace> = {}): FavoritePlace => ({
  id: nextId++,
  name: `곳${nextId}`,
  address: "",
  thumbnail_url: "",
  ...(where ? AT[where] : { latitude: null, longitude: null }),
  category,
  ...extra,
});

const backHandlers: (() => boolean)[] = [];
const removeSpy = jest.fn();

beforeEach(() => {
  props = undefined;
  nextId = 1;
  mockFavs = [];
  mockLoadState = "done";
  mockTrip = null;
  mockBackToTab = null;
  mockReturnEnabled.length = 0;
  backHandlers.length = 0;
  removeSpy.mockClear();
  mockReload.mockClear();
  mockNav.goBack.mockClear();
  mockNav.navigate.mockClear();
  jest.spyOn(BackHandler, "addEventListener").mockImplementation(((_e: string, h: () => boolean) => {
    backHandlers.push(h);
    return { remove: () => { removeSpy(); const i = backHandlers.indexOf(h); if (i >= 0) backHandlers.splice(i, 1); } };
  }) as any);
});
afterEach(() => jest.restoreAllMocks());

describe("status", () => {
  test("목록이 비고 받는 중이면 loading", () => {
    mockLoadState = "loading";
    render(<FavoritesContainer />);
    expect(props.status).toBe("loading");
  });

  test("목록이 비고 실패면 error", () => {
    mockLoadState = "error";
    render(<FavoritesContainer />);
    expect(props.status).toBe("error");
  });

  test.each(["done", "idle"] as const)("목록이 비고 %s면 empty", (s) => {
    mockLoadState = s;
    render(<FavoritesContainer />);
    expect(props.status).toBe("empty");
  });

  test("기기 사본이 있으면 실패여도 ready(보던 목록을 그대로)", () => {
    mockLoadState = "error";
    mockFavs = [fav("tokyo", "attraction")];
    render(<FavoritesContainer />);
    expect(props.status).toBe("ready");
    expect(props.cards).toHaveLength(1);
  });
});

describe("도시 칩", () => {
  test("한 도시뿐이면 칩 줄 없음([])", () => {
    mockFavs = [fav("tokyo", "attraction"), fav("tokyo", "cafe")];
    render(<FavoritesContainer />);
    expect(props.cities).toEqual([]);
    expect(props.city).toBe("전체");
  });

  test("여러 도시면 '전체' + 많은 순", () => {
    mockFavs = [fav("tokyo", "attraction"), fav("osaka", "cafe"), fav("osaka", "cafe"), fav("kyoto", "cafe"), fav("osaka", "cafe"), fav("kyoto", "cafe")];
    render(<FavoritesContainer />);
    expect(props.cities).toEqual(["전체", "오사카", "교토", "도쿄"]);
  });

  test("내 여행 도시는 적어도 맨 앞", () => {
    mockTrip = { city: "Tokyo" };
    mockFavs = [fav("tokyo", "attraction"), fav("osaka", "cafe"), fav("osaka", "cafe")];
    render(<FavoritesContainer />);
    expect(props.cities).toEqual(["전체", "도쿄", "오사카"]);
  });

  test("내 여행 도시가 저장한 곳에 없으면 순서에 영향 없음", () => {
    mockTrip = { city: "Sapporo" };
    mockFavs = [fav("tokyo", "attraction"), fav("osaka", "cafe"), fav("osaka", "cafe")];
    render(<FavoritesContainer />);
    expect(props.cities).toEqual(["전체", "오사카", "도쿄"]);
  });

  test("'그 밖의 지역'(좌표 없음·80km 밖)은 많아도 맨 끝", () => {
    mockFavs = [fav(null, "cafe"), fav("far", "cafe"), fav(null, "cafe"), fav("kyoto", "cafe")];
    render(<FavoritesContainer />);
    expect(props.cities).toEqual(["전체", "교토", "그 밖의 지역"]);
  });

  test("도시를 고르면 그 도시 카드만, city 값도 바뀜", () => {
    mockFavs = [fav("tokyo", "attraction", { name: "센소지" }), fav("osaka", "cafe", { name: "도톤보리 카페" })];
    render(<FavoritesContainer />);
    act(() => props.onCity("오사카"));
    expect(props.city).toBe("오사카");
    expect(props.cards.map((c: any) => c.name)).toEqual(["도톤보리 카페"]);
    expect(props.mapItems.map((f: FavoritePlace) => f.name)).toEqual(["도톤보리 카페"]);
  });

  test("'그 밖의 지역'을 고르면 좌표 없는 곳만", () => {
    mockFavs = [fav(null, "cafe", { name: "어딘가" }), fav("tokyo", "cafe", { name: "도쿄 카페" })];
    render(<FavoritesContainer />);
    act(() => props.onCity("그 밖의 지역"));
    expect(props.cards.map((c: any) => c.name)).toEqual(["어딘가"]);
  });

  test("목록에 없는 도시 값이 들어오면 '전체'로 봄", () => {
    mockFavs = [fav("tokyo", "attraction"), fav("osaka", "cafe")];
    render(<FavoritesContainer />);
    act(() => props.onCity("삿포로"));
    expect(props.city).toBe("전체");
    expect(props.cards).toHaveLength(2);
  });

  test("고른 도시의 마지막 곳을 저장 해제하면 '전체'로(0곳 화면에 갇히지 않음)", () => {
    const a = fav("tokyo", "attraction");
    const b = fav("osaka", "cafe");
    const c = fav("kyoto", "cafe");
    mockFavs = [a, b, c];
    const { rerender } = render(<FavoritesContainer />);
    act(() => props.onCity("교토"));
    expect(props.cards).toHaveLength(1);
    mockFavs = [a, b];
    rerender(<FavoritesContainer />);
    expect(props.city).toBe("전체");
    expect(props.cards).toHaveLength(2);
  });

  test("한 도시만 남아 칩 줄이 숨겨지면 '전체'", () => {
    const a = fav("tokyo", "attraction");
    const b = fav("osaka", "cafe");
    mockFavs = [a, b];
    const { rerender } = render(<FavoritesContainer />);
    act(() => props.onCity("도쿄"));
    mockFavs = [b];
    rerender(<FavoritesContainer />);
    expect(props.cities).toEqual([]);
    expect(props.city).toBe("전체");
    expect(props.cards).toHaveLength(1);
  });
});

describe("종류 칩", () => {
  test("한 종류뿐이면 칩 줄 없음", () => {
    mockFavs = [fav("tokyo", "cafe"), fav("osaka", "cafe")];
    render(<FavoritesContainer />);
    expect(props.categories).toEqual([]);
  });

  test("장소 종류 표 순서(관광·맛집·카페·쇼핑) + 애니성지 맨 끝, 저장한 것만", () => {
    mockFavs = [fav("tokyo", "anime"), fav("tokyo", "shopping"), fav("tokyo", "attraction"), fav("tokyo", "cafe")];
    render(<FavoritesContainer />);
    expect(props.categories).toEqual(["전체", "관광", "카페", "쇼핑", "애니성지"]);
  });

  test("모르는 종류(시설 등)·종류 없음은 칩을 만들지 않음", () => {
    mockFavs = [fav("tokyo", "coin_locker"), fav("tokyo", null), fav("tokyo", "restaurant")];
    render(<FavoritesContainer />);
    expect(props.categories).toEqual([]);
  });

  test("모르는 종류도 '전체'에는 카드로 나옴", () => {
    mockFavs = [fav("tokyo", "coin_locker", { name: "락커" }), fav("tokyo", "restaurant"), fav("tokyo", "cafe")];
    render(<FavoritesContainer />);
    expect(props.cards.map((c: any) => c.name)).toContain("락커");
  });

  test("종류를 고르면 그 종류만", () => {
    mockFavs = [fav("tokyo", "cafe", { name: "카페A" }), fav("tokyo", "restaurant", { name: "라멘집" }), fav("tokyo", "coin_locker", { name: "락커" })];
    render(<FavoritesContainer />);
    act(() => props.onCategory("맛집"));
    expect(props.category).toBe("맛집");
    expect(props.cards.map((c: any) => c.name)).toEqual(["라멘집"]);
  });

  test("도시와 종류를 함께 고르면 둘 다 맞는 곳만", () => {
    mockFavs = [
      fav("tokyo", "cafe", { name: "도쿄 카페" }),
      fav("osaka", "cafe", { name: "오사카 카페" }),
      fav("osaka", "restaurant", { name: "오사카 맛집" }),
    ];
    render(<FavoritesContainer />);
    act(() => props.onCity("오사카"));
    act(() => props.onCategory("카페"));
    expect(props.cards.map((c: any) => c.name)).toEqual(["오사카 카페"]);
  });

  test("도시+종류 조합이 0곳이면 빈 카드(status는 ready)", () => {
    mockFavs = [fav("tokyo", "cafe"), fav("osaka", "restaurant")];
    render(<FavoritesContainer />);
    act(() => props.onCity("도쿄"));
    act(() => props.onCategory("맛집"));
    expect(props.cards).toEqual([]);
    expect(props.status).toBe("ready");
  });

  test("고른 종류의 마지막 곳이 빠지면 '전체'", () => {
    const a = fav("tokyo", "cafe");
    const b = fav("tokyo", "shopping");
    const c = fav("tokyo", "attraction");
    mockFavs = [a, b, c];
    const { rerender } = render(<FavoritesContainer />);
    act(() => props.onCategory("쇼핑"));
    mockFavs = [a, c];
    rerender(<FavoritesContainer />);
    expect(props.category).toBe("전체");
    expect(props.cards).toHaveLength(2);
  });
});

describe("애니성지 순서·카드", () => {
  test("'전체'에선 애니성지를 맨 뒤로(나머지 순서는 그대로)", () => {
    mockFavs = [
      fav("tokyo", "anime", { name: "성지1" }),
      fav("tokyo", "cafe", { name: "카페" }),
      fav("tokyo", "anime", { name: "성지2" }),
      fav("tokyo", "attraction", { name: "절" }),
    ];
    render(<FavoritesContainer />);
    expect(props.cards.map((c: any) => c.name)).toEqual(["카페", "절", "성지1", "성지2"]);
    expect(props.mapItems.map((f: FavoritePlace) => f.name)).toEqual(["카페", "절", "성지1", "성지2"]);
  });

  test("'애니성지' 칩이면 성지만 원래 순서", () => {
    mockFavs = [fav("tokyo", "anime", { name: "성지1" }), fav("tokyo", "cafe"), fav("tokyo", "anime", { name: "성지2" })];
    render(<FavoritesContainer />);
    act(() => props.onCategory("애니성지"));
    expect(props.cards.map((c: any) => c.name)).toEqual(["성지1", "성지2"]);
  });

  test("카드 sub = '종류 · 도시', 그 밖의 지역은 도시를 빼고, 모르는 종류는 도시만", () => {
    mockFavs = [
      fav("kyoto", "attraction", { name: "a" }),
      fav(null, "cafe", { name: "b" }),
      fav("osaka", "coin_locker", { name: "c" }),
      fav("far", "anime", { name: "d" }),
      fav(null, null, { name: "e" }),
    ];
    render(<FavoritesContainer />);
    const sub = Object.fromEntries(props.cards.map((c: any) => [c.name, c.sub]));
    expect(sub).toEqual({ a: "관광 · 교토", b: "카페", c: "오사카", d: "애니성지", e: "" });
  });

  test("카드 사진: https만, 더미 주소·http·빈 값은 null", () => {
    mockFavs = [
      fav("tokyo", "cafe", { name: "ok", thumbnail_url: "https://img.test/a.jpg" }),
      fav("tokyo", "cafe", { name: "dummy", thumbnail_url: "https://dummy.image/place_1.jpg" }),
      fav("tokyo", "cafe", { name: "http", thumbnail_url: "http://img.test/a.jpg" }),
      fav("tokyo", "cafe", { name: "empty", thumbnail_url: "" }),
    ];
    render(<FavoritesContainer />);
    const uri = Object.fromEntries(props.cards.map((c: any) => [c.name, c.uri]));
    expect(uri).toEqual({ ok: "https://img.test/a.jpg", dummy: null, http: null, empty: null });
  });
});

describe("이동·지도·뒤로", () => {
  test("카드를 누르면 DetailScreen으로 placeId", () => {
    mockFavs = [fav("tokyo", "cafe", { id: 12 })];
    render(<FavoritesContainer />);
    props.onPressPlace(12);
    expect(mockNav.navigate).toHaveBeenCalledWith("DetailScreen", { placeId: 12 });
  });

  test("처음엔 목록 보기, 지도 열기로 map", () => {
    render(<FavoritesContainer />);
    expect(props.view).toBe("list");
    act(() => props.onOpenMap());
    expect(props.view).toBe("map");
  });

  test("목록 보기에서 뒤로 = goBack(내 정보에서 온 게 아니면)", () => {
    render(<FavoritesContainer />);
    props.onBack();
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });

  test("목록 보기에서 뒤로 = 내 정보에서 왔으면 그 탭으로(goBack 안 함)", () => {
    mockBackToTab = jest.fn();
    render(<FavoritesContainer />);
    props.onBack();
    expect(mockBackToTab).toHaveBeenCalledTimes(1);
    expect(mockNav.goBack).not.toHaveBeenCalled();
  });

  test("지도 보기에서 뒤로 = 목록으로(화면을 닫지 않음, 탭으로도 안 감)", () => {
    mockBackToTab = jest.fn();
    render(<FavoritesContainer />);
    act(() => props.onOpenMap());
    act(() => props.onBack());
    expect(props.view).toBe("list");
    expect(mockNav.goBack).not.toHaveBeenCalled();
    expect(mockBackToTab).not.toHaveBeenCalled();
  });

  test("useReturnToTab은 목록일 때 켜고 지도일 때 끔(폰 뒤로가 지도→목록 먼저)", () => {
    render(<FavoritesContainer />);
    expect(mockReturnEnabled[mockReturnEnabled.length - 1]).toBe(true);
    act(() => props.onOpenMap());
    expect(mockReturnEnabled[mockReturnEnabled.length - 1]).toBe(false);
  });

  test("목록 보기에선 폰 뒤로 처리기를 달지 않음", () => {
    render(<FavoritesContainer />);
    expect(backHandlers).toHaveLength(0);
  });

  test("지도 보기에서 폰 뒤로 = 목록으로 + true(이벤트 먹음), 처리기는 떼어짐", () => {
    render(<FavoritesContainer />);
    act(() => props.onOpenMap());
    expect(backHandlers).toHaveLength(1);
    let handled = false;
    act(() => {
      handled = backHandlers[0]();
    });
    expect(handled).toBe(true);
    expect(props.view).toBe("list");
    expect(removeSpy).toHaveBeenCalled();
    expect(backHandlers).toHaveLength(0);
  });

  test("화면이 사라지면 지도 보기 처리기도 떼어짐", () => {
    const { unmount } = render(<FavoritesContainer />);
    act(() => props.onOpenMap());
    unmount();
    expect(backHandlers).toHaveLength(0);
  });
});
