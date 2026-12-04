import React from "react";
import { Button } from "@/components/kit";
import { useOAuthPolling, type OAuthResult } from "../hooks/useOAuthPolling";

interface Props {
  onSuccess: (data: OAuthResult) => void;
  onError?: (err: Error) => void;
}

// 로그인 흐름(세션 → 브라우저 → 폴링)은 useOAuthPolling 하나 — 구글 버튼과 같음
export default function KakaoLoginButton({ onSuccess, onError }: Props) {
  const { loading, start } = useOAuthPolling("kakao", "카카오", onSuccess, onError);
  // 카카오 로그인 버튼 가이드(노란 바탕·검은 말풍선 심볼) — kit Button variant="kakao", 색은 foundation social
  return <Button variant="kakao" icon="chatbubble" label="카카오로 시작하기" onPress={start} loading={loading} />;
}
