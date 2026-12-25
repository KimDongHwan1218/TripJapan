// 61차: 장소 길찾기·공유·주소 복사(placeActions), 내 글 컨테이너(MyPostsScreen.container), 탭 헤더(TabHeader), 리뷰 카드(ReviewCard)
import React from "react";
import { Share, Text as RNText } from "react-native";
import { render, fireEvent, act } from "@testing-library/react-native";

jest.mock("@/utils/openLink", () => ({ openLink: jest.fn() }));

const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
let mockFocus: (() => void) | null = null;
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNav,
  useFocusEffect: (cb: () => void) => {
    mockFocus = cb;
  },
}));
jest.mock("@/contexts/AuthContext", () => ({ useAuth: jest.fn(() => ({ user: { id: "u1" } })) }));
jest.mock("@/screens/community/hooks/useMyPosts", () => ({ useMyPosts: jest.fn() }));
jest.mock("@/hooks/useReturnToTab", () => ({ useReturnToTab: jest.fn(() => null) }));
// 컨테이너가 넘기는 props만 보려고 view를 가짜로
let mockViewProps: any = null;
jest.mock("@/screens/community/MyPostsScreen.view", () => (p: any) => {
  mockViewProps = p;
  return null;
});

import { openLink } from "@/utils/openLink";
import { openDirections, sharePlace, copyAddress, hasCoords } from "@/screens/search/utils/placeActions";
import MyPostsScreenContainer from "@/screens/community/MyPostsScreen.container";
import { useMyPosts } from "@/screens/community/hooks/useMyPosts";
import { useReturnToTab } from "@/hooks/useReturnToTab";
import { useAuth } from "@/contexts/AuthContext";
import TabHeader from "@/components/Header/TabHeader";
import { ReviewCard, CATEGORY_LABEL } from "@/screens/search/components/ReviewCard";

const Clipboard = require("react-native/Libraries/Components/Clipboard/Clipboard").default;

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

describe("placeActions", () => {
  const base = { id: 1, name: "一蘭 渋谷店", name_ko: "이치란 시부야점", address: "東京都渋谷区1-1", latitude: 35.1, longitude: 139.2 } as any;

  it("좌표가 있으면 좌표로 길찾기", () => {
    openDirections(base);
    expect(openLink).toHaveBeenCalledWith("https://www.google.com/maps/dir/?api=1&destination=35.1,139.2");
  });
  it("좌표가 0이어도(null 아님) 좌표로", () => {
    openDirections({ ...base, latitude: 0, longitude: 0 });
    expect((openLink as jest.Mock).mock.calls[0][0]).toMatch(/destination=0,0$/);
  });
  it("좌표가 없으면 이름+주소를 인코딩해 검색, 주소도 없으면 이름만", () => {
    openDirections({ ...base, latitude: null, longitude: null });
    expect((openLink as jest.Mock).mock.calls[0][0]).toBe(
      `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent("一蘭 渋谷店 東京都渋谷区1-1")}`
    );
    openDirections({ ...base, latitude: null, longitude: null, address: null });
    expect((openLink as jest.Mock).mock.calls[1][0]).toMatch(new RegExp(`${encodeURIComponent("一蘭 渋谷店")}$`));
  });
  it("공유는 한국어 이름·주소·지도 주소를 줄바꿈으로", () => {
    const spy = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" } as any);
    sharePlace(base);
    expect(spy).toHaveBeenCalledWith({
      message: "이치란 시부야점\n東京都渋谷区1-1\nhttps://www.google.com/maps/search/?api=1&query=35.1,139.2",
    });
  });
  it("좌표·주소·한국어 이름이 없으면 원래 이름만, 공유 실패해도 던지지 않음", async () => {
    const spy = jest.spyOn(Share, "share").mockRejectedValue(new Error("cancel"));
    expect(() => sharePlace({ ...base, name_ko: null, address: null, latitude: null, longitude: null })).not.toThrow();
    expect(spy).toHaveBeenCalledWith({ message: "一蘭 渋谷店" });
    await act(async () => {});
  });
  it("주소 복사는 주소, 빈 주소면 이름", () => {
    const spy = jest.spyOn(Clipboard, "setString").mockImplementation(() => {});
    jest.spyOn(console, "warn").mockImplementation(() => {});
    copyAddress(base);
    copyAddress({ ...base, address: "" });
    expect(spy.mock.calls).toEqual([["東京都渋谷区1-1"], ["一蘭 渋谷店"]]);
  });
  it("hasCoords: 한쪽만 있으면 false", () => {
    expect(hasCoords(base)).toBe(true);
    expect(hasCoords({ ...base, longitude: null })).toBe(false);
    expect(hasCoords({ ...base, latitude: undefined })).toBe(false);
  });
});

describe("MyPostsScreen.container", () => {
  const refresh = jest.fn();
  beforeEach(() => {
    mockViewProps = null;
    mockFocus = null;
    (useMyPosts as jest.Mock).mockReturnValue({ posts: [{ id: 7 }], loading: false, error: null, refresh });
  });

  it("훅 결과를 그대로 view에 넘기고, 사용자 id로 부름", () => {
    render(<MyPostsScreenContainer />);
    expect(useMyPosts).toHaveBeenCalledWith("u1");
    expect(mockViewProps.posts).toEqual([{ id: 7 }]);
    expect(mockViewProps.loading).toBe(false);
    expect(mockViewProps.error).toBeNull();
    mockViewProps.onRefresh();
    expect(refresh).toHaveBeenCalledTimes(1);
  });
  it("비로그인이면 undefined로 부름", () => {
    (useAuth as jest.Mock).mockReturnValueOnce({ user: null });
    render(<MyPostsScreenContainer />);
    expect(useMyPosts).toHaveBeenCalledWith(undefined);
  });
  it("오류·로딩 상태도 전달", () => {
    (useMyPosts as jest.Mock).mockReturnValue({ posts: [], loading: true, error: "실패", refresh });
    render(<MyPostsScreenContainer />);
    expect(mockViewProps.loading).toBe(true);
    expect(mockViewProps.error).toBe("실패");
  });
  it("글을 누르면 글 상세로", () => {
    render(<MyPostsScreenContainer />);
    mockViewProps.onPressPost(42);
    expect(mockNav.navigate).toHaveBeenCalledWith("PostDetailScreen", { postId: 42 });
  });
  it("첫 포커스는 다시 받지 않고 두 번째부터 refresh", () => {
    render(<MyPostsScreenContainer />);
    act(() => mockFocus!());
    expect(refresh).not.toHaveBeenCalled();
    act(() => mockFocus!());
    act(() => mockFocus!());
    expect(refresh).toHaveBeenCalledTimes(2);
  });
  it("returnTo가 없으면 뒤로 = goBack, 있으면 탭으로 돌아가는 함수", () => {
    render(<MyPostsScreenContainer />);
    mockViewProps.onGoBack();
    expect(mockNav.goBack).toHaveBeenCalled();
    const back = jest.fn();
    (useReturnToTab as jest.Mock).mockReturnValue(back);
    render(<MyPostsScreenContainer />);
    expect(mockViewProps.onGoBack).toBe(back);
  });
});

describe("TabHeader", () => {
  it("로고만 있고 오른쪽 칸 없음", () => {
    const { getByLabelText, queryByText } = render(<TabHeader />);
    expect(getByLabelText("niru")).toBeTruthy();
    expect(queryByText("오른쪽")).toBeNull();
  });
  it("오른쪽 내용을 그림", () => {
    const { getByText } = render(<TabHeader rightContent={<RNText>오른쪽</RNText>} />);
    expect(getByText("오른쪽")).toBeTruthy();
  });
});

describe("ReviewCard", () => {
  const now = Date.now();
  const rv = (o: Record<string, unknown> = {}) =>
    ({
      id: 5,
      user_id: "u1",
      rating: 3,
      title: null,
      content: "맛있어요",
      image_urls: [],
      created_at: new Date(now - 60_000).toISOString(),
      nickname: "여행자",
      profile_image: null,
      ...o,
    }) as any;

  it("별점 3이면 채운 별 3·빈 별 2, 닉네임 없으면 익명", () => {
    const { getAllByText, getByText } = render(<ReviewCard review={rv({ nickname: null })} isMine={false} />);
    expect(getAllByText("icon:star")).toHaveLength(3);
    expect(getAllByText("icon:star-outline")).toHaveLength(2);
    expect(getByText("익명")).toBeTruthy();
  });
  it("별점 0·5 경계", () => {
    const zero = render(<ReviewCard review={rv({ rating: 0 })} isMine={false} />);
    expect(zero.queryAllByText("icon:star")).toHaveLength(0);
    zero.unmount();
    const five = render(<ReviewCard review={rv({ rating: 5 })} isMine={false} />);
    expect(five.getAllByText("icon:star")).toHaveLength(5);
  });
  it("120자 이하는 더보기 없음, 121자는 잘리고 더보기→접기", () => {
    const short = render(<ReviewCard review={rv({ content: "가".repeat(120) })} isMine={false} />);
    expect(short.queryByText("더보기")).toBeNull();
    short.unmount();
    const long = "나".repeat(121);
    const r = render(<ReviewCard review={rv({ content: long })} isMine={false} />);
    expect(r.getByText(`${"나".repeat(120)}…`)).toBeTruthy();
    fireEvent.press(r.getByText("더보기"));
    expect(r.getByText(long)).toBeTruthy();
    expect(r.getByText("접기")).toBeTruthy();
  });
  it("남의 리뷰는 신고만", () => {
    const onReport = jest.fn();
    const { getByText, queryByText } = render(<ReviewCard review={rv()} isMine={false} onReport={onReport} />);
    expect(queryByText("수정")).toBeNull();
    fireEvent.press(getByText("신고"));
    expect(onReport).toHaveBeenCalledWith(5);
  });
  it("내 리뷰는 7일 안이면 수정·삭제", () => {
    const onEdit = jest.fn();
    const onDelete = jest.fn();
    const review = rv();
    const { getByText, queryByText } = render(<ReviewCard review={review} isMine onEdit={onEdit} onDelete={onDelete} />);
    expect(queryByText("신고")).toBeNull();
    fireEvent.press(getByText("수정"));
    fireEvent.press(getByText("삭제"));
    expect(onEdit).toHaveBeenCalledWith(review);
    expect(onDelete).toHaveBeenCalledWith(5);
  });
  it("내 리뷰라도 7일이 지나면 버튼 없음", () => {
    const old = new Date(now - 7 * 24 * 60 * 60 * 1000 - 1000).toISOString();
    const { queryByText } = render(<ReviewCard review={rv({ created_at: old })} isMine />);
    expect(queryByText("수정")).toBeNull();
    expect(queryByText("삭제")).toBeNull();
    expect(queryByText("신고")).toBeNull();
  });
  it("콜백이 없어도 눌러서 터지지 않음", () => {
    const { getByText } = render(<ReviewCard review={rv()} isMine />);
    expect(() => fireEvent.press(getByText("삭제"))).not.toThrow();
  });
  it("제목이 있으면 보임, 기본 프로필 주소·상대경로는 사람 아이콘", () => {
    const { getByText } = render(<ReviewCard review={rv({ title: "최고", profile_image: "u1/profile/a.jpg" })} isMine={false} />);
    expect(getByText("최고")).toBeTruthy();
    expect(getByText("icon:person")).toBeTruthy();
  });
  it("진짜 프로필 주소면 사람 아이콘 대신 사진", () => {
    const { queryByText } = render(<ReviewCard review={rv({ profile_image: "https://img.test/p.jpg" })} isMine={false} />);
    expect(queryByText("icon:person")).toBeNull();
  });
  it("CATEGORY_LABEL에 편의시설 이름이 있음", () => {
    expect(CATEGORY_LABEL.locker).toBe("코인락커");
    expect(CATEGORY_LABEL.charging).toBe("충전");
  });
});
