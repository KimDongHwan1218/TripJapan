import React, { useState } from "react";
import { Image, ImageSourcePropType, StyleSheet, View, ViewStyle, StyleProp } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/Text";
import { Press } from "@/components/kit";
import { corner, float, iconSize, text, ui } from "@/styles/foundation";
import { tones, CATEGORY_TONE, type ToneKey } from "@/styles/tones";

// "믹스형" 구경하기 화면 부품(에어비앤비 참고) — docs/reference-apps-analysis.md.
// 테두리·그림자 없는 둥근 사진이 곧 카드. 색은 브랜드 레드와 잉크·회색만. 누름 반응은 kit의 Press 공유.

// 값은 전부 styles/foundation — 여기서 새 값을 정하지 않음
export const mix = {
  ink: ui.ink,
  sub: ui.sub,
  line: ui.line,
  bg: ui.page,
  red: ui.red,
  radius: corner.card,
  gutter: ui.gutter,
} as const;

export const t = {
  title: text.t3,
  section: text.t4,
  name: text.t5,
  body: text.t6,
  sub: text.t7,
  cap: text.t8,
} as const;

// 상단 바 없이 내용이 끝까지 스크롤되는 화면용 — 내용이 시계·배터리 글자와 겹치지 않게 가림
export function StatusCover() {
  const insets = useSafeAreaInsets();
  return <View pointerEvents="none" style={[s.cover, { height: insets.top }]} />;
}

// 알약 검색바
export function SearchPill({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} accessibilityLabel={label} style={s.pill}>
      <Ionicons name="search" size={iconSize.m} color={mix.ink} />
      <Text style={[t.name, { flex: 1 }]} numberOfLines={1}>{label}</Text>
    </Press>
  );
}

// 카테고리 바: 아이콘 + 라벨, 선택은 2px 밑줄
export function CategoryBar({
  items,
  value,
  onChange,
  colored,
}: {
  items: { key: string; label: string; icon: keyof typeof Ionicons.glyphMap; tone?: ToneKey }[];
  value: string;
  onChange: (key: string) => void;
  colored?: boolean; // 아이콘을 채운 색으로
}) {
  return (
    <View style={s.bar}>
      {items.map((it) => {
        const on = it.key === value;
        return (
          <Press key={it.key} onPress={() => onChange(it.key)} outerStyle={{ flex: 1 }} style={[s.barItem, on && s.barOn]} accessibilityLabel={it.label}>
            {colored ? (
              <Ionicons name={it.icon} size={iconSize.l} color={tones[it.tone ?? "blue"].fg} />
            ) : (
              <Ionicons name={on ? it.icon : (`${it.icon}-outline` as any)} size={iconSize.l} color={on ? mix.ink : mix.sub} />
            )}
            <Text style={[t.cap, on && { color: mix.ink }]}>{it.label}</Text>
          </Press>
        );
      })}
    </View>
  );
}

const ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  attraction: "location",
  restaurant: "restaurant",
  cafe: "cafe",
  shopping: "bag-handle",
};

// 사진이 곧 카드. 사진이 없거나 깨지면 얇은 테두리 + 카테고리 색 아이콘 — 면을 파스텔·회색으로 칠하지 않음(2026-11-05 사용자)
export function PhotoCard({
  uri,
  image,
  category,
  title,
  sub,
  onPress,
  ratio = 1,
  overlay,
  style,
}: {
  uri?: string | null;
  image?: ImageSourcePropType;
  category?: string | null;
  title: string;
  sub?: string | null;
  onPress: () => void;
  ratio?: number;
  overlay?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const [broken, setBroken] = useState(false);
  const hasPhoto = !!image || (!!uri && !broken);
  return (
    <Press onPress={onPress} outerStyle={style} scaleTo={0.98} accessibilityLabel={title}>
      <View style={[s.photo, { aspectRatio: ratio }, !hasPhoto && s.photoEmpty]}>
        {hasPhoto ? (
          <Image source={image ?? { uri: uri! }} style={s.fill} resizeMode="cover" onError={() => setBroken(true)} />
        ) : (
          <Ionicons name={ICON[category ?? ""] ?? "location"} size={iconSize.xl} color={tones[CATEGORY_TONE[category ?? ""] ?? "blue"].fg} />
        )}
        {overlay ? <View style={s.overlay}>{overlay}</View> : null}
      </View>
      <Text style={[t.name, { marginTop: 8 }]} numberOfLines={1}>{title}</Text>
      {sub ? <Text style={t.sub} numberOfLines={1}>{sub}</Text> : null}
    </Press>
  );
}

// 사진 카드 자리 — 처음 받아 오는 동안만
export function PhotoCardSkeleton({ style, ratio = 1 }: { style?: StyleProp<ViewStyle>; ratio?: number }) {
  return (
    <View style={style}>
      <View style={[s.photo, s.photoEmpty, { aspectRatio: ratio }]} />
      <View style={[s.skel, { width: "70%", marginTop: 10 }]} />
      <View style={[s.skel, { width: "40%", marginTop: 8 }]} />
    </View>
  );
}

// 도구 버튼: 채운 색 아이콘 + 이름. 배경 칸은 파스텔도 회색도 쓰지 않음(2026-11-05 사용자, 토스 아이콘처럼)
export function ToolButton({
  icon,
  tone,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  tone: ToneKey;
  label: string;
  onPress: () => void;
}) {
  return (
    <Press onPress={onPress} outerStyle={{ flex: 1 }} style={s.tool} scaleTo={0.92} accessibilityLabel={label}>
      <Ionicons name={icon} size={iconSize.xl} color={tones[tone].fg} />
      <Text style={[t.sub, s.toolLabel]} numberOfLines={1}>{label}</Text>
    </Press>
  );
}

// 줄 왼쪽 아이콘: 바탕 칸 없이 색만
export function Glyph({ icon, tone, size = iconSize.l }: { icon: keyof typeof Ionicons.glyphMap; tone: ToneKey; size?: number }) {
  return (
    <View style={s.glyph}>
      <Ionicons name={icon} size={size} color={tones[tone].fg} />
    </View>
  );
}

// 섹션 오른쪽 "전체 보기"
export function MoreLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} style={s.more} accessibilityLabel={label}>
      <Text style={[t.sub, { color: mix.ink }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={iconSize.s} color={mix.ink} />
    </Press>
  );
}

export function Hairline({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[s.hair, style]} />;
}

export function SectionTitle({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <View style={s.section}>
      <Text style={t.section}>{title}</Text>
      {right}
    </View>
  );
}

const s = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 52,
    borderRadius: corner.full,
    paddingHorizontal: 20,
    backgroundColor: mix.bg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ui.lineStrong,
    ...float,
  },
  bar: { flexDirection: "row", paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: mix.line },
  barItem: { alignItems: "center", gap: 4, paddingTop: 10, paddingBottom: 10, borderBottomWidth: 2, borderBottomColor: "transparent", marginBottom: -1 },
  barOn: { borderBottomColor: mix.ink },
  photo: { width: "100%", borderRadius: mix.radius, borderCurve: "continuous", overflow: "hidden", alignItems: "center", justifyContent: "center" },
  fill: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
  overlay: { position: "absolute", top: 4, right: 4 },
  cover: { position: "absolute", top: 0, left: 0, right: 0, backgroundColor: mix.bg },
  skel: { height: 12, borderRadius: corner.small, backgroundColor: ui.line },
  tool: { alignItems: "center", gap: 8, paddingVertical: 4 },
  photoEmpty: { borderWidth: 1, borderColor: ui.line },
  toolLabel: { color: ui.ink, fontWeight: "600" },
  glyph: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  more: { flexDirection: "row", alignItems: "center", gap: 2, height: 44 },
  hair: { height: 1, backgroundColor: mix.line },
  section: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: mix.gutter, marginBottom: 12 },
});
