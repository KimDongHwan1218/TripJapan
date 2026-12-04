import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import Constants from "expo-constants";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ENV } from "@/config/env";

// Expo Go does not support push token registration (SDK 51+)
const isExpoGo = (Constants.executionEnvironment as string) === "storeClient";

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
} catch {
  // expo-notifications native module not available (dev client not rebuilt yet)
}

export async function requestNotificationPermission(): Promise<boolean> {
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === "granted") return true;

  const { status } = await Notifications.requestPermissionsAsync();
  return status === "granted";
}

// 서버에 보낸 내 폰 토큰 — 알림 끄기·로그아웃 때 이 토큰만 지우려고 기억해 둠
const PUSH_TOKEN_KEY = "push_token";
// 알림 설정 화면이 저장하는 곳(NotificationSettingsScreen STORAGE_KEY와 같아야 함)
const SETTINGS_KEY = "notification_settings";

// 등록·해제를 한 줄로 세움 — 끔→켬을 빠르게 하면 기다리지 않은 DELETE가 POST보다 늦게 도착해
// 서버 토큰이 지워진 채 남았음(21회차 재검토)
let chain: Promise<void> = Promise.resolve();
function serial(fn: () => Promise<void>): Promise<void> {
  const p = chain.then(fn, fn);
  chain = p.catch(() => {});
  return p;
}

// 서버 경로는 POST /push/token(서버 routes/push.js, #148). 예전엔 없는 경로(/users/:id/push-token)로 보내
// 매번 404였음(#47) — 서버는 로그인 토큰으로 사람을 알아서 userId는 안 보냄(20회차, #147).
export function registerPushToken(accessToken: string): Promise<void> {
  return serial(() => doRegister(accessToken));
}
async function doRegister(accessToken: string): Promise<void> {
  if (isExpoGo) return;
  try {
    const granted = await requestNotificationPermission();
    if (!granted) return;

    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId: "0c7d183b-fcd5-4ae1-81db-bd5bdd4a4174",
    });

    const res = await fetch(`${ENV.API_BASE_URL}/push/token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ token: tokenData.data, platform: Platform.OS }),
    });
    if (res.ok) await AsyncStorage.setItem(PUSH_TOKEN_KEY, tokenData.data);
    else console.warn("Push token registration failed:", res.status);
  } catch (e) {
    console.warn("Push token registration failed:", e);
  }
}

// 알림 끄기·로그아웃 — 서버에서 이 폰 토큰을 지움(안 지우면 로그아웃한 폰으로 계속 알림이 감). 실패해도 넘어감
// 서버가 지웠을 때만 기기 기록도 지움(먼저 지우면 잠든 서버·네트워크 실패 때 다시 지울 길이 없었음 — 21회차 재검토)
export function unregisterPushToken(accessToken: string | null): Promise<void> {
  return serial(() => doUnregister(accessToken));
}
async function doUnregister(accessToken: string | null): Promise<void> {
  try {
    const token = await AsyncStorage.getItem(PUSH_TOKEN_KEY);
    if (!token || !accessToken) return;
    const res = await fetch(`${ENV.API_BASE_URL}/push/token`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ token }),
    });
    if (res.ok) await AsyncStorage.removeItem(PUSH_TOKEN_KEY);
    else console.warn("Push token removal failed:", res.status);
  } catch (e) {
    console.warn("Push token removal failed:", e);
  }
}

// 로그인·앱 시작 때 조용히 등록 — 알림 설정이 켜져 있고(기본 켬) 권한이 이미 허용된 폰만, 권한 창은 띄우지 않음.
// 예전엔 설정에서 끔→켬을 해야만 등록돼서, 스위치를 안 건드린 사람·다시 로그인한 사람은 알림을 못 받았음(21회차 재검토)
export async function syncPushTokenSilently(accessToken: string): Promise<void> {
  if (isExpoGo) return;
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    const push = raw ? JSON.parse(raw)?.push !== false : true;
    if (!push) return;
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") return;
    await registerPushToken(accessToken);
  } catch (e) {
    console.warn("Push token sync failed:", e);
  }
}
