import React, { memo, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Text from "@/components/ui/Text";
import { SettledMarker } from "@/components/NumberMarker";
import { colors } from "@/styles";
import { text, ui } from "@/styles/foundation";

// 지도 위 '선택한 장소' 핀 — 디자인 시스템 v2 7절(핀은 보통·선택·묶음 세 가지만).
// 예전엔 장소 상세·일정 편집만 구글 기본 빨간 물방울(pinColor)이라 같은 장소가 화면마다 다른 핀으로 보였음.
// 시안 A: 카테고리 지도에서 고른 핀(진한 원 22)과 같은 모양 + 아래 이름표. 점 중심이 좌표.
// mapReady: 지도가 준비된 뒤 핀 그림을 한 번 더 찍게 하는 값. SettledMarker는 마운트 후 500ms만 추적하고 끄는데,
// 지도 준비(onMapReady)가 그보다 늦으면(에뮬레이터 CI, 느린 폰) 안드로이드가 빈 비트맵을 핀으로 잡아 핀이 안 보였음.
function SelectedPin({ latitude, longitude, name, mapReady }: { latitude: number; longitude: number; name?: string; mapReady?: boolean }) {
  const coordinate = useMemo(() => ({ latitude, longitude }), [latitude, longitude]);
  return (
    <SettledMarker changeKey={`${latitude},${longitude},${name ?? ""},${mapReady ? 1 : 0}`} coordinate={coordinate} anchor={name ? ANCHOR : CENTER}>
      <View style={s.wrap}>
        <View style={s.dot} />
        {name ? (
          <View style={s.label}>
            <Text style={s.labelText} numberOfLines={1}>
              {name}
            </Text>
          </View>
        ) : null}
      </View>
    </SettledMarker>
  );
}

// 뷰 폭이 이름표 폭이라 x는 가운데, y는 점 중심(점 22의 절반 / 전체 높이)이 좌표에 오게
const DOT = 22;
const LABEL_H = 26;
const GAP = 4;
const ANCHOR = { x: 0.5, y: DOT / 2 / (DOT + GAP + LABEL_H) };
const CENTER = { x: 0.5, y: 0.5 };

export default memo(SelectedPin);

const s = StyleSheet.create({
  wrap: { alignItems: "center", maxWidth: 180 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: ui.ink, borderWidth: 3, borderColor: colors.surface },
  label: {
    marginTop: GAP,
    height: LABEL_H,
    paddingHorizontal: 10,
    borderRadius: LABEL_H / 2,
    backgroundColor: colors.surface,
    justifyContent: "center",
    elevation: 2,
  },
  labelText: { ...text.t7, color: ui.ink },
});
