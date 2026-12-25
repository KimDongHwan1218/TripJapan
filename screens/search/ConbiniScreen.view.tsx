// 편의점 탭(view) — 순수 UI(#277). 계층: 3사 한 줄 비교 → [꿀템 | 이용 팁] → 체인 칩 + 종류 칩 → 상품 줄 목록.
// 사진은 각 사 저작물이라 쓰지 않는다 — 종류 아이콘 칸(tones)으로 대신. 화면에 일본어 원문(ja)은 그리지 않는다(DESIGN.md).
import React from "react";
import { View, ScrollView, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import { SubTop, Segment, Chip, kit, type } from "@/components/kit";
import { colors, radius, spacing } from "@/styles";
import { rhythm, iconSize, corner, tabular } from "@/styles/foundation";
import { tones } from "@/styles/tones";
import {
  KONBINI_CATEGORIES,
  KONBINI_CHAINS,
  KONBINI_TAG_LABEL,
  type KonbiniCategory,
  type KonbiniChain,
  type KonbiniItem,
  type KonbiniTip,
} from "@/constants/konbini";

export type ChainFilter = KonbiniChain | "any";
export type CategoryFilter = KonbiniCategory | "any";

export type ConbiniViewProps = {
  onBack: () => void;
  tab: number; // 0 꿀템, 1 이용 팁
  onTab: (i: number) => void;
  chain: ChainFilter;
  onChain: (c: ChainFilter) => void;
  category: CategoryFilter;
  onCategory: (c: CategoryFilter) => void;
  items: KonbiniItem[];
  tips: KonbiniTip[];
};

const CHAIN_CHIPS: { key: ChainFilter; label: string }[] = [
  { key: "any", label: "전체" },
  ...KONBINI_CHAINS.map((c) => ({ key: c.key as ChainFilter, label: c.label })),
  { key: "all", label: "3사 공통" },
];
const CATEGORY_CHIPS: { key: CategoryFilter; label: string }[] = [{ key: "any", label: "전체" }, ...KONBINI_CATEGORIES.map((c) => ({ key: c.key as CategoryFilter, label: c.label }))];

const chainLabel = (c: KonbiniChain) => (c === "all" ? "3사 공통" : KONBINI_CHAINS.find((x) => x.key === c)?.label ?? "");
const catMeta = (c: KonbiniCategory) => KONBINI_CATEGORIES.find((x) => x.key === c)!;

function ItemRow({ item }: { item: KonbiniItem }) {
  const cat = catMeta(item.category);
  const tone = tones[cat.tone];
  return (
    <View style={s.row} accessibilityLabel={item.name}>
      <View style={[s.asset, { backgroundColor: tone.bg }]}>
        <Ionicons name={cat.icon} size={iconSize.m} color={tone.fg} />
      </View>
      <View style={s.rowBody}>
        <Text style={type.t5}>{item.name}</Text>
        <Text style={type.t7}>{item.desc}</Text>
        <View style={s.meta}>
          <Text style={[type.t8, { color: kit.text2 }]}>{chainLabel(item.chain)}</Text>
          {item.tags
            .filter((t) => t !== "only")
            .map((t) => (
              <View key={t} style={[s.tag, t === "popular" && s.tagHot]}>
                <Text style={[type.t8, t === "popular" && { color: kit.red }]}>{KONBINI_TAG_LABEL[t]}</Text>
              </View>
            ))}
        </View>
      </View>
      {item.price != null && <Text style={[type.t6, tabular, { color: kit.text1 }]}>{item.price}엔</Text>}
    </View>
  );
}

export default function ConbiniScreenView(p: ConbiniViewProps) {
  return (
    <View style={s.page}>
      <SubTop onBack={p.onBack} title="편의점" background={colors.surface} />
      <ScrollView contentContainerStyle={s.body} stickyHeaderIndices={[1]}>
        {/* 3사 한 줄 비교 — 한국어 가이드들이 공통으로 맨 위에 두는 "디저트는 로손, 한 끼는 세븐, 튀김은 패밀리" */}
        <View style={s.chains}>
          {KONBINI_CHAINS.map((c) => (
            <View key={c.key} style={s.chainRow}>
              <View style={[s.asset, { backgroundColor: tones[c.tone].bg }]}>
                <Ionicons name={c.icon} size={iconSize.m} color={tones[c.tone].fg} />
              </View>
              <View style={s.rowBody}>
                <Text style={type.t5}>{c.label}</Text>
                <Text style={type.t7}>{c.strength}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={s.sticky}>
          <Segment items={["꿀템", "이용 팁"]} index={p.tab} onChange={p.onTab} />
          {p.tab === 0 && (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
                {CHAIN_CHIPS.map((c) => (
                  <Chip key={c.key} label={c.label} on={p.chain === c.key} onPress={() => p.onChain(c.key)} a11yLabel={`체인 ${c.label}`} />
                ))}
              </ScrollView>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
                {CATEGORY_CHIPS.map((c) => (
                  <Chip key={c.key} label={c.label} on={p.category === c.key} onPress={() => p.onCategory(c.key)} a11yLabel={`종류 ${c.label}`} />
                ))}
              </ScrollView>
            </>
          )}
        </View>

        {p.tab === 0 ? (
          <View>
            <Text style={[type.t7, s.count]}>
              {p.items.length}개 · 가격은 매장마다 다를 수 있어요
            </Text>
            {p.items.length === 0 ? (
              <Text style={[type.t6, s.empty]}>이 조합에는 아직 상품이 없어요</Text>
            ) : (
              p.items.map((it) => <ItemRow key={it.id} item={it} />)
            )}
          </View>
        ) : (
          <View>
            {p.tips.map((t) => (
              <View key={t.id} style={s.row}>
                <View style={[s.asset, { backgroundColor: kit.iconBg }]}>
                  <Ionicons name={t.icon} size={iconSize.m} color={kit.text2} />
                </View>
                <View style={s.rowBody}>
                  <Text style={type.t5}>{t.title}</Text>
                  <Text style={type.t6}>{t.body}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

// 40 = 종류 아이콘 칸(iconSize.m 20 + 안쪽 여백). 상품 두 줄(이름 + 설명) 높이에 맞춘 배치 값이라 토큰 아님
const ASSET = 40;
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.surface },
  body: { paddingBottom: rhythm.chapter },
  chains: { paddingHorizontal: kit.gutter, paddingTop: rhythm.inner, paddingBottom: rhythm.inner, gap: rhythm.inner },
  chainRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  sticky: { backgroundColor: colors.surface, paddingHorizontal: kit.gutter, paddingTop: rhythm.inner, paddingBottom: rhythm.inner, gap: rhythm.inner },
  chips: { gap: rhythm.inner },
  count: { paddingHorizontal: kit.gutter, paddingVertical: rhythm.inner },
  empty: { paddingHorizontal: kit.gutter, paddingVertical: rhythm.block },
  row: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md, paddingHorizontal: kit.gutter, paddingVertical: spacing.md },
  asset: { width: ASSET, height: ASSET, borderRadius: corner.thumb, alignItems: "center", justifyContent: "center" },
  rowBody: { flex: 1, gap: spacing.xxs },
  // gap 6: 체인 이름과 작은 태그 사이 — xs(4)는 붙어 보이고 sm(8)은 한 줄에 태그가 덜 들어가 사이 값 유지
  meta: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6, marginTop: spacing.xs },
  // 태그 안쪽 6·1: t8 글자에 딱 붙는 작은 배지(높이 약 19). spacing 단계로 바꾸면 배지가 커져 줄이 늘어남
  tag: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.xs, backgroundColor: kit.iconBg },
  tagHot: { backgroundColor: kit.redWeak },
});
