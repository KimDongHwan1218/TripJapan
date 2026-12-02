import React from "react";
import { Button } from "@/components/kit";
import { social } from "@/styles/foundation";
import { useOAuthPolling, type OAuthResult } from "../hooks/useOAuthPolling";

interface Props {
  onSuccess: (data: OAuthResult) => void;
  onError?: (err: Error) => void;
}

// 로그인 흐름(세션 → 브라우저 → 폴링)은 useOAuthPolling 하나 — 카카오 버튼과 같음
export default function GoogleLoginButton({ onSuccess, onError }: Props) {
  const { loading, start } = useOAuthPolling("google", "구글", onSuccess, onError);
  // 보조 버튼 — kit Button line + 구글 마크 색(foundation social)
  return <Button variant="line" icon="logo-google" iconColor={social.google.mark} label="Google로 시작하기" onPress={start} loading={loading} />;
}
