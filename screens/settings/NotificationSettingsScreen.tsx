import { useState, useEffect, useCallback, useRef } from "react";
import { View, StyleSheet, Switch, AppState, Linking } from "react-native";
import * as Notifications from "expo-notifications";
import Text from "@/components/ui/Text";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SubTop, Press, type } from "@/components/kit";
import { colors, radius, spacing } from "@/styles";
import { ui, rhythm } from "@/styles/foundation";
import { useAuth } from "@/contexts/AuthContext";
import { requestNotificationPermission, registerPushToken, unregisterPushToken, syncPushTokenSilently } from "@/services/notifications";

const STORAGE_KEY = "notification_settings";

type NotifSettings = {
  push: boolean;
  travel: boolean;
  event: boolean;
  community: boolean;
};

const DEFAULT: NotifSettings = {
  push: true,
  travel: true,
  event: false,
  community: true,
};

function NotifRow({
  label,
  description,
  value,
  onValueChange,
  disabled,
}: {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        {/* 막힌 줄도 이름이 진한 잉크라 누를 수 있어 보였음(디자인 다듬기 2026-12-25) → 막히면 이름을 회색(ui.sub, 4.5:1 이상)으로 */}
        <Text style={[styles.rowLabel, disabled && styles.rowLabelOff]}>{label}</Text>
        {description ? <Text style={styles.rowDesc}>{description}</Text> : null}
      </View>
      <Switch
        // 스크린리더가 "스위치, 켜짐"만 읽어 무슨 알림인지 몰랐음 → 줄 이름을 붙임
        accessibilityLabel={label}
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        // 켜짐 = 빨강 트랙 + 흰 손잡이(49회차 디자인 루프): 예전 연분홍 트랙 + 빨강 손잡이는 안드로이드 옛 머티리얼 모양이라
        // 켜짐/꺼짐이 한눈에 덜 갈렸음. 꺼짐은 회색 트랙 + 흰 손잡이
        trackColor={{ false: colors.neutral300, true: colors.primary }}
        thumbColor={colors.surface}
      />
    </View>
  );
}

export default function NotificationSettingsScreen() {
  const [settings, setSettings] = useState<NotifSettings>(DEFAULT);
  // 저장값을 읽기 전엔 기본값(푸시 켜짐)으로 그렸다가 꺼진 값으로 뒤집혀 스위치가 한 번 깜빡였음(디자인 다듬기 2026-12-25)
  // → 읽을 때까지 스위치 묶음을 그리지 않음(AsyncStorage라 한 박자, 스피너는 오히려 번쩍임)
  const [loaded, setLoaded] = useState(false);
  const { user, accessToken, refreshAccessToken } = useAuth();
  // 휴대폰(OS) 알림 권한 — 여기서 앱 스위치를 켜도 OS에서 꺼져 있으면 아무것도 안 옴(정보 구조 점검 2026-12-03 ia-audit 알림 설정).
  // 설정 앱에 다녀오면 바로 다시 확인(AppState active)
  const [osOff, setOsOff] = useState(false);
  // 한 번 거절한 직후(안드로이드 13+)는 canAskAgain=true라 예전 조건(!granted && !canAskAgain)으론 경고가 안 떴음(17회차 버그 찾기)
  // → 꺼져 있으면 항상 경고, 다시 물을 수 있으면 권한 창, 아니면 설정 앱
  const [canAsk, setCanAsk] = useState(false);
  // 경고 줄의 '허용하기'·'설정 열기'로 권한을 켜도 폰 토큰은 앱을 다시 켤 때(syncPushTokenSilently)까지 서버에 안 올라가
  // 앱 스위치가 켜져 있는데도 알림이 안 왔음(54회차 버그 찾기) → 꺼짐→허용으로 바뀌는 순간 조용히 등록(앱 스위치가 켜져 있을 때만)
  const wasOff = useRef(false);
  const checkOs = useCallback(() => {
    Notifications.getPermissionsAsync()
      .then((p) => {
        if (p.granted && wasOff.current && accessToken) void syncPushTokenSilently(accessToken, refreshAccessToken);
        wasOff.current = !p.granted;
        setOsOff(!p.granted);
        setCanAsk(!p.granted && p.canAskAgain);
      })
      .catch(() => {});
  }, [accessToken]);
  useEffect(() => {
    checkOs();
    const sub = AppState.addEventListener("change", (st) => st === "active" && checkOs());
    return () => sub.remove();
  }, [checkOs]);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        // 저장값이 깨져 있으면 처리 안 된 예외 → 기본값으로(20회차 버그 찾기)
        if (!raw) return;
        try {
          setSettings({ ...DEFAULT, ...JSON.parse(raw) });
        } catch {}
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  // 비로그인: 알림은 서버에 폰 토큰을 올려야 오는데(registerPushToken은 로그인 토큰 필요) 예전엔 스위치가 그대로 켜고 꺼져
  // 켠 것처럼 보여도 아무 데도 등록되지 않았음(2026-12-20 버그 찾기) → 스위치를 막고 로그인하면 쓸 수 있다고 알림
  const guest = !user || !accessToken;

  async function update(key: keyof NotifSettings, value: boolean) {
    const next = { ...settings, [key]: value };
    setSettings(next);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));

    // 푸시를 끄면 서버에서 이 폰 토큰도 지움(안 지우면 꺼 둔 폰으로 알림이 계속 감, 20회차 #147)
    if (key === "push" && !value) {
      void unregisterPushToken(accessToken, refreshAccessToken); // 기다리지 않음(잠든 서버)
    }
    if (key === "push" && value && user && accessToken) {
      const granted = await requestNotificationPermission();
      if (granted) {
        await registerPushToken(accessToken, refreshAccessToken);
      } else {
        const denied = { ...next, push: false };
        setSettings(denied);
        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(denied));
      }
    }
  }

  return (
    <View style={styles.container}>
      <SubTop title="알림 설정" background={ui.page} />

      <View style={styles.content}>
        {osOff ? (
          <Press
            onPress={() =>
              canAsk
                ? Notifications.requestPermissionsAsync().then(checkOs).catch(() => {})
                : Linking.openSettings().catch(() => {})
            } style={styles.osOff} scaleTo={0.98} accessibilityLabel="휴대폰 알림 설정 열기">
            <View style={styles.osOffText}>
              <Text style={styles.osOffTitle}>휴대폰 설정에서 알림이 꺼져 있어요</Text>
              <Text style={styles.rowDesc}>여기 스위치를 켜도 알림이 오지 않아요. {canAsk ? "눌러서 알림을 허용해 주세요." : "눌러서 설정을 열어 주세요."}</Text>
            </View>
            <Text style={styles.osOffAction}>{canAsk ? "허용하기" : "설정 열기"}</Text>
          </Press>
        ) : null}
        {loaded ? (
          <>
            <Text style={styles.sectionTitle}>전체 알림</Text>
            <View style={styles.panel}>
              <NotifRow
                label="앱 푸시 알림"
                description="끄면 아래 알림이 모두 오지 않아요"
                value={!guest && settings.push}
                onValueChange={(v) => update("push", v)}
                disabled={guest}
              />
            </View>

            {/* 앱 푸시가 꺼져 있으면 종류 스위치는 꺼진 채 보이는데 누르면 저장값만 뒤집혀 반응이 없었음(autopilot/emergency-call #112를 ia-base에 옮김) → 누르지 못하게 */}
            <Text style={styles.sectionTitle}>알림 종류</Text>
            <View>
              <NotifRow
                label="여행 소식 알림"
                description="새로운 여행지, 이벤트 소식"
                value={!guest && settings.push && settings.travel}
                onValueChange={(v) => update("travel", v)}
                disabled={guest || !settings.push}
              />
              <View style={styles.divider} />
              <NotifRow
                label="이벤트 / 혜택 알림"
                description="할인, 프로모션 정보"
                value={!guest && settings.push && settings.event}
                onValueChange={(v) => update("event", v)}
                disabled={guest || !settings.push}
              />
              <View style={styles.divider} />
              <NotifRow
                label="커뮤니티 알림"
                description="내 게시글 댓글, 좋아요"
                value={!guest && settings.push && settings.community}
                onValueChange={(v) => update("community", v)}
                disabled={guest || !settings.push}
              />
            </View>

            {guest ? (
              <Text style={styles.disabledNote}>로그인하면 알림을 받을 수 있어요.</Text>
            ) : !settings.push && (
              <Text style={styles.disabledNote}>
                앱 푸시 알림이 꺼져 있어서 아무 알림도 오지 않아요.
              </Text>
            )}
          </>
        ) : null}
      </View>
    </View>
  );
}

// 44회차(design-loop): 회색 바탕 + 흰 카드 묶음이던 것을 다른 L2 하위 화면(내 정보 ⑧·고객센터)과 같은 흰 바탕 줄 목록으로.
// 묶음 라벨 t8 → 8 → 줄(위아래 12, 얇은 선). 스위치 색은 그대로(켜짐 = 빨강 계열).
// 디자인 다듬기(2026-12-25): 손 숫자 → 토큰, 묶음 사이 32 → rhythm.block 24(사용자 #284 정보 밀도),
// 맨 아래 안내는 marginTop -16(음수로 묶음 여백을 되먹던 것) 대신 마지막 묶음 바로 아래 rhythm.inner로.
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: ui.page },
  content: { paddingHorizontal: ui.gutter, paddingTop: rhythm.inner },

  // 휴대폰 알림 꺼짐 경고 — 연빨강 면 + 오른쪽 빨강 글자 동작(채움 버튼은 아님)
  osOff: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: ui.redWeak,
    marginBottom: rhythm.block,
  },
  osOffText: { flex: 1, gap: spacing.xs },
  osOffTitle: { ...type.t5, color: ui.ink },
  osOffAction: { ...type.t5, color: ui.red },

  sectionTitle: {
    ...type.t8,
    color: ui.sub,
    marginBottom: rhythm.inner,
  },

  panel: { marginBottom: rhythm.block },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  rowText: { flex: 1, gap: spacing.xs },
  rowLabel: { ...type.t5, color: ui.ink },
  rowLabelOff: { color: ui.sub },
  rowDesc: { ...type.t7, color: ui.sub },

  divider: { height: StyleSheet.hairlineWidth, backgroundColor: ui.line },

  disabledNote: {
    ...type.t7,
    color: ui.sub,
    marginTop: rhythm.inner,
  },
});
