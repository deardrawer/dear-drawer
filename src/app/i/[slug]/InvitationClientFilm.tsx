'use client'
import GuestbookOwnActions, { GuestbookPasswordField } from '@/components/invitation/GuestbookOwnActions'
import { saveKeyFromResponse } from '@/lib/guestbookKeys'

import { useState, useEffect, useRef, useCallback, Fragment } from 'react'
import GuestFloatingButton from '@/components/invitation/GuestFloatingButton'
import { WatermarkOverlay } from '@/components/ui/WatermarkOverlay'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import CroppedImageDiv from '@/components/ui/CroppedImageDiv'
import type { Invitation } from '@/types/invitation'
import type { InvitationContent } from '@/store/editorStore'
import { getSectionPaddingStyle, isHidden, type StyleOverrides } from '@/lib/styleOverrides'
import DdayPopupOverlay from '@/components/dday/DdayPopupOverlay'
import { resolveKoreanFontFamily } from '@/app/editor/the-simple/fontOptions'
import { normalizeDdayPopup } from '@/lib/ddayPopupNormalize'
import '@/components/dday/dday-popup.css'
import { YouTubeLite } from '@/components/invitation/YouTubeLite'
import ZoomableImage from '@/components/invitation/ZoomableImage'
import { FRAME_EN_FONTS, FRAME_KO_FONTS, FRAME_FONTS_HREF } from '@/lib/filmFrameFonts'
import { FilmDotsCover } from '@/components/invitation/film/FilmDotsCover'
import { FilmOttCover, FilmTicketCover } from '@/components/invitation/film/FilmDaysCovers'
import { parseDateOnly } from '@/lib/dateOnly'
import { preloadOpeningImage, usePrefetchAfter } from '@/lib/imageLoading'

import { bodyTracking } from '@/lib/fontTracking'
// ===== Types =====
type ColorTheme = 'classic-rose' | 'modern-black' | 'romantic-blush' | 'nature-green' | 'luxury-navy' | 'sunset-coral' | 'film-dark' | 'film-light'
interface ColorConfig { primary: string; secondary: string; accent: string; background: string; sectionBg: string; cardBg: string; divider: string; text: string; gray: string; highlight?: string; cardText?: string; cardGray?: string }

const colorThemes: Record<ColorTheme, ColorConfig> = {
  'classic-rose': { primary: '#C41050', secondary: '#B8956A', accent: '#B8956A', background: '#FFF8F5', sectionBg: '#FFE8E8', cardBg: '#FFFFFF', divider: '#d4b896', text: '#3d3d3d', gray: '#555555' },
  'modern-black': { primary: '#111111', secondary: '#555555', accent: '#111111', background: '#FFFFFF', sectionBg: '#F1F3F5', cardBg: '#FFFFFF', divider: '#CCCCCC', text: '#3d3d3d', gray: '#555555', highlight: '#888888' },
  'romantic-blush': { primary: '#A67A7A', secondary: '#8a7068', accent: '#8a7068', background: '#FDF8F6', sectionBg: '#F8EFEC', cardBg: '#FFFFFF', divider: '#D4C4BC', text: '#3d3d3d', gray: '#555555' },
  'nature-green': { primary: '#3A5A3A', secondary: '#6A7A62', accent: '#5A7A52', background: '#F5F7F4', sectionBg: '#EBF0E8', cardBg: '#FFFFFF', divider: '#A8B5A0', text: '#3d3d3d', gray: '#555555', highlight: '#5A8A52' },
  'luxury-navy': { primary: '#0f2035', secondary: '#8A6A3A', accent: '#8A6A3A', background: '#F8F9FA', sectionBg: '#E8ECF0', cardBg: '#FFFFFF', divider: '#C9A96E', text: '#3d3d3d', gray: '#555555', highlight: '#8A6A3A' },
  'sunset-coral': { primary: '#B85040', secondary: '#B88060', accent: '#B8683A', background: '#FFFAF7', sectionBg: '#FFEEE5', cardBg: '#FFFFFF', divider: '#E8A87C', text: '#3d3d3d', gray: '#555555' },
  'film-dark': {
    primary: '#E8E4DF',
    secondary: '#2C2C2E',
    accent: '#D4838F',
    background: '#111111',
    sectionBg: '#111111',
    cardBg: '#FFFFFF',
    divider: '#2A2A2A',
    text: '#E8E4DF',
    gray: '#555555',
    cardText: '#2A2A2A',
    cardGray: '#555555',
  },
  'film-light': {
    primary: '#1A1A1A',
    secondary: '#F5F5F5',
    accent: '#B8977E',
    background: '#FFFFFF',
    sectionBg: '#F8F6F3',
    cardBg: '#FFFFFF',
    divider: '#E5E0DA',
    text: '#1A1A1A',
    gray: '#555555',
  },
}

// Accent color → light tint utility (blend with white)
function getAccentTint(hex: string, whiteMix: number): string {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  const tr = Math.round(r + (255 - r) * whiteMix)
  const tg = Math.round(g + (255 - g) * whiteMix)
  const tb = Math.round(b + (255 - b) * whiteMix)
  return `#${tr.toString(16).padStart(2, '0')}${tg.toString(16).padStart(2, '0')}${tb.toString(16).padStart(2, '0')}`
}


type FontStyle = 'classic' | 'modern' | 'romantic' | 'contemporary' | 'luxury' | 'gulim' | 'adulthand' | 'neathand' | 'roundhand' | 'roundgothic' | 'suit' | 'myungjo' | 'dandi' | 'film'
interface FontConfig { display: string; displayKr: string; body: string; scale?: number; ds?: number }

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
  film: { display: "'Playfair Display', serif", displayKr: "'Inter', sans-serif", body: "'Inter', sans-serif" },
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
  const threshold = options?.threshold ?? 0.1
  const rootMargin = options?.rootMargin ?? '0px 0px -50% 0px'
  const ref = useRef<HTMLDivElement>(null)
  const [isVisible, setIsVisible] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    // 에디터 프리뷰에서는 IntersectionObserver가 동작하지 않으므로 즉시 reveal
    if (el.closest('.film-preview-mode')) { setIsVisible(true); return }
    const scrollEl = el.closest('.mobile-frame-content') as HTMLElement | null
    const scrollRoot = scrollEl && scrollEl.scrollHeight > scrollEl.clientHeight + 1 ? scrollEl : null
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setIsVisible(true) }, { threshold, root: scrollRoot, rootMargin })
    observer.observe(el)
    return () => observer.disconnect()
  }, [threshold, rootMargin])
  return { ref, isVisible }
}

// ===== Section Reveal Wrapper =====
function RevealSection({ children, className, style, sectionKey, margin, bare }: { children: React.ReactNode; className: string; style: React.CSSProperties; sectionKey: string; margin?: string; bare?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [revealed, setRevealed] = useState(false)
  const rm = margin || '0px 0px -30% 0px'
  useEffect(() => {
    const el = ref.current
    if (!el) return
    // 에디터 프리뷰에서는 즉시 reveal
    if (el.closest('.film-preview-mode')) { setRevealed(true); return }
    const scrollRoot = el.closest('.mobile-frame-content') || null
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setRevealed(true); observer.disconnect() }
    }, { threshold: 0.01, root: scrollRoot, rootMargin: rm })
    observer.observe(el)
    return () => observer.disconnect()
  }, [rm])
  const revealClass = bare ? '' : ` film-reveal${revealed ? ' revealed' : ''}`
  return (
    <div ref={ref} className={`${className}${revealClass}`} style={style} data-revealed={revealed}>
      {children}
    </div>
  )
}

// Hook: 지금 화면 근처에 있는지 (들어오면 true, 벗어나면 false)
// 화면 밖에서도 계속 도는 애니메이션·타이머를 멈춰, 빠르게 스크롤할 때 폰이 다른 일로 바쁘지 않게
function useOnScreen(elRef: React.RefObject<HTMLElement | null>, margin = 200) {
  const [onScreen, setOnScreen] = useState(true)
  useEffect(() => {
    const el = elRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    if (el.closest('.film-preview-mode')) return
    const scrollEl = el.closest('.mobile-frame-content') as HTMLElement | null
    const root = scrollEl && scrollEl.scrollHeight > scrollEl.clientHeight + 1 ? scrollEl : null
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { root, rootMargin: `${margin}px 0px ${margin}px 0px` })
    observer.observe(el)
    return () => observer.disconnect()
  }, [elRef, margin])
  return onScreen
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

// ===== Scene Cut (clean divider) =====
function SceneCut({ from: _from, to: _to }: { from?: string; to?: string } = {}) {
  // 섹션 간 배경색 전환은 각 섹션의 backgroundColor로 처리되므로 별도 구분선 불필요
  return null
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

// ===== Frame Intro Cover (사진 프레임) =====
type FrameBox = { x: number; y: number; w: number; h: number }
// outer: 프레임 그림이 차지하는 위·아래 끝 (무대 높이 %) — 글자를 프레임 가장자리 기준으로 띄운다
const FILM_FRAME_CFG: Record<string, { box: FrameBox; outer: { top: number; bottom: number }; slots?: FrameBox[] }> = {
  '10': { box: { x: 20.9, y: 35.6, w: 58.2, h: 28.6 }, outer: { top: 26.72, bottom: 73.23 } },
  '4': { box: { x: 31.4, y: 32.6, w: 37.2, h: 34.7 }, outer: { top: 26.93, bottom: 73.07 } },
  '9': { box: { x: 21.9, y: 24.2, w: 62.6, h: 46.8 }, outer: { top: 21.88, bottom: 78.18 } },
  '5': { box: { x: 18.1, y: 37.6, w: 63.7, h: 24.9 }, outer: { top: 33.85, bottom: 66.15 } },
  '12': { box: { x: 25.2, y: 33.4, w: 48.7, h: 33.1 }, outer: { top: 30.99, bottom: 68.96 } },
  '8': { box: { x: 27.7, y: 26.9, w: 44.4, h: 51.2 }, outer: { top: 25.31, bottom: 79.64 }, slots: [{ x: 27.8, y: 26.9, w: 44.3, h: 25.1 }, { x: 27.7, y: 52.9, w: 44.4, h: 25.1 }] },
}
// 배경 종이 결 — 고운 입자(어둡게 얹힘) + 밝은 섬유 반점(밝게 얹힘)
const FRAME_PAPER_TEXTURE = "data:image/svg+xml;utf8," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='3' seed='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.3  0 0 0 0 0.28  0 0 0 0 0.26  0 0 0 0.6 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>")
const FRAME_PAPER_FIBER = "data:image/svg+xml;utf8," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.12 0.35' numOctaves='2' seed='11' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.5 -0.2'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>")
// 배경 니트(저지) 결 — 세로로 촘촘한 골 + 세로로 늘어진 실 얼룩
const FRAME_KNIT_NOISE = "data:image/svg+xml;utf8," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.7 0.16' numOctaves='2' seed='4' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.3  0 0 0 0 0.25  0 0 0 0 0.22  0 0 0 0.45 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>")
const FRAME_TEXTURE_STYLE: Record<string, React.CSSProperties> = {
  paper: { backgroundImage: `url("${FRAME_PAPER_TEXTURE}")`, backgroundSize: '200px 200px', opacity: 0.5 },
  knit: { backgroundImage: `repeating-linear-gradient(90deg, rgba(60,40,35,0.16) 0 0.8px, rgba(255,255,255,0.10) 0.8px 1.6px, rgba(60,40,35,0.05) 1.6px 2.2px), url("${FRAME_KNIT_NOISE}")`, backgroundSize: 'auto, 240px 240px', opacity: 0.6 },
}
const FILM_FRAME_ANIM_CSS = `
@keyframes ffZoom { 0%{opacity:0;transform:scale(1.13);filter:blur(6px)} 55%{opacity:1} 100%{opacity:1;transform:scale(1);filter:blur(0)} }
@keyframes ffUp { 0%{opacity:0;transform:translateY(20px);filter:blur(4px)} 100%{opacity:1;transform:translateY(0);filter:blur(0)} }
@keyframes ffLetter { 0%{opacity:0;letter-spacing:.5em;transform:translateY(12px)} 100%{opacity:1;letter-spacing:.22em;transform:translateY(0)} }
`

function FilmFrameCover({ invitation, fonts, tc, onEnter, isPreview }: {
  invitation: any; fonts: FontConfig; tc: ColorConfig; onEnter: () => void; isPreview?: boolean
}) {
  const frameId = (invitation.filmFrameId as string) || '10'
  const cfg = FILM_FRAME_CFG[frameId] || FILM_FRAME_CFG['10']
  const box = cfg.box
  const colorMode = (invitation.filmFrameColorMode as string) || 'original'
  const frameColor = (invitation.filmFrameColor as string) || '#ffffff'
  const textColor = (invitation.filmFrameTextColor as string) || '#726565'
  const bgColor = (invitation.filmFrameBgColor as string) || '#e3e0d9'
  const frameUrl = `/frames/frame-${frameId}.webp`
  const holecropUrl = `/frames/frame-${frameId}-holecrop.webp`

  const coverImage = invitation.media?.coverImage || ''
  const cs = invitation.media?.coverImageSettings || {}
  const image2 = invitation.filmFrameImage2 || coverImage
  const slotImgs = [coverImage, image2]
  const slotSettings = [cs, invitation.filmFrameImage2Settings || {}]

  const w = invitation.wedding
  const weddingDate = w?.date ? parseDateOnly(w.date) : new Date()
  const dateStr = `${weddingDate.getFullYear()}.${String(weddingDate.getMonth() + 1).padStart(2, '0')}.${String(weddingDate.getDate()).padStart(2, '0')}`
  const groomName = invitation.groom?.nameEn || invitation.groom?.name || ''
  const brideName = invitation.bride?.nameEn || invitation.bride?.name || ''
  const venueName = invitation.wedding?.venue?.name || ''
  const hasEn = !!(invitation.groom?.nameEn && invitation.bride?.nameEn)
  const frameTitle = invitation.filmFrameTitle ? invitation.filmFrameTitle : `${groomName} & ${brideName}`
  const frameLabel = invitation.filmFrameLabel != null ? invitation.filmFrameLabel : 'SAVE THE DATE'
  // 커스텀 문구에 한글 포함 시 한글 폰트 사용
  const titleHasKo = /[가-힣]/.test(frameTitle)
  // 영문·한글 글꼴을 따로 고를 수 있다 (비우면 템플릿 기본)
  const enF = FRAME_EN_FONTS.find(f => f.id === invitation.filmFrameFontEn) || FRAME_EN_FONTS[0]
  const koF = FRAME_KO_FONTS.find(f => f.id === invitation.filmFrameFontKo) || FRAME_KO_FONTS[0]
  const enFont = enF.family || fonts.display
  const koFont = koF.family || fonts.displayKr
  // 손글씨 영문 글꼴은 작은 대문자 라벨에서 읽히지 않아 라벨은 세리프 대문자로
  const labelFont = enF.script ? "'Cormorant Garamond', serif" : enFont
  // 영문 글꼴을 직접 고르면 문구에 한글이 없는 한 영문 글꼴 (영문 이름칸이 비어 있어도 직접 쓴 영문 문구에 반영)
  // '기본'이면 예전 규칙 그대로 → 이미 발행된 청첩장 모양은 바뀌지 않는다
  const nameFont = titleHasKo ? koFont : (hasEn || enF.family) ? enFont : koFont
  useEffect(() => {
    if ((!enF.family && !koF.family) || document.querySelector('link[data-frame-fonts]')) return
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = FRAME_FONTS_HREF; l.setAttribute('data-frame-fonts', '1')
    document.head.appendChild(l)
  }, [enF.family, koF.family])

  const CB = 'cubic-bezier(.16,1,.3,1)'
  // 폰 화면 캡처(폭 1032) 기준 크기 — 무대 폭에 비례해 어느 폰에서든 같은 비율
  const u = (px: number) => `${(px / 10.32).toFixed(3)}cqw`
  const outer = cfg.outer
  // 글자까지 포함한 전체 묶음이 화면 위아래 여백이 비슷하게 오도록 무대를 살짝 올림 (프레임이 큰 디자인은 덜 올림)
  const lift = ({ '9': 27, '8': 40 } as Record<string, number>)[frameId] ?? 53
  // 무대(9:16)가 화면보다 길면 위아래가 잘리므로, 아래 글자 묶음은 실제 보이는 화면 안에서 끝나게
  const visibleBottom = `max(14px, calc((${(100 * 16 / 9).toFixed(2)}cqw - ${isPreview ? '660px' : '100dvh'}) / 2 + 14px - ${u(lift)}))`
  // 날짜 옆 요일 (2027.09.25 Sat.) · 장소 줄 앞에 예식 시간 (오후 1시 30분 | 더채플앳청담)
  const dayAbbr = w?.date ? ['Sun.', 'Mon.', 'Tue.', 'Wed.', 'Thu.', 'Fri.', 'Sat.'][weddingDate.getDay()] : ''
  const timeStr = w?.showDate !== false ? (w?.timeDisplay || w?.time || '') : ''
  const placeStr = w?.showVenue !== false ? venueName : ''
  // 프레임이 바닥 위에 놓인 듯한 은은한 그림자 (오벌은 테두리가 두꺼워 더 약하게)
  const frameShadow = frameId === '9'
    ? 'drop-shadow(0 6px 12px rgba(70, 52, 40, 0.09)) drop-shadow(0 1px 2px rgba(70, 52, 40, 0.06))'
    : 'drop-shadow(0 12px 22px rgba(70, 52, 40, 0.16)) drop-shadow(0 2px 4px rgba(70, 52, 40, 0.10))'

  return (
    <div onClick={onEnter} className="relative w-full" style={{ height: isPreview ? '660px' : '100dvh', overflow: 'hidden', background: bgColor, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
      <style dangerouslySetInnerHTML={{ __html: FILM_FRAME_ANIM_CSS }} />
      {/* 배경 질감 — 종이(기본) · 니트 (편집기에서 선택) */}
      <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', mixBlendMode: 'multiply', ...(FRAME_TEXTURE_STYLE[invitation.filmFrameTexture as string] || FRAME_TEXTURE_STYLE.paper) }} />
      {invitation.filmFrameTexture !== 'knit' && <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', backgroundImage: `url("${FRAME_PAPER_FIBER}")`, backgroundSize: '300px 300px', mixBlendMode: 'screen', opacity: 0.35 }} />}
      {/* 스테이지 (9:16, 너비 100% = 좌우 꽉) */}
      <div style={{ position: 'relative', flexShrink: 0, width: '100%', aspectRatio: '9 / 16', containerType: 'inline-size', transform: `translateY(calc(-1 * ${u(lift)}))` }}>
        {/* 무대: 프레임+사진 시네마 줌 */}
        <div style={{ position: 'absolute', inset: 0, animation: `ffZoom 3.6s ${CB} both` }}>
          {cfg.slots ? (
            cfg.slots.map((s, i) => (
              <div key={i} style={{ position: 'absolute', left: `${s.x}%`, top: `${s.y}%`, width: `${s.w}%`, height: `${s.h}%`, overflow: 'hidden' }}>
                {slotImgs[i] && <CroppedImageDiv src={slotImgs[i]} crop={slotSettings[i]} className="w-full h-full" />}
              </div>
            ))
          ) : (
            <div style={{ position: 'absolute', left: `${box.x}%`, top: `${box.y}%`, width: `${box.w}%`, height: `${box.h}%`, overflow: 'hidden', WebkitMaskImage: `url(${holecropUrl})`, maskImage: `url(${holecropUrl})`, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' }}>
              {coverImage && <CroppedImageDiv src={coverImage} crop={cs} className="w-full h-full" />}
            </div>
          )}
          {/* 프레임 오버레이 */}
          {colorMode === 'original' ? (
            <img src={frameUrl} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', pointerEvents: 'none', filter: frameShadow }} />
          ) : (
            <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', filter: frameShadow }}>
              <div style={{ position: 'absolute', inset: 0, isolation: 'isolate', WebkitMaskImage: `url(${frameUrl})`, maskImage: `url(${frameUrl})`, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' }}>
                <div style={{ position: 'absolute', inset: 0, background: frameColor }} />
                <img src={frameUrl} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', mixBlendMode: 'multiply' }} />
              </div>
            </div>
          )}
        </div>
        {/* 상단 글자 — 이름 아래가 프레임 위 끝에서 80 떨어지게 */}
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: `calc(${100 - outer.top}% + ${u(80)})`, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', color: textColor, padding: '0 20px' }}>
          {frameLabel && <div style={{ fontFamily: labelFont, fontSize: u(28), letterSpacing: '.22em', fontWeight: 600, lineHeight: 1.2, animation: `ffLetter 2.1s ${CB} 1.3s both` }}>{frameLabel}</div>}
          {frameTitle && <div style={{ fontFamily: nameFont, fontSize: u(68), letterSpacing: '.04em', lineHeight: 1.15, marginTop: frameLabel ? u(30) : 0, whiteSpace: 'pre-line', animation: `ffUp 1.9s ${CB} 2.1s both` }}>{frameTitle}</div>}
        </div>
        {/* 하단 글자 — 날짜는 프레임 아래 끝에서 88, 장소는 날짜 아래 20, 안내 버튼은 장소 아래 56 (버튼 아래 여백이 위쪽과 균형 맞게)
            (프레임이 커서 자리가 모자라면 간격이 함께 줄어 버튼이 화면 밖으로 나가지 않음) */}
        <div style={{ position: 'absolute', left: 0, right: 0, top: `${outer.bottom}%`, bottom: visibleBottom, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', color: textColor, padding: '0 20px' }}>
          <div style={{ flex: '0 1 auto', height: u(88), minHeight: u(24) }} />
          {w?.showDate !== false && <div style={{ flex: 'none', fontFamily: enFont, fontSize: u(54), fontStyle: 'italic', lineHeight: 1.2, animation: `ffUp 1.9s ${CB} 2.9s both` }}>{dateStr}{dayAbbr && <> {dayAbbr}</>}</div>}
          {w?.showDate !== false && (timeStr || placeStr) && <div style={{ flex: '0 1 auto', height: u(20), minHeight: 4 }} />}
          {(timeStr || placeStr) && (
            <div style={{ flex: 'none', fontFamily: koF.family || fonts.body, fontSize: u(33), letterSpacing: '.06em', lineHeight: 1.3, animation: `ffUp 1.9s ${CB} 3.5s both` }}>
              {timeStr}
              {timeStr && placeStr && <span style={{ display: 'inline-block', width: '1px', height: '0.8em', background: 'currentColor', opacity: 0.45, margin: '0 0.7em', verticalAlign: '-0.05em' }} />}
              {placeStr}
            </div>
          )}
          <div style={{ flex: '0 1 auto', height: u(56), minHeight: u(20) }} />
          <FilmTapCue text="화면을 눌러 청첩장을 열어주세요" color={textColor} show delay={5.4}
            wrapStyle={{ position: 'static', flex: 'none' }} pillStyle={{ fontSize: u(27), padding: `${u(20)} ${u(46)}` }} />
          <div style={{ flex: '1 1 0' }} />
        </div>
      </div>
    </div>
  )
}

/** 인트로 화면 아래 '화면을 눌러…' 안내 (프레임·포토부스 공용) */
function FilmTapCue({ text, color, show, delay = 0, wrapStyle, pillStyle }: { text: string; color: string; show: boolean; delay?: number; wrapStyle?: React.CSSProperties; pillStyle?: React.CSSProperties }) {
  const dark = boothIsDark(color)   // 글자색이 어두우면 밝은 알약, 밝으면 어두운 알약
  // 처음부터 show 인 경우 CSS transition 이 돌지 않아 바로 보이던 문제 → 타이머로 연출이 끝난 뒤 켠다
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!show) return
    const t = setTimeout(() => setReady(true), delay * 1000)
    return () => clearTimeout(t)
  }, [show, delay])
  const on = show && ready
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 22, display: 'flex', justifyContent: 'center', pointerEvents: 'none', zIndex: 5,
      opacity: on ? 1 : 0, transition: 'opacity .8s ease', ...wrapStyle }}>
      <span style={{ padding: '6px 14px', borderRadius: 999, fontFamily: "'Noto Sans KR', sans-serif", fontSize: 11.5, letterSpacing: '.02em',
        color, background: dark ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.28)', backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)',
        animation: on ? 'ftCue 2s ease-in-out infinite' : undefined, ...pillStyle }}>{text}</span>
      <style dangerouslySetInnerHTML={{ __html: '@keyframes ftCue{0%,100%{opacity:.7;transform:translateY(0)}50%{opacity:1;transform:translateY(-2px)}}' }} />
    </div>
  )
}

// ===== Photo Booth Cover =====
// 포토부스 스트립: 하늘빛 바탕에 타자기 글씨로 이름·날짜를 흩어 놓고, 오른쪽에 세 컷 스트립.
// 처음엔 스트립이 비어 있고, 하객이 누르면 칸마다 3·2·1 카운트다운 → 플래시 → 사진이 현상된다. 다 찍힌 뒤 누르면 본문으로.
const FILM_BOOTH_CSS = `
@keyframes fbFlash { 0%{opacity:.95} 100%{opacity:0} }
@keyframes fbHint { 0%,100%{opacity:.55} 50%{opacity:1} }
`
const BOOTH_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const BOOTH_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
function boothIsDark(hex: string) {
  const h = (hex || '').replace('#', '')
  if (h.length < 6) return false
  const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16))
  return r * 0.299 + g * 0.587 + b * 0.114 < 140
}
/** 이름 → [이름, 성]: 영문은 'Jihoon Han' 처럼 띄어 쓴 마지막 단어를 성으로, 한글은 첫 글자를 성으로 */
function boothSplitName(en: string | undefined, ko: string | undefined): [string, string] {
  const e = (en || '').trim()
  if (e) { const p = e.split(/\s+/); return p.length > 1 ? [p.slice(0, -1).join(' '), p[p.length - 1]] : [e, ''] }
  // 한글 이름은 성·이름을 나누지 않고 그대로 (두 글자 이름이 '준 민'처럼 뒤집히지 않게)
  return [(ko || '').trim(), '']
}
function FilmBoothCover({ invitation, onEnter, isPreview }: {
  invitation: any; fonts: FontConfig; tc: ColorConfig; onEnter: () => void; isPreview?: boolean
}) {
  useEffect(() => {
    if (document.querySelector('link[data-booth-font]')) return
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.setAttribute('data-booth-font', '1')
    l.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&display=swap'
    document.head.appendChild(l)
  }, [])
  const bg = (invitation.filmBoothBgColor as string) || '#BFD0DD'
  const dark = boothIsDark(bg)
  const ink = dark ? '#EEF1F3' : '#1C2024'
  const MONO = "'IBM Plex Mono', 'Courier New', monospace"

  const cover = invitation.media?.coverImage || ''
  const imgs: string[] = Array.isArray(invitation.filmBoothImages) ? invitation.filmBoothImages : []
  const crops: any[] = Array.isArray(invitation.filmBoothImageSettings) ? invitation.filmBoothImageSettings : []
  const shots = [0, 1, 2].map(i => ({ src: imgs[i] || cover, crop: imgs[i] ? (crops[i] || {}) : (invitation.media?.coverImageSettings || {}) }))
  const mono = (invitation.filmBoothTone || 'mono') === 'mono'

  // 포토부스 전용 영문 이름 > 청첩장 영문 이름 > 한글 이름
  const [gGiven, gSur] = boothSplitName(invitation.filmBoothGroomEn || invitation.groom?.nameEn, invitation.groom?.name)
  const [bGiven, bSur] = boothSplitName(invitation.filmBoothBrideEn || invitation.bride?.nameEn, invitation.bride?.name)
  const up = (s: string) => /[a-z]/i.test(s) ? s.toUpperCase() : s

  const w = invitation.wedding
  const d = w?.date ? parseDateOnly(w.date) : null
  const dateOk = !!d && !isNaN(d.getTime()) && w?.showDate !== false
  const [hh, mm] = String(w?.time || '').split(':').map(Number)
  const timeEn = dateOk && !isNaN(hh) ? `${hh % 12 || 12}:${String(mm || 0).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}` : ''
  const showVenue = w?.showVenue !== false
  const when = [
    dateOk ? `${BOOTH_DAYS[d!.getDay()]}, ${BOOTH_MONTHS[d!.getMonth()]} ${d!.getDate()}, ${d!.getFullYear()}` : '',
    timeEn,
    showVenue ? (w?.venue?.name || '') : '',
  ].filter(Boolean)
  const whenSub = showVenue ? [w?.venue?.hall || ''].filter(Boolean) : []

  // 촬영: 칸마다 3·2·1 → 플래시 → 현상
  const [started, setStarted] = useState(false)
  const [count, setCount] = useState<{ i: number; n: number } | null>(null)
  const [developed, setDeveloped] = useState(0)
  const [flashKey, setFlashKey] = useState(0)
  const done = developed >= 3
  // 누르지 않아도 잠시 뒤 저절로 촬영을 시작한다
  useEffect(() => { const t = setTimeout(() => setStarted(true), 1200); return () => clearTimeout(t) }, [])
  useEffect(() => {
    if (!started || done) return
    const i = developed
    let n = 3
    const timers: ReturnType<typeof setTimeout>[] = []
    const tick = () => {
      if (n > 0) { setCount({ i, n }); n--; timers.push(setTimeout(tick, 380)); return }
      setCount(null); setFlashKey(k => k + 1); setDeveloped(i + 1)
    }
    timers.push(setTimeout(tick, i === 0 ? 0 : 700))
    return () => timers.forEach(clearTimeout)
  }, [started, developed, done])
  const onTap = () => { if (!started) setStarted(true); else if (done) onEnter() }

  // 화면 구성 — 위: PHOTO BOOTH · No.월일 / 가운데: 흰 테두리 세 컷 사진 띠(아래 여백에 이름) / 아래: 구분선 · 날짜·시간 · 장소
  const infoSub = [when[2], ...whenSub].filter(Boolean)
  const infoLines = (when[0] || when[1] ? 1 : 0) + infoSub.length
  const infoH = infoLines ? Math.round(infoLines * 16.3 + 9) : 0
  const boothNo = dateOk ? `${String(d!.getMonth() + 1).padStart(2, '0')}${String(d!.getDate()).padStart(2, '0')}` : ''
  const stripNames = [gGiven, bGiven].filter(Boolean).map(up).join(' & ')
  return (
    <div onClick={onTap} className="relative w-full" style={{ height: isPreview ? '660px' : '100dvh', overflow: 'hidden', background: bg, color: ink, fontFamily: MONO, fontSize: 10.5, lineHeight: 1.45, cursor: 'pointer' }}>
      <style dangerouslySetInnerHTML={{ __html: FILM_BOOTH_CSS }} />
      <div style={{ position: 'absolute', left: 20, right: 20, top: 24, display: 'flex', justifyContent: 'space-between', fontSize: 9, letterSpacing: '.16em', opacity: 0.7, whiteSpace: 'nowrap' }}>
        <span>PHOTO BOOTH</span>{boothNo && <span>No. {boothNo}</span>}
      </div>
      {/* 날짜 묶음은 안내 문구 바로 위, 사진 띠는 머리글과 날짜 사이 정가운데 (띠 위·아래 여백 같게)
          띠는 비율(1:3.1)을 지키며 폭(최대 48%)·남는 높이 중 작은 쪽에 맞춤 — 어떤 폰에서도 사진 비율이 같게 (위아래 여백 최소 20px) */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 38, bottom: 64, containerType: 'size', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{ flex: '1 1 0', minHeight: 20 }} />
        <div style={{ position: 'relative', flex: '0 0 auto', width: `min(48cqw, calc((100cqh - ${infoH + 40}px) / 3.1))`, aspectRatio: '1 / 3.1', padding: '7px 7px 0', background: '#F4F1EC', boxShadow: dark ? '0 14px 34px rgba(0,0,0,.5)' : '0 12px 28px rgba(0,0,0,.18)', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {shots.map((s, i) => (
            <div key={i} style={{ position: 'relative', flex: '1 1 0', minHeight: 0, background: '#2a2d30', overflow: 'hidden' }}>
              {s.src && (
                <div style={{ position: 'absolute', inset: 0, opacity: i < developed ? 1 : 0, filter: i < developed ? (mono ? 'grayscale(1) contrast(1.15)' : 'none') : 'brightness(2.2) contrast(.6)', transition: 'opacity 1.6s ease, filter 2.4s ease' }}>
                  <CroppedImageDiv src={s.src} crop={s.crop} className="w-full h-full" />
                </div>
              )}
              {count?.i === i && <b style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#d9e3ea', fontWeight: 400, fontSize: 30 }}>{count.n}</b>}
            </div>
          ))}
          <div style={{ flex: '0 0 auto', padding: '4px 0 9px', textAlign: 'center', color: '#2B2B2B', fontSize: 8.5, letterSpacing: '.12em', whiteSpace: 'nowrap', overflow: 'hidden' }}>{stripNames || '\u00a0'}</div>
        </div>
        <div style={{ flex: '1 1 0', minHeight: 20 }} />
        {infoLines > 0 && (
          <div style={{ alignSelf: 'stretch', margin: '0 20px', lineHeight: 1.55, borderTop: `1px solid ${dark ? 'rgba(238,241,243,.25)' : 'rgba(28,32,36,.2)'}`, paddingTop: 8 }}>
            {(when[0] || when[1]) && <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}><span>{when[0]}</span><span>{when[1]}</span></div>}
            {infoSub.map((t, i) => <div key={i} style={{ opacity: 0.7 }}>{t}</div>)}
          </div>
        )}
      </div>
      <FilmTapCue text="화면을 눌러 청첩장을 열어주세요" color={ink} show={done} delay={0.6} />
      <div key={flashKey} style={{ position: 'absolute', inset: 0, background: '#fff', opacity: 0, pointerEvents: 'none', animation: flashKey ? 'fbFlash .55s ease-out' : undefined }} />
    </div>
  )
}

function FilmHeader({ invitation, fonts, tc }: { invitation: any; fonts: FontConfig; tc: ColorConfig }) {
  const dfs = (px: number) => `${Math.round(px * (fonts.ds || 1))}px`
  return (
    <div className="relative z-10 px-5 py-3 flex items-center justify-between"
      style={{ backgroundColor: tc.background, borderBottom: `1px solid ${tc.divider}40` }}>
      <div style={{ fontFamily: fonts.displayKr, fontSize: '11px', fontWeight: 400, letterSpacing: '4px', color: tc.gray }}>
        {invitation.groom?.name || ''} & {invitation.bride?.name || ''}
      </div>
      <div style={{ fontFamily: fonts.display, fontSize: dfs(8), letterSpacing: '3px', color: tc.divider }}>
        Movie
      </div>
    </div>
  )
}

// ===== Chapter 1: The Beginning (Split Text + Blur to Focus) =====
function ChapterOne({ invitation, fonts, tc, bgOverride }: { invitation: any; fonts: FontConfig; tc: ColorConfig; bgOverride?: string }) {
  const dfs = (px: number) => `${Math.round(px * (fonts.ds || 1))}px`
  const { ref, isVisible } = useScrollReveal()
  const greeting = invitation.content?.greeting || ''
  const greetingDialogue = invitation.content?.greetingDialogue || ''

  // 새 필드(greetingDialogue)가 있으면 분리 모드, 없으면 기존 파싱 유지
  const hasNewFields = !!greetingDialogue.trim()

  // 나레이션 줄
  const narrationLines = greeting.split('\n')
  // 대사 줄
  const dialogueLines = greetingDialogue.split('\n').filter((l: string) => l.trim().length > 0)

  // 하위호환: 기존 방식 (따옴표로 구분)
  const isDialogue = (line: string) => line.startsWith('"') || line.startsWith('\u201C') || line.startsWith("'")
  const legacyLines = greeting.split('\n')

  // 총 줄 수 (애니메이션 타이밍용)
  const totalLineCount = hasNewFields ? narrationLines.length + dialogueLines.length : legacyLines.length
  let lineCounter = 0

  return (
    <div ref={ref} className="px-6" style={{ backgroundColor: bgOverride || tc.background, paddingTop: '16px', paddingBottom: '16px' }}>
      {/* Chapter label - letter spacing animation */}
      <div className="text-center mb-10">
        <div className="flex items-center justify-center gap-3 mb-3" style={{
          opacity: isVisible ? 1 : 0, transition: 'opacity 0.8s ease 0.2s',
        }}>
          <span style={{ fontFamily: fonts.body, fontSize: '9px', fontWeight: 300, letterSpacing: '3.5px', color: tc.gray, textTransform: 'uppercase' as const }}>PROLOGUE</span>
        </div>
        <h2 style={{
          fontFamily: fonts.display, fontSize: dfs(26), fontWeight: 400, fontStyle: 'italic', color: tc.accent,
          letterSpacing: isVisible ? '0.5px' : '12px',
          opacity: isVisible ? 1 : 0,
          transition: 'all 1.2s cubic-bezier(0.25, 0.46, 0.45, 0.94) 0.3s',
        }}>
          The Beginning
        </h2>
      </div>

      {/* Greeting - split text reveal + blur to focus */}
      <div style={{ maxWidth: '300px', margin: '0 auto' }}>
        {hasNewFields ? (
          <>
            {/* 나레이션 */}
            {narrationLines.map((line: string, i: number) => {
              if (line.trim().length === 0) return <div key={`n-${i}`} style={{ height: '12px' }} />
              const idx = lineCounter++
              return (
                <div key={`n-${i}`} className="film-text-reveal" style={{ overflow: 'hidden', textAlign: 'center' }}>
                  <p style={{
                    fontFamily: fonts.body, fontSize: '13px', lineHeight: 1.8,
                    color: tc.text,
                    fontWeight: 400, marginBottom: '2px',
                    opacity: isVisible ? 1 : 0,
                    filter: isVisible ? 'blur(0)' : 'blur(6px)',
                    transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
                    transition: `all 0.9s cubic-bezier(0.25, 0.46, 0.45, 0.94) ${0.5 + idx * 0.15}s`,
                  }}>{line}</p>
                </div>
              )
            })}
            {/* 대사 */}
            {dialogueLines.length > 0 && (
              <div style={{ marginTop: '12px' }}>
                {dialogueLines.map((line: string, i: number) => {
                  const idx = lineCounter++
                  return (
                    <div key={`d-${i}`} className="film-text-reveal" style={{ overflow: 'hidden', textAlign: 'center' }}>
                      <p style={{
                        fontFamily: fonts.displayKr, fontSize: '15px', lineHeight: 1.8,
                        color: tc.accent, fontStyle: 'italic', fontWeight: 400, marginBottom: '2px',
                        opacity: isVisible ? 1 : 0,
                        filter: isVisible ? 'blur(0)' : 'blur(6px)',
                        transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
                        transition: `all 0.9s cubic-bezier(0.25, 0.46, 0.45, 0.94) ${0.5 + idx * 0.15}s`,
                      }}>{line}</p>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        ) : (
          /* 하위호환: 기존 따옴표 파싱 */
          legacyLines.map((line: string, i: number) => {
            if (line.trim().length === 0) return <div key={i} style={{ height: '12px' }} />
            const dialogue = isDialogue(line)
            return (
              <div key={i} className="film-text-reveal" style={{ overflow: 'hidden', textAlign: 'center' }}>
                <p style={{
                  fontFamily: dialogue ? fonts.displayKr : fonts.body,
                  fontSize: dialogue ? '15px' : '13px',
                  lineHeight: 1.8,
                  color: dialogue ? tc.accent : (i < 3 ? tc.text : tc.gray),
                  fontStyle: dialogue ? 'italic' : 'normal',
                  fontWeight: 400, marginBottom: '2px',
                  opacity: isVisible ? 1 : 0,
                  filter: isVisible ? 'blur(0)' : 'blur(6px)',
                  transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
                  transition: `all 0.9s cubic-bezier(0.25, 0.46, 0.45, 0.94) ${0.5 + i * 0.15}s`,
                }}>{line}</p>
              </div>
            )
          })
        )}
      </div>

      {/* Quote - blur to focus with author */}
      {invitation.content?.quote?.text && (
        <div className="mt-14 text-center" style={{
          opacity: isVisible ? 1 : 0,
          filter: isVisible ? 'blur(0)' : 'blur(4px)',
          transform: isVisible ? 'translateY(0)' : 'translateY(12px)',
          transition: `all 1.2s ease ${0.5 + totalLineCount * 0.15 + 0.3}s`,
        }}>
          <div style={{ width: '1px', height: '24px', background: tc.accent, margin: '0 auto 16px', opacity: 0.5 }} />
          <p style={{ fontFamily: fonts.displayKr, fontSize: '11px', fontStyle: 'italic', lineHeight: 1.7, color: tc.accent, opacity: 0.7, whiteSpace: 'pre-line' }}>
            {invitation.content.quote.text}
          </p>
          {invitation.content.quote.author && (
            <p style={{ fontFamily: fonts.displayKr, fontSize: '9px', letterSpacing: '3px', color: tc.gray, marginTop: '8px', opacity: 0.5 }}>
              &mdash; {invitation.content.quote.author}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

// ===== Chapter 2: Cast & Story =====
function ChapterTwo({ invitation, fonts, tc, bgOverride }: { invitation: any; fonts: FontConfig; tc: ColorConfig; bgOverride?: string }) {
  const dfs = (px: number) => `${Math.round(px * (fonts.ds || 1))}px`
  const ref = useRef<HTMLDivElement>(null)
  const isVisible = useParentReveal(ref)
  const groomProfile = invitation.groom?.profile
  const brideProfile = invitation.bride?.profile
  const groomImage = extractImageUrl(groomProfile?.images?.[0])
  const brideImage = extractImageUrl(brideProfile?.images?.[0])
  const groomName = invitation.groom?.name || ''
  const brideName = invitation.bride?.name || ''
  // 등장 직전까지 가려져 있어 폰(갤럭시·아이폰)이 보이는 순간에야 사진을 해석(디코딩)하며 툭 끊길 수 있음 → 미리 해석해 둔다
  useEffect(() => {
    ;[groomImage, brideImage].forEach((src) => {
      if (!src) return
      const im = new Image()
      im.src = src
      if (typeof im.decode === 'function') im.decode().catch(() => {})
    })
  }, [groomImage, brideImage])
  // 사진 카드가 아래→위로 걷히며 열림 — clip-path 대신 가림막·내용을 반대로 움직여(transform) 같은 모습을 낸다
  // (clip-path 는 폰 브라우저가 매 프레임 다시 그려 큰 사진과 겹치면 버벅일 수 있음 · transform 은 화면 합치기만)
  const wipe = (delay: number) => `transform 1.2s cubic-bezier(0.77, 0, 0.175, 1) ${delay}s`

  // 소개 스타일 — cards(기본 포스터 카드) · widescreen(와이드 스틸+자막) · polaroid(폴라로이드) · credits(엔딩 크레딧) · casting(캐스팅 카드) · maincast(출연진)
  const castStyle: string = invitation.filmCastStyle || 'cards'
  const people = [
    { key: 'g', name: groomName, image: groomImage, crop: groomProfile?.imageSettings?.[0] || {}, tag: groomProfile?.tag as string | undefined, roleEn: 'The Groom', roleKo: '신랑', no: '01', time: '00:12:04' },
    { key: 'b', name: brideName, image: brideImage, crop: brideProfile?.imageSettings?.[0] || {}, tag: brideProfile?.tag as string | undefined, roleEn: 'The Bride', roleKo: '신부', no: '02', time: '00:47:31' },
  ]
  const photo = (pp: typeof people[number], style?: React.CSSProperties) => pp.image
    ? <CroppedImageDiv src={pp.image} crop={pp.crop} className="w-full h-full" style={style} />
    : <div className="w-full h-full" style={{ background: tc.cardBg }} />
  const appear = (delay: number, from = 'translateY(14px)'): React.CSSProperties => ({
    opacity: isVisible ? 1 : 0, transform: isVisible ? 'none' : from,
    transition: `opacity 0.8s ease ${delay}s, transform 0.9s cubic-bezier(0.22, 1, 0.36, 1) ${delay}s`,
  })
  const smallLabel: React.CSSProperties = { fontFamily: fonts.body, fontSize: '8px', letterSpacing: '3px', color: tc.accent }
  const nameStyle: React.CSSProperties = { fontFamily: fonts.displayKr, fontSize: '15px', letterSpacing: '2px', color: tc.text, fontWeight: 500 }
  const tagStyle: React.CSSProperties = { fontFamily: fonts.body, fontSize: '10.5px', color: tc.gray, lineHeight: 1.6, whiteSpace: 'pre-line', wordBreak: 'keep-all' }

  const altCast = (() => {
    if (castStyle === 'credits') {
      // 엔딩 크레딧: 작은 원형 얼굴 + 이름 ······ as 배역
      return (
        <div className="px-1">
          {people.map((pp, i) => (
            <div key={pp.key} style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '16px 0', borderTop: i ? `1px solid ${tc.divider}` : 'none', ...appear(0.2 + i * 0.35) }}>
              <div style={{ width: '58px', height: '58px', borderRadius: '50%', overflow: 'hidden', flex: 'none' }}>{photo(pp)}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                  <span style={{ ...nameStyle, whiteSpace: 'nowrap' }}>{pp.name}</span>
                  <span style={{ flex: 1, minWidth: '12px', borderBottom: `1px dotted ${tc.gray}80`, transformOrigin: 'left', transform: `translateY(-4px) scaleX(${isVisible ? 1 : 0})`, transition: `transform 0.9s ease ${0.5 + i * 0.35}s` }} />
                  <span style={{ fontFamily: fonts.display, fontStyle: 'italic', fontSize: dfs(14), color: tc.accent, whiteSpace: 'nowrap' }}>as {pp.roleEn}</span>
                </div>
                {pp.tag && <p style={{ ...tagStyle, marginTop: '4px' }}>{pp.tag}</p>}
              </div>
            </div>
          ))}
          <div style={{ textAlign: 'center', marginTop: '22px', ...smallLabel, color: tc.gray, ...appear(1.1) }}>AND INTRODUCING · YOU</div>
        </div>
      )
    }
    if (castStyle === 'casting') {
      // 캐스팅 프로필 카드: 작은 증명사진 + 배역·한 줄 소개
      const ct = tc.cardText || tc.text
      const cg = tc.cardGray || tc.gray
      const key: React.CSSProperties = { fontFamily: fonts.body, fontSize: '7.5px', letterSpacing: '2px', color: tc.accent, width: '34px', flex: 'none', paddingTop: '2px', fontWeight: 500 }
      return (
        <div>
          {people.map((pp, i) => (
            <div key={pp.key} style={{ display: 'flex', gap: '14px', background: tc.cardBg, borderRadius: '4px', padding: '14px', boxShadow: '0 4px 14px rgba(0,0,0,0.06)', position: 'relative', marginTop: i ? '12px' : 0, ...appear(0.2 + i * 0.35, `translateX(${i ? 24 : -24}px)`) }}>
              <div style={{ width: '72px', aspectRatio: '3 / 4', flex: 'none', borderRadius: '2px', overflow: 'hidden' }}>{photo(pp)}</div>
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', paddingRight: '28px' }}>
                <span style={smallLabel}>LEAD ROLE</span>
                <div style={{ ...nameStyle, color: ct, marginTop: '6px' }}>{pp.name}</div>
                <div style={{ display: 'flex', gap: '8px', fontFamily: fonts.body, fontSize: '10px', color: cg, marginTop: '4px' }}><span style={key}>ROLE</span>{pp.roleKo}</div>
                {pp.tag && <div style={{ display: 'flex', gap: '8px', fontFamily: fonts.body, fontSize: '10px', color: cg, marginTop: '3px', lineHeight: 1.5 }}><span style={key}>NOTE</span><span style={{ whiteSpace: 'pre-line', wordBreak: 'keep-all' }}>{pp.tag}</span></div>}
              </div>
              <span style={{ position: 'absolute', top: '12px', right: '14px', fontFamily: fonts.body, fontSize: '7px', letterSpacing: '2px', color: cg, opacity: 0.55 }}>No. {pp.no}</span>
            </div>
          ))}
        </div>
      )
    }
    if (castStyle === 'maincast') {
      // 출연진: 원형 얼굴 둘 + 가운데 &, 아래 신랑·신부
      const circle = (pp: typeof people[number], i: number) => (
        <div style={{ textAlign: 'center', minWidth: 0, ...appear(0.2 + i * 0.3, `translateX(${i ? 16 : -16}px)`) }}>
          <div style={{ width: '92px', height: '92px', borderRadius: '50%', overflow: 'hidden', margin: '0 auto 18px', boxShadow: `0 0 0 4px ${tc.cardBg}, 0 0 0 5px ${tc.divider}` }}>{photo(pp)}</div>
          <div style={nameStyle}>{pp.name}</div>
          <div style={{ fontFamily: fonts.body, fontSize: '10px', color: tc.accent, marginTop: '7px', letterSpacing: '2px' }}>{pp.roleKo}</div>
          {pp.tag && <>
            <div style={{ width: '18px', height: '1px', background: tc.divider, margin: '12px auto 10px' }} />
            <p style={{ ...tagStyle, padding: '0 4px' }}>{pp.tag}</p>
          </>}
        </div>
      )
      return (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'start' }}>
            {circle(people[0], 0)}
            <div style={{ fontFamily: fonts.display, fontStyle: 'italic', fontSize: '22px', color: tc.accent, height: '92px', display: 'flex', alignItems: 'center', padding: '0 6px', opacity: isVisible ? 0.8 : 0, transition: 'opacity 0.8s ease 0.6s' }}>&amp;</div>
            {circle(people[1], 1)}
          </div>
          <div style={{ marginTop: '40px', textAlign: 'center', ...appear(1.0) }}>
            <div style={{ width: '1px', height: '22px', background: tc.divider, margin: '0 auto 14px' }} />
            <span style={{ fontFamily: fonts.display, fontStyle: 'italic', fontSize: dfs(13), color: tc.gray }}>&ldquo;two leads, one story&rdquo;</span>
          </div>
        </div>
      )
    }
    if (castStyle === 'polaroid') {
      // 폴라로이드: 두 장을 살짝 엇갈리게 기울이고, 아래에 각자 한 마디
      return (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', padding: '0 2px' }}>
          {people.map((pp, i) => (
            <div key={pp.key} style={{ minWidth: 0, ...appear(0.2 + i * 0.35, `translateY(18px) rotate(${i ? 5 : -5}deg)`) }}>
              <div style={{ background: '#FBFBFA', padding: '7% 7% 22%', borderRadius: '2px', boxShadow: '0 1px 2px rgba(0,0,0,0.08), 0 6px 14px rgba(0,0,0,0.08)', transform: i ? 'translateY(8px) rotate(2.2deg)' : 'rotate(-2deg)' }}>
                <div style={{ aspectRatio: '46 / 62', overflow: 'hidden' }}>{photo(pp)}</div>
              </div>
              <div style={{ marginTop: '16px', textAlign: 'center' }}>
                <span style={{ display: 'block', ...smallLabel, fontSize: '7.5px' }}>{pp.key === 'g' ? 'GROOM' : 'BRIDE'}</span>
                <div style={{ ...nameStyle, marginTop: '6px' }}>{pp.name}</div>
                {pp.tag && <p style={{ ...tagStyle, fontSize: '11.5px', marginTop: '6px' }}>&ndash; {pp.tag}</p>}
              </div>
            </div>
          ))}
        </div>
      )
    }
    if (castStyle === 'widescreen') {
      // 와이드 스틸 + 자막: 위아래 검은 띠의 영화 장면, 한 줄 소개는 자막으로
      const tcStyle: React.CSSProperties = { position: 'absolute', top: '3px', fontFamily: fonts.body, fontSize: '6.5px', letterSpacing: '2px', color: '#bbb' }
      return (
        <div style={{ margin: '0 -24px' }}>
          {people.map((pp, i) => (
            <div key={pp.key}>
              <div style={{ position: 'relative', background: '#000', padding: '14px 0', opacity: isVisible ? 1 : 0, transition: `opacity 0.9s ease ${0.2 + i * 0.4}s` }}>
                <div style={{ aspectRatio: '2.35 / 1', overflow: 'hidden' }}>
                  {(() => {
                    const zoom: React.CSSProperties = { transform: isVisible ? 'scale(1)' : 'scale(1.08)', transition: `transform 2.4s cubic-bezier(0.16, 1, 0.3, 1) ${0.2 + i * 0.4}s` }
                    // 가로로 자른 사진이 아니면(다른 스타일에서 세로로 잘라둔 경우) 가운데 대신 얼굴이 있는 위쪽을 보여줌
                    const c = pp.crop as { cropWidth?: number; cropHeight?: number }
                    const wideCrop = !!(c.cropWidth && c.cropHeight && c.cropWidth / c.cropHeight > 1.2)
                    if (!pp.image || wideCrop) return photo(pp, zoom)
                    return <div className="w-full h-full" style={{ backgroundImage: `url(${pp.image})`, backgroundSize: 'cover', backgroundPosition: 'center 22%', ...zoom }} />
                  })()}
                </div>
                <span style={{ ...tcStyle, left: '12px' }}>SCENE {pp.no}</span>
                <span style={{ ...tcStyle, right: '12px' }}>{pp.time}</span>
                <div style={{ position: 'absolute', left: '12px', right: '12px', bottom: '22px', textAlign: 'center', color: '#fff', textShadow: '0 1px 3px rgba(0,0,0,0.8)', fontFamily: "'Noto Sans KR', sans-serif", opacity: isVisible ? 1 : 0, transition: `opacity 0.6s ease ${1.0 + i * 0.4}s` }}>
                  <div style={{ fontSize: '12px', fontWeight: 600, letterSpacing: '1px', color: '#F7D774' }}>{pp.name}</div>
                  {pp.tag && <div style={{ fontSize: '13px', marginTop: '2px', whiteSpace: 'pre-line', wordBreak: 'keep-all' }}>{pp.tag}</div>}
                </div>
              </div>
              <div style={{ textAlign: 'center', ...smallLabel, color: tc.gray, margin: i ? '12px 0 0' : '12px 0 22px', opacity: isVisible ? 1 : 0, transition: `opacity 0.6s ease ${1.0 + i * 0.4}s` }}>{pp.roleEn.toUpperCase()}</div>
            </div>
          ))}
        </div>
      )
    }
    return null
  })()

  return (
    <div ref={ref} style={{ backgroundColor: bgOverride || tc.sectionBg }}>
      {/* CAST section */}
      <div>
        <div className="px-6 transition-all duration-1000"
          style={{ opacity: isVisible ? 1 : 0, transform: isVisible ? 'translateY(0)' : 'translateY(40px)' }}>
          {/* Chapter label */}
          <div className="text-center mb-6">
            <div className="flex items-center justify-center gap-3 mb-3">
              <span style={{ fontFamily: fonts.body, fontSize: '9px', fontWeight: 300, letterSpacing: '3.5px', color: tc.gray, textTransform: 'uppercase' as const }}>INTRODUCE</span>
            </div>
            <h2 style={{ fontFamily: fonts.display, fontSize: dfs(26), fontWeight: 400, fontStyle: 'italic', letterSpacing: '0.5px', color: tc.accent }}>
              The Couple
            </h2>
          </div>

          {/* Poster-style profile cards with scale reveal (기본) — 다른 소개 스타일이면 그 모양으로 */}
          {altCast || (
          <div className="grid grid-cols-2 gap-3">
            {/* Groom */}
            <div>
              <div style={{ aspectRatio: '2/3', borderRadius: '4px', overflow: 'hidden', position: 'relative', isolation: 'isolate', transform: 'translateZ(0)' }}>
                <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', transform: isVisible ? 'translateY(0)' : 'translateY(101%)', transition: wipe(0.2), willChange: 'transform' }}>
                <div style={{ position: 'absolute', inset: 0, transform: isVisible ? 'translateY(0)' : 'translateY(-101%)', transition: wipe(0.2), willChange: 'transform' }}>
                <div className="relative w-full h-full">
                  {groomImage ? (
                    <CroppedImageDiv
                      src={groomImage}
                      crop={groomProfile?.imageSettings?.[0] || {}}
                      className="w-full h-full"
                      style={{
                        transform: `${isVisible ? 'scale(1)' : 'scale(1.2)'} ${(groomProfile?.imageSettings?.[0] && !groomProfile.imageSettings[0].cropWidth) ? `translate(${groomProfile.imageSettings[0].positionX || 0}%, ${groomProfile.imageSettings[0].positionY || 0}%)` : ''}`,
                        transition: 'transform 2.5s cubic-bezier(0.16, 1, 0.3, 1) 0.2s',
                        willChange: 'transform',
                      }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center" style={{ background: tc.cardBg }}>
                      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={tc.gray} strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.4 }}>
                        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                        <circle cx="8.5" cy="8.5" r="1.5" />
                        <polyline points="21 15 16 10 5 21" />
                      </svg>
                    </div>
                  )}
                </div>
                </div>
                </div>
              </div>
              {/* Name + tag + role label below photo */}
              <div style={{
                opacity: isVisible ? 1 : 0,
                transform: isVisible ? 'translateY(0)' : 'translateY(10px)',
                transition: 'all 0.6s ease 1.4s',
                marginTop: '12px',
              }}>
                <div style={{ width: '20px', height: '1px', backgroundColor: tc.accent, marginBottom: '10px' }} />
                <div style={{ fontFamily: fonts.displayKr, fontSize: '14px', letterSpacing: '3px', color: tc.text, fontWeight: 400 }}>
                  {groomName}
                </div>
                {groomProfile?.tag && (
                  <p style={{ fontFamily: fonts.body, fontSize: '10px', color: tc.gray, marginTop: '5px', lineHeight: 1.5, whiteSpace: 'pre-line' }}>
                    {groomProfile.tag}
                  </p>
                )}
              </div>
            </div>
            {/* Bride */}
            <div>
              <div style={{ aspectRatio: '2/3', borderRadius: '4px', overflow: 'hidden', position: 'relative', isolation: 'isolate', transform: 'translateZ(0)' }}>
                <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', transform: isVisible ? 'translateY(0)' : 'translateY(101%)', transition: wipe(0.6), willChange: 'transform' }}>
                <div style={{ position: 'absolute', inset: 0, transform: isVisible ? 'translateY(0)' : 'translateY(-101%)', transition: wipe(0.6), willChange: 'transform' }}>
                <div className="relative w-full h-full">
                  {brideImage ? (
                    <CroppedImageDiv
                      src={brideImage}
                      crop={brideProfile?.imageSettings?.[0] || {}}
                      className="w-full h-full"
                      style={{
                        transform: `${isVisible ? 'scale(1)' : 'scale(1.2)'} ${(brideProfile?.imageSettings?.[0] && !brideProfile.imageSettings[0].cropWidth) ? `translate(${brideProfile.imageSettings[0].positionX || 0}%, ${brideProfile.imageSettings[0].positionY || 0}%)` : ''}`,
                        transition: 'transform 2.5s cubic-bezier(0.16, 1, 0.3, 1) 0.6s',
                        willChange: 'transform',
                      }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center" style={{ background: tc.cardBg }}>
                      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={tc.gray} strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.4 }}>
                        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                        <circle cx="8.5" cy="8.5" r="1.5" />
                        <polyline points="21 15 16 10 5 21" />
                      </svg>
                    </div>
                  )}
                </div>
                </div>
                </div>
              </div>
              {/* Name + tag + role label below photo */}
              <div style={{
                opacity: isVisible ? 1 : 0,
                transform: isVisible ? 'translateY(0)' : 'translateY(10px)',
                transition: 'all 0.6s ease 1.8s',
                marginTop: '12px',
              }}>
                <div style={{ width: '20px', height: '1px', backgroundColor: tc.accent, marginBottom: '10px' }} />
                <div style={{ fontFamily: fonts.displayKr, fontSize: '14px', letterSpacing: '3px', color: tc.text, fontWeight: 400 }}>
                  {brideName}
                </div>
                {brideProfile?.tag && (
                  <p style={{ fontFamily: fonts.body, fontSize: '10px', color: tc.gray, marginTop: '5px', lineHeight: 1.5, whiteSpace: 'pre-line' }}>
                    {brideProfile.tag}
                  </p>
                )}
              </div>
            </div>
          </div>
          )}
        </div>
      </div>

    </div>
  )
}

// ===== Sticky-Stack Movie Scenes =====
function FilmSceneCard({ item, idx, total, groomName, brideName, fonts, tc, show }: {
  item: any; idx: number; total: number; groomName: string; brideName: string; fonts: FontConfig; tc: ColorConfig; show: boolean
}) {
  const dfs = (px: number) => `${Math.round(px * (fonts.ds || 1))}px`
  const images = (item.images || []).map(extractImageUrl).filter(Boolean)
  // 본문은 섹션 제목·진행바와 같은 시점에 등장 (카드 혼자 화면 절반 위로 올라와야 보이던 탓에 중간 스크롤에서 빈칸으로 남던 문제)
  const isVisible = show
  // Scene은 어두운 배경 위에 직접 렌더 → 밝은 텍스트 사용 (HTML: #ffffff)
  const ct = tc.text
  const cg = tc.gray

  // 새 필드 존재 여부 확인
  const hasNewFields = !!(item.groomDialogue?.trim() || item.brideDialogue?.trim() || item.narration?.trim())

  // 하위호환용: 기존 answer 파싱
  const linesParsed = (item.answer || '').split('\n').filter((l: string) => l.trim().length > 0)

  // 새 필드의 표기명
  const groomLabel = item.groomDisplayName || groomName
  const brideLabel = item.brideDisplayName || brideName

  // displayOrder (비어있는 블록은 필터)
  const displayOrder: ('groom' | 'bride' | 'narration')[] = item.displayOrder || ['narration', 'groom', 'bride']

  const renderBlock = (type: 'groom' | 'bride' | 'narration', key: string) => {
    if (type === 'narration') {
      const text = (item.narration || '').trim()
      if (!text) return null
      return (
        <div key={key} style={{ marginBottom: '14px' }}>
          {text.split('\n').map((line: string, i: number) =>
            line.trim().length === 0
              ? <div key={i} style={{ height: '12px' }} />
              : <p key={i} style={{ fontFamily: fonts.body, fontSize: '13px', lineHeight: 1.6, color: cg, marginBottom: '2px' }}>{line}</p>
          )}
        </div>
      )
    }
    if (type === 'groom') {
      const text = (item.groomDialogue || '').trim()
      if (!text) return null
      return (
        <div key={key} style={{ marginBottom: '16px' }}>
          <div style={{ fontFamily: fonts.displayKr, fontSize: '9px', fontWeight: 600, letterSpacing: '3px', color: tc.accent, marginBottom: '5px' }}>
            {groomLabel}
          </div>
          {text.split('\n').map((line: string, i: number) =>
            line.trim().length === 0
              ? <div key={i} style={{ height: '12px' }} />
              : <p key={i} style={{ fontFamily: fonts.body, fontSize: '14px', lineHeight: 1.6, color: ct }}>{line}</p>
          )}
        </div>
      )
    }
    if (type === 'bride') {
      const text = (item.brideDialogue || '').trim()
      if (!text) return null
      return (
        <div key={key} style={{ marginBottom: '16px' }}>
          <div style={{ fontFamily: fonts.displayKr, fontSize: '9px', fontWeight: 600, letterSpacing: '3px', color: tc.accent, marginBottom: '5px' }}>
            {brideLabel}
          </div>
          {text.split('\n').map((line: string, i: number) =>
            line.trim().length === 0
              ? <div key={i} style={{ height: '12px' }} />
              : <p key={i} style={{ fontFamily: fonts.body, fontSize: '14px', lineHeight: 1.6, color: ct }}>{line}</p>
          )}
        </div>
      )
    }
    return null
  }

  // 사진 레이아웃: 1장=16/9, 2장=3/4, 3장+=1/1
  const photoAspect = images.length === 1 ? '16/9' : images.length === 2 ? '3/4' : '1/1'
  const maxPhotos = images.length === 1 ? 1 : images.length === 2 ? 2 : 3

  // dialogue 렌더 (HTML 스타일: "speaker —" + 줄바꿈 + 대사)
  const renderDialogueBlock = (label: string, text: string, key: string) => {
    if (!text?.trim()) return null
    return (
      <div key={key} style={{ marginBottom: '8px' }}>
        <span style={{ fontFamily: fonts.body, color: tc.accent, fontWeight: 500, fontSize: '10px', letterSpacing: '2px' }}>
          {label} &mdash;
        </span>
        <br />
        {(() => {
          const lines = text.split('\n')
          const nonEmptyLines = lines.filter(l => l.trim().length > 0)
          const firstNonEmpty = lines.findIndex(l => l.trim().length > 0)
          const lastNonEmpty = lines.length - 1 - [...lines].reverse().findIndex(l => l.trim().length > 0)
          const alreadyQuoted = nonEmptyLines[0]?.startsWith('"') || nonEmptyLines[0]?.startsWith('\u201C')
          return lines.map((line: string, i: number) => {
            if (line.trim().length === 0) return <div key={i} style={{ height: '8px' }} />
            let displayLine = line
            if (!alreadyQuoted) {
              if (i === firstNonEmpty) displayLine = `\u201C${displayLine}`
              if (i === lastNonEmpty) displayLine = `${displayLine}\u201D`
            }
            return <span key={i} style={{ fontFamily: fonts.body, fontSize: '12px', fontWeight: 300, lineHeight: 1.6, color: ct, letterSpacing: '0.3px' }}>{displayLine}<br /></span>
          })
        })()}
      </div>
    )
  }

  return (
    <div
      className="scene-card-inner"
      style={{
        padding: '0',
        opacity: 0,
        transform: 'translateY(50px) scale(0.97)',
        transition: `opacity 0.9s ease ${idx * 0.2}s, transform 0.9s cubic-bezier(0.22,1,0.36,1) ${idx * 0.2}s`,
        ...(isVisible ? { opacity: 1, transform: 'translateY(0) scale(1)' } : {}),
      }}
    >
      {/* Scene card - HTML style: left border, no card background */}
      <div className="scene-card-body" style={{
        padding: '20px',
        borderLeft: `3px solid ${tc.accent}26`,
        position: 'relative',
        overflow: 'hidden',
      }}>
        {/* Question - italic like HTML */}
        <div className="scene-question" style={{ fontFamily: fonts.displayKr, fontSize: '15px', fontWeight: 500, fontStyle: 'italic', color: ct, marginBottom: '12px', lineHeight: 1.6, letterSpacing: '0.5px' }}>
          {item.question}
        </div>

        {/* Dialogue - HTML style: speaker — + dialogue */}
        <div className="scene-dialogue">
          {hasNewFields ? (
            displayOrder.map((type, i) => {
              if (type === 'narration') {
                const text = (item.narration || '').trim()
                if (!text) return null
                return (
                  <div key={`${type}-${i}`} style={{ marginBottom: '8px' }}>
                    {text.split('\n').map((line: string, li: number) =>
                      line.trim().length === 0
                        ? <div key={li} style={{ height: '8px' }} />
                        : <p key={li} style={{ fontFamily: fonts.body, fontSize: '12px', fontWeight: 300, lineHeight: 1.6, color: cg, letterSpacing: '0.3px' }}>{line}</p>
                    )}
                  </div>
                )
              }
              if (type === 'groom') return renderDialogueBlock(groomLabel, item.groomDialogue, `${type}-${i}`)
              if (type === 'bride') return renderDialogueBlock(brideLabel, item.brideDialogue, `${type}-${i}`)
              return null
            })
          ) : (
            <>
              {linesParsed.filter((line: string) => !(line.startsWith('"') || line.startsWith('\u201C') || line.startsWith("'"))).length > 0 && (
                <div style={{ marginBottom: '8px' }}>
                  {linesParsed.filter((line: string) => !(line.startsWith('"') || line.startsWith('\u201C') || line.startsWith("'"))).map((line: string, i: number) => (
                    <p key={`action-${i}`} style={{ fontFamily: fonts.body, fontSize: '12px', fontWeight: 300, lineHeight: 1.6, color: cg, letterSpacing: '0.3px' }}>{line}</p>
                  ))}
                </div>
              )}
              {linesParsed.filter((line: string) => line.startsWith('"') || line.startsWith('\u201C') || line.startsWith("'")).map((line: string, i: number) => (
                renderDialogueBlock(i % 2 === 0 ? groomName : brideName, line, `dialogue-${i}`)
              ))}
            </>
          )}
        </div>

        {/* Photos at bottom - varying aspect ratios, delayed animation */}
        {images.length > 0 && (
          <div className={`scene-photos photos-${Math.min(images.length, 3)}`}>
            {images.slice(0, maxPhotos).map((img: string, imgIdx: number) => {
              const imgSettings = item.imageSettings?.[imgIdx] || {}
              return (
                <div key={imgIdx} className="scene-photo-wrap">
                  <CroppedImageDiv src={img} crop={imgSettings} className="scene-photo w-full h-full" />
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

function FilmScenes({ invitation, fonts, tc, bgOverride }: { invitation: any; fonts: FontConfig; tc: ColorConfig; bgOverride?: string }) {
  const dfs = (px: number) => `${Math.round(px * (fonts.ds || 1))}px`
  const interviews = invitation.content?.interviews || []
  const groomName = invitation.groom?.name || ''
  const brideName = invitation.bride?.name || ''
  const [activeScene, setActiveScene] = useState(0)
  const { ref, isVisible } = useScrollReveal()

  const handleTap = useCallback(() => {
    if (Date.now() - swipedAt.current < 500) return // 방금 밀어서 넘겼으면 뒤따르는 탭은 무시
    setActiveScene(prev => (prev + 1) % interviews.length)
  }, [interviews.length])

  // 좌우로 밀기: 왼쪽 → 다음, 오른쪽 → 이전 (세로 스크롤과 헷갈리지 않게 가로 움직임이 확실할 때만)
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const swipedAt = useRef(0)
  const onTouchStart = (e: React.TouchEvent) => { const t = e.touches[0]; touchStart.current = { x: t.clientX, y: t.clientY } }
  const onTouchEnd = (e: React.TouchEvent) => {
    const st = touchStart.current
    touchStart.current = null
    if (!st || interviews.length < 2) return
    const t = e.changedTouches[0]
    const dx = t.clientX - st.x, dy = t.clientY - st.y
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.2) return
    swipedAt.current = Date.now()
    const n = interviews.length
    setActiveScene(prev => (dx < 0 ? prev + 1 : prev - 1 + n) % n)
  }

  if (interviews.length === 0) return null

  const item = interviews[activeScene]

  return (
    <div ref={ref} style={{ backgroundColor: bgOverride || tc.sectionBg, display: 'flex', flexDirection: 'column', minHeight: 'auto', padding: '20px 0' }}>
      {/* Section label */}
      <div className="text-center pt-10 pb-8 px-6" style={{ opacity: 0, ...(isVisible ? { animation: 'film-fadeSlideUp 0.8s ease both' } : {}) }}>
        <div style={{ fontFamily: fonts.body, fontSize: '9px', fontWeight: 300, letterSpacing: '3.5px', color: tc.gray, textTransform: 'uppercase' as const, marginBottom: '6px' }}>
          THE BEGINNING
        </div>
        <h2 style={{ fontFamily: fonts.display, fontSize: dfs(26), fontWeight: 400, fontStyle: 'italic', letterSpacing: '0.5px', color: tc.accent }}>
          Our Story
        </h2>
      </div>

      {/* Progress bar */}
      <div className="flex items-center gap-1.5 px-6 mb-4" style={{ opacity: 0, ...(isVisible ? { animation: 'film-fadeSlideUp 0.8s ease 0.2s both' } : {}) }}>
        {interviews.map((_: any, idx: number) => (
          <div key={idx} style={{ flex: 1, height: '2px', borderRadius: '1px', background: `${tc.gray}30`, overflow: 'hidden', cursor: 'pointer' }} onClick={() => setActiveScene(idx)}>
            <div style={{
              width: idx < activeScene ? '100%' : idx === activeScene ? '100%' : '0%',
              height: '100%',
              background: tc.accent,
              borderRadius: '1px',
              transition: 'width 0.4s ease',
              opacity: idx <= activeScene ? 1 : 0,
            }} />
          </div>
        ))}
      </div>

      {/* Current story card */}
      <div
        onClick={handleTap}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        style={{ padding: '0 16px', cursor: 'pointer', touchAction: 'pan-y', opacity: 0, ...(isVisible ? { animation: 'film-fadeSlideUp 0.8s ease 0.3s both' } : {}) }}
      >
        <div key={activeScene} style={{ animation: 'film-fadeSlideUp 0.4s ease both' }}>
          <div style={{ padding: '8px 20px 4px', marginBottom: '4px' }}>
            <span style={{ fontFamily: fonts.body, fontSize: '9px', fontWeight: 500, letterSpacing: '4px', color: tc.accent }}>
              {String(activeScene + 1).padStart(2, '0')} / {String(interviews.length).padStart(2, '0')}
            </span>
          </div>
          <FilmSceneCard item={item} idx={activeScene} total={interviews.length} groomName={groomName} brideName={brideName} fonts={fonts} tc={tc} show={isVisible} />
        </div>

        {/* Tap hint */}
        <div className="text-center" style={{ marginTop: '16px' }}>
          <span style={{ fontFamily: fonts.body, fontSize: '10px', letterSpacing: '2px', color: `${tc.gray}80` }}>
            TAP TO NEXT
          </span>
        </div>
      </div>

      {/* Dot indicator */}
      <div className="flex items-center justify-center gap-2" style={{ marginTop: '16px' }}>
        {interviews.map((_: any, idx: number) => (
          <button
            key={idx}
            onClick={(e) => { e.stopPropagation(); setActiveScene(idx) }}
            style={{
              width: idx === activeScene ? '18px' : '5px',
              height: '5px',
              borderRadius: '3px',
              background: idx === activeScene ? tc.accent : `${tc.gray}40`,
              border: 'none',
              padding: 0,
              cursor: 'pointer',
              transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
            }}
          />
        ))}
      </div>
    </div>
  )
}

// ===== Chapter 3: Filmstrip Gallery =====
function ChapterThree({ invitation, fonts, tc, onOpenLightbox, bgOverride }: {
  invitation: any; fonts: FontConfig; tc: ColorConfig; onOpenLightbox: (idx: number) => void; bgOverride?: string
}) {
  const dfs = (px: number) => `${Math.round(px * (fonts.ds || 1))}px`
  const { ref, isVisible } = useScrollReveal()
  const images = (invitation.gallery?.images || []).map(extractImageUrl).filter(Boolean)
  const [showAllGrid, setShowAllGrid] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  // 배경 밝기로 라이트/다크 판정 (기본 배경색을 커스텀해도 커버가 다크로 오판되지 않게)
  const isLight = (() => {
    const hex = (tc.background || '#FFFFFF').replace('#', '')
    if (hex.length < 6) return true
    const r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16)
    return (0.299 * r + 0.587 * g + 0.114 * b) > 150
  })()
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const pausedRef = useRef(false)
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const onScreen = useOnScreen(ref)

  // Auto-scroll: 이미지를 복제하여 무한 루프 스크롤 (화면 밖으로 나가면 멈춤)
  useEffect(() => {
    if (!isVisible || !onScreen || images.length <= 1) return

    const scrollEl = scrollRef.current?.querySelector('.filmstrip-scroll') as HTMLDivElement | null
    if (!scrollEl) return

    // 한 세트 폭 = 프레임수 * (프레임폭 + gap)
    const frameWidth = 180
    const frameGap = 4
    const oneSetWidth = images.length * (frameWidth + frameGap)

    const startAutoScroll = () => {
      stopAutoScroll()
      pausedRef.current = false
      scrollEl.style.scrollSnapType = 'none'

      intervalRef.current = setInterval(() => {
        if (pausedRef.current || !scrollEl) return
        scrollEl.scrollLeft += 1
        // 한 세트만큼 스크롤되면 즉시 원위치 (끊김 없는 무한 루프)
        if (scrollEl.scrollLeft >= oneSetWidth) {
          scrollEl.scrollLeft -= oneSetWidth
        }
      }, 30)
    }

    const stopAutoScroll = () => {
      if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null }
    }

    // 사용자 터치 시 일시 정지, 3초 후 자동 스크롤 재개
    const pauseAutoScroll = () => {
      pausedRef.current = true
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current)
      resumeTimerRef.current = setTimeout(() => {
        pausedRef.current = false
      }, 3000)
    }

    scrollEl.addEventListener('touchstart', pauseAutoScroll, { passive: true })
    scrollEl.addEventListener('mousedown', pauseAutoScroll)
    scrollEl.addEventListener('wheel', pauseAutoScroll, { passive: true })

    const initTimer = setTimeout(startAutoScroll, 1000)

    return () => {
      clearTimeout(initTimer)
      stopAutoScroll()
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current)
      scrollEl.removeEventListener('touchstart', pauseAutoScroll)
      scrollEl.removeEventListener('mousedown', pauseAutoScroll)
      scrollEl.removeEventListener('wheel', pauseAutoScroll)
    }
  }, [isVisible, onScreen, images.length])

  if (images.length === 0) return null

  return (
    <div ref={ref} style={{ backgroundColor: bgOverride || tc.background }}>
      <div className="transition-all duration-1000" style={{ opacity: isVisible ? 1 : 0, transform: isVisible ? 'translateY(0)' : 'translateY(40px)' }}>
        {/* Chapter label */}
        <div className="text-center mb-8 px-6">
          <div style={{ fontFamily: fonts.body, fontSize: '9px', fontWeight: 300, letterSpacing: '3.5px', color: tc.gray, textTransform: 'uppercase' as const, marginBottom: '6px' }}>
            FILMSTRIP
          </div>
          <h2 style={{ fontFamily: fonts.display, fontSize: dfs(26), fontWeight: 400, fontStyle: 'italic', letterSpacing: '0.5px', color: tc.accent }}>
            Gallery
          </h2>
        </div>

        {/* Movie strip - horizontal scroll */}
        <div className="filmstrip-container" ref={scrollRef} style={{ background: '#1A1A1A' }}>
          {/* Top perforations */}
          <div className="filmstrip-perforations">
            {Array.from({ length: 30 }).map((_, i) => (
              <div key={i} className="filmstrip-hole" style={{ background: '#FFFFFF' }} />
            ))}
          </div>

          {/* Scrollable images - 무한 루프를 위해 이미지 2세트 렌더링 */}
          <div className="filmstrip-scroll">
            {[...images, ...(images.length > 1 ? images : [])].map((img: string, i: number) => {
              const originalIdx = i % images.length
              const imgSettings = (invitation.gallery as any)?.imageSettings?.[originalIdx] || {}
              return (
              <div key={i} className="filmstrip-frame" onClick={() => onOpenLightbox(originalIdx)}>
                <CroppedImageDiv src={img} crop={imgSettings} className="w-full h-full" />
              </div>
              )
            })}
          </div>

          {/* Bottom perforations */}
          <div className="filmstrip-perforations">
            {Array.from({ length: 30 }).map((_, i) => (
              <div key={i} className="filmstrip-hole" style={{ background: '#FFFFFF' }} />
            ))}
          </div>
        </div>

        <div className="text-center mt-4">
          <span style={{ fontFamily: fonts.display, fontSize: dfs(8), letterSpacing: '3px', color: tc.divider }}>
            Swipe &rarr;
          </span>
        </div>

        {/* Gallery grid - with show more for 6+ photos */}
        {images.length > 0 && (() => {
          const hasMoreGrid = images.length > 6 && !showAllGrid
          const visibleGridImages = hasMoreGrid ? images.slice(0, 6) : images
          // 마지막 줄이 3장으로 안 채워지면 마지막 사진을 가로로 — 1장 남으면 한 줄 전체(3:2), 2장 남으면 두 칸 차지
          const gridRem = visibleGridImages.length % 3
          const lastIdx = visibleGridImages.length - 1
          return (
            <div className="px-5 mt-8">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '3px' }}>
                {visibleGridImages.map((img: string, i: number) => {
                  const imgSettings = (invitation.gallery as any)?.imageSettings?.[i] || {}
                  // 가로로 넓힌 마지막 사진(1장 남음: 한 줄 전체 3:2 · 2장 남음: 두 칸) — 에디터에서 정한 가로 범위로
                  const wideLast = i === lastIdx && gridRem !== 0
                  const crop = wideLast && imgSettings.wide ? imgSettings.wide : imgSettings
                  return (
                    <div key={i} className="relative overflow-hidden" style={{
                      ...(i === lastIdx && gridRem === 1 ? { gridColumn: '1 / -1', aspectRatio: '3/2' } : i === lastIdx && gridRem === 2 ? { gridColumn: 'span 2' } : { aspectRatio: '3/4' }),
                      cursor: 'pointer',
                      opacity: 0,
                      ...(isVisible ? { animation: `${i % 2 === 0 ? 'film-photoScale' : 'film-photoScaleAlt'} 1s cubic-bezier(0.22,1,0.36,1) ${0.3 + i * 0.15}s both` } : {}),
                    }}
                      onClick={() => onOpenLightbox(i)}>
                      <CroppedImageDiv src={img} crop={crop} className="w-full h-full" />
                      {hasMoreGrid && i === 5 && (
                        <div
                          className="absolute inset-0 bg-black/40 flex items-center justify-center cursor-pointer"
                          onClick={(e) => { e.stopPropagation(); setShowAllGrid(true) }}
                        >
                          <span className="text-white text-lg font-light">+{images.length - 6}</span>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
              {hasMoreGrid && (
                <button
                  onClick={() => setShowAllGrid(true)}
                  className="w-full mt-3 py-3 text-center transition-colors hover:opacity-80"
                  style={{ border: `1px solid ${tc.divider}`, background: tc.background }}
                >
                  <span style={{ fontFamily: fonts.body, fontSize: dfs(13), color: tc.text }}>
                    +{images.length - 6}장 더 보기
                  </span>
                </button>
              )}
            </div>
          )
        })()}
      </div>
    </div>
  )
}

// ===== YouTube Video Section =====
function FilmVideoSection({ invitation, fonts, tc, bgOverride, onPlay, onStop }: { invitation: any; fonts: FontConfig; tc: ColorConfig; bgOverride?: string; onPlay?: () => void; onStop?: () => void }) {
  const dfs = (px: number) => `${Math.round(px * (fonts.ds || 1))}px`
  const youtube = invitation.youtube
  if (!youtube?.enabled || !youtube?.url) return null

  const match = youtube.url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|youtube\.com\/live\/)([a-zA-Z0-9_-]+)/)
  const videoId = match?.[1]
  if (!videoId) return null

  return (
    <div className="py-8 px-5" style={{ backgroundColor: bgOverride || tc.background }}>
      {/* Chapter label */}
      <div className="text-center mb-8">
        <div style={{ fontFamily: fonts.body, fontSize: '9px', fontWeight: 300, letterSpacing: '3.5px', color: tc.gray, textTransform: 'uppercase' as const, marginBottom: '6px' }}>
          MOVIE
        </div>
        <h2 style={{ fontFamily: fonts.display, fontSize: dfs(26), fontWeight: 400, fontStyle: 'italic', letterSpacing: '0.5px', color: tc.accent }}>
          {youtube.title || 'Featured Film'}
        </h2>
      </div>
      <div style={{ borderRadius: '4px', overflow: 'hidden' }}>
        <YouTubeLite videoId={videoId} onPlay={onPlay} onStop={onStop} />
      </div>
    </div>
  )
}

// ===== The Premiere (Wedding Details - Ticket Design) =====
function ThePremiere({ invitation, fonts, tc, bgOverride }: { invitation: any; fonts: FontConfig; tc: ColorConfig; bgOverride?: string }) {
  const dfs = (px: number) => `${Math.round(px * (fonts.ds || 1))}px`
  const ct = tc.cardText || tc.text
  const cg = tc.cardGray || tc.gray
  const { ref, isVisible } = useScrollReveal()
  const w = invitation.wedding || {}
  const date = w.date ? parseDateOnly(w.date) : null
  const dayNamesKr = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']
  const groom = invitation.groom || {}
  const bride = invitation.bride || {}
  const groomName = groom.name || ''
  const brideName = bride.name || ''

  return (
    <div ref={ref} className="px-5 py-4" style={{ backgroundColor: bgOverride || tc.sectionBg }}>
      <div className="transition-all duration-1000" style={{ opacity: isVisible ? 1 : 0, transform: isVisible ? 'translateY(0)' : 'translateY(40px)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>

        {/* Chapter Title */}
        <div className="text-center" style={{ marginBottom: '24px' }}>
          <div className="flex items-center justify-center gap-3" style={{ marginBottom: '12px' }}>
            <div style={{ height: '1px', width: '20px', background: tc.divider }} />
            <span style={{ fontFamily: fonts.body, fontSize: '9px', fontWeight: 300, letterSpacing: '3.5px', color: tc.gray, textTransform: 'uppercase' as const }}>THE PREMIERE</span>
            <div style={{ height: '1px', width: '20px', background: tc.divider }} />
          </div>
          <div style={{ fontFamily: fonts.display, fontSize: dfs(26), fontWeight: 400, fontStyle: 'italic', letterSpacing: '0.5px', color: tc.accent }}>Wedding Day</div>
        </div>

        {/* ===== TICKET CARD ===== */}
        <div className="premiere-ticket" style={{ background: tc.cardBg, borderRadius: '16px', overflow: 'hidden', boxShadow: '0 4px 24px rgba(0,0,0,0.06)', position: 'relative', alignSelf: 'stretch' }}>

          {/* WITH LOVE stamp overlay */}
          <div className={`premiere-stamp ${isVisible ? 'stamp-visible' : ''}`} style={{ color: tc.accent, borderColor: tc.accent }}>
            <span style={{ fontFamily: "var(--font-playfair), 'Playfair Display', serif", fontStyle: 'italic', fontSize: dfs(9.5), letterSpacing: '0.02em', color: tc.accent, fontWeight: 600, textAlign: 'center', lineHeight: 1.25 }}>With<br />Love</span>
          </div>

          {/* Ticket Top - Title Area */}
          <div style={{ padding: '28px 24px 20px', borderBottom: `1px dashed ${tc.cardText ? getAccentTint(tc.accent, 0.70) : tc.divider}`, position: 'relative' }}>
            {/* Notches */}
            <div style={{ position: 'absolute', width: '20px', height: '20px', borderRadius: '50%', background: bgOverride || tc.sectionBg, top: '100%', left: '-10px', transform: 'translateY(-50%)' }} />
            <div style={{ position: 'absolute', width: '20px', height: '20px', borderRadius: '50%', background: bgOverride || tc.sectionBg, top: '100%', right: '-10px', transform: 'translateY(-50%)' }} />

            {/* 도장(오른쪽 위)이 아래 부모님 이름을 가리지 않게 간격 확보 */}
            <div className="flex items-center justify-between" style={{ marginBottom: '34px' }}>
              <span style={{ fontFamily: "var(--font-playfair), 'Playfair Display', serif", fontStyle: 'italic', fontSize: dfs(11), letterSpacing: '0.03em', color: tc.accent }}>Reserved for You</span>
              <span style={{ fontFamily: "var(--font-playfair), 'Playfair Display', serif", fontStyle: 'italic', fontSize: dfs(11), letterSpacing: '0.03em', color: cg }}>Premiere</span>
            </div>

            {/* Parents + Names */}
            <div className="flex items-center justify-center my-6">
              <div className="text-center" style={{ flex: 1 }}>
                {invitation.sectionVisibility?.parentNames !== false && (groom.father?.name || groom.mother?.name) && (
                  <>
                    <p style={{ fontFamily: fonts.body, fontSize: '11px', color: cg, lineHeight: 1.6 }}>
                      {groom.father?.name && <>{(groom.father as any)?.deceased ? (invitation.deceasedDisplayStyle === 'hanja' ? '故 ' : <><img src="/icons/chrysanthemum.svg" alt="고인" className="inline w-3 h-3 mr-0.5 opacity-70 align-middle" style={{ verticalAlign: 'middle', marginTop: '-2px' }} />{' '}</>) : ''}{groom.father.name} &middot; </>}
                      {groom.mother?.name && <>{(groom.mother as any)?.deceased ? (invitation.deceasedDisplayStyle === 'hanja' ? '故 ' : <><img src="/icons/chrysanthemum.svg" alt="고인" className="inline w-3 h-3 mr-0.5 opacity-70 align-middle" style={{ verticalAlign: 'middle', marginTop: '-2px' }} />{' '}</>) : ''}{groom.mother.name}</>}
                    </p>
                    <p style={{ fontFamily: fonts.body, fontSize: '10px', color: cg, marginTop: '2px' }}>의 {groom.familyRole || '아들'}</p>
                  </>
                )}
                <p style={{ fontFamily: fonts.displayKr, fontSize: '22px', fontWeight: 300, letterSpacing: '3px', color: ct, marginTop: '6px' }}>{groomName}</p>
              </div>
              <div className="flex-shrink-0" style={{ margin: '0 4px', alignSelf: 'flex-end', marginBottom: '4px' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill={tc.accent} xmlns="http://www.w3.org/2000/svg">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                </svg>
              </div>
              <div className="text-center" style={{ flex: 1 }}>
                {invitation.sectionVisibility?.parentNames !== false && (bride.father?.name || bride.mother?.name) && (
                  <>
                    <p style={{ fontFamily: fonts.body, fontSize: '11px', color: cg, lineHeight: 1.6 }}>
                      {bride.father?.name && <>{(bride.father as any)?.deceased ? (invitation.deceasedDisplayStyle === 'hanja' ? '故 ' : <><img src="/icons/chrysanthemum.svg" alt="고인" className="inline w-3 h-3 mr-0.5 opacity-70 align-middle" style={{ verticalAlign: 'middle', marginTop: '-2px' }} />{' '}</>) : ''}{bride.father.name} &middot; </>}
                      {bride.mother?.name && <>{(bride.mother as any)?.deceased ? (invitation.deceasedDisplayStyle === 'hanja' ? '故 ' : <><img src="/icons/chrysanthemum.svg" alt="고인" className="inline w-3 h-3 mr-0.5 opacity-70 align-middle" style={{ verticalAlign: 'middle', marginTop: '-2px' }} />{' '}</>) : ''}{bride.mother.name}</>}
                    </p>
                    <p style={{ fontFamily: fonts.body, fontSize: '10px', color: cg, marginTop: '2px' }}>의 {bride.familyRole || '딸'}</p>
                  </>
                )}
                <p style={{ fontFamily: fonts.displayKr, fontSize: '22px', fontWeight: 300, letterSpacing: '3px', color: ct, marginTop: '6px' }}>{brideName}</p>
              </div>
            </div>
          </div>

          {/* Ticket Middle - Date & Venue Info */}
          <div style={{ padding: '24px', borderBottom: `1px dashed ${tc.cardText ? getAccentTint(tc.accent, 0.70) : tc.divider}`, position: 'relative' }}>
            {/* Notches */}
            <div style={{ position: 'absolute', width: '20px', height: '20px', borderRadius: '50%', background: tc.sectionBg, top: '100%', left: '-10px', transform: 'translateY(-50%)' }} />
            <div style={{ position: 'absolute', width: '20px', height: '20px', borderRadius: '50%', background: tc.sectionBg, top: '100%', right: '-10px', transform: 'translateY(-50%)' }} />

            {/* Date & Time Grid */}
            {date && w.showDate !== false && (
              <>
                <div className="flex items-center justify-center mb-3">
                  <div style={{ fontFamily: fonts.body, fontSize: '13px', fontWeight: 400, color: ct, letterSpacing: '1px', whiteSpace: 'nowrap' }}>
                    {date.getFullYear()}. {String(date.getMonth() + 1).padStart(2, '0')}. {String(date.getDate()).padStart(2, '0')}
                  </div>
                  <div style={{ width: '1px', height: '12px', background: tc.cardText ? getAccentTint(tc.accent, 0.70) : tc.divider, margin: '0 10px' }} />
                  <div style={{ fontFamily: fonts.body, fontSize: '13px', color: ct, whiteSpace: 'nowrap' }}>
                    {dayNamesKr[date.getDay()]}
                  </div>
                  <div style={{ width: '1px', height: '12px', background: tc.cardText ? getAccentTint(tc.accent, 0.70) : tc.divider, margin: '0 10px' }} />
                  <div style={{ fontFamily: fonts.body, fontSize: '13px', color: ct, whiteSpace: 'nowrap' }}>
                    {w.timeDisplay || w.time || ''}
                  </div>
                </div>
                {/* D-day */}
                <div className="text-center mb-6">
                  {(() => {
                    const today = new Date()
                    today.setHours(0, 0, 0, 0)
                    const wDate = new Date(date)
                    wDate.setHours(0, 0, 0, 0)
                    const diff = Math.round((wDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
                    const label = diff > 0 ? `결혼식까지 ${diff}일 남았어요.` : diff === 0 ? '오늘 결혼합니다' : `결혼한 지 ${Math.abs(diff)}일`
                    return (
                      <span style={{ fontFamily: fonts.body, fontSize: '12px', color: tc.accent, letterSpacing: '1px' }}>
                        {label}
                      </span>
                    )
                  })()}
                </div>
              </>
            )}

            {/* Venue */}
            {w.showVenue !== false && (
            <div style={{ background: getAccentTint(tc.accent, 0.85), borderRadius: '8px', padding: '16px', textAlign: 'center' }}>
              <div style={{ fontFamily: "var(--font-playfair), 'Playfair Display', serif", fontStyle: 'italic', fontSize: dfs(11), letterSpacing: '0.03em', color: tc.accent, marginBottom: '8px' }}>Theater</div>
              <p style={{ fontFamily: fonts.displayKr, fontSize: '16px', fontWeight: 500, color: ct }}>{w.venue?.name || ''}</p>
              {w.venue?.hall && !w.venue?.hideHall && (
                <p style={{ fontFamily: fonts.body, fontSize: '12px', color: cg, marginTop: '4px' }}>{w.venue.hall}</p>
              )}
              <div className="flex items-center justify-center gap-1.5" style={{ marginTop: '6px' }}>
                <p style={{ fontFamily: fonts.body, fontSize: '11px', color: cg, lineHeight: 1.6 }}>{w.venue?.address || ''}</p>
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
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={cg} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.6 }}>
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                    <span className="addr-copied" style={{ fontFamily: fonts.body, fontSize: '9px', color: cg, position: 'absolute', left: '50%', transform: 'translateX(-50%)', whiteSpace: 'nowrap', marginTop: '2px' }}></span>
                  </button>
                )}
              </div>
            </div>
            )}
          </div>

          {/* Ticket Bottom - Map */}
          <div style={{ padding: '24px' }}>
            {/* Map buttons */}
            {w.showVenue !== false && w.venue?.address && (() => {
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
                      className="flex flex-col items-center py-3" style={{ background: getAccentTint(tc.accent, 0.85), borderRadius: '8px' }}>
                      <div className="w-6 h-6 rounded-full flex items-center justify-center mb-1.5" style={{ background: m.color }}>
                        <span style={{ color: m.letterColor, fontSize: '9px', fontWeight: 700 }}>{m.letter}</span>
                      </div>
                      <span style={{ fontFamily: fonts.displayKr, fontSize: dfs(7), letterSpacing: '1px', color: cg }}>{m.label}</span>
                    </a>
                  ))}
                </div>
              )
            })()}
          </div>
        </div>

        {/* Directions - inline */}
        {w.showVenue !== false && w.directions && (w.directions.car || w.directions.publicTransport || w.directions.train || w.directions.expressBus || (w.directions.extraInfoEnabled && w.directions.extraInfoText)) && (
          <div style={{ marginTop: '24px', display: 'flex', flexDirection: 'column', gap: '10px', alignSelf: 'stretch', width: '100%' }}>
            {w.directions.car && (
              <div className="direction-card revealed" style={{ padding: '14px 16px', background: tc.cardBg, borderRadius: '10px', borderLeft: `3px solid ${tc.accent}50` }}>
                <div style={{ fontFamily: "var(--font-playfair), 'Playfair Display', serif", fontStyle: 'italic', fontSize: dfs(11), letterSpacing: '0.03em', color: tc.accent, marginBottom: '6px' }}>By Car</div>
                <p style={{ fontFamily: fonts.body, fontSize: '12px', lineHeight: 1.6, color: cg, whiteSpace: 'pre-line' }}>{w.directions.car}</p>
              </div>
            )}
            {w.directions.publicTransport && (
              <div className="direction-card revealed" style={{ padding: '14px 16px', background: tc.cardBg, borderRadius: '10px', borderLeft: `3px solid ${tc.accent}50` }}>
                <div style={{ fontFamily: "var(--font-playfair), 'Playfair Display', serif", fontStyle: 'italic', fontSize: dfs(11), letterSpacing: '0.03em', color: tc.accent, marginBottom: '6px' }}>Public Transit</div>
                <p style={{ fontFamily: fonts.body, fontSize: '12px', lineHeight: 1.6, color: cg, whiteSpace: 'pre-line' }}>{w.directions.publicTransport}</p>
              </div>
            )}
            {w.directions.train && (
              <div className="direction-card revealed" style={{ padding: '14px 16px', background: tc.cardBg, borderRadius: '10px', borderLeft: `3px solid ${tc.accent}50` }}>
                <div style={{ fontFamily: "var(--font-playfair), 'Playfair Display', serif", fontStyle: 'italic', fontSize: dfs(11), letterSpacing: '0.03em', color: tc.accent, marginBottom: '6px' }}>Train</div>
                <p style={{ fontFamily: fonts.body, fontSize: '12px', lineHeight: 1.6, color: cg, whiteSpace: 'pre-line' }}>{typeof w.directions.train === 'string' ? w.directions.train : ''}</p>
              </div>
            )}
            {w.directions.expressBus && (
              <div className="direction-card revealed" style={{ padding: '14px 16px', background: tc.cardBg, borderRadius: '10px', borderLeft: `3px solid ${tc.accent}50` }}>
                <div style={{ fontFamily: "var(--font-playfair), 'Playfair Display', serif", fontStyle: 'italic', fontSize: dfs(11), letterSpacing: '0.03em', color: tc.accent, marginBottom: '6px' }}>Express Bus</div>
                <p style={{ fontFamily: fonts.body, fontSize: '12px', lineHeight: 1.6, color: cg, whiteSpace: 'pre-line' }}>{typeof w.directions.expressBus === 'string' ? w.directions.expressBus : ''}</p>
              </div>
            )}
            {w.directions.extraInfoEnabled && w.directions.extraInfoText && (
              <div className="direction-card revealed" style={{ padding: '14px 16px', background: tc.cardBg, borderRadius: '10px', borderLeft: `3px solid ${tc.accent}50` }}>
                <div style={/^[\x20-\x7E]*$/.test(w.directions.extraInfoTitle || 'Info') ? { fontFamily: "var(--font-playfair), 'Playfair Display', serif", fontStyle: 'italic', fontSize: dfs(11), letterSpacing: '0.03em', color: tc.accent, marginBottom: '6px' } : { fontFamily: fonts.displayKr, fontSize: dfs(9), letterSpacing: '0.08em', color: tc.accent, marginBottom: '6px' }}>{(w.directions.extraInfoTitle || 'Info').split(' ').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ')}</div>
                <p style={{ fontFamily: fonts.body, fontSize: '12px', lineHeight: 1.6, color: cg, whiteSpace: 'pre-line' }}>{w.directions.extraInfoText}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ===== Kakao Map Section =====
function MapSection({ invitation, fonts, tc }: { invitation: any; fonts: FontConfig; tc: ColorConfig }) {
  const dfs = (px: number) => `${Math.round(px * (fonts.ds || 1))}px`
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const { ref, isVisible } = useScrollReveal()
  const [mapError, setMapError] = useState(false)
  // 3-state touch lock: locked → hint → active
  const [mapState, setMapState] = useState<'locked' | 'hint' | 'active'>('locked')
  const mapActive = mapState === 'active'
  const deactivateTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleOverlayTap = useCallback(() => {
    if (mapState === 'locked') {
      setMapState('hint')
      if (hintTimer.current) clearTimeout(hintTimer.current)
      hintTimer.current = setTimeout(() => {
        setMapState(prev => prev === 'hint' ? 'locked' : prev)
      }, 3000)
    } else if (mapState === 'hint') {
      if (hintTimer.current) clearTimeout(hintTimer.current)
      setMapState('active')
    }
  }, [mapState])

  useEffect(() => {
    if (mapState === 'locked') return
    const handler = (e: TouchEvent | MouseEvent) => {
      if (mapContainerRef.current && !mapContainerRef.current.parentElement?.contains(e.target as Node)) {
        setMapState('locked')
        if (deactivateTimer.current) clearTimeout(deactivateTimer.current)
        if (hintTimer.current) clearTimeout(hintTimer.current)
      }
    }
    document.addEventListener('touchstart', handler, { passive: true })
    return () => { document.removeEventListener('touchstart', handler) }
  }, [mapState])

  useEffect(() => {
    return () => {
      if (deactivateTimer.current) clearTimeout(deactivateTimer.current)
      if (hintTimer.current) clearTimeout(hintTimer.current)
    }
  }, [])

  const w = invitation.wedding || {}
  const address = w.venue?.address
  const venueName = w.venue?.name || ''

  useEffect(() => {
    if (!address || !isVisible) return

    const initMap = () => {
      const geocoder = new window.kakao.maps.services.Geocoder()
      const container = mapContainerRef.current
      if (!container) return

      geocoder.addressSearch(address, (result: { x: string; y: string }[], status: string) => {
        if (status === window.kakao.maps.services.Status.OK && result[0]) {
          const lat = parseFloat(result[0].y)
          const lng = parseFloat(result[0].x)
          const center = new window.kakao.maps.LatLng(lat, lng)
          const map = new window.kakao.maps.Map(container, { center, level: 3 })
          const marker = new window.kakao.maps.Marker({ position: center })
          marker.setMap(map)
          const infowindow = new window.kakao.maps.InfoWindow({
            content: `<div style="padding:5px;font-size:12px;white-space:nowrap;">${venueName}</div>`,
          })
          infowindow.open(map, marker)
        } else {
          setMapError(true)
        }
      })
    }

    if (window.kakao?.maps?.services) {
      initMap()
      return
    }

    const kakaoKey = process.env.NEXT_PUBLIC_KAKAO_JS_KEY || '0890847927f3189d845391481ead8ecc'
    const script = document.createElement('script')
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${kakaoKey}&libraries=services&autoload=false`
    script.async = true
    script.onload = () => { window.kakao.maps.load(initMap) }
    document.head.appendChild(script)
  }, [address, venueName, isVisible])

  if (!address) return null

  return (
    <div ref={ref} className="px-5" style={{ backgroundColor: tc.background }}>
      <div className="transition-all duration-1000" style={{ opacity: isVisible ? 1 : 0, transform: isVisible ? 'translateY(0)' : 'translateY(30px)' }}>
        <div className="text-center mb-6">
          <div className="flex items-center justify-center gap-3 mb-3">
            <div style={{ height: '1px', width: '20px', background: tc.divider }} />
            <span style={{ fontFamily: fonts.displayKr, fontSize: dfs(8), letterSpacing: '5px', color: tc.gray }}>Location</span>
            <div style={{ height: '1px', width: '20px', background: tc.divider }} />
          </div>
        </div>

        {/* Map container with touch lock overlay */}
        {!mapError ? (
          <div style={{ position: 'relative' }}>
            <div ref={mapContainerRef} style={{
              width: '100%', height: '240px', borderRadius: '8px', overflow: 'hidden',
              border: `1px solid ${tc.divider}`, background: tc.sectionBg,
            }} />
            {!mapActive && (
              <div
                onClick={handleOverlayTap}
                style={{
                  position: 'absolute', inset: 0, zIndex: 1, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: 'rgba(255,255,255,0.01)', borderRadius: '8px',
                }}
              >
                {mapState === 'hint' && (
                  <span style={{
                    padding: '6px 14px', borderRadius: 20,
                    background: 'rgba(0,0,0,0.45)', color: '#fff',
                    fontSize: 11, letterSpacing: '0.02em',
                    pointerEvents: 'none',
                  }}>
                    지도를 한 번 더 터치하면 이동할 수 있어요
                  </span>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-8" style={{ background: tc.sectionBg, borderRadius: '8px' }}>
            <p style={{ fontFamily: fonts.body, fontSize: '12px', color: tc.gray }}>지도를 불러올 수 없습니다</p>
          </div>
        )}

        {/* Address copy */}
        <div className="mt-4 text-center">
          <p style={{ fontFamily: fonts.body, fontSize: '12px', color: tc.gray, marginBottom: '8px' }}>{address}</p>
          <button onClick={() => { navigator.clipboard.writeText(address); alert('주소가 복사되었습니다.') }}
            style={{
              fontFamily: fonts.display, fontSize: dfs(9), letterSpacing: '2px', color: tc.accent,
              background: 'none', border: `1px solid ${tc.accent}40`, padding: '6px 16px', cursor: 'pointer', borderRadius: '4px',
            }}>
            주소 복사
          </button>
        </div>
      </div>
    </div>
  )
}

// ===== Guidance Section (with integrated Gift accordion) =====
function GuidanceSection({ invitation, fonts, tc, bgOverride }: { invitation: any; fonts: FontConfig; tc: ColorConfig; bgOverride?: string }) {
  const dfs = (px: number) => `${Math.round(px * (fonts.ds || 1))}px`
  const { ref, isVisible } = useScrollReveal()
  const info = invitation.content?.info
  const defaultItemOrder = ['dressCode', 'photoBooth', 'photoShare', 'flowerGift', 'flowerChild', 'wreath', 'shuttle', 'reception']
  const enabledItems = info ? [
    ...(info.itemOrder || defaultItemOrder).filter((key: string) => info[key]?.enabled && info[key]?.content),
    ...(info.customItems || []).filter((item: any) => item.enabled && item.content).map((_: any, i: number) => `custom-${i}`),
  ] : []

  if (invitation.sectionVisibility?.guidance === false) return null
  if (enabledItems.length === 0 && !invitation.guidance?.enabled) return null

  const isDark = !!tc.cardText
  const cardBorder = isDark ? tc.divider : getAccentTint(tc.accent, 0.70)

  return (
    <div ref={ref} style={{ backgroundColor: bgOverride || tc.background }}>
      <div className="transition-all duration-1000" style={{ opacity: isVisible ? 1 : 0, transform: isVisible ? 'translateY(0)' : 'translateY(30px)' }}>
        {/* Chapter title with animation */}
        <div className="text-center mb-8 px-6">
          <div className="flex items-center justify-center gap-3" style={{ marginBottom: '12px' }}>
            <div style={{ height: '1px', width: '20px', background: tc.divider }} />
            <span style={{ fontFamily: fonts.body, fontSize: '9px', fontWeight: 300, letterSpacing: '3.5px', color: tc.gray, textTransform: 'uppercase' as const }}>INFORMATION</span>
            <div style={{ height: '1px', width: '20px', background: tc.divider }} />
          </div>
          <div style={{ fontFamily: fonts.display, fontSize: dfs(26), fontWeight: 400, fontStyle: 'italic', letterSpacing: '0.5px', color: tc.accent }}>Notice</div>
        </div>

        {invitation.guidance?.image && (
          <div className="px-6 mb-8">
            <div className="w-full overflow-hidden" style={{ aspectRatio: '16/9' }}>
              <CroppedImageDiv src={invitation.guidance.image} crop={(invitation.guidance as any).imageSettings || {}} className="w-full h-full" />
            </div>
          </div>
        )}

        {/* Info cards with slide-in animation */}
        {enabledItems.length > 0 && (
          <div className="px-6" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {enabledItems.map((key: string, i: number) => {
              const isCustom = key.startsWith('custom-')
              const item = isCustom ? info.customItems[parseInt(key.split('-')[1])] : info[key]
              if (!item?.enabled || !item?.content) return null
              return (
                <div key={i}
                  className={`info-card-anim ${isVisible ? 'info-visible' : ''}`}
                  style={{
                    padding: '20px',
                    background: isDark ? '#1A1A1A' : tc.cardBg,
                    border: `0.5px solid ${cardBorder}`,
                    borderLeft: `3px solid ${tc.accent}40`,
                    position: 'relative', overflow: 'hidden',
                    animationDelay: isVisible ? `${0.8 + i * 0.2}s` : undefined,
                  }}
                >
                  <div style={{ fontFamily: fonts.body, fontSize: '10px', fontWeight: 500, letterSpacing: '3px', color: tc.accent, marginBottom: '10px', textTransform: 'uppercase' as const }}>
                    {item.title?.toUpperCase()}
                  </div>
                  <p style={{ fontFamily: fonts.body, fontSize: '12px', fontWeight: 300, lineHeight: 1.6, color: isDark ? tc.text : (tc.cardGray || tc.gray), whiteSpace: 'pre-line', letterSpacing: '0.3px' }}>{item.content}</p>
                  {item.buttonText && item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ display: 'block', width: '100%', boxSizing: 'border-box', textAlign: 'center', marginTop: '14px', padding: '11px 18px', fontFamily: fonts.body, fontSize: '10px', fontWeight: 500, letterSpacing: '2px', color: tc.accent, border: `1px solid ${tc.accent}80`, textDecoration: 'none', textTransform: 'uppercase' as const }}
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

// ===== Credits Roll (auto-scroll) =====
function CreditsSection({ invitation, fonts, tc, bgOverride }: { invitation: any; fonts: FontConfig; tc: ColorConfig; bgOverride?: string }) {
  const dfs = (px: number) => `${Math.round(px * (fonts.ds || 1))}px`
  const { ref, isVisible } = useScrollReveal()
  const onScreen = useOnScreen(ref)
  const thankYou = invitation.content?.thankYou
  if (!thankYou) return null
  const playState = onScreen ? 'running' : 'paused'

  // Star positions (10 stars with varied sizes, positions, timing)
  const stars = [
    { top: '8%', left: '12%', dur: '2.5s', delay: '0s', brightness: 0.5 },
    { top: '15%', left: '78%', dur: '3.2s', delay: '0.8s', brightness: 0.7 },
    { top: '25%', left: '45%', dur: '2.8s', delay: '1.5s', brightness: 0.4 },
    { top: '35%', left: '88%', dur: '3.5s', delay: '0.3s', brightness: 0.6 },
    { top: '50%', left: '6%', dur: '2.2s', delay: '1.2s', brightness: 0.5 },
    { top: '60%', left: '92%', dur: '3.0s', delay: '0.6s', brightness: 0.8 },
    { top: '70%', left: '22%', dur: '2.7s', delay: '1.8s', brightness: 0.4 },
    { top: '78%', left: '65%', dur: '3.3s', delay: '0.2s', brightness: 0.6 },
    { top: '88%', left: '35%', dur: '2.4s', delay: '1.0s', brightness: 0.5 },
    { top: '92%', left: '82%', dur: '3.1s', delay: '1.4s', brightness: 0.7 },
  ]

  return (
    <div ref={ref} className="overflow-hidden" style={{ backgroundColor: bgOverride || tc.sectionBg, position: 'relative' }}>
      {/* Twinkling stars */}
      <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
        {stars.map((s, i) => (
          <div key={i} style={{
            position: 'absolute', top: s.top, left: s.left,
            width: '2px', height: '2px', background: '#fff', borderRadius: '50%',
            opacity: 0,
            animation: isVisible ? `twinkle ${s.dur} ease-in-out ${s.delay} infinite` : 'none',
            animationPlayState: playState,
            ['--brightness' as string]: s.brightness,
          } as React.CSSProperties} />
        ))}
      </div>
      <div className="transition-all duration-1000" style={{ opacity: isVisible ? 1 : 0 }}>
        {/* Credits viewport */}
        <div className="credits-viewport">
          <div className={`credits-roll ${isVisible ? 'credits-animate' : ''}`} style={{ animationPlayState: playState }}>
            {/* Title - section-sub-title style (accent italic) */}
            <div className="text-center mb-12">
              <div style={{ fontFamily: fonts.display, fontSize: dfs(26), fontWeight: 400, fontStyle: 'italic', letterSpacing: '0.5px', color: tc.accent }}>
                {(thankYou.title || 'Special Thanks').split(' ').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ')}
              </div>
            </div>

            {/* Credits content - bright white text */}
            <div className="text-center space-y-1">
              {thankYou.message?.split('\n').map((line: string, i: number) => {
                const isRole = /^[A-Z\s]+$/.test(line.trim()) && line.trim().length > 0
                const isEmpty = line.trim().length === 0
                if (isEmpty) return <div key={i} style={{ height: '20px' }} />
                return (
                  <p key={i} style={{
                    fontFamily: isRole ? fonts.display : fonts.body,
                    fontSize: isRole ? '9px' : '14px',
                    fontStyle: isRole ? undefined : 'italic',
                    letterSpacing: isRole ? '6px' : '1px',
                    lineHeight: isRole ? 2.8 : 1.7,
                    color: isRole ? tc.accent : tc.text,
                  }}>{line}</p>
                )
              })}
            </div>

            {/* Sign */}
            {thankYou.sign && (
              <div className="text-center mt-10">
                <div style={{ width: '1px', height: '20px', background: `${tc.divider}40`, margin: '0 auto 12px' }} />
                <p style={{ fontFamily: fonts.displayKr, fontSize: '13px', color: tc.text, fontWeight: 400 }}>
                  {thankYou.sign}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ===== Gift Section =====
function GiftSection({ invitation, fonts, tc, bgOverride }: { invitation: any; fonts: FontConfig; tc: ColorConfig; bgOverride?: string }) {
  const dfs = (px: number) => `${Math.round(px * (fonts.ds || 1))}px`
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
          <span style={{ fontFamily: fonts.body, fontSize: '11px', color: tc.gray }}>{acc.role}</span>
          <span style={{ fontFamily: fonts.body, fontSize: '12px', color: tc.cardText || tc.text, marginLeft: '8px' }}>{acc.bank} {acc.account}</span>
          {(acc.holder || acc.name) && <span style={{ fontFamily: fonts.body, fontSize: '11px', color: tc.gray, marginLeft: '6px' }}>{acc.holder || acc.name}</span>}
        </div>
        <button onClick={() => { navigator.clipboard.writeText(acc.account); alert('계좌번호가 복사되었습니다.') }}
          style={{ fontFamily: fonts.display, fontSize: dfs(9), letterSpacing: '1px', color: tc.accent, background: 'none', border: `1px solid ${tc.accent}50`, padding: '4px 12px', cursor: 'pointer' }}>
          Copy
        </button>
      </div>
    ))
  }

  return (
    <div className="px-6 py-12" style={{ backgroundColor: bgOverride || tc.sectionBg }}>
      <div className="text-center mb-8">
        <h3 style={{ fontFamily: fonts.displayKr, fontSize: '14px', color: tc.text, fontWeight: 400 }}>마음 전하실 곳</h3>
      </div>
      <div className="grid grid-cols-2 gap-3 mb-4">
        {(['groom', 'bride'] as const).map(side => (
          <button key={side} onClick={() => setExpandedSide(expandedSide === side ? null : side)}
            style={{
              fontFamily: fonts.displayKr, fontSize: '10px', letterSpacing: '2px', padding: '11px',
              border: `1px solid ${expandedSide === side ? tc.accent : tc.divider}`,
              background: expandedSide === side ? tc.accent : tc.cardBg,
              color: expandedSide === side ? '#FFFFFF' : (tc.cardText || tc.text), cursor: 'pointer', transition: 'all 0.3s',
            }}>
            {side === 'groom' ? '신랑측' : '신부측'}
          </button>
        ))}
      </div>
      {expandedSide && (
        <div style={{ padding: '12px 14px', background: tc.cardBg }}>{renderAccounts(expandedSide)}</div>
      )}
    </div>
  )
}

// ===== Sample Guestbook Messages (Movie-themed) =====
const sampleGuestbookMessages = [
  { id: 'sample-1', guest_name: '김지은', message: '이 러브스토리의 결말이 너무 아름다워요. 두 주인공의 해피엔딩을 축하합니다!', question: '두 주인공에게 관람평을 남겨주세요', created_at: '2026-05-20T10:30:00Z' },
  { id: 'sample-2', guest_name: '이준호', message: '올해 본 로맨스 중 최고! 앞으로도 명장면 많이 만들어가길', question: '두 주인공에게 관람평을 남겨주세요', created_at: '2026-05-19T14:20:00Z' },
  { id: 'sample-3', guest_name: '박서윤', message: '두 분의 케미가 역대급이에요. 오래오래 사랑하세요!', question: '두 주인공에게 관람평을 남겨주세요', created_at: '2026-05-18T09:15:00Z' },
  { id: 'sample-4', guest_name: '최민수', message: '속편이 기대되는 영화! 다음 시즌도 함께 응원할게요', question: '두 주인공에게 관람평을 남겨주세요', created_at: '2026-05-17T16:45:00Z' },
  { id: 'sample-5', guest_name: '정하나', message: '캐스팅 완벽합니다. 처음 봤을 때부터 찰떡이었어요', question: '두 사람의 첫인상은 어땠나요?', created_at: '2026-05-16T11:30:00Z' },
  { id: 'sample-6', guest_name: '강민지', message: '감독님 다음 작품도 기대할게요. 행복한 가정 꾸리세요!', question: '두 주인공에게 관람평을 남겨주세요', created_at: '2026-05-15T08:00:00Z' },
  { id: 'sample-7', guest_name: '윤서준', message: '엔딩 크레딧까지 완벽한 영화였어요. 결혼 축하드립니다!', question: '두 주인공에게 관람평을 남겨주세요', created_at: '2026-05-14T13:00:00Z' },
]

// ===== Audience Reviews (Guestbook) =====
function AudienceReviews({ invitation, invitationId, fonts, tc, isSample, bgOverride }: {
  invitation: any; invitationId: string; fonts: FontConfig; tc: ColorConfig; isSample?: boolean; bgOverride?: string
}) {
  const dfs = (px: number) => `${Math.round(px * (fonts.ds || 1))}px`
  const [messages, setMessages] = useState<any[]>(isSample ? sampleGuestbookMessages : [])
  const [name, setName] = useState('')
  const [guestPassword, setGuestPassword] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showAllMessages, setShowAllMessages] = useState(false)
  // 질문은 처음엔 첫 번째로(서버 · 화면이 같게 — 다르면 청첩장 전체를 다시 그림), 화면이 열린 뒤 무작위로 바꿈 (방명록은 아래쪽이라 바뀌는 게 안 보임)
  const [qIdx, setQIdx] = useState(0)
  useEffect(() => {
    const n = invitation.content?.guestbookQuestions?.length || 0
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (n > 1) setQIdx(Math.floor(Math.random() * n))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [carouselIdx, setCarouselIdx] = useState(0)
  const [carouselExit, setCarouselExit] = useState(-1)
  const carouselTimer = useRef<ReturnType<typeof setInterval> | null>(null)
  const carouselIdxRef = useRef(0)
  const questions: string[] = invitation.content?.guestbookQuestions || []
  const currentQ = questions[qIdx] || '두 사람에게 하고 싶은 말을 남겨주세요'
  const useCarousel = messages.length >= 3

  useEffect(() => {
    if (isSample) return
    fetch(`/api/guestbook?invitationId=${invitationId}`).then(r => r.json()).then((d: any) => setMessages(d.messages || d.data || [])).catch(() => {})
  }, [invitationId, isSample])

  // Keep ref in sync with state
  useEffect(() => { carouselIdxRef.current = carouselIdx }, [carouselIdx])

  // Auto-advance carousel
  useEffect(() => {
    if (!useCarousel) return
    carouselTimer.current = setInterval(() => {
      if (!reviewsOnScreenRef.current) return
      const currentIdx = carouselIdxRef.current
      setCarouselExit(currentIdx)
      setCarouselIdx((currentIdx + 1) % messages.length)
      setTimeout(() => setCarouselExit(-1), 600)
    }, 3500)
    return () => { if (carouselTimer.current) clearInterval(carouselTimer.current) }
  }, [useCarousel, messages.length])

  const goToSlide = useCallback((idx: number) => {
    if (idx === carouselIdxRef.current) return
    if (carouselTimer.current) clearInterval(carouselTimer.current)
    setCarouselExit(carouselIdxRef.current)
    setCarouselIdx(idx)
    setTimeout(() => setCarouselExit(-1), 600)
    carouselTimer.current = setInterval(() => {
      if (!reviewsOnScreenRef.current) return
      const currentIdx = carouselIdxRef.current
      setCarouselExit(currentIdx)
      setCarouselIdx((currentIdx + 1) % messages.length)
      setTimeout(() => setCarouselExit(-1), 600)
    }, 3500)
  }, [messages.length])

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
  const reviewsOnScreen = useOnScreen(ref)
  const reviewsOnScreenRef = useRef(true)
  reviewsOnScreenRef.current = reviewsOnScreen
  const cdiv = tc.cardText ? getAccentTint(tc.accent, 0.70) : tc.divider
  const isDark = !!tc.cardText
  const inputStyle: React.CSSProperties = { fontFamily: fonts.body, fontSize: '13px', padding: '10px 12px', border: `1px solid ${cdiv}`, background: tc.cardBg, outline: 'none', color: tc.cardText || tc.text, width: '100%' }

  const renderReviewCard = (msg: any, isActive: boolean, isExit: boolean) => (
    <div
      className={`review-card-anim ${isActive ? 'review-active' : ''} ${isExit ? 'review-exit' : ''}`}
      style={{ padding: '16px 18px', border: `0.5px solid ${tc.divider}`, background: isDark ? '#1A1A1A' : tc.cardBg }}
    >
      {/* Star rating with bounce animation */}
      <div style={{ display: 'flex', gap: '2px', marginBottom: '8px' }}>
        {[1, 2, 3, 4, 5].map(star => (
          <span key={star}
            className={`review-star-anim ${isActive ? 'star-active' : ''}`}
            style={{
              fontSize: '11px',
              color: isActive ? tc.accent : '#333',
              animationDelay: isActive ? `${star * 0.1}s` : undefined,
            }}>&#9733;</span>
        ))}
      </div>
      {invitation.content?.guestbookShowQuestion !== false && msg.question && <p style={{ fontFamily: fonts.body, fontSize: '10px', color: tc.gray, marginBottom: '6px', opacity: 0.7 }}>Q. {msg.question}</p>}
      <p style={{ fontFamily: fonts.body, fontSize: '12px', lineHeight: 1.6, color: isDark ? tc.text : (tc.cardText || tc.text), marginBottom: '8px', whiteSpace: 'pre-line' }}>{msg.message}</p>
      <div className="flex items-center justify-between">
        <span>
          <span style={{ fontFamily: fonts.body, fontSize: '11px', fontWeight: 500, color: tc.gray }}>&mdash; {msg.guest_name}</span>
          <GuestbookOwnActions invitationId={isSample ? null : invitationId} message={msg} onUpdated={(id, text) => setMessages(prev => prev.map(m => m.id === id ? { ...m, message: text } : m))} onDeleted={(id) => setMessages(prev => prev.filter(m => m.id !== id))} style={{ marginLeft: 8, fontSize: '10px', marginTop: '4px', color: tc.gray }} />
        </span>
        <span style={{ fontFamily: fonts.display, fontSize: dfs(10), color: tc.gray, opacity: 0.5 }}>{msg.created_at ? new Date(msg.created_at).toLocaleDateString() : ''}</span>
      </div>
    </div>
  )

  return (
    <div ref={ref} className="px-6" style={{ backgroundColor: bgOverride || tc.background }}>
      <div className="transition-all duration-1000" style={{ opacity: isVisible ? 1 : 0, transform: isVisible ? 'translateY(0)' : 'translateY(30px)' }}>
      {/* Chapter label area - MESSAGES / REVIEWS */}
      <div className="text-center" style={{ marginBottom: '32px' }}>
        <div className="flex items-center justify-center gap-3" style={{ marginBottom: '8px' }}>
          <span style={{ fontFamily: fonts.body, fontSize: '9px', fontWeight: 300, letterSpacing: '3.5px', color: tc.gray, textTransform: 'uppercase' as const }}>MESSAGES</span>
        </div>
        <div style={{ fontFamily: fonts.display, fontSize: dfs(26), fontWeight: 400, fontStyle: 'italic', letterSpacing: '0.5px', color: tc.accent }}>Guestbook</div>
      </div>
      <div className="text-center mb-6">
        <p key={qIdx} className={`gb-question-highlight ${isVisible ? 'highlight-visible' : ''}`}
          style={{ fontFamily: fonts.displayKr, fontSize: '14px', fontWeight: 400, lineHeight: 1.6, color: tc.text }}>{currentQ}</p>
        {questions.length > 1 && (
          <button onClick={() => setQIdx((qIdx + 1) % questions.length)}
            style={{ fontFamily: fonts.body, fontSize: '11px', color: tc.gray, background: 'none', border: 'none', cursor: 'pointer', marginTop: '12px', display: 'block', width: '100%' }}>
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
          style={{ width: '100%', fontFamily: fonts.displayKr, fontSize: '10px', letterSpacing: '3px', padding: '12px', background: tc.accent, color: '#FFFFFF', border: 'none', cursor: 'pointer', opacity: submitting ? 0.5 : 1 }}>
          Submit
        </button>
      </div>
      {messages.length === 0 ? (
        <p className="text-center" style={{ fontFamily: fonts.body, fontSize: '12px', color: tc.gray, padding: '16px 0' }}>첫 번째로 메시지를 남겨보세요!</p>
      ) : useCarousel ? (
        /* ===== Carousel mode (3+ messages) ===== */
        <div>
          <div className="review-carousel">
            {messages.map((msg: any, i: number) => (
              <Fragment key={msg.id || i}>
                {renderReviewCard(msg, i === carouselIdx, i === carouselExit)}
              </Fragment>
            ))}
          </div>
          {/* Dot navigation */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: '6px', marginTop: '16px' }}>
            {messages.map((_: any, i: number) => (
              <button key={i} onClick={() => goToSlide(i)}
                style={{
                  width: i === carouselIdx ? '16px' : '4px', height: '4px',
                  borderRadius: i === carouselIdx ? '2px' : '50%',
                  background: i === carouselIdx ? tc.accent : tc.gray,
                  opacity: i === carouselIdx ? 1 : 0.3,
                  transition: 'all 0.3s ease', border: 'none', padding: 0, cursor: 'pointer',
                }}
              />
            ))}
          </div>
          {/* Progress bar */}
          <div style={{ width: '100%', height: '2px', background: tc.divider, marginTop: '16px', borderRadius: '1px', overflow: 'hidden' }}>
            <div style={{ height: '100%', background: tc.accent, width: `${((carouselIdx + 1) / messages.length) * 100}%`, transition: 'width 0.3s ease', borderRadius: '1px' }} />
          </div>
          {/* Counter + Nav arrows */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '16px', marginTop: '12px' }}>
            <button onClick={() => goToSlide((carouselIdx - 1 + messages.length) % messages.length)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', color: tc.gray, fontSize: '14px', opacity: 0.6 }}
              aria-label="Previous review">&lsaquo;</button>
            <div style={{ fontFamily: fonts.body, fontSize: '10px', fontWeight: 300, letterSpacing: '3px', color: tc.gray, opacity: 0.5 }}>
              <span style={{ color: tc.accent, fontSize: '12px', opacity: 1 }}>{carouselIdx + 1}</span> / {messages.length}
            </div>
            <button onClick={() => goToSlide((carouselIdx + 1) % messages.length)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', color: tc.gray, fontSize: '14px', opacity: 0.6 }}
              aria-label="Next review">&rsaquo;</button>
          </div>
        </div>
      ) : (
        /* ===== List mode (<3 messages) ===== */
        <div className="space-y-3">
          {(showAllMessages ? messages : messages.slice(0, 5)).map((msg: any, i: number) => (
            <div key={msg.id || i} style={{ padding: '14px', border: `1px solid ${cdiv}`, background: tc.cardBg }}>
              {invitation.content?.guestbookShowQuestion !== false && msg.question && <p style={{ fontFamily: fonts.body, fontSize: '10px', color: tc.cardGray || tc.gray, marginBottom: '6px', opacity: 0.6 }}>Q. {msg.question}</p>}
              <p style={{ fontFamily: fonts.body, fontSize: '12px', lineHeight: 1.6, color: tc.cardText || tc.text, marginBottom: '8px', whiteSpace: 'pre-line' }}>{msg.message}</p>
              <div className="flex items-center justify-between">
                <span>
                  <span style={{ fontFamily: fonts.body, fontSize: '11px', color: tc.cardGray || tc.gray }}>&mdash; {msg.guest_name}</span>
                  <GuestbookOwnActions invitationId={isSample ? null : invitationId} message={msg} onUpdated={(id, text) => setMessages(prev => prev.map(m => m.id === id ? { ...m, message: text } : m))} onDeleted={(id) => setMessages(prev => prev.filter(m => m.id !== id))} style={{ marginLeft: 8, fontSize: '10px', marginTop: '4px', color: tc.cardGray || tc.gray }} />
                </span>
                <span style={{ fontFamily: fonts.display, fontSize: dfs(9), color: tc.cardGray || tc.gray, opacity: 0.4 }}>{msg.created_at ? new Date(msg.created_at).toLocaleDateString() : ''}</span>
              </div>
            </div>
          ))}
          {!showAllMessages && messages.length > 5 && (
            <button
              onClick={() => setShowAllMessages(true)}
              className="w-full py-3 text-center"
              style={{ fontFamily: fonts.display, fontSize: dfs(10), letterSpacing: '3px', color: tc.accent, border: `1px solid ${cdiv}`, background: 'transparent', cursor: 'pointer' }}>
              +{messages.length - 5} More Reviews
            </button>
          )}
        </div>
      )}
      </div>
    </div>
  )
}

// ===== Ticket-style RSVP =====
const ADMIT_WORDS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']

function TicketRsvp({ invitation, invitationId, fonts, tc, bgOverride }: {
  invitation: any; invitationId: string; fonts: FontConfig; tc: ColorConfig; bgOverride?: string
}) {
  const dfs = (px: number) => `${Math.round(px * (fonts.ds || 1))}px`
  const { ref, isVisible } = useScrollReveal()
  const [name, setName] = useState('')
  const [attendance, setAttendance] = useState<'yes' | 'no' | 'maybe'>('yes')
  const [guestCount, setGuestCount] = useState(1)
  const [rsvpMessage, setRsvpMessage] = useState('')
  const [side, setSide] = useState<'groom' | 'bride' | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [giftExpanded, setGiftExpanded] = useState<'groom' | 'bride' | null>(null)
  const [mealAttendance, setMealAttendance] = useState<'' | 'yes' | 'no'>('')
  const [shuttleBus, setShuttleBus] = useState<'' | 'yes' | 'no'>('')
  const [afterParty, setAfterParty] = useState<'' | 'yes' | 'no'>('')
  const [phone, setPhone] = useState('')
  const [sideDetail, setSideDetail] = useState<'' | 'self' | 'father' | 'mother'>('')

  // Gift accounts
  const groom = invitation.groom || {}
  const bride = invitation.bride || {}
  const hasAccounts = [groom.bank?.enabled, (groom.father as any)?.bank?.enabled, (groom.mother as any)?.bank?.enabled,
    bride.bank?.enabled, (bride.father as any)?.bank?.enabled, (bride.mother as any)?.bank?.enabled].some(Boolean)

  if (!invitation.rsvpEnabled && !hasAccounts) return null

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

  const cdiv = tc.cardText ? getAccentTint(tc.accent, 0.70) : tc.divider
  const inputStyle: React.CSSProperties = { fontFamily: fonts.body, fontSize: '13px', padding: '10px 12px', border: `1px solid ${cdiv}`, background: tc.cardBg, outline: 'none', color: tc.cardText || tc.text, width: '100%' }

  if (submitted) {
    return (
      <div className="px-6 py-16 text-center" style={{ backgroundColor: bgOverride || tc.sectionBg }}>
        <div style={{ fontFamily: fonts.display, fontSize: dfs(13), letterSpacing: '3.5px', color: tc.text, marginBottom: '8px' }}>Confirmed</div>
        <p style={{ fontFamily: fonts.body, fontSize: '13px', color: tc.gray }}>참석 여부가 전달되었습니다.</p>
      </div>
    )
  }

  const renderAccounts = (accSide: 'groom' | 'bride') => {
    const person = accSide === 'groom' ? groom : bride
    const accounts = [
      person.bank?.enabled && { name: person.name, ...person.bank, role: accSide === 'groom' ? '신랑' : '신부' },
      (person.father as any)?.bank?.enabled && { name: person.father.name, ...(person.father as any).bank, role: '아버지' },
      (person.mother as any)?.bank?.enabled && { name: person.mother.name, ...(person.mother as any).bank, role: '어머니' },
    ].filter(Boolean)
    return accounts.map((acc: any, i: number) => (
      <div key={i} className="flex items-center justify-between py-3" style={{ borderBottom: `1px solid ${tc.divider}` }}>
        <div>
          <span style={{ fontFamily: fonts.body, fontSize: '11px', color: tc.cardGray || tc.gray }}>{acc.role}</span>
          <span style={{ fontFamily: fonts.body, fontSize: '12px', color: tc.cardText || tc.text, marginLeft: '8px' }}>{acc.bank} {acc.account}</span>
          {(acc.holder || acc.name) && <span style={{ fontFamily: fonts.body, fontSize: '11px', color: tc.cardGray || tc.gray, marginLeft: '6px' }}>{acc.holder || acc.name}</span>}
        </div>
        <button onClick={() => { navigator.clipboard.writeText(acc.account); alert('계좌번호가 복사되었습니다.') }}
          style={{ fontFamily: fonts.display, fontSize: dfs(9), letterSpacing: '1px', color: tc.accent, background: 'none', border: `1px solid ${tc.accent}50`, padding: '4px 12px', cursor: 'pointer' }}>
          Copy
        </button>
      </div>
    ))
  }

  const w = invitation.wedding || {}
  const date = w.date ? parseDateOnly(w.date) : null
  const revealedClass = isVisible ? 'rsvp-section-revealed' : ''
  const rsvpOnScreen = useOnScreen(ref)

  return (
    <div ref={ref} className={`px-6 ${revealedClass}${rsvpOnScreen ? '' : ' rsvp-offscreen'}`} style={{ backgroundColor: bgOverride || tc.sectionBg, position: 'relative', overflow: 'hidden' }}>
      {/* RSVP section */}
      {invitation.rsvpEnabled && <>
      {/* Phase 1: "NOW SHOWING" / "YOUR RESERVATION" intro text */}
      <div className="rsvp-intro">
        <div style={{ fontFamily: fonts.display, fontSize: dfs(11), fontWeight: 400, letterSpacing: '10px', color: tc.accent, }}>
          R.S.V.P
        </div>
        <div className="rsvp-intro-line" style={{ background: tc.accent, margin: '12px auto', height: '0.5px' }} />
        <div style={{ fontFamily: fonts.body, fontSize: '9px', fontWeight: 300, letterSpacing: '4px', color: tc.gray }}>
          YOUR ATTENDANCE
        </div>
      </div>

      {/* Phase 2: Spotlight widens */}
      <div className="rsvp-spotlight" style={{ background: `radial-gradient(ellipse at 50% 0%, ${tc.accent}1F 0%, transparent 70%)` }} />

      {/* Phase 3: Ticket 3D flip entrance */}
      <div className="rsvp-reveal">
        {/* Ticket card */}
        <div className="rsvp-ticket-flash" style={{ background: tc.cardBg, border: `1px solid ${cdiv}`, position: 'relative', overflow: 'hidden' }}>
          {/* R.S.V.P stamp (아직 답하기 전이라 '확정' 대신 회신 요청) */}
          <div className="rsvp-stamp" style={{ color: tc.accent, borderColor: tc.accent }}>
            <span style={{ fontFamily: "var(--font-playfair), 'Playfair Display', serif", fontStyle: 'italic', fontSize: dfs(9.5), letterSpacing: '0.04em', color: tc.accent, fontWeight: 600, textAlign: 'center', lineHeight: 1.2 }}>R.S.V.P</span>
          </div>

          {/* Ticket top - event info */}
          <div style={{ padding: '20px 20px 16px', borderBottom: `1px dashed ${cdiv}`, position: 'relative' }}>
            <div className="ticket-notch-left" style={{ background: bgOverride || tc.sectionBg }} />
            <div className="ticket-notch-right" style={{ background: bgOverride || tc.sectionBg }} />

            {/* 참석 인원에 맞춰 Admit One · Two · Three … */}
            <div className="mb-3">
              <span style={{ fontFamily: "var(--font-playfair), 'Playfair Display', serif", fontStyle: 'italic', fontSize: dfs(11), letterSpacing: '0.03em', color: tc.accent }}>
                Admit {attendance === 'yes' ? (ADMIT_WORDS[guestCount - 1] || guestCount) : 'One'}
              </span>
            </div>
            <div style={{ fontFamily: fonts.display, fontSize: dfs(22), fontStyle: 'italic', letterSpacing: '0.5px', color: tc.cardText || tc.text, marginBottom: '4px' }}>
              Reservation
            </div>
            <div style={{ fontFamily: fonts.body, fontSize: '11px', color: tc.cardGray || tc.gray }}>
              {[
                w.showVenue !== false ? (w.venue?.name || '') : '',
                w.showDate !== false ? [date ? `${date.getFullYear()}.${String(date.getMonth()+1).padStart(2,'0')}.${String(date.getDate()).padStart(2,'0')}` : '', w.timeDisplay || w.time || ''].filter(Boolean).join(' ') : '',
              ].filter(Boolean).join(' · ')}
            </div>
          </div>

          {/* Ticket bottom - form with staggered field animation */}
          <div className="rsvp-form-animated" style={{ padding: '16px 20px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {invitation.rsvpNotice && (
              <p style={{ fontFamily: fonts.body, fontSize: '11px', color: tc.cardGray || tc.gray, textAlign: 'center', lineHeight: 1.6, whiteSpace: 'pre-line' }}>{invitation.rsvpNotice}</p>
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
                    fontFamily: fonts.displayKr, fontSize: '10px', letterSpacing: '2px', padding: '11px',
                    border: `1px solid ${side === opt.value ? tc.accent : cdiv}`,
                    background: side === opt.value ? tc.accent : 'transparent',
                    color: side === opt.value ? '#FFFFFF' : (tc.cardText || tc.text), cursor: 'pointer', transition: 'all 0.3s',
                  }}>
                  {opt.label}
                </button>
              ))}
            </div>
            {invitation.rsvpSideDetail && side && (
              <div>
                <span style={{ fontFamily: fonts.body, fontSize: '12px', color: tc.cardGray || tc.gray, display: 'block', marginBottom: '6px' }}>초대 경로</span>
                <div className="flex gap-2 flex-wrap" style={{ wordBreak: 'keep-all' }}>
                  {((side === 'groom' && (invitation.rsvpSideDetailOptions?.groomSelf ?? true)) || (side === 'bride' && (invitation.rsvpSideDetailOptions?.brideSelf ?? true))) && (
                    <button onClick={() => setSideDetail('self')} style={{ flex: 1, fontFamily: fonts.body, fontSize: '10px', padding: '10px', border: `1px solid ${sideDetail === 'self' ? tc.accent : cdiv}`, background: sideDetail === 'self' ? tc.accent : 'transparent', color: sideDetail === 'self' ? '#FFFFFF' : (tc.cardText || tc.text), cursor: 'pointer', transition: 'all 0.3s' }}>
                      {side === 'groom' ? '신랑' : '신부'}
                    </button>
                  )}
                  {((side === 'groom' && (invitation.rsvpSideDetailOptions?.groomFather ?? true)) || (side === 'bride' && (invitation.rsvpSideDetailOptions?.brideFather ?? true))) && (
                    <button onClick={() => setSideDetail('father')} style={{ flex: 1, fontFamily: fonts.body, fontSize: '10px', padding: '10px', border: `1px solid ${sideDetail === 'father' ? tc.accent : cdiv}`, background: sideDetail === 'father' ? tc.accent : 'transparent', color: sideDetail === 'father' ? '#FFFFFF' : (tc.cardText || tc.text), cursor: 'pointer', transition: 'all 0.3s' }}>
                      {side === 'groom' ? '신랑' : '신부'} 아버지
                    </button>
                  )}
                  {((side === 'groom' && (invitation.rsvpSideDetailOptions?.groomMother ?? true)) || (side === 'bride' && (invitation.rsvpSideDetailOptions?.brideMother ?? true))) && (
                    <button onClick={() => setSideDetail('mother')} style={{ flex: 1, fontFamily: fonts.body, fontSize: '10px', padding: '10px', border: `1px solid ${sideDetail === 'mother' ? tc.accent : cdiv}`, background: sideDetail === 'mother' ? tc.accent : 'transparent', color: sideDetail === 'mother' ? '#FFFFFF' : (tc.cardText || tc.text), cursor: 'pointer', transition: 'all 0.3s' }}>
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
                    fontFamily: fonts.displayKr, fontSize: '10px', letterSpacing: '2px', padding: '11px',
                    border: `1px solid ${attendance === opt ? tc.accent : cdiv}`,
                    background: attendance === opt ? tc.accent : 'transparent',
                    color: attendance === opt ? '#FFFFFF' : (tc.cardText || tc.text), cursor: 'pointer', transition: 'all 0.3s',
                  }}>
                  {{ yes: '참석', maybe: '미정', no: '불참' }[opt]}
                </button>
              ))}
            </div>
            {attendance === 'yes' && invitation.rsvpAllowGuestCount && (
              <div className="flex items-center gap-3">
                <span style={{ fontFamily: fonts.body, fontSize: '12px', color: tc.cardGray || tc.gray }}>참석 인원</span>
                <div className="flex items-center gap-2">
                  <button onClick={() => setGuestCount(Math.max(1, guestCount - 1))}
                    style={{ width: '30px', height: '30px', border: `1px solid ${cdiv}`, background: 'transparent', cursor: 'pointer', fontSize: '14px', color: tc.cardText || tc.text }}>-</button>
                  <span style={{ fontFamily: fonts.body, fontSize: dfs(14), width: '28px', textAlign: 'center', color: tc.cardText || tc.text }}>{guestCount}</span>
                  <button onClick={() => setGuestCount(guestCount + 1)}
                    style={{ width: '30px', height: '30px', border: `1px solid ${cdiv}`, background: 'transparent', cursor: 'pointer', fontSize: '14px', color: tc.cardText || tc.text }}>+</button>
                </div>
              </div>
            )}
            {invitation.rsvpMealOption && attendance === 'yes' && (
              <div>
                <span style={{ fontFamily: fonts.body, fontSize: '12px', color: tc.cardGray || tc.gray, display: 'block', marginBottom: '6px' }}>{invitation.rsvpOptionTitles?.meal?.trim() || '식사 여부'}</span>
                <div className="grid grid-cols-2 gap-2">
                  {([{ v: 'yes' as const, l: '식사 예정' }, { v: 'no' as const, l: '식사 안 함' }]).map(opt => (
                    <button key={opt.v} onClick={() => setMealAttendance(mealAttendance === opt.v ? '' : opt.v)}
                      style={{ fontFamily: fonts.displayKr, fontSize: '10px', letterSpacing: '2px', padding: '11px', border: `1px solid ${mealAttendance === opt.v ? tc.accent : cdiv}`, background: mealAttendance === opt.v ? tc.accent : 'transparent', color: mealAttendance === opt.v ? '#FFFFFF' : (tc.cardText || tc.text), cursor: 'pointer', transition: 'all 0.3s' }}>
                      {opt.l}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {invitation.rsvpShuttleOption && attendance === 'yes' && (
              <div>
                <span style={{ fontFamily: fonts.body, fontSize: '12px', color: tc.cardGray || tc.gray, display: 'block', marginBottom: '6px' }}>{invitation.rsvpOptionTitles?.shuttle?.trim() || '대절버스 이용 여부'}</span>
                <div className="grid grid-cols-2 gap-2">
                  {([{ v: 'yes' as const, l: '이용 예정' }, { v: 'no' as const, l: '이용 안 함' }]).map(opt => (
                    <button key={opt.v} onClick={() => setShuttleBus(shuttleBus === opt.v ? '' : opt.v)}
                      style={{ fontFamily: fonts.displayKr, fontSize: '10px', letterSpacing: '2px', padding: '11px', border: `1px solid ${shuttleBus === opt.v ? tc.accent : cdiv}`, background: shuttleBus === opt.v ? tc.accent : 'transparent', color: shuttleBus === opt.v ? '#FFFFFF' : (tc.cardText || tc.text), cursor: 'pointer', transition: 'all 0.3s' }}>
                      {opt.l}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {invitation.rsvpAfterPartyOption && attendance === 'yes' && (
              <div>
                <span style={{ fontFamily: fonts.body, fontSize: '12px', color: tc.cardGray || tc.gray, display: 'block', marginBottom: '6px' }}>{invitation.rsvpOptionTitles?.afterParty?.trim() || '애프터파티 참석 여부'}</span>
                <div className="grid grid-cols-2 gap-2">
                  {([{ v: 'yes' as const, l: '참석' }, { v: 'no' as const, l: '불참' }]).map(opt => (
                    <button key={opt.v} onClick={() => setAfterParty(afterParty === opt.v ? '' : opt.v)}
                      style={{ fontFamily: fonts.displayKr, fontSize: '10px', letterSpacing: '2px', padding: '11px', border: `1px solid ${afterParty === opt.v ? tc.accent : cdiv}`, background: afterParty === opt.v ? tc.accent : 'transparent', color: afterParty === opt.v ? '#FFFFFF' : (tc.cardText || tc.text), cursor: 'pointer', transition: 'all 0.3s' }}>
                      {opt.l}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <textarea value={rsvpMessage} onChange={e => setRsvpMessage(e.target.value)} placeholder={invitation.rsvpMessagePlaceholder || "전하고 싶은 말 (선택)"} rows={2}
              onFocus={e => setTimeout(() => e.target.scrollIntoView({ behavior: 'smooth', block: 'center' }), 300)}
              style={{ ...inputStyle, resize: 'none' as const }} />
            <button onClick={handleSubmit} disabled={submitting || !name.trim() || !attendance || (invitation.rsvpPhoneOption && phone.length > 0 && phone.length < 4) || (invitation.rsvpSideDetail && !!side && !sideDetail)} className="rsvp-confirm-btn"
              style={{ width: '100%', fontFamily: fonts.displayKr, fontSize: '10px', letterSpacing: '3px', padding: '13px', background: tc.accent, color: '#FFFFFF', border: 'none', cursor: 'pointer', opacity: (submitting || !name.trim() || !attendance || (invitation.rsvpSideDetail && !!side && !sideDetail)) ? 0.4 : 1 }}>
              Confirm
            </button>
          </div>
        </div>
      </div>
      </>}

      {/* Gift accounts */}
      {hasAccounts && invitation.sectionVisibility?.bankAccounts !== false && (
        <div className="mt-8 rsvp-gift-section">
          <div className="text-center mb-6">
            <h4 style={{ fontFamily: fonts.displayKr, fontSize: '14px', color: tc.text, fontWeight: 400, letterSpacing: '2px' }}>마음 전하실 곳</h4>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {(['groom', 'bride'] as const).map(giftSide => {
              const person = giftSide === 'groom' ? groom : bride
              const hasAcc = [person.bank?.enabled, (person.father as any)?.bank?.enabled, (person.mother as any)?.bank?.enabled].some(Boolean)
              if (!hasAcc) return null
              const isOpen = giftExpanded === giftSide
              return (
                <div key={giftSide} style={{ border: `1px solid ${tc.divider}`, overflow: 'hidden' }}>
                  <button
                    onClick={() => setGiftExpanded(isOpen ? null : giftSide)}
                    style={{
                      width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      padding: '14px 18px', background: tc.cardBg, border: 'none', cursor: 'pointer',
                      transition: 'background 0.3s',
                    }}
                  >
                    <span style={{ fontFamily: fonts.displayKr, fontSize: '11px', letterSpacing: '3px', color: tc.cardText || tc.text }}>{giftSide === 'groom' ? '신랑측' : '신부측'}</span>
                    <span className={`gift-acc-chevron ${isOpen ? 'gift-chevron-open' : ''}`} style={{ fontSize: '14px', color: tc.accent }}>&#9660;</span>
                  </button>
                  <div className={`gift-acc-panel ${isOpen ? 'gift-open' : ''}`}>
                    <div style={{ padding: '12px 14px', background: tc.cardBg }}>
                      {renderAccounts(giftSide)}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

// ===== Movie Footer =====
function FilmFooter({ invitation, fonts, tc }: { invitation: any; fonts: FontConfig; tc: ColorConfig }) {
  const dfs = (px: number) => `${Math.round(px * (fonts.ds || 1))}px`
  const { ref, isVisible } = useScrollReveal({ rootMargin: '0px 0px 0px 0px' })
  const vis = isVisible ? 'fin-visible' : ''
  return (
    <div ref={ref} className="text-center" style={{ backgroundColor: tc.background, position: 'relative', overflow: 'hidden', padding: '60px 24px' }}>
      {/* Top subtle accent line */}
      <div style={{ position: 'absolute', top: 0, left: '50%', transform: 'translateX(-50%)', width: '40px', height: '2px', background: `${tc.accent}40` }} />
      {/* Spotlight cone */}
      <div className={`fin-spotlight ${vis}`} style={{ background: `radial-gradient(ellipse at 50% 0%, ${tc.accent}1F 0%, transparent 70%)` }} />
      {/* FIN. text with letter-spacing reveal */}
      <div className={`fin-text-anim ${vis}`} style={{ fontFamily: fonts.display, fontSize: dfs(26), fontWeight: 400, fontStyle: 'italic', letterSpacing: '0.5px', color: tc.text, position: 'relative', zIndex: 1 }}>
        Thank You
      </div>
      {/* Expanding accent line */}
      <div className={`fin-line-anim ${vis}`} style={{ background: tc.accent, margin: '24px auto', position: 'relative', zIndex: 1 }} />
      {/* Couple names fade up */}
      <div className={`fin-couple-anim ${vis}`} style={{ fontFamily: fonts.body, fontSize: '11px', fontWeight: 300, letterSpacing: '8px', color: tc.text, position: 'relative', zIndex: 1 }}>
        {invitation.groom?.name || ''} & {invitation.bride?.name || ''}
      </div>
    </div>
  )
}

// ===== Lightbox =====
function GalleryLightbox({ images, isOpen, initialIndex, onClose, zoomEnabled = true }: { images: string[]; isOpen: boolean; initialIndex: number; onClose: () => void; zoomEnabled?: boolean }) {
  const [idx, setIdx] = useState(initialIndex)
  const [zoomed, setZoomed] = useState(false) // 줌 중엔 탭 이동/닫기 비활성화
  useEffect(() => { setIdx(initialIndex) }, [initialIndex])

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
  return (
    <div className="fixed inset-0 z-[9999] bg-black flex items-center justify-center" onClick={() => { if (zoomed) return; onClose() }}>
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
      {/* 줌 허용 시엔 사진 탭으로 넘기지 않음(더블탭 첫 탭이 다음 사진으로 넘어가는 충돌 방지) — 화살표·좌우 스와이프로 이동 */}
      {resolved[idx] && <div className="flex items-center justify-center w-full h-full p-4" style={{ cursor: zoomEnabled ? undefined : 'pointer' }} onClick={e => { e.stopPropagation(); if (zoomed || zoomEnabled) return; setIdx((idx + 1) % resolved.length) }}>{zoomEnabled ? <ZoomableImage src={resolved[idx]} alt="" className="film-zoomable-box" onZoomChange={setZoomed} resetKey={idx} onSwipe={d => { if (resolved.length > 1) setIdx((idx + d + resolved.length) % resolved.length) }} /> : <img src={resolved[idx]} alt="" className="max-w-full max-h-full object-contain" style={{ pointerEvents: 'none', WebkitTouchCallout: 'none', userSelect: 'none', WebkitUserSelect: 'none' } as React.CSSProperties} />}</div>}
    </div>
  )
}

// ===== CSS =====
const globalStyles = `
  /* 핀치 줌 비활성화(페이지) — 스크롤·가로 스와이프는 허용 */
  html, body { touch-action: pan-x pan-y; -webkit-touch-callout: none; }

  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500&family=Playfair+Display:ital,wght@0,400;0,600;1,400&family=Cinzel:wght@400;600&family=Montserrat:wght@300;400;600&family=Cormorant+Garamond:ital,wght@0,400;0,600;1,400&family=EB+Garamond:ital,wght@0,400;0,600;1,400&family=Great+Vibes&family=Lora:ital,wght@0,400;0,600;1,400&family=Italiana&family=Italianno&display=swap');

  .desktop-frame-wrapper {
    min-height: 100vh; display: flex; justify-content: center; align-items: flex-start; background: #F0EDE8;
  }
  .mobile-frame {
    width: 100%; max-width: 430px; height: 100vh; height: 100dvh; position: relative; overflow: hidden;
    background: #FFFFFF; box-shadow: 0 0 40px rgba(0,0,0,0.08);
  }
  .mobile-frame-screen { position: relative; width: 100%; height: 100vh; height: 100dvh; }
  .mobile-frame-content {
    width: 100%; height: 100vh; height: 100dvh;
    overflow-y: auto; overflow-x: hidden;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none; -ms-overflow-style: none;
    word-break: keep-all; overflow-wrap: anywhere;
  }
  .mobile-frame-content::-webkit-scrollbar { display: none; }
  .mobile-frame-content.no-snap {
    scroll-snap-type: none; height: auto; min-height: 100vh;
  }
  .snap-section {
    min-height: auto;
    display: flex; flex-direction: column; align-items: center;
    position: relative;
    padding: 60px 0;
    box-sizing: border-box;
  }
  .snap-section > * { width: 100%; }
  .snap-long {
    min-height: auto; height: auto;
    display: flex; flex-direction: column;
    padding: 60px 0;
    box-sizing: border-box;
  }
  /* Section reveal on scroll */
  .film-reveal {
    opacity: 0;
    transform: translateY(40px);
    transition: opacity 0.8s ease, transform 0.8s ease;
  }
  .film-reveal.revealed {
    opacity: 1;
    transform: translateY(0);
  }
  /* Scene stacking layout */
  .scene-stack {
    display: flex; flex-direction: column; gap: 0;
    padding: 0 16px; width: 100%;
  }
  /* Scene cards - card deck stacking */
  .scene-card-item {
    padding: 0 16px; border-radius: 4px;
    position: relative;
    transform-origin: center top;
  }
  .scene-card-item .scene-card-body {
    border-left-color: rgba(212,131,143,0.4) !important;
  }
  /* Scene photos */
  .scene-photos {
    margin-top: 14px; display: flex; gap: 6px;
  }
  .scene-photo-wrap {
    flex: 1; min-width: 0; overflow: hidden;
    border-radius: 3px;
  }
  .scene-photo { filter: saturate(0.7) contrast(1.05); transition: filter 0.4s ease; }
  .scene-photo-wrap:hover .scene-photo { filter: saturate(1) contrast(1.1); }
  .photos-1 .scene-photo-wrap { aspect-ratio: 16/9; border-radius: 4px; }
  .photos-2 .scene-photo-wrap { aspect-ratio: 3/4; }
  .photos-3 .scene-photo-wrap { aspect-ratio: 1/1; border-radius: 2px; }
  /* Lightbox pinch/double-tap zoom box */
  .film-zoomable-box { width: 100%; height: 80vh; }
  .directions-overlay {
    position: fixed; top: 0; left: 0; right: 0; bottom: 0;
    background: rgba(0,0,0,0.5); z-index: 200;
    display: flex; align-items: flex-end; justify-content: center;
    opacity: 0; transition: opacity 0.3s ease;
  }
  .directions-overlay.open { opacity: 1; }
  .directions-sheet {
    width: 100%; max-width: 430px;
    max-height: 70vh; overflow-y: auto;
    border-radius: 16px 16px 0 0;
    transform: translateY(100%);
    transition: transform 0.35s cubic-bezier(0.32, 0.72, 0, 1);
  }
  .directions-overlay.open .directions-sheet {
    transform: translateY(0);
  }
  .direction-card {
    opacity: 0; transform: translateY(12px);
    transition: opacity 0.4s ease, transform 0.4s ease;
  }
  .direction-card.revealed {
    opacity: 1; transform: translateY(0);
  }
  .mobile-frame-fixed-ui {
    position: fixed; top: 0; left: 50%; transform: translateX(-50%);
    width: 100%; max-width: 430px; height: 100vh; pointer-events: none; z-index: 100;
  }
  .mobile-frame-fixed-ui > * { pointer-events: auto; }
  @media (max-width: 430px) {
    .desktop-frame-wrapper { background: #FFFFFF; }
    .mobile-frame { box-shadow: none; }
  }

  /* Movie grain - cover only */
  .film-grain {
    position: absolute; inset: 0; z-index: 10; pointer-events: none; opacity: 0.03;
    background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
    background-size: 128px 128px;
  }
  @keyframes grain {
    0%, 100% { transform: translate(0,0); }
    10% { transform: translate(-5%,-10%); }
    30% { transform: translate(7%,-25%); }
    50% { transform: translate(-15%,10%); }
    70% { transform: translate(0%,15%); }
    90% { transform: translate(-10%,10%); }
  }

  /* Scene horizontal scroll */
  .film-scene-scroll::-webkit-scrollbar { display: none; }

  /* Filmstrip gallery */
  .filmstrip-container {
    padding: 0 0; overflow: hidden;
    background: #1A1A1A;
  }
  .filmstrip-perforations {
    display: flex; gap: 12px; padding: 6px 8px; justify-content: center;
  }
  .filmstrip-hole {
    width: 10px; height: 7px; border-radius: 2px;
    background: #333; flex-shrink: 0;
  }
  .filmstrip-scroll {
    display: flex; gap: 4px; overflow-x: auto; padding: 4px 16px;
    scrollbar-width: none; -ms-overflow-style: none;
  }
  .filmstrip-scroll::-webkit-scrollbar { display: none; }
  .filmstrip-frame {
    flex-shrink: 0; width: 180px; height: 240px;
    overflow: hidden; cursor: pointer;
  }
  .filmstrip-frame > div {
    transition: transform 0.5s ease;
  }
  .filmstrip-frame:hover > div {
    transform: scale(1.05);
  }

  /* Credits roll */
  .credits-viewport {
    height: 320px; overflow: hidden; position: relative;
    mask-image: linear-gradient(to bottom, transparent 0%, black 15%, black 85%, transparent 100%);
    -webkit-mask-image: linear-gradient(to bottom, transparent 0%, black 15%, black 85%, transparent 100%);
  }
  .credits-roll {
    padding: 0 24px;
    transform: translateY(100%);
    transition: none;
  }
  .credits-animate {
    animation: creditsScroll 12s linear infinite;
  }
  @keyframes creditsScroll {
    0% { transform: translateY(100%); }
    100% { transform: translateY(-100%); }
  }

  /* Ticket notches */
  .ticket-notch-left, .ticket-notch-right {
    position: absolute; width: 16px; height: 16px; border-radius: 50%;
    top: 50%; transform: translateY(-50%);
  }
  .ticket-notch-left { left: -8px; }
  .ticket-notch-right { right: -8px; }

  /* Enter button hover */
  .film-enter-btn:hover {
    border-color: rgba(232,228,223,0.5) !important;
  }
  .film-play-btn:hover {
    border-color: rgba(139,115,85,0.5) !important;
    background: rgba(139,115,85,0.06) !important;
  }

  /* ===== RSVP dramatic animations ===== */
  @keyframes rsvpIntroIn {
    0% { opacity: 0; transform: translate(-50%, -50%) scale(0.8); filter: blur(6px); }
    100% { opacity: 1; transform: translate(-50%, -50%) scale(1); filter: blur(0); }
  }
  @keyframes rsvpIntroOut {
    0% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
    100% { opacity: 0; transform: translate(-50%, -50%) scale(1.1); filter: blur(4px); }
  }
  @keyframes rsvpSpotlight {
    0% { width: 0; opacity: 0; }
    100% { width: 350px; opacity: 1; }
  }
  @keyframes rsvpTicketFlip {
    0% { opacity: 0; transform: perspective(1200px) rotateX(90deg) translateY(80px); }
    30% { opacity: 1; }
    60% { transform: perspective(1200px) rotateX(-6deg) translateY(-10px); }
    80% { transform: perspective(1200px) rotateX(2deg) translateY(4px); }
    100% { opacity: 1; transform: perspective(1200px) rotateX(0) translateY(0); }
  }
  @keyframes ticketFlash {
    0% { opacity: 0.5; }
    100% { opacity: 0; }
  }
  @keyframes rsvpStampSlam {
    0% { transform: scale(4) rotate(-20deg); opacity: 0; }
    50% { transform: scale(0.85) rotate(-10deg); opacity: 1; }
    100% { transform: scale(1) rotate(-10deg); opacity: 0.5; }
  }
  @keyframes rsvpFieldIn {
    0% { opacity: 0; transform: translateY(12px); }
    100% { opacity: 1; transform: translateY(0); }
  }
  @keyframes confirmGlow {
    0% { box-shadow: 0 0 0 0 rgba(212,131,143,0); }
    100% { box-shadow: 0 0 24px 6px rgba(212,131,143,0.3); }
  }

  /* ===== Stars twinkle ===== */
  @keyframes twinkle {
    0%, 100% { opacity: 0; transform: scale(0.5); }
    50% { opacity: var(--brightness, 0.6); transform: scale(1); }
  }

  /* ===== Footer spotlight ===== */
  @keyframes spotlightWiden {
    0% { opacity: 0; width: 40px; }
    100% { opacity: 1; width: 260px; }
  }
  @keyframes finReveal {
    0% { opacity: 0; letter-spacing: 12px; filter: blur(4px); }
    60% { opacity: 1; filter: blur(0); }
    100% { opacity: 0.6; letter-spacing: 0.5px; filter: blur(0); }
  }
  @keyframes fadeUp {
    0% { opacity: 0; transform: translateY(10px); }
    100% { opacity: 0.5; transform: translateY(0); }
  }
  @keyframes film-fadeSlideUp {
    0% { opacity: 0; transform: translateY(30px); }
    100% { opacity: 1; transform: translateY(0); }
  }
  @keyframes film-photoScale {
    from { opacity: 0; transform: scale(0.7) translateY(30px); }
    to { opacity: 1; transform: scale(1) translateY(0); }
  }
  @keyframes film-photoScaleAlt {
    from { opacity: 0; transform: scale(0.75) rotate(-2deg); }
    to { opacity: 1; transform: scale(1) rotate(0deg); }
  }
  @keyframes lineExpand {
    0% { width: 0; opacity: 0; }
    100% { width: 60px; opacity: 0.5; }
  }
  @keyframes lineExpand2 {
    0% { width: 0; opacity: 0; }
    100% { width: 80px; opacity: 0.6; }
  }

  /* ===== Info card slide ===== */
  @keyframes infoCardSlide {
    0% { opacity: 0; transform: translateX(-20px); }
    100% { opacity: 1; transform: translateX(0); }
  }
  @keyframes borderGlow {
    0% { opacity: 0; box-shadow: 0 0 0 rgba(212,131,143,0); }
    50% { opacity: 0.8; box-shadow: 0 0 8px rgba(212,131,143,0.4); }
    100% { opacity: 0; }
  }
  @keyframes infoTitleIn {
    0% { opacity: 0; letter-spacing: 12px; filter: blur(4px); }
    100% { opacity: 1; letter-spacing: 6px; filter: blur(0); }
  }
  @keyframes infoLineExpand {
    0% { width: 0; opacity: 0; }
    100% { width: 30px; opacity: 0.6; }
  }

  /* ===== Star rating fill ===== */
  @keyframes starFill {
    0% { transform: scale(0); opacity: 0; }
    60% { transform: scale(1.3); }
    100% { transform: scale(1); opacity: 1; }
  }

  /* ===== Question highlight draw ===== */
  @keyframes highlightDraw {
    from { background-size: 0% 40%; }
    to { background-size: 100% 40%; }
  }
  .gb-question-highlight {
    display: inline;
    background-image: linear-gradient(rgba(212,131,143,0.4), rgba(212,131,143,0.4));
    background-repeat: no-repeat;
    background-position: left bottom;
    background-size: 0% 40%;
    padding-bottom: 2px;
  }
  .gb-question-highlight.highlight-visible {
    animation: highlightDraw 0.8s cubic-bezier(0.22,1,0.36,1) 0.3s both;
  }

  /* ===== Stamp slam for premiere ===== */
  @keyframes stampSlam {
    0% { transform: scale(3) rotate(-25deg); opacity: 0; }
    60% { transform: scale(0.9) rotate(-12deg); opacity: 1; }
    100% { transform: scale(1) rotate(-12deg); opacity: 0.6; }
  }

  /* ===== Review carousel ===== */
  .review-carousel { position: relative; min-height: 180px; overflow: hidden; }
  .review-card-anim { position: absolute; top: 0; left: 0; right: 0; opacity: 0; transform: translateY(40px); transition: opacity 0.6s ease, transform 0.6s ease; pointer-events: none; }
  .review-card-anim.review-active { opacity: 1; transform: translateY(0); pointer-events: auto; position: relative; }
  .review-card-anim.review-exit { opacity: 0; transform: translateY(-30px); pointer-events: none; }

  /* Star rating bounce animation */
  .review-star-anim { transform: scale(0); opacity: 0; display: inline-block; }
  .review-star-anim.star-active { animation: starFill 0.3s ease both; }

  /* ===== RSVP section classes ===== */
  .rsvp-intro { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); z-index: 10; text-align: center; opacity: 0; pointer-events: none; }
  .rsvp-intro-line { width: 0; }
  .rsvp-section-revealed .rsvp-intro { animation: rsvpIntroIn 0.8s ease 0.1s both, rsvpIntroOut 0.6s ease 1.2s both; }
  .rsvp-section-revealed .rsvp-intro-line { animation: lineExpand2 0.6s ease 0.4s both; }
  .rsvp-spotlight { position: absolute; top: -20%; left: 50%; transform: translateX(-50%); width: 0; height: 140%; background: radial-gradient(ellipse at 50% 0%, rgba(212,131,143,0.12) 0%, transparent 70%); opacity: 0; pointer-events: none; z-index: 0; }
  .rsvp-section-revealed .rsvp-spotlight { animation: rsvpSpotlight 1.2s cubic-bezier(0.25,0.46,0.45,0.94) 1.0s both; }
  .rsvp-reveal { opacity: 0; transform: perspective(1200px) rotateX(90deg) translateY(80px); transform-origin: bottom center; position: relative; z-index: 1; }
  .rsvp-section-revealed .rsvp-reveal { animation: rsvpTicketFlip 1.4s cubic-bezier(0.16, 1, 0.3, 1) 1.4s both; }
  .rsvp-ticket-flash::before { content: ''; position: absolute; inset: 0; background: rgba(255,255,255,0.3); pointer-events: none; z-index: 10; opacity: 0; }
  .rsvp-section-revealed .rsvp-ticket-flash::before { animation: ticketFlash 0.4s ease 2.4s both; }
  .rsvp-stamp { position: absolute; top: 12px; right: 12px; width: 52px; height: 52px; border: 2px solid currentColor; border-radius: 50%; display: flex; align-items: center; justify-content: center; transform: scale(4) rotate(-20deg); opacity: 0; z-index: 15; pointer-events: none; }
  .rsvp-section-revealed .rsvp-stamp { animation: rsvpStampSlam 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) 2.6s both; }
  .rsvp-form-animated > * { opacity: 0; transform: translateY(12px); }
  .rsvp-section-revealed .rsvp-form-animated > *:nth-child(1) { animation: rsvpFieldIn 0.5s ease 2.8s both; }
  .rsvp-section-revealed .rsvp-form-animated > *:nth-child(2) { animation: rsvpFieldIn 0.5s ease 2.95s both; }
  .rsvp-section-revealed .rsvp-form-animated > *:nth-child(3) { animation: rsvpFieldIn 0.5s ease 3.1s both; }
  .rsvp-section-revealed .rsvp-form-animated > *:nth-child(4) { animation: rsvpFieldIn 0.5s ease 3.25s both; }
  .rsvp-section-revealed .rsvp-form-animated > *:nth-child(5) { animation: rsvpFieldIn 0.5s ease 3.4s both; }
  .rsvp-section-revealed .rsvp-form-animated > *:nth-child(6) { animation: rsvpFieldIn 0.5s ease 3.55s both; }
  .rsvp-section-revealed .rsvp-confirm-btn { animation: rsvpFieldIn 0.5s ease 3.55s both, confirmGlow 2s ease-in-out 4.2s infinite alternate; }
  .rsvp-offscreen .rsvp-confirm-btn { animation-play-state: paused; }
  .rsvp-gift-section { opacity: 0; transform: translateY(20px); }
  .rsvp-section-revealed .rsvp-gift-section { animation: rsvpFieldIn 0.8s ease 4.2s both; }

  /* ===== Premiere stamp ===== */
  .premiere-stamp { position: absolute; top: 20px; right: 20px; width: 56px; height: 56px; border: 2px solid currentColor; border-radius: 50%; display: flex; align-items: center; justify-content: center; transform: scale(3) rotate(-25deg); opacity: 0; z-index: 10; }
  .premiere-stamp.stamp-visible { animation: stampSlam 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) 0.8s both; }

  /* ===== Footer reveal ===== */
  .fin-spotlight { position: absolute; top: 0; left: 50%; transform: translateX(-50%); width: 40px; height: 100%; opacity: 0; pointer-events: none; }
  .fin-spotlight.fin-visible { animation: spotlightWiden 2s ease both; }
  .fin-text-anim { opacity: 0; }
  .fin-text-anim.fin-visible { animation: finReveal 2s cubic-bezier(0.25, 0.46, 0.45, 0.94) 0.3s both; }
  .fin-line-anim { width: 0; height: 0.5px; opacity: 0; }
  .fin-line-anim.fin-visible { animation: lineExpand 1.2s ease 1s both; }
  .fin-couple-anim { opacity: 0; }
  .fin-couple-anim.fin-visible { animation: fadeUp 1s ease 1.5s both; }

  /* ===== Info section animations ===== */
  .info-title-anim { opacity: 0; }
  .info-title-anim.info-visible { animation: infoTitleIn 0.8s ease 0.2s both; }
  .info-line-anim { width: 0; height: 1px; opacity: 0; }
  .info-line-anim.info-visible { animation: infoLineExpand 0.6s ease 0.6s both; }
  .info-card-anim { opacity: 0; transform: translateX(-20px); }
  .info-card-anim.info-visible { animation: infoCardSlide 0.7s cubic-bezier(0.25, 0.46, 0.45, 0.94) both; }

  /* ===== Gift accordion ===== */
  .gift-acc-panel { max-height: 0; overflow: hidden; transition: max-height 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94); }
  .gift-acc-panel.gift-open { max-height: 400px; }
  .gift-acc-chevron { transition: transform 0.35s ease; }
  .gift-acc-chevron.gift-chevron-open { transform: rotate(180deg); }

  /* ===== Editor Preview Mode ===== */
  .film-preview-mode.desktop-frame-wrapper {
    min-height: auto;
    background: transparent;
  }
  .film-preview-mode .mobile-frame {
    height: auto !important;
    overflow: visible !important;
    box-shadow: none;
  }
  .film-preview-mode .mobile-frame-screen {
    height: auto !important;
    display: flex !important;
    flex-direction: column !important;
  }
  .film-preview-mode .mobile-frame-content,
  .film-preview-mode .mobile-frame-content.no-snap {
    height: auto !important;
    min-height: auto !important;
    overflow: visible !important;
  }
  .film-preview-mode .snap-section {
    height: auto !important;
    min-height: auto !important;
    scroll-snap-align: none !important;
    padding: 60px 0 !important;
    overflow: visible !important;
  }
  .film-preview-mode .snap-long {
    min-height: auto !important;
    scroll-snap-align: none !important;
    padding: 60px 0 !important;
  }
  .film-preview-mode .mobile-frame-fixed-ui {
    position: relative !important;
    top: auto !important;
    left: auto !important;
    transform: none !important;
    width: 100% !important;
    max-width: none !important;
    height: auto !important;
    order: -1 !important;
  }
  .film-preview-mode .mobile-frame-fixed-ui > div {
    position: relative !important;
  }
  .film-preview-mode .mobile-frame-fixed-ui > button {
    display: none !important;
  }
  .film-preview-mode .directions-overlay {
    position: absolute !important;
  }
  .film-preview-mode .scene-card-item {
    padding: 0 16px !important;
  }
  .film-preview-mode .scene-card-item .scene-card-body {
    border-left-color: rgba(212,131,143,0.4) !important;
  }
  /* 에디터 프리뷰에서는 IntersectionObserver가 동작하지 않으므로 즉시 reveal */
  .film-preview-mode .film-reveal {
    opacity: 1 !important;
    transform: translateY(0) !important;
  }
`

function formatTimeToDisplay(time?: string): string {
  if (!time) return ''
  const [h, m] = time.split(':').map(Number)
  if (isNaN(h)) return ''
  const p = h < 12 ? '오전' : '오후'
  const dh = h === 0 ? 12 : h > 12 ? h - 12 : h
  return m === 0 ? `${p} ${dh}시` : `${p} ${dh}시 ${m}분`
}

// ===== Transform data =====
function transformToDisplayData(invitation: Invitation, content: InvitationContent | null) {
  if (!content) return null
  return {
    id: invitation.id,
    colorTheme: (content.colorTheme || 'film-dark') as ColorTheme,
    fontStyle: (content.fontStyle || 'classic') as FontStyle,
    groom: content.groom || {}, bride: content.bride || {},
    wedding: { ...(content.wedding || {}), timeDisplay: content.wedding?.timeDisplay || invitation.wedding_time || formatTimeToDisplay(content.wedding?.time) || '' }, relationship: content.relationship || {},
    content: content.content || {}, gallery: content.gallery || {},
    media: content.media || {}, rsvpEnabled: content.rsvpEnabled ?? true,
    rsvpDeadline: content.rsvpDeadline || '', rsvpAllowGuestCount: content.rsvpAllowGuestCount ?? true,
    rsvpMealOption: content.rsvpMealOption ?? false, rsvpShuttleOption: content.rsvpShuttleOption ?? false, rsvpAfterPartyOption: content.rsvpAfterPartyOption ?? false, rsvpOptionTitles: content.rsvpOptionTitles, rsvpNotice: content.rsvpNotice ?? '',
    rsvpPhoneOption: content.rsvpPhoneOption ?? false, rsvpSideDetail: content.rsvpSideDetail ?? false, rsvpSideDetailOptions: content.rsvpSideDetailOptions, rsvpMessagePlaceholder: content.rsvpMessagePlaceholder ?? '',
    sectionVisibility: content.sectionVisibility || {},
    design: content.design || {}, bgm: content.bgm || {},
    guidance: content.guidance || {}, intro: content.intro,
    youtube: content.youtube,
    deceasedDisplayStyle: content.deceasedDisplayStyle || 'flower',
    customAccentColor: content.customAccentColor,
    customBgColor: (content as any).customBgColor,
    customBaseColor: (content as any).customBaseColor,
    displayFont: (content as any).displayFont,
    filmIntroStyle: (content as any).filmIntroStyle,
    filmFrameId: (content as any).filmFrameId,
    filmFrameTexture: (content as any).filmFrameTexture,
    filmCastStyle: (content as any).filmCastStyle,
    filmFrameColorMode: (content as any).filmFrameColorMode,
    filmFrameColor: (content as any).filmFrameColor,
    filmFrameTextColor: (content as any).filmFrameTextColor,
    filmFrameBgColor: (content as any).filmFrameBgColor,
    filmFrameLabel: (content as any).filmFrameLabel,
    filmFrameTitle: (content as any).filmFrameTitle,
    filmFrameImage2: (content as any).filmFrameImage2,
    filmFrameImage2Settings: (content as any).filmFrameImage2Settings,
    filmFrameFontEn: (content as any).filmFrameFontEn,
    filmFrameFontKo: (content as any).filmFrameFontKo,
    filmBoothImages: (content as any).filmBoothImages,
    filmBoothImageSettings: (content as any).filmBoothImageSettings,
    filmBoothBgColor: (content as any).filmBoothBgColor,
    filmBoothLabel: (content as any).filmBoothLabel,
    filmBoothTitle: (content as any).filmBoothTitle,
    filmBoothLead: (content as any).filmBoothLead,
    filmBoothTone: (content as any).filmBoothTone,
    filmBoothGroomEn: (content as any).filmBoothGroomEn,
    filmBoothBrideEn: (content as any).filmBoothBrideEn,
    filmDotsImage: (content as any).filmDotsImage,
    filmDotsImageSettings: (content as any).filmDotsImageSettings,
    filmDotsNamePos: (content as any).filmDotsNamePos,
    filmDotsCaption: (content as any).filmDotsCaption,
    filmDotsGroomEn: (content as any).filmDotsGroomEn,
    filmDotsBrideEn: (content as any).filmDotsBrideEn,
    filmDotsDeco: (content as any).filmDotsDeco,
    filmDaysStart: (content as any).filmDaysStart,
    filmDaysImage: (content as any).filmDaysImage,
    filmDaysImageSettings: (content as any).filmDaysImageSettings,
    filmDaysTitle: (content as any).filmDaysTitle,
    filmDaysMessage: (content as any).filmDaysMessage,
    filmDaysBg: (content as any).filmDaysBg,
    filmDaysInk: (content as any).filmDaysInk,
    filmOttGenre: (content as any).filmOttGenre,
    filmTicketSeat: (content as any).filmTicketSeat,
    magazineSectionOrder: content.magazineSectionOrder,
    magazineSectionBgMap: (content as any).magazineSectionBgMap,
    styleOverrides: (content as any).styleOverrides,
    mapButtons: (content as any).mapButtons,
    ddayPopup: normalizeDdayPopup(content.ddayPopup),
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
  italianno: "'Italianno', cursive",
  majesty: "'Majesty', serif",
}

const displayFontScale: Record<string, number> = {
  italianno: 1.35,
  greatvibes: 1.2,
}

const FILM_DEFAULT_SECTION_ORDER = [
  'chapterTwo', 'filmScenes', 'chapterThree', 'video',
  'premiere', 'guidance', 'credits', 'guestbook', 'rsvp'
]

const FILM_DEFAULT_BG: Record<string, 'background' | 'sectionBg'> = {
  greeting: 'background',
  chapterTwo: 'sectionBg',
  filmScenes: 'sectionBg',
  chapterThree: 'background',
  video: 'background',
  premiere: 'sectionBg',
  guidance: 'background',
  credits: 'sectionBg',
  guestbook: 'background',
  rsvp: 'sectionBg',
}

// ===== Main Component =====
function InvitationClientFilmContent({
  invitation: dbInvitation, content, isPaid, isPreview,
  overrideColorTheme, overrideFontStyle, skipIntro, guestInfo, isSample,
}: InvitationClientProps) {
  const invitation = transformToDisplayData(dbInvitation, content)

  const effectiveColorTheme = (overrideColorTheme && overrideColorTheme in colorThemes) ? overrideColorTheme as ColorTheme
    : (invitation?.colorTheme && invitation.colorTheme in colorThemes) ? invitation.colorTheme as ColorTheme : 'film-dark'
  const effectiveFontStyle = (overrideFontStyle && overrideFontStyle in fontStyles) ? overrideFontStyle as FontStyle
    : (invitation?.fontStyle && invitation.fontStyle in fontStyles) ? invitation.fontStyle as FontStyle : 'film'

  const [currentPage, setCurrentPage] = useState<'cover' | 'main'>(skipIntro ? 'main' : 'cover')
  // 표지 사진 먼저 받기(우선순위 high) → 다 받으면 갤러리 앞쪽을 뒤에서 미리 받기 (본문은 표지를 넘긴 뒤 그려짐)
  const openingPhotoUrl = (() => {
    const st = invitation?.filmIntroStyle
    const cover = extractImageUrl(invitation?.media?.coverImage)
    if (st === 'ott' || st === 'ticket') return extractImageUrl(invitation?.filmDaysImage) || cover
    if (st === 'dots') return extractImageUrl(invitation?.filmDotsImage) || cover
    if (st === 'booth') return extractImageUrl(invitation?.filmBoothImages?.[0]) || cover
    return cover
  })()
  if (currentPage === 'cover') preloadOpeningImage(openingPhotoUrl)
  usePrefetchAfter(
    currentPage === 'cover' ? openingPhotoUrl || null : null,
    currentPage === 'cover' ? ((invitation?.gallery?.images || []) as unknown[]).slice(0, 4).map(extractImageUrl) : []
  )
  const audioRef = useRef<HTMLAudioElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)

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
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(0)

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

  // D-Day popup state
  const [showDdayPopup, setShowDdayPopup] = useState(false)
  useEffect(() => {
    if (isPreview) return
    if (invitation?.ddayPopup?.enabled) {
      const t = setTimeout(() => setShowDdayPopup(true), 800)
      return () => clearTimeout(t)
    }
  }, [invitation?.ddayPopup?.enabled, isPreview])

  // skipIntro prop 변경 시 페이지 전환 (에디터 미리보기용)
  useEffect(() => {
    setCurrentPage(skipIntro ? 'main' : 'cover')
  }, [skipIntro])

  const baseTc = colorThemes[effectiveColorTheme]
  const customAccent = invitation?.customAccentColor
  const customBg = (invitation as any)?.customBgColor
  const customBase = (invitation as any)?.customBaseColor
  // film-light: 베이지(#F8F6F3) 대신 accent 틴트를 sectionBg로 사용
  const tc = (() => {
    const base = customAccent ? { ...baseTc, accent: customAccent } : { ...baseTc }
    if (!base.cardText) base.sectionBg = getAccentTint(base.accent, 0.85)
    if (effectiveColorTheme === 'film-light' && customBg) base.sectionBg = customBg
    // 라이트 모드에서 기본(흰색) 배경도 편집 가능 — 인사말 등 tc.background 사용 섹션에 반영
    if (effectiveColorTheme === 'film-light' && customBase) base.background = customBase
    return base
  })()
  const baseFonts = fontStyles[effectiveFontStyle]
  const ds = displayFontScale[invitation?.displayFont || ''] || 1
  const dfs = (px: number) => `${Math.round(px * ds)}px`
  const fonts = invitation?.displayFont && displayFontMap[invitation.displayFont]
    ? { ...baseFonts, display: displayFontMap[invitation.displayFont], ds }
    : { ...baseFonts, ds }




  useEffect(() => {
    window.scrollTo(0, 0)
    if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0
  }, [currentPage])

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

  // 동적 accent 색상 CSS (포인트 컬러 반영)
  const accentRgb = (() => {
    const hex = tc.accent || '#D4838F'
    const r = parseInt(hex.slice(1, 3), 16)
    const g = parseInt(hex.slice(3, 5), 16)
    const b = parseInt(hex.slice(5, 7), 16)
    return `${r},${g},${b}`
  })()
  const dynamicAccentCSS = `
    .scene-card-item { background: rgba(${accentRgb},0.03) !important; }
    .scene-card-item .scene-card-body { border-left-color: rgba(${accentRgb},0.4) !important; }
    .film-preview-mode .scene-card-item .scene-card-body { border-left-color: rgba(${accentRgb},0.4) !important; }
    .gb-question-highlight { background-image: linear-gradient(rgba(${accentRgb},0.4), rgba(${accentRgb},0.4)) !important; }
    .scene-photo-wrap { border: 1px solid rgba(${accentRgb},0.2) !important; }
  `

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: globalStyles }} />
      <style dangerouslySetInnerHTML={{ __html: dynamicAccentCSS }} />
      <div className={`desktop-frame-wrapper${isPreview ? ' film-preview-mode' : ''}`}>
        {!isPaid && !isPreview && (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '10px 16px', backgroundColor: 'rgba(0,0,0,0.9)' }}>
            <span style={{ color: 'rgba(255,255,255,0.95)', fontSize: '13px', fontWeight: 500 }}>결제 후 워터마크가 제거됩니다</span>
          </div>
        )}
        <div className="mobile-frame">
          <div className="mobile-frame-screen">
            <div className={`mobile-frame-content${currentPage === 'cover' || isPreview ? ' no-snap' : ''}`} ref={scrollContainerRef}>
              <WatermarkOverlay isPaid={isPaid || !!isPreview} className="relative w-full min-h-screen">
                <div className="relative w-full min-h-screen overflow-x-hidden" style={{ backgroundColor: tc.background, fontFamily: fonts.body, color: tc.text }}>
                  {currentPage === 'cover' ? (
                    invitation.filmIntroStyle === 'ott'
                      ? <FilmOttCover invitation={invitation} onEnter={() => setCurrentPage('main')} isPreview={!!isPreview} />
                      : invitation.filmIntroStyle === 'ticket'
                      ? <FilmTicketCover invitation={invitation} onEnter={() => setCurrentPage('main')} isPreview={!!isPreview} />
                      : invitation.filmIntroStyle === 'dots'
                      ? <FilmDotsCover invitation={invitation} onEnter={() => setCurrentPage('main')} isPreview={!!isPreview} />
                      : invitation.filmIntroStyle === 'booth'
                      ? <FilmBoothCover invitation={invitation} fonts={fonts} tc={tc} onEnter={() => setCurrentPage('main')} isPreview={isPreview} />
                      // 프레임 (값이 없거나 예전 '타이틀'·'시네마틱' 값도 프레임으로)
                      : <FilmFrameCover invitation={invitation} fonts={fonts} tc={tc} onEnter={() => setCurrentPage('main')} isPreview={isPreview} />
                  ) : (
                    <>
                      <FilmHeader invitation={invitation} fonts={fonts} tc={tc} />
                      {(() => {
                        const gKey: 'background' | 'sectionBg' = invitation.magazineSectionBgMap?.greeting || FILM_DEFAULT_BG.greeting || 'background'
                        const greetingBg = tc[gKey]
                        return <div className="snap-section" style={{ backgroundColor: greetingBg }}><ChapterOne invitation={invitation} fonts={fonts} tc={tc} bgOverride={greetingBg} /></div>
                      })()}
                      {(() => {
                        const sectionBgMap: Record<string, 'background' | 'sectionBg'> = invitation.magazineSectionBgMap || FILM_DEFAULT_BG
                        const getBg = (id: string) => tc[sectionBgMap[id] || FILM_DEFAULT_BG[id] || 'sectionBg']
                        const so = (invitation as any).styleOverrides as StyleOverrides | undefined
                        const order = invitation.magazineSectionOrder || FILM_DEFAULT_SECTION_ORDER
                        return order.map((sectionId: string, idx: number) => {
                          if (isHidden(so, sectionId)) return null
                          const prevBg = idx === 0 ? tc.background : getBg(order[idx - 1])
                          const curBg = getBg(sectionId)
                          const sceneCut = <SceneCut key={`cut-${sectionId}`} from={prevBg} to={curBg} />
                          const snapClass = ['guestbook', 'rsvp'].includes(sectionId) ? 'snap-long' : 'snap-section'
                          const soMap: Record<string, string> = {
                            chapterTwo: 'couple', filmScenes: 'interview',
                            chapterThree: 'gallery', premiere: 'location',
                            credits: 'thankYou',
                          }
                          const padStyle = getSectionPaddingStyle(so, soMap[sectionId] || sectionId, 60, 60)
                          const secStyle = { backgroundColor: curBg, ...padStyle }
                          switch (sectionId) {
                            case 'chapterTwo':
                              return <RevealSection key={sectionId} sectionKey={sectionId} className={snapClass} style={secStyle} bare margin="0px 0px -55% 0px">{sceneCut}<ChapterTwo invitation={invitation} fonts={fonts} tc={tc} bgOverride={curBg} /></RevealSection>
                            case 'filmScenes':
                              if (invitation.sectionVisibility?.interview === false) return null
                              return <RevealSection key={sectionId} sectionKey={sectionId} className={snapClass} style={{ ...secStyle, justifyContent: 'flex-start' }}>{sceneCut}<FilmScenes invitation={invitation} fonts={fonts} tc={tc} bgOverride={curBg} /></RevealSection>
                            case 'chapterThree':
                              return <RevealSection key={sectionId} sectionKey={sectionId} className={snapClass} style={secStyle}>{sceneCut}<ChapterThree invitation={invitation} fonts={fonts} tc={tc} onOpenLightbox={(i) => { setLightboxIndex(i); setLightboxOpen(true) }} bgOverride={curBg} /></RevealSection>
                            case 'video':
                              if (!(invitation as any).youtube?.enabled) return null
                              return <RevealSection key={sectionId} sectionKey={sectionId} className={snapClass} style={secStyle}>{sceneCut}<FilmVideoSection invitation={invitation} fonts={fonts} tc={tc} bgOverride={curBg} onPlay={handleVideoPlay} onStop={handleVideoStop} /></RevealSection>
                            case 'premiere':
                              return <RevealSection key={sectionId} sectionKey={sectionId} className={snapClass} style={secStyle}>{sceneCut}<ThePremiere invitation={invitation} fonts={fonts} tc={tc} bgOverride={curBg} /></RevealSection>
                            case 'guidance':
                              if (invitation.sectionVisibility?.guidance === false) return null
                              return <RevealSection key={sectionId} sectionKey={sectionId} className={snapClass} style={secStyle}>{sceneCut}<GuidanceSection invitation={invitation} fonts={fonts} tc={tc} bgOverride={curBg} /></RevealSection>
                            case 'credits':
                              return <RevealSection key={sectionId} sectionKey={sectionId} className={snapClass} style={secStyle}>{sceneCut}<CreditsSection invitation={invitation} fonts={fonts} tc={tc} bgOverride={curBg} /></RevealSection>
                            case 'gift':
                              return null
                            case 'guestbook':
                              if (invitation.sectionVisibility?.guestbook === false) return null
                              return <RevealSection key={sectionId} sectionKey={sectionId} className={snapClass} style={secStyle} margin="0px 0px -50% 0px">{sceneCut}<AudienceReviews invitation={invitation} invitationId={dbInvitation.id} fonts={fonts} tc={tc} isSample={isSample} bgOverride={curBg} /></RevealSection>
                            case 'rsvp':
                              if (!invitation.rsvpEnabled) return null
                              return <RevealSection key={sectionId} sectionKey={sectionId} className={snapClass} style={secStyle} margin="0px 0px -50% 0px">{sceneCut}<TicketRsvp invitation={invitation} invitationId={dbInvitation.id} fonts={fonts} tc={tc} bgOverride={curBg} /></RevealSection>
                            default:
                              return null
                          }
                        })
                      })()}
                      <RevealSection sectionKey="fin" className="snap-section" style={{ backgroundColor: tc.background }} margin="0px 0px 0px 0px"><FilmFooter invitation={invitation} fonts={fonts} tc={tc} /></RevealSection>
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
                <GuestFloatingButton themeColors={{...tc, primary: tc.cardText ? tc.accent : tc.primary, sectionBg: getAccentTint(tc.accent, 0.85), text: tc.cardText || tc.text, gray: tc.cardGray || tc.gray, background: getAccentTint(tc.accent, 0.82)}} fonts={fonts} openModal="none" onModalClose={() => {}} showTooltip={false} scrollContainerRef={scrollContainerRef}
                  showLocation={invitation.wedding?.showVenue !== false}
                  showDate={invitation.wedding?.showDate !== false}
                  navStyle={content?.navStyle || 'hamburger'}
                  invitation={{ venue_name: invitation.wedding?.venue?.name || '', venue_address: invitation.wedding?.venue?.address || '', contacts, accounts,
                    directions: invitation.wedding?.directions, rsvpEnabled: invitation.rsvpEnabled, rsvpAllowGuestCount: invitation.rsvpAllowGuestCount,
                    rsvpMealOption: invitation.rsvpMealOption, rsvpShuttleOption: invitation.rsvpShuttleOption, rsvpAfterPartyOption: invitation.rsvpAfterPartyOption, rsvpOptionTitles: invitation.rsvpOptionTitles, rsvpNotice: invitation.rsvpNotice,
                    rsvpPhoneOption: invitation.rsvpPhoneOption, rsvpSideDetail: invitation.rsvpSideDetail, rsvpSideDetailOptions: invitation.rsvpSideDetailOptions, rsvpMessagePlaceholder: invitation.rsvpMessagePlaceholder,
                    invitationId: dbInvitation.id, groomName: invitation.groom?.name || '', brideName: invitation.bride?.name || '',
                    weddingDate: invitation.wedding?.date || '', weddingTime: invitation.wedding?.timeDisplay || invitation.wedding?.time || '',
                    thumbnailUrl: content?.meta?.kakaoThumbnail || content?.meta?.ogImage || extractImageUrl(invitation.media?.coverImage) || extractImageUrl(invitation.gallery?.images?.[0]) || '',
                    shareTitle: content?.meta?.title, shareDescription: content?.meta?.description, kakaoThumbnailRatio: content?.meta?.kakaoThumbnailRatio }} />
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
  )
}

function InvitationErrorFallback({ resetError }: { resetError: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-6 text-center" style={{ backgroundColor: '#FFFFFF' }}>
      <h2 className="text-lg font-medium mb-2" style={{ color: '#1A1A1A' }}>청첩장을 불러오는 중 오류가 발생했습니다</h2>
      <p className="text-sm text-gray-400 mb-4">잠시 후 다시 시도해주세요</p>
      <button onClick={resetError} className="px-4 py-2 text-sm" style={{ background: '#D4838F', color: '#FFFFFF' }}>다시 시도</button>
    </div>
  )
}

export default function InvitationClientFilm(props: InvitationClientProps) {
  return (
    <ErrorBoundary fallback={<InvitationErrorFallback resetError={() => window.location.reload()} />}>
      {/* 글자 간격 — 고딕 글꼴일 때만 본문을 살짝 좁게(명조 · 손글씨는 그대로). 따로 정한 곳은 그대로 · display: contents 라 배치엔 영향 없음 */}
      <div style={{ display: 'contents', letterSpacing: bodyTracking(props.overrideFontStyle || props.content?.fontStyle, 'classic') }}>
        <InvitationClientFilmContent {...props} />
      </div>
    </ErrorBoundary>
  )
}
