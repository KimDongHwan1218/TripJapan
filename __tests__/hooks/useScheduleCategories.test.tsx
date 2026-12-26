// 일정 줄 장소 종류 훅(useScheduleCategories) — 404는 '종류 없음'으로 굳히고, 5xx·네트워크 실패는 5초 뒤 최대 3번 다시 시도.
// 모듈 캐시가 테스트끼리 이어지므로 테스트마다 다른 place_id를 씀(테스트 94차, 2026-12-26 오토파일럿). 공통 목은 jest.setup.tsx
import { renderHook, act, waitFor } from "@testing-library/react-native";
import { useScheduleCategories } from "@/screens/schedules/hooks/useScheduleCategories";
import type { Schedule } from "@/contexts/TripContext";

const sch = (place_id: string | number | null, id = Math.random()) => ({ id, place_id }) as unknown as Schedule;
const res = (status: number, body: unknown) =>
  ({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) }) as Response;
const idOf = (url: string) => url.split("/places/")[1];

let fetchMock: jest.Mock;
beforeEach(() => {
  fetchMock = jest.fn((url: string) => Promise.resolve(res(200, { category: `cat-${idOf(url)}` })));
  global.fetch = fetchMock as unknown as typeof fetch;
});
afterEach(() => jest.useRealTimers());

// 남은 마이크로태스크(Promise.all → then)를 비움
const flush = () => act(async () => {});

describe("useScheduleCategories", () => {
  test("일정이 없거나(undefined) 빈 배열이면 요청하지 않음", () => {
    renderHook(() => useScheduleCategories(undefined));
    renderHook(() => useScheduleCategories([]));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("place_id 없는 일정(직접 적은 일정)은 요청 없이 null", () => {
    const s = sch(null);
    const { result } = renderHook(() => useScheduleCategories([s]));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current(s)).toBeNull();
  });

  test("받기 전엔 null, 받으면 장소 종류", async () => {
    const s = sch("a1");
    const { result } = renderHook(() => useScheduleCategories([s]));
    expect(result.current(s)).toBeNull();
    await waitFor(() => expect(result.current(s)).toBe("cat-a1"));
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/places/a1");
  });

  test("같은 장소가 여러 일정에 있어도 한 번만 요청, 숫자 id도 문자로 같게", async () => {
    const list = [sch(501), sch("501"), sch("b2")];
    const { result } = renderHook(() => useScheduleCategories(list));
    await waitFor(() => expect(result.current(list[2])).toBe("cat-b2"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.current(list[0])).toBe("cat-501");
    expect(result.current(list[1])).toBe("cat-501");
  });

  test("한 번 받은 장소는 다른 화면(새로 마운트)에서도 다시 받지 않음(모듈 캐시)", async () => {
    const s = sch("c3");
    const first = renderHook(() => useScheduleCategories([s]));
    await waitFor(() => expect(first.result.current(s)).toBe("cat-c3"));
    first.unmount();
    fetchMock.mockClear();
    const second = renderHook(() => useScheduleCategories([s]));
    expect(second.result.current(s)).toBe("cat-c3");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("404는 '종류 없음'으로 굳혀 다시 시도하지 않음", async () => {
    jest.useFakeTimers();
    fetchMock.mockResolvedValueOnce(res(404, {}));
    const s = sch("e5");
    const { result } = renderHook(() => useScheduleCategories([s]));
    await flush();
    await act(async () => jest.advanceTimersByTime(30000));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.current(s)).toBeNull();
  });

  test("500이면 5초 뒤 다시 시도해 성공하면 종류가 나옴", async () => {
    jest.useFakeTimers();
    fetchMock.mockResolvedValueOnce(res(500, {}));
    const s = sch("f6");
    const { result } = renderHook(() => useScheduleCategories([s]));
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(async () => jest.advanceTimersByTime(4999));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(async () => jest.advanceTimersByTime(1));
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.current(s)).toBe("cat-f6");
  });

  test("계속 실패하면 처음 + 다시 시도 3번 = 4번에서 멈춤", async () => {
    jest.useFakeTimers();
    fetchMock.mockResolvedValue(res(503, {}));
    const s = sch("g7");
    const { result } = renderHook(() => useScheduleCategories([s]));
    for (let i = 0; i < 6; i++) {
      await flush();
      await act(async () => jest.advanceTimersByTime(5000));
    }
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(result.current(s)).toBeNull();
  });

  test("네트워크 끊김(reject)·깨진 JSON도 캐시하지 않고 다시 시도", async () => {
    jest.useFakeTimers();
    fetchMock
      .mockRejectedValueOnce(new Error("Network request failed"))
      .mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.reject(new SyntaxError("bad")) } as Response);
    const s = sch("h8");
    const { result } = renderHook(() => useScheduleCategories([s]));
    await flush();
    await act(async () => jest.advanceTimersByTime(5000));
    await flush();
    await act(async () => jest.advanceTimersByTime(5000));
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(result.current(s)).toBe("cat-h8");
  });

  test("의심점: 여러 장소 중 일부만 실패하면 실패한 것만 5초를 안 기다리고 바로 다시 요청", async () => {
    // 의심점: 일부가 성공하면 missing이 줄어 key가 바뀌고, effect가 곧바로 다시 돌아 남은 장소를 즉시 다시 받음
    // (그 사이 걸어 둔 5초 타이머는 cleanup이 지움). 주석의 '5초 뒤 다시 시도'와 다르지만 요청 한 번 더일 뿐 —
    // key가 줄어들 때만 생겨 끝없이 돌진 않고, 화면에는 종류가 조금 더 빨리 나올 뿐이라 사용자가 겪는 문제는 없음
    jest.useFakeTimers();
    let bTries = 0;
    fetchMock.mockImplementation((url: string) => {
      if (idOf(url) === "i9b" && ++bTries === 1) return Promise.resolve(res(500, {}));
      return Promise.resolve(res(200, { category: `cat-${idOf(url)}` }));
    });
    const a = sch("i9a");
    const b = sch("i9b");
    const { result } = renderHook(() => useScheduleCategories([a, b]));
    await flush();
    await flush();
    expect(fetchMock.mock.calls.map((c) => idOf(c[0]))).toEqual(["i9a", "i9b", "i9b"]);
    expect(result.current(a)).toBe("cat-i9a");
    expect(result.current(b)).toBe("cat-i9b");
  });

  test("화면을 떠난 뒤 늦은 응답·대기 중 타이머가 다시 요청하지 않음", async () => {
    jest.useFakeTimers();
    let resolve!: (r: Response) => void;
    fetchMock.mockReturnValueOnce(new Promise<Response>((r) => (resolve = r)));
    const s = sch("j10");
    const errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    const { unmount } = renderHook(() => useScheduleCategories([s]));
    unmount();
    await act(async () => resolve(res(500, {})));
    await act(async () => jest.advanceTimersByTime(20000));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(errSpy).not.toHaveBeenCalled();
    errSpy.mockRestore();
  });

  test("의심점: 다시 시도 횟수가 장소가 바뀌어도 줄지 않아, 나중에 더한 장소는 다시 시도를 못 받음", async () => {
    // 의심점: retry 상태가 key가 바뀔 때 0으로 돌아가지 않음 — 한 장소가 4번 실패해 retry=3이 된 뒤 Day 칩을 바꾸거나 일정을 더해
    // 새 장소가 한 번 실패하면 다시 시도 없이(retry<3 거짓) 그 화면을 다시 열 때까지 종류 줄이 빔.
    // 사용자 영향: 서버가 오래 깨는 중(30~60초)에 일정 화면을 보고 있다가 Day를 바꾸면 그 Day 일정 둘째 줄(종류)이 빈 채로 남을 수 있음 — 겪을 수 있으나 빈 줄일 뿐(오류 표시 없음)
    jest.useFakeTimers();
    fetchMock.mockResolvedValue(res(500, {}));
    const a = sch("k11");
    const b = sch("k12");
    const { rerender } = renderHook(({ list }: { list: Schedule[] }) => useScheduleCategories(list), { initialProps: { list: [a] } });
    for (let i = 0; i < 6; i++) {
      await flush();
      await act(async () => jest.advanceTimersByTime(5000));
    }
    expect(fetchMock).toHaveBeenCalledTimes(4);
    fetchMock.mockClear();
    rerender({ list: [b] });
    for (let i = 0; i < 4; i++) {
      await flush();
      await act(async () => jest.advanceTimersByTime(5000));
    }
    expect(fetchMock.mock.calls.map((c) => idOf(c[0]))).toEqual(["k12"]);
  });
});
