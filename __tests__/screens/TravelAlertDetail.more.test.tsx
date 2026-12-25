// 여행 경보 — 한 파일 화면. 기존 TravelAlertDetailScreen.test(5차)는 fetch 목으로 로딩·오류·0건·펼치기·도시 hit만 봄.
// 여기서는 스피너 '다시 시도'로 겹친 요청의 늦은 실패 무시, 나간 뒤 응답 무시, 오류 → 다시 시도 중 로딩,
// 내 도시 판정 문구(나오지 않아요·받침 조사·'우리나라'에 '나라' 안 걸림·본문 없음은 판단 안 함·제목에만 나옴),
// 하나뿐일 때 펼침 → 다시 누르면 접힘, 날짜 없는 경보, 영사콜센터 전화(openLink 인자)를 직접 본다.
// 2026-12-25 오토파일럿(tests-screens-41). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react-native";
import TravelAlertDetailScreen from "@/screens/home/TravelAlertDetailScreen";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => mockNav }));
let mockTrip: { activeTrip: { city: string } | null } = { activeTrip: null };
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => mockTrip }));
const mockOpenLink = jest.fn();
jest.mock("@/utils/openLink", () => ({ openLink: (...a: unknown[]) => mockOpenLink(...a) }));
// 실제 스피너는 8초 뒤에야 '다시 시도'를 보여 줌 — 바로 누를 수 있는 가짜로
jest.mock("@/components/ui/Spinner", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return ({ onRetry }: { onRetry?: () => void }) => (
    <Pressable onPress={onRetry}><Text>스피너 다시 시도</Text></Pressable>
  );
});

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = (status: number) => ({ ok: false, status, json: async () => ({ error: "x" }) });
const fetchMock = jest.fn();
const ERR = "여행 경보를 불러오지 못했어요";
const alert = (id: string, title: string, content: string, date = "") => ({ id, title, date, content });

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  mockTrip = { activeTrip: null };
  global.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => (console.error as jest.Mock).mockRestore());

describe("요청 갈래", () => {
  test("받는 중 스피너 '다시 시도' → 새 요청이 그린 뒤 먼저 보낸 요청이 실패해도 오류로 안 바뀜", async () => {
    const resolvers: ((v: unknown) => void)[] = [];
    fetchMock.mockImplementation(() => new Promise((r) => resolvers.push(r)));
    render(<TravelAlertDetailScreen />);
    fireEvent.press(screen.getByText("스피너 다시 시도"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await act(async () => resolvers[1](ok([])));
    expect(screen.getByText("지금 일본엔 여행 경보가 없어요")).toBeTruthy();
    await act(async () => resolvers[0](fail(502)));
    expect(screen.queryByText(ERR)).toBeNull();
    expect(screen.getByText("지금 일본엔 여행 경보가 없어요")).toBeTruthy();
    expect(console.error).not.toHaveBeenCalled();
  });

  test("나간 뒤 끝난 응답은 버림(실패 로그도 안 남김)", async () => {
    let reject: (e: unknown) => void = () => {};
    fetchMock.mockReturnValueOnce(new Promise((_, rj) => (reject = rj)));
    const r = render(<TravelAlertDetailScreen />);
    r.unmount();
    await act(async () => reject(new Error("offline")));
    expect(console.error).not.toHaveBeenCalled();
  });

  test("오류에서 '다시 시도'를 누르면 받는 동안 오류 안내 대신 스피너, 네트워크 오류(reject)도 오류 화면", async () => {
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    render(<TravelAlertDetailScreen />);
    expect(await screen.findByText(ERR)).toBeTruthy();
    fetchMock.mockReturnValueOnce(new Promise(() => {}));
    fireEvent.press(screen.getByText("다시 시도"));
    expect(screen.queryByText(ERR)).toBeNull();
    expect(screen.getByText("스피너 다시 시도")).toBeTruthy();
  });

  test("뒤로 → goBack", async () => {
    fetchMock.mockResolvedValueOnce(ok([]));
    render(<TravelAlertDetailScreen />);
    await screen.findByText("지금 일본엔 여행 경보가 없어요");
    fireEvent.press(screen.getByLabelText(/뒤로/));
    expect(mockNav.goBack).toHaveBeenCalled();
  });
});

describe("내 여행 도시 판정 문구", () => {
  test("본문을 다 봤는데 안 나오면 '나오지 않아요'(받침 없는 도시 → '는')", async () => {
    mockTrip = { activeTrip: { city: "Tokyo" } };
    fetchMock.mockResolvedValueOnce(ok([alert("a1", "오키나와 태풍 주의", "오키나와 본섬 해안 접근 자제")]));
    render(<TravelAlertDetailScreen />);
    expect(await screen.findByText("내 여행 도시 도쿄는 경보 내용에 나오지 않아요.")).toBeTruthy();
  });

  test("받침 있는 도시는 '은'·'이', '우리나라'에 도시 '나라'가 걸리지 않음", async () => {
    mockTrip = { activeTrip: { city: "Nara" } };
    fetchMock.mockResolvedValueOnce(ok([alert("a1", "안내", "우리나라 국민은 주의")]));
    const r = render(<TravelAlertDetailScreen />);
    expect(await screen.findByText("내 여행 도시 나라는 경보 내용에 나오지 않아요.")).toBeTruthy();
    r.unmount();

    mockTrip = { activeTrip: { city: "Yufuin" } };
    fetchMock.mockResolvedValueOnce(ok([alert("a1", "규슈 호우", "벳푸 일대")]));
    const r2 = render(<TravelAlertDetailScreen />);
    expect(await screen.findByText("내 여행 도시 유후인은 경보 내용에 나오지 않아요.")).toBeTruthy();
    r2.unmount();

    fetchMock.mockResolvedValueOnce(ok([alert("a1", "유후인 호우", "산사태 주의")]));
    render(<TravelAlertDetailScreen />);
    expect(await screen.findByText(/^내 여행 도시 유후인이 경보 내용에 있어요/)).toBeTruthy();
  });

  test("본문이 '상세 정보가 없습니다.'면 안심시키지 않고 '아래에서 지역을 확인'", async () => {
    mockTrip = { activeTrip: { city: "Tokyo" } };
    fetchMock.mockResolvedValueOnce(ok([alert("a1", "특별여행주의보", "상세 정보가 없습니다.")]));
    render(<TravelAlertDetailScreen />);
    expect(await screen.findByText("대개 일부 지역만이에요. 아래에서 지역을 확인해 주세요.")).toBeTruthy();
    expect(screen.queryByText(/나오지 않아요/)).toBeNull();
  });

  test("도시 이름이 제목에만 있어도 hit(본문은 접혀 있음)", async () => {
    mockTrip = { activeTrip: { city: "Osaka" } };
    fetchMock.mockResolvedValueOnce(ok([alert("a1", "오사카 지진 주의", "여진 가능"), alert("a2", "다른 경보", "해안")]));
    render(<TravelAlertDetailScreen />);
    expect(await screen.findByText(/^내 여행 도시 오사카가 경보 내용에 있어요/)).toBeTruthy();
    expect(screen.queryByText("여진 가능")).toBeNull();
  });

  test("경보가 없으면 내 도시가 있어도 판정 문구 대신 외교부 기준 설명", async () => {
    mockTrip = { activeTrip: { city: "Tokyo" } };
    fetchMock.mockResolvedValueOnce(ok([]));
    render(<TravelAlertDetailScreen />);
    expect(await screen.findByText("외교부 해외안전여행 기준이에요. 경보가 생기면 여기에 바로 보여요.")).toBeTruthy();
    expect(screen.queryByText(/내 여행 도시/)).toBeNull();
  });
});

describe("경보 줄·전화", () => {
  test("하나뿐이면 펼쳐진 채(접기 라벨) → 누르면 접힘(펼치기 라벨), 날짜가 있으면 날짜 줄", async () => {
    fetchMock.mockResolvedValueOnce(ok([alert("a1", "후쿠시마 주의보", "원전 반경 방문 자제", "2026.12.01")]));
    render(<TravelAlertDetailScreen />);
    expect(await screen.findByText("원전 반경 방문 자제")).toBeTruthy();
    expect(screen.getByText("2026.12.01")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("후쿠시마 주의보 접기"));
    expect(screen.queryByText("원전 반경 방문 자제")).toBeNull();
    expect(screen.getByLabelText("후쿠시마 주의보 펼치기")).toBeTruthy();
  });

  test("여러 건: 하나를 펼친 채 다른 것을 누르면 그것만 펼침(한 번에 하나)", async () => {
    fetchMock.mockResolvedValueOnce(ok([alert("a1", "경보 하나", "본문 하나"), alert("a2", "경보 둘", "본문 둘")]));
    render(<TravelAlertDetailScreen />);
    fireEvent.press(await screen.findByText("경보 하나"));
    expect(screen.getByText("본문 하나")).toBeTruthy();
    fireEvent.press(screen.getByText("경보 둘"));
    expect(screen.getByText("본문 둘")).toBeTruthy();
    expect(screen.queryByText("본문 하나")).toBeNull();
  });

  test("영사콜센터 줄: 번호·24시간, 누르면 tel: 링크 + 못 걸 때 번호를 알려 주는 문구", async () => {
    fetchMock.mockResolvedValueOnce(ok([]));
    render(<TravelAlertDetailScreen />);
    expect(await screen.findByText("+82-2-3210-0404 · 24시간")).toBeTruthy();
    fireEvent.press(screen.getByText("외교부 영사콜센터"));
    expect(mockOpenLink).toHaveBeenCalledWith("tel:+82-2-3210-0404", "이 기기에서는 전화를 걸 수 없어요. +82-2-3210-0404 로 걸어 주세요.");
  });
});
