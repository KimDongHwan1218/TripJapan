// 편의점 탭(container) — 정적 데이터(constants/konbini)를 칩 상태로 거른다. 네트워크 없음.
import React, { useMemo, useState } from "react";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { SearchStackParamList } from "@/navigation/SearchStackNavigator";
import { KONBINI_ITEMS, KONBINI_TIPS, filterKonbini } from "@/constants/konbini";
import ConbiniScreenView, { type CategoryFilter, type ChainFilter } from "./ConbiniScreen.view";

type Nav = NativeStackNavigationProp<SearchStackParamList, "ConbiniScreen">;

export default function ConbiniScreenContainer() {
  const navigation = useNavigation<Nav>();
  const [tab, setTab] = useState(0);
  const [chain, setChain] = useState<ChainFilter>("any");
  const [category, setCategory] = useState<CategoryFilter>("any");
  const items = useMemo(() => filterKonbini(KONBINI_ITEMS, chain, category), [chain, category]);

  return (
    <ConbiniScreenView
      onBack={() => navigation.goBack()}
      tab={tab}
      onTab={setTab}
      chain={chain}
      onChain={setChain}
      category={category}
      onCategory={setCategory}
      items={items}
      tips={KONBINI_TIPS}
    />
  );
}
