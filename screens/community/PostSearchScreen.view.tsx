import React from "react";
import { FlatList, StyleSheet, View } from "react-native";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import Skeleton from "@/components/ui/Skeleton";
import EmptyState from "@/components/ui/EmptyState";
import { BackButton } from "@/components/kit";
import { mix } from "@/components/mix";
import { SearchField } from "@/components/mix/SearchField";
import type { Post } from "@/contexts/CommunityContext";
import { spacing } from "@/styles";
import { corner, express, medium, rhythm, tabular, text, ui } from "@/styles/foundation";
import { formatCount } from "@/utils/format";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FeedRow } from "./CommunityScreen.view";

type Props = {
  query: string;
  onChangeQuery: (v: string) => void;
  posts: Post[];
  loading: boolean;
  failed: boolean;
  tooShort: boolean;
  /** 받은 글이 한 번에 받는 수(30)를 꽉 채웠으면 "30+"로 — 실제로는 더 있을 수 있어서 */
  capped?: boolean;
  onBack: () => void;
  onPressPost: (id: number) => void;
  /** 실패 안내의 '다시 시도' — 없으면 버튼을 그리지 않음 */
  onRetry?: () => void;
};

const SKELETON_ROWS = 5;

// 위: 뒤로 + 검색창 한 줄(검색 탭과 같은 SearchField), 아래: 게시판과 같은 글 줄(FeedRow)
// 2026-12-25 디자인 깎기: 안내가 전부 목록 맨 위 회색 글자 한 줄이라 "검색 전 / 결과 없음 / 실패"가 같은 모양이었고
// 첫 검색 중엔 점 세 개만 떠서 빈 화면처럼 보였음 → 상태마다 EmptyState(가운데, 아이콘·제목·한 줄, 실패만 '다시 시도'),
// 첫 검색은 글 줄 모양 스켈레톤, 결과 위엔 국내 앱 목록 머리처럼 "검색 결과 N" 한 줄.
export default function PostSearchView(p: Props) {
  const insets = useSafeAreaInsets();
  const term = p.query.trim();
  const list = p.tooShort ? [] : p.posts;
  const firstLoad = p.loading && list.length === 0; // 결과 없이 받는 중 → 스켈레톤, 결과가 있으면 위에 작은 점만

  const empty = p.tooShort ? (
    <EmptyState icon="search-outline" title="어떤 글을 찾을까요?" description="두 글자 이상 넣으면 제목·본문에서 찾아요" />
  ) : firstLoad ? (
    <View accessibilityLabel="불러오는 중">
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
  ) : p.failed ? (
    <EmptyState
      icon="cloud-offline-outline"
      title="검색하지 못했어요"
      description="잠시 뒤 다시 해 주세요"
      actionLabel={p.onRetry ? "다시 시도" : undefined}
      onAction={p.onRetry}
    />
  ) : (
    <EmptyState icon="document-text-outline" title={`'${term}' 글이 없어요`} description="다른 낱말로 찾아 보세요" />
  );

  const head =
    list.length > 0 ? (
      <View style={s.head}>
        <Text style={s.count} accessibilityLabel={`검색 결과 ${list.length}${p.capped ? "개 이상" : "개"}`}>
          검색 결과 <Text style={s.countNum}>{`${formatCount(list.length)}${p.capped ? "+" : ""}`}</Text>
        </Text>
        {p.loading ? <Spinner size="small" /> : null}
      </View>
    ) : null;

  return (
    <View style={s.screen}>
      <View style={[s.top, { paddingTop: insets.top + spacing.sm }]}>
        <BackButton onPress={p.onBack} />
        <SearchField value={p.query} onChangeText={p.onChangeQuery} placeholder="니루톡 글 찾기" autoFocus style={s.field} />
      </View>
      <FlatList
        data={list}
        keyExtractor={(x) => String(x.id)}
        renderItem={({ item }) => <FeedRow post={item} onPress={() => p.onPressPost(item.id)} showBoard />}
        ListHeaderComponent={head}
        ListEmptyComponent={empty}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[s.list, list.length === 0 && !firstLoad && s.listEmpty]}
      />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: mix.bg },
  top: { flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingRight: mix.gutter, paddingBottom: spacing.sm },
  field: { flex: 1 },
  list: { paddingBottom: spacing.xxxl },
  listEmpty: { flexGrow: 1 }, // 안내가 위에 붙지 않고 화면 가운데에 오게
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: mix.gutter,
    paddingTop: rhythm.inner,
    paddingBottom: spacing.xs,
  },
  count: { ...text.t7, color: ui.sub },
  countNum: { ...text.t7, ...tabular, ...medium, color: ui.ink }, // 숫자만 잉크로 세움(내 글 화면과 같은 머리 줄)
  // 스켈레톤은 FeedRow와 같은 틀(좌우 gutter, 위아래 sm, 오른쪽 64 사진)이라 결과가 와도 자리가 안 튐
  skRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: mix.gutter, paddingVertical: spacing.sm },
  skText: { flex: 1, gap: spacing.sm },
});
