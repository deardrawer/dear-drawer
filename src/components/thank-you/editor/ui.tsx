'use client'
// 감사장 에디터 공용 입력 부품 — 기존 디어드로어 에디터와 같은 모양 (테두리 · 강조색 #A37E69)
import type { ReactNode } from 'react'

export const inputCls = 'w-full px-4 py-3 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:border-[#A37E69] focus:ring-1 focus:ring-[#A37E69]/20 transition-colors'

export function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-[15px] font-semibold text-[#2C2824]">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  )
}

export function Label({ children, required }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="block text-sm font-medium text-[#2C2824] mb-2">
      {children}{required && <span className="text-red-400"> *</span>}
    </label>
  )
}

export function Seg<T extends string>({ value, options, onChange, size = 'md' }: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  size?: 'sm' | 'md'
}) {
  return (
    <div className="flex gap-2">
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={`flex-1 rounded-xl border transition-colors ${size === 'sm' ? 'py-2 text-xs' : 'py-2.5 text-sm'} ${
            value === o.value ? 'border-[#A37E69] bg-[#A37E69]/8 text-[#2C2824] font-medium' : 'border-gray-200 text-gray-500 hover:bg-gray-50'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="w-full flex items-center justify-between py-1" aria-pressed={checked}>
      <span className="text-sm text-[#2C2824]">{label}</span>
      <span className={`relative w-10 h-6 rounded-full transition-colors ${checked ? 'bg-[#A37E69]' : 'bg-gray-200'}`}>
        <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
    </button>
  )
}

export function Chips({ value, options, onChange }: { value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map(o => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(value === o ? '' : o)}
          className={`px-3 py-1.5 rounded-full border text-xs transition-colors ${value === o ? 'border-[#A37E69] bg-[#A37E69]/10 text-[#2C2824]' : 'border-gray-200 text-gray-500 hover:bg-gray-50'}`}
        >
          {o}
        </button>
      ))}
    </div>
  )
}

export const Divider = () => <div style={{ height: 1, background: 'var(--ed-border)' }} />
