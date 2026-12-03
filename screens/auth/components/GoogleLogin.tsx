import React, { useState, useEffect, useRef } from "react";
import { Alert, Linking } from "react-native";
import { Button } from "@/components/kit";
import { ENV } from "@/config/env";
import { social } from "@/styles/foundation";

const API_BASE = ENV.API_BASE_URL;

interface Props {
  onSuccess: (data: {
    user: any;
    accessToken: string;
    refreshToken: string;
  }) => void;
  onError?: (err: Error) => void;
}

export default function GoogleLoginButton({ onSuccess, onError }: Props) {
  const [loading, setLoading] = useState(false);
  const cancelledRef = useRef(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 버튼을 다시 누르면 이전 폴링이 cancelledRef=false로 되살아나 두 개가 같이 돌았음(2026-12-02 코드 리뷰) → 회차 번호로 이전 회차를 끝냄
  const runRef = useRef(0);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const handlePress = async () => {
    setLoading(true);
    cancelledRef.current = false;
    const run = ++runRef.current;
    if (timeoutRef.current) clearTimeout(timeoutRef.current);

    try {
      // redirectUri 없이 세션 생성 → 서버가 폴링 모드로 동작
      const sessionRes = await fetch(`${API_BASE}/auth/session/init`);
      // secret: 이 세션 결과는 이 비밀값을 아는 쪽(이 앱)만 가져가게(2026-12-02 보안 리뷰 — 남이 만든 세션으로 로그인시켜 토큰 가로채기)
      const { tempSessionId, secret } = await sessionRes.json();

      // 5분 타임아웃
      timeoutRef.current = setTimeout(() => {
        if (runRef.current === run) runRef.current++;
        setLoading(false);
      }, 5 * 60 * 1000);

      // 브라우저로 구글 로그인 페이지 열기
      await Linking.openURL(`${API_BASE}/auth/google/start?session=${tempSessionId}`);

      // 폴링 시작
      poll(tempSessionId, secret, run);
    } catch (err: any) {
      setLoading(false);
      onError?.(err);
      Alert.alert("구글 로그인 실패", err.message);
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
          const consumeRes = await fetch(`${API_BASE}/auth/session/consume/${tempSessionId}${secret ? `?secret=${encodeURIComponent(secret)}` : ""}`);
          // 실패(400)여도 onSuccess를 불러 토큰 없이 로그인하려다 예외가 났음 → 실패로 처리
          if (!consumeRes.ok) {
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
            setLoading(false);
            if (!stale()) Alert.alert("로그인 실패", "로그인 정보를 받지 못했어요. 다시 시도해주세요.");
            return;
          }
          const data = await consumeRes.json();
          if (stale()) return;
          if (timeoutRef.current) clearTimeout(timeoutRef.current);
          setLoading(false);
          onSuccess(data);
          return;
        }

        if (status === "invalid") {
          if (!stale()) {
            setLoading(false);
            Alert.alert("로그인 실패", "로그인 시간이 지났어요. 다시 해 주세요.");
          }
          return;
        }

        // "pending" → 계속 폴링
      } catch {
        // 네트워크 일시 오류 → 계속 폴링
      }
    }
  };

  // 보조 버튼 — kit Button line + Google 마크 색(foundation social)
  return <Button variant="line" icon="logo-google" iconColor={social.google.mark} label="Google로 시작하기" onPress={handlePress} loading={loading} />;
}
