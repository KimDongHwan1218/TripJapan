import React, { useEffect } from "react";
import { Button } from "@/components/kit";
import { useOAuthPolling, type OAuthResult } from "../hooks/useOAuthPolling";

interface Props {
  onSuccess: (data: OAuthResult) => void;
  onError?: (err: Error) => void;
  /** 다른 로그인 버튼이 도는 중이면 true — 두 흐름(세션·폴링)이 같이 돌지 않게 */
  disabled?: boolean;
  /** 이 버튼의 로그인이 도는 중인지 부모에 알림 */
  onBusyChange?: (busy: boolean) => void;
}

// 로그인 흐름(세션 → 브라우저 → 폴링)은 useOAuthPolling 하나 — 구글 버튼과 같음
export default function KakaoLoginButton({ onSuccess, onError, disabled, onBusyChange }: Props) {
  const { loading, start } = useOAuthPolling("kakao", "카카오", onSuccess, onError);
  useEffect(() => {
    onBusyChange?.(loading);
  }, [loading, onBusyChange]);
  // 카카오 로그인 버튼 가이드(노란 바탕·검은 말풍선 심볼) — kit Button variant="kakao", 색은 foundation social
  return <Button variant="kakao" icon="chatbubble" label="카카오로 시작하기" onPress={start} loading={loading} disabled={disabled && !loading} />;
}
