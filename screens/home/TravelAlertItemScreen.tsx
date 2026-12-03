import React from "react";
import { SubTop } from "@/components/kit";
import { View, ScrollView, StyleSheet } from "react-native";
import Text from "@/components/ui/Text";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { HomeStackParamList } from "@/navigation/HomeStackNavigator";
import { layout, colors } from "@/styles";

type RouteProps = RouteProp<HomeStackParamList, "TravelAlertItem">;

export default function TravelAlertItemScreen() {
  const navigation = useNavigation();
  const { params } = useRoute<RouteProps>();
  const alert = params.alert;

  return (
    <View style={layout.screen}>
      <SubTop onBack={() => navigation.goBack()} title="여행 경보" background={colors.background} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Figma: 제목 + 날짜 상단 */}
        <Text style={styles.title}>{alert.title}</Text>
        {alert.date ? <Text style={styles.date}>{alert.date}</Text> : null}
        <View style={styles.divider} />
        {/* Figma: 본문 */}
        <Text style={styles.body}>{alert.content}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 20,
    paddingBottom: 48,
  },

  // Figma: 제목 굵게
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.textPrimary,
    lineHeight: 26,
    marginBottom: 8,
  },
  date: {
    fontSize: 12,
    color: colors.textTertiary,
    marginBottom: 0,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
    marginVertical: 20,
  },
  // Figma: 본문 본문체
  body: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
});
