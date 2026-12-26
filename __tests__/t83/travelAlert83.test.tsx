// 여행 경보(TravelAlertDetailScreen) — 한 파일 화면이라 fetch 목으로 통째로. 기존 __tests__/screens/TravelAlertDetailScreen.test.tsx는
// 로딩·오류·0건·1건 펼침·도시 hit만 봤음 → 여기선 안쪽 분기: 늦게 끝난 옛 요청 버리기(성공·실패 둘 다)·화면을 나간 뒤 응답 버리기,
// 내 도시 문구 세 갈래(hit·miss·본문 없음 unknown)와 조사(은/는·이/가), '나라'가 '우리나라'에 걸리지 않음,
// 펼치기·접기(라벨·하나만 펼침), 날짜 없으면 숨김, 영사콜센터 전화(tel: + 실패 문구), 뒤로. 2026-12-26 오토파일럿(tests-screens-83)
import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react-native";
import TravelAlertDetailScreen from "@/screens/home/TravelAlertDetailScreen";

const mockNav = { goBack: jest.fn(), navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
}));
let mockTrip: { activeTrip: { city: string } | null } = { activeTrip: null };
jest.mock("@/contexts/TripContext", () => ({ useTrip: () => mockTrip }));
const mockOpenLink = jest.fn();
jest.mock("@/utils/openLink", () => ({ openLink: (...a: unknown[]) => mockOpenLink(...a) }));

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = (status: number) => ({ ok: false, status, json: async () => ({}) });
const fetchMock = jest.fn();
const ERR = "여행 경보를 불러오지 못했어요";
const alert = (id: string, title: string, content: string, date = "") => ({ id, title, date, content });
const deferred = () => {
  let resolve: (v: unknown) => void = () => {};
  let reject: (e: unknown) => void = () => {};
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};
const flush = () => act(async () => {});

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  mockTrip = { activeTrip: null };
  global.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => (console.error as jest.Mock).mockRestore());

describe("내 여행 도시 문구", () => {
  test("본문에 도시가 없으면 '나오지 않아요'(받침 없는 도쿄 → '는')", async () => {
    mockTrip = { activeTrip: { city: "Tokyo" } };
    fetchMock.mockResolvedValueOnce(ok([alert("a", "오키나와 태풍", "오키나와 본섬 주의")]));
    render(<TravelAlertDetailScreen />);
    expect(await screen.findByText("내 여행 도시 도쿄는 경보 내용에 나오지 않아요.")).toBeTruthy();
  });

  test("받침 있는 도시(유후인)는 '은'·'이'", async () => {
    mockTrip = { activeTrip: { city: "Yufuin" } };
    fetchMock.mockResolvedValueOnce(ok([alert("a", "규슈 호우", "유후인 일대 침수"), alert("b", "다른 경보", "삿포로 폭설")]));
    render(<TravelAlertDetailScreen />);
    expect(await screen.findByText("내 여행 도시 유후인이 경보 내용에 있어요. 아래를 꼭 읽어 주세요.")).toBeTruthy();
  });

  test("받침 있는 도시가 안 나오면 '은'", async () => {
    mockTrip = { activeTrip: { city: "Yufuin" } };
    fetchMock.mockResolvedValueOnce(ok([alert("a", "홋카이도 폭설", "삿포로 일대")]));
    render(<TravelAlertDetailScreen />);
    expect(await screen.findByText("내 여행 도시 유후인은 경보 내용에 나오지 않아요.")).toBeTruthy();
  });

  test("도시가 제목에만 나와도 hit", async () => {
    mockTrip = { activeTrip: { city: "Osaka" } };
    fetchMock.mockResolvedValueOnce(ok([alert("a", "오사카 지진 주의", "진도 5 이상 여진 가능")]));
    render(<TravelAlertDetailScreen />);
    expect(await screen.findByText(/내 여행 도시 오사카가 경보 내용에 있어요/)).toBeTruthy();
  });

  test("'나라'는 '우리나라'에 걸리지 않음(miss)", async () => {
    mockTrip = { activeTrip: { city: "Nara" } };
    fetchMock.mockResolvedValueOnce(ok([alert("a", "공지", "우리나라 국민은 주의하세요")]));
    render(<TravelAlertDetailScreen />);
    expect(await screen.findByText("내 여행 도시 나라는 경보 내용에 나오지 않아요.")).toBeTruthy();
  });

  test("본문이 '상세 정보가 없습니다.'면 안심시키지 않고 지역 확인 안내(unknown)", async () => {
    mockTrip = { activeTrip: { city: "Tokyo" } };
    fetchMock.mockResolvedValueOnce(ok([alert("a", "특별여행주의보", "상세 정보가 없습니다.")]));
    render(<TravelAlertDetailScreen />);
    expect(await screen.findByText("대개 일부 지역만이에요. 아래에서 지역을 확인해 주세요.")).toBeTruthy();
    expect(screen.queryByText(/나오지 않아요/)).toBeNull();
  });

  test("본문이 빈 경보가 하나라도 있으면 unknown", async () => {
    mockTrip = { activeTrip: { city: "Tokyo" } };
    fetchMock.mockResolvedValueOnce(ok([alert("a", "경보 하나", "오키나와 태풍"), alert("b", "경보 둘", "   ")]));
    render(<TravelAlertDetailScreen />);
    expect(await screen.findByText("대개 일부 지역만이에요. 아래에서 지역을 확인해 주세요.")).toBeTruthy();
  });

  test("경보 0건이면 여행 도시가 있어도 기준 안내 문구", async () => {
    mockTrip = { activeTrip: { city: "Tokyo" } };
    fetchMock.mockResolvedValueOnce(ok([]));
    render(<TravelAlertDetailScreen />);
    expect(await screen.findByText("외교부 해외안전여행 기준이에요. 경보가 생기면 여기에 바로 보여요.")).toBeTruthy();
    expect(screen.getByText("icon:shield-checkmark")).toBeTruthy();
  });
});

describe("펼치기·접기", () => {
  test("여러 건이면 모두 접힌 채 '펼치기' 라벨, 누르면 '접기'로", async () => {
    fetchMock.mockResolvedValueOnce(ok([alert("a", "경보 하나", "본문 하나"), alert("b", "경보 둘", "본문 둘")]));
    render(<TravelAlertDetailScreen />);
    expect(await screen.findByLabelText("경보 하나 펼치기")).toBeTruthy();
    expect(screen.queryByText("본문 하나")).toBeNull();
    fireEvent.press(screen.getByLabelText("경보 하나 펼치기"));
    expect(screen.getByLabelText("경보 하나 접기")).toBeTruthy();
    expect(screen.getByText("icon:chevron-up")).toBeTruthy();
  });

  test("다른 경보를 펼치면 앞의 것은 접힘(하나만 펼침)", async () => {
    fetchMock.mockResolvedValueOnce(ok([alert("a", "경보 하나", "본문 하나"), alert("b", "경보 둘", "본문 둘")]));
    render(<TravelAlertDetailScreen />);
    fireEvent.press(await screen.findByText("경보 하나"));
    fireEvent.press(screen.getByText("경보 둘"));
    expect(screen.queryByText("본문 하나")).toBeNull();
    expect(screen.getByText("본문 둘")).toBeTruthy();
  });

  test("하나뿐이라 바로 펼쳐진 경보도 누르면 접힘", async () => {
    fetchMock.mockResolvedValueOnce(ok([alert("a", "유일한 경보", "유일한 본문")]));
    render(<TravelAlertDetailScreen />);
    expect(await screen.findByText("유일한 본문")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("유일한 경보 접기"));
    expect(screen.queryByText("유일한 본문")).toBeNull();
  });

  test("날짜가 있으면 보이고 빈 날짜는 그리지 않음", async () => {
    fetchMock.mockResolvedValueOnce(ok([alert("a", "날짜 있음", "x", "2026.12.01"), alert("b", "날짜 없음", "y", "")]));
    render(<TravelAlertDetailScreen />);
    expect(await screen.findByText("2026.12.01")).toBeTruthy();
    expect(screen.getByText("발령 중인 경보")).toBeTruthy();
    expect(screen.getByText("icon:warning")).toBeTruthy();
  });
});

describe("요청 순서", () => {
  // 콜드스타트로 8초가 넘으면 스피너에 '다시 불러오기'가 떠서 요청 두 개가 겹침(가짜 타이머로 8초 넘김)
  const overlap = async () => {
    jest.useFakeTimers();
    const first = deferred();
    const second = deferred();
    fetchMock.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    render(<TravelAlertDetailScreen />);
    act(() => jest.advanceTimersByTime(8000));
    fireEvent.press(screen.getByLabelText("다시 불러오기"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    return { first, second };
  };
  afterEach(() => jest.useRealTimers());

  test("새 요청이 경보를 그린 뒤 먼저 보낸 요청이 실패로 끝나도 오류로 바뀌지 않음", async () => {
    const { first, second } = await overlap();
    second.resolve(ok([alert("a", "새 경보", "새 본문")]));
    await flush();
    expect(screen.getByText("일본에 여행 경보 1건이 있어요")).toBeTruthy();
    first.reject(new Error("늦은 실패"));
    await flush();
    expect(screen.queryByText(ERR)).toBeNull();
    expect(screen.getByText("새 본문")).toBeTruthy();
    expect(console.error).not.toHaveBeenCalled();
  });

  test("먼저 보낸 요청이 늦게 성공해도 새 응답을 덮지 않음", async () => {
    const { first, second } = await overlap();
    second.resolve(ok([]));
    await flush();
    first.resolve(ok([alert("a", "옛 경보", "옛 본문")]));
    await flush();
    expect(screen.getByText("지금 일본엔 여행 경보가 없어요")).toBeTruthy();
    expect(screen.queryByText("옛 경보")).toBeNull();
  });

  test("옛 요청이 먼저 끝나도 새 요청이 남아 있으면 계속 로딩", async () => {
    const { first, second } = await overlap();
    first.resolve(ok([alert("a", "옛 경보", "옛 본문")]));
    await flush();
    expect(screen.queryByText("옛 경보")).toBeNull();
    expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
    second.reject(new Error("새 요청 실패"));
    await flush();
    expect(screen.getByText(ERR)).toBeTruthy();
  });

  test("화면을 나간 뒤 끝난 요청은 상태를 건드리지 않음(경고·오류 로그 없음)", async () => {
    const d = deferred();
    fetchMock.mockReturnValueOnce(d.promise);
    const { unmount } = render(<TravelAlertDetailScreen />);
    unmount();
    d.reject(new Error("나간 뒤 실패"));
    await flush();
    expect(console.error).not.toHaveBeenCalled();
  });

  test("실패하면 상태 코드와 함께 오류 로그", async () => {
    fetchMock.mockResolvedValueOnce(fail(502));
    render(<TravelAlertDetailScreen />);
    await screen.findByText(ERR);
    expect(console.error).toHaveBeenCalledWith("[TravelAlertDetailScreen] 여행경보 조회 실패", expect.objectContaining({ message: "여행경보 조회 실패: 502" }));
  });

  test("다시 시도 중엔 오류가 사라지고 같은 주소로 다시 요청", async () => {
    fetchMock.mockResolvedValueOnce(fail(500));
    render(<TravelAlertDetailScreen />);
    await screen.findByText(ERR);
    const d = deferred();
    fetchMock.mockReturnValueOnce(d.promise);
    fireEvent.press(screen.getByText("다시 시도"));
    expect(screen.queryByText(ERR)).toBeNull();
    expect(fetchMock).toHaveBeenLastCalledWith("https://api.test/travel-alerts/japan");
    d.resolve(ok([]));
    expect(await screen.findByText("지금 일본엔 여행 경보가 없어요")).toBeTruthy();
  });
});

describe("위급할 때·뒤로", () => {
  test("영사콜센터 줄은 번호·24시간, 누르면 tel: 주소와 실패 문구로 엶", async () => {
    fetchMock.mockResolvedValueOnce(ok([]));
    render(<TravelAlertDetailScreen />);
    expect(await screen.findByText("+82-2-3210-0404 · 24시간")).toBeTruthy();
    fireEvent.press(screen.getByText("외교부 영사콜센터"));
    expect(mockOpenLink).toHaveBeenCalledWith("tel:+82-2-3210-0404", "이 기기에서는 전화를 걸 수 없어요. +82-2-3210-0404 로 걸어 주세요.");
  });

  test("경보가 있어도 위급할 때 줄은 그대로", async () => {
    fetchMock.mockResolvedValueOnce(ok([alert("a", "경보", "본문")]));
    render(<TravelAlertDetailScreen />);
    expect(await screen.findByText("위급할 때")).toBeTruthy();
    expect(screen.getByText("외교부 영사콜센터")).toBeTruthy();
  });

  test("머리 줄 제목 '여행 경보', 뒤로는 goBack(받는 중에도)", () => {
    fetchMock.mockReturnValueOnce(new Promise(() => {}));
    render(<TravelAlertDetailScreen />);
    expect(screen.getByText("여행 경보")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("뒤로"));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });
});
