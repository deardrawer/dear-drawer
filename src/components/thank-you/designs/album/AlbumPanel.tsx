'use client'
// ALBUM 전용 편집 — 컬러(정해 둔 8종) · 폰트 · 배경음악
import { useRef, useState } from 'react'
import { Loader2, Pause, Play, Upload, X } from 'lucide-react'
import { bgmPresets } from '@/lib/bgmPresets'
import { THANKYOU_ACCENT_PRESETS } from '@/components/thank-you/types'
import type { DesignPanelProps } from '../index'
import type { AlbumState } from './spec'
import FontPicker from '@/components/thank-you/editor/FontPicker'
import { Toggle } from '@/components/thank-you/editor/ui'

export default function AlbumPanel({ section, state, update, invitationId }: DesignPanelProps) {
  const s = state as unknown as AlbumState
  const audioRef = useRef<HTMLAudioElement>(null)
  const [previewing, setPreviewing] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)

  if (section === 'palette') {
    const cur = THANKYOU_ACCENT_PRESETS.find(p => p.color === s.accentColor)
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap gap-1.5">
          {THANKYOU_ACCENT_PRESETS.map(p => (
            <button
              key={p.color}
              type="button"
              onClick={() => update({ accentColor: p.color })}
              aria-pressed={s.accentColor === p.color}
              aria-label={p.label}
              className={`w-9 h-9 rounded-full p-[3px] border-2 transition-colors ${s.accentColor === p.color ? 'border-[#A37E69]' : 'border-transparent'}`}
            >
              <span className="block w-full h-full rounded-full shadow-[inset_0_0_0_.5px_rgba(0,0,0,.15)]" style={{ backgroundColor: p.color }} />
            </button>
          ))}
        </div>
        {cur && <p className="text-xs text-gray-500">{cur.label}</p>}
      </div>
    )
  }

  if (section === 'font') return <FontPicker value={s.fontStyle} onChange={(fontStyle) => update({ fontStyle })} />

  if (section !== 'bgm') return null
  const bgm = s.bgm || { enabled: false, url: '', autoplay: false }
  const setBgm = (patch: Partial<AlbumState['bgm']>) => update({ bgm: { ...bgm, ...patch } })
  const custom = !!bgm.url && !bgmPresets.some(p => p.url === bgm.url)
  const preview = (id: string, url: string) => {
    const a = audioRef.current
    if (!a) return
    if (previewing === id) { a.pause(); setPreviewing(null) } else { a.src = url; a.play().catch(() => {}); setPreviewing(id) }
  }
  const uploadAudio = async (file: File | undefined) => {
    if (!file) return
    if (file.type !== 'audio/mpeg' && !file.name.endsWith('.mp3')) { alert('MP3 파일만 업로드 가능합니다.'); return }
    if (file.size > 10 * 1024 * 1024) { alert('파일 크기는 10MB 이하여야 합니다.'); return }
    setUploading(true)
    try {
      const fd = new FormData(); fd.append('file', file); fd.append('invitationId', invitationId || 'temp')
      const r = await fetch('/api/upload-audio', { method: 'POST', body: fd })
      const j = await r.json() as { success?: boolean; url?: string; error?: string }
      if (j.success && j.url) setBgm({ url: j.url }); else alert(j.error || '업로드에 실패했습니다.')
    } catch { alert('업로드 중 오류가 발생했습니다.') } finally { setUploading(false) }
  }

  return (
    <div className="space-y-3">
      <audio ref={audioRef} onEnded={() => setPreviewing(null)} />
      <Toggle checked={bgm.enabled} onChange={(enabled) => setBgm({ enabled })} label="사용" />
      {bgm.enabled && (
        <>
          <Toggle checked={bgm.autoplay} onChange={(autoplay) => setBgm({ autoplay })} label="자동 재생" />
          <div className="space-y-2">
            {bgmPresets.map(p => (
              <div key={p.id} onClick={() => setBgm({ url: p.url })} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${bgm.url === p.url ? 'border-[#A37E69] bg-[#A37E69]/5' : 'border-gray-200 hover:border-gray-300'}`}>
                <button type="button" onClick={(e) => { e.stopPropagation(); preview(p.id, p.url) }} className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center shrink-0" aria-label="미리 듣기">
                  {previewing === p.id ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
                </button>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#2C2824] truncate">{p.name}</p>
                  <p className="text-xs text-gray-500 truncate">{p.description}</p>
                </div>
              </div>
            ))}
          </div>
          {custom && (
            <div className="flex items-center gap-2 p-3 rounded-xl border border-gray-200">
              <span className="text-sm flex-1 truncate text-[#2C2824]">직접 올린 음악</span>
              <button type="button" onClick={() => setBgm({ url: '' })} aria-label="빼기"><X className="w-4 h-4 text-gray-400" /></button>
            </div>
          )}
          <label className="flex items-center justify-center gap-2 p-3 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:border-gray-400">
            {uploading ? <Loader2 className="w-4 h-4 animate-spin text-gray-400" /> : <Upload className="w-4 h-4 text-gray-400" />}
            <span className="text-sm text-gray-500">{uploading ? '업로드 중...' : 'MP3 파일 선택'}</span>
            <input type="file" accept=".mp3,audio/mpeg" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; uploadAudio(f) }} />
          </label>
        </>
      )}
    </div>
  )
}
