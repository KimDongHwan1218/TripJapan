// 화면 테스트 74차 — 요청 도우미(utils/sessionFetch·authFetch·weatherApi·fetchTimeout·openLink·photoUrl).
// 토큰 붙이기·401 재시도·날씨 서버 실패 시 Open-Meteo로 넘어가기·90초 시간 제한·바깥 앱 열기 실패 알림·가짜 사진 주소 거르기.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Alert, Linking } from "react-native";
import { sessionFetch, sessionHeaders } from "@/utils/sessionFetch";
import { authFetch } from "@/utils/authFetch";
import { fetchWeather } from "@/utils/weatherApi";
import { openLink } from "@/utils/openLink";
import { photoUrl, imgSrc } from "@/utils/photoUrl";

const ok = (body: unknown, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body }) as unknown as Response;
let fetchMock: jest.Mock;
const realFetch = global.fetch;

beforeEach(async () => {
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
  await AsyncStorage.clear();
});
afterAll(() => {
  global.fetch = realFetch;
});

describe("sessionFetch", () => {
  it("저장된 토큰이 없으면 Authorization 없이", async () => {
    expect(await sessionHeaders()).toEqual({});
    fetchMock.mockResolvedValue(ok([]));
    await sessionFetch("https://api.test/a", { headers: { X: "1" } });
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/a", { headers: { X: "1" } });
  });

  it("토큰이 있으면 기존 헤더에 Bearer를 더한다", async () => {
    await AsyncStorage.setItem("accessToken", "tok");
    fetchMock.mockResolvedValue(ok([]));
    await sessionFetch("https://api.test/a", { method: "GET", headers: { X: "1" } });
    expect(fetchMock.mock.calls[0][1]).toEqual({ method: "GET", headers: { X: "1", Authorization: "Bearer tok" } });
  });

  it("저장소 읽기가 실패해도 비로그인으로 보낸다", async () => {
    jest.spyOn(AsyncStorage, "getItem").mockRejectedValueOnce(new Error("io"));
    expect(await sessionHeaders()).toEqual({});
  });

  it("init 없이 불러도 headers 객체를 만든다", async () => {
    fetchMock.mockResolvedValue(ok([]));
    await sessionFetch("https://api.test/b");
    expect(fetchMock.mock.calls[0][1]).toEqual({ headers: {} });
  });
});

describe("authFetch", () => {
  it("401이 아니면 갱신하지 않고 그대로 돌려준다", async () => {
    const refresh = jest.fn();
    fetchMock.mockResolvedValue(ok({}, 500));
    const res = await authFetch("u", { method: "POST" }, { token: "a" }, refresh);
    expect(res.status).toBe(500);
    expect(refresh).not.toHaveBeenCalled();
    expect(fetchMock.mock.calls[0][1].headers).toEqual({ Authorization: "Bearer a" });
  });

  it("token이 null이면 Authorization 없이 보낸다(비로그인 경로)", async () => {
    fetchMock.mockResolvedValue(ok({}));
    await authFetch("u", { headers: { "Content-Type": "application/json" } }, { token: null }, jest.fn());
    expect(fetchMock.mock.calls[0][1].headers).toEqual({ "Content-Type": "application/json" });
  });

  it("401이면 한 번 갱신해 새 토큰으로 다시 보내고 auth.token을 바꾼다", async () => {
    fetchMock.mockResolvedValueOnce(ok({}, 401)).mockResolvedValueOnce(ok({ done: true }));
    const auth = { token: "old" };
    const res = await authFetch("u", {}, auth, async () => "new");
    expect(res.status).toBe(200);
    expect(auth.token).toBe("new");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][1].headers).toEqual({ Authorization: "Bearer new" });
  });

  it("갱신이 null이면 저장된 토큰으로 다시 보낸다", async () => {
    await AsyncStorage.setItem("accessToken", "stored");
    fetchMock.mockResolvedValueOnce(ok({}, 401)).mockResolvedValueOnce(ok({}));
    const auth = { token: "old" };
    await authFetch("u", {}, auth, async () => null);
    expect(auth.token).toBe("stored");
    expect(fetchMock.mock.calls[1][1].headers).toEqual({ Authorization: "Bearer stored" });
  });

  it("새 토큰이 없거나 같은 토큰이면 재시도하지 않고 401을 돌려준다", async () => {
    fetchMock.mockResolvedValue(ok({}, 401));
    const a1 = { token: "same" };
    expect((await authFetch("u", {}, a1, async () => "same")).status).toBe(401);
    expect(a1.token).toBe("same");
    const a2 = { token: "x" };
    expect((await authFetch("u", {}, a2, async () => null)).status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("재시도도 401이면 그 응답을 돌려준다(두 번만 보냄)", async () => {
    fetchMock.mockResolvedValue(ok({}, 401));
    const res = await authFetch("u", {}, { token: "a" }, async () => "b");
    expect(res.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("fetchWeather", () => {
  it("우리 서버 /weather를 먼저 부르고 쿼리를 붙인다", async () => {
    fetchMock.mockResolvedValue(ok({ current: { temperature_2m: 3 } }));
    const d = await fetchWeather({ lat: 35.6, lon: 139.7, current: "temperature_2m", daily: "x", forecastDays: 3 });
    expect(d.current.temperature_2m).toBe(3);
    const url = fetchMock.mock.calls[0][0] as string;
    expect(url.startsWith("https://api.test/weather?")).toBe(true);
    expect(url).toContain("lat=35.6");
    expect(url).toContain("lon=139.7");
    expect(url).toContain("current=temperature_2m");
    expect(url).toContain("daily=x");
    expect(url).toContain("forecast_days=3");
    expect(fetchMock.mock.calls[0][1].signal).toBeDefined();
  });

  it("선택 값이 없으면 lat·lon만", async () => {
    fetchMock.mockResolvedValue(ok({}));
    await fetchWeather({ lat: 1, lon: 2 });
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/weather?lat=1&lon=2");
  });

  it("서버가 !ok면 Open-Meteo로 한 번 더(도쿄 시간대)", async () => {
    fetchMock.mockResolvedValueOnce(ok({}, 502)).mockResolvedValueOnce(ok({ fallback: true }));
    const d = await fetchWeather({ lat: 1, lon: 2, daily: "temperature_2m_max", forecastDays: 7 });
    expect(d).toEqual({ fallback: true });
    const url = fetchMock.mock.calls[1][0] as string;
    expect(url.startsWith("https://api.open-meteo.com/v1/forecast?")).toBe(true);
    expect(url).toContain("latitude=1");
    expect(url).toContain("longitude=2");
    expect(url).toContain("timezone=Asia%2FTokyo");
    expect(url).toContain("forecast_days=7");
  });

  it("서버 네트워크 오류도 Open-Meteo로 넘어간다", async () => {
    fetchMock.mockRejectedValueOnce(new Error("Network request failed")).mockResolvedValueOnce(ok({ ok: 1 }));
    expect(await fetchWeather({ lat: 1, lon: 2 })).toEqual({ ok: 1 });
  });

  it("둘 다 실패하면 던진다", async () => {
    fetchMock.mockResolvedValueOnce(ok({}, 500)).mockResolvedValueOnce(ok({}, 503));
    await expect(fetchWeather({ lat: 1, lon: 2 })).rejects.toThrow("HTTP 503");
  });
});

describe("openLink", () => {
  it("열리면 알림 없음", async () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    openLink("https://x.test");
    await Promise.resolve();
    expect(open).toHaveBeenCalledWith("https://x.test");
    expect(alert).not.toHaveBeenCalled();
  });

  it("열 앱이 없으면 기본 문구로 알림", async () => {
    jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("no"));
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    openLink("mailto:a@b.c");
    await new Promise((r) => setImmediate(r));
    expect(alert).toHaveBeenCalledWith("열 수 없어요", "이 기기에서 열 수 있는 앱이 없어요.");
  });

  it("실패 문구를 바꿀 수 있다", async () => {
    jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("no"));
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    openLink("tel:1", "전화를 걸 수 없어요.");
    await new Promise((r) => setImmediate(r));
    expect(alert).toHaveBeenCalledWith("열 수 없어요", "전화를 걸 수 없어요.");
  });
});

describe("photoUrl·imgSrc", () => {
  it.each([
    [null],
    [undefined],
    [""],
    ["   "],
    ["null"],
    ["http://a.com/x.jpg"],
    ["/rel/x.jpg"],
    ["https://"],
    ["https:///x"],
    ["https://dummy.image/place_1.jpg"],
    ["https://cdn.dummy.image/p.jpg"],
    ["https://DUMMY.IMAGE/p.jpg"],
  ])("%p는 사진 없음(null)", (u) => {
    expect(photoUrl(u as string | null | undefined)).toBeNull();
  });

  it("https 주소는 앞뒤 공백을 지워 돌려준다", () => {
    expect(photoUrl("  https://a.com/x.jpg ")).toBe("https://a.com/x.jpg");
    expect(photoUrl("HTTPS://a.com/x.jpg")).toBe("HTTPS://a.com/x.jpg");
  });

  it("dummy.image를 이름에 품은 다른 도메인은 거르지 않는다", () => {
    expect(photoUrl("https://notdummy.image/x.jpg")).toBe("https://notdummy.image/x.jpg");
    expect(photoUrl("https://dummy.image.com/x.jpg")).toBe("https://dummy.image.com/x.jpg");
  });

  it("포트·쿼리가 붙은 가짜 호스트도 거른다", () => {
    expect(photoUrl("https://dummy.image:443/x")).toBeNull();
    expect(photoUrl("https://dummy.image?x=1")).toBeNull();
  });

  it("위키미디어만 User-Agent를 붙인다", () => {
    expect(imgSrc("https://upload.wikimedia.org/a.jpg").headers?.["User-Agent"]).toMatch(/^niru\/1\.0/);
    expect(imgSrc("https://commons.wikimedia.org/a.jpg").headers).toBeDefined();
    expect(imgSrc("https://example.com/a.jpg")).toEqual({ uri: "https://example.com/a.jpg" });
    expect(imgSrc("https://en.wikipedia.org/a.jpg").headers).toBeUndefined();
  });
});

describe("installFetchTimeout", () => {
  let inner: jest.Mock;
  let install: () => void;
  let axios: { defaults: { timeout?: number } };
  beforeEach(() => {
    jest.resetModules();
    jest.useFakeTimers();
    inner = jest.fn(async () => ok({}));
    global.fetch = inner as unknown as typeof fetch;
    axios = require("axios").default ?? require("axios");
    axios.defaults.timeout = 0;
    install = require("@/utils/fetchTimeout").installFetchTimeout;
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it("우리 서버 주소엔 signal을 붙이고 90초 뒤 abort", async () => {
    install();
    await fetch("https://api.test/x", { method: "GET" });
    const init = inner.mock.calls[0][1] as RequestInit;
    expect(init.method).toBe("GET");
    expect(init.signal?.aborted).toBe(false);
    jest.advanceTimersByTime(89_999);
    expect(init.signal?.aborted).toBe(false);
    jest.advanceTimersByTime(1);
    expect(init.signal?.aborted).toBe(true);
  });

  it("다른 주소·직접 준 signal은 그대로 넘긴다", async () => {
    install();
    await fetch("https://supabase.test/x");
    expect(inner.mock.calls[0][1]).toBeUndefined();
    const ctrl = new AbortController();
    const mine = { signal: ctrl.signal };
    await fetch("https://api.test/y", mine);
    expect(inner.mock.calls[1][1]).toBe(mine);
  });

  it("URL 객체도 주소로 본다", async () => {
    install();
    await fetch(new URL("https://api.test/z"));
    expect((inner.mock.calls[0][1] as RequestInit).signal).toBeDefined();
  });

  it("axios 기본 시간 제한이 없으면 90초로", () => {
    install();
    expect(axios.defaults.timeout).toBe(90_000);
  });

  it("두 번 불러도 한 번만 감싼다", async () => {
    install();
    const wrapped = global.fetch;
    install();
    expect(global.fetch).toBe(wrapped);
  });
});
