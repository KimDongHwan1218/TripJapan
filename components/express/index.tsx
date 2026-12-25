import React, { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import { PlaceAsset, Press, Tip } from "@/components/kit";
import { CITY_META, getCityLabel, type TripCity } from "@/constants/cities";
import { artSize, corner, express, fine, iconSize, tabular, text, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";
import { colors } from "@/styles/colors";
import { photoUrl, imgSrc } from "@/utils/photoUrl";
import { realProfileImage } from "@/constants/profile";
import { isDrawableUri } from "@/utils/uploadedPhoto";

// 표현 층 부품(두 겹 시스템, docs/research/attraction.md, 시안 https://claude.ai/artifact/EpjtDekmEhhVNLuuVuYvmH).
// 사람·사진이 보이는 곳(홈 아래, 타비톡, 프로필)에만 쓴다. 정보 화면은 kit.
// 값은 foundation(express·text·corner) — 여기서 새 값을 정하지 않음. 움직임·진동 없음(사용자).

// 섹션 제목 = 이동 버튼. "더 보기" 같은 연회색 글자 대신 제목 자체를 누른다(2026-11-14 사용자)
export function LinkTitle({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    // 보이는 높이는 36(t3 28 + 위아래 4) — 섹션 제목이라 키우지 않고 누르는 범위만 넓힘(44 이상)
    <Press onPress={onPress} style={s.linkTitle} scaleTo={0.98} hitSlop={spacing.xs} accessibilityLabel={`${title} 더 보기`}>
      <Text style={text.t3} numberOfLines={1}>{title}</Text>
      <Ionicons name="chevron-forward" size={iconSize.m} color={ui.ink} />
    </Press>
  );
}

export function Avatar({ uri, size = express.avatar.m }: { uri?: string | null; size?: number }) {
  const box = { width: size, height: size, borderRadius: corner.full };
  uri = realProfileImage(uri);
  if (uri) return <Image source={imgSrc(uri)} style={[box, { backgroundColor: ui.tint }]} />;
  return (
    <View style={[box, s.avatarEmpty]}>
      <Ionicons name="person" size={size / 2} color={ui.sub} />
    </View>
  );
}

// 뱃지 = 다녀온 도시 스탬프. 도시 사진을 둥글게, 흰 테두리(색 테두리 없음, 사용자). 이름은 누를 때만(Tip)
export function badgeLabel(city: string, count: number) {
  return count > 0 ? `${getCityLabel(city)} ${count}번 다녀옴` : `${getCityLabel(city)} — 아직`;
}
export function StampBadge({ city, count = 1, size = express.stamp.s, interactive = false }: { city: string; count?: number; size?: number; interactive?: boolean }) {
  const [open, setOpen] = useState(false);
  const meta = CITY_META[city as TripCity];
  if (!meta) return null;
  const locked = count <= 0;
  const img = (
    <View style={[s.stamp, { width: size, height: size, borderWidth: size >= 40 ? 3 : 1.5 }, size >= 40 && s.stampLift]}>
      <Image source={meta.image} style={[StyleSheet.absoluteFill, locked && s.locked]} resizeMode="cover" />
      {locked ? <View style={[StyleSheet.absoluteFill, s.lockedVeil]} /> : null}
    </View>
  );
  if (!interactive) return img;
  return (
    <View style={{ alignItems: "center" }}>
      {open ? (
        <View style={[s.tipAt, { bottom: size + spacing.xs }]} pointerEvents="none">
          <Tip label={badgeLabel(city, count)} />
        </View>
      ) : null}
      {/* 이름 옆 뱃지는 18이라 손가락에 너무 작음 → 누르는 범위만 44 가까이로(모양은 그대로) */}
      <Pressable onPress={() => setOpen((o) => !o)} onLongPress={() => setOpen(true)} onPressOut={() => {}} hitSlop={size < 44 ? Math.ceil((44 - size) / 2) : undefined} accessibilityRole="button" accessibilityLabel={badgeLabel(city, count)}>
        {img}
      </Pressable>
    </View>
  );
}

// 가로로 넘기는 사진 카드(4:5) — 장소처럼 정보가 있는 사진. 사진이 없으면 카테고리 아이콘
// rating("★4.3 (128)")·badge("인기")는 데이터가 있을 때만 — 사용자 #284: 사진·이름만 있어 한눈에 고를 근거가 없었음
export function PhotoTile({ uri, category, title, sub, rating, badge, onPress }: { uri?: string | null; category?: string | null; title: string; sub?: string; rating?: string | null; badge?: string; onPress: () => void }) {
  // 사진 주소가 깨졌으면(더미 dummy.image 등) 빈 회색 칸 대신 아이콘 — 홈 타비 PICK이 큰 회색 상자만 보였음(2026-11-26)
  const [broken, setBroken] = useState(false);
  const line = [rating, sub].filter(Boolean);
  return (
    <Press onPress={onPress} outerStyle={{ width: express.tile.w }} style={{ gap: spacing.sm }} scaleTo={0.97} accessibilityLabel={title}>
      <View style={s.tileImg}>
        {photoUrl(uri) && !broken ? <Image source={imgSrc(photoUrl(uri)!)} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setBroken(true)} /> : <PlaceAsset category={category} size={artSize.grid} />}
        {badge ? (
          <View style={s.tileBadge}>
            <Text style={s.tileBadgeText}>{badge}</Text>
          </View>
        ) : null}
      </View>
      <View style={{ gap: spacing.xxs }}>
        <Text style={[text.t6, { fontWeight: text.t1.fontWeight, color: ui.ink }]} numberOfLines={2}>{title}</Text>
        {line.length ? (
          <Text style={[text.t7, tabular]} numberOfLines={1}>
            {rating ? <Text style={[text.t7, tabular, { fontWeight: text.t1.fontWeight, color: ui.ink }]}>{rating}</Text> : null}
            {rating && sub ? " · " : ""}
            {sub ?? ""}
          </Text>
        ) : null}
      </View>
    </Press>
  );
}

export function PhotoTileRow({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: ui.gutter, gap: express.gap }}>
      {children}
    </ScrollView>
  );
}

// 2열 표지 피드의 칸 — 사람이 올린 사진. 제목 2줄 + 글쓴이(아바타·닉네임·뱃지)
export type CoverItem = { key: string; uri: string; title: string; nickname?: string | null; avatar?: string | null; badge?: { city: string; count: number } | null; onPress: () => void };
function CoverCard({ item, width, ratio }: { item: CoverItem; width: number; ratio: number }) {
  return (
    <Press onPress={item.onPress} style={{ gap: spacing.sm }} scaleTo={0.98} accessibilityLabel={item.title}>
      <Image source={{ uri: item.uri }} style={{ width, height: Math.round(width * ratio), borderRadius: corner.control, backgroundColor: ui.tint }} resizeMode="cover" />
      {item.title ? <Text style={[text.t7, { color: ui.ink, fontWeight: text.t5.fontWeight }]} numberOfLines={2}>{item.title}</Text> : null}
      {item.nickname ? (
        <View style={s.byline}>
          <Avatar uri={item.avatar} size={express.avatar.s} />
          <Text style={[text.t8, { fontWeight: text.t6.fontWeight }]} numberOfLines={1}>{item.nickname}</Text>
          {item.badge ? <StampBadge city={item.badge.city} count={item.badge.count} /> : null}
        </View>
      ) : null}
    </Press>
  );
}

// 2열 메이슨리 — 높이를 번갈아(tall/short) 써서 벽돌처럼. 왼쪽부터 짧은 쪽 열에 채움
export function CoverGrid({ items }: { items: CoverItem[] }) {
  const { width: screen } = useWindowDimensions();
  const col = (screen - ui.gutter * 2 - express.gap) / 2;
  const cols: { item: CoverItem; ratio: number }[][] = [[], []];
  const h = [0, 0];
  items.forEach((item, i) => {
    const ratio = i % 3 === 1 ? express.cover.short : express.cover.tall;
    const c = h[0] <= h[1] ? 0 : 1;
    cols[c].push({ item, ratio });
    h[c] += ratio;
  });
  return (
    <View style={s.grid}>
      {cols.map((list, ci) => (
        <View key={ci} style={{ width: col, gap: spacing.md }}>
          {list.map(({ item, ratio }) => (
            <CoverCard key={item.key} item={item} width={col} ratio={ratio} />
          ))}
        </View>
      ))}
    </View>
  );
}

export type ExploreItem = { key: string; uri: string; onPress: () => void };

// 6장씩 한 덩어리로 자름 — 타비톡 사진 탭은 이 덩어리를 FlatList 한 줄로 그려서 화면에 보이는 것만 그림.
// 예전엔 격자 전체를 FlatList 머리(ListHeaderComponent)에 통째로 넣어 사진을 전부 한꺼번에 그리고,
// "더 보기"마다 격자 전체를 다시 그렸음(2026-12-02 코드 리뷰)
export function chunkExplore(items: ExploreItem[]): ExploreItem[][] {
  const blocks: ExploreItem[][] = [];
  for (let i = 0; i < items.length; i += 6) blocks.push(items.slice(i, i + 6));
  return blocks;
}

// 덩어리 하나: 큰 칸(2×2) 하나 + 작은 칸 둘(옆에 세로로) + 아래 작은 칸 셋. 큰 칸은 덩어리마다 왼쪽·오른쪽 번갈아(index 짝홀)
export const ExploreBlock = React.memo(function ExploreBlock({ items: b, index: bi }: { items: ExploreItem[]; index: number }) {
  const { width } = useWindowDimensions();
  const { cols, gap } = express.explore;
  const cell = (width - gap * (cols - 1)) / cols;
  const big = cell * 2 + gap;
  const tile = (it: ExploreItem | undefined, size: number, k: string) =>
    it ? (
      <Pressable key={it.key} onPress={it.onPress} accessibilityLabel="사진 글 보기" style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
        {/* 빈 uri = 기기 저장본에서 만료될 서명 주소를 뺀 자리(utils/uploadedPhoto stripSignedPhotos) → 회색 칸 */}
        {isDrawableUri(it.uri) ? (
          <Image source={{ uri: it.uri }} style={{ width: size, height: size, backgroundColor: ui.tint }} resizeMode="cover" />
        ) : (
          <View style={{ width: size, height: size, backgroundColor: ui.tint }} />
        )}
      </Pressable>
    ) : (
      <View key={k} style={{ width: size, height: size }} />
    );
  const pair = (
    <View style={{ gap }}>
      {tile(b[1], cell, `${bi}-1`)}
      {tile(b[2], cell, `${bi}-2`)}
    </View>
  );
  return (
    <View style={{ gap }}>
      <View style={{ flexDirection: "row", gap }}>
        {bi % 2 === 0 ? (
          <>
            {tile(b[0], big, `${bi}-0`)}
            {pair}
          </>
        ) : (
          <>
            {pair}
            {tile(b[0], big, `${bi}-0`)}
          </>
        )}
      </View>
      {b.length > 3 ? (
        <View style={{ flexDirection: "row", gap }}>
          {tile(b[3], cell, `${bi}-3`)}
          {tile(b[4], cell, `${bi}-4`)}
          {tile(b[5], cell, `${bi}-5`)}
        </View>
      ) : null}
    </View>
  );
});

// 사진만 격자(인스타 탐색식) — 아이디·제목·뱃지 없이 사진만. 구경하는 피드는 사진이 전부(docs/research/community-designs.md).
// 긴 목록은 chunkExplore + ExploreBlock을 FlatList로(타비톡 사진 탭). 이건 짧은 곳에서 한 번에 그릴 때용
export function ExploreGrid({ items }: { items: ExploreItem[] }) {
  const { gap } = express.explore;
  return (
    <View style={{ gap }}>
      {chunkExplore(items).map((b, bi) => (
        <ExploreBlock key={b[0].key} items={b} index={bi} />
      ))}
    </View>
  );
}

// 게시판 글 한 줄 — 커뮤니티 문법(디시·에브리타임·당근 동네생활 공통): 제목이 주인공.
// 제목 t6 굵게 / 미리보기 t7 한 줄 / 메타 t8 한 줄(닉네임·시간·댓글·좋아요), 사진은 오른쪽 작은 썸네일.
// 아바타·뱃지는 줄마다 붙이지 않음 — 정보형 커뮤니티에서 "누가"는 2순위(docs/research/community-designs.md, 2026-11-16 사용자)
export function PostRow({ title, body, meta, image, onPress }: { title?: string | null; body?: string | null; meta: string; image?: string | null; onPress: () => void }) {
  // 와이어프레임 v1 ⑦(2026-12-17): 제목 14/600 두 줄까지 · 4 · 미리보기 13 한 줄 · 4 · 메타 12/600 tabular(댓글·하트 숫자 폭 고정).
  // 제목이 한 줄 말줄임이면 질문 글은 무엇을 묻는지 안 보였음
  return (
    <Press onPress={onPress} scaleTo={0.99} pressedBg={ui.press} style={s.row} accessibilityLabel={title || body || meta}>
      <View style={s.rowText}>
        {title ? <Text style={[text.t6, s.rowTitle]} numberOfLines={2}>{title}</Text> : null}
        {body ? <Text style={text.t7} numberOfLines={1}>{body}</Text> : null}
        <Text style={[text.t8, tabular]} numberOfLines={1}>{meta}</Text>
      </View>
      {/* "" = 저장본에서 서명 주소를 뺀 사진 자리 → 회색 칸만(새 목록이 오면 채워짐) */}
      {image === "" ? <View style={s.rowThumb} /> : isDrawableUri(image) ? <Image source={imgSrc(image)} style={s.rowThumb} resizeMode="cover" /> : null}
    </Press>
  );
}

// 사진만 가로 한 줄(홈 맛보기) — 정사각, 글자 없음. 제목(LinkTitle)을 누르면 전체로
export function PhotoStrip({ items }: { items: ExploreItem[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: ui.gutter, gap: express.strip.gap }}>
      {items.map((it) => (
        <Pressable key={it.key} onPress={it.onPress} accessibilityLabel="사진 글 보기" style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
          {isDrawableUri(it.uri) ? <Image source={{ uri: it.uri }} style={s.stripImg} resizeMode="cover" /> : <View style={s.stripImg} />}
        </Pressable>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  linkTitle: { flexDirection: "row", alignItems: "center", gap: spacing.xxs, alignSelf: "flex-start", paddingHorizontal: ui.gutter, paddingVertical: spacing.xs },
  avatarEmpty: { backgroundColor: ui.tint, alignItems: "center", justifyContent: "center" },
  stamp: { borderRadius: corner.full, borderColor: ui.page, overflow: "hidden", backgroundColor: ui.tint },
  // 프로필 큰 뱃지의 들뜬 그림자 — float(0.15/8)보다 살짝 옅게 둔 값이라 그대로(사진 위가 아니라 흰 바탕 위)
  stampLift: { shadowColor: colors.shadow, shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  locked: { opacity: 0.45, filter: "grayscale(1)" },
  // 아직 안 간 도시 스탬프 위 연회색 막 — ui.tint(#F4F4F5)를 55%로. 반투명 토큰이 없어 값으로 둠
  lockedVeil: { backgroundColor: "rgba(244,244,245,0.55)" },
  tipAt: { position: "absolute", zIndex: 2, alignItems: "center", width: 200 },
  // 사진 왼쪽 위 딱지 — 흰 면 + 빨강 글자(사진 위라 대비를 위해 흰 면). 11은 딱지 전용(DESIGN.md)
  // 안쪽 여백 6·1은 11 글자 딱지 전용 크기라 spacing 단계(4·8)로 바꾸면 알약 모양이 달라져 그대로 둠
  tileBadge: { position: "absolute", top: spacing.sm, left: spacing.sm, paddingHorizontal: 6, paddingVertical: 1, borderRadius: corner.full, backgroundColor: colors.surface },
  tileBadgeText: { ...fine.note, fontWeight: text.t1.fontWeight, color: ui.red },
  tileImg: { width: express.tile.w, height: express.tile.h, borderRadius: corner.control, overflow: "hidden", backgroundColor: ui.tint, alignItems: "center", justifyContent: "center" },
  grid: { flexDirection: "row", gap: express.gap, paddingHorizontal: ui.gutter },
  byline: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: ui.gutter, paddingVertical: spacing.md, backgroundColor: ui.page, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ui.line },
  rowText: { flex: 1, gap: spacing.xs },
  rowTitle: { color: ui.ink, fontWeight: text.t5.fontWeight },
  rowThumb: { width: express.thumb, height: express.thumb, borderRadius: corner.small, backgroundColor: ui.tint },
  stripImg: { width: express.strip.size, height: express.strip.size, borderRadius: corner.small, backgroundColor: ui.tint },
});
