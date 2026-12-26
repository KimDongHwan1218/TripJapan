// 애니 성지 목록·상세 — fetch 목으로 통째로(useCachedQuery 메모리 캐시는 테스트마다 비움).
// 목록: 500·401이면 '작품 목록을 불러오지 못했어요' + 다시 시도 → 성지 많은 순, 0건은 빈 상태, 줄을 누르면 상세로,
// 하트는 place_id 있는 성지만 저장. 상세: 받는 동안 '불러오는 중', 500이면 오류 + 다시 시도 → 성지 수·이름, 0곳이면 빈 상태.
// 2026-12-24 오토파일럿(tests-screens-5). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { BackHandler } from "react-native";
import { render, screen, fireEvent, act, waitFor } from "@testing-library/react-native";
import AnimePilgrimageListScreen from "@/screens/search/AnimePilgrimageListScreen";
import AnimePilgrimageDetailScreen from "@/screens/search/AnimePilgrimageDetailScreen";
import { invalidateCachedQuery } from "@/hooks/useCachedQuery";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
let mockParams: Record<string, unknown> = {};
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    // 포커스 = 마운트로 보고 정리 함수까지 돌림(하드웨어 뒤로 등록·해제 확인용)
    useFocusEffect: (cb: () => void | (() => void)) => R.useEffect(() => cb(), [cb]),
    useNavigation: () => mockNav,
    useRoute: () => ({ params: mockParams }),
  };
});
const mockToast = jest.fn();
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockToast }) }));
const mockAddFavorites = jest.fn(async () => {});
let mockFavorites: Record<string, unknown>[] = [];
jest.mock("@/contexts/FavoritesContext", () => ({
  useFavorites: () => ({ favorites: mockFavorites, addFavorites: mockAddFavorites, removeFavorites: jest.fn(), isFavorite: () => false, toggleFavorite: jest.fn() }),
}));
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => ({ activeTrip: null }) }));

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = (status: number) => ({ ok: false, status, json: async () => ({ error: "x" }) });
const fetchMock = jest.fn();

const spot = (id: number, name: string, place_id: number | null) => ({
  id, place_id, spot_id: null, name, theme_tags: null, detail_tags: null, latitude: 35.68, longitude: 139.76,
  description: null, scene_reference: null, source_url: null, cross_check_url: null, verification_grade: null, coordinate_status: null, photo_rights_status: null,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockFavorites = [];
  fetchMock.mockReset();
  invalidateCachedQuery();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("AnimePilgrimageListScreen", () => {
  const ERR = "작품 목록을 불러오지 못했어요";

  test("500이면 오류 + 다시 시도 → 성지 많은 순으로 그림", async () => {
    fetchMock.mockResolvedValueOnce(fail(500));
    render(<AnimePilgrimageListScreen />);
    expect(await screen.findByText(ERR)).toBeTruthy();
    expect(screen.queryByText("아직 등록된 애니 성지가 없어요")).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/anime-pilgrimage/titles");

    fetchMock.mockResolvedValueOnce(
      ok([
        { id: 1, title: "적은 작품", cover_image_url: null, spot_count: 3 },
        { id: 2, title: "많은 작품", cover_image_url: null, spot_count: 40 },
      ])
    );
    fireEvent.press(screen.getByText("다시 시도"));
    expect(await screen.findByText("많은 작품")).toBeTruthy();
    expect(screen.getByText("성지 많은 순")).toBeTruthy();
    expect(screen.queryByText(ERR)).toBeNull();
    const titles = screen.getAllByText(/작품$/).map((n) => n.props.children);
    expect(titles).toEqual(["많은 작품", "적은 작품"]);
  });

  test("401도 오류 화면", async () => {
    fetchMock.mockResolvedValueOnce(fail(401));
    render(<AnimePilgrimageListScreen />);
    expect(await screen.findByText(ERR)).toBeTruthy();
  });

  test("0건·배열 아닌 응답이면 빈 상태(오류 아님)", async () => {
    fetchMock.mockResolvedValueOnce(ok({ titles: [] }));
    render(<AnimePilgrimageListScreen />);
    expect(await screen.findByText("아직 등록된 애니 성지가 없어요")).toBeTruthy();
    expect(screen.queryByText(ERR)).toBeNull();
  });

  test("줄을 누르면 상세로, 하트는 place_id 있는 성지만 저장", async () => {
    fetchMock.mockResolvedValueOnce(ok([{ id: 5, title: "너의 이름은", cover_image_url: "https://img/c.jpg", spot_count: 2 }]));
    render(<AnimePilgrimageListScreen />);
    fireEvent.press(await screen.findByText("너의 이름은"));
    expect(mockNav.navigate).toHaveBeenCalledWith("AnimePilgrimageDetail", { titleId: 5, titleName: "너의 이름은" });

    fetchMock.mockResolvedValueOnce(ok({ spots: [spot(1, "스가 신사", 900), spot(2, "어딘가", null)] }));
    fireEvent.press(screen.getByLabelText("너의 이름은 성지 전체 저장"));
    await screen.findByText("너의 이름은");
    await new Promise((r) => setTimeout(r, 0));
    expect(fetchMock).toHaveBeenLastCalledWith("https://api.test/anime-pilgrimage/titles/5/spots");
    expect(mockAddFavorites).toHaveBeenCalledWith([expect.objectContaining({ id: 900, name: "스가 신사", title_id: "5", category: "anime" })]);
    expect(mockToast).toHaveBeenCalledWith("성지 1곳을 저장했어요.");
  });

  test("일부가 이미 저장돼 있으면 새로 더한 수만 '더 저장했어요'", async () => {
    mockFavorites = [{ id: 900, name: "스가 신사", title_id: "5", category: "anime" }];
    fetchMock.mockResolvedValueOnce(ok([{ id: 5, title: "너의 이름은", cover_image_url: null, spot_count: 3 }]));
    render(<AnimePilgrimageListScreen />);
    await screen.findByText("너의 이름은");
    fetchMock.mockResolvedValueOnce(ok({ spots: [spot(1, "스가 신사", 900), spot(2, "육교", 901), spot(3, "계단", 902)] }));
    fireEvent.press(screen.getByLabelText("너의 이름은 성지 전체 저장"));
    await waitFor(() => expect(mockToast).toHaveBeenCalledWith("성지 2곳을 더 저장했어요."));
    expect(mockAddFavorites).toHaveBeenCalledWith([expect.objectContaining({ id: 901 }), expect.objectContaining({ id: 902 })]);
  });
});

describe("AnimePilgrimageDetailScreen", () => {
  const ERR = "성지 정보를 불러오지 못했어요";
  beforeEach(() => {
    mockParams = { titleId: 5, titleName: "너의 이름은" };
  });

  test("받는 동안 '불러오는 중'(성지 수 없음) → 성지 수·이름", async () => {
    let resolve: (v: unknown) => void = () => {};
    fetchMock.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    render(<AnimePilgrimageDetailScreen />);
    expect(screen.getByText("너의 이름은")).toBeTruthy();
    expect(screen.getByText("성지 정보를 불러오는 중...")).toBeTruthy();
    expect(screen.queryByText(/성지 \d+곳/)).toBeNull();
    resolve(ok({ title: { cover_image_url: "" }, spots: [spot(1, "스가 신사", 900)] }));
    expect(await screen.findByText("스가 신사")).toBeTruthy();
    expect(screen.getByText(/^성지 1곳/)).toBeTruthy();
  });

  test("500이면 오류 + 다시 시도 → 성지를 그림", async () => {
    fetchMock.mockResolvedValueOnce(fail(500));
    render(<AnimePilgrimageDetailScreen />);
    expect(await screen.findByText(ERR)).toBeTruthy();
    expect(screen.queryByText(/성지 \d+곳/)).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/anime-pilgrimage/titles/5/spots");

    fetchMock.mockResolvedValueOnce(ok({ spots: [spot(1, "스가 신사", 900)] }));
    fireEvent.press(screen.getByText("다시 시도"));
    expect(await screen.findByText("스가 신사")).toBeTruthy();
    expect(screen.queryByText(ERR)).toBeNull();
  });

  test("401도 오류 화면", async () => {
    fetchMock.mockResolvedValueOnce(fail(401));
    render(<AnimePilgrimageDetailScreen />);
    expect(await screen.findByText(ERR)).toBeTruthy();
  });

  test("성지 0곳이면 빈 상태(오류 아님)", async () => {
    fetchMock.mockResolvedValueOnce(ok({ spots: [] }));
    render(<AnimePilgrimageDetailScreen />);
    expect(await screen.findByText("아직 등록된 성지가 없어요")).toBeTruthy();
    expect(screen.getByText("성지 0곳")).toBeTruthy();
    expect(screen.queryByText(ERR)).toBeNull();
  });

  test("성지를 고른 뒤 폰 뒤로 = 목록으로(화면을 떠나지 않음)", async () => {
    const handlers: (() => boolean | null | undefined)[] = [];
    const spy = jest.spyOn(BackHandler, "addEventListener").mockImplementation((_e, h) => {
      handlers.push(h);
      return { remove: () => handlers.splice(handlers.indexOf(h), 1) };
    });
    fetchMock.mockResolvedValueOnce(ok({ spots: [spot(1, "스가 신사", 900)] }));
    render(<AnimePilgrimageDetailScreen />);
    fireEvent.press(await screen.findByText("스가 신사"));
    expect(screen.getByLabelText("성지 목록으로")).toBeTruthy();
    expect(handlers).toHaveLength(1);
    let handled: boolean | null | undefined;
    act(() => {
      handled = handlers[handlers.length - 1]();
    });
    expect(handled).toBe(true);
    expect(screen.queryByLabelText("성지 목록으로")).toBeNull();
    expect(mockNav.goBack).not.toHaveBeenCalled();
    expect(handlers).toHaveLength(0); // 목록에선 등록 안 함 → 원래 뒤로(화면 나가기)
    spy.mockRestore();
  });
});
