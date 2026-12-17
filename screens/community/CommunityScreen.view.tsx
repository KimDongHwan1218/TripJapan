import React, { useCallback, useMemo } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import { Asset, IconBtn, Press, Top } from "@/components/kit";
import { mix, t } from "@/components/mix";
import { Avatar, ExploreBlock, chunkExplore, PostRow, type ExploreItem } from "@/components/express";
import { getCityLabel } from "@/constants/cities";
import type { Post } from "@/contexts/CommunityContext";
import { timeAgo } from "@/screens/home/components/sections/shared";
import { corner, express, float, iconSize, text, ui } from "@/styles/foundation";
import { tones } from "@/styles/tones";
import { BOARDS, getCategoryLabel } from "./utils/postSelectors";
import { eventUntil, type EventBoard } from "./hooks/useEventBoards";
import { Button } from "@/components/kit"; // 따로·멀리 둔 줄 — 글 검색(#85)이 위 kit import 줄을 고쳐서 붙어 있으면 충돌

export { Avatar };

// 타비톡 — 표현 층(components/express). 탭 한 줄: 맨 앞 그림 아이콘(사진 피드, 인스타형) + 게시판 글자 탭(커뮤니티형).
// 2026-11-14 사용자: "전체" 탭과 사진/글 줄은 공간만 차지하고 구조도 별로 → 빼고 그 자리에 그림 아이콘 탭.
export type TalkTab = "photo" | (typeof BOARDS)[number]["key"];

type Props = {
  tab: TalkTab;
  onChangeTab: (tab: TalkTab) => void;
  posts: Post[];
  flatListRef: React.RefObject<FlatList<any> | null>;
  loading: boolean;
  error: string | null;
  loadingMore: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onLoadMore: () => void;
  onPressPost: (id: number) => void;
  onPressAuthor: (userId: number) => void;
  onPressBoard: (board: { key: string; label: string; notice?: string; event?: { description: string | null; endsAt: string | null; requireImage: boolean } }) => void;
  events: EventBoard[];
  onPressMe: () => void;
  onPressSearch: () => void;
  onPressWrite: () => void;
  tripCity: string | null;
  cityReviews: Post[];
  onPressAsk: () => void;
};

// 게시판 글 한 줄 — BoardScreen·내 글 등에서도 같이 씀
export function FeedRow({ post, onPress, onPressAuthor }: { post: Post; onPress: () => void; onPressAuthor?: (userId: number) => void }) {
  const reviews = post.place_reviews ?? [];
  const avg = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : null;
  const img = post.trip ? reviews.find((r) => r.place_thumbnail_url)?.place_thumbnail_url : post.image_urls?.[0];
  const title = post.trip ? `${getCityLabel(post.trip.city)} 여행 후기` : post.title;
  const body = post.trip ? `장소 ${reviews.length}곳${avg !== null ? ` · ★ ${avg.toFixed(1)}` : ""}` : post.content;
  return (
    <PostRow
      title={title}
      body={body}
      meta={[post.nickname ?? "사용자", timeAgo(post.created_at), `댓글 ${post.commentsCount}`, `좋아요 ${post.likesCount}`].join(" · ")}
      image={img}
      onPress={onPress}
    />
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

// 질문 먼저(시안 C, 2026-12-17 사용자 선택): 질문 → 후기 → 맛집 → 쇼핑 → 애니 → 자유 → 사진(아이콘) 순. 쓸모 있는 답이 있는 곳부터
const ORDER_C = ["question", "review", "food", "shopping", "info", "free"] as const;
function Tabs({ tab, onChange }: { tab: TalkTab; onChange: (t: TalkTab) => void }) {
  const boards = ORDER_C.map((k) => BOARDS.find((b) => b.key === k)!).filter(Boolean);
  return (
    <View style={s.tabs}>
      {boards.map((b) => {
        const on = tab === b.key;
        return (
          <Press key={b.key} onPress={() => onChange(b.key)} outerStyle={{ flex: 1 }} style={[s.tab, on && s.tabOn]} accessibilityLabel={b.label}>
            <Text style={[text.t6, { color: on ? ui.ink : ui.sub, fontWeight: on ? "700" : "500" }]}>{b.short}</Text>
          </Press>
        );
      })}
      <Press onPress={() => onChange("photo")} outerStyle={{ flex: 1 }} style={[s.tab, tab === "photo" && s.tabOn]} accessibilityLabel="사진">
        <Ionicons name={tab === "photo" ? "image" : "image-outline"} size={iconSize.l} color={tab === "photo" ? ui.ink : ui.sub} />
      </Press>
    </View>
  );
}

export default function CommunityScreenView(p: Props) {
  const photo = p.tab === "photo";

  // 사진 탭: 이벤트(열린 동안만) + 사진만 격자(인스타 탐색식, 아이디·제목·뱃지 없음 — 2026-11-15 사용자)
  // A 여행 중심(2026-12-03 사용자 #50): 들어온 사람의 1순위는 "내가 갈 도시의 생생한 정보", 2순위 "묻기" — 맥락 없는 사진 격자는 그 아래
  const photoHeader = (
    <View style={{ paddingTop: 12, gap: 12 }}>
      <Press onPress={p.onPressAsk} style={s.event} accessibilityLabel="질문하기">
        <Asset icon="help-circle" color={tones.blue.fg} />
        <View style={{ flex: 1 }}>
          <Text style={t.name} numberOfLines={1}>{p.tripCity ? `${p.tripCity} 여행, 궁금한 게 있나요?` : "여행 준비, 궁금한 게 있나요?"}</Text>
          <Text style={t.sub} numberOfLines={1}>다녀온 사람들이 답해 줘요</Text>
        </View>
        <Ionicons name="chevron-forward" size={iconSize.s} color={ui.sub} />
      </Press>
      {p.cityReviews.length ? (
        <View>
          <Text style={[text.t5, { fontWeight: "700", paddingHorizontal: mix.gutter, paddingTop: 12 }]}>{p.tripCity} 다녀온 사람들</Text>
          {p.cityReviews.map((post) => <FeedRow key={post.id} post={post} onPress={() => p.onPressPost(post.id)} />)}
        </View>
      ) : null}
      {p.events.map((ev) => {
        const until = eventUntil(ev);
        return (
          <Press
            key={ev.key}
            onPress={() =>
              p.onPressBoard({
                key: ev.key,
                label: ev.title,
                notice: [ev.description, until ? `${until} 참여할 수 있어요.` : null].filter(Boolean).join("\n\n") || undefined,
                event: { description: ev.description, endsAt: ev.ends_at, requireImage: ev.require_image },
              })
            }
            style={s.event}
            accessibilityLabel={`${ev.title} 참여하기`}
          >
            <Asset icon="camera" color={tones.orange.fg} />
            <Text style={[t.name, { flex: 1 }]} numberOfLines={1}>{until ? `${ev.title} · ${until}` : ev.title}</Text>
            <Ionicons name="chevron-forward" size={iconSize.s} color={ui.sub} />
          </Press>
        );
      })}
    </View>
  );
  // 사진 탭은 6장 덩어리를 FlatList 한 줄씩 — 보이는 덩어리만 그림(예전엔 머리에 격자 통째, 2026-12-02 코드 리뷰)
  const { posts, onPressPost } = p;
  const photoBlocks = useMemo(
    () => (photo ? chunkExplore(posts.map((post) => ({ key: String(post.id), uri: post.image_urls![0], onPress: () => onPressPost(post.id) }))) : []),
    [photo, posts, onPressPost]
  );
  const renderBlock = useCallback(({ item, index }: { item: ExploreItem[]; index: number }) => <ExploreBlock items={item} index={index} />, []);

  // 서버 실패(잠든 서버·5xx)도 예전엔 "첫 글을 남겨보세요"로 보였음(2026-12-02 8회차) → 실패 문구 + 다시 시도
  const empty =
    p.error && !p.loading ? (
      <View style={{ alignItems: "center" }}>
        <Text style={s.empty}>글을 불러오지 못했어요</Text>
        <Button variant="line" label="다시 시도" onPress={p.onRefresh} />
      </View>
    ) : (
      <Text style={s.empty}>{p.loading ? "불러오는 중이에요" : photo ? "아직 사진이 없어요. 첫 사진을 올려보세요" : "첫 글을 남겨보세요"}</Text>
    );

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <Top
        background={mix.bg}
        suffix="톡"
        right={
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <IconBtn icon="search" label="글 검색" onPress={p.onPressSearch} />
            {/* 프로필 사진 대신 선 아이콘(2026-12-03 사용자 #82: 타비톡 화면에 프로필 이미지를 띄우지 않기) */}
            <IconBtn icon="person-circle-outline" label="내 프로필" onPress={p.onPressMe} />
          </View>
        }
      />
      <Tabs tab={p.tab} onChange={p.onChangeTab} />
      <FlatList<any>
        ref={p.flatListRef}
        data={photo ? photoBlocks : p.posts}
        keyExtractor={photo ? (b: ExploreItem[]) => b[0].key : (x: Post) => String(x.id)}
        renderItem={photo ? renderBlock : ({ item }: { item: Post }) => <FeedRow post={item} onPress={() => p.onPressPost(item.id)} onPressAuthor={p.onPressAuthor} />}
        ItemSeparatorComponent={photo ? PhotoGap : null}
        ListHeaderComponent={photo ? photoHeader : null}
        ListEmptyComponent={photo && p.posts.length ? null : empty}
        ListFooterComponent={p.loadingMore ? <Spinner size="small" style={{ marginVertical: 16 }} /> : null}
        contentContainerStyle={{ paddingBottom: 96 }}
        showsVerticalScrollIndicator={false}
        onEndReached={p.onLoadMore}
        onEndReachedThreshold={0.4}
        refreshControl={<RefreshControl refreshing={p.refreshing} onRefresh={p.onRefresh} colors={[ui.red]} />}
      />
      <WriteButton onPress={p.onPressWrite} />
    </View>
  );
}

const s = StyleSheet.create({
  tabs: { flexDirection: "row", paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: ui.line },
  tab: { height: 48, alignItems: "center", justifyContent: "center", borderBottomWidth: 2, borderBottomColor: "transparent" },
  tabOn: { borderBottomColor: ui.ink },
  event: { flexDirection: "row", alignItems: "center", gap: 14, marginHorizontal: mix.gutter, paddingVertical: 4 },
  empty: { ...t.body, textAlign: "center", paddingVertical: 48, color: ui.sub },
  fabWrap: { position: "absolute", right: mix.gutter, bottom: 16 },
  fab: { width: 48, height: 48, borderRadius: corner.full, backgroundColor: ui.page, alignItems: "center", justifyContent: "center", ...float },
});

// 사진 덩어리 사이 간격(덩어리 안 간격과 같게)
function PhotoGap() {
  return <View style={{ height: express.explore.gap }} />;
}
