import { useCallback, useEffect, useMemo, useState } from "react";
import { SubTop } from "@/components/kit";
import { View, TouchableOpacity, ScrollView, Image, StyleSheet, ActivityIndicator } from "react-native";
import Text from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, radius } from "@/styles";
import { useTrip, type Trip } from "@/contexts/TripContext";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { getTripPhase } from "@/domain/tripPhase";
import { CITY_META } from "@/constants/cities";
import { ENV } from "@/config/env";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import type { CommunityStackParamList } from "@/navigation/CommunityStackNavigator";
import { errorText } from "@/utils/korean";

const API_BASE = ENV.API_BASE_URL;
const TRIP_REVIEW_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

type VisitedPlace = {
  id: number;
  name: string;
  address: string;
  category: string | null;
  thumbnail_url: string | null;
  reviewed: boolean;
};

type NavProp = NativeStackNavigationProp<CommunityStackParamList>;

// 타비톡 "여행후기" — 프리폼 글쓰기 대신 내 여행을 골라서 그 여행에서 남긴 장소 리뷰를
// 모아 하나의 여행후기 포스트로 발행하는 흐름 (장소 리뷰와 통일감을 갖기 위함)
function md(v: string) {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? v : `${d.getMonth() + 1}.${d.getDate()}`;
}

export default function TripReviewComposeScreen() {
  const navigation = useNavigation<NavProp>();
  const insets = useSafeAreaInsets();
  const { trips, tripsState, loadTrips } = useTrip();
  const { user, accessToken } = useAuth();
  const { showToast } = useToast();

  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null);
  const [visitedPlaces, setVisitedPlaces] = useState<VisitedPlace[]>([]);
  const [placesLoading, setPlacesLoading] = useState(false);
  const [placesError, setPlacesError] = useState(false);
  const isItineraryPublic = false; // 공개 체크는 뺌(아래 주석) — 볼 화면이 생기면 상태로 되살림
  const [submitting, setSubmitting] = useState(false);

  const eligibleTrips = useMemo(() => {
    return trips.filter((t) => {
      const phase = getTripPhase(t);
      return (
        phase.status === "POST" &&
        Date.now() - new Date(t.end_date).getTime() < TRIP_REVIEW_WINDOW_MS
      );
    });
  }, [trips]);

  const loadVisitedPlaces = async (trip: Trip) => {
    if (!accessToken) return;
    setPlacesLoading(true);
    setPlacesError(false);
    try {
      const res = await fetch(`${API_BASE}/trips/${trip.id}/visited-places`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      // 서버 오류·401도 예전엔 []로 바꿔 "일정에 등록된 장소가 없어요"로 보였음 → 실패는 실패로
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setVisitedPlaces(Array.isArray(data) ? data : []);
    } catch {
      setVisitedPlaces([]);
      setPlacesError(true);
    } finally {
      setPlacesLoading(false);
    }
  };

  // 리뷰쓰기 화면에서 돌아왔을 때 작성완료 상태 갱신
  // useCallback 없이 넘기면 렌더마다 새 함수 → 포커스 중엔 렌더할 때마다 다시 실행돼서, 여행을 고르면
  // 받기 → 상태 바뀜 → 렌더 → 또 받기가 끝없이 돌았음(2026-12-02 코드 리뷰)
  useFocusEffect(
    useCallback(() => {
      if (selectedTrip) loadVisitedPlaces(selectedTrip);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedTrip, accessToken])
  );

  const handleSelectTrip = (trip: Trip) => {
    setSelectedTrip(trip); // 장소는 위 포커스 효과가 selectedTrip이 바뀌면 받음(여기서도 부르면 두 번)
  };

  const reviewedCount = visitedPlaces.filter((p) => p.reviewed).length;
  const canSubmit = selectedTrip && reviewedCount > 0 && !submitting;

  const handleSubmit = async () => {
    if (!selectedTrip || !user) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/community/posts`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          user_id: Number(user.id),
          category: "review",
          title: null,
          content: "",
          image_urls: [],
          trip_id: selectedTrip.id,
          is_itinerary_public: isItineraryPublic,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.message ?? "여행후기 게시에 실패했어요.");
      }
      showToast("여행후기가 등록됐어요.", "success");
      navigation.navigate("CommunityScreen", { fromCreate: true });
    } catch (err: any) {
      showToast(errorText(err, "여행후기 게시에 실패했어요."), "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* 옛 손 헤더 → 공통 SubTop(리듬 점검 옛 헤더, 2026-12-02 오토파일럿) */}
      <SubTop onBack={() => navigation.goBack()} title="여행후기 작성" background={colors.surface} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionLabel}>내 여행 선택</Text>
        {/* 여행 목록을 받는 중·못 받았을 때도 '7일 이내에만…'이 떠서 쓸 수 없는 것처럼 보였음(21회차 점검표) */}
        {eligibleTrips.length === 0 && tripsState.status === "loading" ? (
          <Spinner />
        ) : eligibleTrips.length === 0 && tripsState.status === "error" ? (
          <EmptyState title="여행 목록을 불러오지 못했어요" description="잠시 후 다시 시도해 주세요" actionLabel="다시 시도" onAction={() => loadTrips()} />
        ) : eligibleTrips.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="airplane-outline" size={32} color={colors.neutral300} />
            <Text style={styles.emptyText}>
              여행후기는 여행 종료 후 7일 이내에만{"\n"}작성할 수 있어요
            </Text>
          </View>
        ) : (
          <View style={styles.tripList}>
            {eligibleTrips.map((trip) => {
              const selected = selectedTrip?.id === trip.id;
              return (
                <TouchableOpacity
                  key={trip.id}
                  style={[styles.tripChip, selected && styles.tripChipSelected]}
                  onPress={() => handleSelectTrip(trip)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.tripChipText, selected && styles.tripChipTextSelected]}>
                    {/* 같은 도시를 두 번 가면 구분이 안 돼서 날짜도(정보 구조 점검 2026-12-03) */}
                    {`${CITY_META[trip.city]?.label.ko ?? trip.city} ${md(trip.start_date)}–${md(trip.end_date)}`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {selectedTrip && (
          <>
            <Text style={styles.sectionLabel}>
              방문한 장소 리뷰{visitedPlaces.length > 0 ? ` ${reviewedCount}/${visitedPlaces.length}` : ""}
            </Text>
            {placesLoading ? (
              <Spinner />
            ) : placesError ? (
              <Text style={styles.emptyText} onPress={() => selectedTrip && loadVisitedPlaces(selectedTrip)}>
                장소를 불러오지 못했어요. 눌러서 다시 시도
              </Text>
            ) : visitedPlaces.length === 0 ? (
              <Text style={styles.emptyText}>일정에 등록된 장소가 없어요</Text>
            ) : (
              <View style={styles.placeList}>
                {visitedPlaces.map((place) => (
                  <View key={place.id} style={styles.placeCard}>
                    {place.thumbnail_url ? (
                      <Image source={{ uri: place.thumbnail_url }} style={styles.placeThumb} />
                    ) : (
                      <View style={[styles.placeThumb, styles.placeThumbPlaceholder]}>
                        <Ionicons name="location-outline" size={20} color={colors.neutral300} />
                      </View>
                    )}
                    <Text style={styles.placeName} numberOfLines={1}>{place.name}</Text>
                    {place.reviewed ? (
                      <View style={styles.placeDoneBadge}>
                        <Ionicons name="checkmark" size={16} color={colors.primary} />
                        <Text style={styles.placeDoneText}>완료</Text>
                      </View>
                    ) : (
                      <TouchableOpacity
                        style={styles.placeWriteBtn}
                        onPress={() =>
                          navigation.navigate("ReviewWrite", { placeId: place.id, placeName: place.name })
                        }
                        activeOpacity={0.7}
                      >
                        <Text style={styles.placeWriteBtnText}>리뷰쓰기</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ))}
              </View>
            )}

            {/* '여행 일정 공개하기'는 뺌 — 공개해도 남이 볼 화면이 없어서 거짓 약속이었음(정보 구조 점검 ia-audit 여행후기 작성).
                볼 화면이 생기면 되살림(서버 칸 is_itinerary_public은 그대로) */}
          </>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <TouchableOpacity
          style={[styles.submitBtn, !canSubmit && styles.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={!canSubmit}
          activeOpacity={0.7}
        >
          {submitting ? (
            <ActivityIndicator color={colors.textWhite} />
          ) : (
            <Text style={styles.submitBtnText}>
              {reviewedCount > 0 ? `여행후기 게시하기 (${reviewedCount})` : "리뷰를 먼저 작성해주세요"}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 24, gap: 12 },
  sectionLabel: { fontSize: 14, fontWeight: "700", color: colors.textPrimary, marginTop: 8 },

  emptyBox: { alignItems: "center", paddingVertical: 24, gap: 8 },
  emptyText: { fontSize: 12, color: colors.textTertiary, textAlign: "center", lineHeight: 16 },

  tripList: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tripChip: {
    paddingHorizontal: 16, paddingVertical: 12,
    borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tripChipSelected: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.primary },
  tripChipText: { fontSize: 14, fontWeight: "600", color: colors.textSecondary },
  tripChipTextSelected: { color: colors.primaryHover },

  placeList: { gap: 8 },
  placeCard: {
    flexDirection: "row", alignItems: "center", gap: 12,
    paddingVertical: 8, paddingHorizontal: 12,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle,
  },
  placeThumb: { width: 36, height: 36, borderRadius: radius.sm },
  placeThumbPlaceholder: { backgroundColor: colors.neutral100, justifyContent: "center", alignItems: "center" },
  placeName: { flex: 1, fontSize: 14, fontWeight: "600", color: colors.textPrimary },
  placeDoneBadge: { flexDirection: "row", alignItems: "center", gap: 2 },
  placeDoneText: { fontSize: 12, fontWeight: "600", color: colors.primary },
  placeWriteBtn: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 8 },
  placeWriteBtnText: { fontSize: 12, fontWeight: "700", color: colors.primaryHover },

  checkboxRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 },
  checkbox: {
    width: 20, height: 20, borderRadius: radius.xs,
    borderWidth: 1.5, borderColor: colors.border,
    justifyContent: "center", alignItems: "center",
  },
  checkboxChecked: { backgroundColor: colors.primary, borderColor: colors.primary },
  checkboxLabel: { fontSize: 12, color: colors.textSecondary, fontWeight: "500" },

  footer: {
    paddingHorizontal: 28, paddingTop: 16, paddingBottom: 16,
    borderTopWidth: 1, borderTopColor: colors.borderSubtle,
    backgroundColor: colors.surface,
  },
  submitBtn: {
    backgroundColor: colors.primary, borderRadius: radius.pill,
    height: 50, alignItems: "center", justifyContent: "center",
  },
  submitBtnDisabled: { backgroundColor: colors.neutral300 },
  submitBtnText: { color: colors.textWhite, fontSize: 16, fontWeight: "700" },
});
