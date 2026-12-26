import { useEffect, useRef, useState } from "react";
import { Alert, AppState, Linking } from "react-native";
import { ENV } from "@/config/env";
import { errorText } from "@/utils/korean";

const API_BASE = ENV.API_BASE_URL;

export type OAuthResult = { user: any; accessToken: string; refreshToken: string };

// 카카오·구글 로그인 공통(서버 프록시 방식): /auth/session/init → 브라우저 → status 폴링 → consume.
// 두 버튼 파일에 같은 90줄이 따로 있던 것을 하나로(2026-12-02 코드 리뷰).
//
// 브라우저를 그냥 닫고 돌아오면 예전엔 5분 타임아웃까지 버튼이 빙글빙글 돌며 눌리지 않았음 → 앱으로 돌아온 뒤
// RETURN_GRACE_MS 동안 로그인 결과가 안 오면(서버 기록은 브라우저에서 끝나자마자 생김) 이번 회차를 끝내고 버튼을 풀어 줌.
const RETURN_GRACE_MS = 6000;

export function useOAuthPolling(provider: "kakao" | "google", label: string, onSuccess: (data: OAuthResult) => void, onError?: (err: Error) => void) {
  const [loading, setLoading] = useState(false);
  const cancelledRef = useRef(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const graceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 버튼을 다시 누르면 이전 폴링이 cancelledRef=false로 되살아나 두 개가 같이 돌았음(2026-12-02 코드 리뷰) → 회차 번호로 이전 회차를 끝냄
  const runRef = useRef(0);
  const appStateSub = useRef<{ remove: () => void } | null>(null);

  const clearTimers = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (graceRef.current) clearTimeout(graceRef.current);
    appStateSub.current?.remove();
    appStateSub.current = null;
  };

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      clearTimers();
    };
  }, []);

  // 이번 회차를 끝내고 버튼을 다시 누를 수 있게
  const giveUp = (run: number) => {
    if (runRef.current !== run) return;
    runRef.current++;
    busyRef.current = false;
    clearTimers();
    setLoading(false);
  };

  // 진행 중인 회차가 있으면 무시 — loading은 다음 렌더에야 버튼을 막아서, 연타하면 세션이 둘 생기고 브라우저가 두 번 열렸으며
  // 늦게 끝난 회차가 앱 상태 리스너를 덮어써 먼저 단 것이 지워지지 않고 남았음(2026-12-18 버그 찾기)
  const busyRef = useRef(false);

  const start = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setLoading(true);
    cancelledRef.current = false;
    const run = ++runRef.current;
    clearTimers();
    // 화면을 떠났으면(로그인 화면 언마운트) 타이머·리스너·브라우저·알림창을 더 만들지 않음
    const stale = () => cancelledRef.current || runRef.current !== run;

    try {
      // redirectUri 없이 세션 생성 → 서버가 폴링 모드로 동작
      const sessionRes = await fetch(`${API_BASE}/auth/session/init`);
      // 콜드스타트 중 502 HTML이 오면 json()이 "JSON Parse error"를 그대로 알림에 띄웠음
      if (!sessionRes.ok) throw new Error("서버가 깨어나는 중이에요. 잠시 후 다시 눌러 주세요.");
      // secret: 이 세션 결과는 이 비밀값을 아는 쪽(이 앱)만 가져가게(2026-12-02 보안 리뷰 — 남이 만든 세션으로 로그인시켜 토큰 가로채기)
      const { tempSessionId, secret } = await sessionRes.json();
      if (stale()) return;

      // 5분 타임아웃
      timeoutRef.current = setTimeout(() => giveUp(run), 5 * 60 * 1000);

      // 브라우저에서 돌아오면 잠깐 기다렸다가 결과가 없으면 버튼을 풂(브라우저를 닫고 돌아온 경우)
      let leftApp = false;
      appStateSub.current = AppState.addEventListener("change", (next) => {
        if (next !== "active") {
          leftApp = true;
          return;
        }
        if (!leftApp || runRef.current !== run) return;
        if (graceRef.current) clearTimeout(graceRef.current);
        graceRef.current = setTimeout(() => giveUp(run), RETURN_GRACE_MS);
      });

      await Linking.openURL(`${API_BASE}/auth/${provider}/start?session=${tempSessionId}`);

      // 폴링 시작 (브라우저에서 로그인 완료되면 서버에 결과가 저장됨)
      poll(tempSessionId, secret, run);
    } catch (err: any) {
      if (stale()) return;
      giveUp(run);
      onError?.(err);
      Alert.alert(`${label} 로그인 실패`, errorText(err, "인터넷 연결을 확인하고 다시 시도해 주세요."));
    }
  };

  const poll = async (tempSessionId: string, secret: string | undefined, run: number) => {
    const stale = () => cancelledRef.current || runRef.current !== run;
    while (!stale()) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      if (stale()) break;

      try {
        const res = await fetch(`${API_BASE}/auth/session/status/${tempSessionId}`);
        const { status } = await res.json();

        if (status === "success") {
          // 결과가 왔으면 "돌아와서 기다리기" 타이머는 끔(consume이 느려도 버튼을 풀지 않게)
          if (graceRef.current) clearTimeout(graceRef.current);
          const consumeRes = await fetch(`${API_BASE}/auth/session/consume/${tempSessionId}${secret ? `?secret=${encodeURIComponent(secret)}` : ""}`);
          // 실패(400)여도 onSuccess를 불러 토큰 없이 로그인하려다 예외가 났음 → 실패로 처리
          if (!consumeRes.ok) {
            if (!stale()) {
              giveUp(run);
              Alert.alert("로그인 실패", "로그인 정보를 받지 못했어요. 다시 시도해주세요.");
            }
            return;
          }
          const data = await consumeRes.json();
          if (stale()) return;
          giveUp(run);
          onSuccess(data);
          return;
        }

        if (status === "invalid") {
          if (!stale()) {
            giveUp(run);
            Alert.alert("로그인 실패", "세션이 만료되었어요. 다시 시도해주세요.");
          }
          return;
        }

        // 서버 콜백이 실패(토큰 교환·DB 오류, 동의 취소)하면 세션이 "error"가 됨(2026-12-26 서버 oauth-callback-error).
        // 예전 서버는 pending 그대로라 돌아온 뒤 6초 만에 아무 말 없이 버튼만 풀렸음 → 바로 멈추고 실패를 알림.
        // 옛 서버는 "error"를 안 주므로 아래 pending과 같이 계속 폴링(기존 동작)
        if (status === "error") {
          if (!stale()) {
            giveUp(run);
            const err = new Error("로그인하지 못했어요. 다시 시도해 주세요.");
            onError?.(err);
            Alert.alert(`${label} 로그인 실패`, err.message);
          }
          return;
        }

        // "pending"(또는 모르는 값) → 계속 폴링
      } catch {
        // 네트워크 일시 오류 → 계속 폴링
      }
    }
  };

  return { loading, start };
}
