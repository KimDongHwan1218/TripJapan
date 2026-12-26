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

// 폰 토큰 받기(getExpoPushTokenAsync) 시간 제한. 이 안에서 FCM 토큰과 Expo 서버(exp.host — 우리 서버가 아니라
// utils/fetchTimeout의 90초도 안 걸림)를 차례로 묻는데, 망이 응답 없이 멈추면 끝나지 않아 등록·해제를 세운 줄(serial)
// 전체가 멈췄음 → 그 뒤 로그아웃·알림 끄기의 토큰 지우기가 영영 안 나가 끈 폰으로 알림이 계속 감(코드 리뷰 2026-12-26 15:34)
export const PUSH_TOKEN_TIMEOUT_MS = 20_000;
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("push token timeout")), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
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

    const tokenData = await withTimeout(
      Notifications.getExpoPushTokenAsync({ projectId: "0c7d183b-fcd5-4ae1-81db-bd5bdd4a4174" }),
      PUSH_TOKEN_TIMEOUT_MS
    );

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
    if (!token) return;
    // 로그인 토큰 없이 로그아웃된 경우(세션 거절·만료)도 로그인 없는 길로 나중에 지움(27차 검토)
    if (!accessToken) return savePendingUnregister(token);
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
      // 잠든 서버·일시 오류(5xx)면 다음 시작 때 다시 보냄. 4xx(만료 토큰 등)는 같은 요청을 다시 보내도 같아서
      // 로그인 없이 지우는 길(release)로 다시 보냄 — 서버가 세션을 거절해 자동 로그아웃된 경우도 여기
      await savePendingUnregister(token);
    }
  } catch (e) {
    console.warn("Push token removal failed:", e);
    // 오프라인에서 로그아웃하면 여기로 옴 — 예전엔 그냥 넘어가고 로그아웃이 토큰을 지워 다시 보낼 길이 없어,
    // 로그아웃한 폰으로 이전 계정 알림이 계속 갔음(25차 버그 찾기) → '지울 알림 토큰'만 남겨 둠
    if (token && accessToken) await savePendingUnregister(token).catch(() => {});
  }
}

// 못 지운 알림 토큰 기록 — { token, at }. 26차에선 그때의 로그인 토큰(7일짜리, API 전체 권한)까지 기기에 남겼는데,
// 로그아웃하면 인증 정보가 지워진다는 기대와 어긋나서(27차 검토) 알림 토큰만 남기고 서버의 로그인 없는
// POST /push/token/release(at 이전에 등록된 것만 지움)로 다시 지움. 30일이 지난 기록은 버림
const PENDING_UNREGISTER_KEY = "push_unregister_pending";
const PENDING_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
async function savePendingUnregister(token: string): Promise<void> {
  await AsyncStorage.setItem(PENDING_UNREGISTER_KEY, JSON.stringify({ token, at: new Date().toISOString() }));
}

// 앱 시작 때 못 지운 토큰을 다시 지움. 등록과 같은 줄(serial)에 세워, 같은 폰으로 새로 로그인해 등록하는 것보다 먼저 감.
// 서버는 at 이후에 다시 등록된 줄(같은 폰으로 다시 로그인)은 지우지 않음
export function retryPendingPushUnregister(): Promise<void> {
  return serial(async () => {
    try {
      const raw = await AsyncStorage.getItem(PENDING_UNREGISTER_KEY);
      if (!raw) return;
      const pending = JSON.parse(raw) as { token?: string; at?: string };
      const at = pending?.at ? Date.parse(pending.at) : NaN;
      if (!pending?.token || !Number.isFinite(at) || Date.now() - at > PENDING_MAX_AGE_MS) {
        await AsyncStorage.removeItem(PENDING_UNREGISTER_KEY); // 26차 모양(로그인 토큰 포함) 기록도 여기서 지워짐
        return;
      }
      const res = await fetch(`${ENV.API_BASE_URL}/push/token/release`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: pending.token, before: pending.at }),
      });
      // 성공·400(모양 오류 — 다시 보내도 같음)이면 기록을 지움. 404(서버가 아직 이 길이 없음)·5xx면 다음 시작 때 또
      if (res.ok || res.status === 400) await AsyncStorage.removeItem(PENDING_UNREGISTER_KEY);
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
