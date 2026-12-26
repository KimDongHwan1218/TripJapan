import React, { memo, useEffect, useMemo, useState } from "react";
import { PixelRatio, Platform, StyleSheet, View } from "react-native";
import { Marker, MapMarkerProps } from "react-native-maps";
import Text from "@/components/ui/Text";
import { corner, tabular, text as type, ui } from "@/styles/foundation";
import { colors } from "@/styles/colors";

// 지도 위 번호 핀(일정 순서) — 일정 화면·일정 편집의 모든 시안이 공용.
// tracksViewChanges가 켜져 있으면 안드로이드가 핀 뷰를 비트맵으로 계속 다시 찍어 교체해서 핀이 깜빡이고,
// 멈춘 화면도 쉬지 않고 다시 그림(2026-11-05 실기기: 아무것도 안 해도 초당 27프레임).
// 커스텀 뷰는 처음 한 번은 추적해야 그려지므로 번호가 바뀔 때만 잠깐 켰다가 끔.
const SETTLE_MS = 500;

// 안드로이드 핀이 그려지는 칸(100×100 실제 픽셀, S23에서 약 33dp).
// react-native-maps 1.20.1은 New Architecture에서 핀 크기를 전달받지 못해(SizeReportingShadowNode가 안 불림)
// 왼쪽 위 100×100px만 찍는다. 그보다 큰 핀은 오른쪽·아래가 잘리고, 작은 핀은 중심이 좌표에서 어긋났음
// (2026-12-24 실기기: 이름표 붙은 선택 핀이 거의 안 보임). 그래서 내용을 이 칸 가운데에 넣고, 핀은 이보다 크게 만들지 않는다.
// react-native-maps를 올렸을 때 New Architecture 핀 크기 문제가 고쳐졌으면(1.20.1 기준 미해결) ANDROID_BOX 감싸기와 pinSize 자르기를 지워도 됨.
const ANDROID_BOX = 100 / PixelRatio.get();
const MAX_PIN = Platform.OS === "android" ? Math.floor(ANDROID_BOX) : 44;
/** 핀 크기(dp)를 안드로이드 그리기 칸 안으로 자름 — 핀 모양 크기는 반드시 이걸 거친다(곳마다 Math.min 하던 것 통일) */
export const pinSize = (n: number) => Math.min(n, MAX_PIN);

// 커스텀 뷰 마커 공용: changeKey가 바뀔 때만 잠깐 추적하고 끔
export function SettledMarker({ changeKey, children, ...rest }: MapMarkerProps & { changeKey?: string | number | boolean }) {
  const [tracks, setTracks] = useState(true);
  useEffect(() => {
    setTracks(true);
    const t = setTimeout(() => setTracks(false), SETTLE_MS);
    return () => clearTimeout(t);
  }, [changeKey]);
  return (
    <Marker {...rest} tracksViewChanges={tracks}>
      {Platform.OS === "android" ? (
        <View style={styles.box} collapsable={false}>
          {children}
        </View>
      ) : (
        children
      )}
    </Marker>
  );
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
      {/* 지도 핀은 기본으로 읽히지 않아 이름(title)을 함께 읽게 함 — 숫자만 읽으면 무엇의 순서인지 모름 */}
      <View style={styles.dot} accessible accessibilityLabel={title ? `${n}번째, ${title}` : `${n}번째 장소`}>
        <Text style={styles.text} numberOfLines={1}>{n}</Text>
      </View>
    </SettledMarker>
  );
}

const ANCHOR = { x: 0.5, y: 0.5 };

// 묶인 핀 크기 — 자릿수가 늘면 한 단계씩 키움(한 자리 28 / 두 자리 34 / 세 자리 40). 안드로이드 칸보다 크면 pinSize가 자름
const COUNT_PIN = { one: 28, two: 34, three: 40 } as const;

// 묶인 핀의 숫자 동그라미
export function CountPin({ count, color = ui.red }: { count: number; color?: string }) {
  const size = pinSize(count >= 100 ? COUNT_PIN.three : count >= 10 ? COUNT_PIN.two : COUNT_PIN.one);
  return (
    <View
      style={[styles.dot, { width: size, height: size, backgroundColor: color }]}
      accessible
      accessibilityLabel={`장소 ${count}곳 묶음`}
    >
      <Text style={styles.text} numberOfLines={1}>{count}</Text>
    </View>
  );
}

export default memo(NumberMarker);

const styles = StyleSheet.create({
  box: { width: ANDROID_BOX, height: ANDROID_BOX, alignItems: "center", justifyContent: "center" },
  dot: {
    width: pinSize(26),
    height: pinSize(26),
    borderRadius: corner.full, // 손 숫자 13(=26/2) 대신 full — CountPin이 크기마다 size/2를 따로 넣던 것도 이 하나로
    backgroundColor: ui.red,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  // 글자 단계 t8(12) + 굵게, 숫자 폭 고정(번호가 1→10으로 바뀔 때 가운데가 흔들리지 않게)
  text: { ...type.t8, ...tabular, fontWeight: "700", color: colors.textWhite },
});
