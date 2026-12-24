import React, { useEffect, useState } from "react";
import { View, ScrollView, StyleSheet } from "react-native";
import Text from "@/components/ui/Text";
import { SubTop, kit, type as kitType } from "@/components/kit";
import { layout, spacing, colors } from "@/styles";
import { rhythm, tabular } from "@/styles/foundation";
import Spinner from "@/components/ui/Spinner";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { SettingsStackParamList } from "@/navigation/SettingsStackNavigator";
import { ENV } from "@/config/env";
import EmptyState from "@/components/ui/EmptyState";
import { noticeDateParts } from "./NoticeScreen";

type RouteProps = RouteProp<SettingsStackParamList, "NoticeDetailScreen">;

export default function NoticeDetailScreen() {
  const { params } = useRoute<RouteProps>();
  const { notice } = params;
  const navigation = useNavigation();
  // 못 읽는 날짜면 'Invalid Date' 대신 날짜 줄을 숨김(NoticeScreen noticeDateParts)
  const date = noticeDateParts(notice.createdAt);

  const [content, setContent] = useState(notice.content ?? "");
  const [loading, setLoading] = useState(!notice.content);
  // 실패를 본문 글자('내용을 불러올 수 없어요.')로 넣어 다시 시도할 길이 없었음(21회차 점검표) → 오류 상태 + 다시 시도
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (notice.content) return;
    let alive = true;
    setLoading(true);
    setFailed(false);
    (async () => {
      try {
        const res = await fetch(`${ENV.API_BASE_URL}/notices/${notice.id}`);
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        if (!alive) return;
        // 본문이 빈 공지(제목만 있는 공지)도 서버는 200으로 줌 — 예전엔 이걸 실패로 봐서 '불러오지 못했어요'와
        // 다시 시도만 끝없이 떴음(23차 버그 찾기) → 받았으면 빈 본문 그대로
        setContent(typeof data?.content === "string" ? data.content : "");
      } catch {
        if (alive) setFailed(true);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [notice.id, notice.content, attempt]);

  return (
    // 디자인 루프 45회차: 회색 바탕 → 흰 바탕(약관 본문·글 상세 ⑪과 같은 읽는 화면), 구분선 대신 여백 24, 본문 t6
    <View style={[layout.screen, { backgroundColor: kit.card }]}>
      {/* 정보 구조(2026-12-03 ia-audit 공지 상세): 헤더 제목 '공지사항'이 목록과 같아 깊이가 안 보였고 본문 제목과 겹침 → 뒤로만, 제목은 본문에서 크게 */}
      <SubTop onBack={() => navigation.goBack()} background={kit.card} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={[kitType.t2, styles.title]}>{notice.title}</Text>
        {date ? <Text style={styles.date}>{`${date[0]}년 ${date[1]}월 ${date[2]}일`}</Text> : null}
        {loading ? (
          // ActivityIndicator 직접 쓰기 금지(DESIGN.md 공통 동작) → 앱 공통 Spinner
          <View style={styles.loading}>
            <Spinner onRetry={() => setAttempt((n) => n + 1)} />
          </View>
        ) : failed ? (
          <EmptyState title="내용을 불러오지 못했어요" description="잠시 후 다시 시도해 주세요" actionLabel="다시 시도" onAction={() => setAttempt((n) => n + 1)} />
        ) : (
          // 공지 본문(점검 시간·주소 등)을 길게 눌러 복사할 수 있게
          <Text style={styles.body} selectable>
            {content}
          </Text>
        )}
      </ScrollView>
    </View>
  );
}

// 손 숫자(8·24·48) → 토큰(값은 그대로)
const styles = StyleSheet.create({
  content: {
    paddingHorizontal: kit.gutter,
    paddingTop: rhythm.inner,
    paddingBottom: spacing.xxxl,
  },
  title: { color: colors.textPrimary }, // 크기는 kit t2
  date: {
    ...kitType.t7,
    ...tabular,
    color: colors.textTertiary,
    marginTop: spacing.xs,
  },
  loading: { marginTop: spacing.xl, alignItems: "center" },
  body: {
    ...kitType.t6,
    color: kit.text2,
    marginTop: spacing.xl,
  },
});
