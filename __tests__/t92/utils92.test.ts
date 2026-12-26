// 화면 테스트 92차 — 공용 요청·사진 도구: authFetch(401 한 번 갱신 재시도), sessionFetch(읽기 요청 토큰),
// installFetchTimeout(우리 서버만 90초), photoUrl·imgSrc(가짜 주소·위키미디어 UA), commonsCredit·withPlaceImage(작가 표시),
// categoryArt(모르는 종류는 관광 그림)
import AsyncStorage from "@react-native-async-storage/async-storage";
import { authFetch } from "@/utils/authFetch";
import { sessionFetch, sessionHeaders } from "@/utils/sessionFetch";
import { photoUrl, imgSrc } from "@/utils/photoUrl";
import { commonsCredit, withPlaceImage } from "@/utils/placeImage";
import { categoryArt, CATEGORY_ART } from "@/constants/categoryArt";

const res = (status: number) => ({ ok: status >= 200 && status < 300, status } as Response);
let fetchMock: jest.Mock;
const realFetch = global.fetch;
beforeEach(async () => {
  fetchMock = jest.fn(() => Promise.resolve(res(200)));
  global.fetch = fetchMock as unknown as typeof fetch;
  await AsyncStorage.clear();
});
afterAll(() => {
  global.fetch = realFetch;
});
const headersOf = (call: number) => (fetchMock.mock.calls[call][1] as RequestInit).headers as Record<string, string>;

describe("authFetch", () => {
  test("토큰이 있으면 Bearer를 붙이고 원래 헤더도 유지, 401이 아니면 한 번만 보냄", async () => {
    const refresh = jest.fn();
    const r = await authFetch("https://api.test/x", { method: "POST", headers: { "Content-Type": "application/json" } }, { token: "a" }, refresh);
    expect(r.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(headersOf(0)).toEqual({ "Content-Type": "application/json", Authorization: "Bearer a" });
    expect((fetchMock.mock.calls[0][1] as RequestInit).method).toBe("POST");
    expect(refresh).not.toHaveBeenCalled();
  });

  test("token이 null이면 Authorization 없이 보냄(비로그인 경로)", async () => {
    await authFetch("https://api.test/x", {}, { token: null }, jest.fn());
    expect(headersOf(0)).toEqual({});
  });

  test("401이면 갱신한 새 토큰으로 다시 보내고 auth.token을 바꿈", async () => {
    fetchMock.mockResolvedValueOnce(res(401)).mockResolvedValueOnce(res(200));
    const auth = { token: "old" };
    const r = await authFetch("https://api.test/x", {}, auth, () => Promise.resolve("new"));
    expect(r.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(headersOf(1).Authorization).toBe("Bearer new");
    expect(auth.token).toBe("new");
  });

  test("갱신이 null이면 저장된 accessToken으로 다시 보냄", async () => {
    await AsyncStorage.setItem("accessToken", "stored");
    fetchMock.mockResolvedValueOnce(res(401)).mockResolvedValueOnce(res(200));
    const auth = { token: "old" };
    await authFetch("https://api.test/x", {}, auth, () => Promise.resolve(null));
    expect(headersOf(1).Authorization).toBe("Bearer stored");
    expect(auth.token).toBe("stored");
  });

  test("새 토큰을 못 얻거나 같은 토큰이면 재시도 없이 401을 돌려주고 auth.token 그대로", async () => {
    fetchMock.mockResolvedValue(res(401));
    const a1 = { token: "old" };
    expect((await authFetch("u", {}, a1, () => Promise.resolve(null))).status).toBe(401);
    expect(a1.token).toBe("old");
    const a2 = { token: "same" };
    expect((await authFetch("u", {}, a2, () => Promise.resolve("same"))).status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("재시도도 401이면 그 응답을 그대로(세 번째 요청 없음)", async () => {
    fetchMock.mockResolvedValue(res(401));
    const r = await authFetch("u", {}, { token: "old" }, () => Promise.resolve("new"));
    expect(r.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("500 등 다른 오류는 갱신하지 않고 그대로 돌려줌", async () => {
    fetchMock.mockResolvedValueOnce(res(500));
    const refresh = jest.fn();
    expect((await authFetch("u", {}, { token: "t" }, refresh)).status).toBe(500);
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("sessionFetch", () => {
  test("저장된 토큰이 없으면 헤더 없이(비로그인)", async () => {
    expect(await sessionHeaders()).toEqual({});
    await sessionFetch("https://api.test/posts");
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/posts", { headers: {} });
  });

  test("저장된 토큰이 있으면 Bearer를 붙이고 넘긴 헤더·method는 유지", async () => {
    await AsyncStorage.setItem("accessToken", "tk");
    await sessionFetch("https://api.test/posts", { method: "GET", headers: { X: "1" } });
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/posts", { method: "GET", headers: { X: "1", Authorization: "Bearer tk" } });
  });

  test("저장소 읽기가 실패해도 비로그인으로 보냄", async () => {
    const spy = jest.spyOn(AsyncStorage, "getItem").mockRejectedValueOnce(new Error("disk"));
    expect(await sessionHeaders()).toEqual({});
    spy.mockRestore();
  });
});

describe("installFetchTimeout", () => {
  // 90초 타이머가 실제 시간으로 남지 않게 가짜 시계로
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  const load = () => {
    let mod!: typeof import("@/utils/fetchTimeout");
    let ax!: typeof import("axios").default;
    jest.isolateModules(() => {
      mod = require("@/utils/fetchTimeout");
      ax = require("axios").default ?? require("axios");
    });
    return { install: mod.installFetchTimeout, axios: ax };
  };

  test("우리 서버 주소엔 signal을 붙여 90초 뒤 끊음, 89초엔 안 끊음", () => {
    const original = fetchMock;
    const { install } = load();
    install();
    global.fetch("https://api.test/places");
    const signal = (original.mock.calls[0][1] as RequestInit).signal as AbortSignal;
    expect(signal).toBeDefined();
    jest.advanceTimersByTime(89_000);
    expect(signal.aborted).toBe(false);
    jest.advanceTimersByTime(1_000);
    expect(signal.aborted).toBe(true);
  });

  test("다른 주소(Supabase 등)나 signal을 직접 준 요청은 그대로 넘김", () => {
    const original = fetchMock;
    const { install } = load();
    install();
    global.fetch("https://supabase.example/rest");
    expect(original.mock.calls[0][1]).toBeUndefined();
    const own = new AbortController();
    global.fetch("https://api.test/weather", { signal: own.signal });
    expect((original.mock.calls[1][1] as RequestInit).signal).toBe(own.signal);
  });

  test("URL 객체로 불러도 우리 서버면 signal을 붙이고, 다른 init 값은 유지", () => {
    const original = fetchMock;
    const { install } = load();
    install();
    global.fetch(new URL("https://api.test/x"), { method: "POST" });
    const init = original.mock.calls[0][1] as RequestInit;
    expect(init.method).toBe("POST");
    expect(init.signal).toBeDefined();
  });

  test("두 번 불러도 한 번만 감쌈(fetch가 겹으로 안 싸임)", () => {
    const { install } = load();
    install();
    const wrapped = global.fetch;
    install();
    expect(global.fetch).toBe(wrapped);
  });

  test("axios 기본 시간 제한이 없으면 90초로, 이미 있으면 그대로", () => {
    const a = load();
    a.axios.defaults.timeout = 0;
    a.install();
    expect(a.axios.defaults.timeout).toBe(90_000);
    const b = load();
    b.axios.defaults.timeout = 5_000;
    b.install();
    expect(b.axios.defaults.timeout).toBe(5_000);
  });
});

describe("photoUrl·imgSrc", () => {
  test("https 주소는 앞뒤 공백을 자르고 그대로", () => {
    expect(photoUrl("  https://cdn.example.com/a.jpg ")).toBe("https://cdn.example.com/a.jpg");
    expect(photoUrl("HTTPS://CDN.example.com/a.jpg")).toBe("HTTPS://CDN.example.com/a.jpg");
  });

  test("빈 값·'null'·http·상대경로·호스트 없는 주소는 null", () => {
    [undefined, null, "", "   ", "null", "http://a.com/x.jpg", "/img/a.jpg", "https:///a.jpg"].forEach((u) => expect(photoUrl(u)).toBeNull());
  });

  test("테스트 더미 dummy.image(하위 도메인·포트 포함)는 null, 이름만 비슷한 도메인은 통과", () => {
    expect(photoUrl("https://dummy.image/place_1.jpg")).toBeNull();
    expect(photoUrl("https://cdn.DUMMY.image/p.jpg")).toBeNull();
    expect(photoUrl("https://dummy.image:443/p.jpg")).toBeNull();
    expect(photoUrl("https://notdummy.image/p.jpg")).toBe("https://notdummy.image/p.jpg");
  });

  test("위키미디어(commons·upload)만 User-Agent를 붙이고 나머지는 주소만", () => {
    expect(imgSrc("https://upload.wikimedia.org/a.jpg").headers?.["User-Agent"]).toMatch(/^niru\/1\.0/);
    expect(imgSrc("https://commons.wikimedia.org/wiki/Special:FilePath/a.jpg").headers).toBeDefined();
    expect(imgSrc("https://en.wikipedia.org/a.jpg")).toEqual({ uri: "https://en.wikipedia.org/a.jpg" });
    expect(imgSrc("https://cdn.example.com/a.jpg")).toEqual({ uri: "https://cdn.example.com/a.jpg" });
  });
});

describe("commonsCredit·withPlaceImage", () => {
  const URL_OK = "https://commons.wikimedia.org/wiki/Special:FilePath/Bridgestone_Museum.jpg?width=800";

  test("공용 FilePath 주소면 밑줄을 공백으로 바꿔 작가·라이선스를 찾고 파일 페이지 주소를 만듦", () => {
    expect(commonsCredit(URL_OK)).toEqual({
      author: "david.orban",
      license: "CC BY 2.0",
      pageUrl: "https://commons.wikimedia.org/wiki/File:Bridgestone_Museum.jpg",
    });
  });

  test("목록에 없는 파일·다른 주소·깨진 퍼센트 인코딩·빈 값은 null", () => {
    expect(commonsCredit("https://commons.wikimedia.org/wiki/Special:FilePath/No_Such_File_xyz.jpg")).toBeNull();
    expect(commonsCredit("https://upload.wikimedia.org/a/Bridgestone_Museum.jpg")).toBeNull();
    expect(commonsCredit("https://commons.wikimedia.org/wiki/Special:FilePath/%E0%A4%A")).toBeNull();
    expect(commonsCredit(null)).toBeNull();
    expect(commonsCredit(undefined)).toBeNull();
  });

  test("withPlaceImage: 공용 사진이면 photo_credit을 붙인 새 객체, 아니면 같은 객체 그대로", () => {
    const p = { id: 1, thumbnail_url: URL_OK };
    const out = withPlaceImage(p);
    expect(out).not.toBe(p);
    expect(out.photo_credit?.author).toBe("david.orban");
    expect(out.id).toBe(1);
    const q = { id: 2, thumbnail_url: "https://cdn.example.com/a.jpg" };
    expect(withPlaceImage(q)).toBe(q);
    const r = { id: 3, thumbnail_url: null };
    expect(withPlaceImage(r)).toBe(r);
  });
});

describe("categoryArt", () => {
  test("아는 종류는 그 그림, 편의시설 세부(locker·charging)는 facility 그림", () => {
    expect(categoryArt("cafe")).toBe(CATEGORY_ART.cafe);
    expect(categoryArt("conbini")).toBe(CATEGORY_ART.conbini);
    expect(categoryArt("locker")).toBe(CATEGORY_ART.facility);
    expect(categoryArt("charging")).toBe(CATEGORY_ART.facility);
  });

  test("모르는 종류·빈 값·null은 관광 그림", () => {
    expect(categoryArt("hotel")).toBe(CATEGORY_ART.attraction);
    expect(categoryArt("")).toBe(CATEGORY_ART.attraction);
    expect(categoryArt(null)).toBe(CATEGORY_ART.attraction);
    expect(categoryArt(undefined)).toBe(CATEGORY_ART.attraction);
  });
});
