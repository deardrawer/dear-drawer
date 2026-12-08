'use client'
import { useEffect, useRef, useState } from 'react'
import type { BottleApi, BottleCharm } from './bottleEngine'

/**
 * 3D 엔진(three · rapier, 약 2.5MB)은 미리 묶어 둔 브라우저 전용 파일로 불러옴.
 * 앱 코드에서 직접 import 하면 서버 묶음(Cloudflare Worker 25MB 한도)에 함께 들어가 배포가 막힘.
 * bottleEngine.ts 를 고치면 `npm run build:charm` 으로 다시 묶고, 아래 버전을 올릴 것 (캐시 갱신).
 */
const ENGINE_URL = '/charm/bottle-engine.js?v=6'
type EngineModule = typeof import('./bottleEngine')
const loadEngine = () => import(/* webpackIgnore: true */ /* turbopackIgnore: true */ ENGINE_URL) as Promise<EngineModule>

/**
 * 축하 한 병 — 3D 병 화면. three · rapier 는 이 화면이 열릴 때만 불러옴.
 * charms: 처음 담겨 있는 참 · drop: 열린 뒤 새로 떨어뜨릴 참 (하객이 방금 고른 것)
 * pour: true 가 되면 병을 기울여 참을 바닥에 쏟음 (onPoured: 다 쏟고 자리 잡으면)
 * arrange: 쏟은 뒤 위에서 내려다보며 받은 순서대로 줄 세움
 */
export default function CharmBottle({ charms, drop, bg = '#FFFFFF', padTop, padBottom, onPick, pour, onPoured, arrange = false, onArranged, showTilt = true, className, style }: {
  charms: BottleCharm[]
  drop?: BottleCharm | null
  bg?: string
  padTop?: number
  padBottom?: number
  onPick?: (id: string) => void
  pour?: boolean
  onPoured?: () => void
  arrange?: boolean
  onArranged?: () => void
  /** 폰 기울이기 버튼 */
  showTilt?: boolean
  className?: string
  style?: React.CSSProperties
}) {
  const stageRef = useRef<HTMLDivElement>(null)
  const apiRef = useRef<BottleApi | null>(null)
  const pickRef = useRef(onPick)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [tilt, setTilt] = useState(false)
  const [note, setNote] = useState('')
  // 쏟기 시작하면 기울이기 버튼을 숨김 (센서는 엔진이 쏟을 때 끔)
  const pouring = !!pour
  const pouredRef = useRef(onPoured)
  const arrangedRef = useRef(onArranged)
  const arrangeRef = useRef(arrange)
  // 최신 콜백 · 값 — 그린 뒤에 맞춰 둠 (병은 한 번만 만들고 콜백만 바꿔 끼움)
  useEffect(() => {
    pickRef.current = onPick
    pouredRef.current = onPoured
    arrangedRef.current = onArranged
    arrangeRef.current = arrange
  })
  // 처음 담긴 참 · 새 참은 열릴 때 한 번만 (데이터가 바뀌어 다시 만들지 않게 첫 값만 씀)
  const firstRef = useRef({ charms, drop })

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    loadEngine()
      .then(m => m.createBottle(stage, firstRef.current.charms, { bg, padTop, padBottom, onPick: id => pickRef.current?.(id) }))
      .then(api => {
        if (cancelled) { api.dispose(); return }
        apiRef.current = api
        setState('ready')
        const d = firstRef.current.drop
        if (d) timer = setTimeout(() => api.drop(d), 700)
      })
      .catch(() => { if (!cancelled) setState('error') })
    return () => { cancelled = true; if (timer) clearTimeout(timer); apiRef.current?.dispose(); apiRef.current = null }
  }, [bg, padTop, padBottom])

  // 쏟기 — 준비된 뒤 pour 가 켜지면 한 번
  useEffect(() => {
    const api = apiRef.current
    if (!pour || !api || state !== 'ready') return
    api.pour().then(() => {
      pouredRef.current?.()
      if (arrangeRef.current) api.arrange().then(() => arrangedRef.current?.())
    })
  }, [pour, state])

  useEffect(() => {
    if (!note) return
    const t = setTimeout(() => setNote(''), 3000)
    return () => clearTimeout(t)
  }, [note])

  const toggleTilt = async () => {
    const api = apiRef.current
    if (!api) return
    const r = await api.sensor(!tilt)
    if (r === true) setTilt(!tilt)
    else setNote(r)
  }

  return (
    <div className={className} style={{ position: 'relative', background: bg === 'transparent' ? undefined : bg, ...style }}>
      <div ref={stageRef} style={{ position: 'absolute', inset: 0 }} />
      {state === 'loading' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-7 h-7 border-2 border-[#8B75D0] border-t-transparent rounded-full animate-spin" />
        </div>
      )}
      {state === 'error' && (
        <div className="absolute inset-0 flex items-center justify-center px-6 text-center text-[13px] text-[#9B8CC4]">
          이 기기에서는 병을 보여 드릴 수 없어요
        </div>
      )}
      {state === 'ready' && showTilt && !pouring && (
        <button type="button" onClick={toggleTilt} aria-pressed={tilt}
          className={`absolute left-1/2 -translate-x-1/2 bottom-3 h-8 px-3 rounded-full text-[12px] font-medium flex items-center gap-1.5 transition-colors ${tilt ? 'bg-[#8B75D0] text-white' : 'bg-white/90 text-[#5A5270] border border-[#E8E4F0]'}`}>
          <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="7" y="2.5" width="10" height="19" rx="2.5" transform="rotate(-14 12 12)" /><path d="M3.5 8.5c-.8 2-.8 4.5.2 6.5M20.5 15.5c.8-2 .8-4.5-.2-6.5" /></svg>
          {tilt ? '기울이기 끄기' : '폰 기울이기'}
        </button>
      )}
      {note && (
        <div className="absolute left-1/2 -translate-x-1/2 bottom-14 px-3.5 py-2 rounded-full bg-[#2A2240]/85 text-white text-[12px] whitespace-nowrap">{note}</div>
      )}
    </div>
  )
}
