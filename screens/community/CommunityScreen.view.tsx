import React, { useMemo, useState } from "react";
import { FlatList, Image, RefreshControl, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import { kit, Press, Top, type } from "@/components/kit";
import { mix, t } from "@/components/mix";
import { getCityLabel } from "@/constants/cities";
import type { Post } from "@/contexts/CommunityContext";
import { timeAgo } from "@/screens/home/components/sections/shared";
import { corner, float, iconSize, ui } from "@/styles/foundation";
import { BOARDS, getCategoryLabel, selectHotPosts } from "./utils/postSelectors";
import { eventUntil, type EventBoard } from "./hooks/useEventBoards";
import { Asset } from "@/components/kit";
import { tones } from "@/styles/tones";

// 타비톡 — 앱과 같은 헤더(tabi + 톡), 게시판은 여섯 개가 한 줄에 보이는 글자 버튼.
// 누르면 그 게시판 화면으로 감. 피드는 사람이 먼저 보이고, 구분선 없이 여백으로 나눔.
type Props = {
  allPosts: Post[];
  flatListRef: React.RefObject<FlatList<Post> | null>;
  loading: boolean;
  refreshing: boolean;
  userAvatar: string | null;
  onRefresh: () => void;
  onScroll: (offset: number) => void;
  onPressPost: (id: number) => void;
  onPressBoard: (board: { key: string; label: string; notice?: string }) => void;
  events: EventBoard[];
  onPressMyPosts: () => void;
  onPressWrite: () => void;
};

export function Avatar({ uri, size = 40 }: { uri?: string | null; size?: number }) {
  const box = { width: size, height: size, borderRadius: corner.full };
  if (uri) return <Image source={{ uri }} style={[box, { backgroundColor: ui.tint }]} />;
  return (
    <View style={[box, s.avatarEmpty]}>
      <Ionicons name="person" size={size / 2} color={ui.sub} />
    </View>
  );
}

export function FeedRow({ post, onPress }: { post: Post; onPress: () => void }) {
  const reviews = post.place_reviews ?? [];
  const avg = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : null;
  const img = post.trip ? reviews.find((r) => r.place_thumbnail_url)?.place_thumbnail_url : post.image_urls?.[0];
  const title = post.trip ? `${getCityLabel(post.trip.city)} 여행 후기` : post.title;
  const body = post.trip ? `장소 ${reviews.length}곳${avg !== null ? ` · ★ ${avg.toFixed(1)}` : ""}` : post.content;
  return (
    <Press onPress={onPress} scaleTo={0.99} pressedBg={ui.press} style={s.row}>
      <View style={s.head}>
        <Avatar uri={post.profile_image_url} />
        <View style={{ flex: 1 }}>
          <Text style={s.nick} numberOfLines={1}>{post.nickname ?? "사용자"}</Text>
          <Text style={t.sub} numberOfLines={1}>
            {getCategoryLabel(post.category) || "자유게시판"} · {timeAgo(post.created_at)}
          </Text>
        </View>
      </View>
      <View style={s.bodyRow}>
        <View style={{ flex: 1 }}>
          {title ? <Text style={t.name} numberOfLines={2}>{title}</Text> : null}
          {body ? <Text style={[t.body, { marginTop: 2 }]} numberOfLines={2}>{body}</Text> : null}
        </View>
        {img ? <Image source={{ uri: img }} style={s.thumb} /> : null}
      </View>
      <View style={s.foot}>
        <Ionicons name="heart-outline" size={iconSize.s} color={ui.sub} />
        <Text style={t.sub}>{post.likesCount}</Text>
        <Ionicons name="chatbubble-outline" size={iconSize.s} color={ui.sub} style={{ marginLeft: 10 }} />
        <Text style={t.sub}>{post.commentsCount}</Text>
      </View>
    </Press>
  );
}

export function WriteButton({ onPress }: { onPress: () => void }) {
  return (
    <View style={s.fabWrap} pointerEvents="box-none">
      <Press onPress={onPress} style={s.fab} scaleTo={0.92} accessibilityLabel="글쓰기">
        <Ionicons name="pencil-outline" size={iconSize.m} color={ui.red} />
      </Press>
    </View>
  );
}

export default function CommunityScreenView(p: Props) {
  const [tab, setTab] = useState<"latest" | "hot">("latest");
  const data = useMemo(() => (tab === "hot" ? selectHotPosts(p.allPosts, 30) : p.allPosts), [p.allPosts, tab]);

  const header = (
    <View>
      <View style={s.boards}>
        {BOARDS.map((b) => (
          <Press key={b.key} onPress={() => p.onPressBoard({ key: b.key, label: b.label })} outerStyle={{ flex: 1 }} style={s.board} accessibilityLabel={b.label}>
            <Text style={s.boardText}>{b.short}</Text>
          </Press>
        ))}
      </View>
      {/* 관리자가 연 이벤트 게시판(사진 자랑 등) — 열린 동안만 보임 */}
      {p.events.map((ev) => {
        const until = eventUntil(ev);
        return (
          <Press
            key={ev.key}
            onPress={() => p.onPressBoard({ key: ev.key, label: ev.title, notice: [ev.description, until ? `${until} 참여할 수 있어요.` : null].filter(Boolean).join("\n\n") || undefined })}
            style={s.event}
            accessibilityLabel={`${ev.title} 참여하기`}
          >
            <Asset icon="camera" color={tones.orange.fg} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={t.name} numberOfLines={1}>{ev.title}</Text>
              <Text style={t.sub} numberOfLines={1}>{until ? `${until} · 참여하기` : "참여하기"}</Text>
            </View>
            <Ionicons name="chevron-forward" size={iconSize.s} color={ui.sub} />
          </Press>
        );
      })}
      <View style={s.tabs}>
        {(["latest", "hot"] as const).map((k) => (
          <Press key={k} onPress={() => setTab(k)} scaleTo={0.94}>
            <Text style={[type.t3, tab !== k && { color: ui.sub }]}>{k === "latest" ? "최신" : "인기"}</Text>
          </Press>
        ))}
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <Top
        background={mix.bg}
        suffix="톡"
        right={
          <Press onPress={p.onPressMyPosts} scaleTo={0.9} style={s.me} accessibilityLabel="내가 쓴 글">
            <Avatar uri={p.userAvatar} size={32} />
          </Press>
        }
      />
      <FlatList
        ref={p.flatListRef}
        data={data}
        keyExtractor={(x) => String(x.id)}
        renderItem={({ item }) => <FeedRow post={item} onPress={() => p.onPressPost(item.id)} />}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingBottom: 96 }}
        showsVerticalScrollIndicator={false}
        onScroll={(e) => p.onScroll(e.nativeEvent.contentOffset.y)}
        scrollEventThrottle={200}
        refreshControl={<RefreshControl refreshing={p.refreshing} onRefresh={p.onRefresh} colors={[ui.red]} />}
        ListEmptyComponent={<Text style={s.empty}>{p.loading ? "불러오는 중이에요" : "첫 글을 남겨보세요"}</Text>}
      />
      <WriteButton onPress={p.onPressWrite} />
    </View>
  );
}

const s = StyleSheet.create({
  me: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  boards: { flexDirection: "row", paddingHorizontal: 12 },
  event: { flexDirection: "row", alignItems: "center", gap: 14, marginHorizontal: mix.gutter, marginTop: 12, paddingVertical: 12 },
  board: { height: 44, alignItems: "center", justifyContent: "center" },
  boardText: { ...t.body, color: ui.ink, fontWeight: "600" },
  tabs: { flexDirection: "row", gap: 16, paddingHorizontal: kit.gutter, paddingTop: 20, paddingBottom: 4 },
  row: { paddingHorizontal: mix.gutter, paddingVertical: 14, backgroundColor: mix.bg },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatarEmpty: { backgroundColor: ui.tint, alignItems: "center", justifyContent: "center" },
  nick: { ...t.sub, fontWeight: "600", color: ui.ink },
  bodyRow: { flexDirection: "row", gap: 12, marginTop: 10 },
  thumb: { width: 72, height: 72, borderRadius: corner.thumb, backgroundColor: ui.tint },
  foot: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 10 },
  empty: { ...t.body, textAlign: "center", paddingVertical: 48, color: ui.sub },
  fabWrap: { position: "absolute", right: mix.gutter, bottom: 16 },
  fab: { width: 48, height: 48, borderRadius: corner.full, backgroundColor: ui.page, alignItems: "center", justifyContent: "center", ...float },
});
