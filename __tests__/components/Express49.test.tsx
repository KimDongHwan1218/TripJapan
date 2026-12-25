// 표현 층 부품(components/express) — 제목 링크, 아바타, 도시 스탬프, 사진 칸, 표지 격자, 사진 탐색 덩어리, 글 줄, 사진 줄.
// 2026-12-25 오토파일럿(tests-screens-49)
import React from "react";
import { Image } from "react-native";
import { render, fireEvent, screen } from "@testing-library/react-native";
import {
  LinkTitle,
  Avatar,
  badgeLabel,
  StampBadge,
  PhotoTile,
  CoverGrid,
  chunkExplore,
  ExploreBlock,
  ExploreGrid,
  PostRow,
  PhotoStrip,
  type ExploreItem,
} from "@/components/express";

jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }) }));

const images = () => screen.UNSAFE_queryAllByType(Image);
const ex = (n: number, prefix = "e"): ExploreItem[] =>
  Array.from({ length: n }, (_, i) => ({ key: `${prefix}${i}`, uri: `https://img.test/${i}.jpg`, onPress: jest.fn() }));

describe("LinkTitle", () => {
  test("제목과 화살표, '더 보기' 접근성 이름, 누르면 onPress", () => {
    const onPress = jest.fn();
    render(<LinkTitle title="니루톡" onPress={onPress} />);
    expect(screen.getByText("니루톡")).toBeTruthy();
    expect(screen.getByText("icon:chevron-forward")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("니루톡 더 보기"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe("Avatar", () => {
  test("https 주소면 사진", () => {
    render(<Avatar uri="https://img.test/me.jpg" />);
    expect(images()).toHaveLength(1);
    expect(images()[0].props.source).toEqual({ uri: "https://img.test/me.jpg" });
  });

  test("주소 없음·버킷 경로·서버 기본 사진이면 사람 아이콘", () => {
    const { rerender } = render(<Avatar uri={null} />);
    expect(screen.getByText("icon:person")).toBeTruthy();
    rerender(<Avatar uri="u1/profile/a.jpg" />);
    expect(images()).toHaveLength(0);
    rerender(<Avatar uri="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRbFQcO-4Xn3BmOajGASg21cqBAAQvPz7zYpw" />);
    expect(images()).toHaveLength(0);
    expect(screen.getByText("icon:person")).toBeTruthy();
  });

  test("위키미디어 사진은 User-Agent 머리글을 붙임", () => {
    render(<Avatar uri="https://upload.wikimedia.org/a.jpg" />);
    expect(images()[0].props.source.headers["User-Agent"]).toMatch(/^niru\//);
  });
});

describe("badgeLabel·StampBadge", () => {
  test("다녀온 횟수 / 아직 — 모르는 도시는 키 그대로", () => {
    expect(badgeLabel("Tokyo", 2)).toBe("도쿄 2번 다녀옴");
    expect(badgeLabel("Tokyo", 0)).toBe("도쿄 — 아직");
    expect(badgeLabel("atlantis", 1)).toBe("atlantis 1번 다녀옴");
    // 현재 동작 고정: 소문자 키(tokyo)는 CITY_META(Tokyo)와 안 맞아 영어 키 그대로 나옴
    expect(badgeLabel("tokyo", 1)).toBe("tokyo 1번 다녀옴");
  });

  test("현재 동작 고정: 횟수가 음수여도 '아직'으로 봄", () => {
    expect(badgeLabel("Osaka", -1)).toBe("오사카 — 아직");
  });

  test("모르는 도시면 아무것도 안 그림", () => {
    render(<StampBadge city="atlantis" />);
    expect(screen.toJSON()).toBeNull();
  });

  test("누를 수 없는 스탬프는 사진만, 접근성 버튼 없음", () => {
    render(<StampBadge city="Tokyo" count={1} />);
    expect(images()).toHaveLength(1);
    expect(screen.queryByLabelText("도쿄 1번 다녀옴")).toBeNull();
  });

  test("누를 수 있는 스탬프: 누르면 이름표가 열리고 다시 누르면 닫힘", () => {
    render(<StampBadge city="Tokyo" count={3} interactive />);
    const btn = screen.getByLabelText("도쿄 3번 다녀옴");
    expect(screen.queryAllByText("도쿄 3번 다녀옴")).toHaveLength(0);
    fireEvent.press(btn);
    expect(screen.getByText("도쿄 3번 다녀옴")).toBeTruthy();
    fireEvent.press(btn);
    expect(screen.queryAllByText("도쿄 3번 다녀옴")).toHaveLength(0);
  });

  test("길게 누르면 열리고, 길게 다시 눌러도 열린 채", () => {
    render(<StampBadge city="Osaka" count={0} interactive />);
    const btn = screen.getByLabelText("오사카 — 아직");
    fireEvent(btn, "longPress");
    fireEvent(btn, "longPress");
    expect(screen.getByText("오사카 — 아직")).toBeTruthy();
  });
});

describe("PhotoTile", () => {
  test("https 사진 + 별점·부가 줄 · 딱지", () => {
    const onPress = jest.fn();
    render(<PhotoTile uri="https://img.test/a.jpg" title="센소지" rating="★4.3 (128)" sub="관광" badge="인기" onPress={onPress} />);
    expect(images()).toHaveLength(1);
    expect(screen.getByText("인기")).toBeTruthy();
    expect(screen.getByText("★4.3 (128)")).toBeTruthy();
    expect(screen.getByText(/ · 관광/)).toBeTruthy();
    fireEvent.press(screen.getByLabelText("센소지"));
    expect(onPress).toHaveBeenCalled();
  });

  test("더미 주소·http면 사진 대신 종류 아이콘, 부가 줄 없으면 줄 자체가 없음", () => {
    const { rerender } = render(<PhotoTile uri="https://dummy.image/place_1.jpg" category="restaurant" title="A" onPress={jest.fn()} />);
    expect(images().filter((i) => (i.props.source as { uri?: string })?.uri?.includes("dummy"))).toHaveLength(0);
    rerender(<PhotoTile uri="http://img.test/a.jpg" title="A" onPress={jest.fn()} />);
    expect(images().filter((i) => (i.props.source as { uri?: string })?.uri === "http://img.test/a.jpg")).toHaveLength(0);
    expect(screen.queryByText(/ · /)).toBeNull();
  });

  test("사진이 깨지면(onError) 사진을 내리고 아이콘으로", () => {
    render(<PhotoTile uri="https://img.test/broken.jpg" title="A" onPress={jest.fn()} />);
    const img = images().find((i) => (i.props.source as { uri?: string })?.uri === "https://img.test/broken.jpg")!;
    fireEvent(img, "error");
    expect(images().filter((i) => (i.props.source as { uri?: string })?.uri === "https://img.test/broken.jpg")).toHaveLength(0);
  });
});

describe("CoverGrid", () => {
  test("글쓴이·제목·뱃지, 누르면 그 칸의 onPress", () => {
    const onPress = jest.fn();
    render(
      <CoverGrid
        items={[
          { key: "a", uri: "https://img.test/a.jpg", title: "오사카 후기", nickname: "하루", badge: { city: "Osaka", count: 2 }, onPress },
          { key: "b", uri: "https://img.test/b.jpg", title: "", nickname: null, onPress: jest.fn() },
        ]}
      />,
    );
    expect(screen.getByText("오사카 후기")).toBeTruthy();
    expect(screen.getByText("하루")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("오사카 후기"));
    expect(onPress).toHaveBeenCalled();
  });

});

describe("chunkExplore·ExploreBlock·ExploreGrid", () => {
  test("6장씩 자름, 남는 건 마지막 덩어리, 0개면 빈 배열", () => {
    expect(chunkExplore(ex(13)).map((b) => b.length)).toEqual([6, 6, 1]);
    expect(chunkExplore(ex(6)).map((b) => b.length)).toEqual([6]);
    expect(chunkExplore([])).toEqual([]);
  });

  test("덩어리 하나에 사진 6장, 누르면 그 사진의 onPress", () => {
    const items = ex(6);
    render(<ExploreBlock items={items} index={0} />);
    expect(images()).toHaveLength(6);
    fireEvent.press(screen.getAllByLabelText("사진 글 보기")[3]);
    expect(items.some((i) => (i.onPress as jest.Mock).mock.calls.length === 1)).toBe(true);
  });

  test("3장 이하면 아래 줄이 없고, 빈 uri·경로는 회색 칸(사진 아님)", () => {
    const items = ex(3);
    items[1].uri = "";
    items[2].uri = "u1/a.jpg";
    render(<ExploreBlock items={items} index={1} />);
    expect(images()).toHaveLength(1);
    expect(screen.getAllByLabelText("사진 글 보기")).toHaveLength(3);
  });

  test("ExploreGrid는 덩어리마다 그림 — 8장이면 사진 8개", () => {
    render(<ExploreGrid items={ex(8)} />);
    expect(images()).toHaveLength(8);
  });
});

describe("PostRow·PhotoStrip", () => {
  test("제목·미리보기·메타, https 사진은 썸네일", () => {
    const onPress = jest.fn();
    render(<PostRow title="교토 질문" body="버스 패스?" meta="하루 · 3분 전" image="https://img.test/t.jpg" onPress={onPress} />);
    expect(screen.getByText("교토 질문")).toBeTruthy();
    expect(screen.getByText("버스 패스?")).toBeTruthy();
    expect(screen.getByText("하루 · 3분 전")).toBeTruthy();
    expect(images()).toHaveLength(1);
    fireEvent.press(screen.getByText("교토 질문"));
    expect(onPress).toHaveBeenCalled();
  });

  test("image ''면 회색 칸만, 경로·null이면 썸네일 없음, 제목·본문 없으면 메타만", () => {
    const { rerender } = render(<PostRow meta="m" image="" onPress={jest.fn()} />);
    expect(images()).toHaveLength(0);
    expect(screen.getByText("m")).toBeTruthy();
    rerender(<PostRow title="t" meta="m" image="u1/a.jpg" onPress={jest.fn()} />);
    expect(images()).toHaveLength(0);
  });

  test("PhotoStrip: 그릴 수 있는 것만 사진, 나머지 회색 칸, 누르면 onPress", () => {
    const items = ex(3, "s");
    items[2].uri = "";
    render(<PhotoStrip items={items} />);
    expect(images()).toHaveLength(2);
    fireEvent.press(screen.getAllByLabelText("사진 글 보기")[2]);
    expect(items[2].onPress).toHaveBeenCalled();
  });
});
