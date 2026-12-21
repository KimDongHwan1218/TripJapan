import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import Constants from "expo-constants";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ENV } from "@/config/env";
import { authFetch } from "@/utils/authFetch";

// 401이면 토큰을 한 번 갱신해 다시 보냄(utils/authFetch) — 예전엔 그냥 fetch라, 시작 때 갱신이 잠든 서버 때문에 늦거나
// 실패한 채 만료 토큰으로 알림을 끄면 서버에 폰 토큰이 남아 끈 알림이 계속 왔고, 켜면 스위치만 켜지고 등록이 안 됐음(23차 버그 찾기)
type Refresh = () => Promise<string | null>;
const noRefresh: Refresh = async () => null;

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
export function registerPushToken(accessToken: string, refresh?: Refresh): Promise<void> {
  return serial(() => doRegister(accessToken, refresh));
}
async function doRegister(accessToken: string, refresh: Refresh = noRefresh): Promise<void> {
  if (isExpoGo) return;
  try {
    const granted = await requestNotificationPermission();
    if (!granted) return;

    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId: "0c7d183b-fcd5-4ae1-81db-bd5bdd4a4174",
    });

    const res = await authFetch(
      `${ENV.API_BASE_URL}/push/token`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: tokenData.data, platform: Platform.OS }),
      },
      { token: accessToken },
      refresh
    );
    if (res.ok) {
      await AsyncStorage.setItem(PUSH_TOKEN_KEY, tokenData.data);
      // 알림을 다시 켰거나 다시 로그인해 이 폰이 등록됐으면, 전에 못 지운 기록은 버림(나중에 지우면 끈 게 아닌데 꺼짐)
      await AsyncStorage.removeItem(PENDING_UNREGISTER_KEY);
    } else console.warn("Push token registration failed:", res.status);
  } catch (e) {
    console.warn("Push token registration failed:", e);
  }
}

// 알림 끄기·로그아웃 — 서버에서 이 폰 토큰을 지움(안 지우면 로그아웃한 폰으로 계속 알림이 감). 실패해도 넘어감
// 서버가 지웠을 때만 기기 기록도 지움(먼저 지우면 잠든 서버·네트워크 실패 때 다시 지울 길이 없었음 — 21회차 재검토)
// 로그아웃에선 refresh를 넘기지 않음(지운 세션을 되살리지 않게)
export function unregisterPushToken(accessToken: string | null, refresh?: Refresh): Promise<void> {
  return serial(() => doUnregister(accessToken, refresh));
}
async function doUnregister(accessToken: string | null, refresh: Refresh = noRefresh): Promise<void> {
  let token: string | null = null;
  try {
    token = await AsyncStorage.getItem(PUSH_TOKEN_KEY);
    if (!token || !accessToken) return;
    const res = await authFetch(
      `${ENV.API_BASE_URL}/push/token`,
      { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) },
      { token: accessToken },
      refresh
    );
    if (res.ok) {
      await AsyncStorage.removeItem(PUSH_TOKEN_KEY);
      await AsyncStorage.removeItem(PENDING_UNREGISTER_KEY);
    } else {
      console.warn("Push token removal failed:", res.status);
      // 잠든 서버·일시 오류(5xx)면 다음 시작 때 다시 보냄. 4xx(만료 토큰 등)는 다시 보내도 같아서 남기지 않음
      if (res.status >= 500) await savePendingUnregister(token, accessToken);
    }
  } catch (e) {
    console.warn("Push token removal failed:", e);
    // 오프라인에서 로그아웃하면 여기로 옴 — 예전엔 그냥 넘어가고 로그아웃이 토큰을 지워 다시 보낼 길이 없어,
    // 로그아웃한 폰으로 이전 계정 알림이 계속 갔음(25차 버그 찾기) → '지울 토큰'과 그때의 로그인 토큰을 남겨 둠
    if (token && accessToken) await savePendingUnregister(token, accessToken).catch(() => {});
  }
}

// 못 지운 토큰 기록 — { token, accessToken }. 서버 DELETE가 로그인 토큰을 요구하고(routes/push.js requireAuth,
// user_id까지 맞아야 지움) 로그아웃하면 기기의 로그인 토큰이 지워지므로, 그때의 토큰을 같이 남겨야 나중에 지울 수 있음
const PENDING_UNREGISTER_KEY = "push_unregister_pending";
async function savePendingUnregister(token: string, accessToken: string): Promise<void> {
  await AsyncStorage.setItem(PENDING_UNREGISTER_KEY, JSON.stringify({ token, accessToken }));
}

// 앱 시작·로그인 때 못 지운 토큰을 다시 지움. 등록과 같은 줄(serial)에 세워, 같은 폰으로 새로 로그인해 등록하는 것보다 먼저 감.
// authFetch가 아닌 그냥 fetch — authFetch는 401이면 저장된 accessToken으로 다시 보내는데, 그건 지금 로그인한
// (다른) 계정 토큰이라 새 계정의 등록을 지울 수 있음. 서버는 user_id가 맞는 것만 지우므로 새 계정 등록은 안전
export function retryPendingPushUnregister(): Promise<void> {
  return serial(async () => {
    try {
      const raw = await AsyncStorage.getItem(PENDING_UNREGISTER_KEY);
      if (!raw) return;
      const pending = JSON.parse(raw) as { token?: string; accessToken?: string };
      if (!pending?.token || !pending?.accessToken) {
        await AsyncStorage.removeItem(PENDING_UNREGISTER_KEY);
        return;
      }
      const res = await fetch(`${ENV.API_BASE_URL}/push/token`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${pending.accessToken}` },
        body: JSON.stringify({ token: pending.token }),
      });
      // 성공·4xx(그 사이 토큰 만료 등 — 다시 보내도 같음)면 기록을 지움. 5xx면 다음 시작 때 또
      if (res.status < 500) await AsyncStorage.removeItem(PENDING_UNREGISTER_KEY);
      // PUSH_TOKEN_KEY는 건드리지 않음 — 그 사이 같은 폰으로 다시 로그인해 새 계정에 등록됐을 수 있음
    } catch (e) {
      console.warn("Pending push token removal failed:", e); // 아직 오프라인 — 기록을 남겨 다음에
    }
  });
}

// 로그인·앱 시작 때 조용히 등록 — 알림 설정이 켜져 있고(기본 켬) 권한이 이미 허용된 폰만, 권한 창은 띄우지 않음.
// 예전엔 설정에서 끔→켬을 해야만 등록돼서, 스위치를 안 건드린 사람·다시 로그인한 사람은 알림을 못 받았음(21회차 재검토)
export async function syncPushTokenSilently(accessToken: string, refresh?: Refresh): Promise<void> {
  if (isExpoGo) return;
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    const push = raw ? JSON.parse(raw)?.push !== false : true;
    if (!push) return;
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") return;
    await registerPushToken(accessToken, refresh);
  } catch (e) {
    console.warn("Push token sync failed:", e);
  }
}
