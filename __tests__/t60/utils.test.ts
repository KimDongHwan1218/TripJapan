// 60차: 적게 다뤄진 utils — authFetch(401 갱신 재시도), sessionFetch(토큰 붙이기), koreanize(번역 실패 시 원문 숨김)
import AsyncStorage from "@react-native-async-storage/async-storage";
import { authFetch } from "@/utils/authFetch";
import { sessionFetch, sessionHeaders } from "@/utils/sessionFetch";

const res = (status: number, body: unknown = {}) => ({ status, ok: status < 400, json: async () => body }) as unknown as Response;

beforeEach(async () => {
  await AsyncStorage.clear();
  (global as any).fetch = jest.fn();
});

describe("authFetch", () => {
  it("200이면 갱신하지 않고 토큰을 붙여 한 번만 보냄", async () => {
    (fetch as jest.Mock).mockResolvedValue(res(200));
    const refresh = jest.fn();
    const r = await authFetch("u", { method: "GET" }, { token: "a" }, refresh);
    expect(r.status).toBe(200);
    expect(refresh).not.toHaveBeenCalled();
    expect((fetch as jest.Mock).mock.calls[0][1].headers.Authorization).toBe("Bearer a");
  });
  it("401이면 갱신한 토큰으로 다시 보내고 auth.token을 바꿈", async () => {
    (fetch as jest.Mock).mockResolvedValueOnce(res(401)).mockResolvedValueOnce(res(200));
    const auth = { token: "old" };
    const r = await authFetch("u", {}, auth, async () => "new");
    expect(r.status).toBe(200);
    expect(auth.token).toBe("new");
    expect((fetch as jest.Mock).mock.calls[1][1].headers.Authorization).toBe("Bearer new");
  });
  it("갱신이 null이면 저장된 토큰을 씀, 그것도 같으면 401 그대로", async () => {
    await AsyncStorage.setItem("accessToken", "old");
    (fetch as jest.Mock).mockResolvedValue(res(401));
    const auth = { token: "old" };
    const r = await authFetch("u", {}, auth, async () => null);
    expect(r.status).toBe(401);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(auth.token).toBe("old");
  });
  it("500은 재시도하지 않음, token null이면 Authorization 없음", async () => {
    (fetch as jest.Mock).mockResolvedValue(res(500));
    const refresh = jest.fn();
    const r = await authFetch("u", { headers: { X: "1" } }, { token: null }, refresh);
    expect(r.status).toBe(500);
    expect(refresh).not.toHaveBeenCalled();
    expect((fetch as jest.Mock).mock.calls[0][1].headers).toEqual({ X: "1" });
  });
});

describe("sessionFetch", () => {
  it("비로그인이면 헤더 없음", async () => {
    expect(await sessionHeaders()).toEqual({});
    (fetch as jest.Mock).mockResolvedValue(res(200));
    await sessionFetch("u");
    expect((fetch as jest.Mock).mock.calls[0][1].headers).toEqual({});
  });
  it("저장된 토큰을 붙이고 기존 헤더를 유지", async () => {
    await AsyncStorage.setItem("accessToken", "tk");
    (fetch as jest.Mock).mockResolvedValue(res(500));
    const r = await sessionFetch("u", { headers: { A: "b" } });
    expect(r.status).toBe(500);
    expect((fetch as jest.Mock).mock.calls[0][1].headers).toEqual({ A: "b", Authorization: "Bearer tk" });
  });
});

describe("koreanize", () => {
  const load = () => {
    let m: typeof import("@/utils/koreanize");
    jest.isolateModules(() => {
      m = require("@/utils/koreanize");
    });
    return m!;
  };
  it("일본어가 없으면 요청 없이 그대로", async () => {
    const k = load();
    const out = await k.koreanizePlaces([{ name: "Tokyo Tower", address: "Minato" }]);
    expect(out[0]).toEqual({ name: "Tokyo Tower", address: "Minato" });
    expect(fetch).not.toHaveBeenCalled();
  });
  it("번역 성공이면 한국어로 바꿈", async () => {
    const k = load();
    (fetch as jest.Mock).mockResolvedValue(res(200, { texts: ["東京タワー", "港区"], translations: ["도쿄 타워", "미나토구"] }));
    const out = await k.koreanizePlaces([{ name: "東京タワー", address: "港区" }]);
    expect(out[0]).toEqual({ name: "도쿄 타워", address: "미나토구" });
    expect(k.korean("東京タワー")).toBe("도쿄 타워");
  });
  it("500이면 이름은 원문, 주소는 빈 값, korean()은 null", async () => {
    const k = load();
    (fetch as jest.Mock).mockResolvedValue(res(500));
    const out = await k.koreanizePlaces([{ name: "東京タワー", address: "港区" }]);
    expect(out[0]).toEqual({ name: "東京タワー", address: "" });
    expect(k.korean("港区")).toBeNull();
  });
  it("네트워크 오류도 던지지 않음", async () => {
    const k = load();
    (fetch as jest.Mock).mockRejectedValue(new Error("net"));
    await expect(k.translateJapanese(["渋谷"])).resolves.toBeUndefined();
  });
});
