import React, { useMemo, useState } from "react";
import { View, FlatList, StyleSheet, RefreshControl } from "react-native";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import { Chip, SubTop } from "@/components/kit";
import { mix } from "@/components/mix";
import { spacing } from "@/styles";
import { medium, rhythm, tabular, text, ui } from "@/styles/foundation";
import { formatCount } from "@/utils/format";
import type { Post } from "@/contexts/CommunityContext";
import { FeedRow } from "./CommunityScreen.view";

// 내가 쓴 글 — 정보 구조(2026-12-03, docs/research/ia-audit.md 내가 쓴 글).
// 예전: 옛 Header + 게시판 배지 카드(타비톡 목록과 다른 모양), 최신순뿐. 내 글에서 궁금한 건 "반응이 생긴 글"이라
// [최신순 | 반응 많은 순]을 두고, 줄 모양은 타비톡 피드(FeedRow)와 같게. 진입점은 내 정보 탭 '내가 쓴 글'.
// 2026-12-25 디자인 깎기: 정렬이 회색 판 Segment(44)라 목록 위를 크게 차지하고 몇 개 썼는지 안 보였음 →
// 국내 앱 목록 머리처럼 왼쪽 "전체 N" + 오른쪽 작은 칩 두 개(한 줄 28). 빈 목록은 가운데에, 비었을 땐 바로 글쓰기로.

type Props = {
  posts: Post[];
  loading: boolean;
  error: string | null;
  onPressPost: (postId: number) => void;
  onGoBack: () => void;
  onRefresh: () => void;
  /** 빈 목록에서 '글 쓰기' — 없으면 버튼을 그리지 않음 */
  onWrite?: () => void;
};

const keyExtractor = (item: Post) => item.id.toString();
const reaction = (p: Post) => (p.commentsCount ?? 0) * 2 + (p.likesCount ?? 0); // 댓글이 좋아요보다 "답할 일"이라 더 무겁게
const SORTS = ["최신순", "반응 많은 순"] as const;

export default function MyPostsView({ posts, loading, error, onPressPost, onGoBack, onRefresh, onWrite }: Props) {
  const [sort, setSort] = useState(0);
  const data = useMemo(() => (sort === 0 ? posts : [...posts].sort((a, b) => reaction(b) - reaction(a))), [posts, sort]);

  return (
    <View style={s.screen}>
      <SubTop onBack={onGoBack} title="내 글" background={mix.bg} />
      {loading && posts.length === 0 ? (
        <View style={s.center}>
          <Spinner size="small" onRetry={onRefresh} />
        </View>
      ) : error ? (
        <View style={s.center}>
          <EmptyState icon="alert-circle-outline" title="불러오지 못했어요" description={error} actionLabel="다시 시도" onAction={onRefresh} />
        </View>
      ) : (
        <FlatList
          data={data}
          keyExtractor={keyExtractor}
          renderItem={({ item }) => <FeedRow post={item} onPress={() => onPressPost(item.id)} showBoard />}
          contentContainerStyle={[s.list, data.length === 0 && s.listEmpty]}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={onRefresh} colors={[ui.red]} />}
          ListHeaderComponent={
            posts.length > 0 ? (
              <View style={s.head}>
                <Text style={s.count} accessibilityLabel={`전체 글 ${posts.length}개`}>
                  전체 <Text style={s.countNum}>{formatCount(posts.length)}</Text>
                </Text>
                {posts.length > 1 ? (
                  <View style={s.sorts}>
                    {SORTS.map((label, i) => (
                      <Chip key={label} label={label} size="s" on={sort === i} onPress={() => setSort(i)} />
                    ))}
                  </View>
                ) : null}
              </View>
            ) : null
          }
          ListEmptyComponent={
            <EmptyState
              icon="document-text-outline"
              title="아직 쓴 글이 없어요"
              description="니루톡에 여행 이야기를 남겨 보세요"
              actionLabel={onWrite ? "글 쓰기" : undefined}
              onAction={onWrite}
            />
          }
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: mix.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  list: { paddingBottom: spacing.xxxl },
  listEmpty: { flexGrow: 1 }, // 빈 안내가 위에 붙지 않고 화면 가운데에 오게
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: mix.gutter,
    paddingTop: rhythm.inner,
    paddingBottom: spacing.xs,
  },
  count: { ...text.t7, color: ui.sub },
  countNum: { ...text.t7, ...tabular, ...medium, color: ui.ink }, // 숫자만 잉크로 세움(굵기는 토큰 medium)
  sorts: { flexDirection: "row", gap: spacing.sm },
});
