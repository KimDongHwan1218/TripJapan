import React, { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import { kit, Press, SubTop } from "@/components/kit";
import { mix, PhotoCard } from "@/components/mix";
import { FavoritePlace, useFavorites } from "@/contexts/FavoritesContext";
import { useToast } from "@/contexts/ToastContext";
import { SearchStackParamList } from "@/navigation/SearchStackNavigator";
import { corner, iconSize, ui } from "@/styles/foundation";
import { useAnimeTitles } from "./hooks/useAnimeTitles";
import { SearchField } from "@/components/mix/SearchField";
import { fetchAnimeSpots } from "./hooks/useAnimeSpots";
import EmptyState from "@/components/ui/EmptyState";

type Nav = NativeStackNavigationProp<SearchStackParamList, "AnimePilgrimageList">;

// 애니성지 — 작품 표지 카드. 작품 전체 저장은 여기 표지의 하트로(성지 화면에 들어가기 전에 고르는 게 자연스러움, 2026-11-07 사용자)
export default function AnimePilgrimageListScreen() {
  const navigation = useNavigation<Nav>();
  const { titles, loading, error, refresh } = useAnimeTitles(false);
  const { favorites, addFavorites, removeFavorites } = useFavorites();
  const { showToast } = useToast();
  const [busy, setBusy] = useState<number | null>(null);
  // 작품 이름 찾기(정보 구조 2026-12-03 ia-audit 애니성지 목록): 1순위는 "내가 아는 작품 찾기"인데 스크롤로만 찾았음.
  // 목록은 이미 전부 받아 와서 앱 안에서 거름(띄어쓰기·대소문자 무시)
  const [q, setQ] = useState("");
  const norm = (v: string) => v.replace(/\s+/g, "").toLowerCase();
  const shown = useMemo(() => (q.trim() ? titles.filter((t) => norm(t.title).includes(norm(q))) : titles), [titles, q]);

  // 작품별로 저장한 성지 id
  const savedByTitle = useMemo(() => {
    const map = new Map<string, number[]>();
    favorites.forEach((f) => {
      if (f.title_id) map.set(f.title_id, [...(map.get(f.title_id) ?? []), f.id]);
    });
    return map;
  }, [favorites]);

  const toggleTitle = async (id: number, title: string, count: number, cover: string | null) => {
    // 처리 중엔 다시 받지 않음 — 하트 연타 때 같은 작품 성지를 두 번 받아 저장/취소가 엇갈리고 토스트가 두 번 떴음
    if (busy !== null) return;
    const saved = savedByTitle.get(String(id)) ?? [];
    setBusy(id);
    try {
      if (saved.length >= count) {
        await removeFavorites(saved);
        showToast(`${title} 성지를 뺐어요.`);
        return;
      }
      const { spots } = await fetchAnimeSpots(id);
      const places: FavoritePlace[] = spots
        .filter((x) => x.place_id)
        .map((x) => ({
          id: x.place_id!,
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
      <SubTop onBack={() => navigation.goBack()} title="애니성지" background={mix.bg} />
      {loading && titles.length === 0 ? (
        <View style={s.center}>
          <Spinner />
        </View>
      ) : (
        <FlatList
          data={shown}
          numColumns={2}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={titles.length > 6 ? <View style={s.search}><SearchField placeholder="작품 이름으로 찾기" value={q} onChangeText={setQ} /></View> : null}
          keyExtractor={(item) => item.id.toString()}
          columnWrapperStyle={s.gridRow}
          contentContainerStyle={{ paddingTop: 8, paddingBottom: 32 }}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            error ? (
              <EmptyState compact title="작품 목록을 불러오지 못했어요" actionLabel="다시 시도" onAction={refresh} />
            ) : (
              <EmptyState compact icon="film-outline" title={q.trim() ? `'${q.trim()}' 작품이 없어요` : "아직 등록된 애니 성지가 없어요"} />
            )
          }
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
  search: { paddingHorizontal: kit.gutter, paddingBottom: 16 },
  gridRow: { gap: 12, paddingHorizontal: kit.gutter, marginBottom: 20 },
  save: { width: 36, height: 36, margin: 4, borderRadius: corner.full, backgroundColor: ui.page, alignItems: "center", justifyContent: "center" },
});
