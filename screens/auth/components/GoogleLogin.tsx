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

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const handlePress = async () => {
    setLoading(true);
    cancelledRef.current = false;

    try {
      // redirectUri 없이 세션 생성 → 서버가 폴링 모드로 동작
      const sessionRes = await fetch(`${API_BASE}/auth/session/init`);
      // secret: 이 세션 결과는 이 비밀값을 아는 쪽(이 앱)만 가져가게(2026-12-02 보안 리뷰 — 남이 만든 세션으로 로그인시켜 토큰 가로채기)
      const { tempSessionId, secret } = await sessionRes.json();

      // 5분 타임아웃
      timeoutRef.current = setTimeout(() => {
        cancelledRef.current = true;
        setLoading(false);
      }, 5 * 60 * 1000);

      // 브라우저로 구글 로그인 페이지 열기
      await Linking.openURL(`${API_BASE}/auth/google/start?session=${tempSessionId}`);

      // 폴링 시작
      poll(tempSessionId, secret);
    } catch (err: any) {
      setLoading(false);
      onError?.(err);
      Alert.alert("구글 로그인 실패", err.message);
    }
  };

  const poll = async (tempSessionId: string, secret?: string) => {
    while (!cancelledRef.current) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      if (cancelledRef.current) break;

      try {
        const res = await fetch(`${API_BASE}/auth/session/status/${tempSessionId}`);
        const { status } = await res.json();

        if (status === "success") {
          const consumeRes = await fetch(`${API_BASE}/auth/session/consume/${tempSessionId}${secret ? `?secret=${encodeURIComponent(secret)}` : ""}`);
          // 실패(400)여도 onSuccess를 불러 토큰 없이 로그인하려다 예외가 났음 → 실패로 처리
          if (!consumeRes.ok) {
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
            setLoading(false);
            if (!cancelledRef.current) Alert.alert("로그인 실패", "로그인 정보를 받지 못했어요. 다시 시도해주세요.");
            return;
          }
          const data = await consumeRes.json();
          if (cancelledRef.current) return;
          if (timeoutRef.current) clearTimeout(timeoutRef.current);
          setLoading(false);
          onSuccess(data);
          return;
        }

        if (status === "invalid") {
          if (!cancelledRef.current) {
            setLoading(false);
            Alert.alert("로그인 실패", "세션이 만료되었습니다. 다시 시도해주세요.");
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
