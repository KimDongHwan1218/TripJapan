// 화면 테스트 89차 — components/express(표현 층: PhotoTile·PhotoTileRow·Avatar·StampBadge·chunkExplore·ExploreGrid·PostRow·PhotoStrip·
// CoverGrid·LinkTitle), components/SaveButton, components/ui/ImageLightbox. 88차 '다음 차수' 메모.
// 2026-12-26 오토파일럿(tests-screens-89). 공통 목은 __tests__/jest.setup.tsx
import React from "react";
import { Dimensions, FlatList, Image } from "react-native";
import { render, screen, fireEvent, act } from "@testing-library/react-native";
import {
  Avatar,
  badgeLabel,
  chunkExplore,
  CoverGrid,
  ExploreGrid,
  LinkTitle,
  PhotoStrip,
  PhotoTile,
  PhotoTileRow,
  PostRow,
  StampBadge,
} from "@/components/express";
import SaveButton from "@/components/SaveButton";
import ImageLightbox from "@/components/ui/ImageLightbox";

const mockToggle = jest.fn();
const mockIsFav = jest.fn();
jest.mock("@/contexts/FavoritesContext", () => ({
  useFavorites: () => ({ isFavorite: mockIsFav, toggleFavorite: mockToggle }),
}));
const mockToast = jest.fn();
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockToast }) }));

const KANA = /[\u3040-\u30ff]/;
const items = (n: number, uri = (i: number) => `https://x.test/${i}.jpg`) =>
  Array.from({ length: n }, (_, i) => ({ key: `k${i}`, uri: uri(i), onPress: jest.fn() }));

beforeEach(() => jest.clearAllMocks());

describe("PhotoTile", () => {
  test("사진·제목·별점 · 부제·딱지, 누르면 onPress(라벨 = 제목)", () => {
    const fn = jest.fn();
    render(<PhotoTile uri="https://x.test/a.jpg" title="센소지" sub="도쿄" rating="★4.3 (128)" badge="인기" onPress={fn} />);
    expect(screen.UNSAFE_getByType(Image).props.source).toEqual({ uri: "https://x.test/a.jpg" });
    expect(screen.getByText("인기")).toBeTruthy();
    expect(screen.getByText(/★4\.3 \(128\) · 도쿄/)).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "센소지" }));
    expect(fn).toHaveBeenCalled();
  });

  test("더미 사진 주소(dummy.image)면 사진 대신 카테고리 아이콘", () => {
    render(<PhotoTile uri="https://dummy.image/place_1.jpg" category="cafe" title="카페" onPress={() => {}} />);
    expect(screen.UNSAFE_queryByType(Image)).toBeNull();
    expect(screen.getByText("icon:cafe")).toBeTruthy();
  });

  test("사진이 깨지면(onError) 아이콘으로 바뀜", () => {
    render(<PhotoTile uri="https://x.test/broken.jpg" category="restaurant" title="라멘" onPress={() => {}} />);
    fireEvent(screen.UNSAFE_getByType(Image), "error");
    expect(screen.getByText("icon:restaurant")).toBeTruthy();
  });

  test("별점·부제가 없으면 둘째 줄 없음, 부제만 있으면 가운뎃점 없이", () => {
    const { rerender } = render(<PhotoTile title="이름만" onPress={() => {}} />);
    expect(screen.queryByText(/·/)).toBeNull();
    rerender(<PhotoTile title="이름만" sub="오사카" onPress={() => {}} />);
    expect(screen.getByText("오사카")).toBeTruthy();
    expect(screen.queryByText(/·/)).toBeNull();
  });

  test("PhotoTileRow는 자식 타일을 모두 그림", () => {
    render(
      <PhotoTileRow>
        <PhotoTile title="A" onPress={() => {}} />
        <PhotoTile title="B" onPress={() => {}} />
      </PhotoTileRow>
    );
    expect(screen.getAllByRole("button")).toHaveLength(2);
  });
});

describe("Avatar·StampBadge·LinkTitle", () => {
  test("Avatar: https 사진이면 그림, 서버 기본 사진·저장 경로면 사람 아이콘", () => {
    const { rerender } = render(<Avatar uri="https://x.test/me.jpg" />);
    expect(screen.UNSAFE_getByType(Image)).toBeTruthy();
    rerender(<Avatar uri="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRbFQcO-4Xn3BmOajGASg21cqBAAQvPz7zYpw" />);
    expect(screen.getByText("icon:person")).toBeTruthy();
    rerender(<Avatar uri="u1/profile/a.jpg" />);
    expect(screen.getByText("icon:person")).toBeTruthy();
  });

  test("badgeLabel: 다녀온 횟수 / 아직", () => {
    expect(badgeLabel("Tokyo", 2)).toBe("도쿄 2번 다녀옴");
    expect(badgeLabel("Tokyo", 0)).toBe("도쿄 — 아직");
  });

  test("StampBadge: 모르는 도시는 아무것도 안 그림", () => {
    const { toJSON } = render(<StampBadge city="Atlantis" />);
    expect(toJSON()).toBeNull();
  });

  test("StampBadge interactive: 누르면 말풍선이 열리고 다시 누르면 닫힘", () => {
    render(<StampBadge city="Tokyo" count={3} interactive />);
    const b = screen.getByRole("button", { name: "도쿄 3번 다녀옴" });
    expect(screen.queryByText("도쿄 3번 다녀옴")).toBeNull();
    fireEvent.press(b);
    expect(screen.getByText("도쿄 3번 다녀옴")).toBeTruthy();
    fireEvent.press(b);
    expect(screen.queryByText("도쿄 3번 다녀옴")).toBeNull();
  });

  test("LinkTitle: '제목 더 보기' 버튼", () => {
    const fn = jest.fn();
    render(<LinkTitle title="니루톡" onPress={fn} />);
    fireEvent.press(screen.getByRole("button", { name: "니루톡 더 보기" }));
    expect(fn).toHaveBeenCalled();
  });
});

describe("사진 격자·줄", () => {
  test("chunkExplore: 6장씩 자름(13장 → 6·6·1), 빈 배열은 빈 배열", () => {
    expect(chunkExplore(items(13)).map((b) => b.length)).toEqual([6, 6, 1]);
    expect(chunkExplore([])).toEqual([]);
  });

  test("ExploreGrid: 사진마다 '사진 글 보기', 누르면 그 사진의 onPress", () => {
    const list = items(7);
    render(<ExploreGrid items={list} />);
    const btns = screen.getAllByLabelText("사진 글 보기");
    expect(btns).toHaveLength(7);
    fireEvent.press(btns[0]);
    expect(list[0].onPress).toHaveBeenCalled();
  });

  test("ExploreGrid: 그릴 수 없는 주소(빈 값·저장 경로)는 회색 칸, Image 없음", () => {
    render(<ExploreGrid items={items(2, (i) => (i === 0 ? "" : "u1/post/a.jpg"))} />);
    expect(screen.getAllByLabelText("사진 글 보기")).toHaveLength(2);
    expect(screen.UNSAFE_queryAllByType(Image)).toHaveLength(0);
  });

  test("PhotoStrip: 사진 개수만큼 버튼, 누르면 onPress", () => {
    const list = items(3);
    render(<PhotoStrip items={list} />);
    fireEvent.press(screen.getAllByLabelText("사진 글 보기")[2]);
    expect(list[2].onPress).toHaveBeenCalled();
    expect(screen.UNSAFE_getAllByType(Image)).toHaveLength(3);
  });

  test("CoverGrid: 제목·닉네임·스탬프, 누르면 onPress", () => {
    const fn = jest.fn();
    render(<CoverGrid items={[{ key: "a", uri: "https://x.test/a.jpg", title: "교토 단풍", nickname: "여행자", badge: { city: "Kyoto", count: 1 }, onPress: fn }]} />);
    expect(screen.getByText("여행자")).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "교토 단풍" }));
    expect(fn).toHaveBeenCalled();
  });
});

describe("PostRow", () => {
  test("제목·미리보기·메타, 누르면 onPress, 가나 없음", () => {
    const fn = jest.fn();
    render(<PostRow title="오사카 맛집 추천해 주세요" body="3박 4일이에요" meta="여행자 · 3분 전 · 댓글 2" onPress={fn} />);
    expect(screen.getByText("3박 4일이에요")).toBeTruthy();
    fireEvent.press(screen.getByText("오사카 맛집 추천해 주세요"));
    expect(fn).toHaveBeenCalled();
    expect(JSON.stringify(screen.toJSON())).not.toMatch(KANA);
  });

  test("제목·본문이 없으면 메타만, 사진 주소가 있으면 썸네일", () => {
    const { rerender } = render(<PostRow title={null} body={null} meta="메타" image="https://x.test/t.jpg" onPress={() => {}} />);
    expect(screen.getByText("메타")).toBeTruthy();
    expect(screen.UNSAFE_getByType(Image)).toBeTruthy();
    rerender(<PostRow meta="메타" image="u1/post/a.jpg" onPress={() => {}} />);
    expect(screen.UNSAFE_queryByType(Image)).toBeNull();
  });
});

describe("SaveButton", () => {
  const place = { id: 7, name: "센소지" } as never;

  test("저장 안 됨: '저장' + 빈 하트, 누르면 toggleFavorite(place)", async () => {
    mockIsFav.mockReturnValue(false);
    mockToggle.mockResolvedValue(undefined);
    render(<SaveButton place={place} />);
    expect(screen.getByText("icon:heart-outline")).toBeTruthy();
    await act(async () => fireEvent.press(screen.getByRole("button", { name: "저장" })));
    expect(mockToggle).toHaveBeenCalledWith(place);
    expect(mockToast).not.toHaveBeenCalled();
  });

  test("저장됨: '저장 취소' + 꽉 찬 하트", () => {
    mockIsFav.mockReturnValue(true);
    render(<SaveButton place={place} />);
    expect(screen.getByRole("button", { name: "저장 취소" })).toBeTruthy();
    expect(screen.getByText("icon:heart")).toBeTruthy();
  });

  test("저장 실패(서버 500 등으로 reject)면 오류 토스트", async () => {
    mockIsFav.mockReturnValue(false);
    mockToggle.mockRejectedValue(new Error("500"));
    render(<SaveButton place={place} />);
    await act(async () => fireEvent.press(screen.getByRole("button", { name: "저장" })));
    expect(mockToast).toHaveBeenCalledWith("저장하지 못했어요. 잠시 후 다시 해주세요.", "error");
  });
});

describe("ImageLightbox", () => {
  const imgs = ["https://x.test/1.jpg", "https://x.test/2.jpg", "https://x.test/3.jpg"];

  test("열면 initialIndex 기준 'n / 전체', 닫기 버튼이 onClose", () => {
    const close = jest.fn();
    render(<ImageLightbox images={imgs} visible initialIndex={1} onClose={close} />);
    expect(screen.getByText("2 / 3")).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "사진 닫기" }));
    expect(close).toHaveBeenCalled();
  });

  test("사진이 한 장이면 번호 표시 없음", () => {
    render(<ImageLightbox images={[imgs[0]]} visible initialIndex={0} onClose={() => {}} />);
    expect(screen.queryByText(/\/ 1/)).toBeNull();
  });

  test("넘기면(스크롤 끝) 번호가 바뀌고, 다시 열면 initialIndex로 돌아감", () => {
    const { width } = Dimensions.get("window");
    const { rerender } = render(<ImageLightbox images={imgs} visible initialIndex={0} onClose={() => {}} />);
    fireEvent(screen.UNSAFE_getByType(FlatList), "momentumScrollEnd", { nativeEvent: { contentOffset: { x: width * 2 } } });
    expect(screen.getByText("3 / 3")).toBeTruthy();
    rerender(<ImageLightbox images={imgs} visible={false} initialIndex={0} onClose={() => {}} />);
    rerender(<ImageLightbox images={imgs} visible initialIndex={0} onClose={() => {}} />);
    expect(screen.getByText("1 / 3")).toBeTruthy();
  });

  test("visible=false면 아무것도 안 보임", () => {
    render(<ImageLightbox images={imgs} visible={false} initialIndex={0} onClose={() => {}} />);
    expect(screen.queryByRole("button", { name: "사진 닫기" })).toBeNull();
  });
});

