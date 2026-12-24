// 편의시설(코인락커·충전 지도) — view(실패·다시 시도·빈 목록·줄 누름·종류 칩)와 container(fetch 목: 종류 목록 401/시설 500이면
// 실패 화면, 다시 시도하면 다시 받아 줄을 그림, 0곳이면 빈 안내). 2026-12-24 오토파일럿 7차. 공통 목(지도 포함)은 jest.setup.tsx
import React, { createRef } from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import type MapView from "react-native-maps";
import FacilityScreenView from "@/screens/search/FacilityScreen.view";
import FacilityScreenContainer from "@/screens/search/FacilityScreen.container";
import { invalidateCachedQuery } from "@/hooks/useCachedQuery";
import type { Facility, FacilityKind } from "@/screens/search/hooks/useFacilities";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: {} }),
}));
jest.mock("@/contexts/FavoritesContext", () => ({ useFavorites: () => ({ isFavorite: () => false, toggleFavorite: jest.fn(() => Promise.resolve()) }) }));
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: jest.fn() }) }));
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => ({ activeTrip: null }) }));
// 위치 권한 거부 — 지도는 도시 중심(도쿄) 그대로
jest.mock("expo-location", () => ({
  requestForegroundPermissionsAsync: jest.fn(() => Promise.resolve({ status: "denied" })),
  getCurrentPositionAsync: jest.fn(),
  Accuracy: { Balanced: 3 },
}));

// 시트·지도는 화면 높이를 잰 뒤(onLayout)에만 그림 — onLayout이 있는 모든 host 노드에 높이를 넣음
const layout = () => {
  for (const n of screen.root.findAll((x) => typeof x.type === "string" && typeof x.props.onLayout === "function")) {
    fireEvent(n, "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 800 } } });
  }
};

const region = { latitude: 35.68, longitude: 139.76, latitudeDelta: 0.12, longitudeDelta: 0.12 };
const kindA: FacilityKind = { key: "locker", label: "코인락커", icon: "lock-closed", tone: "blue", count: 10, cities: ["Tokyo"] };
const kindB: FacilityKind = { key: "charge", label: "충전", icon: "flash", tone: "green", count: 5 };
const fac = (id: number, name_ko: string): Facility => ({
  id,
  name: "x",
  name_ko,
  address: "",
  description: "",
  latitude: 35.68 + id * 0.001,
  longitude: 139.76,
  distance_m: 300 * id,
});

const viewBase = {
  kinds: [kindA, kindB],
  kind: kindA,
  city: "Tokyo" as const,
  items: [] as Facility[],
  loading: false,
  error: false,
  selected: null,
  me: null as { latitude: number; longitude: number } | null,
  mapRef: createRef<MapView>(),
  region,
  initialRegion: region,
  onBack: jest.fn(),
  onSelectKind: jest.fn(),
  onSelectCity: jest.fn(),
  onSelectPin: jest.fn(),
  onMapReady: jest.fn(),
  onRegionChange: jest.fn(),
  onRetry: jest.fn(),
  onFocus: jest.fn(),
  onPressItem: jest.fn(),
  isFavorite: () => false,
  onToggleFavorite: jest.fn(),
  openId: null as number | null,
};

const renderView = (over: Partial<typeof viewBase> = {}) => {
  const r = render(<FacilityScreenView {...viewBase} {...over} />);
  layout();
  return r;
};

beforeEach(() => jest.clearAllMocks());

describe("FacilityScreenView", () => {
  test("제목은 종류 이름을 이은 것, 종류 칩을 누르면 onSelectKind", () => {
    renderView();
    expect(screen.getByText("코인락커·충전")).toBeTruthy();
    fireEvent.press(screen.getByText("충전"));
    expect(viewBase.onSelectKind).toHaveBeenCalledWith("charge");
  });

  test("실패면 '불러오지 못했어요' + 다시 시도가 onRetry, 빈 안내는 없음", () => {
    renderView({ error: true });
    expect(screen.getByText("불러오지 못했어요")).toBeTruthy();
    expect(screen.queryByText("이 근처에는 없어요")).toBeNull();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(viewBase.onRetry).toHaveBeenCalledTimes(1);
  });

  test("받는 중이면 빈 안내를 보이지 않고, 다 받고 0곳이면 '이 근처에는 없어요'", () => {
    const { rerender } = renderView({ loading: true });
    expect(screen.queryByText("이 근처에는 없어요")).toBeNull();
    rerender(<FacilityScreenView {...viewBase} />);
    expect(screen.getByText("이 근처에는 없어요")).toBeTruthy();
  });

  test("내 위치가 없으면 줄은 '중심에서 N' 거리, 누르면 그 자리에서 고르고(onFocus) 하트는 onToggleFavorite", () => {
    const f = fac(1, "신주쿠역 락커");
    renderView({ items: [f] });
    expect(screen.getByText("중심에서 300m")).toBeTruthy();
    expect(screen.queryByText("가장 가까운 곳")).toBeNull();
    fireEvent.press(screen.getByText("신주쿠역 락커"));
    expect(viewBase.onFocus).toHaveBeenCalledWith(f);
    expect(viewBase.onPressItem).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText("저장"));
    expect(viewBase.onToggleFavorite).toHaveBeenCalledWith(f);
  });

  test("고른 카드는 길 찾기·상세 정보가 펼쳐지고, 상세 정보가 그 장소로", () => {
    renderView({ items: [fac(1, "신주쿠역 락커"), fac(2, "우에노역 락커")], openId: 2 });
    expect(screen.getAllByText("길 찾기")).toHaveLength(1);
    fireEvent.press(screen.getByText("상세 정보"));
    expect(viewBase.onPressItem).toHaveBeenCalledWith(2);
  });

  test("숫자 띠와 걸러 보기 칩 — 맞는 곳만 남고 개수도 바뀜", () => {
    const out = { ...fac(1, "바깥 락커"), description: "개찰구 밖, 1층" };
    const unknown = { ...fac(2, "모르는 락커"), description: "역 내 설치. 개찰구 안팎은 현장 확인." };
    renderView({ items: [out, unknown] });
    expect(screen.getByText("일본 전국 코인락커")).toBeTruthy();
    expect(screen.queryByText("개찰구 안")).toBeNull();
    fireEvent.press(screen.getAllByText("개찰구 밖")[0]);
    expect(screen.getByText("바깥 락커")).toBeTruthy();
    expect(screen.queryByText("모르는 락커")).toBeNull();
  });

  test("내 위치가 지도 가운데 근처면 맨 위에 '가장 가까운 곳' + 도보 시간", () => {
    renderView({ items: [fac(1, "가까운 락커"), fac(2, "먼 락커")], me: { latitude: 35.68, longitude: 139.76 } });
    expect(screen.getByText("가장 가까운 곳")).toBeTruthy();
    expect(screen.getByText("길 찾기")).toBeTruthy();
    expect(screen.getByText("가까운 락커")).toBeTruthy();
  });
});

describe("FacilityScreenContainer (fetch 목)", () => {
  const json = (status: number, body: unknown) =>
    Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
  let fetchMock: jest.Mock;
  // 종류 목록은 useCachedQuery 모듈 캐시, 시설 목록은 useFacilities 모듈 캐시(종류|좌표) — 테스트마다 다른 종류 key를 씀
  const route = (kindsRes: () => Promise<Response>, facRes: () => Promise<Response>) =>
    fetchMock.mockImplementation((url: string) => (String(url).includes("/kinds") ? kindsRes() : facRes()));

  beforeEach(() => {
    invalidateCachedQuery();
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
    jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  test("종류 목록이 401이면 실패 화면, 다시 시도하면 종류와 시설을 받아 줄을 그림", async () => {
    route(() => json(401, { error: "x" }), () => json(200, []));
    render(<FacilityScreenContainer />);
    layout();
    await waitFor(() => expect(screen.getByText("불러오지 못했어요")).toBeTruthy());
    expect(String(fetchMock.mock.calls[0][0])).toBe("https://api.test/places/facilities/kinds");

    route(() => json(200, [{ ...kindA, key: "k401" }]), () => json(200, [fac(1, "도쿄역 락커")]));
    fireEvent.press(screen.getByText("다시 시도"));
    expect(await screen.findByText("도쿄역 락커", {}, { timeout: 3000 })).toBeTruthy();
    expect(screen.queryByText("불러오지 못했어요")).toBeNull();
    const facCall = fetchMock.mock.calls.map((c) => String(c[0])).find((u) => u.includes("kind=k401"));
    expect(facCall).toContain("https://api.test/places/facilities?kind=k401&lat=");
  });

  test("시설 목록이 500이면 실패 화면, 다시 시도하면 줄을 그림", async () => {
    route(() => json(200, [{ ...kindA, key: "k500" }]), () => json(500, { error: "x" }));
    render(<FacilityScreenContainer />);
    layout();
    await waitFor(() => expect(screen.getByText("불러오지 못했어요")).toBeTruthy(), { timeout: 3000 });

    route(() => json(200, [{ ...kindA, key: "k500" }]), () => json(200, [fac(2, "우에노역 락커")]));
    fireEvent.press(screen.getByText("다시 시도"));
    expect(await screen.findByText("우에노역 락커", {}, { timeout: 3000 })).toBeTruthy();
    expect(screen.queryByText("불러오지 못했어요")).toBeNull();
  });

  test("0곳이면 '이 근처에는 없어요', 제목·칩은 서버가 준 종류 이름", async () => {
    route(() => json(200, [{ ...kindA, key: "kempty" }]), () => json(200, []));
    render(<FacilityScreenContainer />);
    layout();
    expect(await screen.findByText("이 근처에는 없어요", {}, { timeout: 3000 })).toBeTruthy();
    expect(screen.getAllByText("코인락커")).toHaveLength(2); // 제목 + 종류 칩
  });
});
