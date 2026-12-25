// 화면 테스트 44차 — 요청 도우미(sessionFetch·authFetch·weatherApi·openLink)와 프로필 사진 업로드(useProfileUpload)
// 실패 경로(401 재시도, 서버 실패 → Open-Meteo, 열 앱 없음, 업로드 주소 발급 실패) 위주
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Alert, Linking } from "react-native";
import { sessionFetch, sessionHeaders } from "@/utils/sessionFetch";
import { authFetch } from "@/utils/authFetch";
import { fetchWeather } from "@/utils/weatherApi";
import { openLink } from "@/utils/openLink";
import { uploadProfileImage } from "@/screens/settings/hooks/useProfileUpload";

const res = (status: number, body: unknown = {}) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body, blob: async () => "BLOB" }) as unknown as Response;

let fetchMock: jest.Mock;
beforeEach(async () => {
  fetchMock = jest.fn();
  (global as unknown as { fetch: jest.Mock }).fetch = fetchMock;
  await AsyncStorage.clear();
  jest.restoreAllMocks();
});

describe("sessionHeaders / sessionFetch", () => {
  test("저장된 토큰이 없으면 빈 헤더", async () => {
    expect(await sessionHeaders()).toEqual({});
  });

  test("토큰이 있으면 Bearer 헤더", async () => {
    await AsyncStorage.setItem("accessToken", "tok1");
    expect(await sessionHeaders()).toEqual({ Authorization: "Bearer tok1" });
  });

  test("AsyncStorage가 실패해도 비로그인으로 계속", async () => {
    jest.spyOn(AsyncStorage, "getItem").mockRejectedValueOnce(new Error("disk"));
    expect(await sessionHeaders()).toEqual({});
  });

  test("sessionFetch는 부른 쪽 헤더를 지키고 토큰을 덧붙임", async () => {
    await AsyncStorage.setItem("accessToken", "tok2");
    fetchMock.mockResolvedValue(res(200));
    await sessionFetch("https://api.test/x", { method: "GET", headers: { "X-A": "1" } });
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/x", { method: "GET", headers: { "X-A": "1", Authorization: "Bearer tok2" } });
  });
});

describe("authFetch", () => {
  test("401이 아니면 갱신하지 않고 그대로 돌려줌(500도)", async () => {
    fetchMock.mockResolvedValue(res(500));
    const refresh = jest.fn();
    const r = await authFetch("u", { method: "POST" }, { token: "old" }, refresh);
    expect(r.status).toBe(500);
    expect(refresh).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("401이면 갱신한 토큰으로 한 번 다시 보내고 auth.token을 바꿈", async () => {
    fetchMock.mockResolvedValueOnce(res(401)).mockResolvedValueOnce(res(200));
    const auth = { token: "old" };
    const r = await authFetch("u", { headers: { A: "1" } }, auth, async () => "new");
    expect(r.status).toBe(200);
    expect(auth.token).toBe("new");
    expect(fetchMock.mock.calls[1][1].headers).toEqual({ A: "1", Authorization: "Bearer new" });
  });

  test("갱신이 null이면 저장된 새 토큰으로 다시 보냄", async () => {
    await AsyncStorage.setItem("accessToken", "stored");
    fetchMock.mockResolvedValueOnce(res(401)).mockResolvedValueOnce(res(200));
    const auth = { token: "old" };
    await authFetch("u", {}, auth, async () => null);
    expect(auth.token).toBe("stored");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("새 토큰이 이전과 같으면 다시 보내지 않고 401을 돌려줌", async () => {
    fetchMock.mockResolvedValue(res(401));
    const auth = { token: "same" };
    const r = await authFetch("u", {}, auth, async () => "same");
    expect(r.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("토큰이 없으면 Authorization 없이 보냄, 갱신도 실패하면 401 그대로", async () => {
    fetchMock.mockResolvedValue(res(401));
    const r = await authFetch("u", { headers: { A: "1" } }, { token: null }, async () => null);
    expect(fetchMock.mock.calls[0][1].headers).toEqual({ A: "1" });
    expect(r.status).toBe(401);
  });
});

describe("fetchWeather", () => {
  test("우리 서버가 되면 서버 응답을 씀(쿼리 매개변수 포함)", async () => {
    fetchMock.mockResolvedValue(res(200, { from: "server" }));
    const out = await fetchWeather({ lat: 35.6, lon: 139.7, current: "temperature_2m", forecastDays: 3 });
    expect(out).toEqual({ from: "server" });
    const url = fetchMock.mock.calls[0][0] as string;
    expect(url).toContain("https://api.test/weather?");
    expect(url).toContain("lat=35.6");
    expect(url).toContain("current=temperature_2m");
    expect(url).toContain("forecast_days=3");
  });

  test("서버가 500이면 Open-Meteo를 직접 한 번 더 부름", async () => {
    fetchMock.mockResolvedValueOnce(res(500)).mockResolvedValueOnce(res(200, { from: "meteo" }));
    const out = await fetchWeather({ lat: 1, lon: 2, daily: "weather_code" });
    expect(out).toEqual({ from: "meteo" });
    const url = fetchMock.mock.calls[1][0] as string;
    expect(url).toContain("https://api.open-meteo.com/v1/forecast?");
    expect(url).toContain("latitude=1");
    expect(url).toContain("timezone=Asia%2FTokyo");
    expect(url).toContain("daily=weather_code");
  });

  test("둘 다 실패하면 오류를 던짐", async () => {
    fetchMock.mockRejectedValueOnce(new Error("net")).mockResolvedValueOnce(res(503));
    await expect(fetchWeather({ lat: 1, lon: 2 })).rejects.toThrow("HTTP 503");
  });
});

describe("openLink", () => {
  test("열리면 알림 없음", async () => {
    jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    openLink("https://x");
    await Promise.resolve();
    await Promise.resolve();
    expect(alert).not.toHaveBeenCalled();
  });

  test("열 앱이 없으면 기본 문구 알림", async () => {
    jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("no app"));
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    openLink("mailto:a@b");
    await new Promise((r) => setTimeout(r, 0));
    expect(alert).toHaveBeenCalledWith("열 수 없어요", "이 기기에서 열 수 있는 앱이 없어요.");
  });

  test("실패 문구를 넘기면 그 문구로", async () => {
    jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("no app"));
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    openLink("tel:110", "전화를 걸 수 없어요.");
    await new Promise((r) => setTimeout(r, 0));
    expect(alert).toHaveBeenCalledWith("열 수 없어요", "전화를 걸 수 없어요.");
  });
});

describe("uploadProfileImage", () => {
  test("업로드 주소 발급이 401이면 '업로드 URL 발급 실패: 401'을 던지고 토큰을 보냈음", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    await AsyncStorage.setItem("accessToken", "tk");
    fetchMock.mockResolvedValue(res(401));
    await expect(uploadProfileImage(3, "file:///a.jpg")).rejects.toThrow("업로드 URL 발급 실패: 401");
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/profiles/upload-url");
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer tk");
  });

  test("PUT이 500이면 '이미지 업로드 실패: 500'", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    fetchMock
      .mockResolvedValueOnce(res(200, { url: "https://put", path: "p.jpg" }))
      .mockResolvedValueOnce(res(200))
      .mockResolvedValueOnce(res(500));
    await expect(uploadProfileImage(3, "file:///a.jpg")).rejects.toThrow("이미지 업로드 실패: 500");
  });

  test("새 서버(비공개 버킷)면 경로만 돌려주고, 토큰 없으면 Authorization 없음", async () => {
    fetchMock
      .mockResolvedValueOnce(res(200, { url: "https://put", path: "u3/p.jpg", bucket: "private-photos" }))
      .mockResolvedValueOnce(res(200))
      .mockResolvedValueOnce(res(200));
    await expect(uploadProfileImage(3, "file:///a.jpg")).resolves.toBe("u3/p.jpg");
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).filename).toMatch(/^profile_3_\d+\.jpg$/);
  });
});
