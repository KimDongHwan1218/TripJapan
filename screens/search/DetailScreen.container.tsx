import { useRoute, useNavigation } from "@react-navigation/native";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { Alert } from "react-native";
import { RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { SearchStackParamList } from "@/navigation/SearchStackNavigator";
import { usePlaceDetail, Review } from "./hooks/usePlaceDetail";
import { useFavorites } from "@/contexts/FavoritesContext";
import { useToast } from "@/contexts/ToastContext";
import { useAuth } from "@/contexts/AuthContext";
import { ENV } from "@/config/env";
import DetailView from "./DetailScreen.view";
import { useMyLocation } from "@/hooks/useMyLocation";
import { useRouteInfo } from "@/hooks/useRouteInfo";
import { distanceKm } from "@/domain/geo";
import { useTrip } from "@/contexts/TripContext";
import { getTripPhase, localDay } from "@/domain/tripPhase";
import { addRecentPlace } from "@/hooks/useRecentPlaces";
import { errorText } from "@/utils/korean";
import { useHotpepperPhotos } from "@/hooks/useHotpepperPhotos";
import { authFetch } from "@/utils/authFetch";

// 길찾기를 앱 안에서: 내 위치 → 장소 도보 경로를 지도에 그리고 시간·거리를 보여줌(2026-11-14 사용자 "외부 구글지도로 넘어가는데 앱 안에서 안 되나").
// 5km가 넘으면 도보는 의미가 없고, 구글 경로 API는 일본 대중교통을 주지 않아(ZERO_RESULTS) 그때만 구글 지도로 넘김
const WALK_MAX_KM = 5;

type RouteProps = RouteProp<SearchStackParamList, "DetailScreen">;
type NavProp = NativeStackNavigationProp<SearchStackParamList, "DetailScreen">;

export default function DetailScreenContainer() {
  const route = useRoute<RouteProps>();
  const navigation = useNavigation<NavProp>();
  const { placeId, source } = route.params;
  const isYoutuberPlace = source === "youtuber";
  // 시안: A 현재(큰 사진) / B 지도 중심 / C 요약 카드 + 탭 + 하단 고정 버튼

  const { place: rawPlace, youtuberMeta, loading, error, refetch } = usePlaceDetail(placeId, source);
  // 맛집·카페 사진이 없으면 핫페퍼 가게 사진(작가 대신 「画像提供：ホットペッパー グルメ」 표시)
  // 유튜버 추천 장소(youtuber_places id)는 묻지 않음 — places 표의 같은 번호 가게 사진이 붙을 수 있음(code-review 12-26 09:34 7번)
  const one = useMemo(() => (rawPlace && !isYoutuberPlace ? [rawPlace] : []), [rawPlace, isYoutuberPlace]);
  const hpOne = useHotpepperPhotos(one);
  const place = rawPlace ? hpOne[0] ?? rawPlace : rawPlace;
  // 편의시설·애니 성지는 리뷰를 받지 않음
  const isInfoPlace = place?.source === "facility" || place?.source === "anime";

  // 리뷰 작성 후 돌아왔을 때 새로고침 (유튜버 추천 장소는 리뷰 대상이 아니므로 해당 없음).
  // 첫 포커스는 훅이 이미 받는 중이라 건너뜀 — 예전엔 첫 진입에 같은 요청이 2번 갔음(2026-12-02 코드 리뷰)
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!focusedOnce.current) {
        focusedOnce.current = true;
        return;
      }
      refetch();
    }, [refetch])
  );
  // 최근 본 곳(둘러보기 첫 화면) — 장소를 다 받은 뒤 한 번 기록
  useEffect(() => {
    if (!place) return;
    addRecentPlace({
      placeId,
      source,
      name: place.name_ko || place.name,
      category: place.category,
      thumbnail_url: place.thumbnail_url,
    });
  }, [place?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const { isFavorite, toggleFavorite } = useFavorites();
  const { showToast } = useToast();
  const { user, accessToken, refreshAccessToken } = useAuth();

  const favorited = !isYoutuberPlace && typeof placeId === "number" && isFavorite(placeId);

  const me = useMyLocation();
  const dest = place?.latitude != null && place?.longitude != null ? { latitude: place.latitude, longitude: place.longitude } : null;
  const km = me && dest ? distanceKm(me, dest) : null;
  const walkable = km !== null && km <= WALK_MAX_KM;
  const routeInfo = useRouteInfo(walkable && me && dest ? [me, dest] : [], "walking");
  const walk = walkable && routeInfo ? { duration: routeInfo.segments[0]?.duration ?? "", distance: routeInfo.segments[0]?.distance ?? "", points: routeInfo.polylinePoints, me: me! } : null;

  const myReview = user
    ? place?.reviews.find((r) => String(r.user_id) === String(user.id))
    : undefined;

  const handleEditReview = (review: Review) => {
    if (typeof placeId !== "number") return;
    navigation.navigate("ReviewWrite", {
      placeId,
      placeName: place?.name_ko || place?.name || "",
      placeThumb: place?.images?.[0] ?? place?.thumbnail_url ?? null,
      placeCategory: place?.category ?? null,
      existingReview: {
        id: review.id,
        rating: review.rating,
        title: review.title,
        content: review.content,
        image_urls: review.image_urls,
      },
    });
  };

  const handleToggleFavorite = async () => {
    if (!place || isYoutuberPlace || typeof place.id !== "number") return;
    try {
      await toggleFavorite({
        id: place.id,
        name: place.name_ko || place.name,
        address: place.address,
        thumbnail_url: place.thumbnail_url ?? "",
        latitude: place.latitude,
        longitude: place.longitude,
        category: place.category,
      });
      showToast(
        favorited ? "저장을 취소했어요." : "저장했어요.",
        favorited ? "info" : "success"
      );
    } catch {
      showToast("즐겨찾기 저장에 실패했어요. 다시 시도해주세요.", "error");
    }
  };

  const handleDeleteReview = (reviewId: number) => {
    Alert.alert("리뷰 삭제", "정말 지울까요?", [
      { text: "취소", style: "cancel" },
      {
        text: "삭제",
        style: "destructive",
        onPress: async () => {
          try {
            // 401이면 토큰을 한 번 갱신해 다시 보냄(utils/authFetch). 예전엔 토큰 하나로 그냥 보내서, 며칠 만에 연 앱에서
            // 백그라운드 갱신이 끝나기 전에 지우면 "유효하지 않거나 만료된 토큰" 실패만 뜨고 다시 해도 같았음
            // (리뷰 쓰기 useReviewWrite는 이미 이렇게 함, 2026-12-20 버그 찾기 13차)
            const res = await authFetch(
              `${ENV.API_BASE_URL}/places/${placeId}/reviews/${reviewId}`,
              { method: "DELETE" },
              { token: accessToken },
              refreshAccessToken,
            );
            if (!res.ok) {
              const body = await res.json().catch(() => null);
              throw new Error(body?.message);
            }
            showToast("리뷰가 삭제됐어요.", "success");
            refetch();
          } catch (err: any) {
            showToast(errorText(err, "리뷰 삭제에 실패했어요. 다시 시도해주세요."), "error");
          }
        },
      },
    ]);
  };

  const handleReportReview = (reviewId: number) => {
    const submitReport = async (reason: string) => {
      try {
        const res = await authFetch(
          `${ENV.API_BASE_URL}/places/${placeId}/reviews/${reviewId}/report`,
          { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason }) },
          { token: accessToken },
          refreshAccessToken,
        );
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error(body?.message);
        }
        showToast("신고가 접수됐어요.", "success");
      } catch (err: any) {
        showToast(errorText(err, "신고 접수에 실패했어요. 다시 시도해주세요."), "error");
      }
    };

    Alert.alert("신고 사유를 선택해주세요", "", [
      { text: "스팸", onPress: () => submitReport("스팸") },
      { text: "욕설/혐오", onPress: () => submitReport("욕설/혐오") },
      { text: "음란물", onPress: () => submitReport("음란물") },
      { text: "기타", onPress: () => submitReport("기타") },
      { text: "취소", style: "cancel" },
    ]);
  };

  // 일정에 담기(정보 구조 공통, 2026-12-03 사용자 #50·#51): 둘러보는 쪽 어디에도 "내 여행으로" 출구가 없었음.
  // 다녀오기 전 여행(PRE·ONGOING)이 있고 좌표가 있는 장소면 주 버튼이 담기, 리뷰 쓰기는 리뷰 구역 글자 버튼으로
  const { activeTrip, tripDays, schedules, addSchedule, tripsState, activeTripState } = useTrip();
  const canPlan = !!activeTrip && getTripPhase(activeTrip).status !== "POST" && !!place && place.latitude != null && place.longitude != null && !isInfoPlace;
  const plannable = !!place && place.latitude != null && place.longitude != null && !isInfoPlace;
  const placeName = place?.name_ko || place?.name || "";
  const inDay = canPlan ? tripDays.findIndex((d) => schedules.some((x) => x.trip_day_id === d.id && ((typeof place?.id === "number" && x.place_id === (place.id as any)) || x.place_name === placeName))) : -1;
  // 이미 담긴 날을 다시 누르거나 요청 중 연타하면 같은 일정이 두 번 들어갔음(17회차 버그 찾기) → 담긴 날·요청 중엔 무시
  const adding = useRef(false);
  const addToDay = async (i: number) => {
    const day = tripDays[i];
    if (!day || !place || i === inDay || adding.current) return;
    adding.current = true;
    try {
      await addSchedule(day.id, {
        activity: placeName,
        notes: place.address || null,
        place_name: placeName,
        latitude: place.latitude,
        longitude: place.longitude,
        place_id: typeof place.id === "number" ? place.id : null,
      });
      showToast(`${i + 1}일차에 담았어요`, "success");
    } catch {
      showToast("일정에 담지 못했어요. 다시 시도해 주세요.", "error");
    } finally {
      adding.current = false;
    }
  };

  return (
    <DetailView
      planDays={canPlan ? tripDays.map((d, i) => { const x = localDay(d.date); return `${i + 1}일차 · ${x.getMonth() + 1}.${x.getDate()}`; }) : null}
      plannedDay={inDay}
      onAddToDay={canPlan ? addToDay : undefined}
      // 담을 수 있는 장소인데 다녀오기 전 여행이 없으면 — 담을 날이 없어 일정 탭(여행 만들기)으로 보냄.
      // 예전엔 이때 주 버튼이 리뷰 쓰기로 바뀌어 "이 장소를 내 여행에"라는 출구가 사라졌음
      // 여행 목록을 받는 중(서버 콜드스타트 30~60초)엔 activeTrip이 아직 null이라 여행이 있어도 "먼저 만들라"가 떴음(2026-12-20 버그 찾기)
      // 목록은 받았는데 보여줄 여행 상세(/trips/:id/full)를 받는 중일 때도 activeTrip이 null — 처음 로그인(저장본 없음)하면
      // 목록 응답 뒤 상세가 올 때까지 여행이 있어도 '먼저 만들라'며 일정 탭으로 보냈음(17차 버그 찾기) → 상세 받는 중도 기다림
      onGoPlan={
        !canPlan && plannable && tripsState.status !== "loading" && activeTripState.status !== "loading"
          ? () => {
              showToast("여행을 먼저 만들면 일정에 담을 수 있어요", "info");
              navigation.getParent()?.navigate("일정" as never);
            }
          : undefined
      }
      walk={walk}
      me={km !== null && km <= 300 ? me : null}
      // 300km 넘으면(일본 밖, 여행 준비 중) 거리는 의미가 없어 숨김
      distanceKm={km !== null && km <= 300 ? km : null}
      place={place}
      youtuberMeta={youtuberMeta}
      loading={loading}
      error={error}
      onRetry={refetch}
      favorited={favorited}
      onBack={() => navigation.goBack()}
      onToggleFavorite={isYoutuberPlace ? undefined : handleToggleFavorite}
      onPressWriteReview={
        isInfoPlace ? undefined :
        isYoutuberPlace || typeof placeId !== "number"
          ? undefined
          : () =>
              navigation.navigate("ReviewWrite", {
                placeId,
                placeName: place?.name_ko || place?.name || "",
                placeThumb: place?.images?.[0] ?? place?.thumbnail_url ?? null,
                placeCategory: place?.category ?? null,
              })
      }
      hasMyReview={!!myReview}
      currentUserId={user?.id}
      onDeleteReview={handleDeleteReview}
      onReportReview={handleReportReview}
      onEditReview={handleEditReview}
    />
  );
}
