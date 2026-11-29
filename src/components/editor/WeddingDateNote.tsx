/** 예식일 입력칸 아래 안내 — 결제한 청첩장은 예식 다음 날부터 편집이 닫힘 (내 청첩장 목록 · POST DRAWER) */
export const WEDDING_DATE_NOTE = '예식 다음 날부터는 편집이 제한되니, 실제 예식일을 입력해 주세요.'

export default function WeddingDateNote({ className = '' }: { className?: string }) {
  return <p className={`text-[12px] leading-snug break-keep text-stone-500 ${className}`}>{WEDDING_DATE_NOTE}</p>
}
