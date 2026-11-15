import React from "react";
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from "react-native-svg";

// 구글 지도로 넘기는 버튼 아이콘 — 구글 "G"가 아니라 구글 지도 핀(4색)이라는 걸 바로 알게(2026-11-16 사용자).
// 핀 모양을 대각선 네 조각으로 칠함. 로고 파일이 없어 그린 것 — 바깥 링크 버튼에만 쓴다(foundation social 예외와 같은 성격)
const PIN = "M12 1.5C7.6 1.5 4 5 4 9.4c0 5.9 8 13.1 8 13.1s8-7.2 8-13.1C20 5 16.4 1.5 12 1.5Z";

export default function GoogleMapsIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Defs>
        <ClipPath id="gm-pin">
          <Path d={PIN} />
        </ClipPath>
      </Defs>
      <G clipPath="url(#gm-pin)">
        <Rect x="0" y="0" width="24" height="24" fill="#34A853" />
        <Path d="M0 0H24V6L6 24H0Z" fill="#4285F4" />
        <Path d="M12 0H24V9.4L18 9.4Z" fill="#EA4335" />
        <Path d="M20 9.4L24 9.4V24H12L18.5 14Z" fill="#FBBC04" />
      </G>
      <Circle cx="12" cy="9.4" r="3" fill="#FFFFFF" />
    </Svg>
  );
}
