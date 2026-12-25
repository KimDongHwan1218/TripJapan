// 화면 테스트 44차 — 게시판 view(BoardScreen.view: 오류·로딩·빈·공지·다음 쪽 실패), 내 정보 view(SettingsScreen.view:
// 개수 숨김·비로그인·버튼 연결), 최근 본 곳(RecentPlaces: 없으면 안 그림·지우기). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";
import RecentPlaces from "@/screens/search/components/RecentPlaces";
import { addRecentPlace, clearRecentPlaces } from "@/hooks/useRecentPlaces";
import BoardScreenView from "@/screens/community/BoardScreen.view";
import SettingsScreenView from "@/screens/settings/SettingsScreen.view";
import type { Post } from "@/contexts/CommunityContext";

// SubTop의 BackButton이 useNavigation을 부름 — 네비게이터 없이 렌더
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
}));

const post = (id: number, title: string, extra: Partial<Post> = {}): Post => ({
  id, user_id: 1, title, content: `${title} 본문`, created_at: "2026-12-20T09:00:00+09:00", updated_at: "",
  views: 0, likesCount: 0, commentsCount: 0, profileId: 1, nickname: "여행자", profile_image_url: "", ...extra,
});

const boardBase = {
  board: { key: "food", label: "맛집 추천" } as React.ComponentProps<typeof BoardScreenView>["board"],
  posts: [] as Post[],
  loading: false,
  loadingMore: false,
  error: null as string | null,
  refreshing: false,
  onRefresh: jest.fn(),
  onLoadMore: jest.fn(),
  onRetryMore: jest.fn(),
  onPressPost: jest.fn(),
  onPressCreate: jest.fn(),
  onGoBack: jest.fn(),
};

beforeEach(() => jest.clearAllMocks());

describe("BoardScreenView", () => {
  test("오류면 안내 + '다시 시도'가 onRefresh, 글 목록은 안 그림", () => {
    render(<BoardScreenView {...boardBase} error="서버 오류(500)" posts={[post(1, "라멘집")]} />);
    expect(screen.getByText("불러오지 못했어요")).toBeTruthy();
    expect(screen.getByText("서버 오류(500)")).toBeTruthy();
    expect(screen.queryByText("라멘집")).toBeNull();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(boardBase.onRefresh).toHaveBeenCalledTimes(1);
  });

  test("처음 불러오는 중(글 0)이면 빈 상태 문구를 그리지 않음", () => {
    render(<BoardScreenView {...boardBase} loading />);
    expect(screen.queryByText("아직 글이 없어요")).toBeNull();
    expect(screen.getByText("맛집 추천")).toBeTruthy();
  });

  test("글이 있으면 다시 불러오는 중이어도 목록 유지", () => {
    render(<BoardScreenView {...boardBase} loading posts={[post(1, "라멘집")]} />);
    expect(screen.getByText("라멘집")).toBeTruthy();
  });

  test("빈 게시판이면 빈 상태의 '글쓰기'가 onPressCreate", () => {
    render(<BoardScreenView {...boardBase} />);
    expect(screen.getByText("아직 글이 없어요")).toBeTruthy();
    fireEvent.press(screen.getByText("글쓰기"));
    expect(boardBase.onPressCreate).toHaveBeenCalledTimes(1);
  });

  test("공지가 있으면 목록 위에 공지 문구", () => {
    render(<BoardScreenView {...boardBase} board={{ key: "free", label: "자유", notice: "욕설 금지" }} posts={[post(1, "안녕")]} />);
    expect(screen.getByText("욕설 금지")).toBeTruthy();
  });

  test("다음 쪽 실패 줄을 누르면 onRetryMore", () => {
    render(<BoardScreenView {...boardBase} posts={[post(1, "라멘집")]} loadMoreFailed />);
    fireEvent.press(screen.getByText("더 불러오지 못했어요. 눌러서 다시 시도"));
    expect(boardBase.onRetryMore).toHaveBeenCalledTimes(1);
  });

  test("다음 쪽을 받는 중이면 실패 줄 대신 로딩(실패 줄 숨김)", () => {
    render(<BoardScreenView {...boardBase} posts={[post(1, "라멘집")]} loadingMore loadMoreFailed />);
    expect(screen.queryByText("더 불러오지 못했어요. 눌러서 다시 시도")).toBeNull();
  });

  test("글을 누르면 그 글 id로 onPressPost", () => {
    render(<BoardScreenView {...boardBase} posts={[post(42, "라멘집")]} />);
    fireEvent.press(screen.getByText("라멘집"));
    expect(boardBase.onPressPost).toHaveBeenCalledWith(42);
  });

  test("마감 없는 이벤트·글 0이면 첫 참가작 안내 + [참여하기], 빈 상태 글쓰기 없음", () => {
    render(
      <BoardScreenView {...boardBase} board={{ key: "ev", label: "이벤트", event: { description: "사진을 올려요", endsAt: null, requireImage: false } }} />
    );
    expect(screen.getByText("아직 참가작이 없어요. 첫 참가작이 되어 보세요")).toBeTruthy();
    expect(screen.getByText("사진을 올려요")).toBeTruthy();
    expect(screen.queryByText("아직 글이 없어요")).toBeNull();
    fireEvent.press(screen.getByText("참여하기"));
    expect(boardBase.onPressCreate).toHaveBeenCalledTimes(1);
  });

  test("다음 쪽을 받는 중인 이벤트는 참가작 수 뒤에 +", () => {
    render(
      <BoardScreenView
        {...boardBase}
        loadingMore
        posts={[post(1, "a"), post(2, "b")]}
        board={{ key: "ev", label: "이벤트", event: { description: null, endsAt: null, requireImage: false } }}
      />
    );
    expect(screen.getByText("참가작 2+개")).toBeTruthy();
  });
});

const settingsBase = {
  name: "도쿄러버" as string | null,
  avatarUri: null as string | null,
  tripCount: null as number | null,
  pastCount: null as number | null,
  savedCount: null as number | null,
  postCount: null as number | null,
  onProfileEdit: jest.fn(),
  onMyProfile: jest.fn() as (() => void) | null,
  onPastTrips: jest.fn(),
  onSaved: jest.fn(),
  onMyPosts: jest.fn(),
  onNotification: jest.fn(),
  onEmergency: jest.fn(),
  onNotice: jest.fn(),
  onSupport: jest.fn(),
  onPolicy: jest.fn(),
  onLogout: jest.fn(),
  onDelete: jest.fn(),
};

describe("SettingsScreenView", () => {
  test("개수를 아직 못 받았으면(null) 상태 줄·숫자를 그리지 않음", () => {
    render(<SettingsScreenView {...settingsBase} />);
    expect(screen.getByText("도쿄러버")).toBeTruthy();
    expect(screen.queryByText(/여행 \d+번/)).toBeNull();
    expect(screen.queryByText(/저장 \d+/)).toBeNull();
  });

  test("개수가 오면 '여행 N번 · 저장 M'과 줄 옆 숫자", () => {
    render(<SettingsScreenView {...settingsBase} tripCount={3} savedCount={0} pastCount={2} postCount={5} />);
    expect(screen.getByText("여행 3번 · 저장 0")).toBeTruthy();
    expect(screen.getByText("5")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
  });

  test("한쪽만 오면 그쪽만", () => {
    render(<SettingsScreenView {...settingsBase} savedCount={4} />);
    expect(screen.getByText("저장 4")).toBeTruthy();
  });

  test("로그인 정보 없음(name null)·내 프로필 없음이면 프로필 줄·내 프로필 줄 숨김", () => {
    render(<SettingsScreenView {...settingsBase} name={null} onMyProfile={null} />);
    expect(screen.queryByLabelText("프로필 편집")).toBeNull();
    expect(screen.queryByLabelText("내 프로필")).toBeNull();
    expect(screen.getByLabelText("지난 여행")).toBeTruthy();
  });

  test("각 줄이 맞는 콜백을 부름", () => {
    render(<SettingsScreenView {...settingsBase} />);
    const pairs: [string, jest.Mock][] = [
      ["프로필 편집", settingsBase.onProfileEdit],
      ["내 프로필", settingsBase.onMyProfile as jest.Mock],
      ["지난 여행", settingsBase.onPastTrips],
      ["저장한 곳", settingsBase.onSaved],
      ["내 글", settingsBase.onMyPosts],
      ["알림", settingsBase.onNotification],
      ["긴급 연락처", settingsBase.onEmergency],
      ["공지사항", settingsBase.onNotice],
      ["고객센터", settingsBase.onSupport],
      ["약관", settingsBase.onPolicy],
      ["로그아웃", settingsBase.onLogout],
      ["회원 탈퇴", settingsBase.onDelete],
    ];
    for (const [label, fn] of pairs) {
      fireEvent.press(screen.getByLabelText(label));
      expect(fn).toHaveBeenCalledTimes(1);
    }
  });

  test("사진이 없으면 기본 사람 아이콘", () => {
    render(<SettingsScreenView {...settingsBase} />);
    expect(screen.getByText("icon:person")).toBeTruthy();
  });
});

describe("RecentPlaces", () => {
  // 목록은 모듈 하나에 캐시됨 — 첫 테스트(깨진 저장 값)만 저장소에서 읽고, 나머지는 addRecentPlace·clearRecentPlaces로 준비
  test("저장 값이 깨져 있으면(JSON 아님) 조용히 안 그림", async () => {
    await AsyncStorage.setItem("recentPlaces:v1", "{broken");
    render(<RecentPlaces onOpen={jest.fn()} />);
    await waitFor(() => expect(AsyncStorage.getItem).toHaveBeenCalledWith("recentPlaces:v1"));
    expect(screen.queryByText("최근 본 곳")).toBeNull();
  });

  test("본 곳이 없으면 아무것도 그리지 않음", async () => {
    act(() => clearRecentPlaces());
    render(<RecentPlaces onOpen={jest.fn()} />);
    expect(screen.queryByText("최근 본 곳")).toBeNull();
  });

  test("본 곳을 그리고 누르면 onOpen에 그 장소", async () => {
    await act(() => addRecentPlace({ placeId: 9, name: "센소지", category: "attraction" }));
    const onOpen = jest.fn();
    render(<RecentPlaces onOpen={onOpen} />);
    fireEvent.press(await screen.findByLabelText("센소지 다시 보기"));
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ placeId: 9, name: "센소지" }));
  });

  test("'지우기'를 누르면 구역이 사라지고 저장소도 빈 목록", async () => {
    await act(() => addRecentPlace({ placeId: 10, name: "도톤보리" }));
    render(<RecentPlaces onOpen={jest.fn()} />);
    await screen.findByText("최근 본 곳");
    fireEvent.press(screen.getByText("지우기"));
    await waitFor(() => expect(screen.queryByText("최근 본 곳")).toBeNull());
    expect(await AsyncStorage.getItem("recentPlaces:v1")).toBe("[]");
  });
});
