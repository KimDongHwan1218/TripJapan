// 편의점 탭(view) — 순수 UI(#277). 계층: 3사 한 줄 비교 → [꿀템 | 이용 팁] → 체인 고르기(▾) + 종류 칩 한 줄 → 상품 줄 목록.
// 사진은 각 사 저작물이라 쓰지 않는다 — 종류 아이콘 칸(tones) + 체인 색 점으로 대신. 화면에 일본어 원문(ja)은 그리지 않는다(DESIGN.md).
// 2026-12-24 국내 앱 밀도(#284, korean-app-feel.md): 한 화면 상품 4개 → 9개쯤. 줄을 두 줄(이름+라벨 / 체인 점+설명)로 줄이고,
// 칩 줄 두 개(체인×종류)는 "같은 화면 칩 줄 두 개 금지"라 체인을 칩 줄 맨 앞 드롭다운 칩 + 아래 시트로 옮김(배민·여기어때 "추천순 ▾" 자리).
import React, { useState } from "react";
import { View, ScrollView, StyleSheet, Modal, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import { SubTop, Segment, Chip, Press, kit, type } from "@/components/kit";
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
  krwPer100Yen?: number | null; // 환율(100엔당 원). 없으면 엔만 보여 줌 — 지어낸 환산값을 쓰지 않는다
};

const CHAIN_CHIPS: { key: ChainFilter; label: string }[] = [
  { key: "any", label: "전체" },
  ...KONBINI_CHAINS.map((c) => ({ key: c.key as ChainFilter, label: c.label })),
  { key: "all", label: "3사 공통" },
];
const CATEGORY_CHIPS: { key: CategoryFilter; label: string }[] = [{ key: "any", label: "전체" }, ...KONBINI_CATEGORIES.map((c) => ({ key: c.key as CategoryFilter, label: c.label }))];

const chainLabel = (c: KonbiniChain) => (c === "all" ? "3사 공통" : KONBINI_CHAINS.find((x) => x.key === c)?.label ?? "");
// 체인 색 점 — 3사는 체인 톤, 3사 공통은 회색
const chainDot = (c: ChainFilter) => (c === "seven" || c === "lawson" || c === "family" ? tones[KONBINI_CHAINS.find((x) => x.key === c)!.tone].fg : kit.text3);
const catMeta = (c: KonbiniCategory) => KONBINI_CATEGORIES.find((x) => x.key === c)!;

// 천 단위 쉼표 — Hermes toLocaleString이 기기마다 달라 직접 넣음. TODO: dense-cards의 utils/format.ts formatCount와 합칠 것
const comma = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
// 엔 → "약 2,300원"(100원 단위 반올림). 환율이 없으면 null
const toKrw = (yen: number, per100?: number | null) => (per100 ? `약 ${comma(Math.round((yen * per100) / 100 / 100) * 100)}원` : null);

function Dot({ color }: { color: string }) {
  return <View style={[s.dot, { backgroundColor: color }]} />;
}

function ItemRow({ item, krwPer100Yen }: { item: KonbiniItem; krwPer100Yen?: number | null }) {
  const cat = catMeta(item.category);
  const tone = tones[cat.tone];
  const tags = item.tags.filter((t) => t !== "only");
  const krw = item.price != null ? toKrw(item.price, krwPer100Yen) : null;
  return (
    <View style={s.row} accessibilityLabel={item.name}>
      <View style={[s.asset, { backgroundColor: tone.bg }]}>
        <Ionicons name={cat.icon} size={iconSize.m} color={tone.fg} />
      </View>
      <View style={s.rowBody}>
        <View style={s.line}>
          <Text style={[type.t5, s.name]} numberOfLines={1}>
            {item.name}
          </Text>
          {tags.map((t) => (
            <View key={t} style={[s.tag, t === "popular" && s.tagHot]}>
              <Text style={[type.t8, t === "popular" && { color: kit.red }]}>{KONBINI_TAG_LABEL[t]}</Text>
            </View>
          ))}
        </View>
        <View style={s.line}>
          <Dot color={chainDot(item.chain)} />
          <Text style={[type.t7, s.name, { color: kit.text3 }]} numberOfLines={1}>
            {chainLabel(item.chain)} · {item.desc}
          </Text>
        </View>
      </View>
      {item.price != null && (
        <View style={s.price}>
          <Text style={[type.t5, tabular]}>{comma(item.price)}엔</Text>
          {krw && <Text style={[type.t8, tabular, { color: kit.text3 }]}>{krw}</Text>}
        </View>
      )}
    </View>
  );
}

// 체인 고르기 시트 — 칩 줄 맨 앞 "체인 ▾"을 누르면 아래에서 올라옴
function ChainSheet({ open, chain, onPick, onClose }: { open: boolean; chain: ChainFilter; onPick: (c: ChainFilter) => void; onClose: () => void }) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} accessibilityLabel="닫기">
        <Pressable style={s.sheet} onPress={() => {}}>
          <Text style={[type.t5, s.sheetTitle]}>체인</Text>
          {CHAIN_CHIPS.map((c) => (
            <Press key={c.key} style={s.option} onPress={() => onPick(c.key)} selected={chain === c.key} accessibilityLabel={`체인 ${c.label}`}>
              <Dot color={chainDot(c.key)} />
              <Text style={[type.t6, s.name, chain === c.key && { color: kit.text1 }]}>{c.label}</Text>
              {chain === c.key && <Ionicons name="checkmark" size={iconSize.m} color={kit.red} />}
            </Press>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export default function ConbiniScreenView(p: ConbiniViewProps) {
  const [sheet, setSheet] = useState(false);
  const chainOn = p.chain !== "any";
  return (
    <View style={s.page}>
      <SubTop onBack={p.onBack} title="편의점" background={colors.surface} />
      <ScrollView contentContainerStyle={s.body} stickyHeaderIndices={[1]}>
        {/* 3사 한 줄 비교 — 한국어 가이드들이 공통으로 맨 위에 두는 "디저트는 로손, 한 끼는 세븐, 튀김은 패밀리". 아이콘 칸 대신 색 점 한 줄씩 */}
        <View style={s.chains}>
          {KONBINI_CHAINS.map((c) => (
            <View key={c.key} style={s.line}>
              <Dot color={tones[c.tone].fg} />
              <Text style={[type.t7, { color: kit.text1 }]}>{c.label}</Text>
              <Text style={[type.t7, s.name]} numberOfLines={1}>
                {c.strength}
              </Text>
            </View>
          ))}
        </View>

        <View style={s.sticky}>
          <Segment items={["꿀템", "이용 팁"]} index={p.tab} onChange={p.onTab} />
          {p.tab === 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
              <Press style={[s.pick, chainOn && s.pickOn]} onPress={() => setSheet(true)} hitSlop={4} accessibilityLabel="체인 고르기">
                <Text style={[type.t7, { color: chainOn ? kit.red : kit.text1 }]}>{chainOn ? chainLabel(p.chain as KonbiniChain) : "체인 전체"}</Text>
                <Ionicons name="chevron-down" size={iconSize.s} color={chainOn ? kit.red : kit.text2} />
              </Press>
              <View style={s.divider} />
              {CATEGORY_CHIPS.map((c) => (
                <Chip key={c.key} label={c.label} on={p.category === c.key} onPress={() => p.onCategory(c.key)} a11yLabel={`종류 ${c.label}`} />
              ))}
            </ScrollView>
          )}
        </View>

        {p.tab === 0 ? (
          <View>
            <Text style={[type.t8, s.count]}>
              {p.items.length}개 · 가격은 매장마다 다를 수 있어요
            </Text>
            {p.items.length === 0 ? (
              <Text style={[type.t6, s.empty]}>이 조합에는 아직 상품이 없어요</Text>
            ) : (
              p.items.map((it) => <ItemRow key={it.id} item={it} krwPer100Yen={p.krwPer100Yen} />)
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
      <ChainSheet
        open={sheet}
        chain={p.chain}
        onClose={() => setSheet(false)}
        onPick={(c) => {
          p.onChain(c);
          setSheet(false);
        }}
      />
    </View>
  );
}

const ASSET = 36; // 종류 아이콘 칸(40 → 36: 두 줄 줄 높이에 맞춤)
const DOT = 8;
const PICK_H = 32; // kit Chip 높이와 같게
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.surface },
  body: { paddingBottom: rhythm.chapter },
  chains: { paddingHorizontal: kit.gutter, paddingVertical: spacing.xs, gap: spacing.xs },
  sticky: { backgroundColor: colors.surface, paddingHorizontal: kit.gutter, paddingTop: rhythm.inner, paddingBottom: rhythm.inner, gap: rhythm.inner },
  chips: { gap: spacing.sm - spacing.xxs, alignItems: "center" },
  pick: { height: PICK_H, flexDirection: "row", alignItems: "center", gap: spacing.xxs, paddingHorizontal: spacing.md, borderRadius: corner.full, borderWidth: 1, borderColor: kit.line },
  pickOn: { borderColor: kit.red, backgroundColor: kit.redWeak },
  divider: { width: 1, height: spacing.lg, backgroundColor: kit.line },
  count: { paddingHorizontal: kit.gutter, paddingTop: spacing.xs, paddingBottom: spacing.xxs, color: kit.text3 },
  empty: { paddingHorizontal: kit.gutter, paddingVertical: rhythm.block },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: kit.gutter, paddingVertical: spacing.sm },
  asset: { width: ASSET, height: ASSET, borderRadius: corner.thumb, alignItems: "center", justifyContent: "center" },
  rowBody: { flex: 1, gap: spacing.xxs },
  line: { flexDirection: "row", alignItems: "center", gap: spacing.sm - spacing.xxs },
  name: { flexShrink: 1 },
  dot: { width: DOT, height: DOT, borderRadius: corner.full },
  tag: { paddingHorizontal: spacing.sm - spacing.xxs, paddingVertical: 1, borderRadius: radius.xs, backgroundColor: kit.iconBg },
  tagHot: { backgroundColor: kit.redWeak },
  price: { alignItems: "flex-end" },
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: colors.scrimHero },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: corner.sheet, borderTopRightRadius: corner.sheet, paddingTop: spacing.lg, paddingBottom: rhythm.block },
  sheetTitle: { paddingHorizontal: kit.gutter, paddingBottom: spacing.sm },
  option: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: kit.gutter, paddingVertical: spacing.md },
});
