// 둘러보기 카테고리 지도 부분(screens/search/CategoryScreen.view) — 핀 묶음(한 곳·같은 건물 → 고르기, 여러 곳 → 확대),
// 지도 빈 곳 누름(핀 누름과 구분), 고른 핀 미리보기 카드, 내 일정 'N일' 딱지, 검색창 펼침·들어온 값이 바뀌면 다시 정함,
// '이 지역 다시 찾기', 리뷰만 있을 때 메타, 핫페퍼 출처 줄. 기존 CategoryScreen.test는 시트·정렬만 봄. 테스트 42차
import React, { createRef } from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import type MapView from "react-native-maps";
import CategoryScreenView from "@/screens/search/CategoryScreen.view";
import type { Place } from "@/screens/search/hooks/usePlaces";
import { PLACE_SORTS, type PlaceSort } from "@/domain/placeSort";

// 공통 목의 Marker는 onPress를 버림 — 여기선 핀 누름을 보려고 넘겨 줌
const mockFit = jest.fn();
jest.mock("react-native-maps", () => {
  const R = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  const MapView = R.forwardRef((props: { children?: React.ReactNode; onPress?: (e: unknown) => void }, ref: React.Ref<unknown>) => {
    R.useImperativeHandle(ref, () => ({ fitToCoordinates: mockFit, animateToRegion: () => {} }));
    return (
      <View testID="map" onPress={props.onPress}>
        {props.children}
      </View>
    );
  });
  const Marker = (props: { children?: React.ReactNode; onPress?: () => void; tappable?: boolean }) => (
    <View testID={props.tappable === false ? "plan-marker" : "marker"} onPress={props.onPress}>
      {props.children}
    </View>
  );
  return { __esModule: true, default: MapView, Marker };
});
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ goBack: jest.fn() }) }));
jest.mock("@/contexts/FavoritesContext", () => ({ useFavorites: () => ({ isFavorite: () => false, toggleFavorite: jest.fn() }) }));
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: jest.fn() }) }));

const region = { latitude: 35.68, longitude: 139.76, latitudeDelta: 0.1, longitudeDelta: 0.1 };
const base = {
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
  selected: null as string | null,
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
  myPlan: undefined as { id: number; latitude: number; longitude: number; day: number }[] | undefined,
};
type Over = Partial<typeof base>;
const layout = () => fireEvent(screen.root, "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 800 } } });
const renderView = (over: Over = {}) => {
  const r = render(<CategoryScreenView {...base} {...over} />);
  layout();
  return r;
};
const place = (id: number, lat: number | null, lng: number | null, extra: Partial<Place> = {}) =>
  ({ id, name: `곳${id}`, latitude: lat, longitude: lng, ...extra }) as Place;

beforeEach(() => jest.clearAllMocks());

describe("지도 핀", () => {
  test("높이를 재기 전엔 지도도 시트도 그리지 않음", () => {
    render(<CategoryScreenView {...base} places={[place(1, 35.68, 139.76)]} />);
    expect(screen.queryByTestId("map")).toBeNull();
    expect(screen.queryByTestId("place-card")).toBeNull();
  });

  test("좌표 없는 곳은 핀이 없음(목록엔 있음)", () => {
    renderView({ places: [place(1, 35.68, 139.76), place(2, null, null)] });
    expect(screen.getAllByTestId("marker")).toHaveLength(1);
    expect(screen.getAllByTestId("place-card")).toHaveLength(2);
  });

  test("한 곳짜리 핀을 누르면 그 곳을 고름", () => {
    renderView({ places: [place(1, 35.60, 139.60), place(2, 35.75, 139.90)] });
    const pins = screen.getAllByTestId("marker");
    expect(pins).toHaveLength(2);
    fireEvent.press(pins[1]);
    expect(base.onSelect).toHaveBeenCalledWith("2");
    expect(mockFit).not.toHaveBeenCalled();
  });

  test("가까운 여러 곳은 숫자 핀 하나, 누르면 선택을 지우고 그 곳들로 확대", () => {
    const a = place(1, 35.681, 139.761);
    const b = place(2, 35.683, 139.763);
    renderView({ places: [a, b] });
    const pins = screen.getAllByTestId("marker");
    expect(pins).toHaveLength(1);
    expect(screen.getByText("2")).toBeTruthy();
    fireEvent.press(pins[0]);
    expect(base.onSelect).toHaveBeenCalledWith(null);
    expect(mockFit).toHaveBeenCalledWith([a, b], expect.objectContaining({ animated: true }));
  });

  test("같은 건물(좌표 같음) 여러 곳은 확대 대신 첫 곳을 고름", () => {
    renderView({ places: [place(5, 35.68, 139.76), place(6, 35.68, 139.76)] });
    fireEvent.press(screen.getByTestId("marker"));
    expect(base.onSelect).toHaveBeenCalledWith("5");
    expect(mockFit).not.toHaveBeenCalled();
  });

  test("지도 빈 곳을 누르면 선택 해제, 핀 누름이 같이 온 건(안드로이드 marker-press) 무시", () => {
    renderView({ places: [place(1, 35.68, 139.76)] });
    fireEvent(screen.getByTestId("map"), "press", { nativeEvent: { action: "marker-press" } });
    expect(base.onSelect).not.toHaveBeenCalled();
    fireEvent(screen.getByTestId("map"), "press", { nativeEvent: {} });
    expect(base.onSelect).toHaveBeenCalledWith(null);
  });

  test("내 일정 장소는 'N일' 딱지(누를 수 없음)로 따로", () => {
    renderView({ myPlan: [{ id: 9, latitude: 35.7, longitude: 139.7, day: 2 }] });
    expect(screen.getByTestId("plan-marker")).toBeTruthy();
    expect(screen.getByText("2일")).toBeTruthy();
    expect(screen.queryByTestId("marker")).toBeNull();
  });
});

describe("고른 핀 미리보기", () => {
  test("고르면 이름·메타 카드, 누르면 onOpen", () => {
    const p = place(3, 35.68, 139.76, { name_ko: "센소지", avg_rating: 4.5, review_count: 12 } as Partial<Place>);
    renderView({ places: [p], selected: "3" });
    const card = screen.getByLabelText("센소지 보기");
    expect(screen.getAllByText("★4.5 (12)").length).toBeGreaterThanOrEqual(2); // 목록 카드 + 미리보기
    fireEvent.press(card);
    expect(base.onOpen).toHaveBeenCalledWith(p);
  });

  test("목록에 없는 id를 고르면(다시 받은 뒤 사라짐) 카드 없음", () => {
    renderView({ places: [place(3, 35.68, 139.76)], selected: "999" });
    expect(screen.queryByLabelText(/보기$/)).toBeNull();
  });
});

describe("위 줄·메타·출처", () => {
  test("돋보기를 누르면 검색창이 펼쳐지고, 들어온 값이 바뀌면 그 값대로 다시 정함", () => {
    const { rerender } = renderView();
    expect(screen.queryByPlaceholderText("이 지역에서 찾기")).toBeNull();
    fireEvent.press(screen.getByLabelText("이 지역에서 찾기"));
    expect(screen.getByPlaceholderText("이 지역에서 찾기")).toBeTruthy();
    // 홈 '더보기'가 새 종류로 다시 씀(검색으로 들어온 게 아님) → 제목으로 돌아감
    rerender(<CategoryScreenView {...base} paramsKey="cafe||Tokyo" title="카페" />);
    expect(screen.queryByPlaceholderText("이 지역에서 찾기")).toBeNull();
    expect(screen.getAllByText("카페")).toHaveLength(2); // 제목 + 칩
  });

  test("검색으로 들어오면 처음부터 펼침(들고 온 검색어), 입력은 onChangeInput", () => {
    renderView({ openSearch: true, input: "라멘" });
    const field = screen.getByPlaceholderText("이 지역에서 찾기");
    expect(field.props.value).toBe("라멘");
    fireEvent.changeText(field, "스시");
    expect(base.onChangeInput).toHaveBeenCalledWith("스시");
  });

  test("'이 지역 다시 찾기'는 showRedo일 때만, 누르면 onRedo", () => {
    const { rerender } = renderView();
    expect(screen.queryByLabelText("이 지역 다시 찾기")).toBeNull();
    rerender(<CategoryScreenView {...base} showRedo />);
    fireEvent.press(screen.getByLabelText("이 지역 다시 찾기"));
    expect(base.onRedo).toHaveBeenCalledTimes(1);
  });

  test("별점 없이 리뷰만 있으면 '리뷰 N', 300km 넘게 멀면 거리 생략", () => {
    const me = { latitude: 35.68, longitude: 139.76 };
    renderView({
      me,
      places: [
        place(1, 35.69, 139.76, { review_count: 3 } as Partial<Place>),
        place(2, 26.2, 127.7, { review_count: 4 } as Partial<Place>), // 오키나와 — 1500km 넘음
      ],
    });
    expect(screen.getByText(/^리뷰 3 · \d/)).toBeTruthy();
    expect(screen.getByText("리뷰 4")).toBeTruthy();
  });

  test("핫페퍼 사진이 하나라도 있으면 목록 끝에 출처, 없으면 없음", () => {
    const { rerender } = renderView({ places: [place(1, 35.68, 139.76)] });
    expect(screen.queryByRole("link")).toBeNull();
    rerender(
      <CategoryScreenView {...base} places={[place(1, 35.68, 139.76, { photo_credit: { text: "x" } } as unknown as Partial<Place>)]} />
    );
    expect(screen.getByRole("link")).toBeTruthy();
  });

  test("카테고리 칩을 누르면 onSelectCat(그 키)", () => {
    renderView();
    fireEvent.press(screen.getByText("맛집"));
    expect(base.onSelectCat).toHaveBeenCalledWith("restaurant");
  });
});
