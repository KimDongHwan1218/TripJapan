import React from "react";
import { BackButton } from "@/components/kit";

interface Props {
  type?: boolean | "simple" | "arrow" | "round";
}

const BackwardButton: React.FC<Props> = () => {
  // 뒤로 버튼은 kit BackButton 하나로(모양·크기 통일). type은 예전 호출 호환용으로만 남김
  return <BackButton />;
};

export default BackwardButton;
