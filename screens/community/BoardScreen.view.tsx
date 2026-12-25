import React, { useCallback } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import Skeleton from "@/components/ui/Skeleton";
import EmptyState from "@/components/ui/EmptyState";
import { BottomCTA, Button, Press, SubTop } from "@/components/kit";
import { ExploreGrid } from "@/components/express";
import { mix, t } from "@/components/mix";
import type { Post } from "@/contexts/CommunityContext";
import { spacing } from "@/styles";
import { corner, express, medium, rhythm, tabular, text, ui } from "@/styles/foundation";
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
const SKELETON_ROWS = 6;

// 2026-12-25 디자인 깎기: 첫 불러오기가 화면 가운데 점 세 개뿐이라 빈 게시판처럼 보였음 → 글 줄(FeedRow) 모양 스켈레톤.
// 이벤트 머리 상자의 손 숫자(16·12·6·4)와 목록 아래 120을 토큰으로, D-day·참가작 수는 자릿수 고정(tabular),
// 이벤트 안내는 스크린리더가 "마감까지 N일"로 읽게, 더 불러오기 실패 줄은 44 높이 버튼으로.
function ListSkeleton() {
  return (
    <View accessibilityLabel="불러오는 중" testID="board-skeleton">
      {Array.from({ length: SKELETON_ROWS }, (_, i) => (
        <View key={i} style={s.skRow}>
          <View style={s.skText}>
            <Skeleton width="70%" height={text.t6.fontSize} />
            <Skeleton width="90%" height={text.t7.fontSize} />
            <Skeleton width="40%" height={text.t8.fontSize} />
          </View>
          <Skeleton width={express.thumb} height={express.thumb} radius={corner.small} />
        </View>
      ))}
    </View>
  );
}

// "D-5" → "마감까지 5일", "오늘 마감"은 그대로
const ddayLabel = (dday: string) => (dday.startsWith("D-") ? `마감까지 ${dday.slice(2)}일` : dday);

export default function BoardScreenView({ board, posts, loading, loadingMore, error, refreshing, onRefresh, onLoadMore, loadMoreFailed, onRetryMore, onPressPost, onPressCreate, onGoBack }: Props) {
  const renderItem = useCallback(({ item }: { item: Post }) => <FeedRow post={item} onPress={() => onPressPost(item.id)} />, [onPressPost]);
  const ev = board.event;
  const photoGrid = !!ev?.requireImage;
  // 사진 격자는 사진 있는 글만 그림 → 개수도 같은 기준(전엔 전체 글 수라 '참가작 5개'인데 3장만 보이던 것, 17회차)
  const entries = photoGrid ? posts.filter((post) => post.image_urls?.length) : posts;
  const dday = ev ? eventDday(ev.endsAt) : null;
  const until = ev ? eventUntil({ ends_at: ev.endsAt }) : null;

  const header = ev ? (
    <View style={s.eventHead}>
      {dday ? (
        <View style={s.ddayRow} accessible accessibilityLabel={until ? `${ddayLabel(dday)}, ${until} 참여할 수 있어요` : ddayLabel(dday)}>
          <Text style={[t.name, tabular, s.dday]}>{dday}</Text>
          {until ? <Text style={t.sub}>{until} 참여할 수 있어요</Text> : null}
        </View>
      ) : null}
      {ev.description ? <Text style={t.body}>{ev.description}</Text> : null}
      {/* 첫 불러오기 중엔 개수 줄을 숨김 — 0개로 세어 "아직 참가작이 없어요"가 잠깐 보였다 바뀌었음 */}
      {loading && posts.length === 0 ? null : (
        <Text style={[t.sub, entries.length ? [tabular, medium] : null, s.entries]}>{entries.length ? `참가작 ${entries.length}${loadingMore ? "+" : ""}개` : "아직 참가작이 없어요. 첫 참가작이 되어 보세요"}</Text>
      )}
    </View>
  ) : board.notice ? (
    <Text style={s.notice}>{board.notice}</Text>
  ) : null;

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <SubTop onBack={onGoBack} title={board.label} background={mix.bg} />
      {error ? (
        <View style={s.center}>
          <EmptyState icon="cloud-offline-outline" title="불러오지 못했어요" description={error} actionLabel="다시 시도" onAction={onRefresh} />
        </View>
      ) : loading && posts.length === 0 ? (
        // 사진 이벤트는 격자라 줄 모양 스켈레톤이 오히려 다른 화면처럼 보임 → 점 세 개(8초 뒤 다시 불러오기) 그대로
        photoGrid ? (
          <View style={s.center}>
            <Spinner onRetry={onRefresh} />
          </View>
        ) : (
          <View style={s.skWrap}>
            {header}
            <ListSkeleton />
          </View>
        )
      ) : (
        <FlatList
          // 사진 이벤트는 격자 하나를 머리에 그리고 줄은 비움(격자가 사진을 한꺼번에 배치)
          data={photoGrid ? [] : posts}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={s.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[ui.red]} />}
          onEndReached={onLoadMore}
          onEndReachedThreshold={0.3}
          ListFooterComponent={
            loadingMore ? (
              <Spinner size="small" style={s.moreSpin} />
            ) : loadMoreFailed ? (
              // 다음 쪽 실패를 말없이 끝내면 글이 더 없는 것처럼 보였음 → 한 줄 + 누르면 다시
              <Press onPress={onRetryMore} accessibilityLabel="더 불러오지 못했어요. 다시 시도" style={s.moreRetry}>
                <Text style={t.sub}>더 불러오지 못했어요. 눌러서 다시 시도</Text>
              </Press>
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
        <BottomCTA background={mix.bg}>
          <View style={{ flex: 1 }}>
            <Button label={photoGrid ? "사진 올리고 참여하기" : "참여하기"} onPress={onPressCreate} />
          </View>
        </BottomCTA>
      ) : (
        <WriteButton onPress={onPressCreate} />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  // 글쓰기 원(52)이나 아래 고정 [참여하기]에 마지막 글이 가리지 않게 — 타비톡 메인 목록과 같은 값
  list: { paddingTop: spacing.sm, paddingBottom: rhythm.chapter + express.fab },
  skWrap: { flex: 1, paddingTop: spacing.sm },
  notice: { ...t.body, marginHorizontal: mix.gutter, marginBottom: spacing.sm, padding: spacing.lg, borderRadius: mix.radius, backgroundColor: ui.tint, overflow: "hidden" },
  eventHead: { marginHorizontal: mix.gutter, marginBottom: spacing.md, padding: spacing.lg, borderRadius: mix.radius, backgroundColor: ui.tint, gap: spacing.xs },
  ddayRow: { flexDirection: "row", alignItems: "baseline", gap: spacing.sm },
  dday: { color: ui.red },
  entries: { marginTop: spacing.xs },
  moreSpin: { marginVertical: spacing.lg },
  moreRetry: { minHeight: spacing.xxxl, alignItems: "center", justifyContent: "center", paddingVertical: spacing.md },
  skRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: mix.gutter, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ui.line },
  skText: { flex: 1, gap: spacing.xs },
});
