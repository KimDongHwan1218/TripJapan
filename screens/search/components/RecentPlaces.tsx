import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Text from "@/components/ui/Text";
import { kit, PlaceAsset, Press, Section, TextLink, type } from "@/components/kit";
import { useRecentPlaces, RecentPlace } from "@/hooks/useRecentPlaces";
import { koreanOnly } from "@/utils/korean";
import { spacing } from "@/styles/spacing";

// 둘러보기 첫 화면 "최근 본 곳" — 방금 본 장소로 돌아가는 가장 짧은 길(2026-12-03 정보 구조, ia-pages.md).
// 세 시안 허브 모두 같은 부품을 쓰고, 놓는 자리만 시안마다 다름. 본 곳이 없으면 아무것도 그리지 않음(빈 구역 금지).
// 2026-12-25 다듬기: 손 숫자 간격 → spacing 토큰, 이름 칸 높이는 t8 두 줄(lineHeight×2)에서 계산,
// 일본어 이름은 기록 당시 번역 전일 수 있어 koreanOnly로 거르고 "이름 없는 장소"로(DESIGN.md 일본어 금지).
const THUMB = 64;
const FALLBACK_NAME = "이름 없는 장소";

export default function RecentPlaces({ onOpen, space = "block" }: { onOpen: (p: RecentPlace) => void; space?: "block" | "chapter" | "none" }) {
  const { recent, clear } = useRecentPlaces();
  if (recent.length === 0) return null;
  return (
    <Section title="최근 본 곳" space={space} right={<TextLink label="지우기" onPress={clear} />}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.row}
        accessibilityLabel={`최근 본 곳 ${recent.length}곳`}
      >
        {recent.map((p) => {
          const name = koreanOnly(p.name) ?? FALLBACK_NAME;
          return (
            <Press key={`${p.source ?? "p"}-${p.placeId}`} onPress={() => onOpen(p)} style={s.item} accessibilityLabel={`${name} 다시 보기`}>
              <PlaceAsset uri={p.thumbnail_url} category={p.category} size={THUMB} />
              <View style={s.nameBox}>
                <Text style={[type.t8, { color: kit.text1 }]} numberOfLines={2}>
                  {name}
                </Text>
              </View>
            </Press>
          );
        })}
      </ScrollView>
    </Section>
  );
}

const s = StyleSheet.create({
  row: { gap: spacing.md, paddingHorizontal: kit.gutter, paddingTop: spacing.xs },
  // 사진(64) + 양옆 4 — 두 줄 이름이 사진보다 살짝 넓게 퍼져 덜 잘리도록
  item: { width: THUMB + spacing.sm, gap: spacing.xs },
  // 이름이 한 줄이어도 칸 높이를 두 줄로 고정 — 가로 줄의 아래 끝이 들쭉날쭉하지 않게
  nameBox: { minHeight: (type.t8.lineHeight as number) * 2 },
});
