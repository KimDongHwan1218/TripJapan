// 애니 성지 작품 상세 — 한 파일 화면이라 useAnimeSpots·지도·마커·즐겨찾기를 목으로 두고 화면이 고르는 값을 직접 본다.
// 기존 AnimePilgrimageScreen.test(5차)는 fetch 목으로 로딩·오류·빈 상태만 봄. 여기서는
// 도시 칩 순서(내 여행 도시 먼저·많은 순·'그 밖의 지역' 끝), 칩 바꾸기, 줄 요약(도심 거리·장면·출처), 고른 성지 상세(태그·출처·교차검증·목록으로),
// 하트(place_id 없으면 없음·저장 값·실패 토스트), 지도 카메라(mapReady 뒤 맞춤·한 곳이면 동네 크기·다시 시도 후 다시 기다림), 마커 누르기.
// 2026-12-25 오토파일럿(tests-screens-41). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react-native";
import AnimePilgrimageDetailScreen from "@/screens/search/AnimePilgrimageDetailScreen";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: { titleId: 5, titleName: "너의 이름은" } }),
}));

type Q = { data: { spots: unknown[]; cover: string } | null; loading: boolean; error: unknown; refresh: jest.Mock };
let mockQuery: Q;
const mockUseAnimeSpots = jest.fn((_id: unknown) => mockQuery);
jest.mock("@/screens/search/hooks/useAnimeSpots", () => ({ useAnimeSpots: (id: unknown) => mockUseAnimeSpots(id) }));

let mockTrip: { activeTrip: { city: string } | null } = { activeTrip: null };
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => mockTrip }));
const mockToast = jest.fn();
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockToast }) }));
let mockFavIds = new Set<number>();
const mockToggle = jest.fn(async (_p: unknown) => {});
jest.mock("@/contexts/FavoritesContext", () => ({
  useFavorites: () => ({ isFavorite: (id: number) => mockFavIds.has(id), toggleFavorite: mockToggle }),
}));
const mockOpenLink = jest.fn();
jest.mock("@/utils/openLink", () => ({ openLink: (...a: unknown[]) => mockOpenLink(...a) }));

// 지도: props와 ref 호출을 잡음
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
  const { Pressable, Text } = jest.requireActual("react-native");
  return {
    SettledMarker: ({ children, onPress, coordinate }: any) => (
      <Pressable testID={`marker-${coordinate.latitude}`} onPress={() => onPress({ stopPropagation: () => {} })}>{children}</Pressable>
    ),
    CountPin: ({ count }: { count: number }) => <Text>{`count:${count}`}</Text>,
  };
});
jest.mock("@/components/ui/Spinner", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return ({ onRetry }: { onRetry?: () => void }) => (
    <Pressable onPress={onRetry}><Text>스피너</Text></Pressable>
  );
});

// 도시 중심 좌표(CITY_META) 그대로 — 도심 거리 0m
const TOKYO = { lat: 35.681236, lng: 139.767125 };
const OSAKA = { lat: 34.6937, lng: 135.5023 };
const FAR = { lat: 39.7, lng: 140.1 }; // 아키타 근처 — 80km 안에 TripCity 없음

const spot = (id: number, name: string, at: { lat: number; lng: number }, over: Record<string, unknown> = {}) => ({
  id, place_id: id * 100, spot_id: null, name, theme_tags: null, detail_tags: null,
  latitude: at.lat, longitude: at.lng, description: null, scene_reference: null, source_url: null, cross_check_url: null,
  verification_grade: null, coordinate_status: null, photo_rights_status: null, ...over,
});
const loaded = (spots: unknown[], cover = "https://img/cover.jpg"): Q => ({ data: { spots, cover }, loading: false, error: null, refresh: jest.fn() });
const MIXED = [
  spot(1, "스가 신사 계단", TOKYO),
  spot(2, "요쓰야 육교", { lat: TOKYO.lat + 0.01, lng: TOKYO.lng }),
  spot(3, "신주쿠 거리", { lat: TOKYO.lat + 0.02, lng: TOKYO.lng }),
  spot(4, "오사카 다리", OSAKA),
  spot(5, "먼 마을 역", FAR),
  spot(6, "먼 마을 다리", { lat: FAR.lat + 0.01, lng: FAR.lng }),
];
const chipLabels = () => screen.queryAllByText(/^(도쿄|오사카|그 밖의 지역) \d+$/).map((n) => n.props.children);
const rowNames = () => screen.queryAllByText(/(계단|육교|거리|다리|역)$/).map((n) => n.props.children);

beforeEach(() => {
  jest.clearAllMocks();
  mockTrip = { activeTrip: null };
  mockFavIds = new Set();
  mockMapProps = {};
});

describe("도시 칩·줄 목록", () => {
  test("작품 id로 받고, 칩은 많은 순 + '그 밖의 지역'은 더 많아도 끝, 머리는 성지 수·도시 수, 첫 칩(도쿄)만 목록", () => {
    mockQuery = loaded(MIXED);
    render(<AnimePilgrimageDetailScreen />);
    expect(mockUseAnimeSpots).toHaveBeenCalledWith(5);
    expect(screen.getByText("너의 이름은")).toBeTruthy();
    expect(screen.getByText("성지 6곳 · 2개 도시")).toBeTruthy();
    expect(chipLabels()).toEqual(["도쿄 3", "오사카 1", "그 밖의 지역 2"]);
    expect(rowNames()).toEqual(["스가 신사 계단", "요쓰야 육교", "신주쿠 거리"]);
  });

  test("칩을 누르면 그 도시 성지만, 지도도 그 도시 좌표로 다시 맞춤", () => {
    mockQuery = loaded(MIXED);
    render(<AnimePilgrimageDetailScreen />);
    act(() => mockMapProps.onMapReady());
    expect(mockFit).toHaveBeenLastCalledWith(
      [
        { latitude: TOKYO.lat, longitude: TOKYO.lng },
        { latitude: TOKYO.lat + 0.01, longitude: TOKYO.lng },
        { latitude: TOKYO.lat + 0.02, longitude: TOKYO.lng },
      ],
      { edgePadding: { top: 40, right: 40, bottom: 40, left: 40 }, animated: false }
    );
    fireEvent.press(screen.getByText("그 밖의 지역 2"));
    expect(rowNames()).toEqual(["먼 마을 역", "먼 마을 다리"]);
    expect(mockFit).toHaveBeenLastCalledWith(
      [
        { latitude: FAR.lat, longitude: FAR.lng },
        { latitude: FAR.lat + 0.01, longitude: FAR.lng },
      ],
      expect.objectContaining({ animated: false })
    );
    // 성지 한 곳뿐인 도시는 fitToCoordinates(최대 확대) 대신 동네 크기로 바로 이동
    mockFit.mockClear();
    fireEvent.press(screen.getByText("오사카 1"));
    expect(rowNames()).toEqual(["오사카 다리"]);
    expect(mockFit).not.toHaveBeenCalled();
    expect(mockAnimate).toHaveBeenLastCalledWith({ latitude: OSAKA.lat, longitude: OSAKA.lng, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 0);
  });

  test("지도가 준비되기 전에는 카메라를 건드리지 않음", () => {
    mockQuery = loaded(MIXED);
    render(<AnimePilgrimageDetailScreen />);
    expect(mockFit).not.toHaveBeenCalled();
    expect(mockAnimate).not.toHaveBeenCalled();
  });

  test("내 여행 도시가 있으면 그 칩이 맨 앞·기본 선택(성지가 적어도)", () => {
    mockTrip = { activeTrip: { city: "Osaka" } };
    mockQuery = loaded(MIXED);
    render(<AnimePilgrimageDetailScreen />);
    expect(chipLabels()).toEqual(["오사카 1", "도쿄 3", "그 밖의 지역 2"]);
    expect(rowNames()).toEqual(["오사카 다리"]);
  });

  test("묶음이 하나면 칩 없음, 도시 밖 성지뿐이면 머리에 '개 도시' 없음", () => {
    mockQuery = loaded([spot(5, "먼 마을 역", FAR)]);
    render(<AnimePilgrimageDetailScreen />);
    expect(screen.getByText("성지 1곳")).toBeTruthy();
    expect(chipLabels()).toEqual([]);
    expect(rowNames()).toEqual(["먼 마을 역"]);
  });

  test("줄 요약: 도시 안 성지는 '도심 0m · ', 장면 · 출처 보기 → openLink, 도시 밖 성지는 거리 없음", () => {
    mockQuery = loaded([
      spot(1, "스가 신사 계단", TOKYO, { scene_reference: "마지막 장면", source_url: "https://src/1" }),
      spot(5, "먼 마을 역", FAR, { scene_reference: "엔딩" }),
    ]);
    render(<AnimePilgrimageDetailScreen />);
    expect(screen.getByText("도심 0m · ")).toBeTruthy();
    expect(screen.getByText("마지막 장면 · ")).toBeTruthy();
    fireEvent.press(screen.getByText("출처 보기 ↗"));
    expect(mockOpenLink).toHaveBeenCalledWith("https://src/1");
    fireEvent.press(screen.getByText("그 밖의 지역 1"));
    expect(screen.getByText("엔딩")).toBeTruthy(); // 출처가 없으면 ' · '도 안 붙음
    expect(screen.queryByText(/^도심/)).toBeNull();
  });
});

describe("고른 성지·하트", () => {
  test("줄을 누르면 상세(장면·설명·'/'로 나눈 태그·출처·교차검증) + 지도 이동, '목록'으로 돌아옴", () => {
    mockQuery = loaded([
      spot(1, "스가 신사 계단", TOKYO, {
        scene_reference: "마지막 장면", description: "계단 위에서 만나는 곳", detail_tags: "계단 / 신사 // 야경 ",
        source_url: "https://src/1", cross_check_url: "https://check/1",
      }),
      spot(2, "요쓰야 육교", { lat: TOKYO.lat + 0.01, lng: TOKYO.lng }),
    ]);
    render(<AnimePilgrimageDetailScreen />);
    fireEvent.press(screen.getByText("스가 신사 계단"));
    expect(mockAnimate).toHaveBeenLastCalledWith({ latitude: TOKYO.lat, longitude: TOKYO.lng, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 300);
    expect(screen.queryByText("요쓰야 육교")).toBeNull();
    expect(screen.getByText("마지막 장면")).toBeTruthy();
    expect(screen.getByText("계단 위에서 만나는 곳")).toBeTruthy();
    expect(["계단", "신사", "야경"].every((t) => screen.getByText(t))).toBe(true);
    fireEvent.press(screen.getByText("교차검증 자료 ↗"));
    expect(mockOpenLink).toHaveBeenLastCalledWith("https://check/1");
    fireEvent.press(screen.getByText("출처 보기 ↗"));
    expect(mockOpenLink).toHaveBeenLastCalledWith("https://src/1");
    fireEvent.press(screen.getByLabelText("성지 목록으로"));
    expect(screen.getByText("요쓰야 육교")).toBeTruthy();
  });

  test("장면·설명·태그·출처가 없는 성지는 그 줄들을 안 그림", () => {
    mockQuery = loaded([spot(1, "스가 신사 계단", TOKYO)]);
    render(<AnimePilgrimageDetailScreen />);
    fireEvent.press(screen.getByText("스가 신사 계단"));
    expect(screen.getByLabelText("성지 목록으로")).toBeTruthy();
    expect(screen.queryByText("출처 보기 ↗")).toBeNull();
    expect(screen.queryByText("교차검증 자료 ↗")).toBeNull();
    expect(screen.queryByText("icon:film-outline")).toBeNull();
  });

  test("place_id 없는 성지는 하트 없음, 저장한 곳은 '저장 취소' 라벨과 채운 하트", () => {
    mockFavIds = new Set([100]);
    mockQuery = loaded([spot(1, "스가 신사 계단", TOKYO), spot(2, "요쓰야 육교", { lat: TOKYO.lat + 0.01, lng: TOKYO.lng }, { place_id: null })]);
    render(<AnimePilgrimageDetailScreen />);
    expect(screen.getByLabelText("스가 신사 계단 저장 취소")).toBeTruthy();
    expect(screen.queryByLabelText(/요쓰야 육교 저장/)).toBeNull();
    expect(screen.getAllByText("icon:heart")).toHaveLength(1);
  });

  test("하트 → 작품 표지·작품 id를 붙인 즐겨찾기 값으로 토글, 실패면 오류 토스트", async () => {
    mockQuery = loaded([spot(1, "스가 신사 계단", TOKYO)], "https://img/cover.jpg");
    render(<AnimePilgrimageDetailScreen />);
    await act(async () => fireEvent.press(screen.getByLabelText("스가 신사 계단 저장")));
    expect(mockToggle).toHaveBeenCalledWith({
      id: 100, name: "스가 신사 계단", address: "", thumbnail_url: "https://img/cover.jpg",
      latitude: TOKYO.lat, longitude: TOKYO.lng, category: "anime", title_id: "5",
    });
    expect(mockToast).not.toHaveBeenCalled();

    mockToggle.mockRejectedValueOnce(new Error("x"));
    fireEvent.press(screen.getByText("스가 신사 계단"));
    await act(async () => fireEvent.press(screen.getByLabelText("저장")));
    expect(mockToast).toHaveBeenCalledWith("저장하지 못했어요. 잠시 후 다시 해주세요.", "error");
  });
});

describe("지도 마커·로딩·오류", () => {
  test("확대해 핀이 하나씩이면 마커를 눌러 그 성지 상세, 지도 빈 곳을 누르면 목록으로", () => {
    mockQuery = loaded(MIXED);
    render(<AnimePilgrimageDetailScreen />);
    act(() => mockMapProps.onRegionChangeComplete({ latitude: TOKYO.lat, longitude: TOKYO.lng, latitudeDelta: 0.01, longitudeDelta: 0.01 }));
    expect(screen.queryByText(/^count:/)).toBeNull();
    fireEvent.press(screen.getByTestId(`marker-${TOKYO.lat + 0.01}`));
    expect(screen.getByLabelText("성지 목록으로")).toBeTruthy();
    expect(screen.queryByText("스가 신사 계단")).toBeNull();
    act(() => mockMapProps.onPress());
    expect(screen.getByText("스가 신사 계단")).toBeTruthy();
  });

  test("멀리서 보면 묶음 핀(count) — 누르면 그 묶음 좌표로 확대(상세는 안 열림)", () => {
    mockQuery = loaded(MIXED);
    render(<AnimePilgrimageDetailScreen />);
    // 기본 지역(일본 전체)에서 도쿄 3곳은 한 칸
    expect(screen.getByText("count:3")).toBeTruthy();
    fireEvent.press(screen.getByText("count:3"));
    expect(mockFit).toHaveBeenLastCalledWith(
      expect.arrayContaining([expect.objectContaining({ name: "스가 신사 계단" })]),
      { edgePadding: { top: 60, right: 60, bottom: 60, left: 60 }, animated: true }
    );
    expect(screen.queryByLabelText("성지 목록으로")).toBeNull();
  });

  test("받는 중: 지도 대신 스피너(다시 시도 = refresh), 성지 수·칩 없음, '불러오는 중'", () => {
    mockQuery = { data: null, loading: true, error: null, refresh: jest.fn() };
    render(<AnimePilgrimageDetailScreen />);
    expect(screen.queryByTestId("map")).toBeNull();
    expect(screen.getByText("성지 정보를 불러오는 중...")).toBeTruthy();
    expect(screen.queryByText(/^성지 \d+곳/)).toBeNull();
    fireEvent.press(screen.getByText("스피너"));
    expect(mockQuery.refresh).toHaveBeenCalledTimes(1);
  });

  test("오류: 안내 + 다시 시도 = refresh, 이전 데이터가 있어도 성지 수·칩·목록 숨김", () => {
    mockQuery = { ...loaded(MIXED), error: new Error("x") };
    render(<AnimePilgrimageDetailScreen />);
    expect(screen.getByText("성지 정보를 불러오지 못했어요")).toBeTruthy();
    expect(screen.queryByText(/^성지 \d+곳/)).toBeNull();
    expect(chipLabels()).toEqual([]);
    expect(rowNames()).toEqual([]);
    fireEvent.press(screen.getByText("다시 시도"));
    expect(mockQuery.refresh).toHaveBeenCalledTimes(1);
  });

  test("다시 받는 동안 지도가 내려갔다 오면 새 onMapReady 뒤에야 카메라를 다시 맞춤", () => {
    mockQuery = loaded(MIXED);
    const r = render(<AnimePilgrimageDetailScreen />);
    act(() => mockMapProps.onMapReady());
    expect(mockFit).toHaveBeenCalledTimes(1);
    mockQuery = { ...mockQuery, loading: true };
    r.rerender(<AnimePilgrimageDetailScreen />);
    mockQuery = { ...mockQuery, loading: false, data: { spots: [...MIXED], cover: "" } };
    r.rerender(<AnimePilgrimageDetailScreen />);
    expect(mockFit).toHaveBeenCalledTimes(1);
    act(() => mockMapProps.onMapReady());
    expect(mockFit).toHaveBeenCalledTimes(2);
  });

  test("뒤로 버튼 → goBack", () => {
    mockQuery = loaded(MIXED);
    render(<AnimePilgrimageDetailScreen />);
    fireEvent.press(screen.getByLabelText(/뒤로/));
    expect(mockNav.goBack).toHaveBeenCalled();
  });
});
