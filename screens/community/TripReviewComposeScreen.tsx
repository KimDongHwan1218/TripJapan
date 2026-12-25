import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { imgSrc } from "@/utils/photoUrl";
import { BottomCTA, Button, Press, kit, type } from "@/components/kit";
import { View, TouchableOpacity, ScrollView, Image, StyleSheet } from "react-native";
import Text from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, radius } from "@/styles";
import { chipSize, iconSize, rhythm, tabular, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";
import { useTrip, type Trip } from "@/contexts/TripContext";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { useCommunity } from "@/contexts/CommunityContext";
import { isInTripReviewWindow, localDay } from "@/domain/tripPhase";
import { CITY_META } from "@/constants/cities";
import { ENV } from "@/config/env";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import type { CommunityStackParamList } from "@/navigation/CommunityStackNavigator";
import { errorText } from "@/utils/korean";
import { authFetch } from "@/utils/authFetch";

const API_BASE = ENV.API_BASE_URL;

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
// 디자인 루프: 와이어프레임 L4(흐름 전환) 골격을 글쓰기 ⑫·리뷰 쓰기와 맞춤 — 뒤로 화살표 → '취소' + 가운데 제목,
// 손으로 만든 아래 버튼 → BottomCTA, 장소 카드 테두리 → 얇은 줄, 구역(여행 선택 → 장소 리뷰) 사이 32(→ rhythm.block 24, 12-25)
function md(v: string) {
  const d = localDay(v);
  return Number.isNaN(d.getTime()) ? v : `${d.getMonth() + 1}.${d.getDate()}`;
}

export default function TripReviewComposeScreen() {
  const navigation = useNavigation<NavProp>();
  const insets = useSafeAreaInsets();
  const { trips, tripsState, loadTrips } = useTrip();
  const { user, accessToken, refreshAccessToken } = useAuth();
  // 401이면 토큰을 한 번 갱신해 다시 보냄(utils/authFetch) — 예전엔 맨 fetch라, 며칠 만에 연 앱에서 시작 때 백그라운드
  // 갱신이 잠든 서버 때문에 늦으면 만료 토큰으로 나가 장소 목록은 '불러오지 못했어요', 게시는 "만료된 토큰" 오류만 떴고
  // 다시 눌러도 같았음(2026-12-20 버그 찾기 15차 — 일반 글쓰기 usePostCreate는 고쳤는데 여행후기는 그대로였음)
  const send = (url: string, init: RequestInit) => authFetch(url, init, { token: accessToken }, refreshAccessToken);
  const { showToast } = useToast();
  const { markAllStale } = useCommunity();

  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null);
  const [visitedPlaces, setVisitedPlaces] = useState<VisitedPlace[]>([]);
  const [placesLoading, setPlacesLoading] = useState(false);
  const [placesError, setPlacesError] = useState(false);
  const isItineraryPublic = false; // 공개 체크는 뺌(아래 주석) — 볼 화면이 생기면 상태로 되살림
  const [submitting, setSubmitting] = useState(false);

  const eligibleTrips = useMemo(() => {
    // 일정 화면의 리뷰 목록과 같은 기준(domain) — 예전엔 UTC 자정으로 따로 재서 시간대에 따라 몇 시간 어긋났음
    return trips.filter((t) => isInTripReviewWindow(t));
  }, [trips]);

  // 요청 번호 — 여행 칩을 빨리 바꿔 누르면 먼저 고른 여행의 늦은 응답이 나중 것을 덮어서, B 여행을 골랐는데
  // A 여행 장소·리뷰 수가 보이고 그 수로 B 후기를 게시할 수 있었음 → 마지막 요청의 응답만 반영
  const placesSeq = useRef(0);
  const loadVisitedPlaces = async (trip: Trip) => {
    if (!accessToken) return;
    const my = ++placesSeq.current;
    setVisitedPlaces([]); // 다른 여행의 장소가 잠깐이라도 남지 않게
    setPlacesLoading(true);
    setPlacesError(false);
    try {
      const res = await send(`${API_BASE}/trips/${trip.id}/visited-places`, {});
      // 서버 오류·401도 예전엔 []로 바꿔 "일정에 등록된 장소가 없어요"로 보였음 → 실패는 실패로
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (my !== placesSeq.current) return;
      setVisitedPlaces(Array.isArray(data) ? data : []);
    } catch {
      if (my !== placesSeq.current) return;
      setVisitedPlaces([]);
      setPlacesError(true);
    } finally {
      if (my === placesSeq.current) setPlacesLoading(false);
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

  // submitting(state)은 다시 그려진 뒤에야 버튼을 막아서, 게시 버튼을 빠르게 두 번 누르면 POST가 두 번 가
  // 같은 여행후기가 두 개 올라갔음 → 진행 중 표시는 ref로 즉시 막음
  const submittingRef = useRef(false);
  const handleSubmit = async () => {
    if (!selectedTrip || !user || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const res = await send(`${API_BASE}/community/posts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
      // 받아 둔 게시판 목록(특히 '후기')도 다음에 열 때 새로 — 일반 글쓰기(PostCreate)만 하고 여기선 빠져서,
      // 후기 게시판을 보다가 후기를 올리고 돌아오면 방금 올린 후기가 안 보였음(버그 찾기 24차)
      markAllStale();
      showToast("여행후기가 등록됐어요.", "success");
      navigation.navigate("CommunityScreen", { fromCreate: true });
    } catch (err: any) {
      showToast(errorText(err, "여행후기 게시에 실패했어요."), "error");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* 상단: 뒤로 자리에 '취소', 제목 가운데(글쓰기 ⑫와 같은 L4 머리 — 이 화면은 PostCreate 안에서 열려 탭바도 숨김) */}
      <View style={[styles.top, { paddingTop: insets.top, height: 56 + insets.top }]}>
        <Press onPress={() => navigation.goBack()} style={styles.cancel} accessibilityLabel="취소">
          <Text style={[type.t6, { color: kit.text1 }]}>취소</Text>
        </Press>
        <View style={[styles.topTitle, { top: insets.top }]} pointerEvents="none">
          <Text style={type.t5}>여행후기 작성</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
        <Text style={[type.t5, styles.sectionLabel]}>내 여행 선택</Text>
        {/* 여행 목록을 받는 중·못 받았을 때도 '7일 이내에만…'이 떠서 쓸 수 없는 것처럼 보였음(21회차 점검표) */}
        {eligibleTrips.length === 0 && tripsState.status === "loading" ? (
          <Spinner />
        ) : eligibleTrips.length === 0 && tripsState.status === "error" ? (
          <EmptyState title="여행 목록을 불러오지 못했어요" description="잠시 후 다시 시도해 주세요" actionLabel="다시 시도" onAction={() => loadTrips()} />
        ) : eligibleTrips.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="airplane-outline" size={iconSize.xl} color={colors.neutral300} />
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
        </View>

        {selectedTrip && (
          <View style={styles.section}>
            {/* 개수는 제목 옆에 따로 — 쓴 수만 빨강·숫자 폭 고정(국내 앱 "리뷰 2/5"식, korean-app-feel.md 숫자 표기).
                예전엔 제목과 같은 검정 글자에 섞여 몇 개 남았는지 눈에 안 띄었음 */}
            <View style={styles.labelRow}>
              <Text style={[type.t5, styles.sectionLabel]}>방문한 장소 리뷰</Text>
              {visitedPlaces.length > 0 ? (
                <Text style={[type.t7, tabular]}>
                  <Text style={[type.t7, tabular, styles.countDone]}>{reviewedCount}</Text>/{visitedPlaces.length}
                </Text>
              ) : null}
            </View>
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
                {visitedPlaces.map((place, i) => (
                  <View key={place.id} style={[styles.placeRow, i > 0 && styles.placeRowLine]}>
                    {place.thumbnail_url ? (
                      <Image source={imgSrc(place.thumbnail_url)} style={styles.placeThumb} />
                    ) : (
                      <View style={[styles.placeThumb, styles.placeThumbPlaceholder]}>
                        <Ionicons name="location-outline" size={iconSize.m} color={colors.neutral300} />
                      </View>
                    )}
                    <Text style={styles.placeName} numberOfLines={1}>{place.name}</Text>
                    {place.reviewed ? (
                      <View style={styles.placeDoneBadge}>
                        <Ionicons name="checkmark" size={iconSize.s} color={colors.primary} />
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
          </View>
        )}
      </ScrollView>

      {/* 리뷰가 하나도 없으면 비활성 + 이유를 버튼 글자로(전과 같음) */}
      <BottomCTA background={ui.page} safe>
        <View style={{ flex: 1 }}>
          <Button
            label={reviewedCount > 0 ? `여행후기 게시하기 (${reviewedCount})` : "리뷰를 먼저 작성해주세요"}
            onPress={handleSubmit}
            disabled={!canSubmit}
            loading={submitting}
          />
        </View>
      </BottomCTA>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: ui.page },
  top: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.sm, backgroundColor: ui.page },
  cancel: { minWidth: 44, height: 44, paddingHorizontal: spacing.md, alignItems: "center", justifyContent: "center" },
  topTitle: { position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  // 구역 사이 32 → rhythm.block 24, 구역 안(제목 → 내용) 12 → rhythm.inner 8(사용자 #284 국내 앱다움) — 카드 테두리 대신 여백으로 나눔.
  // 아래 여유 140은 BottomCTA가 스크롤 밖(흐름 안)이라 필요 없는 빈칸이었음 → 24
  content: { paddingHorizontal: kit.gutter, paddingTop: spacing.md, paddingBottom: spacing.xl, gap: rhythm.block },
  section: { gap: rhythm.inner },
  labelRow: { flexDirection: "row", alignItems: "baseline", gap: spacing.xs },
  sectionLabel: { color: kit.text1 },
  countDone: { color: ui.red, fontWeight: type.t5.fontWeight },

  emptyBox: { alignItems: "center", paddingVertical: spacing.xl, gap: spacing.sm },
  emptyText: { ...type.t7, color: kit.text3, textAlign: "center" },

  // 여행 칩: 위아래 12(높이 약 45)라 버튼처럼 커 보였음 → 앱 공통 칩 높이 chipSize.m(32), 사이 8
  tripList: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tripChip: {
    ...chipSize.m, justifyContent: "center",
    borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tripChipSelected: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.primary },
  tripChipText: { ...type.t7, ...tabular, fontWeight: type.t5.fontWeight, color: colors.textSecondary },
  tripChipTextSelected: { color: colors.primaryHover },

  placeList: {},
  // 장소는 카드 대신 줄 — 줄 사이 얇은 선
  placeRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md },
  placeRowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: kit.line },
  placeThumb: { width: 36, height: 36, borderRadius: radius.sm },
  placeThumbPlaceholder: { backgroundColor: ui.tint, justifyContent: "center", alignItems: "center" },
  placeName: { ...type.t6, flex: 1, fontWeight: type.t5.fontWeight, color: kit.text1 },
  placeDoneBadge: { flexDirection: "row", alignItems: "center", gap: spacing.xxs },
  placeDoneText: { ...type.t8, color: colors.primary },
  // 리뷰쓰기: 위아래 8 알약(높이 약 34)이 장소 이름보다 무거워 보였음 → 작은 칩 높이 chipSize.s(28)
  placeWriteBtn: { ...chipSize.s, justifyContent: "center", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.primary, borderRadius: radius.pill },
  placeWriteBtnText: { ...type.t8, color: colors.primaryHover },
});
