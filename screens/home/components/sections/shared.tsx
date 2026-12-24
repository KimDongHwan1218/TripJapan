import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { imgSrc } from "@/utils/photoUrl";
import { View, Image, InteractionManager, StyleProp, ViewStyle, ImageStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { MainTabParamList } from "@/navigation/MainTabNavigator";
import { usePlaces, type Place } from "@/screens/search/hooks/usePlaces";
import { prefetchCategoryMaps } from "@/screens/search/hooks/usePlacesInBounds";
import { useCommunity } from "@/contexts/CommunityContext";
import { selectLatestPosts } from "@/screens/community/utils/postSelectors";
import { tones, CATEGORY_TONE } from "@/styles/tones";
import { photoFirst, useHotpepperPhotos } from "@/hooks/useHotpepperPhotos";
import { parseServerTime } from "@/domain/serverTime";

// 홈 시안 B·C·D의 타비 PICK / 실시간 타비톡 — 데이터·이동은 여기서 한 번만, 모양은 시안별 파일에서.
// (A의 TaviPick·TaviTalkPreview와 로직이 겹침 — 시안 채택 시 A 쪽을 이 훅으로 합칠 것)

type TabNav = BottomTabNavigationProp<MainTabParamList>;

export const PICK_CATEGORIES = [
  { key: "all", label: "전체", apiKey: "", screenLabel: "" },
  { key: "attraction", label: "관광", apiKey: "attraction", screenLabel: "관광" },
  { key: "restaurant", label: "맛집", apiKey: "restaurant", screenLabel: "맛집" },
  { key: "cafe", label: "카페", apiKey: "cafe", screenLabel: "카페" },
  { key: "shopping", label: "쇼핑", apiKey: "shopping", screenLabel: "쇼핑" },
] as const;
export type PickCategory = (typeof PICK_CATEGORIES)[number];

export const PLACE_CATEGORY_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  attraction: "location",
  restaurant: "restaurant",
  cafe: "cafe",
  shopping: "bag-handle",
};

export function useTaviPick(region = "") {
  const navigation = useNavigation<TabNav>();
  const [cat, setCat] = useState<PickCategory>(PICK_CATEGORIES[0]);
  const { places: rawPlaces, loading } = usePlaces(cat.apiKey, "", region);
  // 맛집·카페 핫페퍼 사진을 채우고 사진 있는 곳 먼저(홈 추천 카드가 회색 칸으로 시작하지 않게)
  const hp = useHotpepperPhotos(rawPlaces);
  const places = useMemo(() => photoFirst(hp), [hp]);
  // 검색에서 관광·맛집·카페·쇼핑을 눌렀을 때 바로 보이게 그 지도 첫 화면을 미리 받아 둠(2026-12-02 사용자 #17 반려).
  // 예전엔 홈이 열리자마자 목록용 /places 4개를 같이 보내 첫 화면을 늦추면서도, 지도 화면은 그걸 못 썼음.
  // 이제 홈 '전체'가 뜨고(= 서버도 깨어남) 화면 전환·애니메이션이 끝난 뒤, 하나씩 차례로
  const ready = !loading && places.length > 0;
  useEffect(() => {
    if (!ready) return;
    const task = InteractionManager.runAfterInteractions(() => {
      prefetchCategoryMaps(region || null, PICK_CATEGORIES.filter((c) => c.apiKey).map((c) => c.apiKey));
    });
    return () => task.cancel();
  }, [ready, region]);

  // useCallback — 오늘 화면 container가 이걸 memo된 view에 props로 넘김(렌더마다 새 함수면 memo가 소용없음)
  // source="youtuber"라야 상세가 youtuber_places에서 읽음
  const openPlace = useCallback(
    (place: Place) =>
      navigation.navigate("검색", { screen: "DetailScreen", params: { placeId: place.id, source: place.source }, initial: false } as any),
    [navigation],
  );

  const openMore = useCallback(() => {
    if (!cat.apiKey) return navigation.navigate("검색", { screen: "SearchHomeScreen", params: { query: "" } } as any);
    navigation.navigate("검색", {
      screen: "CategoryScreen",
      params: { categoryKey: cat.apiKey, categoryLabel: cat.screenLabel },
      initial: false,
    } as any);
  }, [navigation, cat]);

  return { cat, setCat, places, loading, openPlace, openMore };
}

export function useLatestTalk(limit: number) {
  const { getPosts, fetchPostsIfNeeded, isLoading } = useCommunity();
  // 마운트 때 한 번만 받아서, 타비톡에서 글을 고치면(옛것 표시) 홈 미리보기에 옛 제목이 남았음(20회차 버그 찾기)
  // → 홈에 돌아올 때마다 확인(받아 둔 게 멀쩡하면 요청 안 함)
  // 의존성 []로 첫 렌더 함수를 붙잡으면 그 안의 받은 상태가 늘 빈 값 → 돌아올 때마다 다시 받아 '더 보기'로 받은 쪽이 잘렸음(30회차)
  // → ref로 최신 함수를 부름
  const fetchRef = useRef(fetchPostsIfNeeded);
  fetchRef.current = fetchPostsIfNeeded;
  useFocusEffect(
    useCallback(() => {
      fetchRef.current("전체");
    }, [])
  );
  // 받은 글 배열이 그대로면 같은 결과 배열을 돌려줌 — 다른 게시판 loading만 바뀌어도 새 배열이 나가 오늘 화면 사진 줄이 다시 그려졌음
  const all = getPosts("전체");
  const posts = useMemo(() => selectLatestPosts(all, limit), [all, limit]);
  return { posts, loading: isLoading("전체") };
}

// "방금 / N분 전 / N시간 전 / 어제 / 26.04.02"
export function timeAgo(dateStr: string) {
  // 글 created_at은 시간대 없는 UTC라 new Date로 읽으면 한국 폰에서 9시간 밀림(domain/serverTime)
  const t = parseServerTime(dateStr);
  if (Number.isNaN(t)) return "";
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 1) return "방금";
  if (m < 60) return `${m}분 전`;
  if (m < 60 * 24) return `${Math.floor(m / 60)}시간 전`;
  if (m < 60 * 48) return "어제";
  const d = new Date(t);
  return `${String(d.getFullYear()).slice(2)}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
}

// 장소 썸네일 — 주소가 없거나 안 열리면(더미 데이터) 회색 상자 대신 카테고리 색 + 아이콘
export function PlaceThumb({
  uri,
  category,
  style,
  iconSize = 22,
  onBroken,
}: {
  uri?: string | null;
  category?: string | null;
  style: StyleProp<ViewStyle & ImageStyle>;
  iconSize?: number;
  onBroken?: () => void; // 사진이 안 열려 색 면으로 바뀔 때(사진 위 글씨 색을 바꾸려는 쪽에서 씀)
}) {
  const [broken, setBroken] = useState(false);
  const tone = tones[CATEGORY_TONE[category ?? ""] ?? "blue"];
  if (uri && !broken) {
    return <Image
        source={imgSrc(uri)}
        style={style as StyleProp<ImageStyle>}
        resizeMode="cover"
        onError={() => {
          setBroken(true);
          onBroken?.();
        }}
      />;
  }
  return (
    <View style={[style as StyleProp<ViewStyle>, { backgroundColor: tone.bg, alignItems: "center", justifyContent: "center" }]}>
      <Ionicons name={PLACE_CATEGORY_ICON[category ?? ""] ?? "location"} size={iconSize} color={tone.fg} />
    </View>
  );
}
