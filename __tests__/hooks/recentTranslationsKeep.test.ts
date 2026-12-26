// 최근 번역: 폰 저장소 읽기가 한 번 실패해도 폰에 있던 목록을 덮어쓰지 않는지(autopilot/recent-translations-keep, 화면 테스트 91차 의심점)
import AsyncStorage from "@react-native-async-storage/async-storage";

type Mod = typeof import("@/screens/home/translation/hooks/useRecentTranslations");
const fresh = (): Mod => {
  let m: Mod | undefined;
  jest.isolateModules(() => {
    m = require("@/screens/home/translation/hooks/useRecentTranslations");
  });
  return m!;
};

const saved = [{ text: "예전", result: "昔", source: "ko", at: 1 }];

beforeEach(() => {
  jest.restoreAllMocks();
});

test("읽기 실패 뒤 기록해도 저장소에 쓰지 않음(예전엔 새 한 건으로 덮어씀)", async () => {
  jest.spyOn(AsyncStorage, "getItem").mockRejectedValue(new Error("io"));
  const set = jest.spyOn(AsyncStorage, "setItem").mockResolvedValue(undefined);
  const m = fresh();
  await m.addRecentTranslation({ text: "새거", result: "新", source: "ko" });
  expect(set).not.toHaveBeenCalled();
});

test("실패는 캐시하지 않아 다음 기록 때 다시 읽고, 읽히면 예전 목록 앞에 붙여 저장", async () => {
  jest
    .spyOn(AsyncStorage, "getItem")
    .mockRejectedValueOnce(new Error("io"))
    .mockResolvedValue(JSON.stringify(saved));
  const set = jest.spyOn(AsyncStorage, "setItem").mockResolvedValue(undefined);
  const m = fresh();
  await m.addRecentTranslation({ text: "첫째", result: "一", source: "ko" });
  expect(set).not.toHaveBeenCalled();
  await m.addRecentTranslation({ text: "둘째", result: "二", source: "ko" });
  expect(set).toHaveBeenCalledTimes(1);
  const written = JSON.parse(set.mock.calls[0][1] as string);
  expect(written.map((r: { text: string }) => r.text)).toEqual(["둘째", "예전"]);
});
