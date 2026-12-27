'use client'
/* eslint-disable @next/next/no-img-element */
// SLEEVE 하객 화면 · 에디터 미리보기 공용
// 뽑는 동안 앞면은 sticky 로 고정, 편지지 윗부분만 아래로 빠져나옴(스크롤 연동 애니메이션 — 미지원 기기는 rAF)
import { Fragment, useEffect, useLayoutEffect, useRef, type CSSProperties, type RefObject } from 'react'
import './sleeve.css'
import { photoUrl, type CropBox, type ThankYouCommon } from '@/lib/thank-you/schema'
import { autoSignature, dateEn, fillPlaceholders, paragraphs, parentsParts, resolveOverride, TEXT_PRESETS, DEFAULT_PRESET_ID } from '@/lib/thank-you/text'
import { DEFAULT_LETTER_PRESET_ID, LETTER_PRESETS } from '@/lib/thank-you/presets'
import { thankYouFont } from '@/lib/thank-you/fonts'
import { SLEEVE_PALETTES, sleeveDefaultNames, type SleeveState } from './spec'

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

const SAMPLE = {
  window: '/thank-you/sleeve/sample-1.jpg',
  mount: '/thank-you/sleeve/sample-2.jpg',
  names: 'Jihun & Seoyeon',
}

export interface SleeveViewProps {
  common: ThankYouCommon
  state: SleeveState
  /** 에디터 미리보기 — 이 상자가 스크롤되고, 높이 · 폭도 이 상자 기준 */
  scrollRoot?: RefObject<HTMLElement | null>
  /** 하객 화면 — 두 손가락 확대 (사이트 전체가 브라우저 확대를 막아 둠) */
  zoomable?: boolean
  /** 비어 있는 사진 · 이름 · 문구를 예시로 채워 보여 줌 (에디터) */
  sample?: boolean
}

function SlotImg({ src, crop, pos, alt }: { src: string; crop?: CropBox; pos: string; alt: string }) {
  if (!src) return null
  const cw = crop?.cropWidth ?? 1, ch = crop?.cropHeight ?? 1
  if (crop && cw > 0 && ch > 0 && (cw < 0.999 || ch < 0.999)) {
    const style: CSSProperties = { width: `${100 / cw}%`, height: `${100 / ch}%`, left: `${(-(crop.cropX ?? 0) / cw) * 100}%`, top: `${(-(crop.cropY ?? 0) / ch) * 100}%` }
    return <img className="slot-img crop" src={src} alt={alt} style={style} draggable={false} />
  }
  return <img className="slot-img" src={src} alt={alt} style={{ objectPosition: pos }} draggable={false} />
}

function Names({ text }: { text: string }) {
  const parts = text.split('&')
  if (parts.length !== 2) return <>{text}</>
  return <>{parts[0].trim()} <em>&amp;</em> {parts[1].trim()}</>
}

function Lines({ text }: { text: string }) {
  const ls = text.split('\n')
  return <>{ls.map((l, i) => <Fragment key={i}>{l}{i < ls.length - 1 && <br />}</Fragment>)}</>
}

export default function SleeveView({ common, state, scrollRoot, zoomable, sample }: SleeveViewProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const zoomRef = useRef<HTMLDivElement>(null)
  const pullRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const topRef = useRef<HTMLElement>(null)
  const holeRef = useRef<HTMLSpanElement>(null)
  const lhRef = useRef<HTMLDivElement>(null)
  const lhinRef = useRef<HTMLDivElement>(null)
  const greetRef = useRef<HTMLDivElement>(null)

  const palette = SLEEVE_PALETTES.find(p => p.id === state.palette) || SLEEVE_PALETTES[0]
  const font = thankYouFont(state.font)
  const long = state.mode === 'long'
  const boxed = !!scrollRoot

  const winUrl = photoUrl(common, state.window) || (sample ? SAMPLE.window : '')
  const mountUrl = photoUrl(common, state.mount) || (sample ? SAMPLE.mount : '')
  const names = resolveOverride(state.overrides?.names, sleeveDefaultNames(common)).value.trim() || (sample ? SAMPLE.names : '')
  const sampleText = TEXT_PRESETS.find(p => p.id === DEFAULT_PRESET_ID)!
  const greetingRaw = resolveOverride(state.overrides?.greeting, common.text.greeting).value || (sample ? sampleText.greeting : '')
  const letterRaw = resolveOverride(state.overrides?.letter, common.text.letter).value || (sample ? (LETTER_PRESETS.find(p => p.id === DEFAULT_LETTER_PRESET_ID)?.letter || '') : '')
  const greeting = paragraphs(fillPlaceholders(greetingRaw, common))
  const letter = paragraphs(fillPlaceholders(letterRaw, common))
  const signature = autoSignature(common, sample ? '한지훈 · 윤서연 드림' : '')
  // 부모님 성함 — 신랑 측 왼쪽 · 신부 측 오른쪽
  const parents = common.showParents ? [parentsParts(common.groom), parentsParts(common.bride)].filter((x): x is NonNullable<typeof x> => !!x) : []
  const date = dateEn(common.weddingDate)

  // 글꼴 (Fraunces · Inter) — 필요한 화면에서만
  useEffect(() => {
    if (document.getElementById('tys-fonts')) return
    const l = document.createElement('link')
    l.id = 'tys-fonts'; l.rel = 'stylesheet'
    l.href = 'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;1,9..144,400&family=Inter:wght@500&display=swap'
    document.head.appendChild(l)
  }, [])

  // 하객 화면 — 스크롤 끝에서 보이는 바탕을 편지지 색으로
  useEffect(() => {
    if (boxed) return
    const prev = document.body.style.backgroundColor
    document.body.style.backgroundColor = palette.letter
    return () => { document.body.style.backgroundColor = prev }
  }, [boxed, palette.letter])

  // 뽑기 — 창 위치 재기 · 스크롤 연동
  useIsoLayoutEffect(() => {
    const root = rootRef.current, top = topRef.current, hole = holeRef.current, pull = pullRef.current, stage = stageRef.current, lh = lhRef.current, lhin = lhinRef.current
    if (!root || !top || !hole || !pull || !stage || !lh || !lhin) return
    const scroller = scrollRoot?.current || null
    const sd = typeof CSS !== 'undefined' && CSS.supports('animation-timeline: scroll()')
    lh.classList.toggle('sd', sd); lhin.classList.toggle('sd', sd)
    const ease = (p: number) => 0.5 * p + 0.5 * p * p * (3 - 2 * p)
    const G = { P: 0, pa: 0, M: 34 }
    const scrollPos = () => (scroller ? scroller.scrollTop : window.scrollY)
    let raf = 0
    const onScroll = () => {
      if (sd || raf || !G.P) return
      raf = requestAnimationFrame(() => {
        raf = 0
        const p = Math.max(0, Math.min(1, scrollPos() / G.P)), e = ease(p)
        lh.style.transform = `translate3d(0, ${(G.P * e).toFixed(1)}px, 0)`
        const k = Math.max(0, Math.min(1, (p - G.pa) / (1 - G.pa)))
        lhin.style.transform = `translate3d(0, ${(G.M * k).toFixed(1)}px, 0)`
      })
    }
    const measure = () => {
      if (scroller) {
        root.style.setProperty('--vh', scroller.clientHeight + 'px')
        root.style.setProperty('--vw', scroller.clientWidth + 'px')
      }
      // 소수점까지 재야 창과 사진이 반 픽셀도 어긋나지 않음 — 화면 좌표를 미리보기 축소 배율(k)로 되돌림
      const fh = top.offsetHeight
      const tr = top.getBoundingClientRect(), hr = hole.getBoundingClientRect()
      const k = tr.width && top.offsetWidth ? tr.width / top.offsetWidth : 1
      const r = { left: (hr.left - tr.left) / k, top: (hr.top - tr.top) / k, width: hr.width / k, height: hr.height / k }
      const hy = r.top
      G.P = Math.max(1, fh - hy)                                     // 편지지 사진이 창 자리에서 앞면 아래 가장자리까지
      let lo = 0, hi = 1                                            // 사진이 창을 완전히 지난 지점부터 사진 위 여백이 생김
      for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (ease(m) * G.P < r.height) lo = m; else hi = m }
      G.pa = Math.min(0.95, hi)
      G.M = parseFloat(getComputedStyle(root).getPropertyValue('--M')) || 34
      const v: Record<string, number> = { '--hx': r.left, '--hy': hy, '--hw': r.width, '--hh': r.height, '--P': G.P, '--Pa': G.P * G.pa }
      for (const k in v) root.style.setProperty(k, v[k] + 'px')
      top.classList.add('cut')
      pull.style.height = stage.offsetHeight + G.P + 'px'
      onScroll()
    }
    const target: HTMLElement | Window = scroller || window
    target.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', measure)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => measure()) : null
    ro?.observe(top); if (scroller) ro?.observe(scroller)
    measure()
    document.fonts?.ready.then(measure).catch(() => {})
    return () => {
      target.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', measure)
      ro?.disconnect()
      if (raf) cancelAnimationFrame(raf)
    }
  }, [scrollRoot])

  // 짧은 인사 자동 맞춤 — 쓴 줄바꿈대로 한 줄씩 들어가지 않으면 글자만 조금씩 줄임 (17.5px → 최소 14.5px, 문구는 그대로)
  useIsoLayoutEffect(() => {
    const g = greetRef.current
    if (!g) return
    const fits = () => [...g.querySelectorAll('p')].every(p => {
      const want = p.querySelectorAll('br').length + 1
      const r = document.createRange(); r.selectNodeContents(p)
      return new Set([...r.getClientRects()].filter(x => x.width > 1).map(x => Math.round(x.top))).size <= want
    })
    const fit = () => {
      g.style.fontSize = ''
      for (let px = 17; px >= 14.5 && !fits(); px -= 0.5) g.style.fontSize = px + 'px'
    }
    fit()
    document.fonts?.ready.then(fit).catch(() => {})
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => fit()) : null
    ro?.observe(g)
    return () => ro?.disconnect()
  }, [greetingRaw, state.font])

  // 두 손가락 확대 (하객 화면만)
  useEffect(() => {
    if (!zoomable) return
    const zoomer = zoomRef.current
    if (!zoomer) return
    const Zm = { s: 1, x: 0, y: 0 }
    let pinch: { d0: number; s0: number; cx: number; cy: number } | null = null
    let pan: { x0: number; y0: number; tx: number; ty: number } | null = null
    const clampZ = () => { const vw = innerWidth, vh = innerHeight, w = zoomer.offsetWidth * Zm.s, h = zoomer.offsetHeight * Zm.s; Zm.x = Math.min(0, Math.max(vw - w, Zm.x)); Zm.y = Math.min(scrollY, Math.max(vh + scrollY - h, Zm.y)) }
    const applyZ = (smooth: boolean) => {
      zoomer.style.transition = smooth ? 'transform .28s cubic-bezier(.22, .8, .24, 1)' : 'none'
      zoomer.style.transform = Zm.s === 1 && Zm.x === 0 && Zm.y === 0 ? '' : `translate(${Zm.x.toFixed(1)}px, ${Zm.y.toFixed(1)}px) scale(${Zm.s.toFixed(4)})`
      zoomer.classList.toggle('zoomed', Zm.s > 1.001)
    }
    const dist = (a: Touch, b: Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
    const mid = (a: Touch, b: Touch) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 })
    const start = (e: TouchEvent) => {
      if (e.touches.length === 2) { const a = e.touches[0], b = e.touches[1], m = mid(a, b); pinch = { d0: dist(a, b), s0: Zm.s, cx: (m.x - Zm.x) / Zm.s, cy: (m.y + scrollY - Zm.y) / Zm.s }; pan = null; e.preventDefault() }
      else if (e.touches.length === 1 && Zm.s > 1.001) pan = { x0: e.touches[0].clientX, y0: e.touches[0].clientY, tx: Zm.x, ty: Zm.y }
    }
    const move = (e: TouchEvent) => {
      if (pinch && e.touches.length >= 2) { const a = e.touches[0], b = e.touches[1], m = mid(a, b); Zm.s = Math.min(3, Math.max(0.85, pinch.s0 * dist(a, b) / pinch.d0)); Zm.x = m.x - pinch.cx * Zm.s; Zm.y = m.y + scrollY - pinch.cy * Zm.s; applyZ(false); e.preventDefault() }
      else if (pan && e.touches.length === 1) { Zm.x = pan.tx + e.touches[0].clientX - pan.x0; Zm.y = pan.ty + e.touches[0].clientY - pan.y0; clampZ(); applyZ(false); e.preventDefault() }
    }
    const end = (e: TouchEvent) => {
      if (pinch && e.touches.length < 2) {
        pinch = null
        if (Zm.s < 1.06) { Zm.s = 1; Zm.x = 0; Zm.y = 0 } else clampZ()
        applyZ(true)
        if (e.touches.length === 1 && Zm.s > 1.001) pan = { x0: e.touches[0].clientX, y0: e.touches[0].clientY, tx: Zm.x, ty: Zm.y }
      }
      if (e.touches.length === 0) pan = null
    }
    const gesture = (e: Event) => e.preventDefault()
    document.addEventListener('touchstart', start, { passive: false })
    document.addEventListener('touchmove', move, { passive: false })
    document.addEventListener('touchend', end)
    document.addEventListener('touchcancel', end)
    document.addEventListener('gesturestart', gesture, { passive: false } as AddEventListenerOptions)
    return () => {
      document.removeEventListener('touchstart', start)
      document.removeEventListener('touchmove', move)
      document.removeEventListener('touchend', end)
      document.removeEventListener('touchcancel', end)
      document.removeEventListener('gesturestart', gesture)
    }
  }, [zoomable])

  const sig = (withDate: boolean) => (
    <div className="sig">
      {signature && <div className="who">{signature}</div>}
      {parents.length > 0 && <div className={`par${parents.length > 1 ? ' two' : ''}`}>{parents.map((x, i) => <div key={i}><span>{x.parents}</span><span>{x.child}</span></div>)}</div>}
      {withDate && date && <div className="when">{date}</div>}
    </div>
  )
  const printedPhoto = (
    <>
      <span className="lphoto"><SlotImg src={winUrl} crop={state.window?.crop} pos="50% 42%" alt="" /></span>
      {date && <p className="lcap">{date}</p>}
    </>
  )

  return (
    <div ref={rootRef} className={`tys${long ? ' long' : ''}${boxed ? ' tys-boxed' : ''}`} data-c={palette.id} style={{ ...palette.vars, '--f-ko': `${font.fontFamily}, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', sans-serif` } as CSSProperties}>
      <div ref={zoomRef} className="zoomer">
        <div className="pair">
          <div ref={pullRef} className="pull">
            <div ref={stageRef} className="stage">
              <span className="mount"><SlotImg src={mountUrl} crop={state.mount?.crop} pos="50% 70%" alt="" /></span>
              <div ref={lhRef} className="lh paper-l" aria-hidden="true">
                <div ref={lhinRef} className="lhin">{printedPhoto}</div>
              </div>
              <i className="fedge" />
              <section ref={topRef} className="top paper-s" aria-label="감사장 앞면">
                <span className="win"><span ref={holeRef} className="ph" /></span>
                <p className="nm"><Names text={names} /></p>
                <p className="hint">아래로 내려 보세요<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 6 8 10.5 12.5 6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg></p>
              </section>
              <span className="hshade" />
            </div>
          </div>
          <section className="under paper-l" aria-label="감사 인사">
            {printedPhoto}
            <i className="gap" />
            <div className="in">
              <h2>Thank <em>you</em></h2>
              {long ? (
                <div className="lb">
                  {letter.map((p, i) => <p key={i}><Lines text={p} /></p>)}
                  {sig(true)}
                </div>
              ) : (
                <>
                  <div ref={greetRef} className="g">{greeting.map((p, i) => <p key={i}><Lines text={p} /></p>)}</div>
                  {sig(false)}
                </>
              )}
            </div>
          </section>
        </div>
        <footer className="foot paper-l">
          {zoomable && <p className="pz">두 손가락으로 확대할 수 있어요.</p>}
          <p className="brand">dear drawer</p>
        </footer>
      </div>
    </div>
  )
}
