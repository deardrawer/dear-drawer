'use client'

import type { AccountReveal } from '@/lib/accountReveal'
import { accountRevealTime } from '@/lib/accountReveal'

/**
 * 계좌 공개 시점 — 모든 템플릿 에디터의 '마음 전하실 곳'에 들어감 (2026-12-22)
 * 정한 시간 전에는 하객 화면에서 계좌 섹션이 통째로 숨겨짐 (서버에서 계좌를 지우고 보냄)
 */
const PRESETS: { key: string; label: string; value: AccountReveal }[] = [
  { key: 'now', label: '바로 공개', value: { mode: 'now' } },
  { key: 'd7', label: '1주일 전', value: { mode: 'before', days: 7, hour: 9 } },
  { key: 'd3', label: '3일 전', value: { mode: 'before', days: 3, hour: 9 } },
  { key: 'd1', label: '하루 전', value: { mode: 'before', days: 1, hour: 9 } },
  { key: 'd0', label: '당일', value: { mode: 'before', days: 0, hour: 7 } },
  { key: 'custom', label: '직접 고르기', value: { mode: 'custom', at: '' } },
]

const keyOf = (v?: AccountReveal | null) => {
  if (!v || v.mode === 'now') return 'now'
  if (v.mode === 'custom') return 'custom'
  return `d${v.days}`
}
const hourLabel = (h: number) => (h === 0 ? '자정' : h < 12 ? `오전 ${h}시` : h === 12 ? '낮 12시' : `오후 ${h - 12}시`)

export default function AccountRevealField({ value, onChange, weddingDate }: { value?: AccountReveal | null; onChange: (v: AccountReveal) => void; weddingDate?: string }) {
  const k = keyOf(value)
  const t = accountRevealTime({ accountReveal: value, wedding: { date: weddingDate } })
  const whenText = t != null
    ? new Date(t).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'short', hour: 'numeric', minute: '2-digit' })
    : null
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium" style={{ color: 'var(--ed-text)' }}>계좌 공개 시점</p>
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((p) => {
          const on = k === p.key
          return (
            <button
              key={p.key}
              type="button"
              onClick={() => onChange(p.key === 'custom' && value?.mode === 'custom' ? value : p.value)}
              className="h-8 px-3 text-[12.5px] rounded-full transition-colors"
              style={{
                border: `1.5px solid ${on ? 'var(--ed-accent, #1F1D1A)' : 'var(--ed-border, #E5E5E5)'}`,
                background: on ? 'var(--ed-accent-weak, #F4F2EF)' : 'var(--ed-surface, #FFFFFF)',
                color: 'var(--ed-text)',
                fontWeight: on ? 600 : 400,
              }}
            >
              {p.label}
            </button>
          )
        })}
      </div>
      {value?.mode === 'before' && (
        <select
          value={value.hour}
          onChange={(e) => onChange({ ...value, hour: Number(e.target.value) })}
          className="h-9 px-2 text-sm rounded-md border"
          style={{ borderColor: 'var(--ed-border, #E5E5E5)', background: 'var(--ed-surface, #FFFFFF)' }}
        >
          {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
        </select>
      )}
      {value?.mode === 'custom' && (
        <input
          type="datetime-local"
          value={value.at}
          onChange={(e) => onChange({ mode: 'custom', at: e.target.value })}
          className="h-9 px-2 text-sm rounded-md border w-full"
          style={{ borderColor: 'var(--ed-border, #E5E5E5)', background: 'var(--ed-surface, #FFFFFF)' }}
        />
      )}
      {k !== 'now' && (
        <p className="text-[11.5px]" style={{ color: 'var(--ed-text-muted)' }}>
          {whenText ? `${whenText}부터 하객 화면에 계좌가 보여요. 그 전에는 '마음 전하실 곳'이 보이지 않아요.` : '예식 날짜를 먼저 입력해 주세요.'}
        </p>
      )}
    </div>
  )
}
