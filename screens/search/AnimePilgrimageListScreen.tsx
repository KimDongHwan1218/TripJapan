import React, { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import { kit, Press, SubTop, type } from "@/components/kit";
import { mix, PhotoCard } from "@/components/mix";
import { ENV } from "@/config/env";
import { FavoritePlace, useFavorites } from "@/contexts/FavoritesContext";
import { useToast } from "@/contexts/ToastContext";
import { SearchStackParamList } from "@/navigation/SearchStackNavigator";
import { corner, iconSize, ui } from "@/styles/foundation";
import { useAnimeTitles } from "./hooks/useAnimeTitles";

type Nav = NativeStackNavigationProp<SearchStackParamList, "AnimePilgrimageList">;

// 애니성지 — 작품 표지 카드. 작품 전체 저장은 여기 표지의 하트로(성지 화면에 들어가기 전에 고르는 게 자연스러움, 2026-11-07 사용자)
export default function AnimePilgrimageListScreen() {
  const navigation = useNavigation<Nav>();
  const { titles, loading } = useAnimeTitles(false);
  const { favorites, addFavorites, removeFavorites } = useFavorites();
  const { showToast } = useToast();
  const [busy, setBusy] = useState<number | null>(null);

  // 작품별로 저장한 성지 id
  const savedByTitle = useMemo(() => {
    const map = new Map<string, number[]>();
    favorites.forEach((f) => {
      if (f.title_id) map.set(f.title_id, [...(map.get(f.title_id) ?? []), f.id]);
    });
    return map;
  }, [favorites]);

  const toggleTitle = async (id: number, title: string, count: number, cover: string | null) => {
    const saved = savedByTitle.get(String(id)) ?? [];
    setBusy(id);
    try {
      if (saved.length >= count) {
        await removeFavorites(saved);
        showToast(`${title} 성지를 뺐어요.`);
        return;
      }
      const res = await fetch(`${ENV.API_BASE_URL}/anime-pilgrimage/titles/${id}/spots`);
      if (!res.ok) throw new Error(`spots ${res.status}`);
      const { spots } = await res.json();
      const places: FavoritePlace[] = spots
        .filter((x: any) => x.place_id)
        .map((x: any) => ({
          id: x.place_id,
          name: x.name,
          address: "",
          thumbnail_url: cover ?? "",
          latitude: x.latitude,
          longitude: x.longitude,
          category: "anime",
          title_id: String(id),
        }));
      await addFavorites(places);
      showToast(`성지 ${places.length}곳을 저장했어요.`);
    } catch {
      showToast("저장하지 못했어요. 잠시 후 다시 해주세요.", "error");
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <SubTop onBack={() => navigation.goBack()} background={mix.bg} />
      {loading && titles.length === 0 ? (
        <View style={s.center}>
          <Spinner />
        </View>
      ) : (
        <FlatList
          data={titles}
          numColumns={2}
          keyExtractor={(item) => item.id.toString()}
          columnWrapperStyle={s.gridRow}
          contentContainerStyle={{ paddingBottom: 32 }}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={<Text style={[type.t2, s.title]}>{"어떤 작품의\n성지를 찾아갈까요?"}</Text>}
          ListEmptyComponent={<Text style={s.empty}>등록된 애니 성지가 없어요</Text>}
          renderItem={({ item }) => {
            const saved = (savedByTitle.get(String(item.id)) ?? []).length >= item.spot_count && item.spot_count > 0;
            return (
              <PhotoCard
                style={{ flex: 1, maxWidth: "50%" }}
                ratio={3 / 4}
                uri={item.cover_image_url}
                category="anime"
                title={item.title}
                sub={`성지 ${item.spot_count}곳`}
                onPress={() => navigation.navigate("AnimePilgrimageDetail", { titleId: item.id, titleName: item.title })}
                overlay={
                  <Press
                    onPress={() => toggleTitle(item.id, item.title, item.spot_count, item.cover_image_url)}
                    style={s.save}
                    scaleTo={0.85}
                    accessibilityLabel={saved ? `${item.title} 저장 취소` : `${item.title} 성지 전체 저장`}
                  >
                    {busy === item.id ? (
                      <ActivityIndicator size="small" color={ui.red} />
                    ) : (
                      <Ionicons name={saved ? "heart" : "heart-outline"} size={iconSize.m} color={saved ? ui.red : ui.ink} />
                    )}
                  </Press>
                }
              />
            );
          }}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  title: { paddingHorizontal: kit.gutter, paddingBottom: 16 },
  gridRow: { gap: 12, paddingHorizontal: kit.gutter, marginBottom: 20 },
  empty: { ...type.t6, textAlign: "center", paddingVertical: 48 },
  save: { width: 36, height: 36, margin: 4, borderRadius: corner.full, backgroundColor: ui.page, alignItems: "center", justifyContent: "center" },
});
