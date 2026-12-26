// 애니 성지 작품 상세(AnimePilgrimageDetailScreen) — 한 파일 화면이라 데이터 훅(useAnimeSpots)만 목으로 갈아 끼우고 화면을 통째로 봄.
// 기존 __tests__/screens/AnimePilgrimageScreen.test.tsx는 로딩·오류·0곳만 봤음 → 여기선 화면 안쪽 분기:
// 머리 줄(성지 수·도시 수), 도시 칩 순서(내 여행 도시 먼저·많은 순·'그 밖의 지역' 맨 끝·한 도시면 숨김)와 고르기,
// 줄 요약(도심 거리·장면·출처), 하트(place_id 없으면 없음·저장 모양·실패 토스트), 성지 하나 보기(태그 나누기·출처·교차검증·목록으로),
// 지도(준비 뒤에만 카메라 맞춤·한 곳이면 동네 크기·칩 바꾸면 다시 맞춤·묶음 핀 누르면 확대·다시 받으면 지도 준비 다시 기다림).
// 끝에 fetchAnimeSpots 경계(주소 고르기·배열 아닌 응답·실패 응답). 2026-12-26 오토파일럿(tests-screens-83). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react-native";
import AnimePilgrimageDetailScreen from "@/screens/search/AnimePilgrimageDetailScreen";
import type { AnimeSpot } from "@/screens/search/hooks/useAnimeSpots";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: { titleId: 7, titleName: "스즈메의 문단속" } }),
}));

type HookState = { data: { spots: AnimeSpot[]; cover: string } | null; loading: boolean; error: string | null; refresh: jest.Mock };
let mockState: HookState;
jest.mock("@/screens/search/hooks/useAnimeSpots", () => ({
  ...jest.requireActual("@/screens/search/hooks/useAnimeSpots"),
  useAnimeSpots: () => mockState,
}));

const mockFavSet = new Set<number>();
const mockToggle = jest.fn(async (_p: unknown) => {});
jest.mock("@/contexts/FavoritesContext", () => ({
  useFavorites: () => ({ isFavorite: (id: number) => mockFavSet.has(id), toggleFavorite: mockToggle }),
}));
const mockToast = jest.fn();
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockToast }) }));
let mockTrip: { city: string } | null = null;
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => ({ activeTrip: mockTrip }) }));
const mockOpenLink = jest.fn();
jest.mock("@/utils/openLink", () => ({ openLink: (...a: unknown[]) => mockOpenLink(...a) }));

// 지도: 공통 목 대신 props와 ref 메서드를 잡는 가짜. 핀은 testID="marker"로 그려 지금 props를 읽음
const mockMapRef = { fitToCoordinates: jest.fn(), animateToRegion: jest.fn() };
let mockMapProps: any = null;
jest.mock("react-native-maps", () => {
  const R = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  const MapView = R.forwardRef((props: any, ref: any) => {
    mockMapProps = props;
    R.useImperativeHandle(ref, () => mockMapRef);
    return <View testID="map">{props.children}</View>;
  });
  const Marker = (p: any) => (
    <View testID="marker" markerProps={p}>
      {p.children}
    </View>
  );
  return { __esModule: true, default: MapView, Marker };
});

// 도시 중심 좌표(constants/cities CITY_META)
const AT = {
  tokyo: { latitude: 35.681236, longitude: 139.767125 },
  osaka: { latitude: 34.6937, longitude: 135.5023 },
  hiroshima: { latitude: 34.3853, longitude: 132.4553 }, // 어느 여행 도시에서도 80km 밖 → '그 밖의 지역'
};
let nextId = 1;
const spot = (where: { latitude: number; longitude: number }, name: string, extra: Partial<AnimeSpot> = {}): AnimeSpot => ({
  id: nextId++,
  place_id: 1000 + nextId,
  spot_id: null,
  name,
  theme_tags: null,
  detail_tags: null,
  latitude: where.latitude,
  longitude: where.longitude,
  description: null,
  scene_reference: null,
  source_url: null,
  cross_check_url: null,
  verification_grade: null,
  coordinate_status: null,
  photo_rights_status: null,
  ...extra,
});
const near = (w: { latitude: number; longitude: number }, dLat: number) => ({ latitude: w.latitude + dLat, longitude: w.longitude });

const setSpots = (spots: AnimeSpot[], cover = "https://img/cover.jpg") => {
  mockState = { data: { spots, cover }, loading: false, error: null, refresh: jest.fn() };
};
const chipLabels = () => screen.queryAllByText(/^(도쿄|오사카|그 밖의 지역|요코하마) \d+$/).map((n) => n.props.children);
const chip = (label: string) => screen.getByRole("button", { name: label });
const markers = () => screen.queryAllByTestId("marker").map((m) => m.props.markerProps);
const zoomIn = () => act(() => mockMapProps.onRegionChangeComplete({ latitude: 35, longitude: 137, latitudeDelta: 0.0003, longitudeDelta: 0.0003 }));
const mapReady = () => act(() => mockMapProps.onMapReady());

beforeEach(() => {
  jest.clearAllMocks();
  mockFavSet.clear();
  mockTrip = null;
  mockMapProps = null;
  nextId = 1;
  setSpots([]);
});

describe("머리 줄·상태", () => {
  test("작품 이름과 '성지 N곳 · N개 도시'", () => {
    setSpots([spot(AT.tokyo, "가"), spot(AT.osaka, "나"), spot(AT.osaka, "다")]);
    render(<AnimePilgrimageDetailScreen />);
    expect(screen.getByText("스즈메의 문단속")).toBeTruthy();
    expect(screen.getByText("성지 3곳 · 2개 도시")).toBeTruthy();
  });

  test("전부 '그 밖의 지역'이면 도시 수 없이 '성지 N곳'", () => {
    setSpots([spot(AT.hiroshima, "히로시마 성지")]);
    render(<AnimePilgrimageDetailScreen />);
    expect(screen.getByText("성지 1곳")).toBeTruthy();
  });

  test("받는 중엔 지도 대신 스피너, 성지 수·칩 없음", () => {
    mockState = { data: null, loading: true, error: null, refresh: jest.fn() };
    render(<AnimePilgrimageDetailScreen />);
    expect(screen.queryByTestId("map")).toBeNull();
    expect(screen.queryByText(/^성지 \d+곳/)).toBeNull();
    expect(screen.getByText("성지 정보를 불러오는 중...")).toBeTruthy();
  });

  test("실패면 오류 안내, '다시 시도'는 refresh, 칩·성지 수 없음", () => {
    mockState = { data: { spots: [spot(AT.tokyo, "가"), spot(AT.osaka, "나")], cover: "" }, loading: false, error: "x", refresh: jest.fn() };
    render(<AnimePilgrimageDetailScreen />);
    expect(screen.getByText("성지 정보를 불러오지 못했어요")).toBeTruthy();
    expect(chipLabels()).toEqual([]);
    expect(screen.queryByText(/^성지 \d+곳/)).toBeNull();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(mockState.refresh).toHaveBeenCalledTimes(1);
  });

  test("오류가 남아 있어도 다시 받는 중이면 오류 대신 '불러오는 중'", () => {
    mockState = { data: null, loading: true, error: "x", refresh: jest.fn() };
    render(<AnimePilgrimageDetailScreen />);
    expect(screen.queryByText("성지 정보를 불러오지 못했어요")).toBeNull();
    expect(screen.getByText("성지 정보를 불러오는 중...")).toBeTruthy();
  });

  test("떠 있는 뒤로 버튼은 goBack", () => {
    render(<AnimePilgrimageDetailScreen />);
    fireEvent.press(screen.getByLabelText("뒤로"));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });

  test("성지 0곳이면 빈 안내·칩 없음·'성지 0곳'", () => {
    render(<AnimePilgrimageDetailScreen />);
    expect(screen.getByText("아직 등록된 성지가 없어요")).toBeTruthy();
    expect(screen.getByText("성지 0곳")).toBeTruthy();
    expect(chipLabels()).toEqual([]);
  });
});

describe("도시 칩", () => {
  test("한 도시뿐이면 칩을 숨김", () => {
    setSpots([spot(AT.tokyo, "가"), spot(near(AT.tokyo, 0.01), "나")]);
    render(<AnimePilgrimageDetailScreen />);
    expect(chipLabels()).toEqual([]);
    expect(screen.getByText("가")).toBeTruthy();
    expect(screen.getByText("나")).toBeTruthy();
  });

  test("성지 많은 도시 순, 라벨은 '도시 N'", () => {
    setSpots([spot(AT.tokyo, "도1"), spot(AT.osaka, "오1"), spot(AT.osaka, "오2"), spot(AT.osaka, "오3"), spot(AT.tokyo, "도2")]);
    render(<AnimePilgrimageDetailScreen />);
    expect(chipLabels()).toEqual(["오사카 3", "도쿄 2"]);
  });

  test("내 여행 도시는 성지가 적어도 맨 앞", () => {
    mockTrip = { city: "Tokyo" };
    setSpots([spot(AT.tokyo, "도1"), spot(AT.osaka, "오1"), spot(AT.osaka, "오2")]);
    render(<AnimePilgrimageDetailScreen />);
    expect(chipLabels()).toEqual(["도쿄 1", "오사카 2"]);
  });

  test("'그 밖의 지역'은 가장 많아도 맨 끝", () => {
    setSpots([spot(AT.hiroshima, "히1"), spot(AT.hiroshima, "히2"), spot(AT.hiroshima, "히3"), spot(AT.tokyo, "도1")]);
    render(<AnimePilgrimageDetailScreen />);
    expect(chipLabels()).toEqual(["도쿄 1", "그 밖의 지역 3"]);
  });

  test("여행 도시에 성지가 없으면 그냥 많은 순", () => {
    mockTrip = { city: "Yokohama" };
    setSpots([spot(AT.tokyo, "도1"), spot(AT.osaka, "오1"), spot(AT.osaka, "오2")]);
    render(<AnimePilgrimageDetailScreen />);
    expect(chipLabels()).toEqual(["오사카 2", "도쿄 1"]);
  });

  test("처음엔 첫 칩이 골라져 있고 그 도시 성지만 줄에 보임", () => {
    setSpots([spot(AT.tokyo, "도1"), spot(AT.osaka, "오1"), spot(AT.osaka, "오2")]);
    render(<AnimePilgrimageDetailScreen />);
    expect(chip("오사카 2").props.accessibilityState.selected).toBe(true);
    expect(chip("도쿄 1").props.accessibilityState.selected).toBe(false);
    expect(screen.getByText("오1")).toBeTruthy();
    expect(screen.queryByText("도1")).toBeNull();
  });

  test("다른 칩을 누르면 줄과 골라진 칩이 바뀜", () => {
    setSpots([spot(AT.tokyo, "도1"), spot(AT.osaka, "오1"), spot(AT.osaka, "오2")]);
    render(<AnimePilgrimageDetailScreen />);
    fireEvent.press(chip("도쿄 1"));
    expect(screen.getByText("도1")).toBeTruthy();
    expect(screen.queryByText("오1")).toBeNull();
    expect(chip("도쿄 1").props.accessibilityState.selected).toBe(true);
    expect(chip("오사카 2").props.accessibilityState.selected).toBe(false);
  });

  test("성지 하나를 보던 중 칩을 누르면 목록으로 돌아옴", () => {
    setSpots([spot(AT.tokyo, "도1"), spot(AT.osaka, "오1", { description: "오사카 설명" }), spot(AT.osaka, "오2")]);
    render(<AnimePilgrimageDetailScreen />);
    fireEvent.press(screen.getByText("오1"));
    expect(screen.getByText("오사카 설명")).toBeTruthy();
    fireEvent.press(chip("도쿄 1"));
    expect(screen.queryByText("오사카 설명")).toBeNull();
    expect(screen.getByText("도1")).toBeTruthy();
  });
});

describe("성지 줄", () => {
  test("도시 중심이면 '도심 0m'", () => {
    setSpots([spot(AT.tokyo, "도쿄역")]);
    render(<AnimePilgrimageDetailScreen />);
    expect(screen.getByText("도심 0m")).toBeTruthy();
  });

  test("중심에서 약 1.1km면 '도심 1.1km'", () => {
    setSpots([spot(near(AT.tokyo, 0.01), "조금 북쪽")]);
    render(<AnimePilgrimageDetailScreen />);
    expect(screen.getByText("도심 1.1km")).toBeTruthy();
  });

  test("'그 밖의 지역' 성지는 도심 거리를 쓰지 않음", () => {
    setSpots([spot(AT.hiroshima, "먼 곳", { scene_reference: "1화" })]);
    render(<AnimePilgrimageDetailScreen />);
    expect(screen.queryByText(/^도심/)).toBeNull();
    expect(screen.getByText("1화")).toBeTruthy();
  });

  test("장면과 출처가 있으면 '도심 · 장면 · 출처 보기', 출처를 누르면 그 주소를 엶", () => {
    setSpots([spot(AT.tokyo, "가", { scene_reference: "3화 계단", source_url: "https://src/a" })]);
    render(<AnimePilgrimageDetailScreen />);
    expect(screen.getByText("도심 0m · ")).toBeTruthy();
    expect(screen.getByText("3화 계단 · ")).toBeTruthy();
    fireEvent.press(screen.getByText("출처 보기 ↗"));
    expect(mockOpenLink).toHaveBeenCalledWith("https://src/a");
  });

  test("장면만 있으면 장면 뒤엔 구분점 없음", () => {
    setSpots([spot(AT.tokyo, "가", { scene_reference: "5화" })]);
    render(<AnimePilgrimageDetailScreen />);
    expect(screen.getByText("5화")).toBeTruthy();
    expect(screen.queryByText("출처 보기 ↗")).toBeNull();
  });

  test("place_id가 없는 성지는 하트가 없음", () => {
    setSpots([spot(AT.tokyo, "연결 안 됨", { place_id: null })]);
    render(<AnimePilgrimageDetailScreen />);
    expect(screen.queryByLabelText("연결 안 됨 저장")).toBeNull();
    expect(screen.queryByText("icon:heart-outline")).toBeNull();
  });

  test("하트 라벨·모양은 저장 여부를 따름", () => {
    const a = spot(AT.tokyo, "저장됨");
    const b = spot(AT.tokyo, "안 됨");
    mockFavSet.add(a.place_id!);
    setSpots([a, b]);
    render(<AnimePilgrimageDetailScreen />);
    expect(screen.getByLabelText("저장됨 저장 취소")).toBeTruthy();
    expect(screen.getByLabelText("안 됨 저장")).toBeTruthy();
    expect(screen.getByText("icon:heart")).toBeTruthy();
    expect(screen.getByText("icon:heart-outline")).toBeTruthy();
  });

  test("하트를 누르면 즐겨찾기 모양(작품 표지·anime·title_id 글자)으로 저장", async () => {
    const a = spot(AT.osaka, "도톤보리", { place_id: 555 });
    setSpots([a], "https://img/suzume.jpg");
    render(<AnimePilgrimageDetailScreen />);
    await act(async () => fireEvent.press(screen.getByLabelText("도톤보리 저장")));
    expect(mockToggle).toHaveBeenCalledWith({
      id: 555,
      name: "도톤보리",
      address: "",
      thumbnail_url: "https://img/suzume.jpg",
      latitude: AT.osaka.latitude,
      longitude: AT.osaka.longitude,
      category: "anime",
      title_id: "7",
    });
    expect(mockToast).not.toHaveBeenCalled();
  });

  test("저장이 실패하면 오류 토스트", async () => {
    mockToggle.mockRejectedValueOnce(new Error("net"));
    setSpots([spot(AT.tokyo, "가")]);
    render(<AnimePilgrimageDetailScreen />);
    await act(async () => fireEvent.press(screen.getByLabelText("가 저장")));
    expect(mockToast).toHaveBeenCalledWith("저장하지 못했어요. 잠시 후 다시 해주세요.", "error");
  });

  test("하트를 눌러도 성지 하나 보기로 넘어가지 않음", async () => {
    setSpots([spot(AT.tokyo, "가", { description: "설명" })]);
    render(<AnimePilgrimageDetailScreen />);
    await act(async () => fireEvent.press(screen.getByLabelText("가 저장")));
    expect(screen.queryByText("설명")).toBeNull();
    expect(screen.queryByLabelText("성지 목록으로")).toBeNull();
  });
});

describe("성지 하나 보기", () => {
  test("줄을 누르면 이름·장면·설명과 '목록' 버튼, 다른 줄은 사라짐", () => {
    setSpots([spot(AT.tokyo, "스가 신사", { scene_reference: "마지막 장면", description: "계단이 유명" }), spot(AT.tokyo, "다른 곳")]);
    render(<AnimePilgrimageDetailScreen />);
    fireEvent.press(screen.getByText("스가 신사"));
    expect(screen.getByLabelText("성지 목록으로")).toBeTruthy();
    expect(screen.getByText("마지막 장면")).toBeTruthy();
    expect(screen.getByText("계단이 유명")).toBeTruthy();
    expect(screen.queryByText("다른 곳")).toBeNull();
  });

  test("줄을 누르면 지도를 그 성지로 0.02 크기·300ms 옮김", () => {
    const a = spot(near(AT.tokyo, 0.005), "가");
    setSpots([a, spot(AT.tokyo, "나")]);
    render(<AnimePilgrimageDetailScreen />);
    fireEvent.press(screen.getByText("가"));
    expect(mockMapRef.animateToRegion).toHaveBeenCalledWith({ latitude: a.latitude, longitude: a.longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 300);
  });

  test("태그는 '/'로 나눠 공백·빈 칸을 버림", () => {
    setSpots([spot(AT.tokyo, "가", { detail_tags: " 신사 / 계단 // 야경 / " })]);
    render(<AnimePilgrimageDetailScreen />);
    fireEvent.press(screen.getByText("가"));
    expect(screen.getByText("신사")).toBeTruthy();
    expect(screen.getByText("계단")).toBeTruthy();
    expect(screen.getByText("야경")).toBeTruthy();
    expect(screen.queryByText("")).toBeNull();
  });

  test("장면·설명·태그·출처가 없으면 이름과 목록 버튼만", () => {
    setSpots([spot(AT.tokyo, "빈 성지")]);
    render(<AnimePilgrimageDetailScreen />);
    fireEvent.press(screen.getByText("빈 성지"));
    expect(screen.getByText("빈 성지")).toBeTruthy();
    expect(screen.queryByText("icon:film-outline")).toBeNull();
    expect(screen.queryByText("출처 보기 ↗")).toBeNull();
    expect(screen.queryByText("교차검증 자료 ↗")).toBeNull();
  });

  test("출처·교차검증 링크는 각자 주소를 엶", () => {
    setSpots([spot(AT.tokyo, "가", { source_url: "https://src/1", cross_check_url: "https://check/1" })]);
    render(<AnimePilgrimageDetailScreen />);
    fireEvent.press(screen.getByText("가"));
    fireEvent.press(screen.getByText("출처 보기 ↗"));
    fireEvent.press(screen.getByText("교차검증 자료 ↗"));
    expect(mockOpenLink.mock.calls).toEqual([["https://src/1"], ["https://check/1"]]);
  });

  test("큰 하트('저장')도 같은 모양으로 저장", async () => {
    setSpots([spot(AT.tokyo, "가", { place_id: 42 })]);
    render(<AnimePilgrimageDetailScreen />);
    fireEvent.press(screen.getByText("가"));
    await act(async () => fireEvent.press(screen.getByLabelText("저장")));
    expect(mockToggle).toHaveBeenCalledWith(expect.objectContaining({ id: 42, category: "anime", title_id: "7" }));
  });

  test("'목록'을 누르면 줄 목록으로 돌아옴", () => {
    setSpots([spot(AT.tokyo, "가", { description: "설명" }), spot(AT.tokyo, "나")]);
    render(<AnimePilgrimageDetailScreen />);
    fireEvent.press(screen.getByText("가"));
    fireEvent.press(screen.getByLabelText("성지 목록으로"));
    expect(screen.queryByText("설명")).toBeNull();
    expect(screen.getByText("나")).toBeTruthy();
  });

  test("지도 빈 곳을 누르면 고른 성지를 풂", () => {
    setSpots([spot(AT.tokyo, "가", { description: "설명" }), spot(AT.tokyo, "나")]);
    render(<AnimePilgrimageDetailScreen />);
    fireEvent.press(screen.getByText("가"));
    act(() => mockMapProps.onPress());
    expect(screen.queryByText("설명")).toBeNull();
    expect(screen.getByText("나")).toBeTruthy();
  });
});

describe("지도", () => {
  test("지도가 준비되기 전엔 카메라를 맞추지 않음", () => {
    setSpots([spot(AT.tokyo, "가"), spot(near(AT.tokyo, 0.01), "나")]);
    render(<AnimePilgrimageDetailScreen />);
    expect(mockMapRef.fitToCoordinates).not.toHaveBeenCalled();
    expect(mockMapRef.animateToRegion).not.toHaveBeenCalled();
  });

  test("준비되면 보이는 도시 성지 좌표로 즉시(animated:false) 맞춤", () => {
    const a = spot(AT.tokyo, "가");
    const b = spot(near(AT.tokyo, 0.01), "나");
    setSpots([a, b, spot(AT.hiroshima, "먼 곳")]);
    render(<AnimePilgrimageDetailScreen />);
    mapReady();
    expect(mockMapRef.fitToCoordinates).toHaveBeenCalledTimes(1);
    expect(mockMapRef.fitToCoordinates).toHaveBeenCalledWith(
      [
        { latitude: a.latitude, longitude: a.longitude },
        { latitude: b.latitude, longitude: b.longitude },
      ],
      { edgePadding: { top: 40, right: 40, bottom: 40, left: 40 }, animated: false }
    );
  });

  test("보이는 도시 성지가 한 곳이면 fit 대신 동네 크기(0.02)로 바로 이동", () => {
    const a = spot(AT.osaka, "하나뿐");
    setSpots([a]);
    render(<AnimePilgrimageDetailScreen />);
    mapReady();
    expect(mockMapRef.fitToCoordinates).not.toHaveBeenCalled();
    expect(mockMapRef.animateToRegion).toHaveBeenCalledWith({ latitude: a.latitude, longitude: a.longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 0);
  });

  test("칩을 바꾸면 새 도시 성지로 다시 맞춤", () => {
    const t = spot(AT.tokyo, "도1");
    setSpots([t, spot(AT.osaka, "오1"), spot(near(AT.osaka, 0.01), "오2")]);
    render(<AnimePilgrimageDetailScreen />);
    mapReady();
    expect(mockMapRef.fitToCoordinates).toHaveBeenCalledTimes(1);
    fireEvent.press(chip("도쿄 1"));
    expect(mockMapRef.animateToRegion).toHaveBeenLastCalledWith({ latitude: t.latitude, longitude: t.longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 0);
  });

  test("일본 전체 크기에선 한 도시 성지가 숫자 핀 하나로 묶임", () => {
    setSpots([spot(AT.tokyo, "가"), spot(near(AT.tokyo, 0.01), "나"), spot(near(AT.tokyo, 0.02), "다")]);
    render(<AnimePilgrimageDetailScreen />);
    expect(markers()).toHaveLength(1);
    expect(screen.getByText("3")).toBeTruthy();
  });

  test("묶음 핀을 누르면 그 성지들로 확대(60 여백·animated)", () => {
    const list = [spot(AT.tokyo, "가"), spot(near(AT.tokyo, 0.01), "나")];
    setSpots(list);
    render(<AnimePilgrimageDetailScreen />);
    const stop = jest.fn();
    act(() => markers()[0].onPress({ stopPropagation: stop }));
    expect(stop).toHaveBeenCalled();
    expect(mockMapRef.fitToCoordinates).toHaveBeenCalledWith(list, { edgePadding: { top: 60, right: 60, bottom: 60, left: 60 }, animated: true });
    expect(screen.queryByLabelText("성지 목록으로")).toBeNull();
  });

  test("확대해서 풀린 핀 하나를 누르면 그 성지를 보여 줌(지도 onPress로 새지 않게 막음)", () => {
    setSpots([spot(AT.tokyo, "가", { description: "가 설명" }), spot(near(AT.tokyo, 0.01), "나", { description: "나 설명" })]);
    render(<AnimePilgrimageDetailScreen />);
    zoomIn();
    expect(markers()).toHaveLength(2);
    const stop = jest.fn();
    const m = markers().find((p) => p.coordinate.latitude > AT.tokyo.latitude + 0.005)!;
    act(() => m.onPress({ stopPropagation: stop }));
    expect(stop).toHaveBeenCalled();
    expect(screen.getByText("나 설명")).toBeTruthy();
    expect(mockMapRef.fitToCoordinates).not.toHaveBeenCalled();
  });

  test("같은 건물(20m 안) 묶음은 확대 대신 첫 성지를 보여 줌", () => {
    setSpots([spot(AT.tokyo, "가", { description: "가 설명" }), spot(near(AT.tokyo, 0.00005), "나")]);
    render(<AnimePilgrimageDetailScreen />);
    act(() => markers()[0].onPress({ stopPropagation: jest.fn() }));
    expect(screen.getByText("가 설명")).toBeTruthy();
    expect(mockMapRef.fitToCoordinates).not.toHaveBeenCalled();
  });

  test("다시 받는 동안 지도가 내려가면 새 지도의 onMapReady 전까진 맞추지 않음", () => {
    setSpots([spot(AT.tokyo, "가"), spot(near(AT.tokyo, 0.01), "나")]);
    const { rerender } = render(<AnimePilgrimageDetailScreen />);
    mapReady();
    expect(mockMapRef.fitToCoordinates).toHaveBeenCalledTimes(1);

    const data = { spots: [spot(AT.osaka, "오1"), spot(near(AT.osaka, 0.01), "오2")], cover: "" };
    mockState = { data, loading: true, error: null, refresh: jest.fn() };
    rerender(<AnimePilgrimageDetailScreen />);
    expect(screen.queryByTestId("map")).toBeNull();
    mockState = { data, loading: false, error: null, refresh: jest.fn() };
    rerender(<AnimePilgrimageDetailScreen />);
    expect(mockMapRef.fitToCoordinates).toHaveBeenCalledTimes(1);
    mapReady();
    expect(mockMapRef.fitToCoordinates).toHaveBeenCalledTimes(2);
  });
});

describe("fetchAnimeSpots(주소 고르기 firstUrl 포함)", () => {
  const { fetchAnimeSpots } = jest.requireActual("@/screens/search/hooks/useAnimeSpots");
  const fetchMock = jest.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  test("fetchAnimeSpots: 주소를 다듬고 표지가 없으면 빈 글자", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ spots: [{ id: 1, name: "가", source_url: "x ; https://s/1", cross_check_url: "없음" }] }),
    });
    const r = await fetchAnimeSpots(7);
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/anime-pilgrimage/titles/7/spots");
    expect(r.cover).toBe("");
    expect(r.spots[0]).toEqual(expect.objectContaining({ source_url: "https://s/1", cross_check_url: null }));
  });

  test("fetchAnimeSpots: spots가 배열이 아니면 0곳, 실패 응답이면 throw", async () => {
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ title: { cover_image_url: "https://c" }, spots: null }) });
    await expect(fetchAnimeSpots(1)).resolves.toEqual({ spots: [], cover: "https://c" });
    fetchMock.mockResolvedValueOnce({ ok: false, status: 502, json: async () => ({}) });
    await expect(fetchAnimeSpots(1)).rejects.toThrow("성지 목록 502");
  });
});
