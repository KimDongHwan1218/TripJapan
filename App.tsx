import React, { useEffect, useRef } from 'react';
import { NavigationContainer, NavigationContainerRef } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { AuthProvider } from '@/contexts/AuthContext';
// 알림 표시 방식(setNotificationHandler)을 앱 시작 때 정해 두는 부수 효과 import
import './services/notifications';
import RootStackNavigator from './navigation/RootStackNavigator';
import { TripProvider } from './contexts/TripContext';
import { CommunityProvider } from './contexts/CommunityContext';
import { UIProvider } from './contexts/UIContext';
import { ToastProvider } from './contexts/ToastContext';
import { FavoritesProvider } from './contexts/FavoritesContext';
import ErrorBoundary from './components/ErrorBoundary';
import './config/calendarLocale'; // 달력 한국어(전역)
import { ENV } from './config/env';

// 앱이 뜨자마자 서버부터 깨움 — Render 무료 플랜은 잠들어 있으면 첫 요청이 30~60초라, 폰트·로그인 확인과
// 겹쳐서 미리 깨워 두면 일정 요청이 그만큼 덜 기다림(응답은 안 씀, 2026-10-29)
fetch(`${ENV.API_BASE_URL}/health`).catch(() => {});

// Pretendard 로딩이 끝날 때까지 스플래시 유지 — 기본 글꼴로 한 번 그려졌다가 바뀌는 깜빡임 방지
SplashScreen.preventAutoHideAsync().catch(() => {});

function AppInner() {
  const navigationRef = useRef<NavigationContainerRef<any>>(null);

  // 로그인 때 자동으로 알림 권한 창 + 푸시 토큰 등록을 하던 것을 뺌(2026-12-02 코드 리뷰):
  // 서버에 받는 경로(/users/:id/push-token)가 없어 매번 404였고, 설명 없이 권한 창이 떠서 접근 권한 안내 화면의
  // "기능을 처음 쓸 때 물어요"와 어긋났음. 알림 설정 화면에서 푸시를 켤 때만 권한을 물음(서버 경로가 생기면 거기서 등록).

  // Handle notification tap
  useEffect(() => {
    try {
      const sub = Notifications.addNotificationResponseReceivedListener(() => {
        // navigate to relevant screen based on notification data if needed
      });
      return () => sub.remove();
    } catch {
      // expo-notifications native module not available
    }
  }, []);

  return (
    <NavigationContainer ref={navigationRef}>
      <RootStackNavigator />
      {/* 개발 빌드 전용 — 화면별 디자인 시안 선택(우상단) */}
    </NavigationContainer>
  );
}

export default function App() {
  // 이름은 styles/typography.ts의 FONT_FAMILY와 같아야 함(components/ui/Text가 이 이름으로 지정)
  const [fontsLoaded, fontError] = useFonts({
    "Pretendard-Regular": require("./assets/fonts/Pretendard-Regular.otf"),
    "Pretendard-Medium": require("./assets/fonts/Pretendard-Medium.otf"),
    "Pretendard-SemiBold": require("./assets/fonts/Pretendard-SemiBold.otf"),
    "Pretendard-Bold": require("./assets/fonts/Pretendard-Bold.otf"),
  });

  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded, fontError]);

  // 폰트 로딩 실패 시에도 앱은 띄움(기본 글꼴로 대체)
  if (!fontsLoaded && !fontError) return null;

  return (
    <ErrorBoundary>
      <>
      <SafeAreaProvider>
        <AuthProvider>
          <TripProvider>
            <UIProvider>
              <CommunityProvider>
                <FavoritesProvider>
                  <ToastProvider>
                    <AppInner />
                  </ToastProvider>
                </FavoritesProvider>
              </CommunityProvider>
            </UIProvider>
          </TripProvider>
        </AuthProvider>
      </SafeAreaProvider>
      </>
    </ErrorBoundary>
  );
}
