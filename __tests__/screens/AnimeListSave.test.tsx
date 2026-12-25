// 애니 성지 목록(screens/search/AnimePilgrimageListScreen) 더 — 작품 찾기(7편 이상일 때만 칸, 띄어쓰기·대소문자 무시,
// 찾는 중엔 순위 숫자 없음, 없으면 '…작품이 없어요'), 저장 배지(일부/모두), 하트: 모두 저장이면 빼기, place_id 0곳·이미 다 저장·
// 받기 실패 토스트, 처리 중 연타 무시. 기존 AnimePilgrimageScreen.test는 오류·빈·첫 저장만 봄. 테스트 42차
import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";
import AnimePilgrimageListScreen from "@/screens/search/AnimePilgrimageListScreen";
import { invalidateCachedQuery } from "@/hooks/useCachedQuery";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => mockNav }));
const mockToast = jest.fn();
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockToast }) }));
type Fav = { id: number; title_id?: string };
let mockFavorites: Fav[] = [];
const mockAdd = jest.fn(async (_x: unknown) => {});
const mockRemove = jest.fn(async (_x: unknown) => {});
jest.mock("@/contexts/FavoritesContext", () => ({
  useFavorites: () => ({ favorites: mockFavorites, addFavorites: mockAdd, removeFavorites: mockRemove }),
}));

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fetchMock = jest.fn();
const title = (id: number, t: string, spot_count: number) => ({ id, title: t, cover_image_url: null, spot_count });
const spot = (id: number, place_id: number | null) => ({ id, place_id, name: `성지${id}`, latitude: 35, longitude: 139 });
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  invalidateCachedQuery();
  mockFavorites = [];
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("작품 찾기", () => {
  const seven = [
    title(1, "너의 이름은", 50),
    title(2, "Your Lie in April", 10),
    title(3, "슬램덩크", 30),
    title(4, "케이온", 20),
    title(5, "러브라이브", 40),
    title(6, "빙과", 5),
    title(7, "날씨의 아이", 2),
  ];

  test("6편 이하면 찾기 칸이 없음", async () => {
    fetchMock.mockResolvedValueOnce(ok(seven.slice(0, 6)));
    render(<AnimePilgrimageListScreen />);
    await screen.findByText("너의 이름은");
    expect(screen.queryByPlaceholderText("작품 이름으로 찾기")).toBeNull();
  });

  test("7편부터 칸이 생기고 순위 숫자(1~)가 성지 많은 순으로 붙음", async () => {
    fetchMock.mockResolvedValueOnce(ok(seven));
    render(<AnimePilgrimageListScreen />);
    await screen.findByText("너의 이름은");
    expect(screen.getByPlaceholderText("작품 이름으로 찾기")).toBeTruthy();
    expect(screen.getByText("1")).toBeTruthy();
    expect(screen.getByText("7")).toBeTruthy();
  });

  test("띄어쓰기·대소문자 무시하고 거름, 찾는 중엔 순위 숫자 없음", async () => {
    fetchMock.mockResolvedValueOnce(ok(seven));
    render(<AnimePilgrimageListScreen />);
    await screen.findByText("너의 이름은");
    fireEvent.changeText(screen.getByPlaceholderText("작품 이름으로 찾기"), "yourliein");
    expect(screen.getByText("Your Lie in April")).toBeTruthy();
    expect(screen.queryByText("너의 이름은")).toBeNull();
    expect(screen.queryByText("1")).toBeNull();
    fireEvent.changeText(screen.getByPlaceholderText("작품 이름으로 찾기"), "너의 이름");
    expect(screen.getByText("너의 이름은")).toBeTruthy();
  });

  test("맞는 작품이 없으면 검색어를 넣은 빈 문구, '성지 많은 순' 머리말 숨김", async () => {
    fetchMock.mockResolvedValueOnce(ok(seven));
    render(<AnimePilgrimageListScreen />);
    await screen.findByText("너의 이름은");
    fireEvent.changeText(screen.getByPlaceholderText("작품 이름으로 찾기"), "  건담 ");
    expect(screen.getByText("'건담' 작품이 없어요")).toBeTruthy();
    expect(screen.queryByText("성지 많은 순")).toBeNull();
  });

  test("공백만 넣으면 거르지 않음(전체 + 순위)", async () => {
    fetchMock.mockResolvedValueOnce(ok(seven));
    render(<AnimePilgrimageListScreen />);
    await screen.findByText("너의 이름은");
    fireEvent.changeText(screen.getByPlaceholderText("작품 이름으로 찾기"), "   ");
    expect(screen.getByText("날씨의 아이")).toBeTruthy();
    expect(screen.getByText("1")).toBeTruthy();
  });
});

describe("저장 배지·하트", () => {
  test("일부만 저장했으면 '저장 N곳', 성지 수만큼 저장했으면 '모두 저장' + 취소 라벨", async () => {
    mockFavorites = [{ id: 900, title_id: "1" }, { id: 901, title_id: "2" }, { id: 902, title_id: "2" }, { id: 5 }];
    fetchMock.mockResolvedValueOnce(ok([title(1, "작품A", 3), title(2, "작품B", 2)]));
    render(<AnimePilgrimageListScreen />);
    await screen.findByText("작품A");
    expect(screen.getByText("저장 1곳")).toBeTruthy();
    expect(screen.getByText("모두 저장")).toBeTruthy();
    expect(screen.getByLabelText("작품B 저장 취소")).toBeTruthy();
    expect(screen.getByLabelText("작품A 성지 전체 저장")).toBeTruthy();
  });

  test("모두 저장된 작품의 하트를 누르면 그 작품 성지만 빼고 토스트(다시 받지 않음)", async () => {
    mockFavorites = [{ id: 901, title_id: "2" }, { id: 902, title_id: "2" }, { id: 7, title_id: "3" }];
    fetchMock.mockResolvedValueOnce(ok([title(2, "작품B", 2)]));
    render(<AnimePilgrimageListScreen />);
    fireEvent.press(await screen.findByLabelText("작품B 저장 취소"));
    await flush();
    expect(mockRemove).toHaveBeenCalledWith([901, 902]);
    expect(mockToast).toHaveBeenCalledWith("작품B 성지를 뺐어요.");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("저장할 수 있는 성지(place_id)가 0곳이면 안내만, 저장하지 않음", async () => {
    fetchMock.mockResolvedValueOnce(ok([title(4, "작품D", 2)]));
    render(<AnimePilgrimageListScreen />);
    fetchMock.mockResolvedValueOnce(ok({ spots: [spot(1, null), spot(2, null)] }));
    fireEvent.press(await screen.findByLabelText("작품D 성지 전체 저장"));
    await flush();
    expect(mockToast).toHaveBeenCalledWith("이 작품의 성지는 아직 저장할 수 없어요.");
    expect(mockAdd).not.toHaveBeenCalled();
  });

  test("성지를 받아 보니 저장 가능한 건 이미 다 저장돼 있으면 그 안내(추가 안 함)", async () => {
    // spot_count는 3이지만 place_id 있는 건 1곳 — 그 1곳은 이미 저장됨
    mockFavorites = [{ id: 900, title_id: "6" }];
    fetchMock.mockResolvedValueOnce(ok([title(6, "작품F", 3)]));
    render(<AnimePilgrimageListScreen />);
    fetchMock.mockResolvedValueOnce(ok({ spots: [spot(1, 900), spot(2, null), spot(3, null)] }));
    fireEvent.press(await screen.findByLabelText("작품F 성지 전체 저장"));
    await flush();
    expect(mockToast).toHaveBeenCalledWith("작품F 성지는 이미 모두 저장돼 있어요.");
    expect(mockAdd).not.toHaveBeenCalled();
    // 받아 본 뒤엔 저장 가능 수(1) 기준으로 '모두 저장'이 됨 — 다시 누르면 빼기
    expect(await screen.findByLabelText("작품F 저장 취소")).toBeTruthy();
  });

  test("성지 받기가 실패하면 오류 토스트, 하트는 다시 누를 수 있음", async () => {
    fetchMock.mockResolvedValueOnce(ok([title(8, "작품H", 2)]));
    render(<AnimePilgrimageListScreen />);
    fetchMock.mockRejectedValueOnce(new Error("network"));
    fireEvent.press(await screen.findByLabelText("작품H 성지 전체 저장"));
    await flush();
    expect(mockToast).toHaveBeenCalledWith("저장하지 못했어요. 잠시 후 다시 해주세요.", "error");
    expect(screen.getByText("icon:heart-outline")).toBeTruthy();
  });

  test("처리 중 하트 연타는 무시(성지를 한 번만 받음)", async () => {
    fetchMock.mockResolvedValueOnce(ok([title(9, "작품I", 1)]));
    render(<AnimePilgrimageListScreen />);
    let resolve: (v: unknown) => void = () => {};
    fetchMock.mockImplementationOnce(() => new Promise((r) => (resolve = r)));
    const heart = await screen.findByLabelText("작품I 성지 전체 저장");
    fireEvent.press(heart);
    fireEvent.press(heart);
    fireEvent.press(heart);
    await act(async () => resolve(ok({ spots: [spot(1, 77)] })));
    await waitFor(() => expect(mockAdd).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledTimes(2); // 목록 1 + 성지 1
    expect(mockToast).toHaveBeenCalledTimes(1);
  });
});
