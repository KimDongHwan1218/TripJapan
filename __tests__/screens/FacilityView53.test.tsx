// 편의시설 지도 view(FacilityScreen.view) 세부 갈래 — 13차 기본 테스트에 이어서:
// 종류가 없으면 제목 '편의시설', 핀을 고르면 '여기 N곳'·그 곳만·가장 가까운 곳 숨김, 내 위치가 지도 가운데에서 5km 밖이면 서버 순서·'중심에서',
// 근처면 내 위치로 다시 재 가까운 순·'도보 N분', 가장 가까운 곳이 3km 넘으면 카드 없음, 거리 km 표기·도보 최소 1분, name_ko 없으면 name,
// 가장 가까운 곳 설명(일본어 숨김), 길 찾기 주소·열 수 없으면 알림, 도시 칩 위치(근처면 '다른 도시' 아래), 가장 가까운 곳만 있으면 빈 안내 없음,
// 묶음 핀 누르기(확대·한 곳·같은 자리), 저장된 곳은 채운 하트. 2026-12-25 오토파일럿(tests-screens-53). 공통 목(지도 포함)은 jest.setup.tsx
import React from "react";
import { Alert, Linking } from "react-native";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import type MapView from "react-native-maps";
import FacilityScreenView from "@/screens/search/FacilityScreen.view";
import type { Facility, FacilityKind } from "@/screens/search/hooks/useFacilities";

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
}));

const layout = () => {
  for (const n of screen.root.findAll((x) => typeof x.type === "string" && typeof x.props.onLayout === "function")) {
    fireEvent(n, "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 800 } } });
  }
};

const region = { latitude: 35.68, longitude: 139.76, latitudeDelta: 0.12, longitudeDelta: 0.12 };
const kindA: FacilityKind = { key: "locker", label: "코인락커", icon: "lock-closed", tone: "blue", count: 10, cities: ["Tokyo", "Osaka"] };
const kindNoCity: FacilityKind = { key: "charge", label: "충전", icon: "flash", tone: "green", count: 5 };
// 위도 0.001 ≈ 111m
const fac = (id: number, name_ko: string, dLat: number, distance_m: number, extra: Partial<Facility> = {}): Facility => ({
  id,
  name: `name${id}`,
  name_ko,
  address: "",
  description: "",
  latitude: 35.68 + dLat,
  longitude: 139.76,
  distance_m,
  ...extra,
});
const fitToCoordinates = jest.fn();
const ME = { latitude: 35.68, longitude: 139.76 };

const base = () => ({
  kinds: [kindA, kindNoCity],
  kind: kindA as FacilityKind | null,
  city: "Tokyo" as const,
  items: [] as Facility[],
  loading: false,
  error: false,
  selected: null as number[] | null,
  me: null as { latitude: number; longitude: number } | null,
  mapRef: { current: { fitToCoordinates } as unknown as MapView },
  region,
  initialRegion: region,
  onBack: jest.fn(),
  onSelectKind: jest.fn(),
  onSelectCity: jest.fn(),
  onSelectPin: jest.fn(),
  onMapReady: jest.fn(),
  onRegionChange: jest.fn(),
  onRetry: jest.fn(),
  onPressItem: jest.fn(),
  isFavorite: (_id: number) => false,
  onToggleFavorite: jest.fn(),
});
let props: ReturnType<typeof base>;
const renderView = (over: Partial<ReturnType<typeof base>> = {}) => {
  props = { ...base(), ...over };
  const r = render(<FacilityScreenView {...props} />);
  layout();
  return r;
};

beforeEach(() => jest.clearAllMocks());

test("종류 목록이 비면 제목 '편의시설'", () => {
  renderView({ kinds: [], kind: null });
  expect(screen.getByText("편의시설")).toBeTruthy();
});

test("핀을 고르면 머리에 '여기 N곳', 고른 곳만 줄, 내 위치 근처여도 가장 가까운 곳 카드 없음", () => {
  renderView({ items: [fac(1, "가", 0, 0), fac(2, "나", 0.002, 0), fac(3, "다", 0.004, 0)], me: ME, selected: [2, 3] });
  expect(screen.getByText("여기 2곳")).toBeTruthy();
  expect(screen.queryByText("가장 가까운 곳")).toBeNull();
  expect(screen.queryByText("가")).toBeNull();
  expect(screen.getByText("나")).toBeTruthy();
  expect(screen.getByText("다")).toBeTruthy();
});

test("내 위치가 지도 가운데에서 5km 밖이면 서버 거리·순서 그대로 '중심에서', 카드 없음", () => {
  const far = { latitude: 34.69, longitude: 135.5 }; // 오사카
  renderView({ items: [fac(1, "뒤쪽", 0.01, 900), fac(2, "앞쪽", 0, 100)], me: far });
  expect(screen.queryByText("가장 가까운 곳")).toBeNull();
  expect(screen.getByText("중심에서 900m")).toBeTruthy();
  expect(screen.getByText("중심에서 100m")).toBeTruthy();
  const names = screen.getAllByText(/^(뒤쪽|앞쪽)$/).map((n) => n.props.children);
  expect(names).toEqual(["뒤쪽", "앞쪽"]);
});

test("근처면 내 위치로 거리를 다시 재 가까운 순 — 서버 distance_m은 무시, 줄은 '도보 N분 · Nm'", () => {
  renderView({ items: [fac(1, "먼 곳", 0.009, 5), fac(2, "가까운 곳", 0.0018, 5000), fac(3, "중간", 0.0045, 1)], me: ME });
  expect(screen.getByText("가장 가까운 곳")).toBeTruthy();
  // 가까운 곳 ≈ 200m → 도보 3분(카드), 중간 ≈ 500m → 6분, 먼 곳 ≈ 1001m → 1.0km
  expect(screen.getByText("도보 3분 · 200m")).toBeTruthy();
  expect(screen.getByText("도보 6분 · 500m")).toBeTruthy();
  expect(screen.getByText(/^도보 13분 · 1\.0km$/)).toBeTruthy();
  const names = screen.getAllByText(/^(먼 곳|가까운 곳|중간)$/).map((n) => n.props.children);
  expect(names).toEqual(["가까운 곳", "중간", "먼 곳"]);
});

test("가장 가까운 곳이 3km를 넘으면 카드 없이 모두 줄로(도보 표기는 그대로)", () => {
  // 지도 가운데를 내 위치에서 4km 옮겨도 near(5km 안)
  renderView({ items: [fac(1, "멀리", 0.0315, 0)], me: { latitude: 35.68 - 0.0035, longitude: 139.76 }, region: { ...region, latitude: 35.68 - 0.0035 } });
  expect(screen.queryByText("가장 가까운 곳")).toBeNull();
  expect(screen.getByText(/^도보 \d+분 · 3\.9km$/)).toBeTruthy();
});

test("같은 자리(0m)도 도보 최소 1분", () => {
  renderView({ items: [fac(1, "바로 여기", 0, 0), fac(2, "건너편", 0.0005, 0)], me: ME });
  expect(screen.getByText("도보 1분 · 0m")).toBeTruthy();
});

test("내 위치 없이 서버 거리 1500m는 '중심에서 1.5km', name_ko가 비면 원래 이름", () => {
  renderView({ items: [fac(1, "", 0, 1500)] });
  expect(screen.getByText("중심에서 1.5km")).toBeTruthy();
  expect(screen.getByText("name1")).toBeTruthy();
});

test("가장 가까운 곳 설명: 한글이면 한 줄로, 일본어면 숨김", () => {
  const { rerender } = renderView({ items: [fac(1, "역 락커", 0, 0, { description: "개찰구 앞" })], me: ME });
  expect(screen.getByText("개찰구 앞")).toBeTruthy();
  rerender(<FacilityScreenView {...props} items={[fac(1, "역 락커", 0, 0, { description: "改札前" })]} />);
  expect(screen.queryByText("改札前")).toBeNull();
});

test("가장 가까운 곳 이름 누르면 onPressItem, 길 찾기는 도보 구글 지도 주소", async () => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  renderView({ items: [fac(7, "신주쿠 락커", 0.001, 0)], me: ME });
  fireEvent.press(screen.getByText("신주쿠 락커"));
  expect(props.onPressItem).toHaveBeenCalledWith(7);
  fireEvent.press(screen.getByText("길 찾기"));
  expect(open).toHaveBeenCalledWith("https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=35.681,139.76");
  open.mockRestore();
});

test("길 찾기를 열 수 없으면 '열 수 없어요' 알림", async () => {
  const open = jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("no app"));
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  renderView({ items: [fac(7, "신주쿠 락커", 0.001, 0)], me: ME });
  fireEvent.press(screen.getByText("길 찾기"));
  await waitFor(() => expect(alert).toHaveBeenCalledWith("열 수 없어요", "이 기기에서 열 수 있는 앱이 없어요."));
  open.mockRestore();
  alert.mockRestore();
});

test("가장 가까운 곳이 없으면 도시 칩이 위에('다른 도시' 없음), 누르면 onSelectCity", () => {
  renderView({ items: [fac(1, "가", 0, 100)] });
  expect(screen.queryByText("다른 도시")).toBeNull();
  fireEvent.press(screen.getByText("오사카"));
  expect(props.onSelectCity).toHaveBeenCalledWith("Osaka");
});

test("가장 가까운 곳이 있으면 도시 칩은 목록 아래 '다른 도시'로, 도시 없는 종류면 둘 다 없음", () => {
  const { rerender } = renderView({ items: [fac(1, "가", 0, 0), fac(2, "나", 0.002, 0)], me: ME });
  expect(screen.getByText("다른 도시")).toBeTruthy();
  expect(screen.getByText("도쿄")).toBeTruthy();
  rerender(<FacilityScreenView {...props} kind={kindNoCity} />);
  expect(screen.queryByText("다른 도시")).toBeNull();
  expect(screen.queryByText("도쿄")).toBeNull();
});

test("가장 가까운 곳 한 곳뿐이면 아래 목록이 비어도 '이 근처에는 없어요'를 안 띄움", () => {
  renderView({ items: [fac(1, "하나", 0, 0)], me: ME });
  expect(screen.getByText("가장 가까운 곳")).toBeTruthy();
  expect(screen.queryByText("이 근처에는 없어요")).toBeNull();
});

test("묶음 핀(멀리 떨어진 2곳)을 누르면 선택을 풀고 그 곳들로 확대", () => {
  // 같은 칸(0.12/ROWS) 안이지만 같은 자리는 아닌 두 곳
  const a = fac(1, "가", 0.0001, 0);
  const b = fac(2, "나", 0.0021, 0);
  renderView({ items: [a, b], region: { ...region, latitudeDelta: 1.2, longitudeDelta: 1.2 } });
  // 공통 지도 목이 ref를 자기 것(useImperativeHandle)으로 바꿔 끼움 — 그려진 뒤의 ref에 확대 함수를 심음
  (props.mapRef.current as unknown as { fitToCoordinates: jest.Mock }).fitToCoordinates = fitToCoordinates;
  fireEvent.press(screen.getByText("2"));
  expect(props.onSelectPin).toHaveBeenCalledWith(null);
  expect(fitToCoordinates).toHaveBeenCalledTimes(1);
  expect(fitToCoordinates.mock.calls[0][0]).toEqual([a, b]);
  expect(fitToCoordinates.mock.calls[0][1]).toMatchObject({ animated: true, edgePadding: { top: 120, right: 70, left: 70, bottom: Math.round(800 * 0.45) + 40 } });
});

test("같은 자리 묶음은 확대 대신 그 곳들을 골라 목록으로", () => {
  const a = fac(1, "가", 0, 0);
  const b = fac(2, "나", 0, 0);
  renderView({ items: [a, b] });
  fireEvent.press(screen.getByText("2"));
  expect(props.onSelectPin).toHaveBeenCalledWith([1, 2]);
  expect(fitToCoordinates).not.toHaveBeenCalled();
});

test("저장된 곳은 채운 하트, 아니면 빈 하트", () => {
  renderView({ items: [fac(1, "가", 0, 100), fac(2, "나", 0.05, 200)], isFavorite: (id: number) => id === 2 });
  expect(screen.getAllByLabelText("저장")).toHaveLength(2);
  const icons = screen.UNSAFE_root.findAll((n) => n.props.name === "heart" || n.props.name === "heart-outline").filter((n) => typeof n.type !== "string");
  const names = [...new Set(icons.map((n) => n.props.name))];
  expect(names.sort()).toEqual(["heart", "heart-outline"]);
});
