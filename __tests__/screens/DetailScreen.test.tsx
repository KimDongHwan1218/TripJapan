// 장소 상세 — view(받는 중·실패·다시 시도·다시 받는 중엔 보던 장소 유지)와 데이터 훅 usePlaceDetail(fetch 목: 401·500이면
// error, 다시 받기(refetch)로 회복). container는 위치·경로·여행 훅이 많아 훅 단위로 봄. 2026-12-24 오토파일럿, 공통 목은 jest.setup.tsx
import React from "react";
import { render, screen, fireEvent, renderHook, waitFor, act } from "@testing-library/react-native";
import DetailView from "@/screens/search/DetailScreen.view";
import { usePlaceDetail, type PlaceDetail } from "@/screens/search/hooks/usePlaceDetail";
import { useRefetchOnRefocus } from "@/screens/search/hooks/useRefetchOnRefocus";

// BackButton 등이 useNavigation을 부름 — NavigationContainer 없이 렌더하려고
// useFocusEffect는 '포커스 중엔 콜백이 바뀌면 다시 실행'을 useEffect(cb, [cb])로 흉내(useRefetchOnRefocus 테스트)
jest.mock("@react-navigation/native", () => {
  const R = jest.requireActual("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => ({ goBack: jest.fn() }),
    useFocusEffect: (cb: () => void) => R.useEffect(cb, [cb]),
  };
});

const place: PlaceDetail = {
  id: 3,
  name: "Sensoji",
  name_ko: "센소지",
  address: "도쿄도 다이토구 아사쿠사 2-3-1",
  description: "",
  thumbnail_url: null,
  images: [],
  latitude: 35.7148,
  longitude: 139.7967,
  category: "attraction",
  reviews: [],
};

const viewBase = {
  walk: null,
  distanceKm: null,
  me: null,
  place: null as PlaceDetail | null,
  youtuberMeta: null,
  loading: false,
  error: false,
  onRetry: jest.fn(),
  favorited: false,
  onBack: jest.fn(),
  onToggleFavorite: jest.fn(),
  onPressWriteReview: jest.fn(),
  hasMyReview: false,
  currentUserId: null,
  onDeleteReview: jest.fn(),
  onReportReview: jest.fn(),
  onEditReview: jest.fn(),
  planDays: null,
  plannedDay: -1,
};

beforeEach(() => jest.clearAllMocks());

describe("DetailView", () => {
  test("받는 중이면 로딩 표시, 8초 뒤 '다시 불러오기'가 onRetry", () => {
    jest.useFakeTimers();
    try {
      render(<DetailView {...viewBase} loading />);
      expect(screen.getByLabelText("불러오는 중")).toBeTruthy();
      expect(screen.queryByText("장소를 불러오지 못했어요")).toBeNull();
      act(() => jest.advanceTimersByTime(8000));
      fireEvent.press(screen.getByLabelText("다시 불러오기"));
      expect(viewBase.onRetry).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  test("실패면 안내 + '다시 시도'가 onRetry", () => {
    render(<DetailView {...viewBase} error />);
    expect(screen.getByText("장소를 불러오지 못했어요")).toBeTruthy();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(viewBase.onRetry).toHaveBeenCalledTimes(1);
  });

  test("장소가 있으면 이름을 그리고, 다시 받기가 실패해도 보던 장소를 그대로 둠(53회차)", () => {
    render(<DetailView {...viewBase} place={place} error loading />);
    expect(screen.getAllByText("센소지").length).toBeGreaterThan(0);
    expect(screen.queryByText("장소를 불러오지 못했어요")).toBeNull();
    expect(screen.queryByLabelText("불러오는 중")).toBeNull();
  });

  test("여행이 없고 담을 날도 없으면 아래 버튼은 '리뷰 쓰기'", () => {
    render(<DetailView {...viewBase} place={place} />);
    fireEvent.press(screen.getByText("리뷰 쓰기"));
    expect(viewBase.onPressWriteReview).toHaveBeenCalledTimes(1);
  });
});

describe("usePlaceDetail (fetch 목)", () => {
  const json = (status: number, body: unknown) =>
    Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
  let fetchMock: jest.Mock;
  beforeEach(() => {
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
    jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  test.each([401, 500])("서버가 %i이면 error, refetch로 다시 받으면 장소가 들어옴", async (status) => {
    fetchMock.mockImplementation(() => json(status, { error: "x" }));
    const { result } = renderHook(() => usePlaceDetail(3));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe(true);
    expect(result.current.place).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/places/3", expect.anything());

    fetchMock.mockImplementation(() => json(200, { ...place, images: undefined, reviews: undefined }));
    await act(() => result.current.refetch());
    expect(result.current.error).toBe(false);
    // 서버가 images·reviews를 빼고 줘도 빈 배열로 채움(view가 .length를 읽음)
    expect(result.current.place).toMatchObject({ name_ko: "센소지", images: [], reviews: [] });
  });

  test("fetch가 던지면(오프라인) error", async () => {
    fetchMock.mockImplementation(() => Promise.reject(new TypeError("Network request failed")));
    const { result } = renderHook(() => usePlaceDetail(3));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe(true);
  });

  // 2026-12-26 코드 리뷰 둘러보기 1번: 상세 A가 떠 있는 채로 params만 B로 바뀌면 포커스 콜백이 다시 돌아 2번 나갔음
  test("포커스 중에 장소만 바뀌면 /places/:id는 1번만", async () => {
    fetchMock.mockImplementation(() => json(200, place));
    const { result, rerender } = renderHook(
      ({ id }: { id: number }) => {
        const d = usePlaceDetail(id);
        useRefetchOnRefocus(d.refetch);
        return d;
      },
      { initialProps: { id: 3 } }
    );
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    rerender({ id: 4 });
    await waitFor(() => expect(result.current.loading).toBe(false));
    const calls = fetchMock.mock.calls.map((c) => c[0]);
    expect(calls.filter((u) => u === "https://api.test/places/4")).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
