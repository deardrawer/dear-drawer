import type { Metadata } from "next";
import { Suspense } from "react";
import SampleThankYou from "./SampleThankYou";

export const metadata: Metadata = {
  title: "감사장 샘플 | 디어드로어",
  description: "결혼식 감사장 샘플 - ALBUM · LETTER · HEART · SLEEVE",
};

// 템플릿 미리보기에서 ?design= · ?color= 로 4종 디자인과 컬러를 바꿔 봄
export default function ThankYouSamplePage() {
  return (
    <Suspense>
      <SampleThankYou />
    </Suspense>
  );
}
