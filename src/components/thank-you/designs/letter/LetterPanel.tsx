'use client'
// LETTER 전용 편집 — 컬러 5종 · 폰트(공통 8종)
import type { DesignPanelProps } from '../index'
import { LETTER_PALETTES, type LetterState } from './spec'
import FontPicker from '@/components/thank-you/editor/FontPicker'

export default function LetterPanel({ section, state, update }: DesignPanelProps) {
  const s = state as unknown as LetterState
  if (section === 'font') return <FontPicker value={s.font || 'modern'} onChange={(font) => update({ font })} />
  if (section !== 'palette') return null
  const cur = LETTER_PALETTES.find(p => p.id === s.palette) || LETTER_PALETTES[0]
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {LETTER_PALETTES.map(p => (
          <button
            key={p.id}
            type="button"
            onClick={() => update({ palette: p.id })}
            aria-label={p.name}
            aria-pressed={p.id === s.palette}
            className={`w-9 h-9 rounded-full p-[3px] border-2 transition-colors ${p.id === s.palette ? 'border-[#A37E69]' : 'border-transparent'}`}
          >
            <span className="block w-full h-full rounded-full shadow-[inset_0_0_0_.5px_rgba(0,0,0,.15)]" style={{ background: `linear-gradient(90deg, ${p.table} 50%, ${p.envelope} 50%)` }} />
          </button>
        ))}
      </div>
      <p className="text-xs text-gray-500">{cur.name}</p>
    </div>
  )
}
