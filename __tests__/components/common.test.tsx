// 공통 부품 — ErrorBoundary·ExploreSwitch·SaveButton·IconButton·Skeleton·ImageLightbox·TabHeader·mix. 테스트 18차
import React from "react";
import { Text as RNText } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import ErrorBoundary from "@/components/ErrorBoundary";
import ExploreSwitch from "@/components/ExploreSwitch";
import SaveButton from "@/components/SaveButton";
import IconButton from "@/components/ui/IconButton";
import Skeleton from "@/components/ui/Skeleton";
import ImageLightbox from "@/components/ui/ImageLightbox";
import TabHeader from "@/components/Header/TabHeader";
import { CategoryBar, PhotoCard, PhotoCardSkeleton, SearchPill, ToolButton } from "@/components/mix";

const mockFav = { isFavorite: jest.fn(), toggleFavorite: jest.fn() };
const mockToast = jest.fn();
jest.mock("@/contexts/FavoritesContext", () => ({ useFavorites: () => mockFav }));
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockToast }) }));

describe("ErrorBoundary", () => {
  let fail = true;
  function Boom() {
    if (fail) throw new Error("boom");
    return <RNText>정상 화면</RNText>;
  }

  it("자식이 터지면 복구 화면, '다시 시도'로 다시 그림", () => {
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );
    expect(screen.getByText("문제가 생겼어요")).toBeTruthy();
    fail = false;
    fireEvent.press(screen.getByText("다시 시도"));
    expect(screen.getByText("정상 화면")).toBeTruthy();
    spy.mockRestore();
  });

  it("문제없으면 자식 그대로", () => {
    render(
      <ErrorBoundary>
        <RNText>안쪽</RNText>
      </ErrorBoundary>,
    );
    expect(screen.getByText("안쪽")).toBeTruthy();
  });
});

describe("ExploreSwitch", () => {
  it("다른 칸을 누르면 바꾸고, 이미 켠 칸은 다시 부르지 않음", () => {
    const onChange = jest.fn();
    render(<ExploreSwitch active="places" onChange={onChange} />);
    expect(screen.getByTestId("explore-places").props.accessibilityState).toEqual({ selected: true });
    fireEvent.press(screen.getByTestId("explore-places"));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId("tab-talk"));
    expect(onChange).toHaveBeenCalledWith("stories");
  });
});

describe("SaveButton", () => {
  const place = { id: 7, name: "도쿄 타워" } as never;
  beforeEach(() => {
    mockFav.isFavorite.mockReset();
    mockFav.toggleFavorite.mockReset();
    mockToast.mockReset();
  });

  it("저장 안 한 곳은 빈 하트·'저장', 누르면 토글", () => {
    mockFav.isFavorite.mockReturnValue(false);
    mockFav.toggleFavorite.mockResolvedValue(undefined);
    render(<SaveButton place={place} />);
    expect(screen.getByText("icon:heart-outline")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("저장"));
    expect(mockFav.toggleFavorite).toHaveBeenCalledWith(place);
  });

  it("저장한 곳은 채운 하트·'저장 취소', 실패하면 알림", async () => {
    mockFav.isFavorite.mockReturnValue(true);
    mockFav.toggleFavorite.mockRejectedValue(new Error("x"));
    render(<SaveButton place={place} />);
    expect(screen.getByText("icon:heart")).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByLabelText("저장 취소"));
    });
    expect(mockToast).toHaveBeenCalledWith(expect.stringContaining("저장하지 못했어요"), "error");
  });
});

describe("IconButton", () => {
  it("이름을 읽어 주고 누르면 콜백", () => {
    const onPress = jest.fn();
    render(<IconButton name="close" label="닫기" onPress={onPress} />);
    fireEvent.press(screen.getByLabelText("닫기"));
    expect(onPress).toHaveBeenCalled();
  });

  it("disabled면 누르지 않고 상태를 알림", () => {
    const onPress = jest.fn();
    render(<IconButton name="close" label="닫기" onPress={onPress} disabled />);
    const btn = screen.getByLabelText("닫기");
    expect(btn.props.accessibilityState).toEqual({ disabled: true });
    fireEvent.press(btn);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe("Skeleton", () => {
  it("크기를 받아 그리고, 사라질 때 애니메이션을 멈춤", () => {
    const { toJSON, unmount } = render(<Skeleton width={120} height={20} radius={4} />);
    const style = Object.assign({}, ...[toJSON() as unknown as { props: { style: object } }].flatMap((n) => [n.props.style].flat()));
    expect(style).toMatchObject({ width: 120, height: 20, borderRadius: 4 });
    expect(() => unmount()).not.toThrow();
  });
});

describe("ImageLightbox", () => {
  const imgs = ["https://a/1.jpg", "https://a/2.jpg", "https://a/3.jpg"];

  it("시작 위치를 쪽 번호로, 닫기 누르면 onClose", () => {
    const onClose = jest.fn();
    render(<ImageLightbox images={imgs} visible initialIndex={1} onClose={onClose} />);
    expect(screen.getByText("2 / 3")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("사진 닫기"));
    expect(onClose).toHaveBeenCalled();
  });

  it("사진이 한 장이면 쪽 번호를 숨김", () => {
    render(<ImageLightbox images={imgs.slice(0, 1)} visible initialIndex={0} onClose={jest.fn()} />);
    expect(screen.queryByText("1 / 1")).toBeNull();
  });

  it("다시 열 때 initialIndex로 돌아감", () => {
    const { rerender } = render(<ImageLightbox images={imgs} visible initialIndex={0} onClose={jest.fn()} />);
    expect(screen.getByText("1 / 3")).toBeTruthy();
    rerender(<ImageLightbox images={imgs} visible={false} initialIndex={2} onClose={jest.fn()} />);
    rerender(<ImageLightbox images={imgs} visible initialIndex={2} onClose={jest.fn()} />);
    expect(screen.getByText("3 / 3")).toBeTruthy();
  });
});

describe("TabHeader", () => {
  it("로고와 오른쪽 액션(있을 때만)", () => {
    const { rerender } = render(<TabHeader rightContent={<RNText>알림</RNText>} />);
    expect(screen.getByLabelText("niru")).toBeTruthy();
    expect(screen.getByText("알림")).toBeTruthy();
    rerender(<TabHeader />);
    expect(screen.queryByText("알림")).toBeNull();
  });
});

describe("mix", () => {
  it("SearchPill: 글자를 보여 주고 누르면 이동", () => {
    const onPress = jest.fn();
    render(<SearchPill label="장소 검색" onPress={onPress} />);
    fireEvent.press(screen.getByText("장소 검색"));
    expect(onPress).toHaveBeenCalled();
  });

  it("CategoryBar: 누른 칸의 key로 onChange", () => {
    const onChange = jest.fn();
    render(<CategoryBar items={[{ key: "a", label: "관광" }, { key: "b", label: "맛집" }]} value="a" onChange={onChange} />);
    fireEvent.press(screen.getByText("맛집"));
    expect(onChange).toHaveBeenCalledWith("b");
  });

  it("PhotoCard: 사진이 깨지면 카테고리 아이콘, 모르는 카테고리는 기본 아이콘", () => {
    const { UNSAFE_getByType, rerender } = render(<PhotoCard uri="https://a/x.jpg" category="cafe" title="카페" sub="시부야" onPress={jest.fn()} />);
    const { Image } = jest.requireActual("react-native");
    expect(screen.getByText("시부야")).toBeTruthy();
    act(() => UNSAFE_getByType(Image).props.onError());
    expect(screen.getByText("icon:cafe")).toBeTruthy();
    rerender(<PhotoCard category="unknown" title="어딘가" onPress={jest.fn()} />);
    expect(screen.getByText("icon:location")).toBeTruthy();
  });

  it("PhotoCard: 앱 안 그림(image)은 깨짐 상태보다 우선", () => {
    const { UNSAFE_queryAllByType } = render(<PhotoCard image={1 as never} title="도쿄" onPress={jest.fn()} />);
    const { Image } = jest.requireActual("react-native");
    expect(UNSAFE_queryAllByType(Image)).toHaveLength(1);
  });

  it("PhotoCardSkeleton·ToolButton 렌더", () => {
    const onPress = jest.fn();
    render(
      <>
        <PhotoCardSkeleton />
        <ToolButton icon="language" tone="blue" label="번역" onPress={onPress} />
      </>,
    );
    fireEvent.press(screen.getByText("번역"));
    expect(onPress).toHaveBeenCalled();
  });
});
