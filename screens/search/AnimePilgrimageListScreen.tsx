import React, { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Image, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import { Chip, kit, Press, SubTop, type } from "@/components/kit";
import { InfoCard, StatBanner } from "@/components/InfoCard";
import { formatCount } from "@/utils/format";
import { FavoritePlace, useFavorites } from "@/contexts/FavoritesContext";
import { useToast } from "@/contexts/ToastContext";
import { SearchStackParamList } from "@/navigation/SearchStackNavigator";
import { corner, iconSize, tabular, ui } from "@/styles/foundation";
import { radius } from "@/styles";
import { useAnimeTitles } from "./hooks/useAnimeTitles";
import { SearchField } from "@/components/mix/SearchField";
import { fetchAnimeSpots } from "./hooks/useAnimeSpots";
import EmptyState from "@/components/ui/EmptyState";

type Nav = NativeStackNavigationProp<SearchStackParamList, "AnimePilgrimageList">;

// 애니 성지 — 작품 줄 목록(와이어프레임 ⑰: 세로 포스터 + 이름 + 성지 수, 성지 많은 순). 예전엔 2열 표지 카드라 한 화면에 4편뿐이었음.
// 2026-12-24 웹사이트(niru-tools 성지 지도)처럼 맨 위 숫자 배너 + 회색 바탕 테두리 카드 + '저장한 작품' 걸러 보기.
// 작품 전체 저장은 여기 표지의 하트로(성지 화면에 들어가기 전에 고르는 게 자연스러움, 2026-11-07 사용자)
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
  const [onlySaved, setOnlySaved] = useState(false);
  const ranked = useMemo(() => titles.slice().sort((a, b) => b.spot_count - a.spot_count), [titles]);
  const spotTotal = useMemo(() => titles.reduce((n, t) => n + t.spot_count, 0), [titles]);

  // 작품별로 저장한 성지 id
  const savedByTitle = useMemo(() => {
    const map = new Map<string, number[]>();
    favorites.forEach((f) => {
      if (f.title_id) map.set(f.title_id, [...(map.get(f.title_id) ?? []), f.id]);
    });
    return map;
  }, [favorites]);
  // 저장한 게 다 빠지면 칩이 사라지므로 필터도 같이 풀림
  const savedOn = onlySaved && savedByTitle.size > 0;
  const shown = useMemo(() => {
    const byName = q.trim() ? ranked.filter((t) => norm(t.title).includes(norm(q))) : ranked;
    return savedOn ? byName.filter((t) => savedByTitle.has(String(t.id))) : byName;
  }, [ranked, q, savedOn, savedByTitle]);

  // 작품별 저장할 수 있는 성지 수(place_id 있는 것) — 받아 본 작품만 앎.
  // place_id 없는 성지(서버 syncAnimePlaces가 아직 places 행을 안 만든 곳)는 저장이 안 되는데 예전엔 '다 저장됨'을
  // 전체 성지 수(spot_count)로 판단해서, 그런 성지가 섞인 작품은 저장해도 하트가 안 채워지고 다시 눌러도 또 '저장했어요'만
  // 떠 뺄 수가 없었음. 전부 place_id가 없으면 "성지 0곳을 저장했어요"(2026-12-20 버그 찾기)
  const [saveable, setSaveable] = useState<Record<number, number>>({});
  const isTitleSaved = (id: number, count: number) => {
    const n = (savedByTitle.get(String(id)) ?? []).length;
    const need = saveable[id] ?? count;
    return need > 0 && n >= need;
  };

  const toggleTitle = async (id: number, title: string, count: number, cover: string | null) => {
    // 처리 중엔 다시 받지 않음 — 하트 연타 때 같은 작품 성지를 두 번 받아 저장/취소가 엇갈리고 토스트가 두 번 떴음
    if (busy !== null) return;
    const saved = savedByTitle.get(String(id)) ?? [];
    setBusy(id);
    try {
      if (isTitleSaved(id, count)) {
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
      setSaveable((m) => ({ ...m, [id]: places.length }));
      if (places.length === 0) {
        showToast("이 작품의 성지는 아직 저장할 수 없어요.");
        return;
      }
      const toAdd = places.filter((p) => !saved.includes(p.id));
      if (toAdd.length === 0) {
        showToast(`${title} 성지는 이미 모두 저장돼 있어요.`);
        return;
      }
      await addFavorites(toAdd);
      showToast(`성지 ${places.length}곳을 저장했어요.`);
    } catch {
      showToast("저장하지 못했어요. 잠시 후 다시 해주세요.", "error");
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: ui.tint }}>
      <SubTop onBack={() => navigation.goBack()} title="애니 성지" background={ui.page} />
      {loading && titles.length === 0 ? (
        <View style={s.center}>
          <Spinner />
        </View>
      ) : (
        <FlatList
          data={shown}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <>
              {titles.length > 0 ? (
                <View style={s.banner}>
                  <StatBanner title="애니 성지순례" sub="좋아하는 작품의 무대를 지도에서 찾아보세요" stats={[{ value: titles.length, label: "작품" }, { value: spotTotal, label: "성지" }]} />
                </View>
              ) : null}
              {titles.length > 6 ? <View style={s.search}><SearchField placeholder="작품 이름으로 찾기" value={q} onChangeText={setQ} /></View> : null}
              {titles.length > 0 ? (
                <View style={s.head}>
                  <Text style={[type.t8, { flex: 1 }]}>성지 많은 순</Text>
                  {savedByTitle.size > 0 ? <Chip size="s" label="저장한 작품" on={savedOn} onPress={() => setOnlySaved(!savedOn)} /> : null}
                </View>
              ) : null}
            </>
          }
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={{ paddingHorizontal: kit.gutter, paddingTop: 12, paddingBottom: 32, gap: 8 }}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            error ? (
              <EmptyState compact title="작품 목록을 불러오지 못했어요" actionLabel="다시 시도" onAction={refresh} />
            ) : (
              <EmptyState compact icon="film-outline" title={q.trim() ? `'${q.trim()}' 작품이 없어요` : "아직 등록된 애니 성지가 없어요"} />
            )
          }
          renderItem={({ item, index }) => {
            const saved = isTitleSaved(item.id, item.spot_count);
            const savedN = (savedByTitle.get(String(item.id)) ?? []).length;
            return (
              <InfoCard
                compact
                onPress={() => navigation.navigate("AnimePilgrimageDetail", { titleId: item.id, titleName: item.title })}
                left={
                  <View style={s.left}>
                {/* 국내 앱 순위 목록처럼 앞에 순위 숫자(사용자 #284 "한 화면 정보가 적다") — 찾는 중엔 순위가 아니라 뺌 */}
                {q.trim() ? null : <Text style={[type.t5, tabular, s.rank, index < 3 && { color: ui.red }]}>{index + 1}</Text>}
                {/* 포스터가 없는 작품은 빈 회색 칸 대신 자리 자체를 뺌 */}
                {item.cover_image_url ? <Image source={{ uri: item.cover_image_url }} style={s.poster} resizeMode="cover" /> : null}
                  </View>
                }
                right={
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
              >
                  <Text style={type.t5} numberOfLines={1}>{item.title}</Text>
                  {/* 숫자를 줄의 중심으로: "성지 120곳"의 숫자만 굵게 + 저장한 성지가 있으면 연한 빨강 라벨(korean-app-feel 배지·숫자) */}
                  <View style={s.metaRow}>
                    <Text style={type.t7}>
                      성지 <Text style={[type.t7, tabular, s.num]}>{formatCount(item.spot_count)}</Text>곳
                    </Text>
                    {savedN > 0 ? (
                      <View style={s.badge}>
                        <Text style={[type.t8, tabular, { color: ui.red }]}>{saved ? "모두 저장" : `저장 ${formatCount(savedN)}곳`}</Text>
                      </View>
                    ) : null}
                  </View>
              </InfoCard>
            );
          }}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  banner: { marginBottom: 12 },
  search: { marginBottom: 12 },
  head: { flexDirection: "row", alignItems: "center", minHeight: 28 },
  left: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 56 },
  rank: { width: 22, textAlign: "center" },
  poster: { width: 42, height: 56, borderRadius: corner.small, backgroundColor: ui.line },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  num: { color: ui.ink, fontWeight: type.t5.fontWeight },
  badge: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.xs, backgroundColor: ui.redWeak },
  save: { width: 36, height: 36, borderRadius: corner.full, alignItems: "center", justifyContent: "center" },
});
