import React from "react";
import { imgSrc } from "@/utils/photoUrl";
import { View, TouchableOpacity, ScrollView, StyleSheet, FlatList, Image, ActivityIndicator } from "react-native";
import Text, { TextInput } from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MapView, { Marker } from "react-native-maps";
import { MAP_STYLE } from "@/config/mapStyle";

import { colors, spacing, radius } from "@/styles";
import { corner, iconSize, text } from "@/styles/foundation";
import type { Schedule, TripDay } from "@/contexts/TripContext";
import type { Place } from "./hooks/usePlaceSearch";
import type { RouteSegment } from "@/hooks/useRouteInfo";
import SortableScheduleList from "./components/SortableScheduleList";
import { BackButton } from "@/components/kit";
import NumberMarker from "@/components/NumberMarker";

type DaySchedule = {
  day: TripDay;
  schedules: Schedule[];
};

type Props = {
  schedulesByDay: DaySchedule[];
  currentDayIndex: number;

  // 검색
  query: string;
  onChangeQuery: (text: string) => void;
  onSearch: () => void;
  searchResults: Place[];
  selectedPlace: Place | null;
  onSelectPlace: (place: Place) => void;
  onClearSearch: () => void;
  onAddPlace: () => void;
  addingPlace: boolean;

  // 지도
  mapRef: React.RefObject<MapView | null>;
  mapRegion: { latitude: number; longitude: number; latitudeDelta: number; longitudeDelta: number } | null;
  onMapLongPress: (coordinate: { latitude: number; longitude: number }) => void;

  // 일정 조작
  onReorder: (newOrder: Schedule[]) => void;
  onDelete: (scheduleId: number) => void;
  segments?: (RouteSegment | undefined)[];

  onDone: () => void;
};

export default function TripEditScreenView({
  schedulesByDay,
  currentDayIndex,
  query,
  onChangeQuery,
  onSearch,
  searchResults,
  selectedPlace,
  onSelectPlace,
  onClearSearch,
  onAddPlace,
  addingPlace,
  mapRef,
  mapRegion,
  onMapLongPress,
  onReorder,
  onDelete,
  segments,
  onDone,
}: Props) {
  const insets = useSafeAreaInsets();
  const currentDay = schedulesByDay[currentDayIndex];
  const currentSchedules = currentDay?.schedules ?? [];

  // 지도에 표시할 마커: 현재 일정 + 검색 결과
  const scheduleMarkers = currentSchedules.filter(
    (s) => s.latitude !== null && s.longitude !== null
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* 상단 검색 바 */}
      <View style={styles.searchBar}>
        <BackButton onPress={onDone} />

        <View style={styles.searchInputWrap}>
          <TextInput
            style={styles.searchInput}
            placeholder="관광지를 검색하세요"
            placeholderTextColor={colors.textTertiary}
            value={query}
            onChangeText={onChangeQuery}
            onSubmitEditing={onSearch}
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
        </View>

        <TouchableOpacity style={styles.searchIcon} onPress={onSearch} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="장소 검색" hitSlop={HIT_SLOP}>
          <Ionicons name="search-outline" size={iconSize.m} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* 검색 결과 드롭다운 */}
      {searchResults.length > 0 && (
        <View style={styles.searchDropdown}>
          <FlatList
            keyboardShouldPersistTaps="handled"
            data={searchResults}
            keyExtractor={(item) => item.id.toString()}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.searchResultItem}
                onPress={() => onSelectPlace(item)}
                activeOpacity={0.7}
              >
                {item.thumbnail_url ? (
                  <Image source={imgSrc(item.thumbnail_url)} style={styles.resultThumb} />
                ) : (
                  <View style={[styles.resultThumb, styles.resultThumbPlaceholder]}>
                    <Ionicons name="location-outline" size={iconSize.m} color={colors.neutral300} />
                  </View>
                )}
                <View style={styles.resultInfo}>
                  <View style={styles.resultNameRow}>
                    <Text style={styles.resultName} numberOfLines={1}>{item.name}</Text>
                    {item.avg_rating != null && (
                      <View style={styles.resultRatingRow}>
                        <Ionicons name="star" size={iconSize.s} color={colors.warning} />
                        <Text style={styles.resultRatingText}>{item.avg_rating.toFixed(1)}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.resultAddress} numberOfLines={1}>{item.address}</Text>
                </View>
              </TouchableOpacity>
            )}
          />
        </View>
      )}

      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* 지도 */}
        <View style={styles.mapContainer}>
          <MapView
            customMapStyle={MAP_STYLE}
            ref={mapRef}
            style={styles.map}
            region={mapRegion ?? undefined}
            showsUserLocation
            showsMyLocationButton={false}
            onLongPress={(e) => onMapLongPress(e.nativeEvent.coordinate)}
          >
            {/* 일정 번호 점 마커 */}
            {scheduleMarkers.map((s, i) => (
              <NumberMarker key={s.id} latitude={s.latitude!} longitude={s.longitude!} n={i + 1} title={s.activity} />
            ))}

            {/* 검색 선택 장소 — 작은 원형 마커 */}
            {selectedPlace && (
              <Marker
                coordinate={{ latitude: selectedPlace.latitude, longitude: selectedPlace.longitude }}
                anchor={{ x: 0.5, y: 0.5 }}
                tracksViewChanges={false} // 깜빡임 방지(NumberMarker 참고). 내용이 고정된 점이라 추적 불필요
              >
                <View style={styles.searchDot} />
              </Marker>
            )}
          </MapView>
        </View>

        {/* 선택된 장소 추가 배너 */}
        {selectedPlace && (
          <View style={styles.selectedPlaceBanner}>
            <View style={styles.selectedPlaceInfo}>
              <Ionicons name="location" size={iconSize.s} color={colors.primary} />
              <Text style={styles.selectedPlaceName} numberOfLines={1}>
                {selectedPlace.name}
              </Text>
            </View>
            <View style={styles.selectedPlaceActions}>
              <TouchableOpacity onPress={onClearSearch} style={styles.cancelBtn} activeOpacity={0.7} hitSlop={HIT_SLOP_V}>
                <Text style={styles.cancelBtnText}>취소</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={onAddPlace}
                disabled={addingPlace}
                style={styles.addPlaceBtn}
                activeOpacity={0.7}
                hitSlop={HIT_SLOP_V}
              >
                {addingPlace ? (
                  <ActivityIndicator size="small" color={colors.textWhite} />
                ) : (
                  <Text style={styles.addPlaceBtnText}>일정 추가</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* 날짜 헤더 */}
        {currentDay && (
          <View style={styles.dateSectionHeader}>
            <Text style={styles.dateSectionTitle}>
              Day {currentDayIndex + 1} | {formatDate(currentDay.day.date)}
            </Text>
          </View>
        )}

        {/* 정렬 가능한 일정 목록 */}
        <View style={styles.listArea}>
          <SortableScheduleList
            schedules={currentSchedules}
            segments={segments}
            onReorder={onReorder}
            onDelete={onDelete}
          />
        </View>

        {/* 편집 완료 */}
        <TouchableOpacity style={styles.doneRow} onPress={onDone} activeOpacity={0.7}>
          <Text style={styles.doneText}>편집 완료</Text>
        </TouchableOpacity>

        <View style={{ height: insets.bottom + spacing.lg }} />
      </ScrollView>
    </View>
  );
}

function formatDate(dateStr: string): string {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString("ko-KR", {
      month: "numeric",
      day: "numeric",
      weekday: "short",
    });
  } catch {
    return dateStr;
  }
}

// 누르는 영역 44 이상: 검색 아이콘은 20 + 패딩 4×2 = 28이라 사방 8씩, 취소·일정 추가 알약은 높이 약 37이라 위아래 4씩 넓힘
const HIT_SLOP = { top: spacing.sm, bottom: spacing.sm, left: spacing.sm, right: spacing.sm };
const HIT_SLOP_V = { top: spacing.xs, bottom: spacing.xs };

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },

  // 검색 바
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    gap: spacing.sm,
  },
  searchInputWrap: {
    flex: 1,
    backgroundColor: colors.neutral100,
    borderRadius: corner.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  // TextInput에 lineHeight를 주면 안드로이드에서 글자가 위로 쏠려 크기만 단계에서 가져온다
  searchInput: {
    fontSize: text.t6.fontSize,
    color: colors.textPrimary,
    padding: 0,
    margin: 0,
  },
  searchIcon: {
    padding: spacing.xs,
  },

  // 검색 드롭다운
  // top 60(검색 바 아래에 붙이는 자리)·maxHeight 220(결과 약 3줄 반)은 간격이 아니라 배치 값이라 토큰으로 바꾸지 않음
  searchDropdown: {
    position: "absolute",
    top: 60,
    left: 0,
    right: 0,
    backgroundColor: colors.surface,
    zIndex: 999,
    elevation: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    maxHeight: 220,
    // foundation.float(0.15·8)보다 옅게: 지도 위 떠 있는 버튼이 아니라 바에 붙은 목록이라 그림자가 진하면 무거워 보임
    shadowColor: colors.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  searchResultItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    gap: spacing.md,
  },
  // 44 = 결과 한 줄(이름 + 주소) 높이에 맞춘 작은 썸네일. express.thumb(64)는 글 목록용이라 쓰면 줄이 너무 높아짐
  resultThumb: {
    width: 44,
    height: 44,
    borderRadius: corner.small,
    backgroundColor: colors.neutral100,
  },
  resultThumbPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
  },
  resultInfo: { flex: 1 },
  resultNameRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  resultName: { fontSize: text.t6.fontSize, lineHeight: text.t6.lineHeight, fontWeight: "600", color: colors.textPrimary, flexShrink: 1 },
  resultRatingRow: { flexDirection: "row", alignItems: "center", gap: spacing.xxs },
  resultRatingText: { fontSize: text.t8.fontSize, lineHeight: text.t8.lineHeight, fontWeight: "700", color: colors.textSecondary },
  resultAddress: { fontSize: text.t8.fontSize, lineHeight: text.t8.lineHeight, color: colors.textTertiary, marginTop: spacing.xxs },

  // 지도 — 높이 280은 위 검색 바·아래 목록과 나누는 화면 배치 값(토큰 아님)
  mapContainer: {
    height: 280,
    backgroundColor: colors.neutral100,
  },
  map: { flex: 1 },

  // 선택된 장소 배너
  selectedPlaceBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    gap: spacing.sm,
  },
  selectedPlaceInfo: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  selectedPlaceName: {
    flex: 1,
    fontSize: text.t6.fontSize,
    lineHeight: text.t6.lineHeight,
    fontWeight: "600",
    color: colors.textPrimary,
  },
  selectedPlaceActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  // 높이 약 37 알약 — radius 규칙(40 이하 = sm 또는 full)에 맞춰 lg(20) → full. 높이의 절반을 넘으면 같은 모양이라 화면은 그대로
  cancelBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: corner.full,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cancelBtnText: {
    fontSize: text.t6.fontSize,
    lineHeight: text.t6.lineHeight,
    color: colors.textSecondary,
    fontWeight: "500",
  },
  addPlaceBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: corner.full,
    minWidth: 72, // 로딩 표시로 바뀔 때 버튼 폭이 줄어 옆 "취소"가 움직이지 않게
    alignItems: "center",
  },
  addPlaceBtnText: {
    fontSize: text.t6.fontSize,
    lineHeight: text.t6.lineHeight,
    fontWeight: "700",
    color: colors.textWhite,
  },

  // 날짜 헤더
  dateSectionHeader: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  dateSectionTitle: {
    fontSize: text.t6.fontSize,
    lineHeight: text.t6.lineHeight,
    fontWeight: "700",
    color: colors.textPrimary,
  },

  // 일정 목록
  listArea: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    backgroundColor: colors.background,
  },

  // 지도 마커 — 검색으로 고른 장소. 번호 핀(NumberMarker, primary 빨강)과 구분하려고 옅은 빨강을 씀.
  // 맞는 색 토큰이 없고(primary·danger는 번호 핀과 같아 보임) 지도 위 점 하나라 그대로 둠
  searchDot: {
    width: 14, height: 14, borderRadius: corner.full,
    backgroundColor: "#FF6B6B",
    borderWidth: 2, borderColor: colors.surface,
  },

  // 편집 완료
  doneRow: {
    alignItems: "center",
    paddingVertical: spacing.gutter,
  },
  doneText: {
    fontSize: text.t5.fontSize,
    lineHeight: text.t5.lineHeight,
    fontWeight: "700",
    color: colors.textTertiary,
  },
});
