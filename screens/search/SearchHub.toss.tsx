import React from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { corner } from "@/styles/foundation";
import Text from "@/components/ui/Text";
import { Asset, Card, FadeUp, IconBtn, kit, ListHeader, ListRow, MoreRow, Page, PlaceAsset, Press, Top, type } from "@/components/kit";
import { tones, CATEGORY_TONE } from "@/styles/tones";

// 검색 허브 "토스형": 검색창 하나 + 카테고리 목록 + 즐겨찾기. 타일 대신 ListRow로 다른 화면과 같은 뼈대.

type Item = { key: string; label: string; icon: keyof typeof Ionicons.glyphMap };

export default function SearchHubToss({
  items,
  favorites,
  onPressItem,
  onPressSearch,
  onPressFavorites,
  onPressPlace,
}: {
  items: Item[];
  favorites: { id: number; name: string; thumbnail_url: string; category: string | null }[];
  onPressItem: (key: string) => void;
  onPressSearch: () => void;
  onPressFavorites: () => void;
  onPressPlace: (id: number) => void;
}) {
  return (
    <View style={{ flex: 1, backgroundColor: kit.bg }}>
      <Top right={<IconBtn icon="star-outline" label="즐겨찾기" onPress={onPressFavorites} />} />
      <Page>
        <FadeUp index={0}>
          <View style={{ marginHorizontal: 12 }}>
            <Press onPress={onPressSearch} accessibilityLabel="장소 검색" style={{ height: 52, borderRadius: corner.control, backgroundColor: kit.card, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16 }}>
              <Ionicons name="search" size={20} color={kit.text3} />
              <Text style={[type.t6, { color: kit.text3 }]}>어디를 찾으세요?</Text>
            </Press>
          </View>
        </FadeUp>
        <FadeUp index={1}>
          <Card>
            {items.map((it) => (
              <ListRow
                key={it.key}
                left={<Asset icon={it.icon} color={tones[CATEGORY_TONE[it.key] ?? "blue"].fg} />}
                title={it.label}
                arrow
                onPress={() => onPressItem(it.key)}
              />
            ))}
          </Card>
        </FadeUp>
        {favorites.length > 0 && (
          <FadeUp index={2}>
            <Card>
              <ListHeader title="즐겨찾기" />
              {favorites.slice(0, 3).map((f) => (
                <ListRow key={f.id} left={<PlaceAsset uri={f.thumbnail_url} category={f.category} />} title={f.name} onPress={() => onPressPlace(f.id)} />
              ))}
              {favorites.length > 3 && <MoreRow label="더 보기" onPress={onPressFavorites} />}
            </Card>
          </FadeUp>
        )}
      </Page>
    </View>
  );
}
