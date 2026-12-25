import React from "react";
import { Image, ImageSourcePropType, ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import { Asset, BottomCTA, Button, CTA_HEIGHT, kit, ListRow, Press, SubTop, type } from "@/components/kit";
import { spacing } from "@/styles";
import { corner, iconSize, rhythm, tabular, ui } from "@/styles/foundation";
import AddTripModal from "./components/AddTripModal";

// 여행 기록 배치(와이어프레임 ⑭) — props만 받는다. 데이터·이동은 TripHistoryScreen.container.
// 순위: 1 여행 중 카드(사진 머리 + 도시 t4 + 며칠째, 빨간 테두리 = 지금 위치) · 2 앞으로(D-숫자) · 3 다녀온 여행(줄 목록).
// 여백: 도시↔날짜 4, 카드 안 12~16, 묶음 사이 24(rhythm.block). 빈 묶음은 라벨째 숨김("아직 다녀온 여행이 없어요" 같은 문장 안 씀).

export type HistoryItem = {
  key: string;
  title: string;
  sub: string;
  value: string | null; // 오른쪽 숫자(N일째·D-N), 없으면 비움
  image?: ImageSourcePropType;
  onPress: () => void;
  onDelete: () => void;
};

type Props = {
  status: "loading" | "error" | "empty" | "ready";
  ongoing: HistoryItem[];
  upcoming: HistoryItem[];
  past: HistoryItem[];
  creating: boolean;
  onBack: () => void;
  onRetry: () => void;
  onCreate: () => void;
  onCloseCreate: () => void;
};

// 이름 "여행 지우기"는 CI(maestro ci_trip)가 찾는 글자 — 바꾸면 흐름도 같이
function More({ onPress }: { onPress: () => void }) {
  return (
    <Press onPress={onPress} style={s.more} scaleTo={0.9} accessibilityLabel="여행 지우기" hitSlop={spacing.xxs}>
      <Ionicons name="ellipsis-horizontal" size={iconSize.s} color={kit.text3} />
    </Press>
  );
}

function OngoingCard({ item }: { item: HistoryItem }) {
  return (
    <Press onPress={item.onPress} style={s.card} scaleTo={0.98} accessibilityLabel={item.title}>
      <View style={s.cardPhoto}>{item.image ? <Image source={item.image} style={s.fill} resizeMode="cover" /> : null}</View>
      <View style={s.cardBody}>
        <View style={s.grow}>
          <Text style={type.t4} numberOfLines={1}>{item.title}</Text>
          <Text style={[type.t7, tabular, s.gap4]} numberOfLines={1}>{item.sub}</Text>
        </View>
        {item.value ? <Text style={[type.t5, tabular]}>{item.value}</Text> : null}
        <More onPress={item.onDelete} />
      </View>
    </Press>
  );
}

function Row({ item }: { item: HistoryItem }) {
  return (
    <ListRow
      // 48 = 줄 목록 썸네일(제목 + 날짜 두 줄 높이에 맞춘 배치 값)
      left={<Asset image={item.image} icon="airplane" size={48} />}
      title={item.title}
      sub={item.sub}
      right={
        <View style={s.rowRight}>
          {item.value ? <Text style={[type.t6, tabular, s.value]}>{item.value}</Text> : null}
          <More onPress={item.onDelete} />
        </View>
      }
      onPress={item.onPress}
    />
  );
}

export default function TripHistoryView({ status, ongoing, upcoming, past, creating, onBack, onRetry, onCreate, onCloseCreate }: Props) {
  // 보이는 묶음만 차례로 쌓고, 첫 묶음 위엔 32를 두지 않음
  const groups = [
    { key: "ongoing", label: "여행 중", red: true, node: ongoing.map((x) => <OngoingCard key={x.key} item={x} />) },
    { key: "upcoming", label: "앞으로", red: false, node: upcoming.map((x) => <Row key={x.key} item={x} />) },
    { key: "past", label: `다녀온 여행 ${past.length}`, red: false, node: past.map((x) => <Row key={x.key} item={x} />) },
  ].filter((g) => g.node.length > 0);

  return (
    <View style={s.page}>
      <SubTop onBack={onBack} title="여행 기록" background={ui.page} />
      {status === "loading" ? (
        <View style={s.center}>
          <Spinner onRetry={onRetry} />
        </View>
      ) : status === "error" ? (
        // 목록을 못 받았을 때도 "아직 여행이 없어요"가 떠서 여행이 지워진 줄 알게 했음(2026-12-02 오토파일럿 리뷰) → 실패와 0건을 나눔
        <View style={s.center}>
          <EmptyState icon="cloud-offline-outline" title="여행을 불러오지 못했어요" description="잠시 후 다시 해주세요" actionLabel="다시 시도" onAction={onRetry} />
        </View>
      ) : status === "empty" ? (
        <View style={s.center}>
          <EmptyState icon="airplane-outline" title="아직 여행이 없어요" />
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: spacing.md, paddingBottom: CTA_HEIGHT + rhythm.block }}>
          {groups.map((g, i) => (
            <View key={g.key} style={i > 0 ? s.block : null}>
              <Text style={[type.t8, s.label, g.red && { color: kit.red }]}>{g.label}</Text>
              {/* 여행 중 카드는 좌우 여백 안, 줄 목록은 ListRow가 자기 여백을 가짐 */}
              <View style={g.key === "ongoing" ? s.cards : null}>{g.node}</View>
            </View>
          ))}
        </ScrollView>
      )}
      <BottomCTA background={ui.page}>
        <View style={s.grow}>
          <Button label="새 여행 만들기" onPress={onCreate} />
        </View>
      </BottomCTA>
      <AddTripModal visible={creating} onClose={onCloseCreate} />
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: ui.page },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  block: { marginTop: rhythm.block },
  label: { paddingHorizontal: kit.gutter, marginBottom: rhythm.inner },
  cards: { paddingHorizontal: kit.gutter, gap: spacing.md },
  card: { borderRadius: corner.card, borderWidth: 1.5, borderColor: kit.red, overflow: "hidden", backgroundColor: ui.page },
  // 104 = 여행 중 카드 사진 머리 높이(와이어프레임 ⑭ 배치 값, 토큰 아님)
  cardPhoto: { height: 104, backgroundColor: ui.tint },
  fill: { width: "100%", height: "100%" },
  // 오른쪽 여백만 sm: 더보기 버튼(40)이 자기 안쪽 여백을 가져서 lg를 주면 끝이 안으로 밀려 보임
  cardBody: { flexDirection: "row", alignItems: "flex-end", gap: spacing.md, paddingVertical: spacing.md, paddingLeft: spacing.lg, paddingRight: spacing.sm },
  grow: { flex: 1 },
  gap4: { marginTop: spacing.xs },
  rowRight: { flexDirection: "row", alignItems: "center" },
  // 와이어프레임 t6·600 — 굵기는 단계 t5에서 빌려 씀(숫자를 직접 쓰지 않게)
  value: { fontWeight: type.t5.fontWeight, color: kit.text1 },
  // 더보기 40×40 + hitSlop 2(사방) = 누르는 영역 44. 크기를 키우면 카드·줄 높이가 늘어나 hitSlop으로만 넓힘
  more: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
});
