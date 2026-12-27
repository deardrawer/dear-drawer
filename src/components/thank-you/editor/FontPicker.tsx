'use client'
// 감사장 공통 폰트 고르기 — 모든 디자인이 같은 8종
import { THANKYOU_FONTS } from '@/lib/thank-you/fonts'

export default function FontPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <div className="space-y-1.5">
      {THANKYOU_FONTS.map(f => (
        <button
          key={f.id}
          type="button"
          onClick={() => onChange(f.id)}
          aria-pressed={value === f.id}
          className={`w-full py-2.5 px-3.5 rounded-xl border-2 flex items-center justify-between transition-colors ${value === f.id ? 'border-[#A37E69] bg-[#A37E69]/5' : 'border-gray-200 hover:border-gray-300'}`}
        >
          <span className="text-xs text-gray-500">{f.name}</span>
          <span className="text-base text-[#2C2824]" style={{ fontFamily: f.fontFamily }}>감사합니다</span>
        </button>
      ))}
    </div>
  )
}
