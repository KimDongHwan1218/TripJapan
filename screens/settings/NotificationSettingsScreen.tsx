import { useState, useEffect } from "react";
import { View, StyleSheet, Switch } from "react-native";
import Text from "@/components/ui/Text";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SubTop } from "@/components/kit";
import { layout, colors, spacing, typography, radius } from "@/styles";
import { useAuth } from "@/contexts/AuthContext";
import { requestNotificationPermission, registerPushToken, unregisterPushToken } from "@/services/notifications";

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
        <Text style={styles.rowLabel}>{label}</Text>
        {description ? <Text style={styles.rowDesc}>{description}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: colors.neutral200, true: colors.primarySoft }}
        thumbColor={value ? colors.primary : colors.neutral500}
      />
    </View>
  );
}

export default function NotificationSettingsScreen() {
  const [settings, setSettings] = useState<NotifSettings>(DEFAULT);
  const { user, accessToken } = useAuth();

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (raw) setSettings(JSON.parse(raw));
    });
  }, []);

  async function update(key: keyof NotifSettings, value: boolean) {
    const next = { ...settings, [key]: value };
    setSettings(next);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));

    // 푸시를 끄면 서버에서 이 폰 토큰도 지움(안 지우면 꺼 둔 폰으로 알림이 계속 감, 20회차 #147)
    if (key === "push" && !value) {
      void unregisterPushToken(accessToken); // 기다리지 않음(잠든 서버)
    }
    if (key === "push" && value && user && accessToken) {
      const granted = await requestNotificationPermission();
      if (granted) {
        await registerPushToken(accessToken);
      } else {
        const denied = { ...next, push: false };
        setSettings(denied);
        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(denied));
      }
    }
  }

  return (
    <View style={styles.container}>
      <SubTop title="알림 설정" background={colors.background} />

      <View style={styles.content}>
        <Text style={styles.sectionTitle}>전체 알림</Text>
        <View style={styles.panel}>
          <NotifRow
            label="앱 푸시 알림"
            description="모든 알림의 마스터 스위치"
            value={settings.push}
            onValueChange={(v) => update("push", v)}
          />
        </View>

        {/* 앱 푸시가 꺼져 있으면 종류 스위치는 꺼진 채 보이는데 누르면 저장값만 뒤집혀 반응이 없었음(2026-12-03 오토파일럿) → 누르지 못하게 */}
        <Text style={styles.sectionTitle}>알림 종류</Text>
        <View style={styles.panel}>
          <NotifRow
            label="여행 소식 알림"
            description="새로운 여행지, 이벤트 소식"
            value={settings.push && settings.travel}
            onValueChange={(v) => update("travel", v)}
            disabled={!settings.push}
          />
          <View style={styles.divider} />
          <NotifRow
            label="이벤트 / 혜택 알림"
            description="할인, 프로모션 정보"
            value={settings.push && settings.event}
            onValueChange={(v) => update("event", v)}
            disabled={!settings.push}
          />
          <View style={styles.divider} />
          <NotifRow
            label="커뮤니티 알림"
            description="내 게시글 댓글, 좋아요"
            value={settings.push && settings.community}
            onValueChange={(v) => update("community", v)}
            disabled={!settings.push}
          />
        </View>

        {!settings.push && (
          <Text style={styles.disabledNote}>
            앱 푸시 알림이 꺼져 있어서 모든 알림이 오지 않아요.
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { ...layout.screen },
  content: { padding: spacing.lg, gap: spacing.xl },

  sectionTitle: {
    ...typography.caption,
    color: colors.textTertiary,
    marginBottom: -spacing.md,
    marginLeft: spacing.xs,
  },

  panel: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    overflow: "hidden",
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  rowText: { flex: 1, gap: 2 },
  rowLabel: { ...typography.emphasis, color: colors.textPrimary },
  rowDesc: { ...typography.caption, color: colors.textTertiary },

  divider: { height: 1, backgroundColor: colors.divider, marginHorizontal: spacing.lg },

  disabledNote: {
    ...typography.caption,
    color: colors.textTertiary,
    textAlign: "center",
    marginTop: -spacing.md,
  },
});
