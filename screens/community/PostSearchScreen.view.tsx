import React from "react";
import { FlatList, StyleSheet, View } from "react-native";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import { BackButton } from "@/components/kit";
import { mix } from "@/components/mix";
import { SearchField } from "@/components/mix/SearchField";
import type { Post } from "@/contexts/CommunityContext";
import { tabular, text, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";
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
  /** 한 번에 받는 수(30)를 꽉 채워 왔으면 더 있을 수 있음 → 개수 뒤에 + */
  capped?: boolean;
  onBack: () => void;
  onPressPost: (id: number) => void;
};

// 위: 뒤로 + 검색창 한 줄(검색 탭과 같은 SearchField), 아래: 게시판과 같은 글 줄(FeedRow)
// 2026-12-24(사용자 #284 국내 앱다움, talk-write-dense): 결과 위에 "글 12개" 한 줄(배민·당근 검색 결과처럼 숫자 먼저),
// 결과 없음은 "'검색어' 검색 결과가 없어요" + 회색 안내 두 줄, 여백 손 숫자 → spacing 토큰.
export default function PostSearchView(p: Props) {
  const insets = useSafeAreaInsets();
  const term = p.query.trim();
  const noResult = !p.tooShort && !p.failed && !p.loading;
  const message = p.tooShort
    ? "두 글자 이상 넣으면 제목·본문에서 찾아요"
    : p.failed
      ? "검색하지 못했어요. 잠시 뒤 다시 해 주세요"
      : p.loading
        ? null
        : `'${term}' 검색 결과가 없어요`;

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <View style={[s.top, { paddingTop: insets.top + spacing.xs }]}>
        <BackButton onPress={p.onBack} />
        <SearchField value={p.query} onChangeText={p.onChangeQuery} placeholder="제목·내용으로 글 찾기" autoFocus style={{ flex: 1 }} />
      </View>
      <FlatList
        data={p.tooShort ? [] : p.posts}
        keyExtractor={(x) => String(x.id)}
        renderItem={({ item }) => <FeedRow post={item} onPress={() => p.onPressPost(item.id)} showBoard />}
        ListHeaderComponent={
          p.loading ? (
            <Spinner size="small" style={s.spinner} />
          ) : !p.tooShort && p.posts.length > 0 ? (
            <Text style={[text.t8, tabular, s.count]}>{`글 ${formatCount(p.posts.length)}개${p.capped ? "+" : ""}`}</Text>
          ) : null
        }
        ListEmptyComponent={
          message ? (
            <View style={s.empty}>
              <Text style={[text.t6, noResult ? s.emptyTitle : s.emptyPlain]}>{message}</Text>
              {noResult ? <Text style={[text.t7, s.emptyPlain]}>다른 검색어로 찾아 보세요</Text> : null}
            </View>
          ) : null
        }
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.list}
      />
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingRight: mix.gutter, paddingBottom: spacing.sm },
  list: { paddingBottom: spacing.xxxl },
  spinner: { marginVertical: spacing.lg },
  count: { paddingHorizontal: mix.gutter, paddingTop: spacing.xs, paddingBottom: spacing.sm },
  empty: { alignItems: "center", gap: spacing.xs, paddingVertical: spacing.xxxl, paddingHorizontal: mix.gutter },
  emptyTitle: { textAlign: "center", color: ui.ink, fontWeight: text.t5.fontWeight },
  emptyPlain: { textAlign: "center", color: ui.sub },
});
