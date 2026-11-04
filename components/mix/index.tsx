import React, { useState } from "react";
import { Image, ImageSourcePropType, StyleSheet, View, ViewStyle, StyleProp } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import { Press } from "@/components/kit";
import { tones, CATEGORY_TONE } from "@/styles/tones";

// "믹스형" 구경하기 화면 부품(에어비앤비 참고) — docs/reference-apps-analysis.md.
// 테두리·그림자 없는 둥근 사진이 곧 카드. 색은 브랜드 레드와 잉크·회색만. 누름 반응은 kit의 Press 공유.

export const mix = {
  ink: "#222222",
  sub: "#6A6A6A",
  line: "#EBEBEB",
  bg: "#FFFFFF",
  red: "#E30003",
  radius: 14,
  gutter: 20,
} as const;

export const t = {
  title: { fontSize: 22, lineHeight: 30, fontWeight: "700", letterSpacing: -0.4, color: mix.ink },
  section: { fontSize: 20, lineHeight: 28, fontWeight: "700", letterSpacing: -0.3, color: mix.ink },
  name: { fontSize: 15, lineHeight: 21, fontWeight: "600", color: mix.ink },
  body: { fontSize: 15, lineHeight: 23, fontWeight: "400", color: mix.ink },
  sub: { fontSize: 14, lineHeight: 20, fontWeight: "400", color: mix.sub },
  cap: { fontSize: 12, lineHeight: 16, fontWeight: "600", color: mix.sub },
} as const;

// 알약 검색바
export function SearchPill({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} accessibilityLabel={label} style={s.pill}>
      <Ionicons name="search" size={20} color={mix.ink} />
      <Text style={[t.name, { flex: 1 }]} numberOfLines={1}>{label}</Text>
    </Press>
  );
}

// 카테고리 바: 아이콘 + 라벨, 선택은 2px 밑줄
export function CategoryBar({
  items,
  value,
  onChange,
}: {
  items: { key: string; label: string; icon: keyof typeof Ionicons.glyphMap }[];
  value: string;
  onChange: (key: string) => void;
}) {
  return (
    <View style={s.bar}>
      {items.map((it) => {
        const on = it.key === value;
        return (
          <Press key={it.key} onPress={() => onChange(it.key)} outerStyle={{ flex: 1 }} style={[s.barItem, on && s.barOn]} accessibilityLabel={it.label}>
            <Ionicons name={on ? it.icon : (`${it.icon}-outline` as any)} size={24} color={on ? mix.ink : mix.sub} />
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

// 사진이 곧 카드. 사진이 없거나 깨지면 카테고리 색 면 + 큰 아이콘(회색 빈 상자 금지)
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
  const tone = tones[CATEGORY_TONE[category ?? ""] ?? "blue"];
  const hasPhoto = !!image || (!!uri && !broken);
  return (
    <Press onPress={onPress} outerStyle={style} scaleTo={0.98} accessibilityLabel={title}>
      <View style={[s.photo, { aspectRatio: ratio, backgroundColor: hasPhoto ? "#F2F2F2" : tone.bg }]}>
        {hasPhoto ? (
          <Image source={image ?? { uri: uri! }} style={s.fill} resizeMode="cover" onError={() => setBroken(true)} />
        ) : (
          <Ionicons name={ICON[category ?? ""] ?? "location"} size={36} color={tone.fg} />
        )}
        {overlay ? <View style={s.overlay}>{overlay}</View> : null}
      </View>
      <Text style={[t.name, { marginTop: 8 }]} numberOfLines={1}>{title}</Text>
      {sub ? <Text style={t.sub} numberOfLines={1}>{sub}</Text> : null}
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
    borderRadius: 26,
    paddingHorizontal: 20,
    backgroundColor: mix.bg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#DDDDDD",
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  bar: { flexDirection: "row", paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: mix.line },
  barItem: { alignItems: "center", gap: 4, paddingTop: 10, paddingBottom: 10, borderBottomWidth: 2, borderBottomColor: "transparent", marginBottom: -1 },
  barOn: { borderBottomColor: mix.ink },
  photo: { width: "100%", borderRadius: mix.radius, borderCurve: "continuous", overflow: "hidden", alignItems: "center", justifyContent: "center" },
  fill: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
  overlay: { position: "absolute", top: 4, right: 4 },
  hair: { height: 1, backgroundColor: mix.line },
  section: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: mix.gutter, marginBottom: 12 },
});
