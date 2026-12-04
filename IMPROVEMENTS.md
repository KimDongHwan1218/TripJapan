# 앱 수준 향상 과제

> 2026-12-03 오토파일럿 21회차: 코드와 맞지 않던 칸(호텔·투어, 푸시 '완료', 지도·리뷰·env)을 고침. 진행 중인 일은 대시보드 작업 탭이 정본.

## 단기 (완료)

- [x] Toast 컴포넌트 (글 작성, 좋아요, 삭제, 댓글 피드백)
- [x] 좋아요 optimistic update (서버 응답 기다리지 않고 즉시 UI 반영, 실패 시 rollback)
- [x] 검색 디바운스 300ms
- [x] Pull-to-refresh (커뮤니티, 검색, 게시판별 목록, 내 게시글)
- [x] 커뮤니티 무한 스크롤 (offset-based pagination, PAGE_SIZE=20)

## 중기 (완료)

- [x] 즐겨찾기 + 지도 통합 (AsyncStorage 기반, 리스트/지도 뷰 토글, 마커 Callout)
- [x] 뒤로가기 후 데이터 invalidation (fromCreate/fromEdit 파라미터 감지)
- [x] 스크롤 위치 복원 (useFocusEffect + scrollToOffset)

## 중기 (미완료)

- [ ] OAuth 딥링크 전환 (현재 폴링 방식, expo-linking redirect 필요)
- [x] 즐겨찾기 서버 동기화 (AsyncStorage + GET/POST/DELETE /favorites 서버 동기화 완료)

## 기능 미완성

1. OAuth 딥링크 전환 (현재 폴링 방식, 수동 복귀 필요)
2. ~~회원 탈퇴 API 연결~~ → **완료** (DELETE /users/{userId} + logout)
3. ~~음성 번역 STT~~ → **완료** (expo-av 녹음 → /stt 엔드포인트 → /translate 파이프라인)
4. ~~호텔, 투어 WebView URL 설정~~ → **삭제** (2026-12-02 사용자 지시로 항공·호텔·투어 화면 제거)
5. ~~/slides, /tips 서버 API~~ → 앱은 2026-04부터 안 부름. 관리자 히어로 배너·광고 탭도 앱에 안 나옴 → 고르기(오토파일럿 #206)
6. 푸시 알림 → **진행 중**(예전 '완료'는 틀림 — 토큰을 없는 서버 경로로 보내고 있었음). 계획·단계는 docs/research/push.md(오토파일럿 #147)

## 신규 개발 예정 (기능명세서 FN-080~093 참고)

- [ ] 대중교통 상세 안내 (지하철 호선, 환승, 소요시간 단계별 — FN-080)
- [ ] 현재 위치 기반 장소 검색 (FN-081, FN-084)
- [ ] 일정 경로 최적화 제안 (FN-082)
- [x] 검색 결과 지도 뷰 (FN-083) — 카테고리 화면이 지도 + 아래 시트
- [x] 장소 리뷰 목록 조회 (FN-085) — 장소 상세 리뷰 칸
- [ ] 게시글 검색 (FN-086) — 브랜치 autopilot/post-search-app-2 결재 대기(#161)
- [ ] 지하철 노선도 (FN-087)
- [ ] 여행 준비 체크리스트 (FN-089) — 자리·저장 방식 질문 중(오토파일럿 #106)
- [ ] 환율 계산기 고도화 (FN-090, 현재 기본 계산기 구현됨)
- [ ] 공통 API 클라이언트 레이어 (FN-092)
- [ ] 주요 데이터 로컬 캐시 (FN-093)

## 장기 (인프라)

- [ ] 네트워크 없을 때 안내 배너 (NetInfo — 네이티브 모듈이라 새 빌드 필요). 에러 바운더리는 완료(components/ErrorBoundary.tsx)
- [ ] AsyncStorage persist 고도화 (커뮤니티, 검색 데이터)
- [ ] Render 서버 슬립 warmup ping

## 보안

- [x] config/env.ts SUPABASE_KEY 하드코딩 → .env로 이동(EXPO_PUBLIC_SUPABASE_*)
- [ ] EAS Secret으로 빌드 시 환경변수 관리
