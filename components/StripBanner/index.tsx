import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState, FlatList, Image, Linking, NativeScrollEvent, NativeSyntheticEvent, StyleSheet, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { NavigationContext, useNavigation } from "@react-navigation/native";
import Text from "@/components/ui/Text";
import { kit, Press, type } from "@/components/kit";
import { corner, fine, iconSize, stripBanner, ui } from "@/styles/foundation";
import { spacing } from "@/styles/spacing";
import { colors } from "@/styles/colors";
import { tones } from "@/styles/tones";
import {
  HOTPEPPER_PLACEMENTS,
  filterStripBanners,
  stripBannersFor,
  type StripBannerItem,
  type StripBannerPlacement,
} from "@/constants/stripBanners";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import { fetchStripBanners, pickStripBanners } from "@/services/stripBanners";

// 띠배너 — 국내 앱(토스·배민·여기어때·마이리얼트립·NOL·당근)이 구역 사이에 두는 얇은 가로 배너(사용자 #284 "번역 앱 같다").
// 왼쪽 사진(아이콘) | 제목·설명. 4초마다 다음 장, 손가락이 닿아 있는 동안은 멈추고, 끝에서 처음으로 돈다. 오른쪽 아래 "1/5".
// 데이터는 서버 /strip-banners(관리자 사이트) → 없으면 constants/stripBanners(우리 콘텐츠), 정책은 docs/research/strip-banner.md

type Props = {
  items: StripBannerItem[];
  onPressItem: (item: StripBannerItem) => void;
  interval?: number;
};

// 이 화면이 지금 보이는가 — 다른 탭으로 가도 화면은 살아 있어서 4초 넘김이 계속 돌았음(12-24 38개 합친 뒤 리뷰).
// useIsFocused는 내비게이터 밖(단독 테스트·미리보기)에서 던져서, 컨텍스트가 없으면 '보임'으로 보고 focus/blur만 직접 들음.
// 테스트가 @react-navigation/native를 통째로 목하면 NavigationContext가 없을 수 있어 빈 컨텍스트로 대신함
const NoNavigation = createContext<undefined>(undefined);
function useScreenFocused() {
  const nav = useContext((NavigationContext ?? NoNavigation) as React.Context<{ isFocused: () => boolean; addListener: (e: "focus" | "blur", cb: () => void) => () => void } | undefined>);
  const [focused, setFocused] = useState(() => nav?.isFocused?.() ?? true);
  useEffect(() => {
    if (!nav?.addListener) return;
    setFocused(nav.isFocused?.() ?? true);
    const offFocus = nav.addListener("focus", () => setFocused(true));
    const offBlur = nav.addListener("blur", () => setFocused(false));
    return () => {
      offFocus?.();
      offBlur?.();
    };
  }, [nav]);
  return focused;
}

// 앱이 앞에 있는가 — 백그라운드에서도 넘김이 돌 이유가 없음
function useAppActive() {
  const [active, setActive] = useState(AppState.currentState !== "background" && AppState.currentState !== "inactive");
  useEffect(() => {
    const sub = AppState.addEventListener("change", (st) => setActive(st === "active"));
    return () => sub?.remove?.();
  }, []);
  return active;
}

export function StripBanner({ items, onPressItem, interval = stripBanner.interval }: Props) {
  const win = useWindowDimensions();
  // 첫 배치 전에는 폭이 0이라 페이지 계산이 안 됨 → 화면 폭 - 좌우 여백으로 시작하고 onLayout 값으로 고침
  const [width, setWidth] = useState(win.width - kit.gutter * 2);
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const touching = useRef(false);
  const listRef = useRef<FlatList<StripBannerItem>>(null);
  const count = items.length;
  const focused = useScreenFocused();
  const appActive = useAppActive();
  const running = focused && appActive;
  const go = useCallback((i: number) => {
    indexRef.current = i;
    setIndex(i);
  }, []);

  // 항목이 바뀌면(앱 상수 → 서버 띠로 교체 등) 첫 장으로 — 예전엔 번호가 그대로 남아 "4/2"처럼 보일 수 있었음
  const ids = items.map((it) => it.id).join("|");
  useEffect(() => {
    go(0);
    listRef.current?.scrollToOffset?.({ offset: 0, animated: false });
  }, [ids, go]);

  // 스크롤은 setIndex 갱신 함수 밖에서 — 갱신 함수는 순수해야 함(개발 모드 StrictMode에서 두 번 불려 두 번 넘길 수 있음)
  useEffect(() => {
    if (count < 2 || !running) return;
    const id = setInterval(() => {
      if (touching.current) return;
      const next = (indexRef.current + 1) % count;
      listRef.current?.scrollToOffset?.({ offset: next * width, animated: next !== 0 });
      go(next);
    }, interval);
    return () => clearInterval(id);
  }, [count, interval, width, running, go]);

  const onMomentumEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (width > 0 && count > 0) go(Math.min(count - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / width))));
      touching.current = false;
    },
    [width, count, go],
  );

  if (count === 0) return null;

  return (
    <View
      style={s.wrap}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onTouchStart={() => (touching.current = true)}
      onTouchEnd={() => (touching.current = false)}
      onTouchCancel={() => (touching.current = false)}
    >
      <FlatList
        ref={listRef}
        data={items}
        keyExtractor={(it) => it.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        onScrollBeginDrag={() => (touching.current = true)}
        onMomentumScrollEnd={onMomentumEnd}
        renderItem={({ item }) => <Slide item={item} width={width} onPress={() => onPressItem(item)} />}
      />
      {count > 1 ? (
        <View style={s.counter} pointerEvents="none">
          <Text style={s.counterText}>{`${Math.min(index, count - 1) + 1}/${count}`}</Text>
        </View>
      ) : null}
    </View>
  );
}

function Slide({ item, width, onPress }: { item: StripBannerItem; width: number; onPress: () => void }) {
  const tone = item.tone ? tones[item.tone] : null;
  return (
    <Press onPress={onPress} outerStyle={{ width }} scaleTo={0.98} accessibilityLabel={item.kind === "ad" ? `광고, ${item.title}` : item.title}>
      <View style={[s.slide, { backgroundColor: tone?.bg ?? ui.tint }]}>
        {/* 사진·아이콘은 왼쪽 — 오른쪽 아래는 쪽 번호 자리(오른쪽에 두면 "1/4"가 사진 모서리를 덮었음, 웹 미리보기) */}
        {item.image ? (
          <Image source={item.image} style={s.art} resizeMode="cover" accessibilityIgnoresInvertColors />
        ) : item.icon ? (
          <View style={[s.art, s.iconBox]}>
            <Ionicons name={item.icon} size={iconSize.l} color={tone?.fg ?? ui.sub} />
          </View>
        ) : null}
        <View style={s.body}>
          <View style={s.titleRow}>
            {item.kind === "ad" ? <Text style={s.adLabel}>광고</Text> : null}
            <Text style={[type.t6, s.title]} numberOfLines={1}>{item.title}</Text>
          </View>
          {item.subtitle ? <Text style={[type.t7, s.sub]} numberOfLines={1}>{item.subtitle}</Text> : null}
        </View>
      </View>
    </Press>
  );
}

// 화면에 넣는 쪽 — 자리 이름만 받아 데이터·핫페퍼 규칙·이동을 처리한다.
// 화면 view마다 props를 늘리면 다른 작업(카드 밀도·홈 간격)과 같은 줄을 고쳐 충돌해서, 한 줄로 끼울 수 있게 여기서 navigation을 씀
export function StripBannerSlot({ placement, style }: { placement: StripBannerPlacement; style?: React.ComponentProps<typeof View>["style"] }) {
  const navigation = useNavigation<any>();
  // 관리자 사이트에서 넣은 띠(서버 strip_banners)를 받아 쓰고, 비었거나 실패·로딩 중이면 앱 상수(services/stripBanners)
  // 핫페퍼 옆 음식점 광고 거르기는 서버 항목에도 똑같이 — 관리자가 실수로 넣어도 약관을 어기지 않게
  const { data: remote } = useCachedQuery(`strip-banners::${placement}`, () => fetchStripBanners(placement));
  const items = useMemo(
    () => filterStripBanners(pickStripBanners(remote, stripBannersFor(placement)), { nearHotpepper: HOTPEPPER_PLACEMENTS.has(placement) }),
    [placement, remote],
  );
  const onPressItem = useCallback(
    (it: StripBannerItem) => {
      const t = it.target;
      if ("url" in t) {
        Linking.openURL(t.url).catch(() => {});
        return;
      }
      // 다른 탭의 화면은 탭 이름 + screen으로(같은 스택이어도 이 모양이면 됨). initial:false — 뒤로가 그 탭 첫 화면으로
      if (t.screen) navigation.navigate(t.tab, { screen: t.screen, params: t.params, initial: false });
      else navigation.navigate(t.tab);
    },
    [navigation],
  );
  return (
    <View style={[s.slot, style]}>
      <StripBanner items={items} onPressItem={onPressItem} />
    </View>
  );
}

const s = StyleSheet.create({
  slot: { paddingHorizontal: kit.gutter },
  wrap: { height: stripBanner.height, borderRadius: corner.card, overflow: "hidden" },
  slide: {
    height: stripBanner.height,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: spacing.md,
    paddingRight: spacing.lg,
    gap: spacing.md,
  },
  body: { flex: 1, gap: spacing.xxs, paddingRight: spacing.xxl }, // 긴 설명이 오른쪽 아래 쪽 번호 밑으로 들어가지 않게
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  title: { color: ui.ink, fontWeight: type.t5.fontWeight, flexShrink: 1 },
  sub: { color: ui.body },
  art: { width: stripBanner.art, height: stripBanner.art, borderRadius: corner.thumb, backgroundColor: ui.page },
  iconBox: { alignItems: "center", justifyContent: "center" },
  // 광고 표시 — 우리 콘텐츠와 구분돼야 함(표시광고법). 작은 딱지라 11 허용(DESIGN.md: 배지·딱지만)
  adLabel: { ...type.t8, ...fine.note, color: ui.sub, borderWidth: 1, borderColor: ui.lineStrong, borderRadius: corner.small, paddingHorizontal: spacing.xs },
  counter: {
    position: "absolute",
    right: spacing.sm,
    bottom: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: corner.full,
    backgroundColor: colors.scrim,
  },
  counterText: { ...type.t8, ...fine.note, color: colors.surface, fontVariant: ["tabular-nums"] },
});

export default StripBanner;
