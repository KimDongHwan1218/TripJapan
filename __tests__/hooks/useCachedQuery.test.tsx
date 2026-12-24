// useCachedQuery — 탭별 메모리 캐시 + 처음 보는 key는 즉시 스켈레톤(CLAUDE.md '캐싱').
// 처음: loading → data / 실패(500·401·네트워크): error 문구 → refresh로 다시 받기 / 같은 key 다시 열면 로딩 없이 캐시 /
// key가 바뀌면 이전 데이터 잔상 없이 비우고, 늦게 온 옛 key 응답이 새 화면을 덮지 않음(22회차 요청 번호) / skip·null key /
// invalidateCachedQuery(접두어). 2026-12-24 오토파일럿(tests-screens-13)
import { renderHook, act, waitFor } from "@testing-library/react-native";
import { useCachedQuery, invalidateCachedQuery } from "@/hooks/useCachedQuery";

beforeEach(() => invalidateCachedQuery());

const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

it("처음 보는 key는 loading=true·data=null로 시작해 받은 값으로 바뀐다", async () => {
  const fetcher = jest.fn(async () => ["a"]);
  const { result } = renderHook(() => useCachedQuery("k1", fetcher));
  expect(result.current.loading).toBe(true);
  expect(result.current.data).toBeNull();
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.data).toEqual(["a"]);
  expect(result.current.error).toBeNull();
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it.each([
  ["500", new Error("요청 실패 500")],
  ["401", new Error("401")],
  ["네트워크", new TypeError("Network request failed")],
])("%s 실패면 error 문구, refresh로 다시 받으면 data가 채워지고 error가 지워진다", async (_l, err) => {
  const fetcher = jest.fn().mockRejectedValueOnce(err).mockResolvedValueOnce({ ok: 1 });
  const { result } = renderHook(() => useCachedQuery("k-err", fetcher));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.error).toBe(err.message);
  expect(result.current.data).toBeNull();
  await act(async () => {
    await result.current.refresh();
  });
  expect(result.current.error).toBeNull();
  expect(result.current.data).toEqual({ ok: 1 });
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it("message 없는 실패는 기본 문구", async () => {
  const fetcher = jest.fn().mockRejectedValue({});
  const { result } = renderHook(() => useCachedQuery("k-nomsg", fetcher));
  await waitFor(() => expect(result.current.error).toBe("요청에 실패했어요"));
});

it("실패는 캐시하지 않는다 — 다시 열면 또 받는다", async () => {
  const fetcher = jest.fn().mockRejectedValueOnce(new Error("x")).mockResolvedValueOnce(1);
  const first = renderHook(() => useCachedQuery("k-nocache", fetcher));
  await waitFor(() => expect(first.result.current.error).toBe("x"));
  first.unmount();
  const second = renderHook(() => useCachedQuery("k-nocache", fetcher));
  expect(second.result.current.loading).toBe(true);
  await waitFor(() => expect(second.result.current.data).toBe(1));
});

it("같은 key로 다시 열면 로딩 없이 캐시를 바로 보이고 다시 묻지 않는다", async () => {
  const fetcher = jest.fn(async () => "cached");
  const first = renderHook(() => useCachedQuery("k-cache", fetcher));
  await waitFor(() => expect(first.result.current.data).toBe("cached"));
  first.unmount();
  const second = renderHook(() => useCachedQuery("k-cache", fetcher));
  expect(second.result.current.loading).toBe(false);
  expect(second.result.current.data).toBe("cached");
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it("refresh는 캐시가 있어도 다시 받는다", async () => {
  let n = 0;
  const fetcher = jest.fn(async () => ++n);
  const { result } = renderHook(() => useCachedQuery("k-refresh", fetcher));
  await waitFor(() => expect(result.current.data).toBe(1));
  await act(async () => {
    await result.current.refresh();
  });
  expect(result.current.data).toBe(2);
});

it("key가 바뀌면 이전 데이터를 비우고, 늦게 온 옛 key 응답이 새 key 화면을 덮지 않는다(옛 응답은 캐시엔 들어감)", async () => {
  const a = deferred<string>();
  const b = deferred<string>();
  const fetchers: Record<string, () => Promise<string>> = { A: () => a.promise, B: () => b.promise };
  const { result, rerender } = renderHook(({ k }: { k: string }) => useCachedQuery(k, fetchers[k]), { initialProps: { k: "A" } });
  rerender({ k: "B" });
  expect(result.current.loading).toBe(true);
  expect(result.current.data).toBeNull();
  await act(async () => {
    b.resolve("B-data");
  });
  expect(result.current.data).toBe("B-data");
  await act(async () => {
    a.resolve("A-data");
  });
  expect(result.current.data).toBe("B-data");
  expect(result.current.loading).toBe(false);
  // 옛 응답도 원래 key로 캐시됨 → A로 돌아가면 바로 보임
  rerender({ k: "A" });
  expect(result.current.data).toBe("A-data");
  expect(result.current.loading).toBe(false);
});

it("늦게 온 옛 key 실패도 새 화면에 오류로 뜨지 않는다", async () => {
  const a = deferred<string>();
  const fetchers: Record<string, () => Promise<string>> = { A: () => a.promise, B: async () => "B" };
  const { result, rerender } = renderHook(({ k }: { k: string }) => useCachedQuery(k, fetchers[k]), { initialProps: { k: "A" } });
  rerender({ k: "B" });
  await waitFor(() => expect(result.current.data).toBe("B"));
  await act(async () => {
    a.reject(new Error("old fail"));
  });
  expect(result.current.error).toBeNull();
  expect(result.current.data).toBe("B");
});

it("skip이거나 key가 null이면 묻지 않고 loading=false·data=null", async () => {
  const fetcher = jest.fn(async () => 1);
  const s = renderHook(() => useCachedQuery("k-skip", fetcher, { skip: true }));
  const n = renderHook(() => useCachedQuery(null, fetcher));
  expect(s.result.current).toMatchObject({ loading: false, data: null });
  expect(n.result.current).toMatchObject({ loading: false, data: null });
  await act(async () => {
    await s.result.current.refresh();
  });
  expect(fetcher).not.toHaveBeenCalled();
});

it("skip으로 바뀌면 진행 중 응답이 들어오지 않는다", async () => {
  const d = deferred<number>();
  const { result, rerender } = renderHook(({ skip }: { skip: boolean }) => useCachedQuery("k-toskip", () => d.promise, { skip }), {
    initialProps: { skip: false },
  });
  expect(result.current.loading).toBe(true);
  rerender({ skip: true });
  expect(result.current.loading).toBe(false);
  await act(async () => {
    d.resolve(7);
  });
  expect(result.current.data).toBeNull();
});

it("invalidateCachedQuery(접두어)는 그 key와 'key::…'만 지운다", async () => {
  const f = (v: string) => jest.fn(async () => v);
  const fa = f("a");
  const fb = f("b");
  const fc = f("c");
  for (const [k, fn] of [["anime", fa], ["anime::12", fb], ["animeX", fc]] as const) {
    const h = renderHook(() => useCachedQuery(k, fn));
    await waitFor(() => expect(h.result.current.loading).toBe(false));
    h.unmount();
  }
  invalidateCachedQuery("anime");
  expect(renderHook(() => useCachedQuery("anime", fa)).result.current.loading).toBe(true);
  expect(renderHook(() => useCachedQuery("anime::12", fb)).result.current.loading).toBe(true);
  const kept = renderHook(() => useCachedQuery("animeX", fc));
  expect(kept.result.current).toMatchObject({ loading: false, data: "c" });
  await waitFor(() => expect(fa).toHaveBeenCalledTimes(2));
});
