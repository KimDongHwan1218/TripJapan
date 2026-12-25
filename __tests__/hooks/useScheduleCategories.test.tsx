// 화면 테스트 74차 — 일정 줄 장소 종류(useScheduleCategories). 장소마다 한 번만 받고, 404만 '종류 없음'으로 굳히고,
// 5xx·네트워크 실패는 5초 뒤 다시(최대 3번). 모듈 캐시가 테스트 사이에 남으므로 테스트마다 다른 place_id를 씀
// (resetModules + RNTL pure 방식은 overlapping act 경고가 나서 피함).
import { renderHook, act, waitFor } from "@testing-library/react-native";
import { useScheduleCategories as useCats } from "@/screens/schedules/hooks/useScheduleCategories";
let fetchMock: jest.Mock;
const realFetch = global.fetch;
const res = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body }) as unknown as Response;
beforeEach(() => {
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
});
afterAll(() => {
  global.fetch = realFetch;
});

describe("useScheduleCategories", () => {
  const s = (place_id: string | number | null) => ({ id: String(Math.random()), place_id }) as never;
  afterEach(() => {
    jest.useRealTimers();
  });

  it("place_id가 없으면 요청 없이 null", () => {
    const { result } = renderHook(() => useCats([s(null)]));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current(s(null))).toBeNull();
    renderHook(() => useCats(undefined));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("장소마다 한 번씩(중복 id는 한 번) 받아 종류를 돌려준다", async () => {
    fetchMock.mockImplementation(async (url: string) => res({ category: url.endsWith("/1") ? "attraction" : "food" }));
    const list = [s(1), s("1"), s(2)];
    const { result } = renderHook(() => useCats(list));
    await waitFor(() => expect(result.current(s(1))).toBe("attraction"));
    expect(result.current(s(2))).toBe("food");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    renderHook(() => useCats(list));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("404는 '종류 없음'으로 굳히고, 종류 칸이 없어도 null", async () => {
    fetchMock.mockResolvedValueOnce(res({}, 404)).mockResolvedValueOnce(res({}));
    const list = [s(11), s(12)];
    const { result } = renderHook(() => useCats(list));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await act(async () => {});
    expect(result.current(s(11))).toBeNull();
    expect(result.current(s(12))).toBeNull();
    renderHook(() => useCats(list));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("5xx·네트워크 실패는 5초 뒤 다시 시도(최대 3번)", async () => {
    jest.useFakeTimers({ doNotFake: ["queueMicrotask", "setImmediate", "nextTick"] });
    fetchMock.mockResolvedValue(res({}, 503));
    const list = [s(21)];
    renderHook(() => useCats(list));
    await act(async () => {});
    expect(fetchMock).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 5; i++) {
      await act(async () => {
        jest.advanceTimersByTime(5000);
      });
      await act(async () => {});
    }
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("다시 시도에서 성공하면 종류가 채워진다", async () => {
    jest.useFakeTimers({ doNotFake: ["queueMicrotask", "setImmediate", "nextTick"] });
    fetchMock.mockRejectedValueOnce(new Error("net")).mockResolvedValueOnce(res({ category: "cafe" }));
    const list = [s(31)];
    const { result } = renderHook(() => useCats(list));
    await act(async () => {});
    expect(result.current(s(31))).toBeNull();
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    await act(async () => {});
    expect(result.current(s(31))).toBe("cafe");
  });
});

