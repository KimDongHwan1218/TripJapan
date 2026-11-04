import React, { useState } from "react";
import { View, TouchableOpacity, StyleSheet, ScrollView } from "react-native";
import Text from "@/components/ui/Text";
import TabHeader from "@/components/Header/TabHeader";
import { layout, spacing, typography, colors } from "@/styles";

import ProfileSummaryCard from "./components/ProfileSummaryCard";
import SettingsSection from "./components/SettingsSection";
import AppInfoSection from "./components/AppInfoSection";
import SettingsToss from "./Settings.toss";
import { useScreenVariant } from "@/contexts/DesignContext";

export default function SettingsScreen() {
  const variant = useScreenVariant("settings", ["현재", "컬러 아이콘 행", "토스형"]);
  if (variant === 2) return <SettingsToss />;

  return (
    <View style={styles.container}>
      <TabHeader />

      <ScrollView contentContainerStyle={styles.content}>
        <ProfileSummaryCard />
        <SettingsSection />
        <AppInfoSection />
      </ScrollView>
    </View>
  );
}



const styles = StyleSheet.create({
  container: {
    ...layout.screen,
  },
  content: {
    ...layout.content,
  },
  tabContainer: {
    width: "50%",
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "center",
    borderBottomColor: colors.textPrimary,
    paddingVertical: spacing.md,
  },
  tabButton: {
    flex: 1,
    paddingVertical: spacing.xs,
    alignItems: "center",
  },
  tabActive: {
    borderBottomWidth: 3,
    borderBottomColor: colors.textPrimary,
  },
});