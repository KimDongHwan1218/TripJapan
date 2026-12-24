import React, { memo, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { SettledMarker } from "@/components/NumberMarker";
import { colors } from "@/styles";
import { ui } from "@/styles/foundation";

// 지도 위 '선택한 장소' 핀 — 디자인 시스템 v2 7절(핀은 보통·선택·묶음 세 가지만).
// 예전엔 장소 상세·일정 편집만 구글 기본 빨간 물방울(pinColor)이라 같은 장소가 화면마다 다른 핀으로 보였음.
// 카테고리 지도에서 고른 핀과 같은 모양(진한 원 22). 점 중심이 좌표.
// 점 아래 이름표는 뺌(2026-12-24): 안드로이드는 핀을 100×100px 칸에만 그려서(NumberMarker 참고) 이름표만큼 넓은 핀은
// 가운데 점까지 잘려 안 보였음. 이름은 두 화면 모두 지도 밖에 이미 있고, 핀을 누르면 구글 말풍선(title)으로도 나옴.
// mapKey: 지도가 준비될 때마다 +1 하는 숫자(준비 전 0) — 핀 그림을 한 번 더 찍게 함. SettledMarker는 마운트 후 500ms만 추적하고 끄는데,
// 지도 준비(onMapReady)가 그보다 늦으면(에뮬레이터 CI, 느린 폰) 안드로이드가 빈 비트맵을 핀으로 잡아 핀이 안 보였음.
// 지도가 다시 만들어지는 화면(일정 편집 — 검색하고 돌아올 때)도 같은 숫자라 다시 찍힘(예전엔 boolean·숫자 두 모양이었음).
function SelectedPin({ latitude, longitude, name, mapKey = 0 }: { latitude: number; longitude: number; name?: string; mapKey?: number }) {
  const coordinate = useMemo(() => ({ latitude, longitude }), [latitude, longitude]);
  return (
    <SettledMarker changeKey={`${latitude},${longitude},${mapKey}`} coordinate={coordinate} anchor={CENTER} title={name} zIndex={1}>
      <View style={s.dot} />
    </SettledMarker>
  );
}

const DOT = 22;
const CENTER = { x: 0.5, y: 0.5 };

export default memo(SelectedPin);

const s = StyleSheet.create({
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: ui.ink, borderWidth: 3, borderColor: colors.surface },
});
