// 장소 상세 view 추가(DetailScreen.view) — 기존 DetailScreen.test(받는 중·실패·리뷰 쓰기 버튼 4개) 밖:
// 요약 줄(★평균(개수) · 종류 · 도보/거리), 유튜버 칩·한줄평(일본어 숨김)·영상 링크(http만), 행동 셋(저장·길찾기·공유),
// 주소 복사·시설 정보 줄·출처, 머리(사진 → 지도 → 회색), 사진 줄 전환, 사진 출처(위키미디어), 아래 고정 버튼 분기와 며칠차 고르기,
// 리뷰 구역(없음 안내·내 리뷰 수정·남 리뷰 신고). 2026-12-24 오토파일럿(tests-screens-30), 공통 목은 jest.setup.tsx
import React from "react";
import { Clipboard, Image, Linking, Share } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import DetailView from "@/screens/search/DetailScreen.view";
import type { PlaceDetail, Review } from "@/screens/search/hooks/usePlaceDetail";

jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ goBack: jest.fn() }) }));

const base: PlaceDetail = {
  id: 3,
  name: "Sensoji",
  name_ko: "센소지",
  address: "도쿄도 다이토구 아사쿠사 2-3-1",
  description: "",
  thumbnail_url: null,
  images: [],
  latitude: 35.7148,
  longitude: 139.7967,
  category: "attraction",
  reviews: [],
};
const review = (id: number, over: Partial<Review> = {}): Review => ({
  id,
  user_id: "u1",
  rating: 4,
  title: null,
  content: `리뷰 ${id}`,
  image_urls: [],
  created_at: new Date().toISOString(),
  nickname: `닉${id}`,
  profile_image: null,
  ...over,
});

type P = React.ComponentProps<typeof DetailView>;
function setup(place: Partial<PlaceDetail> = {}, over: Partial<P> = {}) {
  const p: P = {
    walk: null,
    distanceKm: null,
    me: null,
    place: { ...base, ...place },
    youtuberMeta: null,
    loading: false,
    error: false,
    onRetry: jest.fn(),
    favorited: false,
    onBack: jest.fn(),
    hasMyReview: false,
    currentUserId: null,
    onDeleteReview: jest.fn(),
    onReportReview: jest.fn(),
    onEditReview: jest.fn(),
    planDays: null,
    plannedDay: -1,
    ...over,
  };
  const r = render(<DetailView {...p} />);
  return { p, ...r };
}

let openURL: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true as never);
});
afterEach(() => jest.restoreAllMocks());

describe("요약 줄", () => {
  it("리뷰가 없으면 별점 없이 '종류'만", () => {
    setup();
    expect(screen.getByText("관광")).toBeTruthy();
    expect(screen.queryByLabelText(/별점/)).toBeNull();
  });

  it("리뷰 평균(소수 한 자리)·개수를 접근성 이름과 함께, 종류 앞에 '·'", () => {
    setup({ reviews: [review(1, { rating: 4 }), review(2, { rating: 5 }), review(3, { rating: 4 })] });
    expect(screen.getByLabelText("별점 4.3점, 리뷰 3개")).toBeTruthy();
    expect(screen.getByText("(3)")).toBeTruthy();
    expect(screen.getByText("· 관광")).toBeTruthy();
  });

  it("도보 경로가 있으면 '도보 N분'이 거리보다 먼저", () => {
    const me = { latitude: 35.71, longitude: 139.79 };
    setup({}, { walk: { duration: "12분", distance: "900m", points: [me], me }, distanceKm: 0.9, me });
    expect(screen.getByText("관광 · 도보 12분")).toBeTruthy();
  });

  it("경로 없이 거리만 있으면 km로", () => {
    setup({}, { distanceKm: 7.25, me: { latitude: 35, longitude: 139 } });
    expect(screen.getByText("관광 · 7.3km")).toBeTruthy();
  });

  it("시설 extra.label이 카테고리보다 우선, 모르는 카테고리는 원래 값", () => {
    const { rerender, p } = setup({ extra: { label: "코인락커" } });
    expect(screen.getByText("코인락커")).toBeTruthy();
    rerender(<DetailView {...p} place={{ ...base, category: "onsen_x" }} />);
    expect(screen.getByText("onsen_x")).toBeTruthy();
  });

  it("이름은 한국어 이름 먼저, 없으면 원래 이름", () => {
    const { rerender, p } = setup();
    expect(screen.getByText("센소지")).toBeTruthy();
    rerender(<DetailView {...p} place={{ ...base, name_ko: null }} />);
    expect(screen.getAllByText("Sensoji").length).toBeGreaterThan(0);
  });
});

describe("행동 줄", () => {
  it("onToggleFavorite가 없으면 저장 버튼 없음", () => {
    setup();
    expect(screen.queryByText("저장")).toBeNull();
    expect(screen.getByText("길찾기")).toBeTruthy();
    expect(screen.getByText("공유")).toBeTruthy();
  });

  it("저장 전 '저장'(빈 하트), 저장 후 '저장됨'(채운 하트), 누르면 onToggleFavorite", () => {
    const onToggleFavorite = jest.fn();
    const { rerender, p } = setup({}, { onToggleFavorite });
    expect(screen.getByText("icon:heart-outline")).toBeTruthy();
    fireEvent.press(screen.getByText("저장"));
    expect(onToggleFavorite).toHaveBeenCalledTimes(1);
    rerender(<DetailView {...p} favorited />);
    expect(screen.getByText("저장됨")).toBeTruthy();
    expect(screen.getByText("icon:heart")).toBeTruthy();
  });

  it("길찾기는 좌표로 구글 지도 길찾기", () => {
    setup();
    fireEvent.press(screen.getByText("길찾기"));
    expect(openURL).toHaveBeenCalledWith("https://www.google.com/maps/dir/?api=1&destination=35.7148,139.7967");
  });

  it("공유는 한국어 이름·주소·지도 주소", () => {
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" } as never);
    setup();
    fireEvent.press(screen.getByText("공유"));
    expect(share).toHaveBeenCalledWith({
      message: "센소지\n도쿄도 다이토구 아사쿠사 2-3-1\nhttps://www.google.com/maps/search/?api=1&query=35.7148,139.7967",
    });
  });
});

describe("정보 줄·출처", () => {
  it("주소 줄을 누르면 주소 복사", () => {
    const set = jest.spyOn(Clipboard, "setString").mockImplementation(() => {});
    setup();
    fireEvent.press(screen.getByLabelText("주소 복사"));
    expect(set).toHaveBeenCalledWith("도쿄도 다이토구 아사쿠사 2-3-1");
  });

  it("일본어 주소는 숨김(일본어 금지) — 주소 복사 줄도 없음", () => {
    setup({ address: "東京都台東区浅草2-3-1" });
    expect(screen.queryByLabelText("주소 복사")).toBeNull();
    expect(screen.queryByText("東京都台東区浅草2-3-1")).toBeNull();
  });

  it("시설 정보 줄은 '라벨 · 값'으로, 확인일·상태·좌표 기준·출처 링크", () => {
    setup({
      extra: {
        info: [{ label: "요금", value: "400엔" }, { label: "크기", value: "소형" }],
        status: "운영 중으로 보임",
        coordinate_note: "역 개찰구 기준",
        checked_on: "2026-12-01",
        sources: ["https://src.test/a", "https://src.test/b"],
      },
    });
    expect(screen.getByText("요금 · 400엔")).toBeTruthy();
    expect(screen.getByText("크기 · 소형")).toBeTruthy();
    expect(screen.getByText("운영 중으로 보임")).toBeTruthy();
    expect(screen.getByText("지도 위치: 역 개찰구 기준")).toBeTruthy();
    expect(screen.getByText("2026-12-01 확인. 현장 상황은 다를 수 있어요.")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("출처 보기"));
    expect(openURL).toHaveBeenCalledWith("https://src.test/a");
  });

  it("설명은 한국어면 보이고 일본어면 숨김", () => {
    const { rerender, p } = setup({ description: "도쿄에서 가장 오래된 절" });
    expect(screen.getByText("도쿄에서 가장 오래된 절")).toBeTruthy();
    rerender(<DetailView {...p} place={{ ...base, description: "東京最古の寺" }} />);
    expect(screen.queryByText("東京最古の寺")).toBeNull();
  });
});

describe("유튜버 추천", () => {
  const yt = { youtuber: "먹방왕", sourceVideoUrl: "https://youtu.be/abc", ratingNote: "국물이 진해요" };

  it("요약 칩 + 추천 구역(한줄평·영상 보기 → 열기)", () => {
    setup({}, { youtuberMeta: yt });
    expect(screen.getAllByText("먹방왕 추천")).toHaveLength(2);
    expect(screen.getByText("“국물이 진해요”")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("먹방왕 영상 보기"));
    expect(openURL).toHaveBeenCalledWith("https://youtu.be/abc");
  });

  it("일본어 한줄평은 숨기고, http(s)가 아닌 영상 주소는 링크를 안 그림 → 구역째 없음(칩만)", () => {
    setup({}, { youtuberMeta: { youtuber: "먹방왕", sourceVideoUrl: "youtu.be/abc", ratingNote: "美味しい" } });
    expect(screen.getAllByText("먹방왕 추천")).toHaveLength(1);
    expect(screen.queryByText(/美味しい/)).toBeNull();
    expect(screen.queryByLabelText("먹방왕 영상 보기")).toBeNull();
  });
});

describe("머리 사진·지도", () => {
  it("사진도 좌표도 없으면 회색 면(그림 아이콘)", () => {
    setup({ latitude: null, longitude: null });
    expect(screen.getByText("icon:image-outline")).toBeTruthy();
    expect(screen.queryByTestId("map")).toBeNull();
  });

  it("사진이 없고 좌표가 있으면 머리에 지도 하나", () => {
    setup();
    expect(screen.getAllByTestId("map")).toHaveLength(1);
  });

  it("더미 사진 주소(dummy.image)는 사진 없음으로 → 지도 머리", () => {
    const { UNSAFE_queryAllByType } = setup({ thumbnail_url: "https://dummy.image/place_3.jpg" });
    expect(UNSAFE_queryAllByType(Image)).toHaveLength(0);
    expect(screen.getAllByTestId("map")).toHaveLength(1);
  });

  it("사진이 있으면 머리는 사진, 지도는 주소 아래 작은 지도로(여전히 하나)", () => {
    const { UNSAFE_getAllByType } = setup({ thumbnail_url: "https://img.test/a.jpg" });
    expect(UNSAFE_getAllByType(Image)[0].props.source).toEqual({ uri: "https://img.test/a.jpg" });
    expect(screen.getAllByTestId("map")).toHaveLength(1);
  });

  it("사진이 한 장이면 사진 줄 없음, 여러 장이면 줄을 누를 때 머리 사진이 바뀜", () => {
    const { UNSAFE_getAllByType } = setup({ images: ["https://img.test/1.jpg", "https://img.test/2.jpg", "http://insecure.test/3.jpg"] });
    // http는 걸러져 2장 → 줄 칸 2개
    expect(screen.getByLabelText("사진 1 크게 보기")).toBeTruthy();
    expect(screen.queryByLabelText("사진 3 크게 보기")).toBeNull();
    expect(UNSAFE_getAllByType(Image)[0].props.source.uri).toBe("https://img.test/1.jpg");
    fireEvent.press(screen.getByLabelText("사진 2 크게 보기"));
    expect(UNSAFE_getAllByType(Image)[0].props.source.uri).toBe("https://img.test/2.jpg");
  });

  it("머리 사진이 깨지면(onError) 다음 사진으로, 다 깨지면 지도", () => {
    const { UNSAFE_getAllByType, UNSAFE_queryAllByType } = setup({ images: ["https://img.test/1.jpg", "https://img.test/2.jpg"] });
    fireEvent(UNSAFE_getAllByType(Image)[0], "error");
    expect(UNSAFE_getAllByType(Image)[0].props.source.uri).toBe("https://img.test/2.jpg");
    fireEvent(UNSAFE_getAllByType(Image)[0], "error");
    expect(UNSAFE_queryAllByType(Image)).toHaveLength(0);
    expect(screen.getAllByTestId("map")).toHaveLength(1);
  });

  it("위키미디어 사진이면 UA 머리와 작가·라이선스 표시, 누르면 원본 페이지", () => {
    const uri = "https://upload.wikimedia.org/x.jpg";
    const { UNSAFE_getAllByType } = setup({
      thumbnail_url: uri,
      photo_credit: { author: "Kim", license: "CC BY-SA 4.0", pageUrl: "https://commons.wikimedia.org/wiki/File:x.jpg" } as any,
    });
    expect(UNSAFE_getAllByType(Image)[0].props.source.headers["User-Agent"]).toMatch(/^niru\//);
    expect(screen.getByText("사진 Kim · CC BY-SA 4.0 · Wikimedia Commons")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("사진 출처 보기"));
    expect(openURL).toHaveBeenCalledWith("https://commons.wikimedia.org/wiki/File:x.jpg");
  });

  it("떠 있는 뒤로 버튼은 onBack", () => {
    const { p } = setup();
    fireEvent.press(screen.getByLabelText("뒤로"));
    expect(p.onBack).toHaveBeenCalledTimes(1);
  });
});

describe("아래 고정 버튼·며칠차 고르기", () => {
  const days = ["1일차 · 3.10", "2일차 · 3.11", "3일차 · 3.12"];

  it("아무 행동도 없으면 아래 버튼 줄 자체가 없음", () => {
    setup();
    expect(screen.queryByText("일정에 담기")).toBeNull();
    expect(screen.queryByText("리뷰 쓰기")).toBeNull();
  });

  it("여행이 없으면(onGoPlan) '일정에 담기'가 일정 탭으로", () => {
    const onGoPlan = jest.fn();
    setup({}, { onGoPlan });
    fireEvent.press(screen.getByText("일정에 담기"));
    expect(onGoPlan).toHaveBeenCalledTimes(1);
  });

  it("담을 날이 있으면 고르기 창 → 고른 칸 번호로 onAddToDay", () => {
    const onAddToDay = jest.fn();
    setup({}, { onAddToDay, planDays: days });
    expect(screen.queryByText("며칠차에 담을까요?")).toBeNull();
    fireEvent.press(screen.getByText("일정에 담기"));
    expect(screen.getByText("며칠차에 담을까요?")).toBeTruthy();
    fireEvent.press(screen.getByText("2일차 · 3.11"));
    expect(onAddToDay).toHaveBeenCalledWith(1);
    expect(screen.queryByText("며칠차에 담을까요?")).toBeNull();
  });

  it("이미 담긴 날은 'N일차에 담겨 있어요', 창에서 그 칸은 '담겨 있음'이고 눌러도 무시", () => {
    const onAddToDay = jest.fn();
    setup({}, { onAddToDay, planDays: days, plannedDay: 2 });
    fireEvent.press(screen.getByText("3일차에 담겨 있어요"));
    expect(screen.getByText("담겨 있음")).toBeTruthy();
    fireEvent.press(screen.getByText("3일차 · 3.12"));
    expect(onAddToDay).not.toHaveBeenCalled();
  });

  it("바깥(닫기)을 누르면 고르지 않고 닫힘", () => {
    const onAddToDay = jest.fn();
    setup({}, { onAddToDay, planDays: days });
    fireEvent.press(screen.getByText("일정에 담기"));
    fireEvent.press(screen.getByLabelText("닫기"));
    expect(screen.queryByText("며칠차에 담을까요?")).toBeNull();
    expect(onAddToDay).not.toHaveBeenCalled();
  });
});

describe("리뷰 구역", () => {
  it("onPressWriteReview가 없으면 리뷰 구역 없음", () => {
    setup();
    expect(screen.queryByText("리뷰")).toBeNull();
    expect(screen.queryByText("아직 리뷰가 없어요")).toBeNull();
  });

  it("리뷰가 없으면 제목 '리뷰' + 없음 안내, 아래 버튼이 리뷰 쓰기라 제목 옆 링크는 없음", () => {
    setup({}, { onPressWriteReview: jest.fn() });
    expect(screen.getByText("리뷰")).toBeTruthy();
    expect(screen.getByText("아직 리뷰가 없어요")).toBeTruthy();
    expect(screen.getAllByText("리뷰 쓰기")).toHaveLength(1);
  });

  it("아래 버튼이 '일정에 담기'면 제목 옆에 '리뷰 쓰기' 링크", () => {
    const onPressWriteReview = jest.fn();
    setup({}, { onPressWriteReview, onGoPlan: jest.fn() });
    fireEvent.press(screen.getByText("리뷰 쓰기"));
    expect(onPressWriteReview).toHaveBeenCalledTimes(1);
  });

  it("내 리뷰가 있으면 리뷰 쓰기 버튼·링크 모두 없음", () => {
    setup({ reviews: [review(1, { user_id: "me" })] }, { onPressWriteReview: jest.fn(), hasMyReview: true, currentUserId: "me" });
    expect(screen.queryByText("리뷰 쓰기")).toBeNull();
  });

  it("제목은 '평균 · 리뷰 N', 내 리뷰(숫자 id도 문자열로 비교)는 수정, 남의 리뷰는 신고", () => {
    const onEditReview = jest.fn();
    const onReportReview = jest.fn();
    const onDeleteReview = jest.fn();
    const mine = review(1, { user_id: "7", rating: 5 });
    const other = review(2, { user_id: "8", rating: 4 });
    setup({ reviews: [mine, other] }, { onPressWriteReview: jest.fn(), hasMyReview: true, currentUserId: 7, onEditReview, onReportReview, onDeleteReview });
    expect(screen.getByText("4.5 · 리뷰 2")).toBeTruthy();
    expect(screen.getAllByText("수정")).toHaveLength(1);
    fireEvent.press(screen.getByText("수정"));
    expect(onEditReview).toHaveBeenCalledWith(mine);
    fireEvent.press(screen.getByText("신고"));
    expect(onReportReview).toHaveBeenCalledWith(2);
    fireEvent.press(screen.getByText("삭제"));
    expect(onDeleteReview).toHaveBeenCalledWith(1);
  });

  it("비로그인(currentUserId 없음)이면 user_id가 있어도 내 리뷰로 안 봄", () => {
    setup({ reviews: [review(1, { user_id: "u1" })] }, { onPressWriteReview: jest.fn() });
    expect(screen.queryByText("수정")).toBeNull();
    expect(screen.getByText("신고")).toBeTruthy();
  });
});
