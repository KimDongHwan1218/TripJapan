import React, { memo, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import { SettledMarker } from "@/components/NumberMarker";
import { colors } from "@/styles";
import { text, ui } from "@/styles/foundation";

// 지도 위 '선택한 장소' 핀 — 디자인 시스템 v2 7절(핀은 보통·선택·묶음 세 가지만).
// 예전엔 장소 상세·일정 편집만 구글 기본 빨간 물방울(pinColor)이라 같은 장소가 화면마다 다른 핀으로 보였음.
// 시안 B: 네이버 지도·구글 지도처럼 '여기' 핀은 크게 — 타비 레드 물방울(뾰족한 끝이 좌표) + 위 이름표.
// 보통 핀(작은 원)과 모양이 달라 선택한 곳이 바로 눈에 들어옴.
function SelectedPin({ latitude, longitude, name }: { latitude: number; longitude: number; name?: string }) {
  const coordinate = useMemo(() => ({ latitude, longitude }), [latitude, longitude]);
  return (
    <SettledMarker changeKey={`${latitude},${longitude},${name ?? ""}`} coordinate={coordinate} anchor={BOTTOM}>
      <View style={s.wrap}>
        {name ? (
          <View style={s.label}>
            <Text style={s.labelText} numberOfLines={1}>
              {name}
            </Text>
          </View>
        ) : null}
        <Ionicons name="location" size={PIN} color={ui.red} style={s.pin} />
      </View>
    </SettledMarker>
  );
}

const PIN = 40;
// 물방울 아이콘의 끝이 뷰 맨 아래 — 아이콘 안쪽 여백만큼 살짝 위(0.96)
const BOTTOM = { x: 0.5, y: 0.96 };

export default memo(SelectedPin);

const s = StyleSheet.create({
  wrap: { alignItems: "center", maxWidth: 180 },
  pin: { marginTop: -2 },
  label: {
    height: 26,
    paddingHorizontal: 10,
    borderRadius: 13,
    backgroundColor: ui.ink,
    justifyContent: "center",
  },
  labelText: { ...text.t7, color: colors.textWhite },
});
