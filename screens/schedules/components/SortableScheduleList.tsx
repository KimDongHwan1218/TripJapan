import React, { useState, useRef, useEffect, useMemo } from "react";
import { View, TouchableOpacity, StyleSheet, PanResponder, Animated, LayoutAnimation, Alert } from "react-native";
import Text from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing, radius } from "@/styles";
import { iconSize, text, ui } from "@/styles/foundation";
import { getScheduleSubtitle } from "@/domain/schedule";
import type { Schedule } from "@/contexts/TripContext";
import type { RouteSegment } from "@/hooks/useRouteInfo";

// (옛 Android용 setLayoutAnimationEnabledExperimental 호출은 지움 — New Architecture에선 아무 일도 안 하고
//  매번 경고만 찍었음. LayoutAnimation은 켜는 설정 없이도 동작)

const ITEM_HEIGHT = 72;

interface Props {
  schedules: Schedule[];
  segments?: (RouteSegment | undefined)[];
  onReorder: (newOrder: Schedule[]) => void;
  onDelete: (scheduleId: number) => void;
  // 있으면 줄 오른쪽 버튼 하나(⋯)로 시간·이름·삭제를 고르는 메뉴를 연다(부모가 메뉴를 그림)
  onMore?: (item: Schedule) => void;
}

// "00:00"은 시간 없음
const hhmm = (t?: string | null) => (t && !t.startsWith("00:00") ? t.slice(0, 5) : null);

export default function SortableScheduleList({ schedules, segments, onReorder, onDelete, onMore }: Props) {
  const [items, setItems] = useState<Schedule[]>(schedules);
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const itemsRef = useRef<Schedule[]>(schedules);
  const draggingIdRef = useRef<number | null>(null);
  const hoverIndexRef = useRef<number | null>(null);
  const containerPageYRef = useRef(0);
  const ghostY = useRef(new Animated.Value(0)).current;
  const containerRef = useRef<View>(null);
  // 줄마다 실제 y(컨테이너 기준). 예전엔 index × ITEM_HEIGHT로 계산했는데 줄 사이 이동 구간(도보 n분 · 거리) 줄이
  // 있으면 그만큼 어긋나서, 일정이 3~4개만 넘어도 놓은 자리보다 한두 칸 위에 들어갔음(2026-12-02 오토파일럿)
  const rowYRef = useRef<number[]>([]);
  const rowY = (i: number) => rowYRef.current[i] ?? i * ITEM_HEIGHT;
  // 손가락 y에 가장 가까운 줄(줄 가운데 기준)
  const nearestIndex = (relY: number, count: number) => {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < count; i++) {
      const d = Math.abs(relY - (rowY(i) + ITEM_HEIGHT / 2));
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  };

  useEffect(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setItems(schedules);
    itemsRef.current = schedules;
  }, [schedules]);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  // 드래그 중 실시간 순서 미리보기
  const displayItems = useMemo(() => {
    if (draggingId === null || hoverIndex === null) return items;
    const fromIdx = items.findIndex((i) => i.id === draggingId);
    if (fromIdx === -1 || fromIdx === hoverIndex) return items;
    const arr = [...items];
    const [el] = arr.splice(fromIdx, 1);
    arr.splice(hoverIndex, 0, el);
    return arr;
  }, [items, draggingId, hoverIndex]);

  // 드래그 중인 아이템 데이터 (ghost용)
  const draggingItem = draggingId !== null ? items.find((i) => i.id === draggingId) ?? null : null;

  const handleDelete = (item: Schedule) => {
    Alert.alert("일정을 삭제할까요?", "", [
      { text: "취소", style: "cancel" },
      { text: "삭제", style: "destructive", onPress: () => onDelete(item.id) },
    ]);
  };

  const buildPanResponder = (itemId: number) =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,

      onPanResponderGrant: () => {
        containerRef.current?.measure((_x, _y, _w, _h, _px, pageY) => {
          containerPageYRef.current = pageY;
        });
        const fromIdx = itemsRef.current.findIndex((i) => i.id === itemId);
        draggingIdRef.current = itemId;
        hoverIndexRef.current = fromIdx;
        ghostY.setValue(rowY(fromIdx));
        setDraggingId(itemId);
        setHoverIndex(fromIdx);
      },

      onPanResponderMove: (evt) => {
        if (draggingIdRef.current === null) return;
        const relY = evt.nativeEvent.pageY - containerPageYRef.current;
        ghostY.setValue(relY - ITEM_HEIGHT / 2);

        const newHover = nearestIndex(relY, itemsRef.current.length);
        if (newHover !== hoverIndexRef.current) {
          hoverIndexRef.current = newHover;
          setHoverIndex(newHover);
        }
      },

      onPanResponderRelease: () => {
        const draggedId = draggingIdRef.current;
        const to = hoverIndexRef.current;

        if (draggedId !== null && to !== null) {
          const from = itemsRef.current.findIndex((i) => i.id === draggedId);
          if (from !== -1 && from !== to) {
            const newItems = [...itemsRef.current];
            const [removed] = newItems.splice(from, 1);
            newItems.splice(to, 0, removed);
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            setItems(newItems);
            itemsRef.current = newItems;
            onReorder(newItems);
          }
        }

        draggingIdRef.current = null;
        hoverIndexRef.current = null;
        setDraggingId(null);
        setHoverIndex(null);
      },

      onPanResponderTerminate: () => {
        draggingIdRef.current = null;
        hoverIndexRef.current = null;
        setDraggingId(null);
        setHoverIndex(null);
      },
    });

  return (
    <View
      ref={containerRef}
      style={{ position: "relative" }}
      onLayout={() => {
        containerRef.current?.measure((_x, _y, _w, _h, _px, pageY) => {
          containerPageYRef.current = pageY;
        });
      }}
    >
      {displayItems.map((item, idx) => {
        const isActive = item.id === draggingId;
        const segment = segments?.[idx];
        const panHandlers = buildPanResponder(item.id).panHandlers;

        return (
          <React.Fragment key={item.id}>
            <View
              style={[styles.item, isActive && styles.itemHidden]}
              onLayout={(e) => {
                rowYRef.current[idx] = e.nativeEvent.layout.y;
              }}
            >
              <View
                {...panHandlers}
                style={styles.dragHandle}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessible
                accessibilityLabel={`${item.activity} 순서 바꾸기 손잡이`}
                accessibilityHint="길게 끌어 위아래로 옮겨요"
              >
                <Ionicons name="reorder-three" size={iconSize.l} color={colors.neutral300} />
              </View>
              <View style={styles.numBadge}>
                <Text style={styles.numText}>{idx + 1}</Text>
              </View>
              <View style={styles.info}>
                <Text style={styles.activityText} numberOfLines={1}>{item.activity}</Text>
                {/* 이름 아래엔 시간만(주소는 필요 없음, 2026-11-14 사용자) */}
                {hhmm(item.time) ? <Text style={styles.placeText}>{hhmm(item.time)}</Text> : null}
              </View>
              {onMore ? (
                <TouchableOpacity style={styles.moreBtn} onPress={() => onMore(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityLabel={`${item.activity} 편집`}>
                  <Ionicons name="ellipsis-horizontal" size={iconSize.m} color={colors.textTertiary} />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => handleDelete(item)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.activity} 삭제`}
                >
                  <Text style={styles.deleteBtnText}>삭제</Text>
                </TouchableOpacity>
              )}
            </View>

            {idx < displayItems.length - 1 && segment && (
              <View style={styles.connector}>
                <View style={styles.connectorLine} />
                {/* 끄는 동안엔 순서가 바뀌어 구간 숫자가 맞지 않음 — 자리(높이)는 두고 글자만 숨김 */}
                <Text style={[styles.connectorText, draggingId !== null && styles.itemHidden]}>{segment.duration} · {segment.distance}</Text>
                <View style={styles.connectorLine} />
              </View>
            )}
          </React.Fragment>
        );
      })}

      {/* 드래그 중 손가락 따라다니는 ghost */}
      {draggingItem && (
        <Animated.View
          style={[styles.item, styles.ghost, { transform: [{ translateY: ghostY }] }]}
          pointerEvents="none"
        >
          <Ionicons name="reorder-three" size={iconSize.l} color={colors.neutral300} />
          <View style={styles.numBadge}>
            <Text style={styles.numText}>
              {(hoverIndex ?? 0) + 1}
            </Text>
          </View>
          <View style={styles.info}>
            <Text style={styles.activityText} numberOfLines={1}>{draggingItem.activity}</Text>
            {/* 원래 줄과 같게 시간만 — 예전엔 ghost만 메모·주소(getScheduleSubtitle)를 보여 집는 순간 둘째 줄 글자가 바뀌었음(화면 테스트 90차 의심점) */}
            {hhmm(draggingItem.time) ? <Text style={styles.placeText}>{hhmm(draggingItem.time)}</Text> : null}
          </View>
        </Animated.View>
      )}

      {items.length === 0 && (
        <Text style={styles.empty}>일정이 없어요. 지도에서 장소를 추가해 보세요.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  item: {
    height: ITEM_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    gap: spacing.md,
  },
  // 드래그 중 원래 자리는 투명하게
  itemHidden: { opacity: 0 },
  // 손가락 따라다니는 ghost — 드래그 중임을 알리는 용도로만 카드+그림자 사용
  ghost: {
    position: "absolute",
    left: 0,
    right: 0,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderBottomWidth: 0,
    opacity: 0.95,
    shadowColor: colors.shadow,
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 10,
    zIndex: 10,
  },
  dragHandle: { paddingVertical: spacing.xs, paddingHorizontal: spacing.xxs },
  numBadge: {
    // 번호 원 26은 크기라 그대로(목록 왼쪽 정렬 기준).
    width: 26, height: 26, borderRadius: radius.md, borderCurve: "continuous",
    backgroundColor: colors.primary,
    alignItems: "center", justifyContent: "center",
  },
  numText: { ...text.t6, fontWeight: "700", color: colors.textWhite },
  info: { flex: 1 },
  activityText: { ...text.t6, fontWeight: "600", color: ui.ink },
  placeText: { ...text.t8, fontWeight: "400", marginTop: spacing.xxs },
  moreBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  deleteBtn: { paddingHorizontal: spacing.xs },
  deleteBtnText: { ...text.t8, fontWeight: "500" },

  connector: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: spacing.lg, marginBottom: spacing.sm, gap: spacing.sm,
  },
  connectorLine: { flex: 1, height: 1, backgroundColor: colors.neutral100 },
  connectorText: { ...text.t8, fontWeight: "500" },

  empty: {
    ...text.t8, fontWeight: "400",
    textAlign: "center", paddingVertical: spacing.xl,
  },
});
