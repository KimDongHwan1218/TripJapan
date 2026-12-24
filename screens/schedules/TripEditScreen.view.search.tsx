import React, { useEffect, useRef, useState } from "react";
import { View, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator, BackHandler, Keyboard, Modal, Alert, TextInput as RNTextInput } from "react-native";
import type { Schedule } from "@/contexts/TripContext";
import Text, { TextInput } from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MapView from "react-native-maps";
import { MAP_STYLE } from "@/config/mapStyle";
import { colors, radius, spacing } from "@/styles";
import { tones, type ToneKey } from "@/styles/tones";
import { getCityLabel } from "@/constants/cities";
import { localDay } from "@/domain/tripPhase";
import type { Place } from "./hooks/usePlaceSearch";
import TripEditScreenView from "./TripEditScreen.view";
import SortableScheduleList from "./components/SortableScheduleList";
import TimeSheet from "./components/TimeSheet";
import { SearchField } from "@/components/mix/SearchField";
import { BackButton } from "@/components/kit";
import NumberMarker from "@/components/NumberMarker";
import SelectedPin from "@/components/SelectedPin";

// 일정 편집 시안 E "검색 중심"(2026-10-29, 사용자: "일정 편집 자체랑 내부 검색 가시성이 안 좋다").
// A의 문제: 회색 작은 검색창, 결과가 검색창을 덮음, 고르기 → 지도 이동 → "일정 추가" 3단계,
//          찾는 중/결과 없음 표시 없음, 원어 이름, "편집 완료"가 화면 중간 글자.
// E: 검색창을 누르면 지도 대신 검색 전용 화면(추천 칩 → 결과). 결과는 지도 검색 → 타비 장소 순서로
//    구글 결과 먼저(DB name_ko 품질 문제), 종류 아이콘(숙소·역·음식), 줄마다 [+ 추가]로 바로 추가. 줄을 누르면 지도에서 미리 보기.
//    평소엔 지도(장소 아이콘 탭 = 선택) + 오늘 일정 목록.

// "00:00"은 시간 없음으로 저장된 값(domain/schedule과 같은 규칙)
const hhmm = (t?: string | null) => (t && !t.startsWith("00:00") ? t.slice(0, 5) : null);

type BaseProps = React.ComponentProps<typeof TripEditScreenView>;
type Props = BaseProps & {
  cityKey: string;
  /** 이 도시에서 저장한 곳(즐겨찾기) — 검색 빈 화면에서 바로 담기 */
  saved?: Place[];
  searching: boolean;
  onPoiClick: (poi: { coordinate: { latitude: number; longitude: number }; name: string; placeId: string }) => void;
  onQuickAdd: (place: Place) => Promise<void> | void;
  onRename: (id: number, name: string) => Promise<void> | void;
  // 성공 여부 — 실패면 골라 둔 시간을 그대로 둬서 다시 누르기만 하면 되게
  onAddPlaceAt: (time: string | null) => Promise<boolean>;
  onSetTime: (id: number, time: string | null) => Promise<void> | void;
};

const QUICK = ["호텔", "역", "라멘", "카페", "관광지"];

const KIND: Record<NonNullable<Place["kind"]>, { icon: keyof typeof Ionicons.glyphMap; tone: ToneKey }> = {
  hotel: { icon: "bed", tone: "purple" },
  station: { icon: "train", tone: "teal" },
  food: { icon: "restaurant", tone: "orange" },
  place: { icon: "location", tone: "blue" },
};

function fmtDay(dateStr: string) {
  const d = localDay(dateStr);
  return `${d.getMonth() + 1}.${d.getDate()} (${["일", "월", "화", "수", "목", "금", "토"][d.getDay()]})`;
}

// 검색어와 같은 부분을 굵게 — 결과가 왜 나왔는지 바로 보이게
function Highlight({ text, q }: { text: string; q: string }) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <Text style={styles.rowName} numberOfLines={1}>{text}</Text>;
  return (
    <Text style={styles.rowName} numberOfLines={1}>
      {text.slice(0, i)}
      <Text style={styles.rowNameHit}>{text.slice(i, i + q.length)}</Text>
      {text.slice(i + q.length)}
    </Text>
  );
}

export default function TripEditSearchView(p: Props) {
  const insets = useSafeAreaInsets();
  const inputRef = useRef<RNTextInput>(null);
  const [focused, setFocused] = useState(false);
  // 지도가 새로 준비될 때마다 +1 — 검색하고 돌아오면 지도가 다시 만들어져 선택 핀을 다시 찍어야 함(SelectedPin mapKey)
  const [mapKey, setMapKey] = useState(0);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
  const [renaming, setRenaming] = useState<{ id: number; name: string } | null>(null);
  // 시간 고르기: 새로 추가할 장소(new) 또는 이미 있는 일정(item)
  const [pendingTime, setPendingTime] = useState<string | null>(null);
  // 일정 줄의 ⋯ 메뉴 — 시간·이름·삭제를 한 곳에서
  const [menuFor, setMenuFor] = useState<Schedule | null>(null);
  const [timeTarget, setTimeTarget] = useState<{ kind: "new" } | { kind: "item"; id: number; time: string | null } | null>(null);

  const cur = p.schedulesByDay[p.currentDayIndex];
  const list = cur?.schedules ?? [];
  const cityKo = getCityLabel(p.cityKey);
  const dayLabel = cur ? `Day ${p.currentDayIndex + 1} · ${fmtDay(cur.day.date)}` : "일정 편집";
  // 결과 줄을 눌러 지도에서 보는 중이면 검색어가 있어도 지도 화면
  const [previewing, setPreviewing] = useState(false);
  const searchMode = focused || (p.query.length > 0 && !previewing);
  const q = p.query.trim();
  const tabi = p.searchResults.filter((r) => r.source !== "google");
  const google = p.searchResults.filter((r) => r.source === "google");

  const exitSearch = () => {
    Keyboard.dismiss();
    setFocused(false);
    p.onClearSearch();
  };

  // 검색 중 뒤로 키는 검색만 닫음 — 없으면 편집 화면까지 닫혀 일정 탭으로 튕겼음(2026-11-05 실기기)
  useEffect(() => {
    if (!searchMode) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      exitSearch();
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchMode]);

  const add = async (r: Place) => {
    const key = String(r.id);
    setAddingId(key);
    try {
      await p.onQuickAdd(r);
      setAddedIds((s) => new Set(s).add(key));
    } catch {
      // 실패 안내는 컨테이너가 Alert로 함 — 여기선 "추가됨"만 안 붙임
    } finally {
      setAddingId(null);
    }
  };

  const preview = (r: Place) => {
    Keyboard.dismiss();
    setFocused(false);
    setPreviewing(true);
    p.onSelectPlace(r); // 컨테이너가 좌표를 받아 지도 이동 + 선택 카드
  };

  // 컴포넌트(<Row />)가 아니라 함수로 부름 — 렌더마다 새 컴포넌트 타입이 생겨서 글자를 칠 때마다(검색 결과가 바뀔 때마다)
  // 줄이 전부 지워졌다 다시 만들어졌음(누르는 중 상태·추가 중 표시가 끊김, 2026-12-02 오토파일럿)
  const renderRow = (r: Place) => {
    const k = KIND[r.kind ?? "place"];
    const t = tones[k.tone];
    const key = String(r.id);
    const added = addedIds.has(key);
    return (
      <TouchableOpacity key={key} style={styles.row} onPress={() => preview(r)} activeOpacity={0.7} accessibilityRole="button">
        <View style={styles.rowIcon}>
          <Ionicons name={k.icon} size={18} color={t.fg} />
        </View>
        <View style={{ flex: 1 }}>
          <Highlight text={r.name} q={q} />
          <Text style={styles.rowSub} numberOfLines={1}>
            {r.address || " "}
          </Text>
        </View>
        {added ? (
          <View style={styles.addedTag}>
            <Ionicons name="checkmark" size={16} color={colors.successText} />
            <Text style={styles.addedText}>추가됨</Text>
          </View>
        ) : (
          <TouchableOpacity testID="place-add-btn" style={styles.addBtn} onPress={() => add(r)} disabled={addingId !== null} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${r.name} 일정에 추가`} accessibilityState={{ disabled: addingId !== null, busy: addingId === key }}>
            {addingId === key ? (
              <ActivityIndicator size="small" color={colors.textPrimary} />
            ) : (
              <Text style={styles.addText}>추가</Text>
            )}
          </TouchableOpacity>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <BackButton onPress={searchMode ? exitSearch : p.onDone} icon={searchMode ? "close" : "chevron-back"} />
        <Text style={styles.headerTitle} numberOfLines={1}>
          {searchMode ? `${cur ? `Day ${p.currentDayIndex + 1}` : ""}에 장소 추가` : dayLabel}
        </Text>
        <TouchableOpacity onPress={searchMode ? exitSearch : p.onDone} style={styles.headerDone} hitSlop={8} accessibilityRole="button">
          <Text style={styles.headerDoneText}>완료</Text>
        </TouchableOpacity>
      </View>

      {/* 검색창 — 눈에 띄게(흰 바탕 + 테두리, 누르면 진하게) */}
      <View style={styles.pad}>
        <SearchField
          ref={inputRef}
          placeholder={`${cityKo}에서 장소·호텔·맛집 찾기`}
          value={p.query}
          onChangeText={(v) => {
            setPreviewing(false);
            p.onChangeQuery(v);
          }}
          onSubmit={p.onSearch}
          onFocus={() => {
            setPreviewing(false);
            setFocused(true);
          }}
        />
      </View>

      {searchMode ? (
        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xxl }}>
          {q.length < 2 ? (
            <>
            {p.saved?.length ? (
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, styles.pad]}>저장한 곳 · {cityKo}</Text>
                {p.saved.slice(0, 20).map(renderRow)}
              </View>
            ) : null}
            <View style={styles.pad}>
              <Text style={styles.sectionLabel}>이런 걸 찾아보세요</Text>
              <View style={styles.chips}>
                {QUICK.map((w) => (
                  <TouchableOpacity key={w} style={styles.chip} onPress={() => p.onChangeQuery(w)} activeOpacity={0.7} accessibilityRole="button">
                    <Text style={styles.chipText}>{w}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.tip}>찾는 곳이 없으면 지도에서 장소 아이콘을 누르거나 원하는 위치를 눌러 추가할 수 있어요.</Text>
            </View>
            </>
          ) : p.searching && p.searchResults.length === 0 ? (
            <View style={styles.state}>
              <ActivityIndicator color={colors.neutral500} />
              <Text style={styles.stateText}>찾는 중…</Text>
            </View>
          ) : p.searchResults.length === 0 ? (
            <View style={styles.state}>
              <Text style={styles.stateTitle}>‘{q}’ 결과가 없어요</Text>
              <Text style={styles.stateText}>다른 이름으로 찾거나, 지도에서 눌러 직접 추가해보세요</Text>
            </View>
          ) : (
            <>
              {google.length > 0 && (
                <View style={styles.section}>
                  {google.map(renderRow)}
                </View>
              )}
              {tabi.length > 0 && (
                <View style={styles.section}>
                  <Text style={[styles.sectionLabel, styles.pad]}>niru에 있는 장소</Text>
                  {tabi.map(renderRow)}
                </View>
              )}
            </>
          )}
        </ScrollView>
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.mapWrap}>
            <MapView
              customMapStyle={MAP_STYLE}
              ref={p.mapRef}
              onMapReady={() => setMapKey((n) => n + 1)}
              style={StyleSheet.absoluteFillObject}
              region={p.mapRegion ?? undefined}
              showsUserLocation
              showsMyLocationButton={false}
              toolbarEnabled={false}
              onPoiClick={(e) => p.onPoiClick(e.nativeEvent as any)}
              onPress={(e) => {
                if (e.nativeEvent.action !== "marker-press") p.onMapLongPress(e.nativeEvent.coordinate);
              }}
            >
              {list
                .filter((s) => s.latitude !== null && s.longitude !== null)
                .map((s, i) => (
                  <NumberMarker key={s.id} latitude={s.latitude!} longitude={s.longitude!} n={i + 1} />
                ))}
              {p.selectedPlace && Number.isFinite(p.selectedPlace.latitude) && (
                <SelectedPin latitude={p.selectedPlace.latitude} longitude={p.selectedPlace.longitude} name={p.selectedPlace.name} mapKey={mapKey} />
              )}
            </MapView>
            {p.selectedPlace && (
              <View style={styles.pickCard}>
                <TouchableOpacity onPress={p.onClearSearch} style={styles.closeBtn} hitSlop={6} accessibilityRole="button" accessibilityLabel="취소">
                  <Ionicons name="close" size={20} color={colors.textTertiary} />
                </TouchableOpacity>
                <View style={{ flex: 1 }}>
                  <Text style={styles.pickName} numberOfLines={1}>{p.selectedPlace.name}</Text>
                  {p.selectedPlace.address ? <Text style={styles.rowSub} numberOfLines={1}>{p.selectedPlace.address}</Text> : null}
                </View>
                <TouchableOpacity onPress={() => setTimeTarget({ kind: "new" })} style={styles.ghostBtn} hitSlop={6} accessibilityRole="button" accessibilityLabel={pendingTime ? `시간 ${pendingTime}, 바꾸기` : "시간 정하기"}>
                  <Ionicons name="time-outline" size={16} color={pendingTime ? colors.textPrimary : colors.textTertiary} />
                  <Text style={[styles.ghostText, pendingTime ? { color: colors.textPrimary } : null]}>{pendingTime ?? "시간"}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={async () => {
                    // 예전엔 실패해도 시간을 지워, 다시 누르면 시간 없이 들어가거나 시간을 또 골라야 했음(코드 리뷰)
                    // → 성공했을 때만 비움. 고른 장소도 container가 성공했을 때만 비움
                    if (await p.onAddPlaceAt(pendingTime)) setPendingTime(null);
                  }}
                  disabled={p.addingPlace}
                  style={styles.primaryBtn}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={`${p.selectedPlace.name} 일정에 추가`}
                  accessibilityState={{ disabled: p.addingPlace, busy: p.addingPlace }}
                >
                  {p.addingPlace ? <ActivityIndicator size="small" color={colors.textWhite} /> : <Text style={styles.primaryText}>추가</Text>}
                </TouchableOpacity>
              </View>
            )}
          </View>
          <View style={styles.listHead}>
            <Text style={styles.listTitle}>일정 {list.length}곳</Text>
          </View>
          <View style={styles.pad}>
            {list.length === 0 ? (
              <TouchableOpacity style={styles.emptyAdd} onPress={() => inputRef.current?.focus()} activeOpacity={0.7} accessibilityRole="button">
                <Ionicons name="add-circle-outline" size={22} color={colors.textSecondary} />
                <Text style={styles.emptyAddText}>첫 장소를 검색해서 추가해보세요</Text>
              </TouchableOpacity>
            ) : (
              <SortableScheduleList schedules={list} segments={p.segments} onReorder={p.onReorder} onDelete={p.onDelete} onMore={setMenuFor} />
            )}
          </View>
          <View style={{ height: insets.bottom + spacing.xl }} />
        </ScrollView>
      )}
      <Modal visible={!!menuFor} transparent animationType="slide" onRequestClose={() => setMenuFor(null)}>
        <TouchableOpacity style={styles.menuBack} activeOpacity={1} onPress={() => setMenuFor(null)} accessibilityRole="button" accessibilityLabel="닫기" />
        <View style={[styles.menuSheet, { paddingBottom: insets.bottom + spacing.lg }]}>
          <Text style={styles.menuTitle} numberOfLines={1}>{menuFor?.activity}</Text>
          {[
            { icon: "time-outline" as const, label: hhmm(menuFor?.time) ? `시간 바꾸기 (${hhmm(menuFor?.time)})` : "시간 정하기", run: (s: Schedule) => setTimeTarget({ kind: "item", id: s.id, time: hhmm(s.time) }) },
            { icon: "pencil-outline" as const, label: "이름 바꾸기", run: (s: Schedule) => setRenaming({ id: s.id, name: s.activity }) },
            {
              icon: "trash-outline" as const,
              label: "삭제",
              danger: true,
              run: (s: Schedule) =>
                Alert.alert("일정을 삭제할까요?", s.activity, [
                  { text: "취소", style: "cancel" },
                  { text: "삭제", style: "destructive", onPress: () => p.onDelete(s.id) },
                ]),
            },
          ].map((m) => (
            <TouchableOpacity
              key={m.label}
              style={styles.menuRow}
              activeOpacity={0.7}
              accessibilityRole="button"
              onPress={() => {
                const s = menuFor;
                setMenuFor(null);
                if (s) m.run(s);
              }}
            >
              <Ionicons name={m.icon} size={22} color={m.danger ? colors.danger : colors.textPrimary} />
              <Text style={[styles.menuText, m.danger && { color: colors.danger }]}>{m.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </Modal>
      <TimeSheet
        visible={!!timeTarget}
        title={timeTarget?.kind === "item" ? "일정 시간" : "몇 시에 갈까요?"}
        value={timeTarget?.kind === "item" ? timeTarget.time : pendingTime}
        onClose={() => setTimeTarget(null)}
        onSave={(v) => {
          if (timeTarget?.kind === "item") p.onSetTime(timeTarget.id, v);
          else setPendingTime(v);
          setTimeTarget(null);
        }}
      />
      <Modal visible={!!renaming} transparent animationType="fade" onRequestClose={() => setRenaming(null)}>
        <View style={styles.renameBack}>
          <View style={styles.renameBox}>
            <Text style={styles.renameTitle}>이름 바꾸기</Text>
            <TextInput
              autoFocus
              style={styles.renameInput}
              value={renaming?.name ?? ""}
              onChangeText={(name: string) => setRenaming((r) => (r ? { ...r, name } : r))}
              selectTextOnFocus
            />
            <View style={styles.renameBtns}>
              <TouchableOpacity onPress={() => setRenaming(null)} style={styles.ghostBtn} hitSlop={6} accessibilityRole="button">
                <Text style={styles.ghostText}>닫기</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.primaryBtn}
                disabled={!renaming?.name.trim()}
                accessibilityRole="button"
                accessibilityState={{ disabled: !renaming?.name.trim() }}
                onPress={() => {
                  if (renaming) p.onRename(renaming.id, renaming.name.trim());
                  setRenaming(null);
                }}
              >
                <Text style={styles.primaryText}>저장</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  menuBack: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  menuSheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingTop: spacing.xl, paddingHorizontal: spacing.gutter },
  menuTitle: { fontSize: 18, lineHeight: 25, fontWeight: "700", color: colors.textPrimary, marginBottom: spacing.sm },
  menuRow: { flexDirection: "row", alignItems: "center", gap: 14, height: 56 },
  menuText: { fontSize: 16, lineHeight: 23, fontWeight: "500", color: colors.textPrimary },
  renameBack: { flex: 1, justifyContent: "center", paddingHorizontal: spacing.gutter, backgroundColor: "rgba(0,0,0,0.4)" },
  renameBox: { padding: 20, gap: 12, borderRadius: radius.lg, backgroundColor: colors.surface },
  renameTitle: { fontSize: 16, lineHeight: 23, fontWeight: "700", color: colors.textPrimary },
  renameInput: { height: 48, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, fontSize: 14, color: colors.textPrimary },
  renameBtns: { flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 8 },
  screen: { flex: 1, backgroundColor: colors.surface },
  pad: { paddingHorizontal: spacing.gutter },
  header: { height: 56, flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.sm },
  headerBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, fontSize: 16, lineHeight: 23, fontWeight: "700", color: colors.textPrimary, textAlign: "center" },
  headerDone: { minWidth: 44, height: 44, alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.sm },
  headerDoneText: { fontSize: 16, lineHeight: 24, fontWeight: "700", color: colors.textPrimary },

  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    height: 52,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
  },
  searchOn: { borderColor: colors.textPrimary, borderWidth: 1.5 },
  searchInput: { flex: 1, fontSize: 16, color: colors.textPrimary, paddingVertical: 0 },

  section: { marginTop: spacing.lg },
  sectionLabel: { fontSize: 13, lineHeight: 18, fontWeight: "700", color: colors.textTertiary, marginTop: spacing.lg, marginBottom: spacing.xs },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.sm },
  chip: { height: 40, paddingHorizontal: spacing.lg, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border, justifyContent: "center" },
  chipText: { fontSize: 14, lineHeight: 21, fontWeight: "600", color: colors.textPrimary },
  tip: { fontSize: 13, lineHeight: 20, color: colors.textTertiary, marginTop: spacing.xl },
  state: { alignItems: "center", paddingTop: spacing.xxl, gap: spacing.sm, paddingHorizontal: spacing.gutter },
  stateTitle: { fontSize: 16, lineHeight: 24, fontWeight: "700", color: colors.textPrimary },
  stateText: { fontSize: 14, lineHeight: 20, color: colors.textTertiary, textAlign: "center" },

  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 68, paddingHorizontal: spacing.gutter },
  // 바탕은 무채색, 색은 글리프에만(토스형 규칙 2)
  rowIcon: { width: 40, height: 40, borderRadius: radius.md, borderCurve: "continuous", backgroundColor: colors.neutral100, alignItems: "center", justifyContent: "center" },
  rowName: { fontSize: 16, lineHeight: 24, fontWeight: "500", color: colors.textPrimary },
  rowNameHit: { fontWeight: "700", color: colors.textPrimary },
  rowSub: { fontSize: 13, lineHeight: 18, color: colors.textTertiary },
  addBtn: { minWidth: 44, height: 44, alignItems: "center", justifyContent: "center" }, // 테두리 없이 글자만(2026-11-08 사용자)
  addText: { fontSize: 14, lineHeight: 20, fontWeight: "600", color: colors.textPrimary },
  addedTag: { flexDirection: "row", alignItems: "center", gap: 2, minWidth: 64, justifyContent: "center" },
  addedText: { fontSize: 13, lineHeight: 18, fontWeight: "600", color: colors.successText },

  mapWrap: { height: 320, marginTop: spacing.md, backgroundColor: colors.neutral100 },
  pickCard: {
    position: "absolute",
    left: spacing.gutter,
    right: spacing.gutter,
    bottom: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.divider,
    padding: spacing.md,
  },
  pickName: { fontSize: 16, lineHeight: 24, fontWeight: "700", color: colors.textPrimary },
  ghostBtn: { height: 40, paddingHorizontal: spacing.md, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  closeBtn: { width: 32, height: 40, alignItems: "center", justifyContent: "center" },
  ghostText: { fontSize: 14, lineHeight: 20, fontWeight: "600", color: colors.textSecondary },
  primaryBtn: { height: 40, minWidth: 64, paddingHorizontal: spacing.lg, borderRadius: radius.full, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  primaryText: { fontSize: 14, lineHeight: 21, fontWeight: "700", color: colors.textWhite },

  listHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: spacing.gutter, paddingTop: spacing.xl, paddingBottom: spacing.sm },
  listTitle: { fontSize: 18, lineHeight: 26, fontWeight: "700", color: colors.textPrimary },
  emptyAdd: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 56 },
  emptyAddText: { fontSize: 14, lineHeight: 21, color: colors.textSecondary },

  numDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.surface },
  numDotText: { fontSize: 12, lineHeight: 16, fontWeight: "700", color: colors.textWhite },
});
