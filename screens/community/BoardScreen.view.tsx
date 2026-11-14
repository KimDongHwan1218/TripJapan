import React, { useCallback } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import { SubTop } from "@/components/kit";
import { mix, t } from "@/components/mix";
import type { Post } from "@/contexts/CommunityContext";
import { ui } from "@/styles/foundation";
import { FeedRow, WriteButton } from "./CommunityScreen.view";

// 게시판 한 곳의 글 목록 — 타비톡 메인과 같은 피드, 같은 글쓰기 버튼
type Props = {
  board: { key: string; label: string; notice?: string };
  posts: Post[];
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  refreshing: boolean;
  onRefresh: () => void;
  onLoadMore: () => void;
  onPressPost: (postId: number) => void;
  onPressCreate: () => void;
  onGoBack: () => void;
};

const keyExtractor = (item: Post) => item.id.toString();

export default function BoardScreenView({ board, posts, loading, loadingMore, error, refreshing, onRefresh, onLoadMore, onPressPost, onPressCreate, onGoBack }: Props) {
  const renderItem = useCallback(({ item }: { item: Post }) => <FeedRow post={item} onPress={() => onPressPost(item.id)} />, [onPressPost]);

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <SubTop onBack={onGoBack} title={board.label} background={mix.bg} />
      {error ? (
        <View style={s.center}>
          <EmptyState icon="alert-circle-outline" title="불러오지 못했어요" description={error} actionLabel="다시 시도" onAction={onRefresh} />
        </View>
      ) : loading && posts.length === 0 ? (
        <View style={s.center}>
          <Spinner onRetry={onRefresh} />
        </View>
      ) : (
        <FlatList
          data={posts}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 96 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[ui.red]} />}
          onEndReached={onLoadMore}
          onEndReachedThreshold={0.3}
          ListFooterComponent={loadingMore ? <Spinner size="small" style={{ marginVertical: 16 }} /> : null}
          ListHeaderComponent={board.notice ? <Text style={s.notice}>{board.notice}</Text> : null}
          ListEmptyComponent={<Text style={s.empty}>아직 글이 없어요. 첫 글을 남겨보세요</Text>}
        />
      )}
      <WriteButton onPress={onPressCreate} />
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { ...t.body, textAlign: "center", paddingVertical: 48, color: ui.sub },
  notice: { ...t.body, color: ui.body, marginHorizontal: mix.gutter, marginBottom: 8, padding: 16, borderRadius: mix.radius, backgroundColor: ui.tint, overflow: "hidden" },
});
