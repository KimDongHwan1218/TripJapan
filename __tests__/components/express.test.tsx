// 표현 층 부품(components/express) — 아바타·도시 스탬프·사진 카드·메이슨리·사진 격자·글 한 줄. 테스트 18차
import React from "react";
import { Image } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import {
  Avatar,
  badgeLabel,
  chunkExplore,
  CoverGrid,
  ExploreBlock,
  ExploreGrid,
  LinkTitle,
  PhotoStrip,
  PhotoTile,
  PhotoTileRow,
  PostRow,
  StampBadge,
  type ExploreItem,
} from "@/components/express";

const items = (n: number, uri = "https://a/x.jpg"): ExploreItem[] =>
  Array.from({ length: n }, (_, i) => ({ key: `k${i}`, uri, onPress: jest.fn() }));

describe("LinkTitle", () => {
  it("제목을 누르면 이동, 읽기 이름은 '… 더 보기'", () => {
    const onPress = jest.fn();
    render(<LinkTitle title="여행자 이야기" onPress={onPress} />);
    fireEvent.press(screen.getByLabelText("여행자 이야기 더 보기"));
    expect(onPress).toHaveBeenCalled();
  });
});

describe("Avatar", () => {
  it("그릴 수 있는 사진이면 사진, 없거나 경로·기본 그림이면 사람 아이콘", () => {
    const { rerender, UNSAFE_queryAllByType } = render(<Avatar uri="https://a/me.jpg" />);
    expect(UNSAFE_queryAllByType(Image)).toHaveLength(1);
    for (const uri of [null, "", "u1/profile/a.jpg", "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRbFQcO-4Xn3BmOajGASg21cqBAAQvPz7zYpw"]) {
      rerender(<Avatar uri={uri} />);
      expect(UNSAFE_queryAllByType(Image)).toHaveLength(0);
      expect(screen.getByText("icon:person")).toBeTruthy();
    }
  });
});

describe("StampBadge", () => {
  it("badgeLabel: 다녀온 횟수 / 아직", () => {
    expect(badgeLabel("Tokyo", 2)).toBe("도쿄 2번 다녀옴");
    expect(badgeLabel("Tokyo", 0)).toBe("도쿄 — 아직");
  });

  it("모르는 도시는 아무것도 그리지 않음", () => {
    const { toJSON } = render(<StampBadge city="atlantis" />);
    expect(toJSON()).toBeNull();
  });

  it("누를 수 있는 스탬프는 눌렀을 때만 이름 말풍선", () => {
    render(<StampBadge city="Osaka" count={3} interactive />);
    expect(screen.queryByText("오사카 3번 다녀옴")).toBeNull();
    fireEvent.press(screen.getByLabelText("오사카 3번 다녀옴"));
    expect(screen.getByText("오사카 3번 다녀옴")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("오사카 3번 다녀옴"));
    expect(screen.queryByText("오사카 3번 다녀옴")).toBeNull();
  });
});

describe("PhotoTile", () => {
  it("별점·설명·딱지를 한 줄에, 누르면 콜백", () => {
    const onPress = jest.fn();
    render(<PhotoTile uri="https://a/x.jpg" title="이치란" sub="라멘" rating="★4.3 (128)" badge="인기" onPress={onPress} />);
    expect(screen.getByText("인기")).toBeTruthy();
    expect(screen.getByText("★4.3 (128)")).toBeTruthy();
    expect(screen.getByText(/ · 라멘/)).toBeTruthy();
    fireEvent.press(screen.getByLabelText("이치란"));
    expect(onPress).toHaveBeenCalled();
  });

  it("더미·http 주소는 사진 대신 아이콘, 사진이 깨져도 아이콘", () => {
    const { rerender, UNSAFE_queryAllByType } = render(<PhotoTile uri="https://dummy.image/p.jpg" title="a" onPress={jest.fn()} />);
    expect(UNSAFE_queryAllByType(Image)).toHaveLength(0);
    rerender(<PhotoTile uri="https://a/ok.jpg" title="a" onPress={jest.fn()} />);
    const imgs = UNSAFE_queryAllByType(Image);
    expect(imgs).toHaveLength(1);
    act(() => imgs[0].props.onError());
    expect(UNSAFE_queryAllByType(Image)).toHaveLength(0);
  });

  it("별점·설명이 없으면 둘째 줄 없음", () => {
    render(<PhotoTile title="제목만" onPress={jest.fn()} />);
    expect(screen.queryByText(/·/)).toBeNull();
  });
});

describe("chunkExplore / ExploreBlock / ExploreGrid", () => {
  it("6장씩 자름", () => {
    expect(chunkExplore([])).toEqual([]);
    expect(chunkExplore(items(13)).map((b) => b.length)).toEqual([6, 6, 1]);
  });

  it("덩어리 하나에 있는 만큼만 누를 칸, 빈 주소는 회색 칸(사진 없음)", () => {
    const list = items(4);
    list[1] = { ...list[1], uri: "" };
    const { UNSAFE_queryAllByType } = render(<ExploreBlock items={list} index={1} />);
    expect(screen.getAllByLabelText("사진 글 보기")).toHaveLength(4);
    expect(UNSAFE_queryAllByType(Image)).toHaveLength(3);
    fireEvent.press(screen.getAllByLabelText("사진 글 보기")[0]);
  });

  it("세 장 이하면 아래 줄이 없음", () => {
    render(<ExploreBlock items={items(2)} index={0} />);
    expect(screen.getAllByLabelText("사진 글 보기")).toHaveLength(2);
  });

  it("ExploreGrid는 모든 사진을 그리고 누르면 그 글로", () => {
    const list = items(8);
    render(<ExploreGrid items={list} />);
    const tiles = screen.getAllByLabelText("사진 글 보기");
    expect(tiles).toHaveLength(8);
    fireEvent.press(tiles[0]);
    expect(list[0].onPress).toHaveBeenCalled();
  });
});

describe("CoverGrid", () => {
  it("모든 칸을 두 열에 나눠 그리고, 닉네임 있을 때만 글쓴이 줄", () => {
    const onPress = jest.fn();
    render(
      <CoverGrid
        items={[
          { key: "1", uri: "https://a/1.jpg", title: "첫 글", nickname: "여행자", badge: { city: "Tokyo", count: 1 }, onPress },
          { key: "2", uri: "https://a/2.jpg", title: "둘째 글", onPress: jest.fn() },
          { key: "3", uri: "https://a/3.jpg", title: "", onPress: jest.fn() },
        ]}
      />,
    );
    expect(screen.getByText("여행자")).toBeTruthy();
    expect(screen.getByText("둘째 글")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("첫 글"));
    expect(onPress).toHaveBeenCalled();
  });
});

describe("PostRow", () => {
  it("제목·미리보기·메타, 사진 주소가 있으면 썸네일", () => {
    const onPress = jest.fn();
    const { UNSAFE_queryAllByType } = render(<PostRow title="질문" body="본문" meta="닉 · 1분 전" image="https://a/t.jpg" onPress={onPress} />);
    expect(screen.getByText("질문")).toBeTruthy();
    expect(screen.getByText("본문")).toBeTruthy();
    expect(UNSAFE_queryAllByType(Image)).toHaveLength(1);
    fireEvent.press(screen.getByText("닉 · 1분 전"));
    expect(onPress).toHaveBeenCalled();
  });

  it("빈 문자열 사진은 회색 칸(이미지 없음), null·경로는 썸네일 자체가 없음", () => {
    const { UNSAFE_queryAllByType, rerender } = render(<PostRow meta="m" image="" onPress={jest.fn()} />);
    expect(UNSAFE_queryAllByType(Image)).toHaveLength(0);
    rerender(<PostRow meta="m" image="u1/post/a.jpg" onPress={jest.fn()} />);
    expect(UNSAFE_queryAllByType(Image)).toHaveLength(0);
    rerender(<PostRow meta="m" image={null} title={null} body={null} onPress={jest.fn()} />);
    expect(screen.getByText("m")).toBeTruthy();
  });
});

describe("PhotoStrip / PhotoTileRow", () => {
  it("가로 줄: 그릴 수 없는 주소는 회색 칸, 누르면 그 글로", () => {
    const list = items(3);
    list[2] = { ...list[2], uri: "" };
    const { UNSAFE_queryAllByType } = render(<PhotoStrip items={list} />);
    expect(UNSAFE_queryAllByType(Image)).toHaveLength(2);
    fireEvent.press(screen.getAllByLabelText("사진 글 보기")[1]);
    expect(list[1].onPress).toHaveBeenCalled();
  });

  it("PhotoTileRow는 자식을 그대로", () => {
    render(
      <PhotoTileRow>
        <PhotoTile title="안쪽" onPress={jest.fn()} />
      </PhotoTileRow>,
    );
    expect(screen.getByText("안쪽")).toBeTruthy();
  });
});
