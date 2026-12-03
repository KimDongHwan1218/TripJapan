import React, { useCallback, useEffect, useState } from "react";
import { SubTop } from "@/components/kit";
import { View, TouchableOpacity, StyleSheet, FlatList } from "react-native";
import Text from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { HomeStackParamList } from "@/navigation/HomeStackNavigator";
import { layout, colors } from "@/styles";
import { ENV } from "@/config/env";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";

type Nav = NativeStackNavigationProp<HomeStackParamList>;

export type AlertItem = {
  id: string;
  title: string;
  date: string;
  content: string;
};

export default function TravelAlertDetailScreen() {
  const navigation = useNavigation<Nav>();

  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch(`${ENV.API_BASE_URL}/travel-alerts/japan`);
      if (!res.ok) throw new Error(`여행경보 조회 실패: ${res.status}`);
      setAlerts(await res.json());
    } catch (err) {
      console.error("[TravelAlertDetailScreen] 여행경보 조회 실패", err);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <View style={layout.screen}>
      {/* 옛 손 헤더(52 높이·가운데 제목) → 공통 SubTop(리듬 점검 옛 헤더 16개 중 하나, 2026-12-02 오토파일럿) */}
      <SubTop onBack={() => navigation.goBack()} title="여행 경보" background={colors.background} />

      {error ? (
        <View style={styles.centerWrap}>
          <EmptyState
            icon="alert-circle-outline"
            title="여행경보 정보를 불러오지 못했어요"
            description="네트워크 상태를 확인하고 다시 시도해주세요."
            actionLabel="다시 시도"
            onAction={load}
          />
        </View>
      ) : loading ? (
        <View style={styles.centerWrap}>
          <Spinner onRetry={load} />
        </View>
      ) : (
        <FlatList
          data={alerts}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.item}
              onPress={() => navigation.navigate("TravelAlertItem", { alert: item })}
              activeOpacity={0.7}
            >
              <View style={styles.itemContent}>
                <Text style={styles.itemTitle}>{item.title}</Text>
                {item.date ? <Text style={styles.itemDate}>{item.date}</Text> : null}
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.neutral300} />
            </TouchableOpacity>
          )}
          ItemSeparatorComponent={() => <View style={styles.divider} />}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.centerWrap}>
              <Text style={styles.emptyText}>현재 발령 중인 일본 여행경보가 없습니다.</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingTop: 20, // Figma: 첫 아이템 y=20
  },

  centerWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
  },
  emptyText: {
    fontSize: 14,
    color: colors.textTertiary,
  },

  // Figma: 게시판아이템 360×84
  item: {
    height: 84,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    backgroundColor: colors.surface,
  },
  itemContent: {
    flex: 1,
    gap: 8,
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.textPrimary,
    lineHeight: 24,
  },
  itemDate: {
    fontSize: 12,
    color: colors.textTertiary,
  },

  divider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
    marginHorizontal: 20,
  },
});
