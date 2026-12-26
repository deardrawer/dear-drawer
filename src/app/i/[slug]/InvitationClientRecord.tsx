'use client'

import GuestbookOwnActions, { GuestbookPasswordField } from '@/components/invitation/GuestbookOwnActions'
import { saveKeyFromResponse } from '@/lib/guestbookKeys'
import { RecordDaysCover, RecordLpCover } from '@/components/invitation/record/RecordIntros'
import { useState, useEffect, useRef, useCallback, createContext, useContext, Fragment, useSyncExternalStore } from 'react'
import GuestFloatingButton from '@/components/invitation/GuestFloatingButton'
import { WatermarkOverlay } from '@/components/ui/WatermarkOverlay'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import CroppedImageDiv from '@/components/ui/CroppedImageDiv'
import type { Invitation } from '@/types/invitation'
import type { InvitationContent } from '@/store/editorStore'
import { getSectionPaddingStyle, isHidden, type StyleOverrides } from '@/lib/styleOverrides'
import DdayPopupOverlay from '@/components/dday/DdayPopupOverlay'
import { YouTubeLite } from '@/components/invitation/YouTubeLite'
import { resolveKoreanFontFamily } from '@/app/editor/the-simple/fontOptions'
import { normalizeDdayPopup } from '@/lib/ddayPopupNormalize'
import ZoomableImage from '@/components/invitation/ZoomableImage'
import '@/components/dday/dday-popup.css'
import { parseDateOnly } from '@/lib/dateOnly'
import { preloadOpeningImage, usePrefetchAfter } from '@/lib/imageLoading'

import { bodyTracking } from '@/lib/fontTracking'
import { isLoneLast } from '@/lib/loneWide'
// Preview context - skip scroll reveal animations in editor preview
const PreviewModeContext = createContext(false)

// ===== Types =====
type ColorTheme = 'classic-rose' | 'modern-black' | 'romantic-blush' | 'nature-green' | 'luxury-navy' | 'sunset-coral' | 'custom' | 'film-dark' | 'film-light' | 'record-coral' | 'record-rose' | 'record-peach' | 'record-bw' | 'record-lilac' | 'record-mint'
interface ColorConfig { primary: string; secondary: string; accent: string; background: string; sectionBg: string; cardBg: string; divider: string; text: string; gray: string; highlight?: string; cardText?: string; cardAccent?: string }

const colorThemes: Record<ColorTheme, ColorConfig> = {
  'classic-rose': { primary: '#C41050', secondary: '#B8956A', accent: '#B8956A', background: '#FFF8F5', sectionBg: '#FFE8E8', cardBg: '#FFFFFF', divider: '#d4b896', text: '#3d3d3d', gray: '#555555' },
  'modern-black': { primary: '#111111', secondary: '#555555', accent: '#111111', background: '#FFFFFF', sectionBg: '#F1F3F5', cardBg: '#FFFFFF', divider: '#CCCCCC', text: '#3d3d3d', gray: '#555555', highlight: '#888888' },
  'romantic-blush': { primary: '#A67A7A', secondary: '#8a7068', accent: '#8a7068', background: '#FDF8F6', sectionBg: '#F8EFEC', cardBg: '#FFFFFF', divider: '#D4C4BC', text: '#3d3d3d', gray: '#555555' },
  'nature-green': { primary: '#3A5A3A', secondary: '#6A7A62', accent: '#5A7A52', background: '#F5F7F4', sectionBg: '#EBF0E8', cardBg: '#FFFFFF', divider: '#A8B5A0', text: '#3d3d3d', gray: '#555555', highlight: '#5A8A52' },
  'luxury-navy': { primary: '#0f2035', secondary: '#8A6A3A', accent: '#8A6A3A', background: '#F8F9FA', sectionBg: '#E8ECF0', cardBg: '#FFFFFF', divider: '#C9A96E', text: '#3d3d3d', gray: '#555555', highlight: '#8A6A3A' },
  'sunset-coral': { primary: '#B85040', secondary: '#B88060', accent: '#B8683A', background: '#FFFAF7', sectionBg: '#FFEEE5', cardBg: '#FFFFFF', divider: '#E8A87C', text: '#3d3d3d', gray: '#555555' },
  'film-dark': { primary: '#E8E4DF', secondary: '#2C2C2E', accent: '#B8977E', background: '#1C1C1E', sectionBg: '#2C2C2E', cardBg: '#3A3A3C', divider: '#48484A', text: '#E8E4DF', gray: '#8E8E93' },
  'film-light': { primary: '#1A1A1A', secondary: '#F5F5F5', accent: '#B8977E', background: '#FFFFFF', sectionBg: '#F8F6F3', cardBg: '#FFFFFF', divider: '#E5E0DA', text: '#1A1A1A', gray: '#999999' },
  'record-coral': {
    primary: '#E89B8F',
    secondary: '#F5F1ED',
    accent: '#D4766A',
    background: '#FAF7F4',
    sectionBg: '#F5F1ED',
    cardBg: '#FFFFFF',
    divider: '#E8DDD5',
    text: '#3D3D3D',
    gray: '#888888',
  },
  'record-rose': {
    primary: '#D4848C',
    secondary: '#FBF2F3',
    accent: '#C4707A',
    background: '#FFFFFF',
    sectionBg: '#FBF2F3',
    cardBg: '#FFFFFF',
    divider: '#EDD5D8',
    text: '#3D3D3D',
    gray: '#888888',
  },
  'record-peach': {
    primary: '#8BAEBF',
    secondary: '#F0F6F8',
    accent: '#7A9DAE',
    background: '#FFFFFF',
    sectionBg: '#F0F6F8',
    cardBg: '#FFFFFF',
    divider: '#D5E4EA',
    text: '#3D3D3D',
    gray: '#888888',
  },
  'record-bw': {
    primary: '#1A1A1A',
    secondary: '#F5F5F5',
    accent: '#333333',
    background: '#FFFFFF',
    sectionBg: '#F7F7F7',
    cardBg: '#FFFFFF',
    divider: '#E0E0E0',
    text: '#1A1A1A',
    gray: '#999999',
  },
  'record-lilac': {
    primary: '#B8B0B8',
    secondary: '#F0ECED',
    accent: '#A8A0A8',
    background: '#FFFFFF',
    sectionBg: '#F0ECED',
    cardBg: '#FFFFFF',
    divider: '#DCD6DA',
    text: '#3D3D3D',
    gray: '#888888',
  },
  'record-mint': {
    primary: '#9CAF88',
    secondary: '#F0F3EC',
    accent: '#8A9D78',
    background: '#F8FAF5',
    sectionBg: '#F0F3EC',
    cardBg: '#FFFFFF',
    divider: '#CDD8C2',
    text: '#3D3D3D',
    gray: '#888888',
  },
  'custom': { primary: '#C41050', secondary: '#C41050', accent: '#C41050', background: '#FFFFFF', sectionBg: '#D5D8DC', cardBg: '#FFFFFF', divider: '#E0E0E0', text: '#3d3d3d', gray: '#555555' },
}

type FontStyle = 'classic' | 'modern' | 'romantic' | 'contemporary' | 'luxury' | 'gulim' | 'adulthand' | 'neathand' | 'roundhand' | 'roundgothic' | 'suit' | 'myungjo' | 'dandi'
interface FontConfig { display: string; displayKr: string; body: string; scale?: number; isScript?: boolean }

const fontStyles: Record<FontStyle, FontConfig> = {
  classic: { display: "'Cinzel', serif", displayKr: "'Ridibatang', serif", body: "'Ridibatang', serif" },
  modern: { display: "'Montserrat', sans-serif", displayKr: "'Pretendard', sans-serif", body: "'Pretendard', sans-serif" },
  romantic: { display: "'Montserrat', sans-serif", displayKr: "'Okticon', serif", body: "'Okticon', serif" },
  contemporary: { display: "'Cinzel', serif", displayKr: "'JeonnamEducationBarun', sans-serif", body: "'JeonnamEducationBarun', sans-serif" },
  luxury: { display: "'EB Garamond', serif", displayKr: "'ELandChoice', serif", body: "'ELandChoice', serif" },
  gulim: { display: "'EB Garamond', serif", displayKr: "'JoseonGulim', serif", body: "'JoseonGulim', serif" },
  adulthand: { display: "'Montserrat', sans-serif", displayKr: "'GangwonEducationModuche', sans-serif", body: "'GangwonEducationModuche', sans-serif" },
  neathand: { display: "'Montserrat', sans-serif", displayKr: "'OmuDaye', sans-serif", body: "'OmuDaye', sans-serif" },
  roundhand: { display: "'Montserrat', sans-serif", displayKr: "'OngleipKonkon', sans-serif", body: "'OngleipKonkon', sans-serif" },
  roundgothic: { display: "'Montserrat', sans-serif", displayKr: "'NanumSquareRound', sans-serif", body: "'NanumSquareRound', sans-serif" },
  suit: { display: "'Montserrat', sans-serif", displayKr: "'Suit', sans-serif", body: "'Suit', sans-serif" },
  myungjo: { display: "'Montserrat', sans-serif", displayKr: "'ChosunIlboMyungjo', serif", body: "'ChosunIlboMyungjo', serif" },
  dandi: { display: "'Montserrat', sans-serif", displayKr: "'BusanDandiMyeongjo', serif", body: "'BusanDandiMyeongjo', serif" },
}

interface GuestInfo { id: string; name: string; relation: string | null; honorific: string; customMessage: string | null }

interface InvitationClientProps {
  invitation: Invitation
  content: InvitationContent | null
  isPaid: boolean
  isPreview?: boolean
  overrideColorTheme?: string
  overrideFontStyle?: string
  skipIntro?: boolean
  guestInfo?: GuestInfo | null
  isSample?: boolean
}

function extractImageUrl(img: unknown): string {
  if (!img) return ''
  if (typeof img === 'string') return img
  if (typeof img === 'object' && img !== null && 'url' in img) return (img as { url: string }).url || ''
  return ''
}


function useScrollReveal(options?: { threshold?: number; rootMargin?: string }) {
  const threshold = options?.threshold ?? 0.05
  const rootMargin = options?.rootMargin ?? '0px 0px -40% 0px'
  const isPreview = useContext(PreviewModeContext)
  const ref = useRef<HTMLDivElement>(null)
  const [isVisible, setIsVisible] = useState(isPreview)
  useEffect(() => {
    if (isPreview) { setIsVisible(true); return }
    const el = ref.current
    if (!el) return
    const scrollEl = el.closest('.mobile-frame-content') as HTMLElement | null
    const scrollRoot = scrollEl && scrollEl.scrollHeight > scrollEl.clientHeight + 1 ? scrollEl : null
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setIsVisible(true) }, { threshold, root: scrollRoot, rootMargin })
    observer.observe(el)
    return () => observer.disconnect()
  }, [threshold, rootMargin, isPreview])
  return { ref, isVisible }
}

// ===== Reveal Section (scroll-triggered fade-in) =====
function RevealSection({ children, className, style, margin, bare }: { children: React.ReactNode; className?: string; style?: React.CSSProperties; margin?: string; bare?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [revealed, setRevealed] = useState(false)
  const isPreview = useContext(PreviewModeContext)
  const rm = margin || '0px 0px -40% 0px'
  useEffect(() => {
    if (isPreview) { setRevealed(true); return }
    const el = ref.current
    if (!el) return
    const scrollEl = el.closest('.mobile-frame-content') as HTMLElement | null
    // Only use as root if actually scrollable, otherwise use viewport (null)
    const scrollRoot = scrollEl && scrollEl.scrollHeight > scrollEl.clientHeight + 1 ? scrollEl : null
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setRevealed(true); observer.disconnect() }
    }, { threshold: 0.01, root: scrollRoot, rootMargin: rm })
    observer.observe(el)
    return () => observer.disconnect()
  }, [rm, isPreview])
  const revealClass = bare ? '' : ` record-reveal${revealed ? ' revealed' : ''}`
  return (
    <div ref={ref} className={`${className || ''}${revealClass}`} style={style} data-revealed={revealed}>
      {children}
    </div>
  )
}

// Hook: detect parent RevealSection's revealed state
function useParentReveal(elRef: React.RefObject<HTMLElement | null>) {
  const [isVisible, setIsVisible] = useState(false)
  useEffect(() => {
    const el = elRef.current
    if (!el) return
    const parent = el.closest('[data-revealed]')
    if (!parent) { setIsVisible(true); return }
    if (parent.getAttribute('data-revealed') === 'true') { setIsVisible(true); return }
    const obs = new MutationObserver(() => {
      if (parent.getAttribute('data-revealed') === 'true') { setIsVisible(true); obs.disconnect() }
    })
    obs.observe(parent, { attributes: true, attributeFilter: ['data-revealed'] })
    return () => obs.disconnect()
  }, [])
  return isVisible
}

// ===== Track Config =====
const TRACK_CONFIG: Record<string, { duration: string; bpm: number }> = {
  '01': { duration: '3:42', bpm: 72 },
  '02': { duration: '2:58', bpm: 85 },
  '03': { duration: '4:15', bpm: 68 },
  '04': { duration: '3:24', bpm: 90 },
  '05': { duration: '5:01', bpm: 76 },
  'bonus': { duration: '2:33', bpm: 60 },
}

// Hook: 지금 화면 근처에 있는지 (들어오면 true, 벗어나면 false)
// 화면 밖에서도 계속 도는 애니메이션·타이머를 멈춰, 빠르게 스크롤할 때 폰이 다른 일로 바쁘지 않게
function useOnScreen(elRef: React.RefObject<HTMLElement | null>, margin = 200) {
  const isPreview = useContext(PreviewModeContext)
  const [onScreen, setOnScreen] = useState(true)
  useEffect(() => {
    if (isPreview) return
    const el = elRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const scrollEl = el.closest('.mobile-frame-content') as HTMLElement | null
    const root = scrollEl && scrollEl.scrollHeight > scrollEl.clientHeight + 1 ? scrollEl : null
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { root, rootMargin: `${margin}px 0px ${margin}px 0px` })
    observer.observe(el)
    return () => observer.disconnect()
  }, [elRef, margin, isPreview])
  return onScreen
}

// 현재 트랙·스크롤 진행률 저장소 — 상단 헤더·미니 플레이어만 다시 그리게 (청첩장 전체가 스크롤마다 다시 그려지지 않게)
type TrackState = { currentTrack: number; progress: number }
type ProgressStore = { get: () => TrackState; set: (currentTrack: number, progress: number) => void; subscribe: (fn: () => void) => () => void }
function createProgressStore(): ProgressStore {
  let value: TrackState = { currentTrack: 1, progress: 0 }
  const subs = new Set<() => void>()
  return {
    get: () => value,
    set: (currentTrack, progress) => {
      if (currentTrack === value.currentTrack && progress === value.progress) return
      value = { currentTrack, progress }
      subs.forEach((fn) => fn())
    },
    subscribe: (fn) => { subs.add(fn); return () => { subs.delete(fn) } },
  }
}
function WithProgress({ store, render }: { store: ProgressStore; render: (progress: number, currentTrack: number) => React.ReactNode }) {
  const { currentTrack, progress } = useSyncExternalStore(store.subscribe, store.get, store.get)
  return <>{render(progress, currentTrack)}</>
}

// ===== useCurrentTrack Hook =====
function useCurrentTrack() {
  const [progressStore] = useState(createProgressStore)
  const trackRefs = useRef<(HTMLDivElement | null)[]>([])

  const setTrackRef = useCallback((index: number) => (el: HTMLDivElement | null) => {
    trackRefs.current[index] = el
  }, [])

  useEffect(() => {
    const handleScroll = () => {
      const refs = trackRefs.current.filter(Boolean)
      if (refs.length === 0) return

      const viewportCenter = window.scrollY + window.innerHeight / 2

      let closestIdx = 0
      let closestDist = Infinity
      refs.forEach((el, idx) => {
        if (!el) return
        const rect = el.getBoundingClientRect()
        const elCenter = window.scrollY + rect.top + rect.height / 2
        const dist = Math.abs(viewportCenter - elCenter)
        if (dist < closestDist) { closestDist = dist; closestIdx = idx }
      })

      // Calculate progress within current track section
      const currentEl = refs[closestIdx]
      if (currentEl) {
        const rect = currentEl.getBoundingClientRect()
        const sectionTop = window.scrollY + rect.top
        const sectionHeight = rect.height
        const scrollInSection = window.scrollY + window.innerHeight - sectionTop
        const prog = Math.max(0, Math.min(1, scrollInSection / sectionHeight))
        progressStore.set(closestIdx + 1, Math.round(prog * 1000) / 1000)
        return
      }
      progressStore.set(closestIdx + 1, progressStore.get().progress)
    }

    // 스크롤 이벤트마다가 아니라 화면을 그릴 때 한 번만 계산
    let raf = 0
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; handleScroll() }) }
    window.addEventListener('scroll', onScroll, { passive: true })
    handleScroll()
    return () => { window.removeEventListener('scroll', onScroll); if (raf) cancelAnimationFrame(raf) }
  }, [progressStore])

  return { progressStore, setTrackRef }
}

// ===== Music Toggle =====
function MusicToggle({ audioRef, isVisible, shouldAutoPlay, tc, showNotification, notificationText }: { audioRef: React.RefObject<HTMLAudioElement | null>; isVisible: boolean; shouldAutoPlay: boolean; tc: ColorConfig; showNotification?: boolean; notificationText?: string }) {
  const [isPlaying, setIsPlaying] = useState(false)
  const hasAutoPlayed = useRef(false)
  const [notifVisible, setNotifVisible] = useState(false)
  const notifDismissed = useRef(false)

  useEffect(() => {
    if (showNotification && isVisible && !isPlaying && !notifDismissed.current) {
      const t = setTimeout(() => setNotifVisible(true), 1000)
      return () => clearTimeout(t)
    }
  }, [showNotification, isVisible, isPlaying])
  useEffect(() => { if (notifVisible) { const t = setTimeout(() => { setNotifVisible(false); notifDismissed.current = true }, 4000); return () => clearTimeout(t) } }, [notifVisible])
  useEffect(() => { if (isPlaying && notifVisible) { setNotifVisible(false); notifDismissed.current = true } }, [isPlaying, notifVisible])

  useEffect(() => {
    if (shouldAutoPlay && !hasAutoPlayed.current && audioRef.current) {
      hasAutoPlayed.current = true
      const saved = localStorage.getItem('musicEnabled')
      if (saved === 'false') return
      setTimeout(() => { audioRef.current?.play().then(() => setIsPlaying(true)).catch(() => {}) }, 100)
    }
  }, [shouldAutoPlay, audioRef])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const onPlay = () => setIsPlaying(true)
    const onPause = () => setIsPlaying(false)
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    return () => { audio.removeEventListener('play', onPlay); audio.removeEventListener('pause', onPause) }
  }, [audioRef])

  const toggle = () => {
    if (!audioRef.current) return
    if (audioRef.current.paused) {
      audioRef.current.play().then(() => { setIsPlaying(true); localStorage.setItem('musicEnabled', 'true') }).catch(console.error)
    } else {
      audioRef.current.pause(); setIsPlaying(false); localStorage.setItem('musicEnabled', 'false')
    }
  }

  if (!isVisible) return null
  return (
    <div className="fixed top-4 right-4 z-50">
      {notifVisible && !isPlaying && (
        <div className="absolute right-12 top-1 whitespace-nowrap rounded-full shadow-lg"
          style={{ animation: 'fadeInUp 0.3s ease-out', background: 'rgba(255,255,255,0.97)', padding: '8px 16px', border: '1px solid rgba(0,0,0,0.08)' }}>
          <span style={{ fontSize: '12px', color: '#555', letterSpacing: '0.02em' }}>🎵 {notificationText || '배경음악이 준비되어 있어요'}</span>
        </div>
      )}
      {showNotification && !isPlaying && !notifDismissed.current && (
        <span className="absolute inset-0 rounded-full animate-ping" style={{ background: 'rgba(0,0,0,0.1)' }} />
      )}
      <button onClick={toggle} className="relative w-9 h-9 rounded-full flex items-center justify-center transition-all hover:scale-110"
        style={{ background: `${tc.sectionBg}F2`, border: `1px solid ${tc.divider}40`, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
        {isPlaying ? (
          <svg className="w-4 h-4" style={{ color: tc.text }} viewBox="0 0 24 24" fill="currentColor"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" /></svg>
        ) : (
          <svg className="w-4 h-4" style={{ color: tc.gray }} viewBox="0 0 24 24" fill="currentColor"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z" /></svg>
        )}
      </button>
    </div>
  )
}

// ===== Vinyl Record Cover =====
function VinylRecordCover({ invitation, fonts, tc, onEnter, colorTheme }: {
  invitation: any; fonts: FontConfig; tc: ColorConfig; onEnter: () => void; colorTheme?: string
}) {
  const dt = (text: string) => fonts.isScript ? text.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') : text
  const [phase, setPhase] = useState(0)
  const [isSpinning, setIsSpinning] = useState(true)
  const isLightCover = colorTheme === 'record-rose' || colorTheme === 'record-peach' || colorTheme === 'record-lilac'
  const coverBaseBg = colorTheme === 'record-rose' ? '#FDEFEC' : colorTheme === 'record-peach' ? '#ECF4F7' : colorTheme === 'record-lilac' ? '#F0ECED' : ''
  const coverImage = extractImageUrl(invitation.media?.coverImage) || '/images/our-cover.png'
  const coverSettings = invitation.media?.coverImageSettings || {}

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 300),
      setTimeout(() => setPhase(2), 1200),
      setTimeout(() => setPhase(3), 2000),
    ]
    return () => timers.forEach(clearTimeout)
  }, [])

  const w = invitation.wedding
  const weddingDate = w?.date ? parseDateOnly(w.date) : new Date()
  const dateStr = `${String(weddingDate.getFullYear()).slice(2)}.${String(weddingDate.getMonth() + 1).padStart(2, '0')}.${String(weddingDate.getDate()).padStart(2, '0')}`
  const groomName = invitation.groom?.name || '신랑'
  const brideName = invitation.bride?.name || '신부'
  // 인트로(커버) 글자 색상 커스텀 — 지정 시 커버 배경 위 텍스트에 적용
  const coverTextColor = (invitation as any)?.coverTextColor as string | undefined
  // 인트로(커버) 배경색 커스텀 — 포인트 컬러와 독립. 지정 시 커버 배경으로 사용
  const coverBgColor = (invitation as any)?.coverBgColor as string | undefined

  return (
    <div className="relative w-full min-h-screen flex flex-col items-center justify-center overflow-hidden"
      style={{ background: coverBgColor
        ? coverBgColor
        : (isLightCover
          ? `radial-gradient(ellipse 140% 70% at 50% 40%, ${tc.primary}30 0%, ${tc.primary}12 35%, transparent 65%), ${coverBaseBg}`
          : `linear-gradient(180deg, ${tc.primary} 0%, ${tc.accent} 100%)`)
      }}>

      {/* 인트로 배경 종이 질감(그레인) */}
      <div className="absolute inset-0" style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
        backgroundSize: '180px 180px',
        opacity: isLightCover ? 0.22 : 0.32,
        mixBlendMode: isLightCover ? 'multiply' : 'soft-light',
      } as React.CSSProperties} />
      {/* /texture */}

      {/* Top area - label style */}
      <div className="relative z-10 text-center mb-8" style={{
        opacity: phase >= 2 ? 1 : 0, transform: phase >= 2 ? 'translateY(0)' : 'translateY(-10px)',
        transition: 'all 0.8s ease',
      }}>
        <div style={{ fontFamily: fonts.display, fontSize: '8px', letterSpacing: '5px', color: coverTextColor ? `${coverTextColor}99` : (isLightCover ? `${tc.primary}90` : 'rgba(255,255,255,0.5)') }}>
          A LOVE RECORD
        </div>
      </div>

      {/* Vinyl Record */}
      <div className="relative z-10" style={{
        opacity: phase >= 1 ? 1 : 0,
        transform: phase >= 1 ? 'scale(1)' : 'scale(0.8)',
        transition: 'all 1s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
      }}>
        <div className="vinyl-record-wrapper" onClick={() => setIsSpinning(!isSpinning)}>
          <div className={`vinyl-disc ${isSpinning ? 'vinyl-spinning' : 'vinyl-paused'}`}>
            <div className="vinyl-photo-bg">
              <CroppedImageDiv src={coverImage} crop={coverSettings} className="w-full h-full" />
            </div>
            <div className="vinyl-grooves" />
            <div className="vinyl-label" style={{ background: coverBgColor ? coverBgColor : (isLightCover ? coverBaseBg : `linear-gradient(135deg, ${tc.primary}, ${tc.accent})`) }} />
          </div>
          <div className="vinyl-play-hint" style={{
            opacity: phase >= 3 ? 1 : 0, transition: 'opacity 0.5s ease',
          }}>
            <span style={{ fontFamily: fonts.display, fontSize: '7px', letterSpacing: '2px', color: 'rgba(255,255,255,0.4)' }}>
              {isSpinning ? dt('TAP TO PAUSE') : dt('TAP TO PLAY')}
            </span>
          </div>
        </div>
      </div>

      {/* Title & Info */}
      <div className="relative z-10 text-center mt-10 px-6" style={{
        opacity: phase >= 2 ? 1 : 0,
        transform: phase >= 2 ? 'translateY(0)' : 'translateY(20px)',
        transition: 'all 1s ease 0.3s',
      }}>
        <h1 style={{
          fontFamily: fonts.display, fontSize: '18px', fontWeight: 300, letterSpacing: '5px',
          color: coverTextColor || (isLightCover ? tc.text : '#FFFFFF'), marginBottom: '12px', lineHeight: 1.6,
        }}>
          {invitation.design?.coverTitle || 'Our Love, Our Song'}
        </h1>
        <div style={{ width: '30px', height: '1px', background: coverTextColor ? `${coverTextColor}4D` : (isLightCover ? `${tc.primary}50` : 'rgba(255,255,255,0.3)'), margin: '0 auto 12px' }} />
        <p style={{ fontFamily: fonts.displayKr, fontSize: '12px', letterSpacing: '2px', color: coverTextColor ? `${coverTextColor}CC` : (isLightCover ? `${tc.text}B0` : 'rgba(255,255,255,0.7)') }}>
          {groomName} & {brideName}
        </p>
        {invitation.wedding?.showDate !== false && (
        <p style={{ fontFamily: fonts.display, fontSize: '10px', letterSpacing: '2px', color: coverTextColor ? `${coverTextColor}99` : (isLightCover ? `${tc.text}80` : 'rgba(255,255,255,0.5)'), marginTop: '6px' }}>
          {dateStr}
        </p>
        )}
        {invitation.wedding?.showVenue !== false && invitation.wedding?.venue?.name && (
          <p style={{ fontFamily: fonts.body, fontSize: '10px', color: coverTextColor ? `${coverTextColor}80` : (isLightCover ? `${tc.text}60` : 'rgba(255,255,255,0.4)'), marginTop: '4px' }}>
            {invitation.wedding.venue.name}
          </p>
        )}
      </div>

      {/* Enter button */}
      <div className="relative z-10 mt-12" style={{
        opacity: phase >= 3 ? 1 : 0, transition: 'opacity 1s ease 0.5s',
      }}>
        <button onClick={onEnter} className="transition-all duration-300 hover:scale-105 active:scale-95"
          style={{
            fontFamily: fonts.display, fontSize: '10px', letterSpacing: '5px',
            color: (coverTextColor && !isLightCover) ? coverTextColor : '#FFFFFF',
            background: isLightCover ? tc.primary : 'transparent',
            border: isLightCover ? 'none' : `1px solid ${coverTextColor ? `${coverTextColor}4D` : 'rgba(255,255,255,0.3)'}`,
            padding: '12px 40px', cursor: 'pointer',
            borderRadius: '30px',
          }}>
          PLAY ALBUM
        </button>
      </div>
    </div>
  )
}

// ===== Record Header (Sticky) with Equalizer =====
function RecordHeader({ invitation, fonts, tc, currentTrack, progress, isCrossfade }: {
  invitation: any; fonts: FontConfig; tc: ColorConfig; currentTrack: number; progress: number; isCrossfade?: boolean
}) {
  const dt = (text: string) => fonts.isScript ? text.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') : text
  const trackNames = ['THE BEGINNING', 'THE COUPLE', 'OUR JOURNEY', 'GALLERY', 'THE WEDDING DAY', 'INFORMATION', 'THANK YOU']
  const trackName = trackNames[Math.min(currentTrack - 1, trackNames.length - 1)] || ''
  const trackNum = currentTrack <= 5 ? String(currentTrack).padStart(2, '0') : currentTrack === 6 ? 'INFO' : 'EP'

  if (isCrossfade) {
    // Crossfade mode: compact header, no progress bar (progress in mini player)
    return (
      <div className="sticky top-0 z-40" style={{ backgroundColor: `${tc.background}F7` }}>
        <div className="px-5 py-3 flex items-center justify-center gap-3">
          <div className="equalizer-container flex items-end gap-[2px]" style={{ height: '14px' }}>
            <div className="equalizer-bar" style={{ width: '2px', background: tc.primary, animationDelay: '0s' }} />
            <div className="equalizer-bar" style={{ width: '2px', background: tc.primary, animationDelay: '0.2s' }} />
            <div className="equalizer-bar" style={{ width: '2px', background: tc.primary, animationDelay: '0.4s' }} />
          </div>
          <div style={{ fontFamily: fonts.display, fontSize: '11px', fontWeight: 500, letterSpacing: '3px', color: tc.primary }}>
            {invitation.groom?.name || ''} & {invitation.bride?.name || ''}
          </div>
          <div className="equalizer-container flex items-end gap-[2px]" style={{ height: '14px' }}>
            <div className="equalizer-bar" style={{ width: '2px', background: tc.primary, animationDelay: '0.3s' }} />
            <div className="equalizer-bar" style={{ width: '2px', background: tc.primary, animationDelay: '0.1s' }} />
            <div className="equalizer-bar" style={{ width: '2px', background: tc.primary, animationDelay: '0.5s' }} />
          </div>
        </div>
      </div>
    )
  }

  // Scroll mode: original header with progress bar
  return (
    <div className="sticky top-0 z-40" style={{ backgroundColor: `${tc.background}F7` }}>
      <div className="px-5 py-3 flex items-center justify-center gap-3">
        {/* 3-bar equalizer */}
        <div className="equalizer-container flex items-end gap-[2px]" style={{ height: '14px' }}>
          <div className="equalizer-bar" style={{ width: '2px', background: tc.primary, animationDelay: '0s' }} />
          <div className="equalizer-bar" style={{ width: '2px', background: tc.primary, animationDelay: '0.2s' }} />
          <div className="equalizer-bar" style={{ width: '2px', background: tc.primary, animationDelay: '0.4s' }} />
        </div>
        <div style={{ fontFamily: fonts.display, fontSize: '11px', fontWeight: 500, letterSpacing: '3px', color: tc.primary }}>
          {invitation.groom?.name || ''} & {invitation.bride?.name || ''}
        </div>
        <span style={{ fontFamily: fonts.display, fontSize: '8px', letterSpacing: '3px', color: tc.primary }}>
          {dt('TRACK')} {trackNum}
        </span>
      </div>
      {/* Progress bar */}
      <div style={{ height: '2px', background: tc.divider, position: 'relative' }}>
        <div className="mini-player-seekbar" style={{
          height: '100%', background: tc.primary, width: `${progress * 100}%`,
        }} />
      </div>
    </div>
  )
}

// ===== Waveform Divider (animated) =====
function WaveformDivider({ tc }: { tc: ColorConfig }) {
  const isPreview = useContext(PreviewModeContext)
  const ref = useRef<HTMLDivElement>(null)
  const [isVisible, setIsVisible] = useState(isPreview)
  const [isPulsing, setIsPulsing] = useState(isPreview)
  const onScreen = useOnScreen(ref)
  useEffect(() => {
    if (isPreview) { setIsVisible(true); setIsPulsing(true); return }
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setIsVisible(true) }, { threshold: 0.15 })
    observer.observe(el)
    return () => observer.disconnect()
  }, [isPreview])
  useEffect(() => {
    if (!isVisible || isPreview) return
    const timer = setTimeout(() => setIsPulsing(true), 1200)
    return () => clearTimeout(timer)
  }, [isVisible, isPreview])
  return (
    <div ref={ref} className="flex items-center justify-center py-6 px-10">
      <div style={{ width: '100%', height: '20px', display: 'flex', alignItems: 'center', gap: '2px', justifyContent: 'center' }}>
        {Array.from({ length: 40 }).map((_, i) => {
          // 소수점 둘째 자리까지 — 긴 소수는 서버 · 화면 표기가 달라 경고가 남
          const h = Math.round((Math.sin((i / 40) * Math.PI * 3) * 8 + 4) * 100) / 100
          return (
            <div key={i} style={{
              width: '2px', height: `${h}px`, background: tc.primary, borderRadius: '1px',
              transformOrigin: 'bottom',
              opacity: isVisible ? 0.65 : 0,
              transform: isVisible ? 'scaleY(1)' : 'scaleY(0)',
              transition: `opacity 0.4s ease ${i * 35}ms, transform 0.7s cubic-bezier(0.34, 1.56, 0.64, 1) ${i * 35}ms`,
              ...(isPulsing && !isPreview ? { animation: `eqPulse 0.8s ease-in-out infinite alternate`, animationDelay: `${(i % 5) * 100}ms`, animationPlayState: onScreen ? 'running' : 'paused' } : {}),
            }} />
          )
        })}
      </div>
    </div>
  )
}

// ===== Section Divider =====
function SectionDivider({ type, tc, fonts }: {
  type: 'notes' | 'sideA' | 'sideB' | 'waveform' | 'line'; tc: ColorConfig; fonts: FontConfig
}) {
  const dt = (text: string) => fonts.isScript ? text.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') : text
  if (type === 'notes') {
    return (
      <div className="flex items-center justify-center py-6" style={{ color: `${tc.primary}60` }}>
        <span style={{ fontFamily: fonts.display, fontSize: '12px', letterSpacing: '8px' }}>
          &#9834; &#9835; &#9834; &#9835; &#9834;
        </span>
      </div>
    )
  }

  if (type === 'sideA') {
    return (
      <div className="flex items-center justify-center py-8 gap-4">
        <div style={{ flex: 1, maxWidth: '60px', height: '1px', background: tc.divider }} />
        <span style={{ fontFamily: fonts.display, fontSize: '8px', letterSpacing: '4px', color: tc.gray, opacity: 0.6 }}>
          {dt('SIDE A')}
        </span>
        <div style={{ flex: 1, maxWidth: '60px', height: '1px', background: tc.divider }} />
      </div>
    )
  }

  if (type === 'sideB') {
    return (
      <div className="flex items-center justify-center py-8 gap-4">
        <div style={{ flex: 1, maxWidth: '60px', height: '1px', background: tc.divider }} />
        <span style={{ fontFamily: fonts.display, fontSize: '8px', letterSpacing: '4px', color: tc.gray, opacity: 0.6 }}>
          {dt('SIDE B')}
        </span>
        <div style={{ flex: 1, maxWidth: '60px', height: '1px', background: tc.divider }} />
      </div>
    )
  }

  if (type === 'waveform') {
    return <WaveformDivider tc={tc} />
  }

  // line
  return (
    <div className="py-4 px-10">
      <div style={{ height: '1px', background: `${tc.divider}60` }} />
    </div>
  )
}

// ===== TRACK 01: The Beginning (Lyric Sheet Style) =====
function TrackGreeting({ invitation, fonts, tc, trackRef }: {
  invitation: any; fonts: FontConfig; tc: ColorConfig; trackRef: (el: HTMLDivElement | null) => void
}) {
  const dt = (text: string) => fonts.isScript ? text.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') : text
  const { ref, isVisible } = useScrollReveal()
  const greeting = invitation.content?.greeting || ''
  const lines = greeting.split('\n')

  return (
    <div ref={(el) => { (ref as any).current = el; trackRef(el) }} className="px-5 py-10" style={{ position: 'relative' }}>
      {/* Staff lines background */}
      <div className="absolute inset-0 pointer-events-none record-track-label" style={{ opacity: 0.04 }}>
        {[0, 1, 2, 3, 4].map(i => (
          <div key={i} style={{
            position: 'absolute', left: '20px', right: '20px',
            top: `${20 + i * 15}%`, height: '1px', background: tc.text,
          }} />
        ))}
      </div>

      {/* Track label */}
      <div className="mb-6 record-track-label">
        <span style={{ fontFamily: fonts.display, fontSize: '8px', letterSpacing: '4px', color: tc.primary, opacity: 0.7 }}>
          {dt('TRACK')} 01
        </span>
        <span style={{ fontFamily: fonts.display, fontSize: '8px', letterSpacing: '2px', color: tc.gray, marginLeft: '12px', opacity: 0.5 }}>
          {TRACK_CONFIG['01'].duration}
        </span>
      </div>

      {/* Greeting image (only when showGreetingImage is on) */}
      {(() => {
        if (!invitation.media?.showGreetingImage) return null
        const greetingSrc = extractImageUrl(invitation.media?.greetingImage)
        if (!greetingSrc) return null
        const imgCrop = invitation.media?.greetingImageSettings || {}
        return (
        <div className="mb-8" style={{
          width: '100%', aspectRatio: '1/1', borderRadius: '8px', overflow: 'hidden',
          boxShadow: '0 4px 20px rgba(0,0,0,0.10)',
          opacity: isVisible ? 1 : 0,
          transform: isVisible ? 'scale(1)' : 'scale(1.05)',
          transition: 'opacity 0.8s ease, transform 0.8s ease',
          position: 'relative',
        }}>
          <CroppedImageDiv
            src={greetingSrc}
            crop={imgCrop}
            className="w-full h-full"
            style={{ filter: 'sepia(0.15) saturate(0.85) contrast(1.08) brightness(1.03)' }}
          />
          {/* Warm vintage color overlay */}
          <div style={{
            position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 1,
            background: 'linear-gradient(180deg, rgba(180,140,100,0.12) 0%, rgba(120,90,60,0.08) 100%)',
            mixBlendMode: 'multiply',
          }} />
        </div>
        )
      })()}

      {/* Lyric sheet content */}
      <div style={{
        paddingLeft: '23px',
        textAlign: 'left',
        position: 'relative',
      }}>
        {/* Animated left bar */}
        <div style={{
          position: 'absolute', left: 0, top: 0, bottom: 0, width: '3px',
          background: `${tc.primary}40`,
          transformOrigin: 'top',
          transform: isVisible ? 'scaleY(1)' : 'scaleY(0)',
          transition: 'transform 1.8s cubic-bezier(0.4, 0, 0.2, 1) 0.3s',
        }} />
        {(() => {
          let lineIdx = 0
          return lines.map((line: string, i: number) => {
            if (line.trim().length === 0) return <div key={i} style={{ height: '12px' }} />
            const currentIdx = lineIdx++
            return (
              <p key={i} style={{
                fontFamily: fonts.body, fontSize: '13px', lineHeight: 2.4,
                color: isVisible ? tc.text : tc.divider,
                transition: `color 0.9s ease ${0.3 + currentIdx * 0.6}s`,
              }}>
                {line}
              </p>
            )
          })
        })()}
      </div>

      {/* Quote */}
      {invitation.content?.quote?.text && (
        <div style={{
          textAlign: 'center', marginTop: '24px', padding: '20px',
          background: `${tc.sectionBg}80`, borderRadius: '0',
          borderTop: `1px solid ${tc.divider}60`,
          borderBottom: `1px solid ${tc.divider}60`,
          opacity: isVisible ? 1 : 0,
          transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
          transition: 'all 0.8s ease 0.5s',
        }}>
          <p style={{ fontFamily: fonts.display, fontSize: '11px', fontStyle: 'italic', lineHeight: 1.8, color: tc.accent }}>
            &ldquo;{invitation.content.quote.text}&rdquo;
          </p>
          {invitation.content.quote.author && (
            <p style={{ fontFamily: fonts.display, fontSize: '9px', color: tc.gray, marginTop: '6px', letterSpacing: '2px' }}>
              &mdash; {invitation.content.quote.author}
            </p>
          )}
        </div>
      )}

      {/* Waveform divider at bottom */}
      <div className="mt-8 flex items-center gap-[1.5px] justify-center record-track-label" style={{ opacity: 0.15 }}>
        {Array.from({ length: 60 }).map((_, i) => {
          // 소수점 둘째 자리까지 — 긴 소수는 서버 · 화면 표기가 달라 경고가 남
          const h = Math.round((Math.sin((i / 60) * Math.PI * 4) * 6 + 3) * 100) / 100
          return <div key={i} style={{ width: '1.5px', height: `${h}px`, background: tc.primary, borderRadius: '1px' }} />
        })}
      </div>
    </div>
  )
}

// ===== TRACK 02: The Couple (Mini Vinyl Portrait) =====
function TrackCouple({ invitation, fonts, tc, trackRef, bgOverride, trackNumber }: {
  invitation: any; fonts: FontConfig; tc: ColorConfig; trackRef: (el: HTMLDivElement | null) => void; bgOverride?: string; trackNumber?: number
}) {
  const dt = (text: string) => fonts.isScript ? text.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') : text
  const { ref, isVisible } = useScrollReveal({ rootMargin: '0px 0px -55% 0px' })
  const groomProfile = invitation.groom?.profile
  const brideProfile = invitation.bride?.profile
  const groomImage = extractImageUrl(groomProfile?.images?.[0])
  const brideImage = extractImageUrl(brideProfile?.images?.[0])
  const groomImgSettings = groomProfile?.imageSettings?.[0] || {}
  const brideImgSettings = brideProfile?.imageSettings?.[0] || {}
  const groomName = invitation.groom?.name || ''
  const brideName = invitation.bride?.name || ''

  const isPortrait = invitation.profileFrameShape === 'portrait'
  const isLp = invitation.profileFrameShape === 'lp'

  // LP: 정사각 재킷 사진 + 뒤에서 옆으로 빠져나오는 레코드 (신랑 SIDE A · 신부 SIDE B, 지그재그)
  const lpRow = (side: 'A' | 'B', image: string, imgSettings: any, name: string, tag: string | undefined, delay: number) => {
    const rev = side === 'B'
    return (
      <div style={{ display: 'flex', flexDirection: rev ? 'row-reverse' : 'row', alignItems: 'center', marginBottom: rev ? 0 : '34px' }}>
        <div style={{ position: 'relative', width: '48%', aspectRatio: '1', flex: 'none' }}>
          {/* 레코드: 처음엔 재킷 뒤에 숨어 있다가 옆으로 빠져나옴 */}
          <div style={{
            position: 'absolute', top: '5%', width: '90%', height: '90%', left: rev ? '-27%' : '37%', borderRadius: '50%',
            background: 'repeating-radial-gradient(circle, #1b1b1b 0 2px, #262626 2px 3px)', boxShadow: '0 4px 14px rgba(0,0,0,0.18)',
            opacity: isVisible ? 1 : 0,
            transform: isVisible ? 'translateX(0) rotate(0deg)' : `translateX(${rev ? '41%' : '-41%'}) rotate(${rev ? '120deg' : '-120deg'})`,
            transition: `transform 1.2s cubic-bezier(0.22, 1, 0.36, 1) ${delay + 0.5}s, opacity 0.3s ease ${delay + 0.5}s`,
          }}>
            <div style={{ position: 'absolute', inset: '33%', borderRadius: '50%', background: tc.primary }} />
            <div style={{ position: 'absolute', inset: '48%', borderRadius: '50%', background: '#1b1b1b' }} />
          </div>
          {/* 재킷 사진 */}
          <div style={{
            position: 'absolute', inset: 0, borderRadius: '3px', overflow: 'hidden', boxShadow: '0 6px 18px rgba(0,0,0,0.14)',
            opacity: isVisible ? 1 : 0,
            transform: isVisible ? 'translateX(0)' : `translateX(${rev ? '40px' : '-40px'})`,
            transition: `opacity 0.8s ease ${delay}s, transform 1s cubic-bezier(0.22, 1, 0.36, 1) ${delay}s`,
          }}>
            {image ? (
              <CroppedImageDiv src={image} crop={imgSettings} className="w-full h-full" />
            ) : (
              <div className="w-full h-full flex items-center justify-center" style={{ background: tc.sectionBg, border: `1px solid ${tc.divider}` }}>
                <span style={{ fontFamily: fonts.display, fontSize: '24px', color: tc.primary, opacity: 0.3 }}>{rev ? '\u266B' : '\u266A'}</span>
              </div>
            )}
          </div>
        </div>
        <div style={{
          flex: 1, minWidth: 0, [rev ? 'paddingRight' : 'paddingLeft']: 'calc(13% + 14px)', textAlign: rev ? 'right' : 'left',
          opacity: isVisible ? 1 : 0, transform: isVisible ? 'translateY(0)' : 'translateY(10px)',
          transition: `opacity 0.6s ease ${delay + 0.9}s, transform 0.6s ease ${delay + 0.9}s`,
        }}>
          <div style={{ fontFamily: fonts.display, fontSize: '8px', letterSpacing: '3px', color: tc.primary }}>{dt(`SIDE ${side}`)}</div>
          <p style={{ fontFamily: fonts.displayKr, fontSize: '14px', fontWeight: 500, letterSpacing: '2px', color: tc.text, marginTop: '8px' }}>{name}</p>
          {tag && (
            <p style={{ fontFamily: fonts.body, fontSize: '10px', color: tc.gray, marginTop: '4px', lineHeight: 1.5, whiteSpace: 'pre-line', wordBreak: 'keep-all' }}>{tag}</p>
          )}
        </div>
      </div>
    )
  }

  return (
    <div ref={(el) => { (ref as any).current = el; trackRef(el) }} className="px-5 py-10" style={{ backgroundColor: bgOverride || 'transparent' }}>
      {/* Track label */}
      <div className="mb-6 text-center record-track-label">
        <span style={{ fontFamily: fonts.display, fontSize: '8px', letterSpacing: '4px', color: tc.primary, opacity: 0.7 }}>
          {dt('TRACK')} {String(trackNumber || 2).padStart(2, '0')}
        </span>
        <span style={{ fontFamily: fonts.display, fontSize: '8px', letterSpacing: '2px', color: tc.gray, marginLeft: '12px', opacity: 0.5 }}>
          {TRACK_CONFIG[String(trackNumber || 2).padStart(2, '0')]?.duration || '2:58'}
        </span>
      </div>

      {isLp ? (
        <div>
          {lpRow('A', groomImage, groomImgSettings, groomName, groomProfile?.tag, 0.1)}
          {lpRow('B', brideImage, brideImgSettings, brideName, brideProfile?.tag, 0.5)}
        </div>
      ) : isPortrait ? (
        /* Portrait: Film-style grid cards */
        <div className="grid grid-cols-2 gap-3 px-2">
          {/* Groom card */}
          <div className="flex flex-col items-center" style={{
            opacity: isVisible ? 1 : 0,
            transform: isVisible ? 'translateX(0) rotate(0deg)' : 'translateX(-80px) rotate(-8deg)',
            transition: 'all 1.0s cubic-bezier(0.34, 1.56, 0.64, 1) 0.15s',
          }}>
            <div style={{ aspectRatio: '3/4', borderRadius: '6px', overflow: 'hidden', width: '100%' }}>
              {groomImage ? (
                <CroppedImageDiv src={groomImage} crop={groomImgSettings} className="w-full h-full" />
              ) : (
                <div className="w-full h-full flex items-center justify-center" style={{ background: tc.sectionBg, border: `1px solid ${tc.divider}`, borderRadius: '6px' }}>
                  <span style={{ fontFamily: fonts.display, fontSize: '24px', color: tc.primary, opacity: 0.3 }}>&#9834;</span>
                </div>
              )}
            </div>
            <div className="text-center mt-3">
              <p style={{ fontFamily: fonts.displayKr, fontSize: '13px', fontWeight: 500, letterSpacing: '2px', color: tc.text }}>
                {groomName}
              </p>
              {groomProfile?.tag && (
                <p style={{ fontFamily: fonts.body, fontSize: '10px', color: tc.gray, marginTop: '4px', lineHeight: 1.5, whiteSpace: 'pre-line' }}>{groomProfile.tag}</p>
              )}
            </div>
          </div>
          {/* Bride card */}
          <div className="flex flex-col items-center" style={{
            opacity: isVisible ? 1 : 0,
            transform: isVisible ? 'translateX(0) rotate(0deg)' : 'translateX(80px) rotate(8deg)',
            transition: 'all 1.0s cubic-bezier(0.34, 1.56, 0.64, 1) 0.4s',
          }}>
            <div style={{ aspectRatio: '3/4', borderRadius: '6px', overflow: 'hidden', width: '100%' }}>
              {brideImage ? (
                <CroppedImageDiv src={brideImage} crop={brideImgSettings} className="w-full h-full" />
              ) : (
                <div className="w-full h-full flex items-center justify-center" style={{ background: tc.sectionBg, border: `1px solid ${tc.divider}`, borderRadius: '6px' }}>
                  <span style={{ fontFamily: fonts.display, fontSize: '24px', color: tc.primary, opacity: 0.3 }}>&#9835;</span>
                </div>
              )}
            </div>
            <div className="text-center mt-3">
              <p style={{ fontFamily: fonts.displayKr, fontSize: '13px', fontWeight: 500, letterSpacing: '2px', color: tc.text }}>
                {brideName}
              </p>
              {brideProfile?.tag && (
                <p style={{ fontFamily: fonts.body, fontSize: '10px', color: tc.gray, marginTop: '4px', lineHeight: 1.5, whiteSpace: 'pre-line' }}>{brideProfile.tag}</p>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Circle: Original vinyl style */
        <div className="flex items-center justify-center gap-6">
          {/* Groom vinyl */}
          <div className="text-center">
            <div className="relative" style={{
              width: '120px', height: '120px', margin: '0 auto 12px',
              opacity: isVisible ? 1 : 0,
              transform: isVisible ? 'rotate(0deg) scale(1)' : 'rotate(-360deg) scale(0.3)',
              transition: 'all 1.6s cubic-bezier(0.34, 1.56, 0.64, 1)',
            }}>
              {groomImage ? (
                <div style={{
                  width: '120px', height: '120px', borderRadius: '50%', overflow: 'hidden',
                  border: `3px solid ${tc.divider}`,
                }}>
                  <CroppedImageDiv src={groomImage} crop={groomImgSettings} className="w-full h-full" />
                </div>
              ) : (
                <div style={{
                  width: '120px', height: '120px', borderRadius: '50%',
                  background: tc.sectionBg, border: `3px solid ${tc.divider}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <span style={{ fontFamily: fonts.display, fontSize: '24px', color: tc.primary, opacity: 0.3 }}>&#9834;</span>
                </div>
              )}
            </div>
            <p style={{
              fontFamily: fonts.displayKr, fontSize: '14px', fontWeight: 500, letterSpacing: '2px', color: tc.text,
              opacity: isVisible ? 1 : 0, transform: isVisible ? 'translateY(0)' : 'translateY(10px)',
              transition: 'all 0.6s ease 0.9s',
            }}>
              {groomName}
            </p>
            {groomProfile?.tag && (
              <p style={{ fontFamily: fonts.body, fontSize: '10px', color: tc.gray, marginTop: '4px', whiteSpace: 'pre-line' }}>{groomProfile.tag}</p>
            )}
          </div>

          {/* & separator with notes */}
          <div className="flex flex-col items-center gap-1" style={{
            opacity: isVisible ? 1 : 0,
            transform: isVisible ? 'scale(1)' : 'scale(0)',
            transition: 'all 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) 0.7s',
          }}>
            <span style={{ fontFamily: fonts.display, fontSize: '10px', color: `${tc.primary}60` }}>&#9834;</span>
            <span style={{ fontFamily: fonts.display, fontSize: '18px', fontWeight: 300, color: tc.primary, letterSpacing: '2px' }}>&</span>
            <span style={{ fontFamily: fonts.display, fontSize: '10px', color: `${tc.primary}60` }}>&#9834;</span>
          </div>

          {/* Bride vinyl */}
          <div className="text-center">
            <div className="relative" style={{
              width: '120px', height: '120px', margin: '0 auto 12px',
              opacity: isVisible ? 1 : 0,
              transform: isVisible ? 'rotate(0deg) scale(1)' : 'rotate(-360deg) scale(0.3)',
              transition: 'all 1.6s cubic-bezier(0.34, 1.56, 0.64, 1) 0.4s',
            }}>
              {brideImage ? (
                <div style={{
                  width: '120px', height: '120px', borderRadius: '50%', overflow: 'hidden',
                  border: `3px solid ${tc.divider}`,
                }}>
                  <CroppedImageDiv src={brideImage} crop={brideImgSettings} className="w-full h-full" />
                </div>
              ) : (
                <div style={{
                  width: '120px', height: '120px', borderRadius: '50%',
                  background: tc.sectionBg, border: `3px solid ${tc.divider}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <span style={{ fontFamily: fonts.display, fontSize: '24px', color: tc.primary, opacity: 0.3 }}>&#9835;</span>
                </div>
              )}
            </div>
            <p style={{
              fontFamily: fonts.displayKr, fontSize: '14px', fontWeight: 500, letterSpacing: '2px', color: tc.text,
              opacity: isVisible ? 1 : 0, transform: isVisible ? 'translateY(0)' : 'translateY(10px)',
              transition: 'all 0.6s ease 1.2s',
            }}>
              {brideName}
            </p>
            {brideProfile?.tag && (
              <p style={{ fontFamily: fonts.body, fontSize: '10px', color: tc.gray, marginTop: '4px', whiteSpace: 'pre-line' }}>{brideProfile.tag}</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ===== TRACK 03: Our Journey (Lyric Book + Staff) =====
function TrackOurJourney({ invitation, fonts, tc, trackRef, bgOverride, trackNumber }: {
  invitation: any; fonts: FontConfig; tc: ColorConfig; trackRef: (el: HTMLDivElement | null) => void; bgOverride?: string; trackNumber?: number
}) {
  const dt = (text: string) => fonts.isScript ? text.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') : text
  const { ref, isVisible } = useScrollReveal()
  const interviews = invitation.content?.interviews || []
  const scrollRef = useRef<HTMLDivElement>(null)
  const [activeIdx, setActiveIdx] = useState(0)
  // 연속 스크롤 위치 (카드 폭 단위) — 커버플로우 강조에 사용
  const [scrollFloat, setScrollFloat] = useState(0)
  const rafRef = useRef<number | null>(null)

  const handleScroll = useCallback(() => {
    if (rafRef.current != null) return
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null
      const el = scrollRef.current
      if (!el) return
      const cards = el.querySelectorAll<HTMLElement>('.record-journey-card')
      if (!cards.length) return
      const c0 = cards[0]
      const c1 = cards[1]
      const step = c1 ? c1.offsetLeft - c0.offsetLeft : el.offsetWidth
      if (!step) return
      // 뷰포트 중앙과 각 카드 중심의 거리로 연속 인덱스 산출 (카드 폭/여백 무관)
      const viewportCenter = el.scrollLeft + el.clientWidth / 2
      const center0 = c0.offsetLeft + c0.offsetWidth / 2
      const raw = (viewportCenter - center0) / step
      setScrollFloat(raw)
      setActiveIdx(Math.max(0, Math.min(Math.round(raw), interviews.length - 1)))
    })
  }, [interviews.length])

  // 카드를 스크롤포트 중앙에 정렬 (peek 캐러셀용)
  const scrollToCard = (idx: number) => {
    const el = scrollRef.current
    const card = el?.querySelectorAll<HTMLElement>('.record-journey-card')[idx]
    if (!el || !card) return
    el.scrollTo({ left: card.offsetLeft + card.offsetWidth / 2 - el.clientWidth / 2, behavior: 'smooth' })
  }

  useEffect(() => () => { if (rafRef.current != null) cancelAnimationFrame(rafRef.current) }, [])

  if (interviews.length === 0) return null

  return (
    <div ref={(el) => { (ref as any).current = el; trackRef(el) }} className="py-10"
      style={{
        backgroundColor: bgOverride || 'transparent',
        opacity: isVisible ? 1 : 0,
        transition: 'opacity 0.5s ease',
      }}>
      {/* Track label */}
      <div className="px-5 mb-6 flex items-center gap-2 record-track-label">
        <span style={{ fontFamily: fonts.display, fontSize: '8px', letterSpacing: '4px', color: tc.primary, opacity: 0.7 }}>
          {dt('TRACK')} {String(trackNumber || 3).padStart(2, '0')}
        </span>
        <span style={{ fontFamily: fonts.display, fontSize: '8px', letterSpacing: '2px', color: tc.gray, opacity: 0.5 }}>
          {TRACK_CONFIG[String(trackNumber || 3).padStart(2, '0')]?.duration || '4:15'}
        </span>
        <span style={{ fontFamily: fonts.display, fontSize: '8px', letterSpacing: '3px', color: tc.primary, marginLeft: 'auto', opacity: 0.4 }}>
          {dt('VERSE')} {activeIdx + 1}
        </span>
      </div>

      {/* Lyric cards - horizontal scroll */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="record-lyric-scroll"
        style={{
          display: 'flex', overflowX: 'auto', scrollSnapType: 'x mandatory',
          scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch',
          padding: 0, position: 'relative',
        }}
      >
        {/* 첫/마지막 카드도 중앙 정렬되도록 양끝 여백 스페이서 */}
        <div aria-hidden style={{ flex: '0 0 8%' }} />
        {interviews.map((item: any, idx: number) => {
          const images = (item.images || []).map(extractImageUrl).filter(Boolean)
          const mainImg = images[0] || ''
          const trackProgress = ((idx + 1) / interviews.length) * 100
          // 커버플로우: 중앙 카드는 풀 스케일/불투명, 양옆은 축소·디밍
          const dist = Math.min(Math.abs(idx - scrollFloat), 1)
          const emph = 1 - dist            // 1(중앙) → 0(양옆)
          const cardScale = 0.9 + emph * 0.1   // 0.9 → 1.0
          const cardOp = 0.4 + emph * 0.6      // 0.4 → 1.0
          return (
            <div key={idx} className="record-journey-card" style={{
              flex: '0 0 84%', scrollSnapAlign: 'center', scrollSnapStop: 'always',
              marginRight: idx < interviews.length - 1 ? '12px' : '0',
              opacity: isVisible ? cardOp : 0,
              transform: isVisible ? `translateY(0) scale(${cardScale})` : 'translateY(40px) scale(0.9)',
              transformOrigin: 'center center',
              willChange: 'transform, opacity',
              transition: 'transform 0.4s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.45s ease',
            }}>
              <div style={{
                background: tc.cardBg, borderRadius: '12px', overflow: 'hidden',
                border: `1px solid ${tc.divider}60`,
                boxShadow: '0 2px 16px rgba(0,0,0,0.04)',
                position: 'relative',
              }}>
                {/* Tape corner decoration */}
                <div className="absolute top-2 left-2 w-6 h-6 opacity-20" style={{
                  background: `linear-gradient(135deg, ${tc.cardAccent}40, transparent)`,
                  borderRadius: '0 0 6px 0',
                }} />
                <div className="absolute top-2 right-2 w-6 h-6 opacity-20" style={{
                  background: `linear-gradient(225deg, ${tc.cardAccent}40, transparent)`,
                  borderRadius: '0 0 0 6px',
                }} />

                {/* Image */}
                {mainImg && (() => {
                  const imgSettings = item.imageSettings?.[0] || {}
                  return (
                    <div style={{ aspectRatio: '16/10', overflow: 'hidden' }}>
                      <CroppedImageDiv src={mainImg} crop={imgSettings} className="w-full h-full" />
                    </div>
                  )
                })()}

                {/* Question & Answer */}
                <div style={{ padding: '16px 18px' }}>
                  {/* Note marker */}
                  <div className="flex items-start gap-2 mb-2">
                    <span style={{ fontFamily: fonts.display, fontSize: '12px', color: `${tc.cardAccent}50`, lineHeight: 1 }}>&#9834;</span>
                    <p style={{ fontFamily: fonts.displayKr, fontSize: '11px', fontWeight: 600, letterSpacing: '1px', color: tc.cardAccent }}>
                      {item.question}
                    </p>
                  </div>
                  <p style={{ fontFamily: fonts.body, fontSize: '12px', lineHeight: 1.9, color: tc.cardText, whiteSpace: 'pre-line' }}>{item.answer}</p>
                </div>

                {/* Individual seekbar per card */}
                <div style={{ padding: '0 18px 12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{ flex: 1, height: '2px', background: tc.divider, borderRadius: '1px', position: 'relative' }}>
                    <div style={{ width: `${trackProgress}%`, height: '100%', background: tc.cardAccent, borderRadius: '1px', transition: 'width 0.3s' }} />
                  </div>
                  <span style={{ fontFamily: fonts.display, fontSize: '7px', color: tc.cardText, opacity: 0.6 }}>
                    {idx + 1}/{interviews.length}
                  </span>
                </div>
              </div>
            </div>
          )
        })}
        <div aria-hidden style={{ flex: '0 0 8%' }} />
      </div>

      {/* Navigation: arrows + dot indicators */}
      {interviews.length > 1 && (
        <div className="flex items-center justify-center gap-3 mt-4 px-5">
          {/* Prev arrow */}
          <button
            onClick={() => scrollToCard(Math.max(0, activeIdx - 1))}
            style={{
              background: 'none', border: 'none', padding: 0, // 동그라미 테두리 없이 화살표만 (사용자: 어색)
              width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: activeIdx === 0 ? 'default' : 'pointer', opacity: activeIdx === 0 ? 0.3 : 0.7,
            }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill={tc.text}><path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>
          </button>

          {/* Dots */}
          {interviews.map((_: any, idx: number) => (
            <button key={idx}
              onClick={() => scrollToCard(idx)}
              style={{
                width: activeIdx === idx ? '18px' : '6px', height: '6px', borderRadius: '3px',
                background: activeIdx === idx ? tc.primary : `${tc.divider}`, border: 'none',
                cursor: 'pointer', transition: 'all 0.3s ease', padding: 0,
              }} />
          ))}

          {/* Next arrow */}
          <button
            onClick={() => scrollToCard(Math.min(interviews.length - 1, activeIdx + 1))}
            style={{
              background: 'none', border: 'none', padding: 0, // 동그라미 테두리 없이 화살표만 (사용자: 어색)
              width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: activeIdx === interviews.length - 1 ? 'default' : 'pointer', opacity: activeIdx === interviews.length - 1 ? 0.3 : 0.7,
            }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill={tc.text}><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>
          </button>
        </div>
      )}
    </div>
  )
}

// ===== CD Booklet Grid (with expand for 5+ images) =====
function CdBookletGrid({ images, invitation, fonts, tc, onOpenLightbox }: {
  images: string[]; invitation: any; fonts: FontConfig; tc: ColorConfig; onOpenLightbox: (idx: number) => void
}) {
  const dt = (text: string) => fonts.isScript ? text.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') : text
  const { ref: gridRef, isVisible: gridVisible } = useScrollReveal()
  const [expanded, setExpanded] = useState(false)
  const showExpand = images.length > 5
  // Show first photo full + 4 grid (=5 total) when collapsed, all when expanded
  const gridImages = showExpand && !expanded ? images.slice(1, 5) : images.slice(1)
  const remainCount = images.length - 5

  return (
    <div ref={gridRef} className="mt-10">
      {/* SIDE B divider */}
      <div className="flex items-center justify-center gap-4 mb-6">
        <div style={{ flex: 1, maxWidth: '60px', height: '1px', background: tc.cardAccent }} />
        <span style={{ fontFamily: fonts.display, fontSize: '8px', letterSpacing: '4px', color: tc.cardAccent, opacity: 0.6 }}>
          CD BOOKLET
        </span>
        <div style={{ flex: 1, maxWidth: '60px', height: '1px', background: tc.cardAccent }} />
      </div>

      {/* First photo full width */}
      <div onClick={() => onOpenLightbox(0)} style={{
        width: '100%', aspectRatio: '16/10', borderRadius: '10px', overflow: 'hidden',
        cursor: 'pointer', marginBottom: '6px',
        border: `1px solid ${tc.divider}30`,
        opacity: 0,
        ...(gridVisible ? { animation: 'rec-photoScale 1s cubic-bezier(0.22,1,0.36,1) 0.2s both' } : {}),
      }}>
        <CroppedImageDiv src={images[0]} crop={invitation.gallery?.imageSettings?.[0] || {}} className="w-full h-full" />
      </div>

      {/* Grid */}
      <div className="grid grid-cols-2 gap-[6px]" style={{ position: 'relative' }}>
        {gridImages.map((img: string, i: number) => {
          const actualIdx = i + 1
          const isLast = showExpand && !expanded && i === gridImages.length - 1
          // 마지막 줄에 혼자 남은 사진 — 첫 사진과 같은 전체 폭 가로(16:10), 에디터에서 정한 가로 범위로
          const lone = !isLast && isLoneLast(i, gridImages.length)
          const st = invitation.gallery?.imageSettings?.[actualIdx] || {}
          return (
            <div key={i} onClick={() => isLast ? setExpanded(true) : onOpenLightbox(actualIdx)} style={{
              aspectRatio: lone ? '16/10' : '1/1', ...(lone ? { gridColumn: '1 / -1' } : null), borderRadius: '10px', overflow: 'hidden',
              cursor: 'pointer',
              border: `1px solid ${tc.divider}30`,
              position: 'relative',
              opacity: 0,
              ...(gridVisible ? { animation: `${actualIdx % 2 === 0 ? 'rec-photoScale' : 'rec-photoScaleAlt'} 1s cubic-bezier(0.22,1,0.36,1) ${0.4 + i * 0.15}s both` } : {}),
            }}>
              <CroppedImageDiv src={img} crop={lone && st.wide ? st.wide : st} className="w-full h-full" />
              {isLast && remainCount > 0 && (
                <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.4)' }}>
                  <span style={{ fontFamily: fonts.display, fontSize: '14px', color: '#fff', letterSpacing: '1px' }}>+{remainCount}</span>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Expand button when collapsed */}
      {showExpand && !expanded && (
        <button onClick={() => setExpanded(true)} style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
          width: '100%', marginTop: '12px', padding: '10px',
          background: 'none', border: `1px solid ${tc.divider}`,
          borderRadius: '8px', cursor: 'pointer',
        }}>
          <span style={{ fontFamily: fonts.display, fontSize: '9px', letterSpacing: '3px', color: tc.gray }}>{dt('VIEW ALL')}</span>
          <svg width="12" height="12" viewBox="0 0 24 24" fill={tc.gray}><path d="M7 10l5 5 5-5z" /></svg>
        </button>
      )}
    </div>
  )
}

// ===== TRACK 04: Gallery (Music Player Style) =====
function TrackGallery({ invitation, fonts, tc, onOpenLightbox, trackRef, bgOverride }: {
  invitation: any; fonts: FontConfig; tc: ColorConfig; onOpenLightbox: (idx: number) => void; trackRef: (el: HTMLDivElement | null) => void; bgOverride?: string
}) {
  const dt = (text: string) => fonts.isScript ? text.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') : text
  const { ref, isVisible } = useScrollReveal()
  const images = (invitation.gallery?.images || []).map(extractImageUrl).filter(Boolean)
  const [currentIdx, setCurrentIdx] = useState(0)
  const [displayIdx, setDisplayIdx] = useState(0)
  const [transitioning, setTransitioning] = useState(false)
  const autoPlayRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const pauseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const galleryOnScreen = useOnScreen(ref)
  const galleryOnScreenRef = useRef(true)
  galleryOnScreenRef.current = galleryOnScreen

  const changeImage = (newIdx: number) => {
    if (newIdx === currentIdx || transitioning) return
    setTransitioning(true)
    setCurrentIdx(newIdx)
    // After fade-out, swap and fade-in
    setTimeout(() => { setDisplayIdx(newIdx); setTransitioning(false) }, 250)
  }
  const goNext = () => changeImage((currentIdx + 1) % images.length)
  const goPrev = () => changeImage((currentIdx - 1 + images.length) % images.length)

  // Auto-slide: 4초 간격 자동 전환, 수동 조작 시 5초 일시정지
  const startAutoPlay = () => {
    if (autoPlayRef.current) clearInterval(autoPlayRef.current)
    autoPlayRef.current = setInterval(() => {
      if (!galleryOnScreenRef.current) return
      setCurrentIdx(prev => {
        const next = (prev + 1) % images.length
        setTransitioning(true)
        setTimeout(() => { setDisplayIdx(next); setTransitioning(false) }, 250)
        return next
      })
    }, 4000)
  }
  const pauseAutoPlay = () => {
    if (autoPlayRef.current) { clearInterval(autoPlayRef.current); autoPlayRef.current = null }
    if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current)
    pauseTimerRef.current = setTimeout(() => startAutoPlay(), 5000)
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (isVisible && images.length > 1) startAutoPlay()
    return () => {
      if (autoPlayRef.current) clearInterval(autoPlayRef.current)
      if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current)
    }
  }, [isVisible, images.length])

  if (images.length === 0) return null

  const handleManualNav = (fn: () => void) => {
    pauseAutoPlay()
    fn()
  }
  const progressPct = ((currentIdx + 1) / images.length) * 100

  return (
    <div ref={(el) => { (ref as any).current = el; trackRef(el) }} className="py-10"
      style={{
        background: tc.cardBg,
      }}>
      <div className="px-5" style={{
        opacity: isVisible ? 1 : 0,
        transition: 'opacity 0.5s ease',
      }}>
        {/* Large album art photo */}
        <div onClick={() => onOpenLightbox(currentIdx)} style={{
          width: '100%', aspectRatio: '3/4', borderRadius: '16px', overflow: 'hidden',
          cursor: 'pointer',
          boxShadow: isVisible ? '0 8px 40px rgba(0,0,0,0.15)' : '0 2px 10px rgba(0,0,0,0.06)',
          transition: 'box-shadow 1s ease 0.7s',
          position: 'relative',
        }}>
          <div
            className="w-full h-full"
            style={{
              backgroundImage: `url(${images[displayIdx]})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              opacity: transitioning ? 0 : 1,
              transform: transitioning ? 'scale(1.05)' : 'scale(1)',
              transition: 'opacity 0.3s ease, transform 0.5s ease',
            }}
          />
          {/* Sleeve cover - slides up to reveal */}
          <div style={{
            position: 'absolute', inset: 0, background: tc.sectionBg, zIndex: 2,
            transform: isVisible ? 'translateY(-102%)' : 'translateY(0)',
            transition: 'transform 1.3s cubic-bezier(0.22, 1, 0.36, 1) 0.3s',
          }} />
          {/* Subtle gradient overlay at bottom */}
          <div className="absolute inset-x-0 bottom-0 h-16" style={{
            background: 'linear-gradient(transparent, rgba(0,0,0,0.08))',
          }} />
        </div>

        {/* Track info */}
        <div className="mt-5 flex items-center justify-between record-track-label" style={{
          opacity: isVisible ? 1 : 0, transform: isVisible ? 'translateY(0)' : 'translateY(15px)',
          transition: 'all 0.8s ease 1.3s',
        }}>
          <span style={{ fontFamily: fonts.display, fontSize: '9px', letterSpacing: '3px', color: tc.cardAccent, opacity: 0.7 }}>
            {dt('TRACK')} {currentIdx + 1} / {images.length}
          </span>
          <span style={{ fontFamily: fonts.display, fontSize: '8px', letterSpacing: '2px', color: tc.gray, opacity: 0.5 }}>
            {dt('GALLERY')}
          </span>
        </div>

        {/* Seekbar */}
        <div className="mt-3" style={{ position: 'relative' }}>
          <div style={{ height: '3px', background: `${tc.divider}80`, borderRadius: '2px', position: 'relative' }}>
            <div style={{
              height: '100%', background: tc.cardAccent, borderRadius: '2px',
              width: `${progressPct}%`, transition: 'width 0.4s ease',
            }} />
            {/* Seekbar thumb */}
            <div style={{
              position: 'absolute', top: '50%', left: `${progressPct}%`,
              transform: 'translate(-50%, -50%)',
              width: '10px', height: '10px', borderRadius: '50%',
              background: tc.cardAccent, boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
              transition: 'left 0.4s ease',
            }} />
          </div>
        </div>

        {/* Playback controls */}
        <div className="flex items-center justify-center gap-10 mt-6 mb-2" style={{
          opacity: isVisible ? 1 : 0, transform: isVisible ? 'translateY(0)' : 'translateY(15px)',
          transition: 'all 0.8s ease 1.5s',
        }}>
          {/* Previous */}
          <button onClick={() => handleManualNav(goPrev)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '8px' }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill={tc.cardText} style={{ opacity: 0.5 }}>
              <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
            </svg>
          </button>

          {/* Play/Pause (shows as pause = currently viewing) */}
          <button onClick={() => onOpenLightbox(currentIdx)} style={{
            background: tc.cardAccent, border: 'none', cursor: 'pointer',
            width: '56px', height: '56px', borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: `0 4px 16px ${tc.cardAccent}40`,
            transition: 'transform 0.2s',
          }}
            className="hover:scale-105 active:scale-95"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="#FFFFFF">
              <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
            </svg>
          </button>

          {/* Next */}
          <button onClick={() => handleManualNav(goNext)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '8px' }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill={tc.cardText} style={{ opacity: 0.5 }}>
              <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
            </svg>
          </button>
        </div>

        {/* CD BOOKLET grid - separate section */}
        {images.length > 1 && (
          <CdBookletGrid images={images} invitation={invitation} fonts={fonts} tc={tc} onOpenLightbox={onOpenLightbox} />
        )}
      </div>
    </div>
  )
}

// ===== YouTube Video Section =====
function RecordVideoSection({ invitation, fonts, tc, bgOverride, onPlay, onStop }: { invitation: any; fonts: FontConfig; tc: ColorConfig; bgOverride?: string; onPlay?: () => void; onStop?: () => void }) {
  const youtube = invitation.youtube
  if (!youtube?.enabled || !youtube?.url) return null

  const match = youtube.url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|youtube\.com\/live\/)([a-zA-Z0-9_-]+)/)
  const videoId = match?.[1]
  if (!videoId) return null

  return (
    <div className="py-8 px-5" style={{ backgroundColor: bgOverride || 'transparent' }}>
      {youtube.title && (
        <p className="text-center mb-3" style={{ fontFamily: fonts.display, fontSize: '10px', letterSpacing: '3px', color: tc.gray }}>{fonts.isScript ? youtube.title : youtube.title.toUpperCase()}</p>
      )}
      <div style={{ borderRadius: '8px', overflow: 'hidden' }}>
        <YouTubeLite videoId={videoId} onPlay={onPlay} onStop={onStop} />
      </div>
    </div>
  )
}

// ===== TRACK 05: The Wedding Day (Concert Ticket Style) =====
function TrackWeddingDay({ invitation, fonts, tc, trackRef, bgOverride, trackNumber }: {
  invitation: any; fonts: FontConfig; tc: ColorConfig; trackRef: (el: HTMLDivElement | null) => void; bgOverride?: string; trackNumber?: number
}) {
  const dt = (text: string) => fonts.isScript ? text.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') : text
  const isPreview = useContext(PreviewModeContext)
  const { ref, isVisible } = useScrollReveal()
  const w = invitation.wedding || {}
  const date = w.date ? parseDateOnly(w.date) : null
  const dayNamesKr = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']
  const dayNamesKr2 = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']
  const groom = invitation.groom || {}
  const bride = invitation.bride || {}

  return (
    <div ref={(el) => { (ref as any).current = el; trackRef(el) }} className="px-5 py-10" style={{ backgroundColor: bgOverride || 'transparent' }}>
      {/* Track label */}
      <div className="mb-6 record-track-label">
        <span style={{ fontFamily: fonts.display, fontSize: '8px', letterSpacing: '4px', color: tc.primary, opacity: 0.7 }}>
          {dt('TRACK')} {String(trackNumber || 5).padStart(2, '0')}
        </span>
        <span style={{ fontFamily: fonts.display, fontSize: '8px', letterSpacing: '2px', color: tc.gray, marginLeft: '12px', opacity: 0.5 }}>
          {TRACK_CONFIG[String(trackNumber || 5).padStart(2, '0')]?.duration || '5:01'}
        </span>
      </div>

      {/* Concert ticket */}
      <div className="record-ticket-impact" style={{
        // 천천히 떠오름 — 기울기 · 튀는 곡선 · 도장 찍힐 때 흔들림 없이 (사용자: 너무 튐 → 우아하게)
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translateY(0)' : 'translateY(16px)',
        transition: 'opacity 1s ease, transform 1.2s cubic-bezier(0.22, 1, 0.36, 1)',
      }}>
        <div style={{
          background: tc.cardBg, borderRadius: '12px', overflow: 'hidden',
          border: `1px solid ${tc.divider}60`,
          boxShadow: '0 4px 24px rgba(0,0,0,0.06)',
          position: 'relative',
        }}>
          {/* Perforation edges */}
          <div className="absolute top-0 left-0 right-0 flex justify-between px-2" style={{ transform: 'translateY(-50%)' }}>
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} style={{ width: '8px', height: '8px', borderRadius: '50%', background: tc.background }} />
            ))}
          </div>

          {/* LIVE stamp */}
          <div className="absolute top-4 right-4" style={{
            fontFamily: fonts.display, fontSize: '8px', letterSpacing: '3px',
            color: tc.cardAccent, border: `1.5px solid ${tc.cardAccent}`,
            padding: '3px 10px', borderRadius: '2px',
            opacity: isPreview ? 0.8 : 0,
            transform: isPreview ? 'rotate(12deg) scale(1)' : 'rotate(12deg) scale(1.2)',
            ...(isVisible && !isPreview ? {
              animation: 'stampSettle 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.8s forwards',
            } : {}),
          }}>
            LIVE
          </div>

          {/* Ticket content */}
          <div style={{ padding: '28px 20px 20px' }}>
            {/* ADMIT ONE */}
            <div className="text-center mb-4">
              <span style={{ fontFamily: fonts.display, fontSize: '7px', letterSpacing: '5px', color: tc.cardText, opacity: 0.5 }}>
                ADMIT ONE
              </span>
            </div>

            {/* Large date */}
            {w.showDate !== false && date && (
              <div className="text-center mb-6">
                <p style={{ fontFamily: fonts.display, fontSize: '28px', fontWeight: 300, letterSpacing: '3px', color: tc.cardText, lineHeight: 1.2 }}>
                  {String(date.getFullYear()).slice(2)}.{String(date.getMonth() + 1).padStart(2, '0')}.{String(date.getDate()).padStart(2, '0')}
                </p>
                <p style={{ fontFamily: fonts.display, fontSize: '12px', letterSpacing: '4px', color: tc.cardText, marginTop: '4px' }}>
                  {dayNamesKr2[date.getDay()]}
                </p>
                <p style={{ fontFamily: fonts.body, fontSize: '13px', color: tc.cardText, marginTop: '4px' }}>
                  {w.timeDisplay || w.time || ''}
                </p>
              </div>
            )}

            <div style={{ width: '40px', height: '1px', background: tc.cardAccent, margin: '0 auto 20px', opacity: 0.4 }} />

            {/* PRESENTED BY */}
            <div className="text-center mb-4">
              <span style={{ fontFamily: fonts.display, fontSize: '7px', letterSpacing: '4px', color: tc.cardText, opacity: 0.5 }}>
                PRESENTED BY
              </span>
            </div>

            {/* Parents & Names */}
            <div className="flex items-center justify-center my-4">
              <div className="text-center" style={{ flex: 1 }}>
                {invitation.sectionVisibility?.parentNames !== false && (
                <>
                <p style={{ fontFamily: fonts.body, fontSize: '11px', color: tc.cardText, lineHeight: 1.8 }}>
                  {groom.father?.name && <>{(groom.father as any)?.deceased ? (invitation.deceasedDisplayStyle === 'hanja' ? '故 ' : <><img src="/icons/chrysanthemum.svg" alt="고인" className="inline w-3 h-3 mr-0.5 opacity-70 align-middle" style={{ verticalAlign: 'middle', marginTop: '-2px' }} />{' '}</>) : ''}{groom.father.name} &middot; </>}
                  {groom.mother?.name && <>{(groom.mother as any)?.deceased ? (invitation.deceasedDisplayStyle === 'hanja' ? '故 ' : <><img src="/icons/chrysanthemum.svg" alt="고인" className="inline w-3 h-3 mr-0.5 opacity-70 align-middle" style={{ verticalAlign: 'middle', marginTop: '-2px' }} />{' '}</>) : ''}{groom.mother.name}</>}
                </p>
                {(groom.father?.name || groom.mother?.name) && (
                  <p style={{ fontFamily: fonts.body, fontSize: '10px', color: tc.cardText, marginTop: '2px' }}>의 {groom.familyRole || '아들'}</p>
                )}
                </>
                )}
                <p style={{ fontFamily: fonts.displayKr, fontSize: '20px', fontWeight: 400, letterSpacing: '2px', color: tc.cardText, marginTop: '6px' }}>
                  {groom.name || ''}
                </p>
              </div>
              <div className="flex-shrink-0 mx-2" style={{ alignSelf: 'flex-end', marginBottom: '6px' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill={tc.cardAccent} xmlns="http://www.w3.org/2000/svg">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                </svg>
              </div>
              <div className="text-center" style={{ flex: 1 }}>
                {invitation.sectionVisibility?.parentNames !== false && (
                <>
                <p style={{ fontFamily: fonts.body, fontSize: '11px', color: tc.cardText, lineHeight: 1.8 }}>
                  {bride.father?.name && <>{(bride.father as any)?.deceased ? (invitation.deceasedDisplayStyle === 'hanja' ? '故 ' : <><img src="/icons/chrysanthemum.svg" alt="고인" className="inline w-3 h-3 mr-0.5 opacity-70 align-middle" style={{ verticalAlign: 'middle', marginTop: '-2px' }} />{' '}</>) : ''}{bride.father.name} &middot; </>}
                  {bride.mother?.name && <>{(bride.mother as any)?.deceased ? (invitation.deceasedDisplayStyle === 'hanja' ? '故 ' : <><img src="/icons/chrysanthemum.svg" alt="고인" className="inline w-3 h-3 mr-0.5 opacity-70 align-middle" style={{ verticalAlign: 'middle', marginTop: '-2px' }} />{' '}</>) : ''}{bride.mother.name}</>}
                </p>
                {(bride.father?.name || bride.mother?.name) && (
                  <p style={{ fontFamily: fonts.body, fontSize: '10px', color: tc.cardText, marginTop: '2px' }}>의 {bride.familyRole || '딸'}</p>
                )}
                </>
                )}
                <p style={{ fontFamily: fonts.displayKr, fontSize: '20px', fontWeight: 400, letterSpacing: '2px', color: tc.cardText, marginTop: '6px' }}>
                  {bride.name || ''}
                </p>
              </div>
            </div>
          </div>

          {/* Tear line */}
          <div className="flex justify-between px-2" style={{ borderTop: `1px dashed ${tc.divider}` }}>
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} style={{ width: '6px', height: '3px', borderRadius: '0 0 3px 3px', background: tc.background, transform: 'translateY(-1px)' }} />
            ))}
          </div>

          {/* Venue section (below tear line) */}
          {w.showVenue !== false && (
          <div style={{ padding: '16px 20px 20px' }}>
            <div style={{ background: tc.sectionBg, borderRadius: '10px', padding: '16px', textAlign: 'center', marginBottom: '12px' }}>
              <div style={{ fontFamily: fonts.display, fontSize: '7px', letterSpacing: '4px', color: tc.cardAccent, marginBottom: '8px' }}>{dt('VENUE')}</div>
              <p style={{ fontFamily: fonts.displayKr, fontSize: '15px', fontWeight: 500, color: tc.cardText }}>{w.venue?.name || ''}</p>
              {w.venue?.hall && !w.venue?.hideHall && (
                <p style={{ fontFamily: fonts.body, fontSize: '12px', color: tc.cardText, marginTop: '4px' }}>{w.venue.hall}</p>
              )}
              <div className="flex items-center justify-center gap-1.5" style={{ marginTop: '6px' }}>
                <p style={{ fontFamily: fonts.body, fontSize: '11px', color: tc.cardText, lineHeight: 1.6 }}>{w.venue?.address || ''}</p>
                {w.venue?.address && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      navigator.clipboard.writeText(w.venue.address)
                        .then(() => {
                          const btn = e.currentTarget.querySelector('.addr-copied') as HTMLElement
                          if (btn) { btn.textContent = '복사됨'; setTimeout(() => { btn.textContent = '' }, 1500) }
                        })
                    }}
                    className="flex-shrink-0 p-0.5 rounded hover:bg-black/5 transition-colors"
                    title="주소 복사"
                    style={{ position: 'relative' }}
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={tc.cardText} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.6 }}>
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                    <span className="addr-copied" style={{ fontFamily: fonts.body, fontSize: '9px', color: tc.cardText, position: 'absolute', left: '50%', transform: 'translateX(-50%)', whiteSpace: 'nowrap', marginTop: '2px' }}></span>
                  </button>
                )}
              </div>
            </div>

            {/* Map buttons */}
            {w.venue?.address && (() => {
              const mb = invitation.mapButtons || { naver: true, kakao: true, tmap: true }
              const buttons = [
                mb.naver !== false && { label: 'NAVER', color: '#03C75A', letter: 'N', letterColor: '#fff', url: `https://map.naver.com/v5/search/${encodeURIComponent(w.venue.address)}` },
                mb.kakao !== false && { label: 'KAKAO', color: '#FEE500', letter: 'K', letterColor: '#000', url: `https://map.kakao.com/link/search/${encodeURIComponent(w.venue.address)}` },
                mb.tmap !== false && { label: 'TMAP', color: '#4285F4', letter: 'T', letterColor: '#fff', url: `tmap://search?name=${encodeURIComponent(w.venue.name || '')}` },
              ].filter(Boolean) as { label: string; color: string; letter: string; letterColor: string; url: string }[]
              if (buttons.length === 0) return null
              return (
                <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${buttons.length}, 1fr)` }}>
                  {buttons.map(m => (
                    <a key={m.label} href={m.url} target="_blank" rel="noopener noreferrer"
                      className="flex flex-col items-center py-3" style={{ background: tc.sectionBg, borderRadius: '8px' }}>
                      <div className="w-6 h-6 rounded-full flex items-center justify-center mb-1.5" style={{ background: m.color }}>
                        <span style={{ color: m.letterColor, fontSize: '9px', fontWeight: 700 }}>{m.letter}</span>
                      </div>
                      <span style={{ fontFamily: fonts.display, fontSize: '7px', letterSpacing: '1px', color: tc.cardText }}>{dt(m.label)}</span>
                    </a>
                  ))}
                </div>
              )
            })()}

            {/* Directions */}
            {w.directions && (w.directions.car || w.directions.publicTransport || w.directions.train || w.directions.expressBus) && (
              <div className="mt-4 space-y-3">
                {w.directions.car && (
                  <div style={{ padding: '14px 16px', background: tc.sectionBg, borderRadius: '10px', borderLeft: `3px solid ${tc.cardAccent}50` }}>
                    <div style={{ fontFamily: fonts.displayKr, fontSize: '8px', letterSpacing: '3px', color: tc.cardAccent, marginBottom: '6px' }}>자가용</div>
                    <p style={{ fontFamily: fonts.body, fontSize: '12px', lineHeight: 1.7, color: tc.cardText, whiteSpace: 'pre-line' }}>{w.directions.car}</p>
                  </div>
                )}
                {w.directions.publicTransport && (
                  <div style={{ padding: '14px 16px', background: tc.sectionBg, borderRadius: '10px', borderLeft: `3px solid ${tc.cardAccent}50` }}>
                    <div style={{ fontFamily: fonts.displayKr, fontSize: '8px', letterSpacing: '3px', color: tc.cardAccent, marginBottom: '6px' }}>대중교통</div>
                    <p style={{ fontFamily: fonts.body, fontSize: '12px', lineHeight: 1.7, color: tc.cardText, whiteSpace: 'pre-line' }}>{w.directions.publicTransport}</p>
                  </div>
                )}
                {w.directions.train && (
                  <div style={{ padding: '14px 16px', background: tc.sectionBg, borderRadius: '10px', borderLeft: `3px solid ${tc.cardAccent}50` }}>
                    <div style={{ fontFamily: fonts.displayKr, fontSize: '8px', letterSpacing: '3px', color: tc.cardAccent, marginBottom: '6px' }}>기차</div>
                    <p style={{ fontFamily: fonts.body, fontSize: '12px', lineHeight: 1.7, color: tc.cardText, whiteSpace: 'pre-line' }}>{w.directions.train}</p>
                  </div>
                )}
                {w.directions.expressBus && (
                  <div style={{ padding: '14px 16px', background: tc.sectionBg, borderRadius: '10px', borderLeft: `3px solid ${tc.cardAccent}50` }}>
                    <div style={{ fontFamily: fonts.displayKr, fontSize: '8px', letterSpacing: '3px', color: tc.cardAccent, marginBottom: '6px' }}>고속버스</div>
                    <p style={{ fontFamily: fonts.body, fontSize: '12px', lineHeight: 1.7, color: tc.cardText, whiteSpace: 'pre-line' }}>{w.directions.expressBus}</p>
                  </div>
                )}
                {w.directions.extraInfoEnabled && w.directions.extraInfoText && (
                  <div style={{ padding: '14px 16px', background: tc.sectionBg, borderRadius: '10px', borderLeft: `3px solid ${tc.cardAccent}50` }}>
                    <div style={{ fontFamily: fonts.displayKr, fontSize: '8px', letterSpacing: '3px', color: tc.cardAccent, marginBottom: '6px' }}>{w.directions.extraInfoTitle || '추가 안내사항'}</div>
                    <p style={{ fontFamily: fonts.body, fontSize: '12px', lineHeight: 1.7, color: tc.cardText, whiteSpace: 'pre-line' }}>{w.directions.extraInfoText}</p>
                  </div>
                )}
              </div>
            )}
          </div>
          )}

          {/* Bottom perforation */}
          <div className="flex justify-between px-2" style={{ transform: 'translateY(50%)' }}>
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} style={{ width: '8px', height: '8px', borderRadius: '50%', background: tc.background }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// ===== Guidance Section (Setlist Notes style) =====
function GuidanceSection({ invitation, fonts, tc, trackRef, bgOverride }: {
  invitation: any; fonts: FontConfig; tc: ColorConfig; trackRef: (el: HTMLDivElement | null) => void; bgOverride?: string
}) {
  const dt = (text: string) => fonts.isScript ? text.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') : text
  const { ref, isVisible } = useScrollReveal()
  const info = invitation.content?.info
  const defaultItemOrder = ['dressCode', 'photoBooth', 'photoShare', 'flowerGift', 'flowerChild', 'wreath', 'shuttle', 'reception']
  const enabledItems = info ? [
    ...(info.itemOrder || defaultItemOrder).filter((key: string) => info[key]?.enabled && info[key]?.content),
    ...(info.customItems || []).filter((item: any) => item.enabled && item.content).map((_: any, i: number) => `custom-${i}`),
  ] : []

  if (invitation.sectionVisibility?.guidance === false) return null
  if (enabledItems.length === 0 && !invitation.guidance?.enabled) return null

  return (
    <div ref={(el) => { (ref as any).current = el; trackRef(el) }} className="py-10 px-5" style={{ backgroundColor: bgOverride || 'transparent' }}>
      <div className="transition-all duration-700" style={{ opacity: isVisible ? 1 : 0, transform: isVisible ? 'translateY(0)' : 'translateY(40px)' }}>
        <div className="text-center mb-6 record-track-label">
          <h3 style={{ fontFamily: fonts.display, fontSize: '13px', fontWeight: 500, letterSpacing: '5px', color: tc.cardAccent }}>{dt('INFORMATION')}</h3>
          <div style={{ width: '20px', height: '1px', background: tc.primary, margin: '10px auto 0', opacity: 0.5 }} />
        </div>

        {invitation.guidance?.image && (
          <div className="mb-4">
            <div className="w-full overflow-hidden" style={{ aspectRatio: '16/9', borderRadius: '8px' }}>
              <CroppedImageDiv src={invitation.guidance.image} crop={invitation.guidance?.imageSettings || {}} className="w-full h-full" />
            </div>
          </div>
        )}

        {enabledItems.length > 0 && (
          <div className="space-y-3">
            {enabledItems.map((key: string, i: number) => {
              const isCustom = key.startsWith('custom-')
              const item = isCustom ? info.customItems[parseInt(key.split('-')[1])] : info[key]
              if (!item?.enabled || !item?.content) return null
              return (
                <div key={i} style={{
                  padding: '14px', background: tc.cardBg, borderRadius: '10px',
                  border: `1px solid ${tc.divider}60`,
                  borderBottom: `1px dashed ${tc.divider}80`,
                }}>
                  <div className="flex items-center gap-2 mb-2">
                    <span style={{ color: tc.cardAccent, fontSize: '10px', opacity: 0.5 }}>&#10003;</span>
                    <span style={{ fontFamily: fonts.display, fontSize: '9px', letterSpacing: '3px', color: tc.cardAccent }}>
                      {fonts.isScript ? item.title : item.title?.toUpperCase()}
                    </span>
                  </div>
                  <p style={{ fontFamily: fonts.body, fontSize: '12px', lineHeight: 1.7, color: tc.cardText, whiteSpace: 'pre-line' }}>{item.content}</p>
                  {item.buttonText && item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ display: 'block', width: '100%', boxSizing: 'border-box', textAlign: 'center', marginTop: '14px', padding: '11px 16px', fontFamily: fonts.body, fontSize: '11px', letterSpacing: '1px', color: tc.cardAccent, border: `1px solid ${tc.cardAccent}60`, borderRadius: '8px', textDecoration: 'none' }}
                    >
                      {item.buttonText}
                    </a>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

// ===== EPILOGUE: Thank You =====
function BonusTrack({ invitation, fonts, tc, trackRef, bgOverride }: {
  invitation: any; fonts: FontConfig; tc: ColorConfig; trackRef: (el: HTMLDivElement | null) => void; bgOverride?: string
}) {
  const dt = (text: string) => fonts.isScript ? text.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') : text
  const { ref, isVisible } = useScrollReveal()
  const thankYou = invitation.content?.thankYou
  if (!thankYou) return null

  return (
    <div ref={(el) => { (ref as any).current = el; trackRef(el) }} className="px-5 py-10" style={{ backgroundColor: bgOverride || 'transparent' }}>
      <div style={{ perspective: '1200px' }}>
      <div style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'rotateX(0deg)' : 'rotateX(85deg)',
        transformOrigin: 'bottom center',
        transition: 'transform 1.5s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.6s ease',
      }}>
        <div style={{
          background: tc.cardBg, borderRadius: '16px', overflow: 'hidden',
          boxShadow: '0 4px 24px rgba(0,0,0,0.06)', border: `1px solid ${tc.divider}60`,
          position: 'relative',
        }}>
          {/* Vinyl groove texture in bg */}
          <div className="absolute inset-0 pointer-events-none" style={{
            background: 'repeating-radial-gradient(circle at 50% 120%, transparent 0px, transparent 20px, rgba(0,0,0,0.008) 20px, rgba(0,0,0,0.008) 21px)',
          }} />

          {/* Bonus track ribbon */}
          <div className="record-track-label" style={{
            background: tc.cardAccent,
            padding: '10px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            position: 'relative',
          }}>
            {/* Pill badge */}
            <div className="flex items-center gap-2">
              <span style={{
                fontFamily: fonts.display, fontSize: '7px', letterSpacing: '2px', color: '#FFFFFF',
                background: 'rgba(255,255,255,0.2)', padding: '2px 8px', borderRadius: '10px',
              }}>
                EP
              </span>
              <span style={{ fontFamily: fonts.display, fontSize: '9px', letterSpacing: '3px', color: '#FFFFFF', fontWeight: 600 }}>
                {dt('EPILOGUE')}
              </span>
            </div>
            <span style={{ fontFamily: fonts.display, fontSize: '9px', letterSpacing: '2px', color: 'rgba(255,255,255,0.7)' }}>
              {TRACK_CONFIG['bonus'].duration}
            </span>
          </div>

          {/* Content */}
          <div style={{ padding: '28px 24px', textAlign: 'center', position: 'relative' }}>
            <h3 style={{
              fontFamily: fonts.display, fontSize: '13px', letterSpacing: '5px', color: tc.cardAccent, marginBottom: '16px',
              fontStyle: 'italic',
            }}>
              {thankYou.title ? (fonts.isScript ? thankYou.title : thankYou.title) : dt('THANK YOU')}
            </h3>

            {/* Musical note divider */}
            <div className="flex items-center justify-center gap-3 mb-4">
              <div style={{ width: '20px', height: '1px', background: tc.cardAccent, opacity: 0.3 }} />
              <span style={{ fontSize: '10px', color: `${tc.cardAccent}50` }}>&#9835;</span>
              <div style={{ width: '20px', height: '1px', background: tc.cardAccent, opacity: 0.3 }} />
            </div>

            {(() => {
              let msgLineIdx = 0
              return thankYou.message?.split('\n').map((line: string, i: number) => {
                const isEmpty = line.trim().length === 0
                if (isEmpty) return <div key={i} style={{ height: '16px' }} />
                const currentIdx = msgLineIdx++
                return (
                  <p key={i} style={{
                    fontFamily: fonts.body, fontSize: '13px', lineHeight: 2, color: tc.cardText,
                    fontStyle: 'italic',
                    opacity: isVisible ? 1 : 0,
                    transform: isVisible ? 'translateY(0)' : 'translateY(10px)',
                    transition: `all 0.6s ease ${1.0 + currentIdx * 0.3}s`,
                  }}>{line}</p>
                )
              })
            })()}
            {thankYou.sign && (
              <div className="mt-8" style={{
                opacity: isVisible ? 1 : 0,
                transition: 'opacity 0.6s ease 2.8s',
              }}>
                <div style={{ width: '1px', height: '20px', background: `${tc.divider}40`, margin: '0 auto 10px' }} />
                <p style={{ fontFamily: fonts.displayKr, fontSize: '13px', color: tc.cardText, fontWeight: 400 }}>{thankYou.sign}</p>
              </div>
            )}
          </div>
        </div>
      </div>
      </div>
    </div>
  )
}

// ===== Gift Section =====
function GiftSection({ invitation, fonts, tc, bgOverride }: { invitation: any; fonts: FontConfig; tc: ColorConfig; bgOverride?: string }) {
  const groom = invitation.groom || {}
  const bride = invitation.bride || {}
  const hasAccounts = [groom.bank?.enabled, (groom.father as any)?.bank?.enabled, (groom.mother as any)?.bank?.enabled,
    bride.bank?.enabled, (bride.father as any)?.bank?.enabled, (bride.mother as any)?.bank?.enabled].some(Boolean)
  const [expandedSide, setExpandedSide] = useState<'groom' | 'bride' | null>(null)
  if (!hasAccounts) return null

  const renderAccounts = (side: 'groom' | 'bride') => {
    const person = side === 'groom' ? groom : bride
    const accounts = [
      person.bank?.enabled && { name: person.name, ...person.bank, role: side === 'groom' ? '신랑' : '신부' },
      (person.father as any)?.bank?.enabled && { name: person.father.name, ...(person.father as any).bank, role: '아버지' },
      (person.mother as any)?.bank?.enabled && { name: person.mother.name, ...(person.mother as any).bank, role: '어머니' },
    ].filter(Boolean)
    return accounts.map((acc: any, i: number) => (
      <div key={i} className="flex items-center justify-between py-3" style={{ borderBottom: `1px solid ${tc.divider}` }}>
        <div>
          <span style={{ fontFamily: fonts.body, fontSize: '11px', color: tc.cardText }}>{acc.role}</span>
          <span style={{ fontFamily: fonts.body, fontSize: '12px', color: tc.cardText, marginLeft: '8px' }}>{acc.bank} {acc.account}</span>
          {(acc.holder || acc.name) && <span style={{ fontFamily: fonts.body, fontSize: '11px', color: tc.cardText, marginLeft: '6px' }}>{acc.holder || acc.name}</span>}
        </div>
        <button onClick={() => { navigator.clipboard.writeText(acc.account); alert('계좌번호가 복사되었습니다.') }}
          style={{ fontFamily: fonts.display, fontSize: '9px', letterSpacing: '1px', color: tc.cardAccent, background: 'none', border: `1px solid ${tc.cardAccent}50`, padding: '4px 12px', cursor: 'pointer', borderRadius: '4px' }}>
          COPY
        </button>
      </div>
    ))
  }

  return (
    <div className="px-5 py-10" style={{ backgroundColor: bgOverride || 'transparent' }}>
      <div className="text-center mb-6">
        <h3 style={{ fontFamily: fonts.displayKr, fontSize: '14px', color: tc.primary, fontWeight: 400 }}>마음 전하실 곳</h3>
        <div style={{ width: '20px', height: '1px', background: tc.cardAccent, margin: '10px auto 0', opacity: 0.5 }} />
        {invitation.giftNotice && (
          <p style={{ fontFamily: fonts.body, fontSize: '11px', color: tc.gray, lineHeight: 1.6, marginTop: '10px', whiteSpace: 'pre-line' }}>{invitation.giftNotice}</p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 mb-4">
        {(['groom', 'bride'] as const).map(side => (
          <button key={side} onClick={() => setExpandedSide(expandedSide === side ? null : side)}
            style={{
              fontFamily: fonts.display, fontSize: '10px', letterSpacing: '2px', padding: '11px',
              borderRadius: '8px',
              border: `1px solid ${expandedSide === side ? tc.cardAccent : tc.divider}`,
              background: expandedSide === side ? tc.cardAccent : tc.cardBg,
              color: expandedSide === side ? '#FFFFFF' : tc.cardText, cursor: 'pointer', transition: 'all 0.3s',
            }}>
            {side === 'groom' ? '신랑측' : '신부측'}
          </button>
        ))}
      </div>
      {expandedSide && (
        <div style={{ padding: '12px 14px', background: tc.cardBg, borderRadius: '10px' }}>{renderAccounts(expandedSide)}</div>
      )}
    </div>
  )
}

// ===== Fan Mail (Guestbook) =====
const sampleFanMailMessages = [
  { id: 'sample-1', guest_name: '김지은', message: '두 분의 결혼을 진심으로 축하드려요! 항상 행복하세요', question: '두 사람에게 하고 싶은 말을 남겨주세요', created_at: '2025-05-20T10:30:00Z' },
  { id: 'sample-2', guest_name: '이준호', message: '결혼 축하해! 행복하게 잘 살아~', question: '두 사람에게 하고 싶은 말을 남겨주세요', created_at: '2025-05-19T14:20:00Z' },
  { id: 'sample-3', guest_name: '박서윤', message: '예쁜 커플 결혼 축하드립니다. 오래오래 사랑하세요!', question: '두 사람에게 하고 싶은 말을 남겨주세요', created_at: '2025-05-18T09:15:00Z' },
  { id: 'sample-4', guest_name: '최민수', message: '서로 배려하고 존중하는 마음이 가장 중요한 것 같아요', question: '결혼생활에서 가장 중요한 건?', created_at: '2025-05-17T16:45:00Z' },
  { id: 'sample-5', guest_name: '정하나', message: '처음 봤을 때 정말 잘 어울린다고 생각했어요!', question: '두 사람의 첫인상은 어땠나요?', created_at: '2025-05-16T11:30:00Z' },
  { id: 'sample-6', guest_name: '한소희', message: '두 분의 앞날에 항상 좋은 일만 가득하길 바랍니다!', question: '두 사람에게 하고 싶은 말을 남겨주세요', created_at: '2025-05-15T13:00:00Z' },
]

function FanMailSection({ invitation, invitationId, fonts, tc, isSample, bgOverride }: {
  invitation: any; invitationId: string; fonts: FontConfig; tc: ColorConfig; isSample?: boolean; bgOverride?: string
}) {
  const dt = (text: string) => fonts.isScript ? text.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') : text
  const [messages, setMessages] = useState<any[]>(isSample ? sampleFanMailMessages : [])
  const [name, setName] = useState('')
  const [guestPassword, setGuestPassword] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const questions: string[] = invitation.content?.guestbookQuestions || []
  // 질문은 처음엔 첫 번째로(서버 · 화면이 같게 — 다르면 청첩장 전체를 다시 그림), 화면이 열린 뒤 무작위로 바꿈 (방명록은 아래쪽이라 바뀌는 게 안 보임)
  const [qIdx, setQIdx] = useState(0)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (questions.length > 1) setQIdx(Math.floor(Math.random() * questions.length))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const currentQ = questions[qIdx] || '두 사람에게 하고 싶은 말을 남겨주세요'

  useEffect(() => {
    if (isSample) return
    fetch(`/api/guestbook?invitationId=${invitationId}`).then(r => r.json()).then((d: any) => setMessages(d.messages || d.data || [])).catch(() => {})
  }, [invitationId, isSample])

  const handleSubmit = async () => {
    if (!name.trim() || !message.trim()) return
    if (isSample) {
      setMessages(prev => [{ id: `s-${Date.now()}`, guest_name: name.trim(), message: message.trim(), question: questions[qIdx] || null, created_at: new Date().toISOString() }, ...prev])
      setName(''); setMessage(''); return
    }
    setSubmitting(true)
    try {
      const res = await fetch('/api/guestbook', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invitationId, guestName: name.trim(), message: message.trim(), question: questions[qIdx] || null, password: guestPassword || undefined }) })
      if (res.ok) { const data: any = await res.json(); saveKeyFromResponse(invitationId, data); setMessages(prev => [data.data || data, ...prev]); setName(''); setMessage(''); setGuestPassword('') }
    } catch {} setSubmitting(false)
  }

  const { ref, isVisible } = useScrollReveal()
  const inputStyle: React.CSSProperties = { fontFamily: fonts.body, fontSize: '13px', padding: '10px 12px', border: `1px solid ${tc.divider}`, borderRadius: '8px', background: tc.cardBg, outline: 'none', color: tc.cardText, width: '100%' }

  return (
    <div ref={ref} className="px-5 py-10" style={{ backgroundColor: bgOverride || 'transparent' }}>
      <div className="transition-all duration-700" style={{ opacity: isVisible ? 1 : 0, transform: isVisible ? 'translateY(0)' : 'translateY(40px)' }}>
        <div className="text-center mb-6 record-track-label">
          <span style={{ fontFamily: fonts.display, fontSize: '7px', letterSpacing: '3px', color: tc.gray, opacity: 0.4, display: 'block', marginBottom: '6px' }}>
            &#9835; {dt('MESSAGES')}
          </span>
          <h3 style={{ fontFamily: fonts.display, fontSize: '13px', fontWeight: 500, letterSpacing: '5px', color: tc.cardAccent }}>{dt('GUESTBOOK')}</h3>
          <div style={{ width: '20px', height: '1px', background: tc.cardAccent, margin: '10px auto 0', opacity: 0.5 }} />
        </div>
        <div className="text-center mb-6">
          <p
            key={qIdx}
            style={{
              fontFamily: fonts.displayKr,
              fontSize: '14px',
              fontWeight: 400,
              lineHeight: 1.7,
              color: tc.text,
              display: 'inline',
              backgroundImage: `linear-gradient(${tc.primary}55, ${tc.primary}55)`,
              backgroundRepeat: 'no-repeat',
              backgroundPosition: 'left bottom',
              backgroundSize: '0% 40%',
              paddingBottom: '2px',
              ...(isVisible ? { animation: 'rec-highlightDraw 0.8s cubic-bezier(0.22,1,0.36,1) 0.3s both' } : {}),
            }}
          >{currentQ}</p>
          {questions.length > 1 && (
            <button onClick={() => setQIdx((qIdx + 1) % questions.length)}
              style={{ fontFamily: fonts.body, fontSize: '11px', color: tc.gray, background: 'none', border: 'none', cursor: 'pointer', marginTop: '8px', display: 'block', width: '100%' }}>
              다른 질문 보기 &rarr;
            </button>
          )}
        </div>
        <div className="mb-8 space-y-3">
          <input value={name} onChange={e => setName(e.target.value)} onFocus={e => setTimeout(() => e.target.scrollIntoView({ behavior: 'smooth', block: 'center' }), 300)} placeholder="이름" maxLength={20} style={inputStyle} />
          <GuestbookPasswordField value={guestPassword} onChange={setGuestPassword} style={inputStyle} />
          <textarea value={message} onChange={e => setMessage(e.target.value)} onFocus={e => setTimeout(() => e.target.scrollIntoView({ behavior: 'smooth', block: 'center' }), 300)} placeholder="메시지를 남겨주세요 (100자 이내)" rows={3} maxLength={100}
            style={{ ...inputStyle, resize: 'none' as const }} />
          <button onClick={handleSubmit} disabled={submitting}
            style={{ width: '100%', fontFamily: fonts.display, fontSize: '10px', letterSpacing: '3px', padding: '12px', background: tc.cardAccent, color: '#FFFFFF', border: 'none', borderRadius: '8px', cursor: 'pointer', opacity: submitting ? 0.5 : 1 }}>
            {dt('SUBMIT')}
          </button>
        </div>
        {messages.length === 0 ? (
          <p className="text-center" style={{ fontFamily: fonts.body, fontSize: '12px', color: tc.gray, padding: '16px 0' }}>첫 번째로 메시지를 남겨보세요!</p>
        ) : (
          <div className="space-y-3">
            {(expanded ? messages : messages.slice(0, 4)).map((msg: any, i: number) => (
              <div key={msg.id || i} style={{ padding: '14px', borderRadius: '10px', border: `1px solid ${tc.divider}60`, background: tc.cardBg }}>
                {invitation.content?.guestbookShowQuestion !== false && msg.question && <p style={{ fontFamily: fonts.body, fontSize: '10px', color: tc.cardText, marginBottom: '6px', opacity: 0.6 }}>Q. {msg.question}</p>}
                <p style={{ fontFamily: fonts.body, fontSize: '12px', lineHeight: 1.7, color: tc.cardText, marginBottom: '8px', whiteSpace: 'pre-line' }}>{msg.message}</p>
                <div className="flex items-center justify-between">
                  <span style={{ fontFamily: fonts.body, fontSize: '11px', color: tc.cardText }}>&mdash; {msg.guest_name}</span>
                  <span style={{ fontFamily: fonts.display, fontSize: '9px', color: tc.cardText, opacity: 0.4 }}>{msg.created_at ? new Date(msg.created_at).toLocaleDateString() : ''}</span>
                </div>
                <GuestbookOwnActions invitationId={isSample ? null : invitationId} message={msg}
                  onUpdated={(id, text) => setMessages(prev => prev.map(m => m.id === id ? { ...m, message: text } : m))}
                  onDeleted={(id) => setMessages(prev => prev.filter(m => m.id !== id))}
                  style={{ fontFamily: fonts.body, fontSize: '10px', marginTop: '4px', color: tc.cardText, opacity: 0.5 }} />
              </div>
            ))}
            {!expanded && messages.length > 4 && (
              <button onClick={() => setExpanded(true)}
                style={{ width: '100%', fontFamily: fonts.display, fontSize: '10px', letterSpacing: '2px', padding: '10px', background: 'none', border: `1px solid ${tc.divider}`, borderRadius: '8px', color: tc.gray, cursor: 'pointer' }}>
                +{messages.length - 4} MORE MESSAGES
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ===== RSVP Section =====
function RsvpSection({ invitation, invitationId, fonts, tc, bgOverride }: {
  invitation: any; invitationId: string; fonts: FontConfig; tc: ColorConfig; bgOverride?: string
}) {
  const dt = (text: string) => fonts.isScript ? text.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') : text
  const { ref, isVisible } = useScrollReveal()
  const [name, setName] = useState('')
  const [attendance, setAttendance] = useState<'yes' | 'no' | 'maybe'>('yes')
  const [guestCount, setGuestCount] = useState(1)
  const [rsvpMessage, setRsvpMessage] = useState('')
  const [side, setSide] = useState<'groom' | 'bride' | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [mealAttendance, setMealAttendance] = useState<'' | 'yes' | 'no'>('')
  const [shuttleBus, setShuttleBus] = useState<'' | 'yes' | 'no'>('')
  const [afterParty, setAfterParty] = useState<'' | 'yes' | 'no'>('')
  const [phone, setPhone] = useState('')
  const [sideDetail, setSideDetail] = useState<'' | 'self' | 'father' | 'mother'>('')

  if (!invitation.rsvpEnabled) return null

  const handleSubmit = async () => {
    if (!name.trim()) return
    setSubmitting(true)
    try {
      const attendanceMap: Record<string, string> = { yes: 'attending', no: 'not_attending', maybe: 'pending' }
      const res = await fetch('/api/rsvp', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invitationId, guestName: name, attendance: attendanceMap[attendance] || attendance, guestCount: attendance === 'yes' ? guestCount : 0, message: rsvpMessage, side: side || undefined, mealAttendance: attendance === 'yes' && mealAttendance ? mealAttendance : undefined, shuttleBus: attendance === 'yes' && shuttleBus ? shuttleBus : undefined, afterParty: attendance === 'yes' && afterParty ? afterParty : undefined, ...(phone ? { phone } : {}), ...(sideDetail ? { side_detail: sideDetail } : {}) }) })
      if (res.ok) {
        setSubmitted(true)
        setName('')
        setRsvpMessage('')
        setPhone('')
        setSideDetail('')
      }
    } catch {} setSubmitting(false)
  }

  const inputStyle: React.CSSProperties = { fontFamily: fonts.body, fontSize: '13px', padding: '10px 12px', border: `1px solid ${tc.divider}`, borderRadius: '8px', background: tc.cardBg, outline: 'none', color: tc.cardText, width: '100%' }

  if (submitted) {
    return (
      <div className="px-5 py-14 text-center" style={{ backgroundColor: bgOverride || 'transparent' }}>
        <div style={{ fontFamily: fonts.display, fontSize: '13px', letterSpacing: '5px', color: tc.text, marginBottom: '8px' }}>{dt('CONFIRMED')}</div>
        <p style={{ fontFamily: fonts.body, fontSize: '13px', color: tc.gray }}>참석 여부가 전달되었습니다.</p>
      </div>
    )
  }

  const w = invitation.wedding || {}
  const date = w.date ? parseDateOnly(w.date) : null

  return (
    <div ref={ref} className="px-5 py-10" style={{ backgroundColor: bgOverride || 'transparent' }}>
      <div className="transition-all duration-700" style={{ opacity: isVisible ? 1 : 0, transform: isVisible ? 'translateY(0)' : 'translateY(40px)' }}>
        <div className="text-center mb-6 record-track-label">
          <span style={{ fontFamily: fonts.display, fontSize: '7px', letterSpacing: '3px', color: tc.gray, opacity: 0.4, display: 'block', marginBottom: '6px' }}>
            &#9834; {dt('ENCORE')}
          </span>
          <h3 style={{ fontFamily: fonts.display, fontSize: '13px', fontWeight: 500, letterSpacing: '5px', color: tc.cardAccent }}>{dt('RSVP')}</h3>
          <div style={{ width: '20px', height: '1px', background: tc.cardAccent, margin: '10px auto 0', opacity: 0.5 }} />
          {((w.showDate !== false && date) || w.showVenue !== false) && (
            <p style={{ fontFamily: fonts.body, fontSize: '11px', color: tc.gray, marginTop: '8px' }}>
              {w.showDate !== false && date ? `${String(date.getFullYear()).slice(2)}.${String(date.getMonth()+1).padStart(2,'0')}.${String(date.getDate()).padStart(2,'0')} ` : ''}{w.showVenue !== false ? (w.venue?.name || '') : ''}
            </p>
          )}
          {invitation.rsvpNotice && (
            <p style={{ fontFamily: fonts.body, fontSize: '11px', color: tc.gray, textAlign: 'center', lineHeight: 1.6, marginTop: '8px', whiteSpace: 'pre-line' }}>{invitation.rsvpNotice}</p>
          )}
        </div>
        <div style={{ background: tc.cardBg, borderRadius: '12px', padding: '20px', border: `1px solid ${tc.divider}60` }}>
          <div className="space-y-3">
            {invitation.rsvpNotice && (
              <p style={{ fontFamily: fonts.body, fontSize: '11px', color: tc.cardText, textAlign: 'center', lineHeight: 1.6, whiteSpace: 'pre-line', margin: '0 0 4px 0' }}>{invitation.rsvpNotice}</p>
            )}
            <input value={name} onChange={e => setName(e.target.value)} onFocus={e => setTimeout(() => e.target.scrollIntoView({ behavior: 'smooth', block: 'center' }), 300)} placeholder="성함" style={inputStyle} />
            {invitation.rsvpPhoneOption && (
              <input
                value={phone}
                onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 4))}
                inputMode="numeric"
                maxLength={4}
                placeholder="연락처 뒷자리 4자리"
                style={inputStyle}
              />
            )}
            <div className="grid grid-cols-2 gap-2">
              {([{ value: 'groom' as const, label: '신랑측' }, { value: 'bride' as const, label: '신부측' }]).map(opt => (
                <button key={opt.value} onClick={() => { setSide(side === opt.value ? null : opt.value); setSideDetail('') }}
                  style={{
                    fontFamily: fonts.display, fontSize: '10px', letterSpacing: '2px', padding: '11px',
                    borderRadius: '8px',
                    border: `1px solid ${side === opt.value ? tc.cardAccent : tc.divider}`,
                    background: side === opt.value ? tc.cardAccent : 'transparent',
                    color: side === opt.value ? '#FFFFFF' : tc.cardText, cursor: 'pointer', transition: 'all 0.3s',
                  }}>
                  {opt.label}
                </button>
              ))}
            </div>
            {invitation.rsvpSideDetail && side && (
              <div>
                <span style={{ fontFamily: fonts.body, fontSize: '12px', color: tc.cardText, display: 'block', marginBottom: '6px' }}>초대 경로</span>
                <div className="flex gap-2 flex-wrap" style={{ wordBreak: 'keep-all' }}>
                  {((side === 'groom' && (invitation.rsvpSideDetailOptions?.groomSelf ?? true)) || (side === 'bride' && (invitation.rsvpSideDetailOptions?.brideSelf ?? true))) && (
                    <button onClick={() => setSideDetail('self')} style={{ flex: 1, fontFamily: fonts.body, fontSize: '10px', padding: '10px', borderRadius: '8px', border: `1px solid ${sideDetail === 'self' ? tc.cardAccent : tc.divider}`, background: sideDetail === 'self' ? tc.cardAccent : 'transparent', color: sideDetail === 'self' ? '#FFFFFF' : tc.cardText, cursor: 'pointer', transition: 'all 0.3s' }}>
                      {side === 'groom' ? '신랑' : '신부'}
                    </button>
                  )}
                  {((side === 'groom' && (invitation.rsvpSideDetailOptions?.groomFather ?? true)) || (side === 'bride' && (invitation.rsvpSideDetailOptions?.brideFather ?? true))) && (
                    <button onClick={() => setSideDetail('father')} style={{ flex: 1, fontFamily: fonts.body, fontSize: '10px', padding: '10px', borderRadius: '8px', border: `1px solid ${sideDetail === 'father' ? tc.cardAccent : tc.divider}`, background: sideDetail === 'father' ? tc.cardAccent : 'transparent', color: sideDetail === 'father' ? '#FFFFFF' : tc.cardText, cursor: 'pointer', transition: 'all 0.3s' }}>
                      {side === 'groom' ? '신랑' : '신부'} 아버지
                    </button>
                  )}
                  {((side === 'groom' && (invitation.rsvpSideDetailOptions?.groomMother ?? true)) || (side === 'bride' && (invitation.rsvpSideDetailOptions?.brideMother ?? true))) && (
                    <button onClick={() => setSideDetail('mother')} style={{ flex: 1, fontFamily: fonts.body, fontSize: '10px', padding: '10px', borderRadius: '8px', border: `1px solid ${sideDetail === 'mother' ? tc.cardAccent : tc.divider}`, background: sideDetail === 'mother' ? tc.cardAccent : 'transparent', color: sideDetail === 'mother' ? '#FFFFFF' : tc.cardText, cursor: 'pointer', transition: 'all 0.3s' }}>
                      {side === 'groom' ? '신랑' : '신부'} 어머니
                    </button>
                  )}
                </div>
              </div>
            )}
            <div className="grid grid-cols-3 gap-2">
              {(['yes', 'maybe', 'no'] as const).map(opt => (
                <button key={opt} onClick={() => setAttendance(opt)}
                  style={{
                    fontFamily: fonts.display, fontSize: '10px', letterSpacing: '2px', padding: '11px',
                    borderRadius: '8px',
                    border: `1px solid ${attendance === opt ? tc.cardAccent : tc.divider}`,
                    background: attendance === opt ? tc.cardAccent : 'transparent',
                    color: attendance === opt ? '#FFFFFF' : tc.cardText, cursor: 'pointer', transition: 'all 0.3s',
                  }}>
                  {{ yes: '참석', maybe: '미정', no: '불참' }[opt]}
                </button>
              ))}
            </div>
            {attendance === 'yes' && invitation.rsvpAllowGuestCount && (
              <div className="flex items-center gap-3">
                <span style={{ fontFamily: fonts.body, fontSize: '12px', color: tc.cardText }}>참석 인원</span>
                <div className="flex items-center gap-2">
                  <button onClick={() => setGuestCount(Math.max(1, guestCount - 1))}
                    style={{ width: '30px', height: '30px', border: `1px solid ${tc.divider}`, borderRadius: '6px', background: 'transparent', cursor: 'pointer', fontSize: '14px', color: tc.cardText }}>-</button>
                  <span style={{ fontFamily: fonts.display, fontSize: '14px', width: '28px', textAlign: 'center', color: tc.cardText }}>{guestCount}</span>
                  <button onClick={() => setGuestCount(guestCount + 1)}
                    style={{ width: '30px', height: '30px', border: `1px solid ${tc.divider}`, borderRadius: '6px', background: 'transparent', cursor: 'pointer', fontSize: '14px', color: tc.cardText }}>+</button>
                </div>
              </div>
            )}
            {invitation.rsvpMealOption && attendance === 'yes' && (
              <div>
                <span style={{ fontFamily: fonts.body, fontSize: '12px', color: tc.cardText, display: 'block', marginBottom: '6px' }}>{invitation.rsvpOptionTitles?.meal?.trim() || '식사 여부'}</span>
                <div className="grid grid-cols-2 gap-2">
                  {([{ v: 'yes' as const, l: '식사 예정' }, { v: 'no' as const, l: '식사 안 함' }]).map(opt => (
                    <button key={opt.v} onClick={() => setMealAttendance(mealAttendance === opt.v ? '' : opt.v)}
                      style={{ fontFamily: fonts.display, fontSize: '10px', letterSpacing: '2px', padding: '11px', borderRadius: '8px', border: `1px solid ${mealAttendance === opt.v ? tc.cardAccent : tc.divider}`, background: mealAttendance === opt.v ? tc.cardAccent : 'transparent', color: mealAttendance === opt.v ? '#FFFFFF' : tc.cardText, cursor: 'pointer', transition: 'all 0.3s' }}>
                      {opt.l}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {invitation.rsvpShuttleOption && attendance === 'yes' && (
              <div>
                <span style={{ fontFamily: fonts.body, fontSize: '12px', color: tc.cardText, display: 'block', marginBottom: '6px' }}>{invitation.rsvpOptionTitles?.shuttle?.trim() || '대절버스 이용 여부'}</span>
                <div className="grid grid-cols-2 gap-2">
                  {([{ v: 'yes' as const, l: '이용 예정' }, { v: 'no' as const, l: '이용 안 함' }]).map(opt => (
                    <button key={opt.v} onClick={() => setShuttleBus(shuttleBus === opt.v ? '' : opt.v)}
                      style={{ fontFamily: fonts.display, fontSize: '10px', letterSpacing: '2px', padding: '11px', borderRadius: '8px', border: `1px solid ${shuttleBus === opt.v ? tc.cardAccent : tc.divider}`, background: shuttleBus === opt.v ? tc.cardAccent : 'transparent', color: shuttleBus === opt.v ? '#FFFFFF' : tc.cardText, cursor: 'pointer', transition: 'all 0.3s' }}>
                      {opt.l}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {invitation.rsvpAfterPartyOption && attendance === 'yes' && (
              <div>
                <span style={{ fontFamily: fonts.body, fontSize: '12px', color: tc.cardText, display: 'block', marginBottom: '6px' }}>{invitation.rsvpOptionTitles?.afterParty?.trim() || '애프터파티 참석 여부'}</span>
                <div className="grid grid-cols-2 gap-2">
                  {([{ v: 'yes' as const, l: '참석' }, { v: 'no' as const, l: '불참' }]).map(opt => (
                    <button key={opt.v} onClick={() => setAfterParty(afterParty === opt.v ? '' : opt.v)}
                      style={{ fontFamily: fonts.display, fontSize: '10px', letterSpacing: '2px', padding: '11px', borderRadius: '8px', border: `1px solid ${afterParty === opt.v ? tc.cardAccent : tc.divider}`, background: afterParty === opt.v ? tc.cardAccent : 'transparent', color: afterParty === opt.v ? '#FFFFFF' : tc.cardText, cursor: 'pointer', transition: 'all 0.3s' }}>
                      {opt.l}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <textarea value={rsvpMessage} onChange={e => setRsvpMessage(e.target.value)} placeholder={invitation.rsvpMessagePlaceholder || "전하고 싶은 말 (선택)"} rows={2}
              onFocus={e => setTimeout(() => e.target.scrollIntoView({ behavior: 'smooth', block: 'center' }), 300)}
              style={{ ...inputStyle, resize: 'none' as const }} />
            <button onClick={handleSubmit} disabled={submitting || !name.trim() || !attendance || (invitation.rsvpPhoneOption && phone.length > 0 && phone.length < 4) || (invitation.rsvpSideDetail && !!side && !sideDetail)}
              style={{ width: '100%', fontFamily: fonts.display, fontSize: '10px', letterSpacing: '3px', padding: '13px', background: tc.cardAccent, color: '#FFFFFF', border: 'none', borderRadius: '8px', cursor: 'pointer', opacity: (submitting || !name.trim() || !attendance || (invitation.rsvpSideDetail && !!side && !sideDetail)) ? 0.4 : 1 }}>
              {dt('CONFIRM')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ===== MiniPlayerBar =====
function MiniPlayerBar({ currentTrack, progress, isAudioPlaying, fonts, tc, onPrev, onNext, totalSections, currentSection, trackName: overrideTrackName, trackLabel: overrideTrackLabel, artistName }: {
  currentTrack: number; progress: number; isAudioPlaying: boolean; fonts: FontConfig; tc: ColorConfig
  onPrev?: () => void; onNext?: () => void; totalSections?: number; currentSection?: number; trackName?: string; trackLabel?: string; artistName?: string
}) {
  const dt = (text: string) => fonts.isScript ? text.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') : text
  const trackNames = ['THE BEGINNING', 'THE COUPLE', 'OUR JOURNEY', 'GALLERY', 'THE WEDDING DAY', 'INFORMATION', 'THANK YOU']
  const trackKeys = ['01', '02', '03', '04', '05', 'bonus', 'bonus']
  const displayName = overrideTrackName || trackNames[Math.min(currentTrack - 1, trackNames.length - 1)] || ''
  const trackKey = trackKeys[Math.min(currentTrack - 1, trackKeys.length - 1)] || '01'
  const duration = TRACK_CONFIG[trackKey]?.duration || '3:42'
  const trackNum = currentTrack <= 5 ? String(currentTrack).padStart(2, '0') : 'EP'
  const hasCrossfade = onPrev && onNext

  if (hasCrossfade) {
    // === Crossfade mode: HTML sample style ===
    return (
      <div style={{
        position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)',
        width: '100%', maxWidth: '430px', height: '64px',
        background: `${tc.cardBg}F7`,
        borderTop: `1px solid ${tc.divider}40`,
        display: 'flex', alignItems: 'center', padding: '0 16px',
        zIndex: 90,
      }}>
        {/* Progress bar at top */}
        <div style={{ position: 'absolute', top: '-2px', left: 0, right: 0, height: '2px', background: tc.divider }}>
          <div className="mini-player-seekbar" style={{ height: '100%', background: tc.primary, width: `${progress * 100}%` }} />
        </div>

        {/* Mini vinyl disc */}
        <div className={`flex-shrink-0 ${isAudioPlaying ? 'mini-vinyl-spin' : ''}`} style={{
          width: '36px', height: '36px', borderRadius: '50%',
          background: '#1A1A1A',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          position: 'relative', marginRight: '12px',
        }}>
          <div style={{
            width: '12px', height: '12px', borderRadius: '50%',
            background: `linear-gradient(135deg, ${tc.primary}, ${tc.accent})`,
          }} />
          <div className="absolute inset-0 rounded-full" style={{
            background: 'repeating-radial-gradient(circle at center, transparent 0px, transparent 3px, rgba(255,255,255,0.05) 3px, rgba(255,255,255,0.05) 4px)',
          }} />
        </div>

        {/* Track info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontFamily: fonts.display, fontSize: '11px', fontWeight: 500, letterSpacing: '1px',
            color: tc.cardText, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>
            {overrideTrackLabel ? dt(overrideTrackLabel) : dt(`TRACK ${trackNum}`)} &mdash; {dt(displayName)}
          </div>
          {artistName && (
            <div style={{ fontFamily: fonts.display, fontSize: '9px', color: tc.cardText, marginTop: '2px' }}>
              {artistName}
            </div>
          )}
        </div>

        {/* Controls: prev / play indicator / next */}
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexShrink: 0 }}>
          <button onClick={onPrev} style={{
            background: 'none', border: 'none', cursor: 'pointer', padding: '4px',
            opacity: currentSection === 0 ? 0.3 : 0.6, transition: 'opacity 0.2s',
          }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill={tc.cardText}><path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" /></svg>
          </button>
          <div style={{
            width: '20px', height: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center',
            opacity: 0.6,
          }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill={tc.cardAccent}><path d="M8 5v14l11-7z" /></svg>
          </div>
          <button onClick={onNext} style={{
            background: 'none', border: 'none', cursor: 'pointer', padding: '4px',
            opacity: currentSection === (totalSections || 1) - 1 ? 0.3 : 0.6, transition: 'opacity 0.2s',
          }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill={tc.cardText}><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" /></svg>
          </button>
        </div>
      </div>
    )
  }

  // === Scroll mode (preview): original layout ===
  return (
    <div style={{
      position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)',
      width: '100%', maxWidth: '430px', height: '56px',
      background: `${tc.cardBg}F7`,
      borderTop: `1px solid ${tc.divider}40`,
      display: 'flex', alignItems: 'center', padding: '0 16px', gap: '12px',
      zIndex: 90,
    }}>
      {/* Mini vinyl disc */}
      <div className={`flex-shrink-0 ${isAudioPlaying ? 'mini-vinyl-spin' : ''}`} style={{
        width: '32px', height: '32px', borderRadius: '50%',
        background: `conic-gradient(from 0deg, ${tc.primary}20, ${tc.primary}, ${tc.primary}20)`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        position: 'relative',
      }}>
        <div style={{
          width: '8px', height: '8px', borderRadius: '50%',
          background: tc.cardBg, border: `1px solid ${tc.divider}`,
        }} />
        <div className="absolute inset-0 rounded-full" style={{
          background: 'repeating-radial-gradient(circle at center, transparent 0px, transparent 2px, rgba(0,0,0,0.04) 2px, rgba(0,0,0,0.04) 3px)',
        }} />
      </div>

      {/* Track info + seekbar */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="flex items-center justify-between mb-1">
          <span style={{ fontFamily: fonts.display, fontSize: '9px', letterSpacing: '2px', color: tc.cardText, fontWeight: 500 }}>
            {trackNum}. {dt(displayName)}
          </span>
          <span style={{ fontFamily: fonts.display, fontSize: '8px', color: tc.cardText, opacity: 0.6 }}>
            {duration}
          </span>
        </div>
        <div style={{ height: '2px', background: tc.divider, borderRadius: '1px', position: 'relative' }}>
          <div className="mini-player-seekbar" style={{
            height: '100%', background: tc.primary, borderRadius: '1px',
            width: `${progress * 100}%`,
          }} />
        </div>
      </div>

      {/* Equalizer bars */}
      <div className="flex-shrink-0 flex items-end gap-[2px]" style={{ height: '16px' }}>
        {[0, 1, 2, 3].map(i => (
          <div key={i} style={{
            width: '2px', borderRadius: '1px',
            background: tc.primary,
            opacity: isAudioPlaying ? 0.7 : 0.2,
            height: '14px', transformOrigin: 'bottom',
            transform: isAudioPlaying ? undefined : 'scaleY(0.2857)',
            animation: isAudioPlaying ? `equalizerBar 0.8s ease-in-out ${i * 0.15}s infinite alternate` : 'none',
          }} />
        ))}
      </div>
    </div>
  )
}

// ===== Track Indicator (right-side dots) =====
function TrackIndicator({ totalSections, currentSection, onGoTo, tc }: {
  totalSections: number; currentSection: number; onGoTo: (idx: number) => void; tc: ColorConfig
}) {
  return (
    <div className="track-indicator">
      {Array.from({ length: totalSections }).map((_, i) => (
        <button key={i} onClick={() => onGoTo(i)} style={{
          width: '6px',
          height: i === currentSection ? '18px' : '6px',
          borderRadius: '3px',
          background: i === currentSection ? tc.primary : `${tc.text}30`,
          border: 'none',
          padding: 0,
          cursor: 'pointer',
          transition: 'all 0.3s ease',
        }} />
      ))}
    </div>
  )
}

// ===== Record Footer =====
function RecordFooter({ invitation, fonts, tc }: { invitation: any; fonts: FontConfig; tc: ColorConfig }) {
  return (
    <div className="px-6 text-center" style={{ backgroundColor: 'transparent', borderTop: `1px solid ${tc.divider}40`, paddingTop: '56px', paddingBottom: '90px' }}>
      {/* Mini vinyl icon */}
      <div className="flex justify-center mb-4">
        <div style={{
          width: '24px', height: '24px', borderRadius: '50%',
          background: tc.text, opacity: 0.1,
          position: 'relative',
        }}>
          <div style={{
            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            width: '6px', height: '6px', borderRadius: '50%', background: tc.background,
          }} />
        </div>
      </div>

      <div style={{ fontFamily: fonts.display, fontSize: '8px', letterSpacing: '5px', color: tc.gray, marginBottom: '14px', opacity: 0.4 }}>
        END OF ALBUM
      </div>
      <div style={{ fontFamily: fonts.display, fontSize: '11px', letterSpacing: '4px', color: tc.gray, marginBottom: '10px', opacity: 0.6 }}>
        Thank you for listening.
      </div>
      <div style={{ fontFamily: fonts.display, fontSize: '14px', letterSpacing: '3px', color: tc.text, fontWeight: 400 }}>
        {invitation.groom?.name || ''} & {invitation.bride?.name || ''}
      </div>
      <div style={{ width: '30px', height: '1px', background: tc.primary, margin: '14px auto 0', opacity: 0.3 }} />
    </div>
  )
}

// ===== Lightbox =====
function GalleryLightbox({ images, isOpen, initialIndex, onClose, zoomEnabled = true }: { images: string[]; isOpen: boolean; initialIndex: number; onClose: () => void; zoomEnabled?: boolean }) {
  const [idx, setIdx] = useState(initialIndex)
  const [zoomed, setZoomed] = useState(false) // 줌 중엔 탭-넘김 비활성화
  useEffect(() => { setIdx(initialIndex) }, [initialIndex])
  useEffect(() => { if (isOpen) setZoomed(false) }, [isOpen, idx])

  useEffect(() => {
    if (!isOpen) return
    const preventZoom = (e: TouchEvent) => { if (e.touches.length > 1) e.preventDefault() }
    const preventGesture = (e: Event) => e.preventDefault()
    document.addEventListener('touchmove', preventZoom, { passive: false })
    document.addEventListener('gesturestart', preventGesture, { passive: false } as AddEventListenerOptions)
    document.addEventListener('gesturechange', preventGesture, { passive: false } as AddEventListenerOptions)
    return () => {
      document.removeEventListener('touchmove', preventZoom)
      document.removeEventListener('gesturestart', preventGesture)
      document.removeEventListener('gesturechange', preventGesture)
    }
  }, [isOpen])

  if (!isOpen) return null
  const resolved = images.map(extractImageUrl).filter(Boolean)
  const advance = () => { if (zoomed) return; setIdx((idx + 1) % resolved.length) }
  return (
    <div className="fixed inset-0 z-[9999] bg-black flex items-center justify-center" onClick={() => { if (!zoomed) onClose() }}>
      <button onClick={onClose} className="absolute top-4 right-4 text-white text-2xl z-10 w-10 h-10 flex items-center justify-center">&times;</button>
      <div className="absolute bottom-4 left-0 right-0 text-center text-white text-sm opacity-60">{idx + 1} / {resolved.length}</div>
      {/* 좌우 화살표 (확대 중엔 숨김 · 사진을 눌러도 다음으로 넘어감) */}
      {!zoomed && resolved.length > 1 && (
        <>
          <button type="button" aria-label="이전 사진" onClick={e => { e.stopPropagation(); setIdx((idx - 1 + resolved.length) % resolved.length) }}
            className="absolute left-1 top-1/2 -translate-y-1/2 z-10 w-11 h-16 flex items-center justify-center text-white/85 hover:text-white" style={{ filter: "drop-shadow(0 1px 4px rgba(0,0,0,.6))" }}><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg></button>
          <button type="button" aria-label="다음 사진" onClick={e => { e.stopPropagation(); setIdx((idx + 1) % resolved.length) }}
            className="absolute right-1 top-1/2 -translate-y-1/2 z-10 w-11 h-16 flex items-center justify-center text-white/85 hover:text-white" style={{ filter: "drop-shadow(0 1px 4px rgba(0,0,0,.6))" }}><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6" /></svg></button>
        </>
      )}
      {resolved[idx] && (
        zoomEnabled ? (
          /* 줌 허용 시엔 사진 탭으로 넘기지 않음(더블탭 첫 탭이 다음 사진으로 넘어가는 충돌 방지) — 화살표·좌우 스와이프로 이동 */
          <div className="flex items-center justify-center w-full h-full p-4" onClick={e => { e.stopPropagation() }}>
            <ZoomableImage src={resolved[idx]} alt="" className="record-zoomable-box" onZoomChange={setZoomed} resetKey={idx} onSwipe={d => { if (resolved.length > 1) setIdx((idx + d + resolved.length) % resolved.length) }} />
          </div>
        ) : (
          <div className="flex items-center justify-center w-full h-full p-4" style={{ cursor: 'pointer' }} onClick={e => { e.stopPropagation(); advance() }}><img src={resolved[idx]} alt="" className="max-w-full max-h-full object-contain" style={{ pointerEvents: 'none', WebkitTouchCallout: 'none', userSelect: 'none', WebkitUserSelect: 'none' } as React.CSSProperties} /></div>
        )
      )}
    </div>
  )
}

// ===== CSS =====
const globalStyles = `
  /* 핀치 줌 비활성화(페이지) — 스크롤·가로 스와이프는 허용 */
  html, body { touch-action: pan-x pan-y; -webkit-touch-callout: none; }

  /* Gallery lightbox zoomable box (pinch / double-tap) */
  .record-zoomable-box {
    width: 100%;
    height: 80vh;
  }

  .desktop-frame-wrapper {
    min-height: 100vh; display: flex; justify-content: center; align-items: flex-start; background: #F0EDE8;
  }
  .mobile-frame {
    width: 100%; max-width: 430px; min-height: 100vh; position: relative; overflow: hidden;
    background: #FFFFFF; box-shadow: 0 0 40px rgba(0,0,0,0.08);
  }
  .mobile-frame-screen { position: relative; width: 100%; min-height: 100vh; }
  .mobile-frame-content { width: 100%; min-height: 100vh; word-break: keep-all; overflow-wrap: anywhere; }
  .mobile-frame-fixed-ui {
    position: fixed; top: 0; left: 50%; transform: translateX(-50%);
    width: 100%; max-width: 430px; height: 100vh; pointer-events: none; z-index: 100;
  }
  .mobile-frame-fixed-ui > * { pointer-events: auto; }
  @media (max-width: 430px) {
    .desktop-frame-wrapper { background: #FFFFFF; }
    .mobile-frame { box-shadow: none; }
  }

  /* Vinyl Record */
  .vinyl-record-wrapper {
    position: relative; cursor: pointer;
    width: 260px; height: 260px;
  }
  .vinyl-disc {
    width: 260px; height: 260px; border-radius: 50%;
    background: #1A1A1A;
    position: relative; overflow: hidden;
    box-shadow: 0 8px 32px rgba(0,0,0,0.3), inset 0 0 0 2px rgba(255,255,255,0.05);
  }
  .vinyl-spinning {
    animation: vinylSpin 8s linear infinite;
  }
  .vinyl-paused {
    animation: vinylSpin 8s linear infinite;
    animation-play-state: paused;
  }
  @keyframes vinylSpin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  .vinyl-photo-bg {
    position: absolute; inset: 0; border-radius: 50%;
    overflow: hidden; z-index: 0;
  }
  .vinyl-grooves {
    position: absolute; inset: 0; border-radius: 50%; z-index: 1;
    background: repeating-radial-gradient(
      circle at center,
      transparent 0px,
      transparent 2.5px,
      rgba(0,0,0,0.12) 2.5px,
      rgba(0,0,0,0.12) 3.5px
    );
  }
  .vinyl-label {
    position: absolute;
    top: 50%; left: 50%;
    width: 80px; height: 80px;
    border-radius: 50%;
    transform: translate(-50%, -50%);
    display: flex; flex-direction: column;
    align-items: center; justify-content: center;
    z-index: 3;
    box-shadow: 0 0 0 3px rgba(255,255,255,0.15), 0 2px 12px rgba(0,0,0,0.2);
  }
  .vinyl-play-hint {
    position: absolute; bottom: -28px; left: 0; right: 0;
    text-align: center;
  }
  .vinyl-disc::after {
    content: '';
    position: absolute;
    top: 50%; left: 50%;
    width: 8px; height: 8px;
    border-radius: 50%;
    background: rgba(0,0,0,0.4);
    transform: translate(-50%, -50%);
    z-index: 5;
    box-shadow: 0 0 0 2px rgba(255,255,255,0.2);
  }

  /* Lyric card scroll */
  .record-lyric-scroll::-webkit-scrollbar { display: none; }
  .record-lyric-scroll { scrollbar-width: none; -ms-overflow-style: none; }

  /* === NEW ANIMATIONS === */

  /* Equalizer bar animation */
  @keyframes equalizerBar {
    0% { transform: scaleY(0.2857); }
    100% { transform: scaleY(1); }
  }

  .equalizer-bar {
    height: 14px; transform-origin: bottom;
    animation: equalizerBar 0.6s ease-in-out infinite alternate;
    border-radius: 1px;
  }

  /* Mini vinyl spin for mini player */
  .mini-vinyl-spin {
    animation: miniVinylSpin 4s linear infinite;
  }
  @keyframes miniVinylSpin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }

  /* Seekbar smooth transition */
  .mini-player-seekbar {
    transition: width 0.3s ease;
  }

  /* Waveform pulse */
  @keyframes waveformPulse {
    0%, 100% { opacity: 0.3; }
    50% { opacity: 0.6; }
  }

  /* Equalizer pulse */
  @keyframes eqPulse {
    0% { transform: scaleY(0.7); opacity: 0.5; }
    100% { transform: scaleY(1.3); opacity: 0.8; }
  }

  /* LIVE 도장 — 살짝 큰 데서 내려앉으며 흐릿함이 걷히고 또렷해짐 (출렁임 없음) */
  @keyframes stampSettle {
    0%   { opacity: 0; transform: rotate(12deg) scale(1.2); filter: blur(1.5px); }
    100% { opacity: 0.8; transform: rotate(12deg) scale(1); filter: blur(0); }
  }

  @keyframes rec-photoScale {
    from { opacity: 0; transform: scale(0.7) translateY(30px); }
    to { opacity: 1; transform: scale(1) translateY(0); }
  }
  @keyframes rec-photoScaleAlt {
    from { opacity: 0; transform: scale(0.75) rotate(-2deg); }
    to { opacity: 1; transform: scale(1) rotate(0deg); }
  }

  @keyframes rec-highlightDraw {
    from { background-size: 0% 40%; }
    to { background-size: 100% 40%; }
  }

  /* Push GuestFloatingButton up to avoid mini player overlap */
  .mobile-frame-fixed-ui .fixed.bottom-6 {
    bottom: 80px !important;
  }

  /* Crossfade navigation - converted to normal scroll */
  .crossfade-container {
    position: relative;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
  }
  .crossfade-page {
    position: relative;
    overflow: visible;
  }
  .track-indicator {
    position: fixed;
    right: 12px;
    top: 50%;
    transform: translateY(-50%);
    z-index: 60;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }

  /* Crossfade track page layout */
  .crossfade-track-page {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-height: 100%;
    width: 100%;
  }
  .crossfade-track-spacer { flex: 1 0 0px; min-height: 8px; }
  .crossfade-track-header {
    text-align: center;
    padding: 28px 30px 20px;
    flex-shrink: 0;
    width: 100%;
  }
  .crossfade-track-content {
    width: 100%;
    flex-shrink: 0;
  }
  /* Hide individual section track labels inside crossfade track page */
  .crossfade-track-page .record-track-label { display: none; }

  /* Album jacket diagonal hatching */
  .album-jacket-hatch {
    position: absolute; inset: 0; pointer-events: none; z-index: 2;
    background: repeating-linear-gradient(
      -45deg,
      transparent,
      transparent 3px,
      rgba(0,0,0,0.06) 3px,
      rgba(0,0,0,0.06) 4px
    );
  }
  /* Album jacket film grain */
  .album-jacket-grain {
    position: absolute; inset: 0; pointer-events: none; z-index: 1;
    opacity: 0.4;
    background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.6'/%3E%3C/svg%3E");
    background-size: 100px 100px;
    mix-blend-mode: overlay;
  }

  /* Section reveal on scroll */
  .record-reveal {
    opacity: 0;
    transform: translateY(40px);
    transition: opacity 0.8s ease, transform 0.8s ease;
  }
  .record-reveal.revealed {
    opacity: 1;
    transform: translateY(0);
  }
`

// ===== Transform data =====
function transformToDisplayData(invitation: Invitation, content: InvitationContent | null) {
  if (!content) return null
  return {
    id: invitation.id,
    colorTheme: (content.colorTheme || 'record-coral') as ColorTheme,
    fontStyle: (content.fontStyle || 'modern') as FontStyle,
    groom: content.groom || {}, bride: content.bride || {},
    wedding: { ...(content.wedding || {}), timeDisplay: content.wedding?.timeDisplay || invitation.wedding_time || formatTimeToDisplay(content.wedding?.time) || '' }, relationship: content.relationship || {},
    content: content.content || {}, gallery: content.gallery || {},
    media: content.media || {}, rsvpEnabled: content.rsvpEnabled ?? true,
    rsvpDeadline: content.rsvpDeadline || '', rsvpAllowGuestCount: content.rsvpAllowGuestCount ?? true,
    rsvpMealOption: content.rsvpMealOption ?? false, rsvpShuttleOption: content.rsvpShuttleOption ?? false, rsvpAfterPartyOption: content.rsvpAfterPartyOption ?? false, rsvpOptionTitles: content.rsvpOptionTitles, rsvpNotice: content.rsvpNotice ?? '',
    rsvpPhoneOption: content.rsvpPhoneOption ?? false, rsvpSideDetail: content.rsvpSideDetail ?? false, rsvpSideDetailOptions: content.rsvpSideDetailOptions, rsvpMessagePlaceholder: content.rsvpMessagePlaceholder ?? '',
    giftNotice: (content as any).giftNotice ?? '', greetingTitle: (content as any).greetingTitle, journeyTitle: (content as any).journeyTitle,
    sectionVisibility: content.sectionVisibility || {},
    design: content.design || {}, bgm: content.bgm || {},
    guidance: content.guidance || {}, intro: content.intro,
    youtube: content.youtube,
    customAccentColor: (content as any).customAccentColor,
    customBgColor: (content as any).customBgColor,
    accentTextColor: (content as any).accentTextColor,
    bodyTextColor: (content as any).bodyTextColor,
    cardColor: (content as any).cardColor,
    cardBodyColor: (content as any).cardBodyColor,
    cardAccentColor: (content as any).cardAccentColor,
    coverTextColor: (content as any).coverTextColor,
    coverBgColor: (content as any).coverBgColor,
    displayFont: (content as any).displayFont,
    deceasedDisplayStyle: content.deceasedDisplayStyle || 'flower',
    profileFrameShape: (content as any).profileFrameShape || 'circle',
    magazineSectionOrder: content.magazineSectionOrder,
    magazineSectionBgMap: (content as any).magazineSectionBgMap,
    styleOverrides: (content as any).styleOverrides,
    mapButtons: (content as any).mapButtons,
    ddayPopup: normalizeDdayPopup(content.ddayPopup),
    recordIntroStyle: (content as any).recordIntroStyle,
    recordDaysLabel: (content as any).recordDaysLabel,
    recordDaysStart: (content as any).recordDaysStart,
    recordDaysTitle: (content as any).recordDaysTitle,
    recordDaysImage: (content as any).recordDaysImage,
    recordDaysImageSettings: (content as any).recordDaysImageSettings,
    recordDaysTone: (content as any).recordDaysTone,
    recordDaysSong: (content as any).recordDaysSong,
    recordDaysArtist: (content as any).recordDaysArtist,
    recordDaysMessage: (content as any).recordDaysMessage,
    recordDaysBg: (content as any).recordDaysBg,
    recordDaysInk: (content as any).recordDaysInk,
    recordLpImage: (content as any).recordLpImage,
    recordLpImageSettings: (content as any).recordLpImageSettings,
    recordDiscImage: (content as any).recordDiscImage,
    recordDiscImageSettings: (content as any).recordDiscImageSettings,
  }
}

// 영문 디스플레이 폰트 맵
const displayFontMap: Record<string, string> = {
  playfair: "'Playfair Display', serif",
  cinzel: "'Cinzel', serif",
  montserrat: "'Montserrat', sans-serif",
  garamond: "'EB Garamond', serif",
  cormorant: "'Cormorant Garamond', serif",
  greatvibes: "'Great Vibes', cursive",
  lora: "'Lora', serif",
  'made-slab': "'MADELikesSlab', serif",
  italiana: "'Italiana', serif",
  majesty: "'Majesty', serif",
}

const RECORD_DEFAULT_SECTION_ORDER = [
  'trackCouple', 'trackOurJourney', 'trackGallery', 'video',
  'trackWeddingDay', 'guidance', 'bonusTrack', 'gift', 'fanMail', 'rsvp'
]

const RECORD_DEFAULT_BG: Record<string, 'background' | 'sectionBg'> = {
  trackCouple: 'background',
  trackOurJourney: 'background',
  trackGallery: 'sectionBg',
  video: 'background',
  trackWeddingDay: 'background',
  guidance: 'background',
  bonusTrack: 'background',
  gift: 'background',
  fanMail: 'background',
  rsvp: 'background',
}

// ===== Time Format Helper =====
function formatTimeToDisplay(time?: string): string {
  if (!time) return ''
  const [h, m] = time.split(':').map(Number)
  if (isNaN(h)) return ''
  const p = h < 12 ? '오전' : '오후'
  const dh = h === 0 ? 12 : h > 12 ? h - 12 : h
  return m === 0 ? `${p} ${dh}시` : `${p} ${dh}시 ${m}분`
}

// ===== Section list item type =====
interface SectionListItem {
  id: string
  trackNum: number | null
  trackLabel: string // e.g. 'TRACK 01', 'B+', 'ENCORE', ''
  name: string
  duration: string
  divider: React.ReactNode | null
  component: React.ReactNode
}

const SECTION_DURATIONS: Record<string, string> = {
  greeting: '3:42', trackCouple: '2:58', trackOurJourney: '4:15',
  trackGallery: '3:24', video: '3:00', trackWeddingDay: '5:01',
  guidance: '3:10', bonusTrack: '2:33', gift: '1:45',
  fanMail: '2:20', rsvp: '1:30', footer: '',
}

// ===== Main Component =====
function InvitationClientRecordContent({
  invitation: dbInvitation, content, isPaid, isPreview,
  overrideColorTheme, overrideFontStyle, skipIntro, guestInfo, isSample,
}: InvitationClientProps) {
  const invitation = transformToDisplayData(dbInvitation, content)

  const effectiveColorTheme = (overrideColorTheme && overrideColorTheme in colorThemes) ? overrideColorTheme as ColorTheme
    : (invitation?.colorTheme && invitation.colorTheme in colorThemes) ? invitation.colorTheme as ColorTheme : 'record-coral'
  const effectiveFontStyle = (overrideFontStyle && overrideFontStyle in fontStyles) ? overrideFontStyle as FontStyle
    : (invitation?.fontStyle && invitation.fontStyle in fontStyles) ? invitation.fontStyle as FontStyle : 'modern'

  const [currentPage, setCurrentPage] = useState<'cover' | 'main'>(skipIntro ? 'main' : 'cover')
  // 표지 사진 먼저 받기(우선순위 high) → 다 받으면 갤러리 앞쪽을 뒤에서 미리 받기 (본문은 표지를 넘긴 뒤 그려짐)
  const openingPhotoUrl = (() => {
    const st = invitation?.recordIntroStyle
    const cover = extractImageUrl(invitation?.media?.coverImage)
    if (st === 'lp') return extractImageUrl(invitation?.recordLpImage) || cover
    if (st === 'days') return extractImageUrl(invitation?.recordDaysImage) || cover
    return cover || '/images/our-cover.png'
  })()
  if (currentPage === 'cover' && (invitation?.recordIntroStyle === 'lp' || invitation?.recordIntroStyle === 'days')) {
    // LP 가운데 라벨 사진(따로 고른 경우)도 첫 화면에 보임
    preloadOpeningImage(extractImageUrl(invitation?.recordDiscImage))
  }
  if (currentPage === 'cover') preloadOpeningImage(openingPhotoUrl)
  usePrefetchAfter(
    currentPage === 'cover' ? openingPhotoUrl || null : null,
    currentPage === 'cover' ? ((invitation?.gallery?.images || []) as unknown[]).slice(0, 4).map(extractImageUrl) : []
  )

  // 페이지 레벨 핀치줌 방지
  useEffect(() => {
    const preventZoom = (e: TouchEvent) => { if (e.touches.length > 1) e.preventDefault() }
    const preventGesture = (e: Event) => e.preventDefault()
    document.addEventListener('touchmove', preventZoom, { passive: false })
    document.addEventListener('gesturestart', preventGesture, { passive: false } as AddEventListenerOptions)
    document.addEventListener('gesturechange', preventGesture, { passive: false } as AddEventListenerOptions)
    return () => {
      document.removeEventListener('touchmove', preventZoom)
      document.removeEventListener('gesturestart', preventGesture)
      document.removeEventListener('gesturechange', preventGesture)
    }
  }, [])

  // skipIntro prop 변경 시 페이지 전환 (에디터 미리보기용)
  useEffect(() => {
    setCurrentPage(skipIntro ? 'main' : 'cover')
  }, [skipIntro])

  const audioRef = useRef<HTMLAudioElement>(null)
  // 인트로를 누르는 순간 배경음악 시작 — 자동재생을 켠 청첩장만, 하객이 음악을 끈 적 있거나 에디터 미리보기면 그대로
  const startBgm = () => {
    const a = audioRef.current
    if (!a || isPreview || !invitation?.bgm?.enabled || invitation.bgm.autoplay !== true) return
    try { if (localStorage.getItem('musicEnabled') === 'false') return } catch {}
    if (a.paused) a.play().catch(() => {})
  }

  // BGM fade out/in when video plays
  const bgmWasPlayingRef = useRef(false)
  const bgmFadeTimer = useRef<ReturnType<typeof setInterval> | null>(null)

  const handleVideoPlay = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    if (bgmFadeTimer.current) { clearInterval(bgmFadeTimer.current); bgmFadeTimer.current = null }
    bgmWasPlayingRef.current = !audio.paused
    if (audio.paused) return
    const startVol = audio.volume
    let step = 0
    bgmFadeTimer.current = setInterval(() => {
      step++
      audio.volume = Math.max(0, startVol * (1 - step / 10))
      if (step >= 10) {
        clearInterval(bgmFadeTimer.current!); bgmFadeTimer.current = null
        audio.pause(); audio.volume = startVol
      }
    }, 50)
  }, [])

  const handleVideoStop = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    if (bgmFadeTimer.current) { clearInterval(bgmFadeTimer.current); bgmFadeTimer.current = null }
    if (localStorage.getItem('musicEnabled') === 'false') return
    if (bgmWasPlayingRef.current) {
      audio.volume = 0; audio.play()
      let step = 0
      bgmFadeTimer.current = setInterval(() => {
        step++
        audio.volume = Math.min(1, step / 15)
        if (step >= 15) { clearInterval(bgmFadeTimer.current!); bgmFadeTimer.current = null }
      }, 47)
    }
  }, [])

  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(0)
  const [isAudioPlaying, setIsAudioPlaying] = useState(false)

  // D-Day popup state
  const [showDdayPopup, setShowDdayPopup] = useState(false)
  useEffect(() => {
    if (isPreview) return
    if (invitation?.ddayPopup?.enabled) {
      const t = setTimeout(() => setShowDdayPopup(true), 800)
      return () => clearTimeout(t)
    }
  }, [invitation?.ddayPopup?.enabled, isPreview])

  const baseTc = colorThemes[effectiveColorTheme]
  // 사용자 커스텀 색상 오버라이드
  const customAccent = (invitation as any)?.customAccentColor
  const customBodyText = (invitation as any)?.bodyTextColor
  const customAccentText = (invitation as any)?.accentTextColor
  const customBg = (invitation as any)?.customBgColor
  const customCardBg = (invitation as any)?.cardColor
  const customCardText = (invitation as any)?.cardBodyColor
  const customCardAccent = (invitation as any)?.cardAccentColor
  const tc: ColorConfig = {
    ...baseTc,
    ...(customAccent ? { primary: customAccent, accent: customAccent, divider: customAccent + '60' } : {}),
    ...(customBodyText ? { text: customBodyText, gray: customBodyText + 'CC' } : {}),
    ...(customAccentText ? { highlight: customAccentText } : {}),
    ...(customBg ? { background: customBg } : {}),
    ...(customCardBg ? { cardBg: customCardBg } : {}),
  }
  // 카드 본문 색상: 지정 시 카드 내부 텍스트에 사용. 없으면 본문색(tc.text)과 동일.
  tc.cardText = customCardText || tc.text
  // 카드 포인트 색상: 카드 섹션 타이틀 및 중앙 재생 버튼에 사용. 없으면 포인트 컬러(tc.accent)와 동일.
  tc.cardAccent = customCardAccent || tc.accent
  const baseFonts = fontStyles[effectiveFontStyle]
  const isScriptFont = invitation?.displayFont === 'greatvibes'
  const fonts = invitation?.displayFont && displayFontMap[invitation.displayFont]
    ? { ...baseFonts, display: displayFontMap[invitation.displayFont], isScript: isScriptFont }
    : { ...baseFonts, isScript: isScriptFont }
  const dt = (text: string) => isScriptFont ? text.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') : text

  // Track current track via scroll (used in preview/scroll mode)
  const { progressStore, setTrackRef } = useCurrentTrack()

  // === Crossfade state removed - now using normal scroll ===

  // Listen for audio play/pause events
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const onPlay = () => setIsAudioPlaying(true)
    const onPause = () => setIsAudioPlaying(false)
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    return () => { audio.removeEventListener('play', onPlay); audio.removeEventListener('pause', onPause) }
  }, [currentPage])

  useEffect(() => { window.scrollTo(0, 0) }, [currentPage])

  if (!invitation) return null

  const contacts = [
    invitation.groom?.phone && (invitation.groom as any)?.phoneEnabled !== false && { name: invitation.groom.name, phone: invitation.groom.phone, role: '신랑', side: 'groom' as const },
    invitation.groom?.father?.phone && (invitation.groom?.father as any)?.phoneEnabled !== false && { name: invitation.groom.father.name, phone: invitation.groom.father.phone, role: '아버지', side: 'groom' as const },
    invitation.groom?.mother?.phone && (invitation.groom?.mother as any)?.phoneEnabled !== false && { name: invitation.groom.mother.name, phone: invitation.groom.mother.phone, role: '어머니', side: 'groom' as const },
    invitation.bride?.phone && (invitation.bride as any)?.phoneEnabled !== false && { name: invitation.bride.name, phone: invitation.bride.phone, role: '신부', side: 'bride' as const },
    invitation.bride?.father?.phone && (invitation.bride?.father as any)?.phoneEnabled !== false && { name: invitation.bride.father.name, phone: invitation.bride.father.phone, role: '아버지', side: 'bride' as const },
    invitation.bride?.mother?.phone && (invitation.bride?.mother as any)?.phoneEnabled !== false && { name: invitation.bride.mother.name, phone: invitation.bride.mother.phone, role: '어머니', side: 'bride' as const },
  ].filter(Boolean) as { name: string; phone: string; role: string; side: 'groom' | 'bride' }[]

  const accounts = invitation.sectionVisibility?.bankAccounts === false ? [] : [
    invitation.groom?.name && invitation.groom?.bank?.enabled && invitation.groom?.bank?.account && { name: invitation.groom.name, bank: invitation.groom.bank, role: '신랑', side: 'groom' as const },
    (invitation.groom?.father as any)?.bank?.enabled && (invitation.groom?.father as any)?.bank?.account && { name: invitation.groom.father.name, bank: (invitation.groom.father as any).bank, role: '아버지', side: 'groom' as const },
    (invitation.groom?.mother as any)?.bank?.enabled && (invitation.groom?.mother as any)?.bank?.account && { name: invitation.groom.mother.name, bank: (invitation.groom.mother as any).bank, role: '어머니', side: 'groom' as const },
    invitation.bride?.name && invitation.bride?.bank?.enabled && invitation.bride?.bank?.account && { name: invitation.bride.name, bank: invitation.bride.bank, role: '신부', side: 'bride' as const },
    (invitation.bride?.father as any)?.bank?.enabled && (invitation.bride?.father as any)?.bank?.account && { name: invitation.bride.father.name, bank: (invitation.bride.father as any).bank, role: '아버지', side: 'bride' as const },
    (invitation.bride?.mother as any)?.bank?.enabled && (invitation.bride?.mother as any)?.bank?.account && { name: invitation.bride.mother.name, bank: (invitation.bride.mother as any).bank, role: '어머니', side: 'bride' as const },
  ].filter(Boolean) as { name: string; bank: any; role: string; side: 'groom' | 'bride' }[]

  // === Build sectionList for crossfade ===
  const sectionBgMap: Record<string, 'background' | 'sectionBg'> = invitation.magazineSectionBgMap || RECORD_DEFAULT_BG
  const getBg = (id: string) => tc[sectionBgMap[id] || RECORD_DEFAULT_BG[id] || 'background']
  const order = invitation.magazineSectionOrder || RECORD_DEFAULT_SECTION_ORDER
  const trackRefMap: Record<string, number> = {
    trackCouple: 1, trackOurJourney: 2, trackGallery: 3,
    trackWeddingDay: 4, guidance: 5, bonusTrack: 6,
  }
  const numberedTracks = new Set(['trackCouple', 'trackOurJourney', 'trackGallery', 'trackWeddingDay'])
  let trackCounter = 2
  const n = order.length
  const mid = Math.floor(n / 2)
  const getDividerType = (idx: number): 'notes' | 'sideA' | 'sideB' | 'waveform' | 'line' => {
    if (idx === 0) return 'notes'
    if (idx === 1) return 'sideA'
    if (idx === mid - 1) return 'waveform'
    if (idx === mid) return 'sideB'
    return 'line'
  }

  const sectionTrackNames: Record<string, string> = {
    trackCouple: 'THE COUPLE', trackOurJourney: invitation.journeyTitle ?? 'OUR JOURNEY', trackGallery: 'GALLERY',
    video: 'VIDEO', trackWeddingDay: 'THE WEDDING DAY', guidance: 'INFORMATION',
    gift: 'GIFT', fanMail: 'GUESTBOOK', rsvp: 'RSVP',
  }

  // Greeting section = first item
  const sectionList: SectionListItem[] = [
    { id: 'greeting', trackNum: 1, trackLabel: invitation.greetingTitle !== undefined ? (invitation.greetingTitle ? 'TRACK 01' : '') : 'TRACK 01', name: invitation.greetingTitle ?? 'THE BEGINNING', duration: SECTION_DURATIONS['greeting'], divider: null, component: <TrackGreeting invitation={invitation} fonts={fonts} tc={tc} trackRef={setTrackRef(0)} /> },
  ]

  // Special track labels for non-numbered sections
  const specialTrackLabels: Record<string, string> = {
    guidance: 'INFO', gift: 'SIDE B', fanMail: 'SIDE B', rsvp: 'ENCORE', video: 'MV',
  }

  // Build from order
  const so = (invitation as any).styleOverrides as StyleOverrides | undefined
  order.forEach((sectionId: string, idx: number) => {
    if (isHidden(so, sectionId)) return
    const curBg = getBg(sectionId)
    const divType = getDividerType(idx)
    const divider = <SectionDivider type={divType} tc={tc} fonts={fonts} />
    const curTrackNum = numberedTracks.has(sectionId) ? trackCounter++ : null
    const trackLabel = curTrackNum ? `TRACK ${String(curTrackNum).padStart(2, '0')}` : (specialTrackLabels[sectionId] || '')
    const duration = SECTION_DURATIONS[sectionId] || ''
    const soMap: Record<string, string> = {
      trackCouple: 'couple', trackOurJourney: 'story',
      trackGallery: 'gallery', trackWeddingDay: 'location',
      bonusTrack: 'thankYou', fanMail: 'guestbook',
    }
    const padStyle = getSectionPaddingStyle(so, soMap[sectionId] || sectionId, 0, 0)

    let component: React.ReactNode = null
    switch (sectionId) {
      case 'trackCouple':
        component = <TrackCouple invitation={invitation} fonts={fonts} tc={tc} trackRef={setTrackRef(trackRefMap[sectionId])} bgOverride={curBg} trackNumber={curTrackNum || undefined} />
        break
      case 'trackOurJourney':
        if (invitation.sectionVisibility?.interview === false) return
        component = <TrackOurJourney invitation={invitation} fonts={fonts} tc={tc} trackRef={setTrackRef(trackRefMap[sectionId])} bgOverride={curBg} trackNumber={curTrackNum || undefined} />
        break
      case 'trackGallery':
        component = <TrackGallery invitation={invitation} fonts={fonts} tc={tc} onOpenLightbox={(i) => { setLightboxIndex(i); setLightboxOpen(true) }} trackRef={setTrackRef(trackRefMap[sectionId])} bgOverride={curBg} />
        break
      case 'video': {
        const yt = invitation.youtube
        if (!yt?.enabled || !yt?.url) return
        component = <RecordVideoSection invitation={invitation} fonts={fonts} tc={tc} bgOverride={curBg} onPlay={handleVideoPlay} onStop={handleVideoStop} />
        break
      }
      case 'trackWeddingDay':
        component = <TrackWeddingDay invitation={invitation} fonts={fonts} tc={tc} trackRef={setTrackRef(trackRefMap[sectionId])} bgOverride={curBg} trackNumber={curTrackNum || undefined} />
        break
      case 'guidance':
        component = <GuidanceSection invitation={invitation} fonts={fonts} tc={tc} trackRef={setTrackRef(trackRefMap[sectionId])} bgOverride={curBg} />
        break
      case 'bonusTrack':
        component = <BonusTrack invitation={invitation} fonts={fonts} tc={tc} trackRef={setTrackRef(trackRefMap[sectionId])} bgOverride={curBg} />
        break
      case 'gift':
        if (invitation.sectionVisibility?.bankAccounts === false) return
        component = <GiftSection invitation={invitation} fonts={fonts} tc={tc} bgOverride={curBg} />
        break
      case 'fanMail':
        if (invitation.sectionVisibility?.guestbook === false) return
        component = <FanMailSection invitation={invitation} invitationId={dbInvitation.id} fonts={fonts} tc={tc} isSample={isSample} bgOverride={curBg} />
        break
      case 'rsvp':
        if (!invitation.rsvpEnabled) return
        component = <RsvpSection invitation={invitation} invitationId={dbInvitation.id} fonts={fonts} tc={tc} bgOverride={curBg} />
        break
      default:
        return
    }
    // Wrap component with padding override if specified
    const hasSpacing = Object.keys(padStyle).length > 0 && Object.values(padStyle).some(v => v !== 0)
    const wrappedComponent = hasSpacing
      ? <div style={padStyle}>{component}</div>
      : component
    const sectionName = sectionTrackNames[sectionId] || sectionId
    const finalTrackLabel = sectionName === '' ? '' : trackLabel
    sectionList.push({ id: sectionId, trackNum: curTrackNum, trackLabel: finalTrackLabel, name: sectionName, duration, divider, component: wrappedComponent })
  })

  // Footer section = last item
  sectionList.push({ id: 'footer', trackNum: null, trackLabel: '', name: 'END', duration: '', divider: null, component: <RecordFooter invitation={invitation} fonts={fonts} tc={tc} /> })

  // === Crossfade navigation functions ===
  // Navigation functions removed - now using normal scroll

  return (
    <PreviewModeContext.Provider value={!!isPreview}>
    <>
      <style dangerouslySetInnerHTML={{ __html: globalStyles }} />
      <div className="desktop-frame-wrapper">
        {!isPaid && !isPreview && (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '10px 16px', backgroundColor: 'rgba(0,0,0,0.9)' }}>
            <span style={{ color: 'rgba(255,255,255,0.95)', fontSize: '13px', fontWeight: 500 }}>결제 후 워터마크가 제거됩니다</span>
          </div>
        )}
        <div className="mobile-frame">
          <div className="mobile-frame-screen">
            <div className="mobile-frame-content" ref={scrollContainerRef}>
              <WatermarkOverlay isPaid={isPaid || !!isPreview} className="relative w-full min-h-screen">
                <div className="relative w-full min-h-screen overflow-x-hidden" style={{
                  backgroundColor: tc.background,
                  fontFamily: fonts.body, color: tc.text
                }}>
                  {currentPage === 'cover' ? (
                    invitation.recordIntroStyle === 'lp'
                      ? <RecordLpCover invitation={invitation} onEnter={() => { startBgm(); setCurrentPage('main') }} isPreview={!!isPreview} />
                      : invitation.recordIntroStyle === 'days'
                      ? <RecordDaysCover invitation={invitation} onEnter={() => { startBgm(); setCurrentPage('main') }} isPreview={!!isPreview} />
                      : <VinylRecordCover invitation={invitation} fonts={fonts} tc={tc} onEnter={() => setCurrentPage('main')} colorTheme={effectiveColorTheme} />
                  ) : isPreview ? (
                    /* === Editor preview: scroll layout with unified track headers === */
                    <>
                      <WithProgress store={progressStore} render={(progress, currentTrack) => <RecordHeader invitation={invitation} fonts={fonts} tc={tc} currentTrack={currentTrack} progress={progress} />} />
                      {sectionList.map((section) => (
                        <div key={section.id} className="crossfade-track-page" style={{ minHeight: 'auto' }}>
                          {/* Unified track header */}
                          {section.id !== 'footer' && section.trackLabel && (
                            <div className="crossfade-track-header" style={{ paddingTop: '20px', paddingBottom: '8px' }}>
                              <div style={{ fontFamily: fonts.display, fontSize: '8px', letterSpacing: '4px', color: tc.primary, opacity: 0.7, marginBottom: '8px' }}>
                                {dt(section.trackLabel)}
                              </div>
                              <h2 style={{ fontFamily: fonts.display, fontSize: '22px', fontWeight: 300, letterSpacing: '3px', color: tc.primary, margin: '0 0 8px' }}>
                                {dt(section.name)}
                              </h2>
                              {section.duration && (
                                <div style={{ fontFamily: fonts.display, fontSize: '9px', letterSpacing: '2px', color: tc.gray }}>
                                  {section.duration}
                                </div>
                              )}
                            </div>
                          )}
                          {/* Divider + section content */}
                          <div className="crossfade-track-content">
                            {section.divider}
                            {section.component}
                          </div>
                        </div>
                      ))}
                    </>
                  ) : (
                    /* === Guest view: normal scroll === */
                    <>
                      <WithProgress store={progressStore} render={(progress, currentTrack) => <RecordHeader invitation={invitation} fonts={fonts} tc={tc} currentTrack={currentTrack} progress={progress} isCrossfade={false} />} />
                      <div
                        className="crossfade-container"
                        style={{ flex: 1 }}
                      >
                        {sectionList.map((section, idx) => {
                          const revealMargin = ['fanMail', 'rsvp'].includes(section.id) ? '0px 0px -50% 0px'
                            : section.id === 'trackCouple' ? '0px 0px -55% 0px'
                            : section.id === 'footer' ? '0px 0px -15% 0px' : undefined
                          return (
                          <div
                            key={section.id}
                            className="crossfade-page"
                          >
                            <RevealSection margin={revealMargin}>
                            <div className="crossfade-track-page">
                              <div className="crossfade-track-spacer" />
                              {/* Unified track header - skip for footer */}
                              {section.id !== 'footer' && section.trackLabel && (
                                <div className="crossfade-track-header">
                                  <div style={{ fontFamily: fonts.display, fontSize: '8px', letterSpacing: '4px', color: tc.primary, opacity: 0.7, marginBottom: '8px' }}>
                                    {dt(section.trackLabel)}
                                  </div>
                                  <h2 style={{ fontFamily: fonts.display, fontSize: '22px', fontWeight: 300, letterSpacing: '3px', color: tc.primary, margin: '0 0 8px' }}>
                                    {dt(section.name)}
                                  </h2>
                                  {section.duration && (
                                    <div style={{ fontFamily: fonts.display, fontSize: '9px', letterSpacing: '2px', color: tc.gray }}>
                                      {section.duration}
                                    </div>
                                  )}
                                </div>
                              )}
                              {/* Section content */}
                              <div className="crossfade-track-content">
                                {section.component}
                              </div>
                              <div className="crossfade-track-spacer" />
                            </div>
                            </RevealSection>
                            {/* Divider between sections - skip for last section */}
                            {idx < sectionList.length - 1 && (
                              <div style={{ height: '1px', background: tc.divider, margin: '0 24px' }} />
                            )}
                          </div>
                          )
                        })}
                      </div>
                    </>
                  )}
                  {invitation.bgm?.enabled && invitation.bgm?.url && (
                    <audio ref={audioRef} loop preload="none"><source src={invitation.bgm.url} type="audio/mpeg" /></audio>
                  )}
                </div>
              </WatermarkOverlay>
            </div>
            <div className="mobile-frame-fixed-ui">
              {currentPage === 'main' && !isPreview && (
                <>
                  <GuestFloatingButton themeColors={tc} fonts={fonts} openModal="none" onModalClose={() => {}} showTooltip={false} scrollContainerRef={scrollContainerRef}
                    showLocation={invitation.wedding?.showVenue !== false}
                    navStyle={content?.navStyle || 'hamburger'}
                    invitation={{ venue_name: invitation.wedding?.showVenue !== false ? (invitation.wedding?.venue?.name || '') : '', venue_address: invitation.wedding?.showVenue !== false ? (invitation.wedding?.venue?.address || '') : '', contacts, accounts,
                      directions: invitation.wedding?.showVenue !== false ? invitation.wedding?.directions : undefined, rsvpEnabled: invitation.rsvpEnabled, rsvpAllowGuestCount: invitation.rsvpAllowGuestCount,
                      rsvpMealOption: invitation.rsvpMealOption, rsvpShuttleOption: invitation.rsvpShuttleOption, rsvpAfterPartyOption: invitation.rsvpAfterPartyOption, rsvpOptionTitles: invitation.rsvpOptionTitles, rsvpNotice: invitation.rsvpNotice,
                      rsvpPhoneOption: invitation.rsvpPhoneOption, rsvpSideDetail: invitation.rsvpSideDetail, rsvpSideDetailOptions: invitation.rsvpSideDetailOptions, rsvpMessagePlaceholder: invitation.rsvpMessagePlaceholder,
                      invitationId: dbInvitation.id, groomName: invitation.groom?.name || '', brideName: invitation.bride?.name || '',
                      weddingDate: invitation.wedding?.showDate !== false ? (invitation.wedding?.date || '') : '', weddingTime: invitation.wedding?.showDate !== false ? (invitation.wedding?.timeDisplay || invitation.wedding?.time || '') : '',
                      thumbnailUrl: content?.meta?.kakaoThumbnail || content?.meta?.ogImage || extractImageUrl(invitation.media?.coverImage) || extractImageUrl(invitation.gallery?.images?.[0]) || '',
                      shareTitle: content?.meta?.title, shareDescription: content?.meta?.description, kakaoThumbnailRatio: content?.meta?.kakaoThumbnailRatio }} />
                  <WithProgress store={progressStore} render={(progress, currentTrack) => <MiniPlayerBar currentTrack={currentTrack} progress={progress} isAudioPlaying={isAudioPlaying} fonts={fonts} tc={tc} />} />
                </>
              )}
              {currentPage === 'main' && isPreview && (
                <WithProgress store={progressStore} render={(progress, currentTrack) => <MiniPlayerBar currentTrack={currentTrack} progress={progress} isAudioPlaying={isAudioPlaying} fonts={fonts} tc={tc} />} />
              )}
              {invitation.bgm?.enabled && invitation.bgm?.url && (
                <MusicToggle audioRef={audioRef} isVisible={currentPage === 'main'} shouldAutoPlay={currentPage === 'main' && invitation.bgm?.autoplay === true} tc={tc} showNotification={invitation.bgm?.showNotification} notificationText={invitation.bgm?.notificationText} />
              )}
              <GalleryLightbox images={invitation.gallery?.images || []} isOpen={lightboxOpen} initialIndex={lightboxIndex} onClose={() => setLightboxOpen(false)} zoomEnabled={invitation.gallery?.zoomEnabled === true} />
            </div>
          </div>
        </div>
      </div>
      {showDdayPopup && invitation?.ddayPopup?.enabled && invitation.wedding?.showDate !== false && (
        <DdayPopupOverlay
          data={invitation.ddayPopup}
          weddingDate={invitation.wedding?.date}
          isPreview={isPreview}
          onDismiss={() => setShowDdayPopup(false)}
          pointColor={tc.accent}
          fontFamily={resolveKoreanFontFamily(invitation.fontStyle)}
        />
      )}
    </>
    </PreviewModeContext.Provider>
  )
}

function InvitationErrorFallback({ resetError }: { resetError: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-6 text-center" style={{ backgroundColor: '#FAF7F4' }}>
      <h2 className="text-lg font-medium mb-2" style={{ color: '#3D3D3D' }}>청첩장을 불러오는 중 오류가 발생했습니다</h2>
      <p className="text-sm text-gray-400 mb-4">잠시 후 다시 시도해주세요</p>
      <button onClick={resetError} className="px-4 py-2 text-sm rounded-lg" style={{ background: '#E89B8F', color: '#FFFFFF' }}>다시 시도</button>
    </div>
  )
}

export default function InvitationClientRecord(props: InvitationClientProps) {
  return (
    <ErrorBoundary fallback={<InvitationErrorFallback resetError={() => window.location.reload()} />}>
      {/* 글자 간격 — 고딕 글꼴일 때만 본문을 살짝 좁게(명조 · 손글씨는 그대로). 따로 정한 곳은 그대로 · display: contents 라 배치엔 영향 없음 */}
      <div style={{ display: 'contents', letterSpacing: bodyTracking(props.overrideFontStyle || props.content?.fontStyle, 'modern') }}>
        <InvitationClientRecordContent {...props} />
      </div>
    </ErrorBoundary>
  )
}
