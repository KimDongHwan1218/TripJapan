import { withFetchTimeout } from "@/utils/fetchTimeout";

// 응답이 오지 않다가 signal이 끊기면 AbortError로 끝나는 가짜 fetch
function hangingFetch() {
  return jest.fn((_input: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
    })
  );
}

describe("withFetchTimeout", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("멈춘 fetch는 30초 뒤 오류로 끝난다", async () => {
    const inner = hangingFetch();
    const timed = withFetchTimeout(inner as unknown as typeof fetch, 30_000);
    const p = timed("https://x.supabase.co/rest/v1/youtuber_places");
    let settled = false;
    p.catch(() => {}).finally(() => (settled = true));

    jest.advanceTimersByTime(29_999);
    await Promise.resolve();
    expect(settled).toBe(false);

    jest.advanceTimersByTime(1);
    await expect(p).rejects.toMatchObject({ name: "AbortError" });
  });

  it("호출자가 준 signal로 먼저 끊을 수 있다", async () => {
    const inner = hangingFetch();
    const timed = withFetchTimeout(inner as unknown as typeof fetch, 30_000);
    const outer = new AbortController();
    const p = timed("https://x", { signal: outer.signal });
    outer.abort();
    await expect(p).rejects.toMatchObject({ name: "AbortError" });
  });

  it("제때 온 응답은 그대로 돌려준다", async () => {
    const res = { ok: true } as Response;
    const inner = jest.fn((_input: RequestInfo | URL, _init?: RequestInit) => Promise.resolve(res));
    const timed = withFetchTimeout(inner as unknown as typeof fetch, 30_000);
    await expect(timed("https://x", { method: "GET" })).resolves.toBe(res);
    expect(inner.mock.calls[0][1]).toMatchObject({ method: "GET" });
  });
});
