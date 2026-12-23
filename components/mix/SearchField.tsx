import React, { forwardRef, useState } from "react";
import { StyleSheet, TextInput as RNTextInput, View, type StyleProp, type ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { TextInput } from "@/components/ui/Text";
import { Press } from "@/components/kit";
import { corner, iconSize, text, ui } from "@/styles/foundation";

// 앱의 검색창은 이것 하나(2026-11-14 사용자 "일정 검색과 검색 탭 검색 UI가 달라, 통일").
// 모양은 검색 탭·검색 허브와 같은 알약, 동작은 일정 편집 쪽(누르면 테두리 진하게, 글자 지우기 버튼).
type Props = {
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  onSubmit?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  autoFocus?: boolean;
  style?: StyleProp<ViewStyle>;
};

export const SearchField = forwardRef<RNTextInput, Props>(function SearchField(p, ref) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[s.box, focused && s.on, p.style]}>
      <Ionicons name="search-outline" size={iconSize.m} color={focused ? ui.ink : ui.sub} />
      <TextInput
        ref={ref}
        autoFocus={p.autoFocus}
        style={s.input}
        placeholder={p.placeholder}
        placeholderTextColor={ui.sub}
        value={p.value}
        onChangeText={p.onChangeText}
        onSubmitEditing={p.onSubmit}
        onFocus={() => {
          setFocused(true);
          p.onFocus?.();
        }}
        onBlur={() => {
          setFocused(false);
          p.onBlur?.();
        }}
        returnKeyType="search"
      />
      {p.value ? (
        <Press onPress={() => p.onChangeText("")} hitSlop={8} scaleTo={0.85} accessibilityLabel="검색어 지우기">
          <Ionicons name="close-circle" size={iconSize.m} color={ui.sub} />
        </Press>
      ) : null}
    </View>
  );
});

const s = StyleSheet.create({
  box: { flexDirection: "row", alignItems: "center", gap: 8, height: 48, paddingHorizontal: 16, borderRadius: corner.full, borderWidth: 1, borderColor: ui.lineStrong, backgroundColor: ui.page },
  on: { borderColor: ui.ink },
  input: { flex: 1, padding: 0, fontSize: text.t6.fontSize, color: ui.ink },
});
