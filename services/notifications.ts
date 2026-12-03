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

// 서버 경로는 POST /push/token(서버 routes/push.js, #148). 예전엔 없는 경로(/users/:id/push-token)로 보내
// 매번 404였음(#47) — 서버는 로그인 토큰으로 사람을 알아서 userId는 안 보냄(20회차, #147).
export async function registerPushToken(accessToken: string): Promise<void> {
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
export async function unregisterPushToken(accessToken: string | null): Promise<void> {
  try {
    const token = await AsyncStorage.getItem(PUSH_TOKEN_KEY);
    if (!token) return;
    await AsyncStorage.removeItem(PUSH_TOKEN_KEY);
    if (!accessToken) return;
    await fetch(`${ENV.API_BASE_URL}/push/token`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ token }),
    });
  } catch (e) {
    console.warn("Push token removal failed:", e);
  }
}
