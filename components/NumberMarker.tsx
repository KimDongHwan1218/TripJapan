import React, { memo, useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Marker, MapMarkerProps } from "react-native-maps";
import Text from "@/components/ui/Text";
import { colors } from "@/styles";

// 지도 위 번호 핀(일정 순서) — 일정 화면·일정 편집의 모든 시안이 공용.
// tracksViewChanges가 켜져 있으면 안드로이드가 핀 뷰를 비트맵으로 계속 다시 찍어 교체해서 핀이 깜빡이고,
// 멈춘 화면도 쉬지 않고 다시 그림(2026-11-05 실기기: 아무것도 안 해도 초당 27프레임).
// 커스텀 뷰는 처음 한 번은 추적해야 그려지므로 번호가 바뀔 때만 잠깐 켰다가 끔.
const SETTLE_MS = 500;

// 커스텀 뷰 마커 공용: changeKey가 바뀔 때만 잠깐 추적하고 끔
export function SettledMarker({ changeKey, ...rest }: MapMarkerProps & { changeKey?: string | number | boolean }) {
  const [tracks, setTracks] = useState(true);
  useEffect(() => {
    setTracks(true);
    const t = setTimeout(() => setTracks(false), SETTLE_MS);
    return () => clearTimeout(t);
  }, [changeKey]);
  return <Marker {...rest} tracksViewChanges={tracks} />;
}

function NumberMarker({
  latitude,
  longitude,
  n,
  title,
}: {
  latitude: number;
  longitude: number;
  n: number;
  title?: string;
}) {
  const coordinate = useMemo(() => ({ latitude, longitude }), [latitude, longitude]);

  return (
    <SettledMarker changeKey={n} coordinate={coordinate} title={title} anchor={ANCHOR}>
      <View style={styles.dot}>
        <Text style={styles.text}>{n}</Text>
      </View>
    </SettledMarker>
  );
}

const ANCHOR = { x: 0.5, y: 0.5 };

// 묶인 핀의 숫자 동그라미
export function CountPin({ count, color = colors.primary }: { count: number; color?: string }) {
  const size = count >= 100 ? 40 : count >= 10 ? 34 : 28;
  return (
    <View style={[styles.dot, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }]}>
      <Text style={styles.text}>{count}</Text>
    </View>
  );
}

export default memo(NumberMarker);

const styles = StyleSheet.create({
  dot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { fontSize: 12, lineHeight: 16, fontWeight: "700", color: colors.textWhite },
});
