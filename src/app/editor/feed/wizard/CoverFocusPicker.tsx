'use client'

import { useRef, useState } from 'react'
import { X } from 'lucide-react'

/** 커버 사진 중심점 — 사진 위를 누르거나 끌어서 정함 (0~100%). 하객 화면은 어떤 폰 비율이든 이 점을 기준으로 맞춰 자름 */
export type CoverFocus = { x: number; y: number }

const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)))
export const focusPos = (f?: CoverFocus | null) => (f ? `${f.x}% ${f.y}%` : '50% 50%')

/** 짧은 화면 · 긴 화면에서 어떻게 보이는지 */
const PREVIEWS: { label: string; ratio: string }[] = [
  { label: '9:16', ratio: '9 / 16' },
  { label: '9:19.5', ratio: '9 / 19.5' },
]

export default function CoverFocusPicker({ src, value, onChange, onClose }: { src: string; value?: CoverFocus | null; onChange: (f: CoverFocus | null) => void; onClose: () => void }) {
  const [f, setF] = useState<CoverFocus>(value ?? { x: 50, y: 50 })
  const boxRef = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const move = (clientX: number, clientY: number) => {
    const r = boxRef.current?.getBoundingClientRect()
    if (!r) return
    setF({ x: clamp(((clientX - r.left) / r.width) * 100), y: clamp(((clientY - r.top) / r.height) * 100) })
  }
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }} onClick={onClose}>
      <div className="w-full max-w-[560px] rounded-2xl bg-white p-5" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-gray-900">사진 위치</h3>
          <button type="button" onClick={onClose} aria-label="닫기" className="w-8 h-8 -mr-2 flex items-center justify-center text-gray-400 hover:text-gray-700"><X className="w-4 h-4" /></button>
        </div>
        <div className="flex gap-4 items-start">
          {/* 사진 전체 — 누르거나 끌어서 중심점 */}
          <div className="flex-1 min-w-0 flex justify-center bg-gray-50 rounded-lg">
            <div ref={boxRef} className="relative inline-block touch-none select-none cursor-crosshair"
              onPointerDown={e => { dragging.current = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); move(e.clientX, e.clientY) }}
              onPointerMove={e => { if (dragging.current) move(e.clientX, e.clientY) }}
              onPointerUp={() => { dragging.current = false }}>
              <img src={src} alt="" draggable={false} className="block max-h-[56vh] max-w-full w-auto h-auto" />
              <span className="absolute pointer-events-none" style={{ left: `${f.x}%`, top: `${f.y}%`, width: 28, height: 28, marginLeft: -14, marginTop: -14, borderRadius: '50%', border: '2px solid #FFFFFF', boxShadow: '0 0 0 1px rgba(0,0,0,0.35), 0 2px 8px rgba(0,0,0,0.35)', background: 'rgba(255,255,255,0.18)' }} />
            </div>
          </div>
          {/* 폰 비율별로 보이는 모습 */}
          <div className="flex flex-col gap-3 w-[84px] shrink-0">
            {PREVIEWS.map(p => (
              <div key={p.label} className="flex flex-col items-center gap-1">
                <div className="w-full overflow-hidden rounded-md bg-gray-100 border border-gray-200" style={{ aspectRatio: p.ratio }}>
                  <img src={src} alt="" draggable={false} className="w-full h-full object-cover" style={{ objectPosition: focusPos(f) }} />
                </div>
                <span className="text-[11px] text-gray-400">{p.label}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="flex gap-2 mt-5">
          <button type="button" onClick={() => { onChange(null); onClose() }} className="h-11 px-4 rounded-lg border border-gray-200 text-sm text-gray-600 hover:bg-gray-50">가운데</button>
          <button type="button" onClick={() => { onChange(f.x === 50 && f.y === 50 ? null : f); onClose() }} className="flex-1 h-11 rounded-lg text-sm font-semibold text-white bg-[var(--ed-accent,#7A5A44)]">완료</button>
        </div>
      </div>
    </div>
  )
}
