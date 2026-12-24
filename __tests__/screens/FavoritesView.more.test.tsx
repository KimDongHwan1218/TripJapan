// 저장한 곳 view 더 보기 — 기존 FavoritesScreen.test는 로딩·실패·빈 화면·카드 누르기·칩 0곳 정도라
// 도시 선택 줄과 도시 시트(고르기·닫기·체크), 종류 칩(selected·onCategory), 개수·홀수 칸 채우기, '지도에서 보기' 표시 조건,
// 지도 보기(점·묶음 핀·같은 자리 묶음, 장소 카드: 사진/빈 사진, 일본어 주소 숨김, 상세·닫기, 저장 푼 곳의 카드 사라짐)를 검증.
// 2026-12-24 오토파일럿 31차, 공통 목은 jest.setup.tsx(react-native-maps 목 포함)
import React from "react";
import { Image } from "react-native";
import { render, screen, fireEvent, act } from "@testing-library/react-native";
import { Marker } from "react-native-maps";
import FavoritesView, { type FavCard } from "@/screens/search/FavoritesScreen.view";
import type { FavoritePlace } from "@/contexts/FavoritesContext";

// SubTop 뒤로 버튼이 useNavigation을 부름(onBack을 주므로 실제로는 안 씀)
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
}));

const card = (id: number, extra: Partial<FavCard> = {}): FavCard => ({ id, name: `장소${id}`, sub: `관광 · 오사카`, uri: null, category: "관광", ...extra });
const fav = (id: number, latitude: number | null, longitude: number | null, extra: Partial<FavoritePlace> = {}): FavoritePlace => ({
  id,
  name: `장소${id}`,
  address: "오사카시 주오구",
  thumbnail_url: "",
  latitude,
  longitude,
  category: "관광",
  ...extra,
});

const base = {
  status: "ready" as "loading" | "error" | "empty" | "ready",
  view: "list" as "list" | "map",
  cities: [] as string[],
  city: "전체",
  onCity: jest.fn(),
  categories: [] as string[],
  category: "전체",
  onCategory: jest.fn(),
  cards: [card(1), card(2)],
  mapItems: [] as FavoritePlace[],
  onBack: jest.fn(),
  onOpenMap: jest.fn(),
  onRetry: jest.fn(),
  onPressPlace: jest.fn(),
};

beforeEach(() => jest.clearAllMocks());

describe("목록 보기 — 머리(도시 줄·종류 칩·개수)", () => {
  test("제목 '저장한 곳', 뒤로 → onBack", () => {
    render(<FavoritesView {...base} />);
    expect(screen.getByText("저장한 곳")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("뒤로"));
    expect(base.onBack).toHaveBeenCalledTimes(1);
  });

  test("도시·종류가 모두 없으면 거르기 줄 없이 개수만", () => {
    render(<FavoritesView {...base} />);
    expect(screen.queryByText(" · 바꾸기")).toBeNull();
    expect(screen.getByText("2곳")).toBeTruthy();
  });

  test("도시가 '전체'면 '모든 도시', 접근성 이름은 '도시 전체, 바꾸기'", () => {
    render(<FavoritesView {...base} cities={["전체", "오사카", "교토"]} />);
    expect(screen.getByText("모든 도시")).toBeTruthy();
    expect(screen.getByLabelText("도시 전체, 바꾸기")).toBeTruthy();
  });

  test("고른 도시가 있으면 그 이름", () => {
    render(<FavoritesView {...base} cities={["전체", "오사카"]} city="오사카" />);
    expect(screen.getByLabelText("도시 오사카, 바꾸기")).toBeTruthy();
    expect(screen.queryByText("모든 도시")).toBeNull();
  });

  test("종류 칩만 있고 도시가 없으면 도시 줄은 숨김", () => {
    render(<FavoritesView {...base} categories={["전체", "관광"]} />);
    expect(screen.queryByText(" · 바꾸기")).toBeNull();
    expect(screen.getByText("관광")).toBeTruthy();
  });

  test("고른 종류 칩만 selected, 누르면 onCategory(그 종류)", () => {
    render(<FavoritesView {...base} categories={["전체", "관광", "맛집"]} category="관광" />);
    const chips = screen.getAllByRole("button").filter((b) => b.props.accessibilityState?.selected !== undefined);
    expect(chips.filter((c) => c.props.accessibilityState.selected)).toHaveLength(1);
    fireEvent.press(screen.getByText("맛집"));
    expect(base.onCategory).toHaveBeenCalledWith("맛집");
  });

  test("개수는 홀수 칸 채우기와 상관없이 실제 카드 수", () => {
    render(<FavoritesView {...base} cards={[card(1), card(2), card(3)]} />);
    expect(screen.getByText("3곳")).toBeTruthy();
    // 빈 칸은 카드가 아님 — 카드(접근성 이름=장소 이름)는 3개
    expect(screen.getAllByLabelText(/^장소\d$/)).toHaveLength(3);
  });
});

describe("도시 고르기 시트", () => {
  const cities = ["전체", "오사카", "교토"];

  test("처음엔 닫혀 있고, 도시 줄을 누르면 시트(제목 '도시', 목록)가 열림", () => {
    render(<FavoritesView {...base} cities={cities} city="오사카" />);
    expect(screen.queryByText("교토")).toBeNull();
    fireEvent.press(screen.getByLabelText("도시 오사카, 바꾸기"));
    expect(screen.getByText("도시")).toBeTruthy();
    expect(screen.getByText("교토")).toBeTruthy();
  });

  test("지금 고른 도시에만 체크 표시", () => {
    render(<FavoritesView {...base} cities={cities} city="오사카" />);
    fireEvent.press(screen.getByLabelText("도시 오사카, 바꾸기"));
    expect(screen.getAllByText("icon:checkmark")).toHaveLength(1);
  });

  test("도시를 고르면 onCity(그 도시) 후 시트가 닫힘", () => {
    render(<FavoritesView {...base} cities={cities} city="오사카" />);
    fireEvent.press(screen.getByLabelText("도시 오사카, 바꾸기"));
    fireEvent.press(screen.getByText("교토"));
    expect(base.onCity).toHaveBeenCalledWith("교토");
    expect(screen.queryByText("교토")).toBeNull();
  });

  test("시트 안 '전체'는 '모든 도시'로 보이고 고르면 onCity('전체')", () => {
    render(<FavoritesView {...base} cities={cities} city="오사카" />);
    fireEvent.press(screen.getByLabelText("도시 오사카, 바꾸기"));
    fireEvent.press(screen.getByText("모든 도시"));
    expect(base.onCity).toHaveBeenCalledWith("전체");
  });

  test("바깥(닫기)을 누르면 고르지 않고 닫힘", () => {
    render(<FavoritesView {...base} cities={cities} city="오사카" />);
    fireEvent.press(screen.getByLabelText("도시 오사카, 바꾸기"));
    fireEvent.press(screen.getByLabelText("닫기"));
    expect(base.onCity).not.toHaveBeenCalled();
    expect(screen.queryByText("교토")).toBeNull();
  });
});

describe("카드·지도 버튼", () => {
  test("카드에 이름·부제, 사진이 없으면 종류 아이콘", () => {
    render(<FavoritesView {...base} cards={[card(1, { sub: "맛집 · 교토", category: "맛집" }), card(2)]} />);
    expect(screen.getByText("장소1")).toBeTruthy();
    expect(screen.getByText("맛집 · 교토")).toBeTruthy();
    expect(screen.UNSAFE_queryAllByType(Image)).toHaveLength(0);
  });

  test("사진 주소가 있으면 사진, 저장 표시(흰 하트)는 카드마다", () => {
    render(<FavoritesView {...base} cards={[card(1, { uri: "https://cdn.test/1.jpg" }), card(2)]} />);
    expect(screen.UNSAFE_getAllByType(Image)).toHaveLength(1);
    expect(screen.getAllByText("icon:heart")).toHaveLength(2);
  });

  test("좌표 있는 곳이 하나라도 있으면 '지도에서 보기' → onOpenMap", () => {
    render(<FavoritesView {...base} mapItems={[fav(1, null, null), fav(2, 34.7, 135.5)]} />);
    fireEvent.press(screen.getByText("지도에서 보기"));
    expect(base.onOpenMap).toHaveBeenCalledTimes(1);
  });

  test("좌표가 모두 없으면 '지도에서 보기'를 숨김", () => {
    render(<FavoritesView {...base} mapItems={[fav(1, null, null)]} />);
    expect(screen.queryByText("지도에서 보기")).toBeNull();
  });

  test("상태가 empty면 목록·개수·지도 버튼 대신 빈 안내", () => {
    render(<FavoritesView {...base} status="empty" mapItems={[fav(1, 34.7, 135.5)]} />);
    expect(screen.queryByText("2곳")).toBeNull();
    expect(screen.queryByText("지도에서 보기")).toBeNull();
  });
});

describe("지도 보기", () => {
  // 첫 곳 중심 0.08 범위 → 3x3 칸(약 0.027) — 34.700/34.705는 같은 칸, 35.0은 다른 칸
  const near1 = fav(1, 34.7, 135.5, { name: "도톤보리", address: "오사카시 주오구 도톤보리", thumbnail_url: "https://cdn.test/d.jpg" });
  const near2 = fav(2, 34.705, 135.505, { name: "구로몬 시장" });
  const far = fav(3, 35.0, 135.8, { name: "후시미 이나리", address: "京都市伏見区", thumbnail_url: "https://dummy.image/x.jpg" });
  const markers = () => screen.UNSAFE_getAllByType(Marker as unknown as React.ComponentType);
  const pressMarker = (i: number) => act(() => (markers()[i].props as { onPress: () => void }).onPress());

  test("목록 대신 지도, 카드·개수는 없음", () => {
    render(<FavoritesView {...base} view="map" mapItems={[near1, far]} />);
    expect(screen.getByTestId("map")).toBeTruthy();
    expect(screen.queryByText("2곳")).toBeNull();
  });

  test("좌표 없는 곳은 핀에서 빠짐", () => {
    render(<FavoritesView {...base} view="map" mapItems={[near1, far, fav(4, null, null)]} />);
    expect(markers()).toHaveLength(2);
  });

  test("가까운 두 곳은 숫자 핀 '2' 하나로 묶임", () => {
    render(<FavoritesView {...base} view="map" mapItems={[near1, near2, far]} />);
    expect(markers()).toHaveLength(2);
    expect(screen.getByText("2")).toBeTruthy();
  });

  test("묶음 핀(같은 자리 아님)을 누르면 카드 대신 확대 — 카드 안 뜸", () => {
    render(<FavoritesView {...base} view="map" mapItems={[near1, near2]} />);
    pressMarker(0);
    expect(screen.queryByLabelText(/상세보기$/)).toBeNull();
  });

  test("같은 자리(20m 안) 묶음을 누르면 첫 곳 카드", () => {
    const same = fav(5, 34.70001, 135.50001, { name: "같은 건물 2층" });
    render(<FavoritesView {...base} view="map" mapItems={[near1, same]} />);
    expect(screen.getByText("2")).toBeTruthy();
    pressMarker(0);
    expect(screen.getByLabelText("도톤보리 상세보기")).toBeTruthy();
  });

  test("점 하나를 누르면 카드: 이름·한국어 주소·사진, 누르면 onPressPlace(id)", () => {
    render(<FavoritesView {...base} view="map" mapItems={[near1, far]} />);
    pressMarker(0);
    expect(screen.getByText("도톤보리")).toBeTruthy();
    expect(screen.getByText("오사카시 주오구 도톤보리")).toBeTruthy();
    expect(screen.UNSAFE_getAllByType(Image).some((i) => i.props.source?.uri === "https://cdn.test/d.jpg")).toBe(true);
    fireEvent.press(screen.getByLabelText("도톤보리 상세보기"));
    expect(base.onPressPlace).toHaveBeenCalledWith(1);
  });

  test("일본어 주소는 숨기고, 더미 사진은 빈 사진 아이콘", () => {
    render(<FavoritesView {...base} view="map" mapItems={[near1, far]} />);
    pressMarker(1);
    expect(screen.getByText("후시미 이나리")).toBeTruthy();
    expect(screen.queryByText("京都市伏見区")).toBeNull();
    expect(screen.getByText("icon:image-outline")).toBeTruthy();
    expect(screen.UNSAFE_queryAllByType(Image)).toHaveLength(0);
  });

  test("카드 닫기 버튼 → 카드 사라짐", () => {
    render(<FavoritesView {...base} view="map" mapItems={[near1, far]} />);
    pressMarker(0);
    fireEvent.press(screen.getByLabelText("장소 카드 닫기"));
    expect(screen.queryByLabelText("도톤보리 상세보기")).toBeNull();
  });

  test("지도 빈 곳을 누르면 카드 사라짐", () => {
    render(<FavoritesView {...base} view="map" mapItems={[near1, far]} />);
    pressMarker(0);
    fireEvent.press(screen.getByTestId("map"));
    expect(screen.queryByLabelText("도톤보리 상세보기")).toBeNull();
  });

  test("상세에서 저장을 풀고 돌아와 목록에서 빠지면 카드도 사라짐", () => {
    const { rerender } = render(<FavoritesView {...base} view="map" mapItems={[near1, far]} />);
    pressMarker(0);
    expect(screen.getByLabelText("도톤보리 상세보기")).toBeTruthy();
    rerender(<FavoritesView {...base} view="map" mapItems={[far]} />);
    expect(screen.queryByLabelText("도톤보리 상세보기")).toBeNull();
    expect(markers()).toHaveLength(1);
  });

  test("좌표가 하나도 없으면 핀 없이 지도만(기본 도시 중심)", () => {
    render(<FavoritesView {...base} view="map" mapItems={[fav(4, null, null)]} />);
    expect(screen.getByTestId("map")).toBeTruthy();
    expect(screen.UNSAFE_queryAllByType(Marker as unknown as React.ComponentType)).toHaveLength(0);
  });
});
