// 편의시설 container — view·useFacilities·useFacilityKinds를 목으로 바꿔 container 규칙만 봄:
// 실패(종류 못 받음·시설 실패)와 다시 시도, 내 위치(일본 안/한국/권한 거부/늦게 온 위치), 도시 칩·지도 끌기,
// 종류에 없는 도시면 있는 도시로, 즐겨찾기 실패 토스트, 상세로 이동. 2026-12-25 오토파일럿 화면 테스트 37차
import React from "react";
import { render, act } from "@testing-library/react-native";
import * as Location from "expo-location";
import FacilityScreenContainer from "@/screens/search/FacilityScreen.container";
import { CITY_META } from "@/constants/cities";

const mockMap = { animateToRegion: jest.fn() };
let mockViewProps: any = null;
jest.mock("@/screens/search/FacilityScreen.view", () => ({
  __esModule: true,
  default: (props: any) => {
    if (!props.mapRef.current) props.mapRef.current = mockMap;
    mockViewProps = props;
    return null;
  },
}));

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
let mockParams: any = undefined;
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockParams }),
}));
jest.mock("@/hooks/useExploreCity", () => ({ useExploreCity: () => ({ city: "Tokyo" }) }));

const mockToggleFav = jest.fn();
jest.mock("@/contexts/FavoritesContext", () => ({ useFavorites: () => ({ isFavorite: () => false, toggleFavorite: mockToggleFav }) }));
const mockToast = jest.fn();
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockToast }) }));

const mockRefreshKinds = jest.fn();
const mockRetry = jest.fn();
let mockKinds: any = { data: null, error: null, refresh: mockRefreshKinds };
let mockFac: any = { items: [], loading: false, error: false, retry: mockRetry };
let mockFacArgs: any[] = [];
jest.mock("@/screens/search/hooks/useFacilities", () => ({
  useFacilityKinds: () => mockKinds,
  useFacilities: (...args: any[]) => {
    mockFacArgs = args;
    return mockFac;
  },
}));

jest.mock("expo-location", () => ({
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  Accuracy: { Balanced: 3 },
}));
const perm = Location.requestForegroundPermissionsAsync as jest.Mock;
const pos = Location.getCurrentPositionAsync as jest.Mock;

const KINDS = [
  { key: "locker", label: "코인락커", icon: "lock", tone: "blue", count: 10, cities: ["Tokyo", "Osaka"] },
  { key: "charge", label: "충전", icon: "battery", tone: "green", count: 5, cities: ["Osaka"] },
];
const tokyo = CITY_META.Tokyo.center;
const osaka = CITY_META.Osaka.center;

const renderScreen = async () => {
  const r = render(<FacilityScreenContainer />);
  await act(async () => {}); // 위치 받기(비동기) 흘려 보냄
  return r;
};

beforeEach(() => {
  jest.clearAllMocks();
  mockViewProps = null;
  mockParams = undefined;
  mockKinds = { data: KINDS, error: null, refresh: mockRefreshKinds };
  mockFac = { items: [], loading: false, error: false, retry: mockRetry };
  perm.mockResolvedValue({ status: "denied" });
  pos.mockResolvedValue({ coords: { latitude: 35.0, longitude: 135.0 } });
});

describe("실패·다시 시도", () => {
  test("종류를 못 받았으면(목록 없음 + 오류) 실패, 다시 시도는 종류와 시설 둘 다", async () => {
    mockKinds = { data: null, error: new Error("500"), refresh: mockRefreshKinds };
    await renderScreen();
    expect(mockViewProps.error).toBe(true);
    expect(mockViewProps.kinds).toEqual([]);
    expect(mockViewProps.kind).toBeNull();
    expect(mockFacArgs[0]).toBeNull();
    act(() => mockViewProps.onRetry());
    expect(mockRefreshKinds).toHaveBeenCalledTimes(1);
    expect(mockRetry).toHaveBeenCalledTimes(1);
  });

  test("종류 받는 중(목록·오류 없음)이면 실패 아님", async () => {
    mockKinds = { data: null, error: null, refresh: mockRefreshKinds };
    await renderScreen();
    expect(mockViewProps.error).toBe(false);
  });

  test("종류는 있는데 새로 받기가 실패해도(이전 목록 있음) 실패로 안 봄", async () => {
    mockKinds = { data: KINDS, error: new Error("401"), refresh: mockRefreshKinds };
    await renderScreen();
    expect(mockViewProps.error).toBe(false);
  });

  test("시설만 실패면 실패, 다시 시도는 시설만(종류는 다시 안 받음)", async () => {
    mockFac = { ...mockFac, error: true };
    await renderScreen();
    expect(mockViewProps.error).toBe(true);
    act(() => mockViewProps.onRetry());
    expect(mockRetry).toHaveBeenCalledTimes(1);
    expect(mockRefreshKinds).not.toHaveBeenCalled();
  });

  test("받는 중이면 loading을 그대로 넘김", async () => {
    mockFac = { ...mockFac, loading: true };
    await renderScreen();
    expect(mockViewProps.loading).toBe(true);
  });
});

describe("종류", () => {
  test("처음엔 첫 종류, 시작 도시 중심·반경으로 시설을 받음", async () => {
    await renderScreen();
    expect(mockViewProps.kind.key).toBe("locker");
    expect(mockFacArgs[0]).toBe("locker");
    expect(mockFacArgs[1]).toEqual({ lat: tokyo.lat, lng: tokyo.lng, radius: Math.round((0.12 * 111000) / 2) });
    expect(mockViewProps.city).toBe("Tokyo");
  });

  test("route로 받은 종류부터, 없는 종류 key면 첫 종류", async () => {
    mockParams = { kind: "charge" };
    const { unmount } = await renderScreen();
    expect(mockViewProps.kind.key).toBe("charge");
    unmount();
    mockParams = { kind: "nope" };
    await renderScreen();
    expect(mockViewProps.kind.key).toBe("locker");
  });

  test("이 종류가 없는 도시면 있는 첫 도시로 옮김(도쿄 → 오사카)", async () => {
    mockParams = { kind: "charge" };
    await renderScreen();
    expect(mockViewProps.city).toBe("Osaka");
    expect(mockMap.animateToRegion).toHaveBeenCalledWith(
      { latitude: osaka.lat, longitude: osaka.lng, latitudeDelta: 0.12, longitudeDelta: 0.12 },
      300
    );
  });

  test("칩으로 종류를 바꾸면 고른 핀을 지움", async () => {
    await renderScreen();
    act(() => mockViewProps.onSelectPin([1, 2]));
    expect(mockViewProps.selected).toEqual([1, 2]);
    act(() => mockViewProps.onSelectKind("charge"));
    expect(mockViewProps.kind.key).toBe("charge");
    expect(mockViewProps.selected).toBeNull();
  });
});

describe("내 위치", () => {
  test("권한 거부면 위치를 안 받고 도시 그대로", async () => {
    await renderScreen();
    expect(pos).not.toHaveBeenCalled();
    expect(mockViewProps.me).toBeNull();
    expect(mockViewProps.city).toBe("Tokyo");
  });

  test("일본 안이면 me를 두고 도시 칩을 끄고 지도를 내 위치로", async () => {
    perm.mockResolvedValue({ status: "granted" });
    pos.mockResolvedValue({ coords: { latitude: 35.66, longitude: 139.7 } });
    await renderScreen();
    expect(mockViewProps.me).toEqual({ latitude: 35.66, longitude: 139.7 });
    expect(mockViewProps.city).toBeNull();
    expect(mockMap.animateToRegion).toHaveBeenCalledWith(
      { latitude: 35.66, longitude: 139.7, latitudeDelta: 0.12, longitudeDelta: 0.12 },
      300
    );
  });

  test("한국(대구)이면 위치를 쓰지 않음 — 지도·칩 그대로", async () => {
    perm.mockResolvedValue({ status: "granted" });
    pos.mockResolvedValue({ coords: { latitude: 35.87, longitude: 128.6 } });
    await renderScreen();
    expect(mockViewProps.me).toBeNull();
    expect(mockViewProps.city).toBe("Tokyo");
    expect(mockMap.animateToRegion).not.toHaveBeenCalled();
  });

  test("오키나와(위도 31 아래, 동경 127)는 일본으로 봄", async () => {
    perm.mockResolvedValue({ status: "granted" });
    pos.mockResolvedValue({ coords: { latitude: 26.21, longitude: 127.68 } });
    await renderScreen();
    expect(mockViewProps.me).toEqual({ latitude: 26.21, longitude: 127.68 });
  });

  test("위치 받기가 실패해도 화면은 도시 중심 그대로", async () => {
    perm.mockResolvedValue({ status: "granted" });
    pos.mockRejectedValue(new Error("timeout"));
    await renderScreen();
    expect(mockViewProps.me).toBeNull();
    expect(mockViewProps.city).toBe("Tokyo");
  });

  test("위치를 받는 사이 도시 칩을 눌렀으면 늦게 온 위치는 거리 기준만 — 칩·지도는 그대로", async () => {
    perm.mockResolvedValue({ status: "granted" });
    let give!: (v: any) => void;
    pos.mockImplementation(() => new Promise((r) => (give = r)));
    await renderScreen();
    act(() => mockViewProps.onSelectCity("Osaka"));
    expect(mockViewProps.city).toBe("Osaka");
    mockMap.animateToRegion.mockClear();
    await act(async () => give({ coords: { latitude: 35.66, longitude: 139.7 } }));
    expect(mockViewProps.me).toEqual({ latitude: 35.66, longitude: 139.7 });
    expect(mockViewProps.city).toBe("Osaka");
    expect(mockMap.animateToRegion).not.toHaveBeenCalled();
  });

  test("화면을 떠난 뒤 온 위치는 무시(경고 없이)", async () => {
    perm.mockResolvedValue({ status: "granted" });
    let give!: (v: any) => void;
    pos.mockImplementation(() => new Promise((r) => (give = r)));
    const { unmount } = await renderScreen();
    unmount();
    mockMap.animateToRegion.mockClear();
    await act(async () => give({ coords: { latitude: 35.66, longitude: 139.7 } }));
    expect(mockMap.animateToRegion).not.toHaveBeenCalled();
  });
});

describe("지도", () => {
  test("손으로 끌면 도시 칩을 끄고 새 중심·반경으로 다시 받음", async () => {
    await renderScreen();
    const r = { latitude: 35.7, longitude: 139.8, latitudeDelta: 0.05, longitudeDelta: 0.05 };
    act(() => mockViewProps.onRegionChange(r, { isGesture: true }));
    expect(mockViewProps.city).toBeNull();
    expect(mockViewProps.region).toEqual(r);
    expect(mockFacArgs[1]).toEqual({ lat: 35.7, lng: 139.8, radius: 2775 });
  });

  test("아주 조금 움직인 건(0.001도 이하, 같은 반경) 다시 받지 않음, 반경은 1.5~30km 사이", async () => {
    await renderScreen();
    const before = mockFacArgs[1];
    act(() => mockViewProps.onRegionChange({ latitude: tokyo.lat + 0.0005, longitude: tokyo.lng, latitudeDelta: 0.12, longitudeDelta: 0.12 }));
    expect(mockFacArgs[1]).toBe(before);
    expect(mockViewProps.city).toBe("Tokyo"); // 손으로 끈 게 아니면 칩 그대로
    act(() => mockViewProps.onRegionChange({ latitude: 35, longitude: 139, latitudeDelta: 0.001, longitudeDelta: 0.001 }));
    expect(mockFacArgs[1].radius).toBe(1500);
    act(() => mockViewProps.onRegionChange({ latitude: 35, longitude: 139, latitudeDelta: 5, longitudeDelta: 5 }));
    expect(mockFacArgs[1].radius).toBe(30000);
  });

  test("지도가 준비되면 처음 범위로 다시 맞춤(바로)", async () => {
    await renderScreen();
    act(() => mockViewProps.onMapReady());
    expect(mockMap.animateToRegion).toHaveBeenCalledWith(mockViewProps.initialRegion, 0);
  });
});

describe("이동·즐겨찾기", () => {
  test("줄을 누르면 상세로, 뒤로는 goBack", async () => {
    await renderScreen();
    mockViewProps.onPressItem(77);
    expect(mockNav.navigate).toHaveBeenCalledWith("DetailScreen", { placeId: 77 });
    mockViewProps.onBack();
    expect(mockNav.goBack).toHaveBeenCalled();
  });

  test("하트는 한국어 이름·종류를 담아 저장, 실패면 토스트", async () => {
    mockToggleFav.mockRejectedValueOnce(new Error("500"));
    await renderScreen();
    await act(async () =>
      mockViewProps.onToggleFavorite({ id: 5, name: "ロッカー", name_ko: "도쿄역 락커", address: "도쿄", latitude: 35, longitude: 139 })
    );
    expect(mockToggleFav).toHaveBeenCalledWith({
      id: 5,
      name: "도쿄역 락커",
      address: "도쿄",
      thumbnail_url: "",
      latitude: 35,
      longitude: 139,
      category: "locker",
    });
    expect(mockToast).toHaveBeenCalledWith("즐겨찾기 저장에 실패했어요. 다시 시도해주세요.", "error");
  });

  test("하트 저장 성공이면 토스트 없음", async () => {
    mockToggleFav.mockResolvedValueOnce(undefined);
    await renderScreen();
    await act(async () => mockViewProps.onToggleFavorite({ id: 5, name: "락커", address: "", latitude: 35, longitude: 139 }));
    expect(mockToast).not.toHaveBeenCalled();
  });
});
