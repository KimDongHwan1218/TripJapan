import React, { useCallback, useMemo } from "react";
import { FlatList, Image, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import { Asset, Chip, IconBtn, Press, Top } from "@/components/kit";
import { mix, t } from "@/components/mix";
import { Avatar, ExploreBlock, chunkExplore, type ExploreItem } from "@/components/express";
import { imgSrc } from "@/utils/photoUrl";
import { isDrawableUri } from "@/utils/uploadedPhoto";
import { getCityLabel } from "@/constants/cities";
import type { Post } from "@/contexts/CommunityContext";
import { timeAgo } from "@/screens/home/components/sections/shared";
import { corner, express, fine, float, iconSize, rhythm, tabular, text, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";
import { radius } from "@/styles/radius";
import { tones } from "@/styles/tones";
import { colors } from "@/styles/colors";
import { BOARDS, getCategoryShort } from "./utils/postSelectors";
import { eventUntil, type EventBoard } from "./hooks/useEventBoards";
import { StripBannerSlot } from "@/components/StripBanner";
import { Button } from "@/components/kit"; // 따로·멀리 둔 줄 — 글 검색(#85)이 위 kit import 줄을 고쳐서 붙어 있으면 충돌

export { Avatar };

// 타비톡 — 표현 층(components/express). 탭 한 줄: 맨 앞 그림 아이콘(사진 피드, 인스타형) + 게시판 글자 탭(커뮤니티형).
// 2026-11-14 사용자: "전체" 탭과 사진/글 줄은 공간만 차지하고 구조도 별로 → 빼고 그 자리에 그림 아이콘 탭.
export type TalkTab = "photo" | (typeof BOARDS)[number]["key"];

type Props = {
  tab: TalkTab;
  onChangeTab: (tab: TalkTab) => void;
  posts: Post[];
  flatListRef: React.RefObject<FlatList<any> | null>;
  loading: boolean;
  error: string | null;
  loadingMore: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onLoadMore: () => void;
  loadMoreFailed?: boolean;
  onRetryMore?: () => void;
  onPressPost: (id: number) => void;
  onPressAuthor: (userId: number) => void;
  onPressBoard: (board: { key: string; label: string; notice?: string; event?: { description: string | null; endsAt: string | null; requireImage: boolean } }) => void;
  events: EventBoard[];
  onPressSearch: () => void;
  onPressWrite: () => void;
};

// 좋아요·댓글 수 국내 앱식(사용자 #284, korean-app-feel.md '숫자 표기'): 0~999 그대로, 1,000~9,999 쉼표, 1만 이상 "1.2만"(소수 한 자리, .0 버림).
// TODO: dense-cards의 utils/format.ts formatCount와 합칠 것(그 브랜치가 결재 대기라 파일이 겹치지 않게 여기 둠)
export function formatCount(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "0";
  if (n < 10000) return Math.floor(n).toLocaleString("en-US");
  const man = Math.floor(n / 1000) / 10; // 버림 — 12,999가 "1.3만"으로 부풀지 않게
  return `${man % 1 === 0 ? man.toFixed(0) : man.toFixed(1)}만`;
}

// '인기' 라벨 기준 — selectHotPosts 점수(좋아요×2 + 댓글)에서 조회수만 뺌. 목록마다 몇 개만 붙을 정도로
const HOT_SCORE = 20;

// 작은 연한 면 라벨(게시판·인기) — 11은 딱지 전용(DESIGN.md)
function Label({ text, hot }: { text: string; hot?: boolean }) {
  return (
    <View style={[s.label, hot && s.labelHot]}>
      <Text style={[s.labelText, hot && s.labelHotText]}>{text}</Text>
    </View>
  );
}

// 게시판 글 한 줄 — BoardScreen·내 글·글 검색에서도 같이 씀. showBoard: 여러 게시판 글이 섞인 목록(내 글·검색)에서 게시판 라벨
// 사용자 #284 "한 화면에 정보가 적다": 위아래 12 → 8, 줄 사이 4 → 2, 메타 한 줄에 라벨 + 아이콘 숫자(댓글 3 · ♡ 12 → 💬3 ♡12 식)
export function FeedRow({ post, onPress, showBoard }: { post: Post; onPress: () => void; showBoard?: boolean }) {
  const reviews = post.place_reviews ?? [];
  const avg = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : null;
  const img = post.trip ? reviews.find((r) => r.place_thumbnail_url)?.place_thumbnail_url : post.image_urls?.[0];
  const title = post.trip ? `${getCityLabel(post.trip.city)} 여행 후기` : post.title;
  const body = post.trip ? `장소 ${reviews.length}곳${avg !== null ? ` · ★ ${avg.toFixed(1)}` : ""}` : post.content;
  const hot = post.likesCount * 2 + post.commentsCount >= HOT_SCORE;
  const board = showBoard && post.category ? getCategoryShort(post.category) : "";
  return (
    <Press onPress={onPress} scaleTo={0.99} pressedBg={ui.press} style={s.row}>
      <View style={s.rowText}>
        {title ? <Text style={[text.t6, s.rowTitle]} numberOfLines={2}>{title}</Text> : null}
        {body ? <Text style={text.t7} numberOfLines={1}>{body}</Text> : null}
        <View style={s.meta}>
          {board ? <Label text={board} /> : null}
          {hot ? <Label text="인기" hot /> : null}
          <Text style={[text.t8, s.metaText]} numberOfLines={1}>{`${post.nickname ?? "사용자"} · ${timeAgo(post.created_at)}`}</Text>
          <View style={s.count} accessibilityLabel={`좋아요 ${post.likesCount}개`}>
            <Ionicons name="heart-outline" size={iconSize.s} color={ui.sub} />
            <Text style={[text.t8, tabular]}>{formatCount(post.likesCount)}</Text>
          </View>
          <View style={s.count} accessibilityLabel={`댓글 ${post.commentsCount}개`}>
            <Ionicons name="chatbubble-outline" size={iconSize.s} color={ui.sub} />
            <Text style={[text.t8, tabular]}>{formatCount(post.commentsCount)}</Text>
          </View>
        </View>
      </View>
      {/* "" = 기기 저장본에서 만료되는 서명 주소를 뺀 사진 자리(utils/uploadedPhoto stripSignedPhotos) → 회색 칸만, 새 목록이 오면 채워짐.
          예전엔 PostRow에만 있고 이 줄엔 없어서 저장본을 보여 주는 동안 썸네일이 사라졌다 나타났음(12-24 38개 합친 뒤 리뷰).
          방금 올린 path처럼 주소가 아닌 값은 깨진 그림 대신 안 그림 */}
      {img === "" ? <View style={s.thumb} testID="feed-thumb-empty" /> : isDrawableUri(img) ? <Image source={imgSrc(img)} style={s.thumb} resizeMode="cover" /> : null}
    </Press>
  );
}

// 와이어프레임 v1 ⑦: 오른쪽 아래 빨간 원 + (52). 게시판 소개 문구·"궁금한 게 있나요?" 배너가 하던 "쓰기로 이끌기"를 이 버튼 하나가 맡음
export function WriteButton({ onPress }: { onPress: () => void }) {
  return (
    <View style={s.fabWrap} pointerEvents="box-none">
      <Press onPress={onPress} style={s.fab} scaleTo={0.92} accessibilityLabel="글쓰기">
        <Ionicons name="add" size={iconSize.l} color={colors.textInverse} />
      </Press>
    </View>
  );
}

// 질문 먼저(시안 C, 2026-12-17 사용자 선택): 질문 → 후기 → 맛집 → 쇼핑 → 애니 → 자유 → 사진(아이콘) 순. 쓸모 있는 답이 있는 곳부터
const ORDER_C = ["question", "review", "food", "shopping", "info", "free"] as const;
// 와이어프레임 v1 ⑦: 밑줄 탭 → 알약 칩 한 줄(선택 = 잉크로 채움, kit Chip). 칸이 늘어도 가로로 넘김
function Tabs({ tab, onChange }: { tab: TalkTab; onChange: (t: TalkTab) => void }) {
  const boards = ORDER_C.map((k) => BOARDS.find((b) => b.key === k)!).filter(Boolean);
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabs}>
        {boards.map((b) => (
          <Chip key={b.key} label={b.short} on={tab === b.key} onPress={() => onChange(b.key)} />
        ))}
        {/* 사진 피드(ExploreGrid)는 여기서만 들어갈 수 있어 맨 끝 칩으로 남김 */}
        <Chip label="사진" on={tab === "photo"} onPress={() => onChange("photo")} />
      </ScrollView>
    </View>
  );
}

export default function CommunityScreenView(p: Props) {
  const photo = p.tab === "photo";

  // 사진 탭: 이벤트(열린 동안만) + 사진만 격자(인스타 탐색식, 아이디·제목·뱃지 없음 — 2026-11-15 사용자)
  // "궁금한 게 있나요?" 배너·"○○ 다녀온 사람들"은 뺌(와이어프레임 v1 ⑦) — 질문은 첫 칩 + 글쓰기 버튼, 도시 후기는 '후기' 칩에 있음.
  // 이벤트 게시판은 들어갈 곳이 여기뿐이라 남김
  const photoHeader = p.events.length ? (
    <View style={s.events}>
      {p.events.map((ev) => {
        const until = eventUntil(ev);
        return (
          <Press
            key={ev.key}
            onPress={() =>
              p.onPressBoard({
                key: ev.key,
                label: ev.title,
                notice: [ev.description, until ? `${until} 참여할 수 있어요.` : null].filter(Boolean).join("\n\n") || undefined,
                event: { description: ev.description, endsAt: ev.ends_at, requireImage: ev.require_image },
              })
            }
            style={s.event}
            accessibilityLabel={`${ev.title} 참여하기`}
          >
            <Asset icon="camera" color={tones.orange.fg} />
            <Text style={[t.name, { flex: 1 }]} numberOfLines={1}>{until ? `${ev.title} · ${until}` : ev.title}</Text>
            <Ionicons name="chevron-forward" size={iconSize.s} color={ui.sub} />
          </Press>
        );
      })}
    </View>
  ) : null;
  // 사진 탭은 6장 덩어리를 FlatList 한 줄씩 — 보이는 덩어리만 그림(예전엔 머리에 격자 통째, 2026-12-02 코드 리뷰)
  const { posts, onPressPost } = p;
  const photoBlocks = useMemo(
    () => (photo ? chunkExplore(posts.map((post) => ({ key: String(post.id), uri: post.image_urls![0], onPress: () => onPressPost(post.id) }))) : []),
    [photo, posts, onPressPost]
  );
  // 띠배너(사용자 #284) — 글이 다섯 개 이상이면 다섯 번째 글 뒤, 적으면 목록 끝(ListFooterComponent)에 한 번.
  // 예전엔 '마지막 글 뒤'를 행 안에서 index로 골라, 더 보기로 글이 늘면 띠가 다른 행으로 옮겨 가며 다시 만들어지고(쪽 번호 1로)
  // renderItem이 매 렌더 새 함수라 보이는 행이 전부 다시 그려졌음(12-24 38개 합친 뒤 리뷰 6)
  const stripInList = p.posts.length >= 5;
  const renderPost = useCallback(
    ({ item, index }: { item: Post; index: number }) => (
      <>
        <FeedRow post={item} onPress={() => onPressPost(item.id)} />
        {stripInList && index === 4 ? <StripBannerSlot placement="talk" style={s.strip} /> : null}
      </>
    ),
    [onPressPost, stripInList],
  );
  const renderBlock = useCallback(({ item, index }: { item: ExploreItem[]; index: number }) => <ExploreBlock items={item} index={index} />, []);

  // 서버 실패(잠든 서버·5xx)도 예전엔 "첫 글을 남겨보세요"로 보였음(2026-12-02 8회차) → 실패 문구 + 다시 시도
  const empty =
    p.error && !p.loading ? (
      <View style={{ alignItems: "center" }}>
        <Text style={s.empty}>글을 불러오지 못했어요</Text>
        <Button variant="line" label="다시 시도" onPress={p.onRefresh} />
      </View>
    ) : (
      <Text style={s.empty}>{p.loading ? "불러오는 중이에요" : photo ? "아직 사진이 없어요. 첫 사진을 올려보세요" : "첫 글을 남겨보세요"}</Text>
    );

  return (
    <View style={{ flex: 1, backgroundColor: mix.bg }}>
      {/* 와이어프레임 v1 ⑦: 다른 탭 첫 화면과 같은 Top(로고 + 오른쪽 아이콘 하나). 내 프로필은 내 정보 탭에서 들어감 */}
      <Top background={mix.bg} right={<IconBtn icon="search-outline" label="글 검색" onPress={p.onPressSearch} />} />
      <Tabs tab={p.tab} onChange={p.onChangeTab} />
      <FlatList<any>
        ref={p.flatListRef}
        data={photo ? photoBlocks : p.posts}
        keyExtractor={photo ? (b: ExploreItem[]) => b[0].key : (x: Post) => String(x.id)}
        renderItem={photo ? renderBlock : renderPost}
        ItemSeparatorComponent={photo ? PhotoGap : null}
        ListHeaderComponent={photo ? photoHeader : null}
        ListEmptyComponent={photo && p.posts.length ? null : empty}
        ListFooterComponent={
          <>
          {!photo && !stripInList && p.posts.length > 0 ? <StripBannerSlot placement="talk" style={s.strip} /> : null}
          {p.loadingMore ? (
            <Spinner size="small" style={s.more} />
          ) : p.loadMoreFailed ? (
            // 다음 쪽 실패를 말없이 끝내면 글이 더 없는 것처럼 보였음(게시판과 같은 처리, 55회차)
            <Text style={[t.sub, s.moreRetry]} onPress={p.onRetryMore} accessibilityRole="button">
              더 불러오지 못했어요. 눌러서 다시 시도
            </Text>
          ) : null}
          </>
        }
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        onEndReached={p.onLoadMore}
        onEndReachedThreshold={0.4}
        refreshControl={<RefreshControl refreshing={p.refreshing} onRefresh={p.onRefresh} colors={[ui.red]} />}
      />
      <WriteButton onPress={p.onPressWrite} />
    </View>
  );
}

const s = StyleSheet.create({
  // 칩 줄 위아래 8, 목록까지 8(와이어프레임 v1 ⑦)
  tabs: { gap: spacing.sm, paddingHorizontal: mix.gutter, paddingVertical: spacing.sm },
  list: { paddingTop: spacing.sm, paddingBottom: rhythm.chapter + express.fab },
  strip: { marginVertical: spacing.md }, // 띠배너 위아래 — 글 줄 사이 간격보다 조금 넓게
  // 글 줄(FeedRow) — 위아래 8(전 12), 글자 줄 사이 2(전 4). 썸네일은 64 정사각 그대로(글자 세 줄 높이와 맞음)
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: mix.gutter, paddingVertical: spacing.sm, backgroundColor: ui.page, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ui.line },
  rowText: { flex: 1, gap: spacing.xxs },
  rowTitle: { color: ui.ink, fontWeight: text.t5.fontWeight },
  thumb: { width: express.thumb, height: express.thumb, borderRadius: corner.small, backgroundColor: ui.tint },
  meta: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  metaText: { flexShrink: 1, marginRight: spacing.xxs },
  count: { flexDirection: "row", alignItems: "center", gap: spacing.xxs },
  label: { paddingHorizontal: spacing.xs + spacing.xxs, paddingVertical: 1, borderRadius: radius.xs, backgroundColor: ui.tint },
  labelText: { ...fine.note, fontWeight: text.t1.fontWeight, color: ui.body }, // 11/700 라벨 — 손 숫자 대신 fine.note + t1 굵기(토큰 래칫)
  labelHot: { backgroundColor: ui.redWeak },
  labelHotText: { color: ui.red },
  more: { marginVertical: spacing.lg },
  moreRetry: { textAlign: "center", paddingVertical: spacing.lg },
  events: { paddingVertical: spacing.md, gap: spacing.md },
  event: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginHorizontal: mix.gutter, paddingVertical: spacing.xs },
  empty: { ...t.body, textAlign: "center", paddingVertical: rhythm.block, color: ui.sub },
  fabWrap: { position: "absolute", right: mix.gutter, bottom: spacing.lg },
  fab: { width: express.fab, height: express.fab, borderRadius: corner.full, backgroundColor: ui.red, alignItems: "center", justifyContent: "center", ...float },
});

// 사진 덩어리 사이 간격(덩어리 안 간격과 같게)
function PhotoGap() {
  return <View style={{ height: express.explore.gap }} />;
}
