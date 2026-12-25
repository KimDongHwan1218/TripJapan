import React, { useCallback } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import { BottomCTA, Button, SectionBand, SubTop } from "@/components/kit";
import { ExploreGrid } from "@/components/express";
import { mix, t } from "@/components/mix";
import type { Post } from "@/contexts/CommunityContext";
import { corner, fine, rhythm, tabular, text, ui } from "@/styles/foundation";
import { colors } from "@/styles/colors";
import { spacing } from "@/styles/spacing";
import { formatCount } from "@/utils/format";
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

  // 국내 앱다움(korean-app-feel.md, 사용자 #284): 회색 상자 안에 D-day·설명·참가작 수를 다 넣던 것 →
  // 머리(빨강 D-day 딱지 + 마감일 / 설명)는 흰 바탕 그대로, 아래 8 회색 띠로 끊고 목록 머리 "참가작 1,234개"(배민·여기어때 이벤트식).
  // 참가작 수는 formatCount(쉼표·만) — 숫자만 굵게 보이게 한 줄 안에서 나눔
  const count = entries.length ? (
    <Text style={s.countRow}>
      참가작 <Text style={[s.countNum, tabular]}>{formatCount(entries.length)}{loadingMore ? "+" : ""}</Text>개
    </Text>
  ) : (
    <Text style={[t.sub, s.countRow]}>아직 참가작이 없어요. 첫 참가작이 되어 보세요</Text>
  );
  const header = ev ? (
    <>
      {dday || ev.description ? (
        <View style={s.eventHead}>
          {dday ? (
            <View style={s.ddayRow}>
              <View style={s.dday}>
                <Text style={[s.ddayText, tabular]}>{dday}</Text>
              </View>
              {until ? <Text style={t.sub}>{until} 참여할 수 있어요</Text> : null}
            </View>
          ) : null}
          {ev.description ? <Text style={[t.body, { color: ui.body }]}>{ev.description}</Text> : null}
        </View>
      ) : null}
      {dday || ev.description ? <SectionBand /> : null}
      {count}
    </>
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
              <Spinner size="small" style={{ marginVertical: spacing.lg }} />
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
  // 안내 상자: 안쪽 16 → 위아래 12·좌우 16, 글자 t7 — 목록 위 한 줄 안내가 글 한 줄보다 크게 보였음
  notice: { ...t.sub, color: ui.body, marginHorizontal: mix.gutter, marginBottom: spacing.sm, paddingVertical: spacing.md, paddingHorizontal: spacing.lg, borderRadius: corner.control, backgroundColor: ui.tint, overflow: "hidden" },
  eventHead: { paddingHorizontal: mix.gutter, paddingTop: spacing.xs, paddingBottom: rhythm.bandGap, gap: spacing.sm },
  ddayRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  // D-day 딱지 — 화면에 solid 하나(korean-app-feel.md 배지 규칙). 글자 11은 딱지만(DESIGN.md)
  dday: { paddingHorizontal: spacing.xs + spacing.xxs, paddingVertical: spacing.xxs, borderRadius: corner.small, backgroundColor: ui.red },
  ddayText: { ...fine.note, fontWeight: text.t1.fontWeight, color: colors.textInverse },
  countRow: { ...t.sub, color: ui.sub, paddingHorizontal: mix.gutter, paddingTop: spacing.md, paddingBottom: spacing.xs },
  countNum: { fontWeight: text.t1.fontWeight, color: ui.ink },
  moreRetry: { textAlign: "center", paddingVertical: spacing.lg },
});
