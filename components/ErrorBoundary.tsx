import { Component, ReactNode } from "react";
import { View, StyleSheet } from "react-native";
import { ui } from "@/styles/foundation";
import EmptyState from "./ui/EmptyState";

type Props = { children: ReactNode };
type State = { hasError: boolean };

// 화면 렌더링 중 예외가 나도 앱 전체가 크래시하는 대신 복구 UI를 보여준다.
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error("ErrorBoundary caught an error", error);
  }

  handleRetry = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <EmptyState
            icon="warning-outline"
            title="문제가 생겼어요"
            description="잠시 후 다시 시도해 주세요"
            actionLabel="다시 시도"
            onAction={this.handleRetry}
          />
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    // 흰 바탕(ui.page) — 다른 화면의 오류 안내와 같은 바탕·문구(2026-12-25 깎기: 문장 두 개 → 한 줄, 다른 EmptyState 오류 문구와 통일)
    backgroundColor: ui.page,
  },
});
