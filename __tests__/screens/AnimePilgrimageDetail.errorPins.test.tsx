// 애니 성지 작품 상세 — 다시 받다 실패하면 지도에 예전 핀이 남던 문제(2026-12-25 테스트 41차 의심점).
// 오류 상태에선 아래 패널이 '불러오지 못했어요'이므로 위 지도도 핀을 그리지 않아야 한다. 정상일 땐 핀이 그대로.
import React from "react";
import { render, screen, act } from "@testing-library/react-native";
import AnimePilgrimageDetailScreen from "@/screens/search/AnimePilgrimageDetailScreen";

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
  useRoute: () => ({ params: { titleId: 5, titleName: "너의 이름은" } }),
}));

type Q = { data: { spots: unknown[]; cover: string } | null; loading: boolean; error: unknown; refresh: jest.Mock };
let mockQuery: Q;
jest.mock("@/screens/search/hooks/useAnimeSpots", () => ({ useAnimeSpots: () => mockQuery }));
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => ({ activeTrip: null }) }));
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: jest.fn() }) }));
jest.mock("@/contexts/FavoritesContext", () => ({
  useFavorites: () => ({ isFavorite: () => false, toggleFavorite: jest.fn() }),
}));

let mockMapProps: Record<string, any> = {};
const mockFit = jest.fn();
const mockAnimate = jest.fn();
jest.mock("react-native-maps", () => {
  const R = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  const MapView = R.forwardRef((props: Record<string, any>, ref: React.Ref<unknown>) => {
    mockMapProps = props;
    R.useImperativeHandle(ref, () => ({ fitToCoordinates: mockFit, animateToRegion: mockAnimate }));
    return <View testID="map">{props.children}</View>;
  });
  return { __esModule: true, default: MapView };
});
jest.mock("@/components/NumberMarker", () => {
  const { View } = jest.requireActual("react-native");
  return {
    SettledMarker: ({ children, coordinate }: any) => <View testID={`marker-${coordinate.latitude}`}>{children}</View>,
    CountPin: () => null,
  };
});

const TOKYO = { lat: 35.681236, lng: 139.767125 };
const spot = (id: number, name: string, lat: number) => ({
  id, place_id: id * 100, spot_id: null, name, theme_tags: null, detail_tags: null,
  latitude: lat, longitude: TOKYO.lng, description: null, scene_reference: null, source_url: null, cross_check_url: null,
  verification_grade: null, coordinate_status: null, photo_rights_status: null,
});
const SPOTS = [spot(1, "스가 신사 계단", TOKYO.lat), spot(2, "요쓰야 육교", TOKYO.lat + 0.05)];
const markers = () => screen.queryAllByTestId(/^marker-/);

beforeEach(() => {
  jest.clearAllMocks();
  mockMapProps = {};
});

test("정상이면 지도에 성지 핀이 그대로 그려짐", () => {
  mockQuery = { data: { spots: SPOTS, cover: "" }, loading: false, error: null, refresh: jest.fn() };
  render(<AnimePilgrimageDetailScreen />);
  expect(markers().length).toBeGreaterThan(0); // 가까운 두 곳은 넓은 지도에서 묶음 핀 하나로 보일 수 있음
  expect(screen.queryByText("성지 정보를 불러오지 못했어요")).toBeNull();
});

test("다시 받다 실패하면(예전 data가 남아 있어도) 오류 안내와 함께 지도 핀은 비우고 카메라도 안 맞춤", () => {
  mockQuery = { data: { spots: SPOTS, cover: "" }, loading: false, error: new Error("network"), refresh: jest.fn() };
  render(<AnimePilgrimageDetailScreen />);
  expect(screen.getByText("성지 정보를 불러오지 못했어요")).toBeTruthy();
  expect(markers()).toHaveLength(0);
  act(() => mockMapProps.onMapReady());
  expect(mockFit).not.toHaveBeenCalled();
  expect(mockAnimate).not.toHaveBeenCalled();
});
