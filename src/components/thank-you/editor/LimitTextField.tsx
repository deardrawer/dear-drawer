'use client'
// 글자 수가 붙은 문구 칸 — 디자인에 알맞은 글자 수(권장) · 최대 · 남은 글자. 최대보다 길게는 입력되지 않음 (이미 긴 글은 자르지 않음)
// 넘칠 때는 '이 디자인에서만 따로 쓰기'로 다른 디자인 · 공통 문구를 건드리지 않고 줄여 쓸 수 있음
import { checkLimit, countChars, type TextLimit } from '@/lib/thank-you/text'
import { inputCls } from './ui'

export default function LimitTextField({
  label, value, onChange, limit, rows = 4, designName, overridden, stale, canOverride, onOverride, onRevert, onReset, placeholder,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  limit?: TextLimit
  rows?: number
  designName: string
  overridden?: boolean
  stale?: boolean
  canOverride?: boolean
  onOverride?: () => void
  onRevert?: () => void
  onReset?: () => void      // 직접 고친 디자인 문구를 기본값(이름 · 기본 문구)으로
  placeholder?: string
}) {
  const report = checkLimit(value, limit)
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="text-sm font-medium text-[#2C2824]">{label}</label>
        {overridden && <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#A37E69]/10 text-[#8A6B58]">{designName} 전용</span>}
      </div>
      <textarea
        value={value}
        onChange={(e) => {
          const v = e.target.value
          // 최대를 넘기는 입력은 받지 않음 — 지우는 건 언제나 됨
          if (limit && countChars(v) > limit.max && countChars(v) >= report.count) return
          onChange(v)
        }}
        rows={rows}
        placeholder={placeholder}
        className={`${inputCls} resize-none leading-relaxed ${report.ok ? '' : 'border-amber-300 focus:border-amber-400 focus:ring-amber-200/40'}`}
      />
      <div className="mt-1.5 space-y-1">
        {limit && (
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-400">{limit.recommend ? `권장 ${limit.recommend}자 · ` : ''}최대 {limit.max}자</span>
            <span className={!report.ok ? 'text-amber-700' : report.over ? 'text-amber-600' : 'text-gray-400'}>
              {report.ok ? `남은 글자 ${limit.max - report.count}자` : `${report.count - limit.max}자 넘었어요`}
            </span>
          </div>
        )}
        {stale && <p className="text-xs text-gray-500">공통 문구가 바뀌었어요</p>}
        <div className="flex gap-3">
          {!overridden && canOverride && !report.ok && onOverride && (
            <button type="button" onClick={onOverride} className="text-xs text-[#8A6B58] underline underline-offset-2">이 디자인에서만 따로 쓰기</button>
          )}
          {onReset && (
            <button type="button" onClick={onReset} className="text-xs text-gray-500 underline underline-offset-2">기본으로 되돌리기</button>
          )}
          {overridden && onRevert && (
            <button type="button" onClick={onRevert} className="text-xs text-gray-500 underline underline-offset-2">공통 문구로 되돌리기</button>
          )}
        </div>
      </div>
    </div>
  )
}
