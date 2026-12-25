// 43차: 공용 작은 부품(ui/Button·EmptyState·IconButton·Skeleton·ImageLightbox, ExploreSwitch, SaveButton,
// HotpepperCredit, GoogleMapsIcon, mix/SearchField, 번역 LanguageBar) — props만으로 그리고 누름·상태를 확인.
import React from "react";
import { Linking, StyleSheet } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

const mockToggle = jest.fn();
const mockIsFavorite = jest.fn();
const mockShowToast = jest.fn();
jest.mock("@/contexts/FavoritesContext", () => ({
  useFavorites: () => ({ isFavorite: mockIsFavorite, toggleFavorite: mockToggle }),
}));
jest.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ showToast: mockShowToast }) }));

import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import IconButton from "@/components/ui/IconButton";
import Skeleton from "@/components/ui/Skeleton";
import ImageLightbox from "@/components/ui/ImageLightbox";
import ExploreSwitch from "@/components/ExploreSwitch";
import SaveButton from "@/components/SaveButton";
import { HotpepperCredit } from "@/components/HotpepperCredit";
import GoogleMapsIcon from "@/components/GoogleMapsIcon";
import { SearchField } from "@/components/mix/SearchField";
import LanguageBar from "@/screens/home/translation/components/LanguageBar";
import { HOTPEPPER_CREDIT, HOTPEPPER_POWERED, HOTPEPPER_SITE } from "@/hooks/useHotpepperPhotos";

beforeEach(() => {
  jest.clearAllMocks();
});

// Pressable의 style 함수까지 펼친 최종 스타일
function flatStyleOf(node: any) {
  const st = typeof node.props.style === "function" ? node.props.style({ pressed: false }) : node.props.style;
  return StyleSheet.flatten(st);
}

describe("Button", () => {
  it("label을 그리고 누르면 onPress", () => {
    const onPress = jest.fn();
    render(<Button label="저장" onPress={onPress} />);
    fireEvent.press(screen.getByText("저장"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("disabled면 누름이 막히고 반투명", () => {
    const onPress = jest.fn();
    render(<Button label="저장" onPress={onPress} disabled />);
    fireEvent.press(screen.getByText("저장"));
    expect(onPress).not.toHaveBeenCalled();
  });

  it("loading이면 글자 대신 스피너, 누름도 막힘", () => {
    const onPress = jest.fn();
    const { toJSON } = render(<Button label="저장" onPress={onPress} loading />);
    expect(screen.queryByText("저장")).toBeNull();
    fireEvent.press(screen.root);
    expect(onPress).not.toHaveBeenCalled();
    const root: any = toJSON();
    expect(StyleSheet.flatten(root.props.style).opacity).toBe(0.5);
  });

  it("outline은 테두리 1, primary는 0", () => {
    const { toJSON, rerender } = render(<Button label="a" variant="outline" />);
    expect(StyleSheet.flatten((toJSON() as any).props.style).borderWidth).toBe(1);
    rerender(<Button label="a" />);
    expect(StyleSheet.flatten((toJSON() as any).props.style).borderWidth).toBe(0);
  });

  it("size lg는 글자 16·세로 여백 16", () => {
    const { toJSON } = render(<Button label="큰" size="lg" />);
    expect(StyleSheet.flatten((toJSON() as any).props.style).paddingVertical).toBe(16);
    expect(StyleSheet.flatten(screen.getByText("큰").props.style).fontSize).toBe(16);
  });
});

describe("EmptyState", () => {
  it("제목·설명·기본 아이콘", () => {
    render(<EmptyState title="아직 글이 없어요" description="첫 글을 써 보세요" />);
    expect(screen.getByText("아직 글이 없어요")).toBeTruthy();
    expect(screen.getByText("첫 글을 써 보세요")).toBeTruthy();
    expect(screen.getByText("icon:alert-circle-outline")).toBeTruthy();
  });

  it("actionLabel만 있고 onAction이 없으면 버튼을 그리지 않음", () => {
    render(<EmptyState title="t" actionLabel="다시 시도" />);
    expect(screen.queryByText("다시 시도")).toBeNull();
  });

  it("버튼을 누르면 onAction", () => {
    const onAction = jest.fn();
    render(<EmptyState title="불러오지 못했어요" icon="cloud-offline-outline" actionLabel="다시 시도" onAction={onAction} />);
    expect(screen.getByText("icon:cloud-offline-outline")).toBeTruthy();
    fireEvent.press(screen.getByText("다시 시도"));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});

describe("IconButton", () => {
  it("label이 접근성 이름이 되고 누르면 onPress", () => {
    const onPress = jest.fn();
    render(<IconButton name="close" label="닫기" onPress={onPress} />);
    fireEvent.press(screen.getByLabelText("닫기"));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByText("icon:close")).toBeTruthy();
  });

  it("disabled면 누름이 막히고 accessibilityState.disabled", () => {
    const onPress = jest.fn();
    render(<IconButton name="close" label="닫기" onPress={onPress} disabled />);
    const btn = screen.getByLabelText("닫기");
    fireEvent.press(btn);
    expect(onPress).not.toHaveBeenCalled();
    expect(btn.props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    expect(flatStyleOf(btn).opacity).toBe(0.4);
  });
});

describe("Skeleton", () => {
  it("기본 크기 100% × 16, 넘긴 크기 반영", () => {
    const { toJSON, rerender } = render(<Skeleton />);
    let st = StyleSheet.flatten((toJSON() as any).props.style);
    expect(st.width).toBe("100%");
    expect(st.height).toBe(16);
    rerender(<Skeleton width={40} height={40} radius={20} />);
    st = StyleSheet.flatten((toJSON() as any).props.style);
    expect(st).toEqual(expect.objectContaining({ width: 40, height: 40, borderRadius: 20 }));
  });

  it("언마운트해도 오류 없음(루프 정지)", () => {
    const { unmount } = render(<Skeleton />);
    expect(() => unmount()).not.toThrow();
  });
});

describe("ImageLightbox", () => {
  const imgs = ["https://x/1.jpg", "https://x/2.jpg", "https://x/3.jpg"];

  it("여러 장이면 initialIndex 기준 카운터", () => {
    render(<ImageLightbox images={imgs} visible initialIndex={1} onClose={() => {}} />);
    expect(screen.getByText("2 / 3")).toBeTruthy();
  });

  it("한 장이면 카운터 없음, 닫기 누르면 onClose", () => {
    const onClose = jest.fn();
    render(<ImageLightbox images={[imgs[0]]} visible initialIndex={0} onClose={onClose} />);
    expect(screen.queryByText(/\/ 1/)).toBeNull();
    fireEvent.press(screen.getByLabelText("사진 닫기"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("다시 열면 새 initialIndex로 카운터가 맞춰짐", () => {
    const { rerender } = render(<ImageLightbox images={imgs} visible={false} initialIndex={0} onClose={() => {}} />);
    rerender(<ImageLightbox images={imgs} visible initialIndex={2} onClose={() => {}} />);
    expect(screen.getByText("3 / 3")).toBeTruthy();
  });

  // 예전엔 범위를 넘는 initialIndex를 그대로 써서 "6 / 3"이 보였음(autopilot/lightbox-index-clamp에서 고침)
  it("initialIndex가 범위를 넘으면 마지막 장으로, 음수면 첫 장으로", () => {
    const { rerender } = render(<ImageLightbox images={imgs} visible initialIndex={5} onClose={() => {}} />);
    expect(screen.getByText("3 / 3")).toBeTruthy();
    rerender(<ImageLightbox images={imgs} visible initialIndex={-2} onClose={() => {}} />);
    expect(screen.getByText("1 / 3")).toBeTruthy();
  });
});

describe("ExploreSwitch", () => {
  it("두 칸, 켜진 칸은 selected", () => {
    render(<ExploreSwitch active="places" onChange={() => {}} />);
    expect(screen.getByTestId("explore-places").props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByTestId("tab-talk").props.accessibilityState).toEqual({ selected: false });
  });

  it("다른 칸을 누르면 onChange, 켜진 칸은 무시", () => {
    const onChange = jest.fn();
    render(<ExploreSwitch active="places" onChange={onChange} />);
    fireEvent.press(screen.getByText("장소"));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.press(screen.getByText("여행자 이야기"));
    expect(onChange).toHaveBeenCalledWith("stories");
  });
});

describe("SaveButton", () => {
  const place = { id: 7, name: "라멘집" } as any;

  it("저장 안 된 곳은 빈 하트·'저장'", () => {
    mockIsFavorite.mockReturnValue(false);
    render(<SaveButton place={place} />);
    expect(screen.getByLabelText("저장")).toBeTruthy();
    expect(screen.getByText("icon:heart-outline")).toBeTruthy();
    expect(mockIsFavorite).toHaveBeenCalledWith(7);
  });

  it("저장된 곳은 찬 하트·'저장 취소', 누르면 toggleFavorite(place)", async () => {
    mockIsFavorite.mockReturnValue(true);
    mockToggle.mockResolvedValue(undefined);
    render(<SaveButton place={place} />);
    expect(screen.getByText("icon:heart")).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByLabelText("저장 취소"));
    });
    expect(mockToggle).toHaveBeenCalledWith(place);
    expect(mockShowToast).not.toHaveBeenCalled();
  });

  it("저장 실패면 오류 토스트", async () => {
    mockIsFavorite.mockReturnValue(false);
    mockToggle.mockRejectedValue(new Error("401"));
    render(<SaveButton place={place} />);
    await act(async () => {
      fireEvent.press(screen.getByLabelText("저장"));
    });
    expect(mockShowToast).toHaveBeenCalledWith("저장하지 못했어요. 잠시 후 다시 해주세요.", "error");
  });
});

describe("HotpepperCredit", () => {
  it("약관 문구 두 줄, 누르면 사이트 열기", () => {
    const spy = jest.spyOn(Linking, "openURL").mockResolvedValue(true as any);
    render(<HotpepperCredit />);
    expect(screen.getByText(HOTPEPPER_CREDIT)).toBeTruthy();
    expect(screen.getByText(HOTPEPPER_POWERED)).toBeTruthy();
    fireEvent.press(screen.getByLabelText(HOTPEPPER_POWERED));
    expect(spy).toHaveBeenCalledWith(HOTPEPPER_SITE);
    spy.mockRestore();
  });
});

describe("GoogleMapsIcon", () => {
  it("size를 가로·세로로 씀(기본 20)", () => {
    const { toJSON, rerender } = render(<GoogleMapsIcon />);
    const root: any = toJSON();
    expect(JSON.stringify(root)).toContain("20");
    rerender(<GoogleMapsIcon size={32} />);
    expect(JSON.stringify(toJSON())).toContain("32");
  });
});

describe("SearchField", () => {
  it("값이 있을 때만 지우기 버튼, 누르면 빈 글자로", () => {
    const onChangeText = jest.fn();
    const { rerender } = render(<SearchField value="" onChangeText={onChangeText} placeholder="장소 검색" />);
    expect(screen.queryByLabelText("검색어 지우기")).toBeNull();
    rerender(<SearchField value="라멘" onChangeText={onChangeText} placeholder="장소 검색" />);
    fireEvent.press(screen.getByLabelText("검색어 지우기"));
    expect(onChangeText).toHaveBeenCalledWith("");
  });

  it("입력·제출·포커스·블러 콜백을 그대로 넘김", () => {
    const p = { onChangeText: jest.fn(), onSubmit: jest.fn(), onFocus: jest.fn(), onBlur: jest.fn() };
    render(<SearchField value="" placeholder="장소 검색" {...p} />);
    const input = screen.getByPlaceholderText("장소 검색");
    fireEvent.changeText(input, "스시");
    fireEvent(input, "focus");
    fireEvent(input, "submitEditing");
    fireEvent(input, "blur");
    expect(p.onChangeText).toHaveBeenCalledWith("스시");
    expect(p.onFocus).toHaveBeenCalledTimes(1);
    expect(p.onSubmit).toHaveBeenCalledTimes(1);
    expect(p.onBlur).toHaveBeenCalledTimes(1);
    expect(input.props.returnKeyType).toBe("search");
  });
});

describe("LanguageBar", () => {
  it("일본어→한국어 순서로 이름, 바꾸기 버튼 라벨", () => {
    const onSwap = jest.fn();
    render(<LanguageBar source="ja" onSwap={onSwap} />);
    expect(screen.getByText("일본어")).toBeTruthy();
    expect(screen.getByText("한국어")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("한국어에서 일본어로 번역 방향 바꾸기"));
    expect(onSwap).toHaveBeenCalledTimes(1);
  });

  it("source=ko면 라벨이 반대", () => {
    render(<LanguageBar source="ko" onSwap={() => {}} />);
    expect(screen.getByLabelText("일본어에서 한국어로 번역 방향 바꾸기")).toBeTruthy();
  });
});
