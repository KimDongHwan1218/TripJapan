import React, { useMemo, useState } from "react";
import { FlatList, Image, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/Text";
import { Press } from "@/components/kit";
import type { Post } from "@/contexts/CommunityContext";
import { CATEGORY_LABELS, getCategoryLabel, selectHotPosts } from "./utils/postSelectors";
import { timeAgo } from "@/screens/home/components/sections/shared";
import CommunityScreenView from "./CommunityScreen.view";

// 타비톡 시안 C "믹스형"(당근 동네생활 참고) — docs/reference-apps-analysis.md.
// 사람이 먼저 보이는 피드: 아바타 · 닉네임 · 시간 → 제목 → 본문 → 사진 → 반응. 구분선으로만 나눔.
// 1차 Line 탭(최신/인기) + 2차 칩(게시판), 글쓰기는 오른쪽 아래 떠 있는 버튼.
type Props = React.ComponentProps<typeof CommunityScreenView> & { allPosts?: Post[] };

const INK = "#212124";
const SUB = "#6B6F76";
const LINE = "#EEEFF1";
const RED = "#E30003";
const CHIPS = [["all", "전체"], ...Object.entries(CATEGORY_LABELS)] as [string, string][];

function Avatar({ uri }: { uri?: string | null }) {
  if (uri) return <Image source={{ uri }} style={s.avatar} />;
  return (
    <View style={[s.avatar, s.avatarEmpty]}>
      <Ionicons name="person" size={18} color="#B0B3BA" />
    </View>
  );
}

function FeedRow({ post, onPress }: { post: Post; onPress: () => void }) {
  const img = post.image_urls?.[0];
  return (
    <Press onPress={onPress} scaleTo={0.99} pressedBg="#F7F8F9" style={s.row}>
      <View style={s.head}>
        <Avatar uri={post.profile_image_url} />
        <View style={{ flex: 1 }}>
          <Text style={s.nick} numberOfLines={1}>{post.nickname}</Text>
          <Text style={s.meta} numberOfLines={1}>
            {getCategoryLabel(post.category) || "자유게시판"} · {timeAgo(post.created_at)}
          </Text>
        </View>
      </View>
      <View style={s.bodyRow}>
        <View style={{ flex: 1 }}>
          {post.title ? <Text style={s.title} numberOfLines={2}>{post.title}</Text> : null}
          {post.content ? <Text style={s.body} numberOfLines={2}>{post.content}</Text> : null}
        </View>
        {img ? <Image source={{ uri: img }} style={s.thumb} /> : null}
      </View>
      <View style={s.foot}>
        <Ionicons name="heart-outline" size={16} color={SUB} />
        <Text style={s.count}>{post.likesCount}</Text>
        <Ionicons name="chatbubble-outline" size={15} color={SUB} style={{ marginLeft: 10 }} />
        <Text style={s.count}>{post.commentsCount}</Text>
      </View>
    </Press>
  );
}

export default function CommunityScreenViewMix(p: Props) {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<"latest" | "hot">("latest");
  const [board, setBoard] = useState("all");
  const source = p.allPosts?.length ? p.allPosts : p.latestPosts;
  const data = useMemo(() => {
    const filtered = board === "all" ? source : source.filter((x) => x.category === board);
    return tab === "hot" ? selectHotPosts(filtered, 30) : filtered;
  }, [source, board, tab]);

  return (
    <View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16 }}>
        <View style={s.topRow}>
          <Text style={s.screen}>타비톡</Text>
          <Press onPress={p.onPressMyPosts} style={s.myBtn} accessibilityLabel="내 글" scaleTo={0.9}>
            <Ionicons name="person-circle-outline" size={26} color={INK} />
          </Press>
        </View>
        <View style={s.tabs}>
          {(["latest", "hot"] as const).map((k) => (
            <Press key={k} onPress={() => setTab(k)} style={[s.tab, tab === k && s.tabOn]}>
              <Text style={[s.tabText, tab === k && s.tabTextOn]}>{k === "latest" ? "최신" : "인기"}</Text>
            </Press>
          ))}
        </View>
      </View>
      <View style={{ height: 52 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
          {CHIPS.map(([k, label]) => {
            const on = board === k;
            return (
              <Press key={k} onPress={() => setBoard(k)} style={[s.chip, on && s.chipOn]}>
                <Text style={[s.chipText, on && s.chipTextOn]}>{label}</Text>
              </Press>
            );
          })}
        </ScrollView>
      </View>
      <FlatList
        ref={p.flatListRef}
        data={data}
        keyExtractor={(x) => String(x.id)}
        renderItem={({ item }) => <FeedRow post={item} onPress={() => p.onPressPost(item.id)} />}
        ItemSeparatorComponent={() => <View style={s.sep} />}
        contentContainerStyle={{ paddingBottom: 96 }}
        refreshControl={<RefreshControl refreshing={p.refreshing} onRefresh={p.onRefresh} colors={[RED]} />}
        ListEmptyComponent={<Text style={s.empty}>{p.loading ? "불러오는 중이에요" : "첫 글을 남겨보세요"}</Text>}
      />
      <View style={s.fabWrap} pointerEvents="box-none">
        <Press onPress={p.onPressWrite} style={s.fab} accessibilityLabel="글쓰기">
          <Ionicons name="add" size={22} color="#FFFFFF" />
          <Text style={s.fabText}>글쓰기</Text>
        </Press>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", height: 48 },
  screen: { fontSize: 22, lineHeight: 30, fontWeight: "700", color: INK, letterSpacing: -0.4 },
  myBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  tabs: { flexDirection: "row", gap: 20, borderBottomWidth: 1, borderBottomColor: LINE },
  tab: { height: 44, justifyContent: "center", borderBottomWidth: 2, borderBottomColor: "transparent", marginBottom: -1 },
  tabOn: { borderBottomColor: INK },
  tabText: { fontSize: 16, lineHeight: 22, fontWeight: "500", color: SUB },
  tabTextOn: { color: INK, fontWeight: "700" },
  chips: { gap: 6, paddingHorizontal: 16, alignItems: "center" },
  chip: { height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: "#DCDEE3", justifyContent: "center" },
  chipOn: { backgroundColor: INK, borderColor: INK },
  chipText: { fontSize: 14, lineHeight: 19, fontWeight: "500", color: INK },
  chipTextOn: { color: "#FFFFFF", fontWeight: "700" },
  row: { paddingHorizontal: 16, paddingVertical: 14, backgroundColor: "#FFFFFF" },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  avatarEmpty: { backgroundColor: "#F2F3F6", alignItems: "center", justifyContent: "center" },
  nick: { fontSize: 14, lineHeight: 19, fontWeight: "700", color: INK },
  meta: { fontSize: 12, lineHeight: 16, color: SUB },
  bodyRow: { flexDirection: "row", gap: 12, marginTop: 10 },
  title: { fontSize: 16, lineHeight: 23, fontWeight: "700", color: INK },
  body: { fontSize: 15, lineHeight: 22, color: "#4D5159", marginTop: 2 },
  thumb: { width: 72, height: 72, borderRadius: 8, backgroundColor: "#F2F3F6" },
  foot: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 10 },
  count: { fontSize: 13, lineHeight: 18, color: SUB },
  sep: { height: 1, backgroundColor: LINE, marginHorizontal: 16 },
  empty: { textAlign: "center", paddingVertical: 48, fontSize: 15, color: SUB },
  fabWrap: { position: "absolute", right: 16, bottom: 16 },
  fab: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 48,
    paddingHorizontal: 18,
    borderRadius: 24,
    backgroundColor: RED,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  fabText: { fontSize: 15, lineHeight: 21, fontWeight: "700", color: "#FFFFFF" },
});
