import React from "react";
import { Modal, View, Image, FlatList, TouchableOpacity, StyleSheet, useWindowDimensions } from "react-native";
import Text from "@/components/ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, radius } from "@/styles";

type Props = {
  images: string[];
  visible: boolean;
  initialIndex: number;
  onClose: () => void;
};

export default function ImageLightbox({ images, visible, initialIndex, onClose }: Props) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // 장 수를 넘는 initialIndex면 '6 / 3'·FlatList initialScrollIndex 경고가 났음(테스트 43차 #560) → 범위 안으로
  const start = Math.min(Math.max(0, initialIndex), Math.max(0, images.length - 1));
  const [index, setIndex] = React.useState(start);

  React.useEffect(() => {
    if (visible) setIndex(start);
  }, [visible, start]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <FlatList
          data={images}
          keyExtractor={(uri, i) => `${uri}-${i}`}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={start}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
          renderItem={({ item }) => (
            <View style={{ width, height: "100%", justifyContent: "center" }}>
              <Image source={{ uri: item }} style={styles.image} resizeMode="contain" />
            </View>
          )}
        />

        <TouchableOpacity
          style={[styles.closeBtn, { top: insets.top + 12 }]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="사진 닫기"
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="close" size={24} color={colors.textWhite} />
        </TouchableOpacity>

        {images.length > 1 && (
          <View style={[styles.counter, { bottom: insets.bottom + 20 }]}>
            <Text style={styles.counterText}>{index + 1} / {images.length}</Text>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.95)" },
  image: { width: "100%", height: "100%" },
  closeBtn: {
    position: "absolute",
    right: 16,
    width: 40,
    height: 40,
    borderRadius: radius.lg, borderCurve: "continuous",
    backgroundColor: "rgba(255,255,255,0.15)",
    justifyContent: "center",
    alignItems: "center",
  },
  counter: {
    position: "absolute",
    alignSelf: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md, borderCurve: "continuous",
    backgroundColor: "rgba(255,255,255,0.15)",
  },
  counterText: { color: colors.textWhite, fontSize: 12, fontWeight: "600" },
});
