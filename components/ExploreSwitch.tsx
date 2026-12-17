import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Text from "@/components/ui/Text";
import { text, ui } from "@/styles/foundation";

// 시안 D(2026-12-03 사용자 #53~#55, docs/research/ia-pages.md): 타비톡을 탭에서 빼고 둘러보기 안의 두 칸 중 하나로.
// 글 대부분(후기·맛집·질문)이 장소·도시에 붙어 있어야 쓸모 있어서 "장소를 찾는 곳"과 같은 자리에 둔다.
// 두 화면은 다른 스택(검색·타비톡)이라 칸을 바꾸면 탭을 옮기고, 탭 바는 두 경우 모두 '둘러보기'를 켠다(MainTabNavigator).
export type ExploreSide = "places" | "stories";

export default function ExploreSwitch({ active, onChange }: { active: ExploreSide; onChange: (side: ExploreSide) => void }) {
  return (
    <View style={s.row}>
      {([
        ["places", "장소", "explore-places"],
        ["stories", "여행자 이야기", "tab-talk"], // CI 흐름이 'tab-talk'으로 타비톡에 들어감 — 숨긴 탭 대신 이 칸
      ] as const).map(([side, label, testID]) => {
        const on = active === side;
        return (
          // kit Press는 testID를 못 받아서 Pressable(CI가 id로 찾음)
          <Pressable
            key={side}
            testID={testID}
            onPress={() => !on && onChange(side)}
            accessibilityRole="tab"
            style={({ pressed }) => [s.item, on && s.itemOn, pressed && { opacity: 0.6 }]}
            accessibilityLabel={label}
            accessibilityState={{ selected: on }}
          >
            <Text style={[text.t5, { color: on ? ui.ink : ui.sub, fontWeight: on ? "700" : "500" }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", gap: 20, paddingHorizontal: ui.gutter, paddingBottom: 4 },
  item: { height: 40, justifyContent: "center", borderBottomWidth: 2, borderBottomColor: "transparent" },
  itemOn: { borderBottomColor: ui.ink },
});
