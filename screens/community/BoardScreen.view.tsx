import React, { useCallback } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import { BottomCTA, Button, SubTop } from "@/components/kit";
import { ExploreGrid } from "@/components/express";
import { mix, t } from "@/components/mix";
import type { Post } from "@/contexts/CommunityContext";
import { ui } from "@/styles/foundation";
import { FeedRow, WriteButton } from "./CommunityScreen.view";
import { eventDday, eventUntil } from "./hooks/useEventBoards";

// 게시판 한 곳의 글 목록 — 타비톡 메인과 같은 피드, 같은 글쓰기 버튼
// 정보 구조(ia-audit 게시판, 2026-12-03 오토파일럿 15회차): 진입점이 이제 이벤트 행뿐이라 사실상 '이벤트 화면'.
// 이벤트면 1순위가 참여 방법·마감·다른 참가작 → 위에 안내 + 마감 D-day, 아래 고정 [참여하기](떠 있는 연필 대신),
// 사진 필수 이벤트는 참가작을 글 줄이 아니라 사진 격자로(사진 이벤트가 글 목록으로 보였음).
type Props = {
  board: { key: string; label: string; notice?: string; event?: { description: string | null; endsAt: string | null; requireImage: boolean } };
  posts: Post[];
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  refreshing: boolean;
  onRefresh: () => void;
  onLoadMore: () => void;
  loadMoreFailed?: boolean;
  onRetryMore?: () => void;
  onPressPost: (postId: number) => void;
  onPressCreate: () => void;
  onGoBack: () => void;
};

const keyExtractor = (item: Post) => item.id.toString();

export default function BoardScreenView({ board, posts, loading, loadingMore, error, refreshing, onRefresh, onLoadMore, loadMoreFailed, onRetryMore, onPressPost, onPressCreate, onGoBack }: Props) {
  const renderItem = useCallback(({ item }: { item: Post }) => <FeedRow post={item} onPress={() => onPressPost(item.id)} />, [onPressPost]);
  const ev = board.event;
  const photoGrid = !!ev?.requireImage;
  // 사진 격자는 사진 있는 글만 그림 → 개수도 같은 기준(전엔 전체 글 수라 '참가작 5개'인데 3장만 보이던 것, 17회차)
  const entries = photoGrid ? posts.filter((post) => post.image_urls?.length) : posts;
  const dday = ev ? eventDday(ev.endsAt) : null;
  const until = ev ? eventUntil({ ends_at: ev.endsAt }) : null;
  // 마감이 지난 이벤트에도 [참여하기]가 살아 있었음(테스트 33차 의심점) → 같은 자리에 꺼진 '마감됐어요' 버튼.
  // 버튼을 아예 없애면 아래가 비어 이벤트가 끝났다는 걸 알 수 없어서 자리를 남김. 못 읽는 날짜(NaN)는 마감으로 보지 않음(eventDday와 같은 기준)
  const ended = !!ev?.endsAt && new Date(ev.endsAt).getTime() < Date.now();

  const header = ev ? (
    <View style={s.eventHead}>
      {dday ? (
        <View style={s.ddayRow}>
          <Text style={[t.name, { color: ui.red }]}>{dday}</Text>
          {until ? <Text style={t.sub}>{until} 참여할 수 있어요</Text> : null}
        </View>
      ) : null}
      {ev.description ? <Text style={[t.body, { color: ui.body }]}>{ev.description}</Text> : null}
      <Text style={[t.sub, { marginTop: 4 }]}>{entries.length ? `참가작 ${entries.length}${loadingMore ? "+" : ""}개` : "아직 참가작이 없어요. 첫 참가작이 되어 보세요"}</Text>
    </View>
  ) : board.notice ? (
    <Text style={s.notice}>{board.notice}</Text>
  ) : null;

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
          // 사진 이벤트는 격자 하나를 머리에 그리고 줄은 비움(격자가 사진을 한꺼번에 배치)
          data={photoGrid ? [] : posts}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 120 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[ui.red]} />}
          onEndReached={onLoadMore}
          onEndReachedThreshold={0.3}
          ListFooterComponent={
            loadingMore ? (
              <Spinner size="small" style={{ marginVertical: 16 }} />
            ) : loadMoreFailed ? (
              // 다음 쪽 실패를 말없이 끝내면 글이 더 없는 것처럼 보였음 → 한 줄 + 누르면 다시
              <Text style={[t.sub, s.moreRetry]} onPress={onRetryMore} accessibilityRole="button">
                더 불러오지 못했어요. 눌러서 다시 시도
              </Text>
            ) : null
          }
          ListHeaderComponent={
            <>
              {header}
              {photoGrid ? (
                <ExploreGrid
                  items={entries.map((post) => ({ key: String(post.id), uri: post.image_urls![0], onPress: () => onPressPost(post.id) }))}
                />
              ) : null}
            </>
          }
          ListEmptyComponent={photoGrid || ev ? null : <EmptyState icon="chatbubbles-outline" title="아직 글이 없어요" description="첫 글을 남겨 보세요" actionLabel="글쓰기" onAction={onPressCreate} />}
        />
      )}
      {ev ? (
        // 목록 오류면 참여 버튼을 숨김 — 마감 여부·참가작을 모르는 채로 글쓰기로 보내지 않고, 화면 가운데 '다시 시도' 하나만 남김
        error ? null : (
          <BottomCTA background={mix.bg}>
            <View style={{ flex: 1 }}>
              {ended ? (
                <Button label="마감됐어요" disabled />
              ) : (
                <Button label={photoGrid ? "사진 올리고 참여하기" : "참여하기"} onPress={onPressCreate} />
              )}
            </View>
          </BottomCTA>
        )
      ) : (
        <WriteButton onPress={onPressCreate} />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  notice: { ...t.body, color: ui.body, marginHorizontal: mix.gutter, marginBottom: 8, padding: 16, borderRadius: mix.radius, backgroundColor: ui.tint, overflow: "hidden" },
  eventHead: { marginHorizontal: mix.gutter, marginBottom: 12, padding: 16, borderRadius: mix.radius, backgroundColor: ui.tint, gap: 6 },
  ddayRow: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  moreRetry: { textAlign: "center", paddingVertical: 16 },
});
