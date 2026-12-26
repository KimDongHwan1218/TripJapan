import React from "react";
import { FlatList, StyleSheet, View } from "react-native";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import { BackButton } from "@/components/kit";
import { mix, t } from "@/components/mix";
import { SearchField } from "@/components/mix/SearchField";
import type { Post } from "@/contexts/CommunityContext";
import { ui } from "@/styles/foundation";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FeedRow } from "./CommunityScreen.view";

type Props = {
  query: string;
  onChangeQuery: (v: string) => void;
  posts: Post[];
  loading: boolean;
  failed: boolean;
  moreLoading?: boolean; // 다음 쪽 받는 중 — 목록 아래 작은 스피너
  onEndReached?: () => void;
  tooShort: boolean;
  onBack: () => void;
  onPressPost: (id: number) => void;
};

// 위: 뒤로 + 검색창 한 줄(검색 탭과 같은 SearchField), 아래: 게시판과 같은 글 줄(FeedRow)
export default function PostSearchView(p: Props) {
  const insets = useSafeAreaInsets();
  const message = p.tooShort
    ? "두 글자 이상 넣으면 제목·본문에서 찾아요"
    : p.failed
      ? "검색하지 못했어요. 잠시 뒤 다시 해 주세요"
      : p.loading
        ? null
        : "맞는 글이 없어요";

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      <View style={[s.top, { paddingTop: insets.top + 6 }]}>
        <BackButton onPress={p.onBack} />
        <SearchField value={p.query} onChangeText={p.onChangeQuery} placeholder="니루톡 글 찾기" autoFocus style={{ flex: 1 }} />
      </View>
      <FlatList
        data={p.tooShort ? [] : p.posts}
        keyExtractor={(x) => String(x.id)}
        renderItem={({ item }) => <FeedRow post={item} onPress={() => p.onPressPost(item.id)} showBoard />}
        ListHeaderComponent={p.loading ? <Spinner size="small" style={{ marginVertical: 16 }} /> : null}
        ListFooterComponent={p.moreLoading && !p.tooShort ? <Spinner size="small" style={{ marginVertical: 16 }} /> : null}
        onEndReached={p.onEndReached}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={message ? <Text style={s.empty}>{message}</Text> : null}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 48 }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: 4, paddingRight: mix.gutter, paddingBottom: 8 },
  empty: { ...t.body, textAlign: "center", paddingVertical: 48, color: ui.sub },
});
