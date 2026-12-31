'use client'

import { useEffect, useRef, useState } from 'react'
import CroppedImageDiv from '@/components/ui/CroppedImageDiv'
import { C_TXT, C_TXT_SUB, C_SERIF, C_CAPTION, cCaption, cStagger } from './cStyle'

interface FramePhoto {
  id: number
  url: string
  year?: string
  text?: string
  cropX?: number
  cropY?: number
  cropWidth?: number
  cropHeight?: number
}

// 실제 필름 액자 이미지 (사용자 제공 Minimal Polaroid — 사진 칸을 투명하게 뚫음, 847×679) · 사진 칸 위치(%)
export const POLAROID_SRC = '/parents/polaroid-frame.png'
const POLAROID = { aspect: 847 / 679, win: { l: 4.723, t: 8.837, w: 90.437, h: 71.281 } }
/** 이 액자 사진 칸의 가로:세로 — 에디터 크롭 비율도 이것에 맞춤 */
export const POLAROID_PHOTO_ASPECT = 766 / 484

// 폴라로이드 종이 — 따뜻한 미색 + 아주 옅은 섬유 질감
const PAPER_NOISE = `url("data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .45  0 0 0 0 .4  0 0 0 0 .34  0 0 0 .09 0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>')}")`

/** 리본 — 가는 선 리본 (사용자: 이전 버전이 나음) */
function Ribbon({ bottom, style }: { bottom?: number | string; style?: React.CSSProperties }) {
  return (
    <svg width="34" height="18" viewBox="0 0 34 18" aria-hidden style={{ position: 'absolute', left: '50%', bottom, transform: 'translateX(-50%)', ...style }}>
      <g fill="none" stroke="#8E1F2A" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 8 C12 2, 4 2, 4 7 C4 11, 11 10, 17 8 Z" />
        <path d="M17 8 C22 2, 30 2, 30 7 C30 11, 23 10, 17 8 Z" />
        <path d="M16 9 L11 16" />
        <path d="M18 9 L23 16" />
      </g>
      <circle cx="17" cy="8.3" r="1.7" fill="#8E1F2A" />
    </svg>
  )
}

/**
 * 연도 같은 글자 — 바뀐 자리만 굴러감. 아래로 넘기면(dir 1) 새 글자가 아래에서 올라오고 예전 글자는 위로,
 * 위로 넘기면 반대. 글자 수가 달라지면(1994 → 2010.03 등) 통째로 살짝 떠오르며 바뀜
 */
function RollingText({ text, dir }: { text: string; dir: 1 | -1 }) {
  const [st, setSt] = useState({ cur: text, prev: text, ver: 0, dir })
  if (st.cur !== text) setSt({ cur: text, prev: st.cur, ver: st.ver + 1, dir })
  // 모든 자리를 처음부터 같은 틀에 — 굴러간 자리와 안 바뀐 자리의 높이가 맞고, 처음 굴러갈 때 줄 높이가 바뀌지 않음
  const cell: React.CSSProperties = { position: 'relative', display: 'inline-block', overflow: 'hidden', lineHeight: 1.15, marginBlock: '-0.075em', paddingBlock: '0.075em', verticalAlign: 'top' }
  const roll = st.ver > 0 && st.prev.length === st.cur.length
  const up = st.dir > 0
  const ease = 'cubic-bezier(0.22, 1, 0.36, 1)'
  let k = 0
  return (
    <span key={roll ? 'roll' : st.ver} aria-label={st.cur} style={{ display: 'inline-flex', ...(st.ver > 0 && !roll ? { animation: 'frameCap .5s ease both' } : null) }}>
      {st.cur.split('').map((ch, i) => {
        const old = st.prev[i]
        if (!roll || old === ch) return <span key={i} aria-hidden style={cell}>{ch}</span>
        const delay = `${(k++) * 0.06}s`
        return (
          <span key={`${i}-${st.ver}`} aria-hidden style={cell}>
            <span style={{ position: 'absolute', left: 0, top: '0.075em', animation: `rollOut .55s ${ease} ${delay} both`, ['--to' as string]: up ? '-0.9em' : '0.9em' } as React.CSSProperties}>{old}</span>
            <span style={{ display: 'inline-block', animation: `rollIn .55s ${ease} ${delay} both`, ['--from' as string]: up ? '0.9em' : '-0.9em' } as React.CSSProperties}>{ch}</span>
          </span>
        )
      })}
    </span>
  )
}

// 사진 한 장당 스크롤(화면 높이 배수) · 마지막 사진에 머무는 스크롤
const STEP = 0.75
const HOLD = 0.75
// 자동 넘김 — 한 장이 머무는 시간 · 옆으로 밀어 넘기는 거리
const AUTO_MS = 2200
// 첫 사진은 조금 빨리 넘김 — '넘어가는 앨범'인 걸 바로 알아채게
const AUTO_FIRST_MS = 1500
const SWIPE_PX = 40
// 마지막 사진에 닿은 뒤 '처음부터 다시 보기'가 나타나기까지
const REPLAY_MS = 1500

/** 가장 가까운 세로 스크롤 상자 (에디터 미리보기 휴대폰 틀) — 없으면 창 */
function findScrollParent(el: HTMLElement | null): HTMLElement | null {
  let p = el?.parentElement || null
  while (p) {
    const oy = getComputedStyle(p).overflowY
    if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight + 1) return p
    p = p.parentElement
  }
  return null
}

/**
 * 액자형 — 액자는 화면에 멈춰 있고(position: sticky, 브라우저가 직접 처리해 버벅이지 않음),
 * 스크롤이 다음 사진 구간에 들어서면 사진이 '딱' 한 장씩 넘어감 (스냅)
 * (사용자 레퍼런스의 '동작 방식'만 참고 — 디자인은 폴라로이드 흰 테두리 + 리본)
 * auto: 액자를 붙잡아 두는 긴 스크롤 없이, 화면에 보이는 동안 몇 초마다 한 장씩 넘어가고 마지막 사진에서 멈춤.
 *       옆으로 밀거나 사진을 누르면 직접 넘기고, 그때부터 다시 시간을 셈
 */
export default function FrameGallery({ photos, onOpen, heading, aspect = '3 / 4', frameWidth = '68%', maxWidth = 300, realFrame = false, ribbon = true, auto = false }: {
  photos: FramePhoto[]
  onOpen?: (index: number) => void
  heading?: React.ReactNode  // 액자 위 제목 (없으면 '갤러리')
  aspect?: string            // 사진 비율 — 세로 '3 / 4', 가로 '4 / 3'
  frameWidth?: string
  maxWidth?: number
  realFrame?: boolean        // 실제 필름 액자 이미지 사용 (가로)
  ribbon?: boolean           // 아래 여백 리본 (옵션)
  auto?: boolean             // 자동 넘김 (기본 끔 = 스크롤로 넘김)
}) {
  const sectionRef = useRef<HTMLDivElement>(null)
  const stickyRef = useRef<HTMLDivElement>(null)
  // 에디터 미리보기(스크롤 상자 안)일 때만 상자 높이(px)를 씀. 실제 휴대폰 화면은 CSS 100svh —
  // 주소창 · 도구막대가 접히며 창 높이가 바뀌어도 다시 계산하지 않아 화면이 튀지 않음
  const [boxH, setBoxH] = useState<number | null>(null)
  const [current, setCurrent] = useState(0)
  const n = photos.length
  // 넘긴 방향 — 연도 숫자가 굴러가는 방향 (1: 다음 사진 · 위로, -1: 이전 사진 · 아래로)
  const [nav, setNav] = useState({ cur: 0, dir: 1 as 1 | -1 })
  if (nav.cur !== current) setNav({ cur: current, dir: current > nav.cur ? 1 : -1 })
  const dir = nav.dir
  // 처음 화면에 들어올 때 — 제목 · 액자 · 설명이 다른 섹션처럼 차례로 떠오르고, 사진은 즉석사진처럼 옅게 시작해 색이 차오름
  const [appeared, setAppeared] = useState(false)
  useEffect(() => {
    const el = stickyRef.current
    if (!el || appeared) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setAppeared(true); io.disconnect() } }, { threshold: 0.35 })
    io.observe(el)
    return () => io.disconnect()
  }, [appeared])
  const develop: React.CSSProperties = {
    filter: appeared ? 'none' : 'brightness(1.35) saturate(0.15) contrast(0.8)',
    transition: 'filter 1.8s cubic-bezier(0.22, 1, 0.36, 1) 0.7s',
  }

  useEffect(() => {
    const el = sectionRef.current
    if (!el || auto) return
    const sp = findScrollParent(el)
    const target: HTMLElement | Window = sp || window
    let raf = 0
    if (sp) setBoxH(sp.clientHeight)
    const measure = () => {
      raf = 0
      // 글자 크기(zoom)가 걸려도 맞도록 모두 화면에 보이는 크기(getBoundingClientRect)로 잼
      const h = stickyRef.current?.getBoundingClientRect().height || (sp ? sp.clientHeight : window.innerHeight)
      const rect = el.getBoundingClientRect()
      const top = rect.top - (sp ? sp.getBoundingClientRect().top : 0)
      const travel = rect.height - h
      const pr = travel > 0 ? Math.min(1, Math.max(0, -top / travel)) : 0
      // 사진이 바뀔 때만 다시 그림 (스크롤마다 그리지 않음)
      // 사진 넘기는 구간 뒤에 마지막 사진에 머무는 구간(HOLD) — 마지막 사진이 나온 뒤 한 번 더 내려야 다음 섹션으로
      const photoPart = n > 1 ? (n - 1) * STEP / ((n - 1) * STEP + HOLD) : 1
      const idx = Math.min(n - 1, Math.round(Math.min(1, pr / photoPart) * (n - 1)))
      setCurrent((c) => (c === idx ? c : idx))
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(measure) }
    measure()
    target.addEventListener('scroll', onScroll, { passive: true })
    // 에디터 미리보기 상자 크기가 바뀔 때만 높이를 다시 잡음 (휴대폰 창 크기 변화는 무시)
    const ro = sp ? new ResizeObserver(() => { setBoxH(sp.clientHeight); onScroll() }) : null
    if (sp && ro) ro.observe(sp)
    return () => { target.removeEventListener('scroll', onScroll); ro?.disconnect(); if (raf) cancelAnimationFrame(raf) }
  }, [n, auto])

  // 자동 넘김 — 화면에 보일 때만 시간을 셈 (안 보이면 멈춤). tick 이 바뀌면(직접 넘김) 처음부터 다시 셈
  const [visible, setVisible] = useState(false)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const el = stickyRef.current
    if (!auto || !el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.5 })
    io.observe(el)
    return () => io.disconnect()
  }, [auto])
  // 마지막 사진에 닿으면 멈춤 (처음으로 돌아가지 않음)
  useEffect(() => {
    if (!auto || !visible || n < 2 || current >= n - 1) return
    const t = setTimeout(() => setCurrent((c) => Math.min(n - 1, c + 1)), current === 0 ? AUTO_FIRST_MS : AUTO_MS)
    return () => clearTimeout(t)
  }, [auto, visible, n, tick, current])
  const go = (d: 1 | -1) => { setCurrent((c) => Math.min(n - 1, Math.max(0, c + d))); setTick((x) => x + 1) }
  // 끝 — 마지막 사진에서 잠시 뒤 '처음부터 다시 보기' (직접 넘기면 tick 이 바뀌어 다시 숨김)
  const ended = auto && n > 1 && current === n - 1
  const [replayTick, setReplayTick] = useState<number | null>(null)
  useEffect(() => {
    if (!ended) return
    const t = setTimeout(() => setReplayTick(tick), REPLAY_MS)
    return () => clearTimeout(t)
  }, [ended, tick])
  const showReplay = ended && replayTick === tick
  const replay = () => { setCurrent(0); setTick((x) => x + 1) }
  const [swipeX, setSwipeX] = useState<number | null>(null)
  const autoHandlers = auto && n > 1 ? {
    onPointerDown: (e: React.PointerEvent) => setSwipeX(e.clientX),
    onPointerUp: (e: React.PointerEvent) => {
      if (swipeX == null) return
      const dx = e.clientX - swipeX
      setSwipeX(null)
      if (Math.abs(dx) >= SWIPE_PX) go(dx < 0 ? 1 : -1)
      else if (!onOpen) go(1)
    },
    onPointerCancel: () => setSwipeX(null),
    style: { touchAction: 'pan-y' } as React.CSSProperties,
  } : null

  if (n === 0) return null
  // 사진 한 장당 화면 0.75만큼 스크롤 + 마지막 사진에 머무는 0.75
  const steps = n > 1 ? (n - 1) * STEP + HOLD : 0
  // 글자 크기를 키우면 본문 전체에 zoom 이 걸림 — 화면 높이를 그 배율로 나눠야 액자가 실제 화면 높이에 맞음
  const screenH = boxH != null ? `${boxH}px` : '100svh'
  const stickyH = `calc(${screenH} / var(--parents-zoom, 1))`
  const sectionH = `calc(${screenH} / var(--parents-zoom, 1) * ${1 + steps})`

  return (
    // 자동 넘김이면 긴 스크롤 구간 없이 내용 높이만큼 (액자도 붙잡아 두지 않음)
    <div ref={sectionRef} style={{ position: 'relative', height: auto ? undefined : sectionH }}>
      <div ref={stickyRef} style={auto
        ? { position: 'relative', padding: '48px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }
        : { position: 'sticky', top: 0, height: stickyH, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14 }}>
        <div style={cStagger(appeared, 0)}>{heading ?? <p style={{ ...cCaption, margin: 0 }}>갤러리</p>}</div>
        <div style={{ ...cStagger(appeared, 0.25), width: '100%', display: 'flex', justifyContent: 'center' }}>
        {realFrame ? (
          /* 실제 필름 액자 — 사진은 액자 이미지 뒤, 투명하게 뚫린 칸으로 보임 */
          <div {...autoHandlers} style={{ position: 'relative', width: frameWidth, maxWidth, aspectRatio: `${POLAROID.aspect}`, filter: 'drop-shadow(0 10px 18px rgba(40,30,20,.16)) drop-shadow(0 2px 3px rgba(40,30,20,.10))', ...autoHandlers?.style }}>
            <div
              style={{ position: 'absolute', left: `${POLAROID.win.l}%`, top: `${POLAROID.win.t}%`, width: `${POLAROID.win.w}%`, height: `${POLAROID.win.h}%`, overflow: 'hidden', background: '#ECEBE8', cursor: onOpen ? 'pointer' : undefined }}
              onClick={() => onOpen?.(current)}
            >
              <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: `${n * 100}%`, transform: `translateY(${-(current / n) * 100}%)`, transition: `transform .7s cubic-bezier(.22, 1, .36, 1), ${develop.transition}`, willChange: 'transform', filter: develop.filter }}>
                {photos.map((p) => (
                  <CroppedImageDiv key={p.id} src={p.url} crop={{ cropX: p.cropX, cropY: p.cropY, cropWidth: p.cropWidth, cropHeight: p.cropHeight }} style={{ width: '100%', height: `${100 / n}%` }} />
                ))}
              </div>
              {/* 사진이 종이에 끼워진 듯 — 가장자리에 아주 옅은 안쪽 그림자 (경계 띠가 도드라지지 않게) */}
              <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', boxShadow: 'inset 0 0 0 0.5px rgba(0,0,0,.12), inset 0 1px 3px rgba(0,0,0,.14)' }} />
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={POLAROID_SRC} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', userSelect: 'none' }} />
            {ribbon && <Ribbon bottom="6.5%" />}
          </div>
        ) : (
        /* 액자 — 폴라로이드처럼 아래 여백이 넓은 흰 테두리 + 작은 리본 (사용자 레퍼런스) */
        <div {...autoHandlers} style={{
          ...autoHandlers?.style,
          position: 'relative', width: frameWidth, maxWidth, padding: '11px 11px 44px', transform: 'rotate(-1.2deg)',
          backgroundColor: '#FBF8F2', backgroundImage: `${PAPER_NOISE}, linear-gradient(160deg, #FFFDF9 0%, #F6F1E8 100%)`,
          borderRadius: 2,
          boxShadow: '0 0.5px 0 rgba(255,255,255,.9) inset, 0 0 0 0.5px rgba(60,48,34,.10), 0 1px 2px rgba(40,30,20,.10), 0 6px 12px -2px rgba(40,30,20,.12), 0 22px 40px -12px rgba(40,30,20,.22)',
        }}>
          <div
            style={{ position: 'relative', width: '100%', aspectRatio: aspect, overflow: 'hidden', cursor: onOpen ? 'pointer' : undefined, background: '#2A2622' }}
            onClick={() => onOpen?.(current)}
          >
            {/* 사진 띠 — 한 장씩 '딱' 넘어감 */}
            <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: `${n * 100}%`, transform: `translateY(${-(current / n) * 100}%)`, transition: `transform .7s cubic-bezier(.22, 1, .36, 1), ${develop.transition}`, willChange: 'transform', filter: develop.filter }}>
              {photos.map((p) => (
                <CroppedImageDiv
                  key={p.id}
                  src={p.url}
                  crop={{ cropX: p.cropX, cropY: p.cropY, cropWidth: p.cropWidth, cropHeight: p.cropHeight }}
                  style={{ width: '100%', height: `${100 / n}%` }}
                />
              ))}
            </div>
            <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', boxShadow: 'inset 0 0 0 0.5px rgba(0,0,0,.18), inset 0 1px 6px rgba(0,0,0,.18)', background: 'linear-gradient(125deg, rgba(255,255,255,.16) 0%, rgba(255,255,255,0) 38%, rgba(255,255,255,0) 70%, rgba(255,255,255,.06) 100%)' }} />
          </div>
          {ribbon && <Ribbon bottom={11} />}
        </div>
        )}
        </div>
        <div style={{ ...cStagger(appeared, 0.45), width: '100%', display: 'flex', justifyContent: 'center', marginTop: 8 }}>
        {photos.some((p) => p.year || p.text) ? (
          /* 스토리 — 지금 액자에 걸린 사진의 연도 · 설명 */
          // 높이는 설명이 가장 긴 사진 기준 — 줄바꿈된 설명으로 넘어가도 아래가 들썩이지 않게
          <div style={{ minHeight: 40 + 22 * Math.max(1, ...photos.map((p) => (p.text || '').split('\n').length)), textAlign: 'center', padding: '0 28px' }}>
            <style>{`@keyframes frameCap { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }
@keyframes rollIn { from { transform: translateY(var(--from)); opacity: 0 } to { transform: none; opacity: 1 } }
@keyframes rollOut { from { transform: none; opacity: 1 } to { transform: translateY(var(--to)); opacity: 0 } }`}</style>
            {/* 연도 — 바뀐 자리 숫자만 굴러감 (아래로 넘기면 위로, 위로 넘기면 아래로) */}
            {/* 연도 — 부제 색을 따라감 (기본: 포인트 색, 없으면 회색 · 2026-12-20) */}
            {photos[current]?.year && <p style={{ margin: 0, fontFamily: C_SERIF, fontSize: 28, lineHeight: 1, color: C_CAPTION }}><RollingText text={photos[current].year!} dir={dir} /></p>}
            {photos[current]?.text && <p key={current} style={{ margin: '6px 0 0', fontSize: 14, lineHeight: 1.55, color: `color-mix(in srgb, ${C_TXT} 72%, ${C_TXT_SUB})`, wordBreak: 'keep-all', whiteSpace: 'pre-line', animation: 'frameCap .5s ease both' }}>{photos[current].text}</p>}
          </div>
        ) : (
          <p style={{ margin: 0, fontFamily: C_SERIF, fontSize: 15, letterSpacing: '.08em', color: C_TXT_SUB, fontVariantNumeric: 'tabular-nums' }}>
            {String(current + 1).padStart(2, '0')} <span style={{ opacity: 0.5 }}>/ {String(n).padStart(2, '0')}</span>
          </p>
        )}
        </div>
        {auto && n > 1 && (
          /* 자동 넘김 — 본 만큼 점이 차오르고, 다 차면 잠시 뒤 오른쪽 꺾쇠가 되감기로 */
          <div style={{ ...cStagger(appeared, 0.55), display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            {/* 하단 내비 — ‹ 인디케이터 › . 아이콘은 모두 같은 14px 상자 · 같은 선 굵기(1.2px) · 같은 색으로 가운데 정렬,
                터치 영역은 44px. 인디케이터는 지금 장만 짧은 가로 타원(나머지는 작은 원) — 전체 폭이 늘 같아 버튼이 움직이지 않음.
                마지막 장: 잠시 뒤 › 가 시계 반대 방향 원형 화살표(처음부터 다시 보기)로 바뀜 */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              {([-1, 1] as const).map((d) => {
                const again = d > 0 && showReplay
                const off = d < 0 ? current === 0 : current === n - 1 && !again
                const sw = 1.2 * 24 / 14 // 화면에서 1.2px
                const arrow = (
                  <button key={d} type="button" onClick={() => (again ? replay() : go(d))} disabled={off} aria-label={again ? '처음부터 다시 보기' : d < 0 ? '이전 사진' : '다음 사진'}
                    style={{ width: 44, height: 44, flex: 'none', display: 'grid', placeItems: 'center', border: 0, background: 'none', padding: 0, cursor: off ? 'default' : 'pointer', color: C_CAPTION, opacity: off ? 0.22 : 0.85, transition: 'opacity .3s ease' }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
                      {again ? (
                        /* rotate-ccw — 꺾쇠와 같은 높이로 조금 줄임 */
                        <g key="again" transform="translate(12 12) scale(0.86) translate(-12 -12)" style={{ animation: 'frameCap .5s ease both' }}>
                          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                          <path d="M3 3v5h5" />
                        </g>
                      ) : (
                        <path d={d < 0 ? 'M15.5 4.3 L8.6 12 L15.5 19.7' : 'M8.5 4.3 L15.4 12 L8.5 19.7'} />
                      )}
                    </svg>
                  </button>
                )
                return d < 0 ? arrow : [
                  <div key="dots" role="img" aria-label={`${current + 1} / ${n}`} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {photos.map((p, i) => (
                      <span key={p.id} aria-hidden style={{ width: i === current ? 14 : 5, height: 5, borderRadius: 3, background: C_CAPTION, opacity: i === current ? 0.9 : 0.28, transition: 'width .4s cubic-bezier(.22, 1, .36, 1), opacity .4s ease' }} />
                    ))}
                  </div>,
                  arrow,
                ]
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
