// 알림 토큰 등록(services/notifications) — 폰 토큰 받기가 멈춰도 뒤에 선 토큰 지우기(로그아웃·알림 끄기)가 막히지 않음
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { registerPushToken, unregisterPushToken, PUSH_TOKEN_TIMEOUT_MS } from "@/services/notifications";

jest.mock("expo-constants", () => ({ __esModule: true, default: { executionEnvironment: "bare" } }));
jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ status: "granted" })),
  requestPermissionsAsync: jest.fn(async () => ({ status: "granted" })),
  getExpoPushTokenAsync: jest.fn(),
}));

const realFetch = global.fetch;
let fetchMock: jest.Mock;
beforeEach(async () => {
  await AsyncStorage.clear();
  fetchMock = jest.fn(async () => ({ ok: true, status: 200 }));
  global.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  (console.warn as jest.Mock).mockRestore();
});
afterAll(() => {
  global.fetch = realFetch;
});

test("폰 토큰 받기가 응답 없이 멈추면 시간 제한 뒤 포기하고, 뒤에 선 토큰 지우기가 나감", async () => {
  jest.useFakeTimers();
  (Notifications.getExpoPushTokenAsync as jest.Mock).mockImplementation(() => new Promise(() => {}));
  await AsyncStorage.setItem("push_token", "ExponentPushToken[old]");

  const reg = registerPushToken("tok");
  const unreg = unregisterPushToken("tok");
  await jest.advanceTimersByTimeAsync(PUSH_TOKEN_TIMEOUT_MS);
  await reg;
  await unreg;

  // 등록은 포기(POST 없음), 지우기는 DELETE로 나가고 기기 기록도 지움
  const methods = fetchMock.mock.calls.map(([, init]) => init?.method);
  expect(methods).toEqual(["DELETE"]);
  expect(await AsyncStorage.getItem("push_token")).toBeNull();
});

test("폰 토큰을 제때 받으면 그대로 등록", async () => {
  (Notifications.getExpoPushTokenAsync as jest.Mock).mockResolvedValue({ data: "ExponentPushToken[new]" });
  await registerPushToken("tok");
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toMatch(/\/push\/token$/);
  expect(init).toMatchObject({ method: "POST", headers: { Authorization: "Bearer tok" } });
  expect(await AsyncStorage.getItem("push_token")).toBe("ExponentPushToken[new]");
});
