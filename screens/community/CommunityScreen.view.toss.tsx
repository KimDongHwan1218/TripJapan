import React from "react";
import { RefreshControl, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Asset, Card, FadeUp, IconBtn, kit, ListHeader, ListRow, MoreRow, Page, Top } from "@/components/kit";
import { tones, BOARD_TONE } from "@/styles/tones";
import type { Post } from "@/contexts/CommunityContext";
import { CATEGORY_LABELS, getCategoryLabel } from "./utils/postSelectors";
import { timeAgo } from "@/screens/home/components/sections/shared";
import CommunityScreenView from "./CommunityScreen.view";

// 타비톡 "토스형": 인기 글 → 최신 글 → 게시판 → 내 글. 가로로 넘기던 카드를 세로 목록으로.
type Props = React.ComponentProps<typeof CommunityScreenView>;

const BOARD_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  free: "chatbubbles",
  review: "trail-sign",
  question: "help-circle",
  food: "restaurant",
  info: "star",
  shopping: "bag-handle",
};

const postSub = (p: Post) =>
  `${getCategoryLabel(p.category) || "자유게시판"} · ${timeAgo(p.created_at)}${p.commentsCount ? ` · 댓글 ${p.commentsCount}` : ""}`;

export default function CommunityScreenViewToss(p: Props) {
  return (
    <View style={{ flex: 1, backgroundColor: kit.bg }}>
      <Top right={<IconBtn icon="create-outline" label="글쓰기" onPress={p.onPressWrite} />} />
      <Page refreshControl={<RefreshControl refreshing={p.refreshing} onRefresh={p.onRefresh} tintColor={kit.text3} colors={[kit.red]} />}>
        {p.hotPosts.length > 0 && (
          <FadeUp index={0}>
            <Card>
              <ListHeader title="인기 글" />
              {p.hotPosts.slice(0, 3).map((post) => (
                <ListRow key={post.id} title={post.title || post.content} sub={postSub(post)} onPress={() => p.onPressPost(post.id)} />
              ))}
              <MoreRow label="더 보기" onPress={p.onPressHotPosts} />
            </Card>
          </FadeUp>
        )}
        <FadeUp index={1}>
          <Card>
            <ListHeader title="최신 글" />
            {p.latestPosts.slice(0, 5).map((post) => (
              <ListRow key={post.id} title={post.title || post.content} sub={postSub(post)} onPress={() => p.onPressPost(post.id)} />
            ))}
            <MoreRow label="더 보기" onPress={p.onPressAllPosts} />
          </Card>
        </FadeUp>
        <FadeUp index={2}>
          <Card>
            {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
              <ListRow
                key={key}
                left={<Asset icon={BOARD_ICON[key] ?? "chatbubbles"} color={tones[BOARD_TONE[key] ?? "yellow"].fg} />}
                title={label}
                arrow
                onPress={() => p.onPressBoard({ key, label })}
              />
            ))}
          </Card>
        </FadeUp>
        <FadeUp index={3}>
          <Card>
            <ListRow left={<Asset icon="person" />} title="내 글" arrow onPress={p.onPressMyPosts} />
          </Card>
        </FadeUp>
      </Page>
    </View>
  );
}
