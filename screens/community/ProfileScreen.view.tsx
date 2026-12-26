import React from "react";
import { Image, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import { Press, SubTop, Top } from "@/components/kit";
import { Avatar, StampBadge } from "@/components/express";
import { CITY_META, getCityLabel } from "@/constants/cities";
import { corner, express, iconSize, text, ui } from "@/styles/foundation";
import { radius } from "@/styles/radius";
import { spacing } from "@/styles/spacing";

// 프로필(표현 층) — 나와 남 공용. 다녀온 도시 + 도시 스탬프 모음(못 간 곳은 흑백) + 올린 사진.
// 시안 https://claude.ai/artifact/EpjtDekmEhhVNLuuVuYvmH "프로필". 뱃지 이름은 누를 때만(StampBadge interactive).
export type ProfileData = {
  nickname: string | null;
  profile_image_url: string | null;
  post_count: number;
  badges: { city: string; count: number }[];
};

type Props = {
  profile: ProfileData | null;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  photos: { id: number; uri: string }[];
  photosFailed?: boolean;
  onBack: () => void;
  // 내 정보 '프로필형'(정보 구조 B) 첫 화면일 때: 뒤로 대신 오른쪽 위 톱니(설정), 프로필 편집 줄
  onSettings?: () => void;
  onPressPhoto: (postId: number) => void;
};

export default function ProfileView(p: Props) {
  const { width } = useWindowDimensions();
  const cell = (width - ui.gutter * 2 - 6) / 3;
  // 불러오는 중·실패에도 뒤로 버튼(서버가 잠들면 30~60초 걸림). 실패를 그냥 그리면 "여행자 · 다녀온 도시가 없어요 · 글 0"이
  // 사실처럼 보였음(2026-12-02 오토파일럿 8회차)
  if (!p.profile && (p.loading || p.failed)) {
    return (
      <View style={s.screen}>
        {/* 내 정보 첫 화면(onSettings)은 탭 루트라 뒤로 버튼 대신 빈 위 칸 */}
        {p.onSettings ? <Top background={ui.page} /> : <SubTop onBack={p.onBack} background={ui.page} />}
        {p.loading ? (
          <View style={s.center}>
            <Spinner />
          </View>
        ) : (
          <EmptyState title="프로필을 불러오지 못했어요" description="잠시 후 다시 시도해주세요." actionLabel="다시 시도" onAction={p.onRetry} />
        )}
      </View>
    );
  }
  const visited = p.profile?.badges ?? [];
  const countOf = (city: string) => visited.find((b) => b.city === city)?.count ?? 0;
  // 간 도시 먼저(많이 간 순), 그다음 못 간 도시
  const stamps = [...visited.map((b) => b.city), ...Object.keys(CITY_META).filter((k) => !countOf(k))];

  return (
    <View style={s.screen}>
      {p.onSettings ? (
        <Top
          background={ui.page}
          right={
            <Pressable testID="open-settings" onPress={p.onSettings} accessibilityRole="button" accessibilityLabel="설정" hitSlop={8} style={({ pressed }) => [s.gear, pressed && { opacity: 0.6 }]}>
              <Ionicons name="settings-outline" size={iconSize.l} color={ui.ink} />
            </Pressable>
          }
        />
      ) : (
        <SubTop onBack={p.onBack} background={ui.page} />
      )}
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <View style={s.head}>
          <Avatar uri={p.profile?.profile_image_url} size={express.avatar.l} />
          <View style={s.headText}>
            <Text style={text.t3} numberOfLines={1}>{p.profile?.nickname ?? "여행자"}</Text>
            <Text style={text.t7}>
              {visited.length ? `도시 ${visited.length}곳` : "아직 다녀온 도시가 없어요"} · 글 {p.profile?.post_count ?? 0}
            </Text>
          </View>
        </View>

        {visited.length ? (
          <>
            <Text style={s.section}>다녀온 도시</Text>
            <View style={s.chips}>
              {visited.map((b) => (
                <View key={b.city} style={s.chip}>
                  <Text style={s.chipCity}>{getCityLabel(b.city)}</Text>
                  <Text style={text.t7}>{b.count}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        <Text style={s.section}>뱃지</Text>
        <View style={s.stamps}>
          {stamps.map((city) => (
            <View key={city} style={s.stampCell}>
              <StampBadge city={city} count={countOf(city)} size={express.stamp.l} interactive />
            </View>
          ))}
        </View>

        {p.photos.length ? (
          <>
            <Text style={s.section}>사진</Text>
            <View style={s.photos}>
              {p.photos.map((ph) => (
                <Press key={`${ph.id}-${ph.uri}`} onPress={() => p.onPressPhoto(ph.id)} scaleTo={0.98} accessibilityLabel="사진 글 보기">
                  <Image source={{ uri: ph.uri }} style={[s.photo, { width: cell, height: cell }]} resizeMode="cover" />
                </Press>
              ))}
            </View>
          </>
        ) : p.photosFailed ? (
          <>
            <Text style={s.section}>사진</Text>
            <Press onPress={p.onRetry} accessibilityLabel="사진 다시 불러오기">
              <Text style={s.photosFailed}>사진을 불러오지 못했어요 · 다시 시도</Text>
            </Press>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  // 설정 버튼은 누르는 영역 44(접근성 최소)라 간격 토큰이 아니라 크기 그대로.
  gear: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  screen: { flex: 1, backgroundColor: ui.page },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: ui.page },
  scroll: { paddingBottom: spacing.xxxl },
  head: { flexDirection: "row", alignItems: "center", gap: spacing.lg, paddingHorizontal: ui.gutter, paddingTop: spacing.sm },
  headText: { flex: 1, gap: spacing.xs },
  section: { ...text.t4, paddingHorizontal: ui.gutter, marginTop: spacing.xxl, marginBottom: spacing.md },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, paddingHorizontal: ui.gutter },
  chip: { flexDirection: "row", alignItems: "center", gap: spacing.sm, height: 36, paddingHorizontal: spacing.md, borderRadius: corner.full, backgroundColor: ui.tint },
  chipCity: { ...text.t7, color: ui.ink, fontWeight: "600" },
  stamps: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: ui.gutter - spacing.xs, rowGap: spacing.lg },
  stampCell: { width: "25%", alignItems: "center" },
  // 사진 격자 틈 3은 인스타그램식 머리카락 줄이라 간격 토큰(4·8)보다 좁게 둠 — cell 계산과 같이 바꿀 것.
  photos: { flexDirection: "row", flexWrap: "wrap", gap: 3, paddingHorizontal: ui.gutter },
  photo: { borderRadius: radius.xs, backgroundColor: ui.tint },
  photosFailed: { ...text.t6, color: ui.sub, paddingHorizontal: ui.gutter, paddingVertical: spacing.md },
});
