import React, { useCallback, useMemo, useState } from "react";
import { View, FlatList, StyleSheet, RefreshControl } from "react-native";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import { Segment, SubTop } from "@/components/kit";
import { mix, t } from "@/components/mix";
import { ui } from "@/styles/foundation";
import type { Post } from "@/contexts/CommunityContext";
import { FeedRow } from "./CommunityScreen.view";

// 내가 쓴 글 — 정보 구조(2026-12-03, docs/research/ia-audit.md 내가 쓴 글).
// 예전: 옛 Header + 게시판 배지 카드(타비톡 목록과 다른 모양), 최신순뿐. 내 글에서 궁금한 건 "반응이 생긴 글"이라
// [최신순 | 반응 많은 순]을 두고, 줄 모양은 타비톡 피드(FeedRow)와 같게. 진입점은 내 정보 탭 '내가 쓴 글'.

type Props = {
  posts: Post[];
  loading: boolean;
  error: string | null;
  onPressPost: (postId: number) => void;
  onGoBack: () => void;
  onRefresh: () => void;
};

const keyExtractor = (item: Post) => item.id.toString();
const reaction = (p: Post) => (p.commentsCount ?? 0) * 2 + (p.likesCount ?? 0); // 댓글이 좋아요보다 "답할 일"이라 더 무겁게

export default function MyPostsView({ posts, loading, error, onPressPost, onGoBack, onRefresh }: Props) {
  const [sort, setSort] = useState(0);
  // 같은 renderItem 유지 → memo된 FeedRow가 정렬·새로고침 표시 때 다시 안 그려짐(12-25 코드 리뷰 3번)
  const renderItem = useCallback(({ item }: { item: Post }) => <FeedRow post={item} onPress={onPressPost} showBoard />, [onPressPost]);
  const data = useMemo(() => (sort === 0 ? posts : [...posts].sort((a, b) => reaction(b) - reaction(a))), [posts, sort]);

  return (
    <View style={s.screen}>
      <SubTop onBack={onGoBack} title="내 글" background={mix.bg} />
      {loading && posts.length === 0 ? (
        <View style={s.center}>
          <Spinner size="small" onRetry={onRefresh} />
        </View>
      ) : error && posts.length === 0 ? (
        // 보던 목록이 있으면 다시 받기 실패에도 목록을 그대로 — 글 상세에서 돌아와 새로 받다 실패하면 목록이 '불러오지 못했어요'로 바뀌었음(테스트 94차 의심점)
        <View style={s.center}>
          <EmptyState icon="alert-circle-outline" title="불러오지 못했어요" description={error} actionLabel="다시 시도" onAction={onRefresh} />
        </View>
      ) : (
        <FlatList
          data={data}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          contentContainerStyle={{ paddingBottom: 48 }}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={onRefresh} colors={[ui.red]} />}
          ListHeaderComponent={
            posts.length > 1 ? (
              <View style={s.seg}>
                <Segment items={["최신순", "반응 많은 순"]} index={sort} onChange={setSort} />
              </View>
            ) : null
          }
          ListEmptyComponent={<EmptyState icon="document-text-outline" title="아직 쓴 글이 없어요" description="니루톡에 여행 이야기를 남겨 보세요" />}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: mix.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  seg: { paddingHorizontal: mix.gutter, paddingTop: 8, paddingBottom: 8 },
});
