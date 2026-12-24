// 저장한 곳(즐겨찾기) — view(로딩·실패·다시 시도·빈 화면·칩 0곳)와 container(실제 FavoritesProvider + fetch 목: 401·500이면
// 실패 화면, 다시 시도하면 다시 받아 카드를 그림). 2026-12-24 오토파일럿. 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import FavoritesView, { type FavCard } from "@/screens/search/FavoritesScreen.view";
import FavoritesContainer from "@/screens/search/FavoritesScreen.container";
import { FavoritesProvider, type FavoritePlace } from "@/contexts/FavoritesContext";
import AsyncStorage from "@react-native-async-storage/async-storage";

const mockNav = { goBack: jest.fn(), navigate: jest.fn(), getParent: () => null, dispatch: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: {} }),
  useFocusEffect: () => {},
}));
// 로그인한 사용자(토큰 있음) — 즐겨찾기는 서버 /favorites에서 받음
jest.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { id: 1 }, accessToken: "tok", refreshAccessToken: jest.fn() }),
}));
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => ({ activeTrip: null }) }));
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: jest.fn() }) }));

const viewBase = {
  status: "ready" as "loading" | "error" | "empty" | "ready",
  view: "list" as const,
  cities: [] as string[],
  city: "전체",
  onCity: jest.fn(),
  categories: [] as string[],
  category: "전체",
  onCategory: jest.fn(),
  cards: [] as FavCard[],
  mapItems: [] as FavoritePlace[],
  onBack: jest.fn(),
  onOpenMap: jest.fn(),
  onRetry: jest.fn(),
  onPressPlace: jest.fn(),
};

beforeEach(() => jest.clearAllMocks());

describe("FavoritesView", () => {
  test("받는 중이면 로딩 표시만 — '저장한 곳이 없어요'를 보이지 않음", () => {
    render(<FavoritesView {...viewBase} status="loading" />);
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    expect(screen.queryByText("저장한 곳이 없어요")).toBeNull();
  });

  test("실패면 빈 화면과 다른 안내 + '다시 시도'가 onRetry", () => {
    render(<FavoritesView {...viewBase} status="error" />);
    expect(screen.getByText("저장한 곳을 불러오지 못했어요")).toBeTruthy();
    expect(screen.queryByText("저장한 곳이 없어요")).toBeNull();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(viewBase.onRetry).toHaveBeenCalledTimes(1);
  });

  test("비었으면 '저장한 곳이 없어요'", () => {
    render(<FavoritesView {...viewBase} status="empty" />);
    expect(screen.getByText("저장한 곳이 없어요")).toBeTruthy();
  });

  test("카드를 그리고 누르면 그 장소로, 칩 조합이 0곳이면 한 줄 안내", () => {
    const cards: FavCard[] = [{ id: 5, name: "센소지", sub: "관광 · 도쿄", uri: null, category: "attraction" }];
    const { rerender } = render(<FavoritesView {...viewBase} cards={cards} />);
    expect(screen.getByText("1곳")).toBeTruthy();
    fireEvent.press(screen.getByText("센소지"));
    expect(viewBase.onPressPlace).toHaveBeenCalledWith(5);

    rerender(<FavoritesView {...viewBase} cards={[]} />);
    expect(screen.getByText("고른 조건에 맞는 곳이 없어요")).toBeTruthy();
  });
});

// 2026-12-24 list-dense(사용자 #284 국내 앱다움): 2열 사진 카드 → 줄 카드(왼쪽 사진 88 + 이름·"종류 · 도시"), 개수는 formatCount
describe("FavoritesView 줄 카드", () => {
  test("줄마다 이름과 '종류 · 도시', 사진 없는 곳은 종류 아이콘 칸 — 홀수 개여도 빈 칸 없이 그대로", () => {
    const cards: FavCard[] = [
      { id: 1, name: "센소지", sub: "관광 · 도쿄", uri: null, category: "attraction" },
      { id: 2, name: "이치란 본점", sub: "맛집 · 후쿠오카", uri: "https://img.test/a.jpg", category: "restaurant" },
      { id: 3, name: "블루보틀", sub: "카페", uri: null, category: "cafe" },
    ];
    render(<FavoritesView {...viewBase} cards={cards} />);
    expect(screen.getByText("3곳")).toBeTruthy();
    expect(screen.getByText("관광 · 도쿄")).toBeTruthy();
    expect(screen.getByText("맛집 · 후쿠오카")).toBeTruthy();
    expect(screen.getAllByText("icon:heart")).toHaveLength(3); // 저장 표시(잉크 하트) — 공통 목은 아이콘을 글자로 그림
    fireEvent.press(screen.getByLabelText("이치란 본점"));
    expect(viewBase.onPressPlace).toHaveBeenCalledWith(2);
  });

  test("개수는 쉼표 표기(1,234곳)", () => {
    const cards: FavCard[] = Array.from({ length: 1234 }, (_, i) => ({ id: i + 1, name: `곳${i + 1}`, sub: "", uri: null, category: null }));
    render(<FavoritesView {...viewBase} cards={cards} />);
    expect(screen.getByText("1,234곳")).toBeTruthy();
  });
});

describe("FavoritesContainer + FavoritesProvider (fetch 목)", () => {
  const json = (status: number, body: unknown) =>
    Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
  let fetchMock: jest.Mock;
  beforeEach(async () => {
    // 앞 테스트에서 받은 목록이 기기 사본(@tabi_favorites)으로 남으면 실패해도 그 사본을 보여 줌(의도된 동작) — 테스트마다 비움
    await AsyncStorage.clear();
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
  });
  const renderScreen = () =>
    render(
      <FavoritesProvider>
        <FavoritesContainer />
      </FavoritesProvider>,
    );
  const fav: FavoritePlace = { id: 9, name: "츠텐카쿠", address: "", thumbnail_url: "", latitude: 34.652, longitude: 135.506, category: "attraction" };

  test.each([401, 500])("서버가 %i이면 실패 화면, 다시 시도하면 다시 받아 카드를 그림", async (status) => {
    fetchMock.mockImplementation(() => json(status, { error: "x" }));
    renderScreen();
    expect(await screen.findByText("저장한 곳을 불러오지 못했어요")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/favorites", { headers: { Authorization: "Bearer tok" } });

    fetchMock.mockImplementation(() => json(200, [fav]));
    fireEvent.press(screen.getByText("다시 시도"));
    expect(await screen.findByText("츠텐카쿠")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("서버가 빈 목록이면 '저장한 곳이 없어요'(실패 문구 없음)", async () => {
    fetchMock.mockImplementation(() => json(200, []));
    renderScreen();
    expect(await screen.findByText("저장한 곳이 없어요")).toBeTruthy();
    expect(screen.queryByText("저장한 곳을 불러오지 못했어요")).toBeNull();
  });
});
