import React, { useMemo, useState } from "react";
import { FlatList, Image, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/Text";
import { Chip, Press, type } from "@/components/kit";
import { mix, t } from "@/components/mix";
import { corner, float, iconSize, ui } from "@/styles/foundation";
import { tones } from "@/styles/tones";
import type { Post } from "@/contexts/CommunityContext";
import { CATEGORY_LABELS, getCategoryLabel, selectHotPosts } from "./utils/postSelectors";
import { timeAgo } from "@/screens/home/components/sections/shared";
import CommunityScreenView from "./CommunityScreen.view";

// 타비톡 시안 C "믹스형"(당근 동네생활 참고) — docs/reference-apps-analysis.md.
// 사람이 먼저 보이는 피드: 아바타 · 닉네임 · 시간 → 제목 → 본문 → 사진 → 반응. 구분선으로만 나눔.
// 1차 Line 탭(최신/인기) + 2차 칩(게시판), 글쓰기는 오른쪽 아래 떠 있는 버튼.
type Props = React.ComponentProps<typeof CommunityScreenView> & { allPosts?: Post[] };

const CHIPS = [["all", "전체"], ...Object.entries(CATEGORY_LABELS)] as [string, string][];

function Avatar({ uri }: { uri?: string | null }) {
  if (uri) return <Image source={{ uri }} style={s.avatar} />;
  return (
    <View style={[s.avatar, s.avatarEmpty]}>
      <Ionicons name="person" size={iconSize.m} color={ui.sub} />
    </View>
  );
}

function FeedRow({ post, onPress, toss }: { post: Post; onPress: () => void; toss?: boolean }) {
  const img = post.image_urls?.[0];
  return (
    <Press onPress={onPress} scaleTo={0.99} pressedBg={ui.press} style={s.row}>
      <View style={s.head}>
        <Avatar uri={post.profile_image_url} />
        <View style={{ flex: 1 }}>
          <Text style={s.nick} numberOfLines={1}>{post.nickname}</Text>
          <Text style={t.sub} numberOfLines={1}>
            {getCategoryLabel(post.category) || "자유게시판"} · {timeAgo(post.created_at)}
          </Text>
        </View>
      </View>
      <View style={s.bodyRow}>
        <View style={{ flex: 1 }}>
          {post.title ? <Text style={t.name} numberOfLines={2}>{post.title}</Text> : null}
          {post.content ? <Text style={[t.body, { marginTop: 2 }]} numberOfLines={2}>{post.content}</Text> : null}
        </View>
        {img ? <Image source={{ uri: img }} style={s.thumb} /> : null}
      </View>
      <View style={s.foot}>
        <Ionicons name={toss && post.likesCount > 0 ? "heart" : "heart-outline"} size={iconSize.s} color={toss && post.likesCount > 0 ? tones.pink.fg : ui.sub} />
        <Text style={t.sub}>{post.likesCount}</Text>
        <Ionicons name={toss && post.commentsCount > 0 ? "chatbubble" : "chatbubble-outline"} size={iconSize.s} color={toss && post.commentsCount > 0 ? tones.blue.fg : ui.sub} style={{ marginLeft: 10 }} />
        <Text style={t.sub}>{post.commentsCount}</Text>
      </View>
    </Press>
  );
}

// 시안 D "토스 강하게": 큰 글자 탭, 구분선 대신 여백, 반응 아이콘에 색
export function CommunityScreenViewTossMix(p: Props) {
  return <Feed {...p} toss />;
}

export default function CommunityScreenViewMix(p: Props) {
  return <Feed {...p} />;
}

function Feed({ toss, ...p }: Props & { toss?: boolean }) {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<"latest" | "hot">("latest");
  const [board, setBoard] = useState("all");
  const source = p.allPosts?.length ? p.allPosts : p.latestPosts;
  const data = useMemo(() => {
    const filtered = board === "all" ? source : source.filter((x) => x.category === board);
    return tab === "hot" ? selectHotPosts(filtered, 30) : filtered;
  }, [source, board, tab]);

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: mix.gutter }}>
        <View style={s.topRow}>
          <Text style={t.title}>타비톡</Text>
          <Press onPress={p.onPressMyPosts} style={s.myBtn} accessibilityLabel="내 글" scaleTo={0.9}>
            <Ionicons name="person-circle-outline" size={iconSize.l} color={ui.ink} />
          </Press>
        </View>
        {toss ? (
          <View style={{ flexDirection: "row", gap: 16, paddingBottom: 4 }}>
            {(["latest", "hot"] as const).map((k) => (
              <Press key={k} onPress={() => setTab(k)} scaleTo={0.94}>
                <Text style={[type.t3, tab !== k && { color: ui.sub }]}>{k === "latest" ? "최신" : "인기"}</Text>
              </Press>
            ))}
          </View>
        ) : (
          <View style={s.tabs}>
            {(["latest", "hot"] as const).map((k) => (
              <Press key={k} onPress={() => setTab(k)} style={[s.tab, tab === k && s.tabOn]}>
                <Text style={[t.name, { color: tab === k ? ui.ink : ui.sub, fontWeight: tab === k ? "700" : "500" }]}>{k === "latest" ? "최신" : "인기"}</Text>
              </Press>
            ))}
          </View>
        )}
      </View>
      <View style={{ height: 52 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
          {CHIPS.map(([k, label]) => (
            <Chip key={k} label={label} on={board === k} onPress={() => setBoard(k)} />
          ))}
        </ScrollView>
      </View>
      <FlatList
        ref={p.flatListRef}
        data={data}
        keyExtractor={(x) => String(x.id)}
        renderItem={({ item }) =>
          <FeedRow post={item} toss={toss} onPress={() => p.onPressPost(item.id)} />
        }
        ItemSeparatorComponent={toss ? undefined : () => <View style={s.sep} />}
        contentContainerStyle={{ paddingBottom: 96 }}
        refreshControl={<RefreshControl refreshing={p.refreshing} onRefresh={p.onRefresh} colors={[ui.red]} />}
        ListEmptyComponent={<Text style={s.empty}>{p.loading ? "불러오는 중이에요" : "첫 글을 남겨보세요"}</Text>}
      />
      <View style={s.fabWrap} pointerEvents="box-none">
        <Press onPress={p.onPressWrite} style={s.fab} accessibilityLabel="글쓰기">
          <Ionicons name="add" size={iconSize.l} color="#FFFFFF" />
          <Text style={[t.name, { color: "#FFFFFF", fontWeight: "700" }]}>글쓰기</Text>
        </Press>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", height: 48 },
  myBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  tabs: { flexDirection: "row", gap: 20, borderBottomWidth: 1, borderBottomColor: ui.line },
  tab: { height: 44, justifyContent: "center", borderBottomWidth: 2, borderBottomColor: "transparent", marginBottom: -1 },
  tabOn: { borderBottomColor: ui.ink },
  chips: { gap: 8, paddingHorizontal: mix.gutter, alignItems: "center" },
  row: { paddingHorizontal: mix.gutter, paddingVertical: 14, backgroundColor: mix.bg },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatar: { width: 40, height: 40, borderRadius: corner.full },
  avatarEmpty: { backgroundColor: ui.tint, alignItems: "center", justifyContent: "center" },
  nick: { fontSize: t.sub.fontSize, lineHeight: t.sub.lineHeight, fontWeight: "600", color: ui.ink },
  bodyRow: { flexDirection: "row", gap: 12, marginTop: 10 },
  thumb: { width: 72, height: 72, borderRadius: corner.thumb, backgroundColor: ui.tint },
  foot: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 10 },
  sep: { height: 1, backgroundColor: ui.line, marginHorizontal: mix.gutter },
  empty: { ...t.body, textAlign: "center", paddingVertical: 48, color: ui.sub },
  fabWrap: { position: "absolute", right: mix.gutter, bottom: 16 },
  fab: { flexDirection: "row", alignItems: "center", gap: 4, height: 48, paddingHorizontal: 18, borderRadius: corner.full, backgroundColor: ui.red, ...float },
});
