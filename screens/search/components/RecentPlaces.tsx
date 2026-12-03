import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Text from "@/components/ui/Text";
import { kit, PlaceAsset, Press, Section, TextLink, type } from "@/components/kit";
import { useRecentPlaces, RecentPlace } from "@/hooks/useRecentPlaces";

// 둘러보기 첫 화면 "최근 본 곳" — 방금 본 장소로 돌아가는 가장 짧은 길(2026-12-03 정보 구조, ia-pages.md).
// 세 시안 허브 모두 같은 부품을 쓰고, 놓는 자리만 시안마다 다름. 본 곳이 없으면 아무것도 그리지 않음(빈 구역 금지).
export default function RecentPlaces({ onOpen, space = "block" }: { onOpen: (p: RecentPlace) => void; space?: "block" | "chapter" | "none" }) {
  const { recent, clear } = useRecentPlaces();
  if (recent.length === 0) return null;
  return (
    <Section title="최근 본 곳" space={space} right={<TextLink label="지우기" onPress={clear} />}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
        {recent.map((p) => (
          <Press key={`${p.source ?? "p"}-${p.placeId}`} onPress={() => onOpen(p)} style={s.item} accessibilityLabel={`${p.name} 다시 보기`}>
            <PlaceAsset uri={p.thumbnail_url} category={p.category} size={64} />
            <View style={s.nameBox}>
              <Text style={[type.t8, { color: kit.text1 }]} numberOfLines={2}>
                {p.name}
              </Text>
            </View>
          </Press>
        ))}
      </ScrollView>
    </Section>
  );
}

const s = StyleSheet.create({
  row: { gap: 12, paddingHorizontal: kit.gutter, paddingTop: 4 },
  item: { width: 72, gap: 6 },
  nameBox: { minHeight: 34 },
});
