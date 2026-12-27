'use client'
// HEART 전용 편집 — 컬러 5종 · 폰트(공통 8종) · 짧은 인사/긴 편지
import type { DesignPanelProps } from '../index'
import { HEART_PALETTES, type HeartState } from './spec'
import FontPicker from '@/components/thank-you/editor/FontPicker'
import { Seg } from '@/components/thank-you/editor/ui'

export default function HeartPanel({ section, state, update }: DesignPanelProps) {
  const s = state as unknown as HeartState
  if (section === 'font') return <FontPicker value={s.font || 'modern'} onChange={(font) => update({ font })} />
  if (section === 'mode') {
    return <Seg value={s.mode} options={[{ value: 'short', label: '짧은 인사' }, { value: 'long', label: '긴 편지' }]} onChange={(mode) => update({ mode })} />
  }
  if (section !== 'palette') return null
  const cur = HEART_PALETTES.find(p => p.id === s.palette) || HEART_PALETTES[0]
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {HEART_PALETTES.map(p => (
          <button
            key={p.id}
            type="button"
            onClick={() => update({ palette: p.id })}
            aria-label={`${p.no} ${p.name}`}
            aria-pressed={p.id === s.palette}
            className={`w-9 h-9 rounded-full p-[3px] border-2 transition-colors ${p.id === s.palette ? 'border-[#A37E69]' : 'border-transparent'}`}
          >
            <span className="block w-full h-full rounded-full shadow-[inset_0_0_0_.5px_rgba(0,0,0,.15)]" style={{ background: `linear-gradient(90deg, ${p.out} 50%, ${p.inner} 50%)` }} />
          </button>
        ))}
      </div>
      <p className="text-xs text-gray-500">{cur.no} {cur.name}</p>
    </div>
  )
}
