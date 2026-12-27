'use client'

import GuestbookOwnActions, { GuestbookPasswordField } from '@/components/invitation/GuestbookOwnActions'
import { saveKeyFromResponse } from '@/lib/guestbookKeys'
import { isOwnShareUrl, isReturningFromShare, useRememberShareReturn } from '@/lib/returnFromShare'

/** 본문 회색 — 글꼴 두께에 따라 (가는 글꼴은 진하게 · 두꺼운 글꼴은 그대로) · 값은 ig-container 의 --ig-sub (2026-12-27) */
const IG_SUB = 'var(--ig-sub, #6E6E6E)'
const SUB_BY_FONT: Record<string, string> = {
  contemporary: '#454545', myungjo: '#454545', adulthand: '#3A3A3A', romantic: '#454545', dandi: '#454545',
  gulim: '#5C5C5C', classic: '#5C5C5C', luxury: '#5C5C5C', roundgothic: '#5C5C5C',
}
/** 굵기가 한 가지뿐이거나 본문이 아주 얇은 글꼴 — 글자 가장자리에 아주 얇은 선을 더해 중간 굵기처럼 (.ig-thin) */
const THIN_FONTS = new Set(['contemporary', 'gulim', 'myungjo', 'classic'])

import { preloadOpeningImage } from '@/lib/imageLoading'
import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import dynamic from 'next/dynamic'
import type { PhoneIntroSettings } from '@/components/invitation/phone/PhoneLockIntro'
import { WatermarkOverlay } from '@/components/ui/WatermarkOverlay'
import CroppedImageDiv from '@/components/ui/CroppedImageDiv'
import DdayPopupOverlay from '@/components/dday/DdayPopupOverlay'
import { resolveKoreanFontFamily } from '@/app/editor/the-simple/fontOptions'
import { normalizeDdayPopup } from '@/lib/ddayPopupNormalize'
import '@/components/dday/dday-popup.css'
import { YouTubeLite } from '@/components/invitation/YouTubeLite'
import ZoomableImage from '@/components/invitation/ZoomableImage'
import { parseDateOnly } from '@/lib/dateOnly'

import { bodyTracking } from '@/lib/fontTracking'
// ============================================================
// Types
// ============================================================
interface GuestInfo {
  id: string
  name: string
  relation: string | null
  honorific: string | null
  introGreeting: string | null
  customMessage: string | null
}

interface Room {
  title: string
  subtitle: string
  images: string[]
  imageSettings?: { scale: number; positionX: number; positionY: number }[]
  galleryPreviewCount?: number
}

interface GuestbookMessage {
  hasPassword?: boolean
  id: string
  guest_name: string
  message: string
  question?: string | null
  created_at: string
}

interface InvitationClientProps {
  invitation: any
  content: any
  isPaid: boolean
  isPreview?: boolean
  overrideColorTheme?: string
  overrideFontStyle?: string
  skipIntro?: boolean
  guestInfo?: GuestInfo | null
  isSample?: boolean
  /** 하객 사진 공유 주소 — 잠금화면 인트로의 카메라 버튼 */
  photoShareHref?: string | null
}

// ============================================================
// Helper
// ============================================================
function extractImageUrl(img: unknown): string {
  if (!img) return ''
  if (typeof img === 'string') return img
  if (typeof img === 'object' && img !== null && 'url' in img) return (img as { url: string }).url || ''
  return ''
}

/** 커버 사진 중심점 → object-position (에디터 '사진 위치'에서 고름, 없으면 가운데) — 폰 비율과 상관없이 이 점을 기준으로 자름 */
function coverFocusPos(content: { media?: { coverImageFocus?: Record<string, { x?: unknown; y?: unknown }> } } | null | undefined, src: string): string {
  const f = content?.media?.coverImageFocus?.[src]
  return f && typeof f.x === 'number' && typeof f.y === 'number' ? `${f.x}% ${f.y}%` : '50% 50%'
}

function AvatarImage({ src, settings, className }: { src: string; settings: any; className?: string }) {
  const hasCrop = settings?.cropWidth !== undefined && settings?.cropHeight !== undefined &&
    (settings.cropWidth < 1 || settings.cropHeight < 1)
  if (hasCrop) {
    return <CroppedImageDiv src={src} crop={settings} className={className} />
  }
  const transformStyle = settings
    ? { transform: `scale(${settings.scale || 1}) translate(${settings.positionX || 0}%, ${settings.positionY || 0}%)` }
    : undefined
  return <img src={src} alt="" className={`${className || ''} object-cover`} style={transformStyle} />
}

function timeAgo(dateStr: string): string {
  const now = new Date()
  const d = new Date(dateStr)
  const diff = Math.floor((now.getTime() - d.getTime()) / 1000)
  if (diff < 60) return '방금 전'
  if (diff < 3600) return `${Math.floor(diff / 60)}분 전`
  if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`
  if (diff < 604800) return `${Math.floor(diff / 86400)}일 전`
  return `${Math.floor(diff / 604800)}주 전`
}

// ============================================================
// Instagram-style Swipe Carousel Hook
// ============================================================
function useSwipeCarousel(count: number) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [dragOffset, setDragOffset] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const startX = useRef(0)
  const startY = useRef(0)
  const isHorizontal = useRef<boolean | null>(null)
  const dragOffsetRef = useRef(0)
  const currentIndexRef = useRef(0)

  // Keep refs in sync with state
  useEffect(() => { currentIndexRef.current = currentIndex }, [currentIndex])

  const handlers = useMemo(() => ({
    onTouchStart(e: React.TouchEvent) {
      startX.current = e.touches[0].clientX
      startY.current = e.touches[0].clientY
      isHorizontal.current = null
      setIsDragging(true)
    },
    onTouchMove(e: React.TouchEvent) {
      if (isHorizontal.current === false) return
      const dx = e.touches[0].clientX - startX.current
      const dy = e.touches[0].clientY - startY.current
      // Determine direction after 8px movement
      if (isHorizontal.current === null) {
        if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
          isHorizontal.current = Math.abs(dx) > Math.abs(dy)
          if (!isHorizontal.current) {
            setIsDragging(false)
            setDragOffset(0)
            dragOffsetRef.current = 0
            return
          }
        } else {
          return
        }
      }
      e.preventDefault()
      // Rubber band at boundaries
      const idx = currentIndexRef.current
      let clampedDx = dx
      if ((idx === 0 && dx > 0) || (idx === count - 1 && dx < 0)) {
        clampedDx = dx * 0.3
      }
      dragOffsetRef.current = clampedDx
      setDragOffset(clampedDx)
    },
    onTouchEnd() {
      if (!isHorizontal.current) {
        setIsDragging(false)
        setDragOffset(0)
        dragOffsetRef.current = 0
        return
      }
      const width = containerRef.current?.offsetWidth || 1
      const offset = dragOffsetRef.current
      const idx = currentIndexRef.current
      const ratio = offset / width
      if (ratio < -0.3 && idx < count - 1) {
        setCurrentIndex(prev => prev + 1)
      } else if (ratio > 0.3 && idx > 0) {
        setCurrentIndex(prev => prev - 1)
      }
      setIsDragging(false)
      setDragOffset(0)
      dragOffsetRef.current = 0
    },
  }), [count])

  const style: React.CSSProperties = {
    transform: `translateX(calc(-${currentIndex * 100}% + ${dragOffset}px))`,
    transition: isDragging ? 'none' : 'transform 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
  }

  return { currentIndex, setCurrentIndex, style, handlers, containerRef, isDragging }
}

// ============================================================
// Global Styles — Instagram Theme
// ============================================================
const globalStyles = `
  /* @import는 스타일 맨 위에 있어야 적용됨 (다른 규칙 뒤에 오면 브라우저가 무시 → 로고가 기본 글꼴로 나옴) */
  @import url('https://fonts.googleapis.com/css2?family=Dancing+Script:wght@400;500;600&display=swap');

  /* 핀치 줌 비활성화(페이지) — 스크롤·가로 스와이프는 허용 */
  html, body { touch-action: pan-x pan-y; -webkit-touch-callout: none; }

  /* 글자 간격 — 고딕 글꼴일 때만 본문을 살짝 좁게(명조 · 손글씨는 원래 촘촘해서 그대로). 따로 정한 곳(날짜 · 영문 등)은 그대로 */
  .ig-container.ig-tight { letter-spacing: -0.01em; }
  .ig-container.ig-thin { -webkit-text-stroke: 0.3px currentColor; }
  /* 굵기가 하나뿐인 글꼴은 500 이 바로 Bold 판 — 사진 묶음 머리글은 보통 굵기로 */
  .ig-container.ig-thin .ig-room-title { font-weight: 400; }

  /* Story progress bar animation */
  @keyframes storyProgress {
    from { width: 0%; }
    to { width: 100%; }
  }

  /* Rainbow border rotation */
  @keyframes rainbowRotate {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }

  /* Heart beat */
  @keyframes heartBeat {
    0%, 100% { transform: scale(1); }
    15% { transform: scale(1.25); }
    30% { transform: scale(1); }
    45% { transform: scale(1.15); }
    60% { transform: scale(1); }
  }

  /* Fade in row */
  @keyframes fadeInRow {
    from { opacity: 0; transform: translateY(12px); }
    to { opacity: 1; transform: translateY(0); }
  }

  /* Slide up */
  @keyframes slideUp {
    from { opacity: 0; transform: translateY(20px); }
    to { opacity: 1; transform: translateY(0); }
  }

  /* Chevron bounce */
  @keyframes chevronBounce {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(6px); }
  }

  /* Equalizer animation (BGM button) */
  @keyframes eq-bar1 { 0%, 100% { height: 30%; } 50% { height: 100%; } }
  @keyframes eq-bar2 { 0%, 100% { height: 60%; } 30% { height: 20%; } 70% { height: 90%; } }
  @keyframes eq-bar3 { 0%, 100% { height: 80%; } 40% { height: 30%; } 80% { height: 70%; } }
  @keyframes eq-bar4 { 0%, 100% { height: 50%; } 60% { height: 100%; } 20% { height: 20%; } }

  /* Smooth scrollbar hide */
  .ig-scroll::-webkit-scrollbar { display: none; }
  .ig-scroll { -ms-overflow-style: none; scrollbar-width: none; word-break: keep-all; overflow-wrap: anywhere; }

  /* Rainbow gradient border for profile/highlights */
  .ig-rainbow-border {
    background: conic-gradient(from 0deg, #f09433, #e6683c, #dc2743, #cc2366, #bc1888, #833ab4, #5851db, #405de6, #f09433);
    padding: 2.5px;
    border-radius: 50%;
  }

  .ig-rainbow-border-highlight {
    background: conic-gradient(from 0deg, #f09433, #e6683c, #dc2743, #cc2366, #bc1888, #833ab4, #5851db, #405de6, #f09433);
    padding: 2px;
    border-radius: 50%;
  }


`

// ============================================================
// Hooks
// ============================================================
function useScrollReveal(threshold = 0.15) {
  const ref = useRef<HTMLDivElement>(null)
  const [isRevealed, setIsRevealed] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsRevealed(true)
          observer.disconnect()
        }
      },
      { threshold }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [threshold])

  return { ref, isRevealed }
}

// ============================================================
// Sub-components
// ============================================================

// === 1. Instagram Header (상단 고정 바) ===
function InstagramHeader({
  showHeader,
}: {
  showHeader: boolean
}) {
  return (
    <div
      className="fixed top-0 left-0 right-0 z-50 transition-all duration-300"
      style={{
        opacity: showHeader ? 1 : 0,
        pointerEvents: showHeader ? 'auto' : 'none',
        transform: showHeader ? 'translateY(0)' : 'translateY(-100%)',
      }}
    >
      <div className="max-w-[430px] mx-auto">
        <div
          className="flex items-center justify-between px-4"
          style={{ height: 44, background: '#FFFFFF', borderBottom: '1px solid #DBDBDB' }}
        >
          {/* Left: camera icon (decorative) */}
          <div className="w-8 h-8 flex items-center justify-center">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#262626" strokeWidth="1.5">
              <rect x="2" y="4" width="20" height="16" rx="3" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="18" cy="7" r="1" fill="#262626" />
            </svg>
          </div>

          {/* Center: Logo */}
          <span
            className="text-[22px]"
            style={{ fontFamily: "'Dancing Script', cursive", fontWeight: 600, color: '#262626' }}
          >
            dear drawer
          </span>

          {/* Right: placeholder */}
          <div className="w-8 h-8" />
        </div>
      </div>
    </div>
  )
}

// === 1-1. Inline BGM Equalizer (커버 인트로 우상단, 스크롤 시 사라짐) ===
function InlineBgmEqualizer({
  audioRef,
  bgmEnabled,
  showNotification,
  notificationText,
}: {
  audioRef: React.RefObject<HTMLAudioElement | null>
  bgmEnabled: boolean
  showNotification?: boolean
  notificationText?: string
}) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [notifVisible, setNotifVisible] = useState(false)
  const notifDismissed = useRef(false)

  useEffect(() => {
    if (showNotification && bgmEnabled && !isPlaying && !notifDismissed.current) {
      const t = setTimeout(() => setNotifVisible(true), 1000)
      return () => clearTimeout(t)
    }
  }, [showNotification, bgmEnabled, isPlaying])
  useEffect(() => { if (notifVisible) { const t = setTimeout(() => { setNotifVisible(false); notifDismissed.current = true }, 4000); return () => clearTimeout(t) } }, [notifVisible])
  useEffect(() => { if (isPlaying && notifVisible) { setNotifVisible(false); notifDismissed.current = true } }, [isPlaying, notifVisible])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const onPlay = () => setIsPlaying(true)
    const onPause = () => setIsPlaying(false)
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    return () => {
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
    }
  }, [audioRef])

  const toggleMusic = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!audioRef.current) return
    if (audioRef.current.paused) {
      audioRef.current.play()
        .then(() => { setIsPlaying(true); localStorage.setItem('musicEnabled', 'true') })
        .catch(console.error)
    } else {
      audioRef.current.pause()
      setIsPlaying(false)
      localStorage.setItem('musicEnabled', 'false')
    }
  }

  if (!bgmEnabled) return null

  return (
    <div className="absolute top-8 right-3 z-20">
      {notifVisible && !isPlaying && (
        <div className="absolute right-12 top-1 whitespace-nowrap rounded-full shadow-lg"
          style={{ animation: 'fadeInUp 0.3s ease-out', background: 'rgba(255,255,255,0.95)', padding: '8px 16px', backdropFilter: 'blur(8px)', border: '1px solid rgba(0,0,0,0.08)' }}>
          <span style={{ fontSize: '12px', color: '#555', letterSpacing: '0.02em' }}>🎵 {notificationText || '배경음악이 준비되어 있어요'}</span>
        </div>
      )}
      {showNotification && !isPlaying && !notifDismissed.current && (
        <span className="absolute -inset-1 rounded-full animate-ping" style={{ background: 'rgba(255,255,255,0.25)' }} />
      )}
      <button
        onClick={toggleMusic}
        className="relative flex flex-col items-center gap-[3px]"
        aria-label={isPlaying ? '음악 끄기' : '음악 켜기'}
      >
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 1.5, height: 14 }}>
          {[
            { delay: '0s', anim: 'eq-bar1' },
            { delay: '0.15s', anim: 'eq-bar2' },
            { delay: '0.08s', anim: 'eq-bar3' },
            { delay: '0.22s', anim: 'eq-bar4' },
          ].map((bar, i) => (
            <div
              key={i}
              style={{
                width: 2,
                borderRadius: 1,
                background: isPlaying ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.4)',
                animation: isPlaying ? `${bar.anim} 0.8s ease-in-out ${bar.delay} infinite` : 'none',
                height: isPlaying ? undefined : 3,
                transition: 'background 0.3s, height 0.3s',
              }}
            />
          ))}
        </div>
        <span
          style={{
            fontSize: 8,
            fontWeight: 500,
            letterSpacing: '0.5px',
            color: isPlaying ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.4)',
            transition: 'color 0.3s',
            textTransform: 'uppercase',
          }}
        >
          {isPlaying ? 'on' : 'off'}
        </span>
      </button>
    </div>
  )
}

// === 2. Cover Section (Instagram Story Style — tap to navigate) ===
function CoverSection({ content, invitation, displayId, audioRef, bgmEnabled, fontFamily, onComplete, fromIntro = false, isPreview = false }: { content: any; invitation: any; displayId: string; audioRef: React.RefObject<HTMLAudioElement | null>; bgmEnabled: boolean; fontFamily?: string; onComplete?: () => void; /** 잠금화면 인트로를 거쳐 옴 — 첫 사진이 이미 화면에 떠 있으므로 어둠에서 다시 떠오르지 않게 */ fromIntro?: boolean; /** 에디터 미리보기 — 화면 높이(100vh)가 브라우저 창이라 폰 틀 높이로 맞춤 */ isPreview?: boolean }) {
  // 에디터 미리보기에선 커버 높이를 폰 틀(스크롤 칸) 높이로 — 100vh 면 브라우저 창 높이라 실제 폰과 다르게 잘림 (사진 위치 맞춰 보기)
  const coverRef = useRef<HTMLDivElement>(null)
  const [frameH, setFrameH] = useState<number | null>(null)
  useEffect(() => {
    if (!isPreview) return
    let sc: HTMLElement | null = coverRef.current?.parentElement ?? null
    while (sc && !(/(auto|scroll)/.test(getComputedStyle(sc).overflowY) && sc.clientHeight > 0)) sc = sc.parentElement
    if (!sc) return
    const el = sc
    // 폰 모양 틀(세로가 가로의 1.6배 넘음)일 때만 — 휴대폰 에디터의 위아래 나눈 미리보기 칸은 100vh(폰 화면) 그대로
    const fit = () => setFrameH(el.clientHeight > el.clientWidth * 1.6 ? el.clientHeight : null)
    const ro = new ResizeObserver(fit)
    ro.observe(el); fit()
    return () => ro.disconnect()
  }, [isPreview])
  const coverImage = extractImageUrl(content?.media?.coverImage) || '/sample/cover.png'
  const miniAvatarImage = extractImageUrl(content?.media?.profileAvatar) || coverImage
  const miniAvatarSettings = content?.media?.profileAvatarSettings || null
  const groomName = content?.groom?.name || invitation?.groom_name || ''
  const brideName = content?.bride?.name || invitation?.bride_name || ''
  const date = content?.wedding?.date || invitation?.wedding_date || ''

  // Collect story images: coverImages array (if exists) OR cover + room first images
  const storyImages = useMemo(() => {
    // Use coverImages array if available (editor stores up to 4)
    const coverImages = content?.media?.coverImages
    if (coverImages && Array.isArray(coverImages) && coverImages.length > 0) {
      const imgs = coverImages.map((img: string) => extractImageUrl(img)).filter(Boolean)
      if (imgs.length > 0) return imgs.slice(0, 5)
    }

    // Fallback: cover + first image from each room
    const images: string[] = [coverImage]
    const rooms = content?.rooms || []
    for (const room of rooms) {
      if (room.images && room.images.length > 0) {
        const img = extractImageUrl(room.images[0])
        if (img && img !== coverImage) images.push(img)
      }
      if (images.length >= 5) break
    }
    // If no rooms, add story images
    if (images.length === 1) {
      const stories = content?.content?.stories || []
      for (const story of stories) {
        const img = extractImageUrl(story.image)
        if (img && img !== coverImage) images.push(img)
        if (images.length >= 5) break
      }
    }
    return images
  }, [content, coverImage])

  const STORY_DURATION = 5000 // 5 seconds per image
  const [currentIndex, setCurrentIndex] = useState(0)
  const [loadedImgs, setLoadedImgs] = useState<Record<number, boolean>>({}) // 이미지 디코딩 완료 추적(부드러운 페이드인용)
  const [progress, setProgress] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const startTimeRef = useRef(Date.now())
  const pausedProgressRef = useRef(0)
  // 첫 스토리 사진 먼저 받기(우선순위 high) · 지금 사진이 화면에 뜬 뒤부터 5초를 셈 (느린 카톡에서 첫 사진이 뜨기 전에 넘어가지 않게)
  preloadOpeningImage(storyImages[0])
  const currentShown = !!loadedImgs[currentIndex]

  // Auto-advance timer
  useEffect(() => {
    if (isPaused || !currentShown) {
      if (timerRef.current) clearInterval(timerRef.current)
      return
    }

    startTimeRef.current = Date.now() - (pausedProgressRef.current * STORY_DURATION)

    timerRef.current = setInterval(() => {
      const elapsed = Date.now() - startTimeRef.current
      const pct = Math.min(elapsed / STORY_DURATION, 1)
      setProgress(pct)

      if (pct >= 1) {
        // Move to next story
        setCurrentIndex((prev) => {
          if (prev < storyImages.length - 1) return prev + 1
          return prev // Stay on last image
        })
        startTimeRef.current = Date.now()
        pausedProgressRef.current = 0
        setProgress(0)
      }
    }, 30)

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [currentIndex, isPaused, storyImages.length, currentShown])

  // Reset progress on index change + notify complete
  useEffect(() => {
    startTimeRef.current = Date.now()
    pausedProgressRef.current = 0
    setProgress(0)
    if (currentIndex === storyImages.length - 1) {
      onComplete?.()
    }
  }, [currentIndex, storyImages.length, onComplete])

  // Tap handler: left third = prev, right two-thirds = next
  const handleTap = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const third = rect.width / 3

    if (x < third) {
      // Tap left — go previous
      setCurrentIndex((prev) => Math.max(0, prev - 1))
    } else {
      // Tap right — go next
      setCurrentIndex((prev) => Math.min(storyImages.length - 1, prev + 1))
    }
  }, [storyImages.length])

  // Long press to pause (touch)
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleTouchStart = useCallback(() => {
    longPressTimer.current = setTimeout(() => {
      pausedProgressRef.current = progress
      setIsPaused(true)
    }, 200)
  }, [progress])

  const handleTouchEnd = useCallback(() => {
    if (longPressTimer.current) clearTimeout(longPressTimer.current)
    if (isPaused) {
      setIsPaused(false)
    }
  }, [isPaused])

  const formattedDate = useMemo(() => {
    if (!date) return ''
    const d = parseDateOnly(date)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}. ${m}. ${day}`
  }, [date])

  const currentImage = storyImages[currentIndex] || coverImage

  return (
    <div
      ref={coverRef}
      className="relative w-full select-none"
      style={{ height: frameH ? frameH : '100vh', minHeight: frameH ? undefined : 600 }}
      onClick={handleTap}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* 잠금화면 인트로를 거쳐 왔을 때 — 사진은 그대로 두고 위(막대 · 프로필) → 아래(이름 · 날짜) 차례로 살짝 떠오르게 (툭 나타나지 않게) */}
      {fromIntro && <style>{'@keyframes cvInTop { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: none; } } @keyframes cvInBottom { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } } .cv-in-top { animation: cvInTop 0.5s cubic-bezier(0.22, 1, 0.36, 1) 0.15s both; } @keyframes cvInShade { from { opacity: 0; } to { opacity: 1; } } .cv-in-shade { animation: cvInShade 0.7s ease both; } .cv-in-bottom { animation: cvInBottom 0.6s cubic-bezier(0.22, 1, 0.36, 1) 0.45s both; }'}</style>}
      {/* Story progress bars */}
      <div className={`absolute top-3 left-3 right-3 z-20 flex gap-1${fromIntro ? ' cv-in-top' : ''}`}>
        {storyImages.map((_, i) => (
          <div key={i} className="flex-1 h-[2px] rounded-full bg-white/30 overflow-hidden">
            <div
              className="h-full bg-white/90 rounded-full transition-none"
              style={{
                width: i < currentIndex
                  ? '100%'
                  : i === currentIndex
                  ? `${progress * 100}%`
                  : '0%',
              }}
            />
          </div>
        ))}
      </div>

      {/* Top left: mini profile */}
      <div className={`absolute top-8 left-3 z-20 flex items-center gap-2${fromIntro ? ' cv-in-top' : ''}`}>
        <div className="ig-rainbow-border">
          <div className="w-8 h-8 rounded-full overflow-hidden bg-white">
            <AvatarImage src={miniAvatarImage} settings={miniAvatarSettings} className="w-full h-full" />
          </div>
        </div>
        <span className="text-[13px] text-white font-medium" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.5)' }}>
          {displayId}
        </span>
      </div>

      {/* BGM equalizer — top right, 인트로에만 표시 */}
      <InlineBgmEqualizer audioRef={audioRef} bgmEnabled={bgmEnabled} showNotification={content?.bgm?.showNotification} notificationText={content?.bgm?.notificationText} />

      {/* Story photos — crossfade */}
      <div className="absolute inset-0 bg-neutral-900">
        {storyImages.map((img, i) => (
          // 초기 진입 버벅임 방지: 현재/다음 이미지만 마운트해 동시 디코딩 최소화
          // 다음 사진은 지금 사진을 다 받은 뒤에 받기 시작 (첫 사진과 대역폭을 나눠 쓰지 않게)
          (i <= currentIndex || (i === currentIndex + 1 && loadedImgs[currentIndex])) ? (
            <img
              key={i}
              src={img}
              alt=""
              decoding="async"
              fetchPriority={i === 0 ? 'high' : 'auto'}
              onLoad={() => setLoadedImgs((prev) => (prev[i] ? prev : { ...prev, [i]: true }))}
              onError={() => setLoadedImgs((prev) => (prev[i] ? prev : { ...prev, [i]: true }))}
              ref={(el) => { if (el && el.complete && el.naturalWidth > 0) setLoadedImgs((prev) => (prev[i] ? prev : { ...prev, [i]: true })) }}
              className="absolute inset-0 w-full h-full object-cover"
              style={{
                objectPosition: coverFocusPos(content, img),
                // 로드 완료 시 어둠에서 서서히 떠오르도록 페이드인 (탁 나타나는 느낌 제거, 줌 없음)
                // 잠금화면 인트로를 거쳐 왔으면 첫 사진은 이미 보이던 그대로 (어두워졌다 다시 떠오르는 깜빡임 없게)
                opacity: i === currentIndex && (loadedImgs[i] || (fromIntro && i === 0)) ? 1 : 0,
                transition: 'opacity 0.9s ease',
              }}
            />
          ) : null
        ))}
        <div className={`absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/60${fromIntro ? ' cv-in-shade' : ''}`} />
      </div>

      {/* Paused indicator */}
      {isPaused && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="white" fillOpacity="0.6">
            <rect x="6" y="4" width="4" height="16" rx="1" />
            <rect x="14" y="4" width="4" height="16" rx="1" />
          </svg>
        </div>
      )}

      {/* Bottom overlay text */}
      <div className={`absolute bottom-0 left-0 right-0 z-10 px-5 pb-16${fromIntro ? ' cv-in-bottom' : ''}`}>
        <h1
          className="text-[26px] font-light text-white mb-2"
          // 큰 글씨 — 넓히던 자간을 없애고, 고딕이면 살짝 좁혀 단정하게 (명조 · 손글씨는 그대로)
          style={{ fontFamily: fontFamily || "-apple-system, BlinkMacSystemFont, 'Pretendard', sans-serif", letterSpacing: !fontFamily || /Pretendard|Suit|NanumSquareRound/.test(fontFamily) ? '-0.02em' : undefined }}
        >
          {groomName} & {brideName}
        </h1>
        {content?.wedding?.showDate !== false && (
          <p className="text-[13px] text-white/70 tracking-wider">{formattedDate}</p>
        )}
      </div>

      {/* Swipe down hint — only on last story */}
      {currentIndex === storyImages.length - 1 && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10">
          <svg
            width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.5"
            style={{ opacity: 0.6, animation: 'chevronBounce 1.5s ease-in-out infinite' }}
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </div>
      )}
    </div>
  )
}

// === 3. Profile Section (Instagram Profile) ===
function ProfileSection({
  content,
  invitation,
  allImagesCount,
  onRsvpClick,
  onGuestbookScroll,
  displayId,
}: {
  content: any
  invitation: any
  allImagesCount: number
  onRsvpClick: () => void
  onGuestbookScroll: () => void
  displayId: string
}) {
  const { ref, isRevealed } = useScrollReveal(0.1)
  const coverImage = extractImageUrl(content?.media?.coverImage) || '/sample/cover.png'
  const avatarImage = extractImageUrl(content?.media?.profileAvatar) || coverImage
  const avatarSettings = content?.media?.profileAvatarSettings || null
  const groomName = content?.groom?.name || invitation?.groom_name || ''
  const brideName = content?.bride?.name || invitation?.bride_name || ''
  const greeting = content?.content?.greeting || invitation?.greeting_message || ''
  const date = content?.wedding?.date || invitation?.wedding_date || ''
  const time = content?.wedding?.timeDisplay || invitation?.wedding_time || ''
  const venueName = content?.wedding?.venue?.name || invitation?.venue_name || ''
  const venueHall = content?.wedding?.venue?.hall || ''
  const showDate = content?.wedding?.showDate !== false
  const showVenue = content?.wedding?.showVenue !== false

  const dDay = useMemo(() => {
    if (!date) return ''
    const target = parseDateOnly(date)
    const now = new Date()
    const diff = Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    if (diff === 0) return 'D-Day'
    if (diff > 0) return `D-${diff}`
    return `D+${Math.abs(diff)}`
  }, [date])

  const formattedDate = useMemo(() => {
    if (!date) return ''
    const d = parseDateOnly(date)
    const y = d.getFullYear()
    const m = d.getMonth() + 1
    const day = d.getDate()
    const dayOfWeek = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()]
    return `${y}. ${m}. ${day} ${dayOfWeek}요일`
  }, [date])

  return (
    <div
      ref={ref}
      className="px-4 pt-4 pb-2"
      style={{
        background: '#FFFFFF',
        opacity: isRevealed ? 1 : 0,
        transform: isRevealed ? 'translateY(0)' : 'translateY(16px)',
        transition: 'all 0.6s ease-out',
      }}
    >
      {/* Top row: profile pic + stats */}
      <div className="flex items-center gap-6 mb-4">
        {/* Profile pic */}
        <div className="ig-rainbow-border flex-shrink-0">
          <div className="w-[80px] h-[80px] rounded-full overflow-hidden bg-white p-[2px]">
            <AvatarImage src={avatarImage} settings={avatarSettings} className="w-full h-full rounded-full" />
          </div>
        </div>

        {/* Stats */}
        <div className="flex-1 flex justify-around">
          <div className="text-center">
            <p className="text-[16px] font-semibold" style={{ color: '#262626' }}>{allImagesCount}</p>
            <p className="text-[13px]" style={{ color: IG_SUB }}>게시물</p>
          </div>
          <div className="text-center">
            <p className="text-[16px] font-semibold" style={{ color: '#262626' }}>&#8734;</p>
            <p className="text-[13px]" style={{ color: IG_SUB }}>팔로워</p>
          </div>
          {showDate && (
            <div className="text-center">
              <p className="text-[16px] font-semibold" style={{ color: '#262626' }}>{dDay}</p>
              <p className="text-[13px]" style={{ color: IG_SUB }}>D-Day</p>
            </div>
          )}
        </div>
      </div>

      {/* Username */}
      <p className="text-[14px] font-semibold mb-1" style={{ color: '#262626' }}>
        @{displayId}
      </p>

      {/* Bio — 정보(결혼합니다·날짜·장소)를 인사말보다 위계 높게 */}
      <div className="mb-3">
        <p className="text-[15px] font-semibold leading-[1.4] mb-1.5" style={{ color: '#1A1A1A' }}>
          {/* 에디터 '프로필 첫 줄' (비우면 기본 문구) */}
          {(typeof content?.profileHeadline === 'string' && content.profileHeadline.trim()) || '결혼합니다 💍'}
        </p>
      </div>

      {/* Greeting text (bio continuation) — 위계는 색/굵기로만(선은 버튼 위 하나로 절제) */}
      {greeting && (
        <p className="text-[13px] leading-[1.7] mb-3 whitespace-pre-line" style={{ color: IG_SUB }}>
          {greeting}
        </p>
      )}

      {/* 날짜 · 장소 — 인스타 프로필 '대시보드' 칸처럼 소개글 아래 · 버튼 바로 위 (날짜 굵게, 장소는 핀 아이콘 + 회색) */}
      <div>
        {(showDate || showVenue) && (
          <div className="mt-5 rounded-[9px] px-[15px] py-3" style={{ background: '#F0F2F5' }}>
            {showDate && (
              <p className="text-[13.5px] font-semibold leading-[1.45]" style={{ color: '#1A1A1A' }}>
                {formattedDate} {time}
              </p>
            )}
            {showVenue && (
              <p className={`flex items-center gap-1.5 text-[13px] leading-[1.45]${showDate ? ' mt-1' : ''}`} style={{ color: IG_SUB }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
                  <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
                  <circle cx="12" cy="9.5" r="2.5" />
                </svg>
                <span className="min-w-0">{venueName}{venueHall ? ` ${venueHall}` : ''}</span>
              </p>
            )}
          </div>
        )}
      </div>

      {/* Action buttons — 인스타 프로필 버튼처럼 두 개 반반 (칸과 간격 10 · 높이 35 · 사이 7 · 모서리 9) */}
      <div className={`flex gap-[7px] ${showDate || showVenue ? 'mt-2.5' : 'mt-6'}`}>
        <button
          onClick={onRsvpClick}
          className="flex-1 h-[35px] rounded-[9px] text-[13px] font-semibold text-white"
          style={{ background: '#0095F6' }}
        >
          참석 의사 전달하기
        </button>
        <button
          onClick={onGuestbookScroll}
          className="flex-1 h-[35px] rounded-[9px] text-[13px] font-semibold"
          style={{ background: '#F0F2F5', color: '#262626' }}
        >
          축하 메시지
        </button>
      </div>
    </div>
  )
}

// === 4. Story Highlights (탭 방식 — 선택하면 해당 Room만 표시) ===
function StoryHighlights({
  rooms,
  activeRoom,
  onHighlightClick,
}: {
  rooms: Room[]
  activeRoom: number // -1 = all
  onHighlightClick: (index: number) => void
}) {
  if (rooms.length === 0) return null
  // 포토룸 4개 이상이면 All 생략 — 룸 4개가 한 줄에 다 보이게 (All은 목록 필터 초기화용이라 룸을 눌러도 목록은 그대로)
  const showAll = rooms.length < 4
  // 동그라미가 딱 4개(All+룸3 또는 룸4)면 양 끝까지 꽉 채움 — 첫·마지막 동그라미가 위 버튼 줄 양 끝(16px)에 맞음
  const fillRow = rooms.length + (showAll ? 1 : 0) === 4
  // 꽉 채움: 4칸 균등 + 간격 10px → 동그라미가 화면 폭에 맞춰 커짐 (390px 폰 기준 약 82px, 최대 88px)
  // 그 외: 칸 76px(동그라미 68) · 간격 8px, 넘치면 가로 스크롤
  const itemCls = fillRow ? 'flex flex-col items-center gap-1 min-w-0' : 'flex flex-col items-center gap-1 flex-shrink-0 w-[76px]'
  // 정사각 비율은 안쪽 칸에 (세로 flex 안의 바깥 칸에 주면 사진 높이에 밀려 타원이 됨)
  const ringCls = fillRow ? 'w-full max-w-[88px]' : ''
  const innerCls = fillRow ? 'w-full aspect-square' : 'w-[64px] h-[64px]'

  return (
    <div className="py-3 border-b" style={{ borderColor: '#DBDBDB', background: '#FFFFFF' }}>
      <div className={fillRow ? 'grid grid-cols-4 gap-2.5 px-4' : 'flex gap-2 px-3 overflow-x-auto ig-scroll'}>
        {/* All highlight */}
        {showAll && (
        <button
          className={itemCls}
          onClick={() => onHighlightClick(-1)}
        >
          <div className={ringCls} style={{ padding: 2, borderRadius: '50%', background: activeRoom === -1 ? 'conic-gradient(from 0deg, #f09433, #e6683c, #dc2743, #cc2366, #bc1888, #833ab4, #5851db, #405de6, #f09433)' : '#DBDBDB' }}>
            <div className={`${innerCls} rounded-full overflow-hidden bg-white p-[2px] flex items-center justify-center`}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={activeRoom === -1 ? '#262626' : '#6E6E6E'} strokeWidth="1.5">
                <rect x="1" y="1" width="6.5" height="6.5" rx="0.5" />
                <rect x="8.75" y="1" width="6.5" height="6.5" rx="0.5" />
                <rect x="16.5" y="1" width="6.5" height="6.5" rx="0.5" />
                <rect x="1" y="8.75" width="6.5" height="6.5" rx="0.5" />
                <rect x="8.75" y="8.75" width="6.5" height="6.5" rx="0.5" />
                <rect x="16.5" y="8.75" width="6.5" height="6.5" rx="0.5" />
                <rect x="1" y="16.5" width="6.5" height="6.5" rx="0.5" />
                <rect x="8.75" y="16.5" width="6.5" height="6.5" rx="0.5" />
                <rect x="16.5" y="16.5" width="6.5" height="6.5" rx="0.5" />
              </svg>
            </div>
          </div>
          <span className="text-[11px] max-w-full truncate" style={{ color: activeRoom === -1 ? '#262626' : IG_SUB, fontWeight: activeRoom === -1 ? 600 : 400 }}>
            All
          </span>
        </button>
        )}

        {rooms.map((room, i) => {
          const firstImage = extractImageUrl(room.images[0])
          const isActive = activeRoom === i
          return (
            <button
              key={i}
              className={itemCls}
              onClick={() => onHighlightClick(i)}
            >
              <div className={ringCls} style={{ padding: 2, borderRadius: '50%', background: isActive ? 'conic-gradient(from 0deg, #f09433, #e6683c, #dc2743, #cc2366, #bc1888, #833ab4, #5851db, #405de6, #f09433)' : '#DBDBDB' }}>
                <div className={`${innerCls} rounded-full overflow-hidden bg-white p-[2px]`}>
                  <img
                    src={firstImage || '/sample/cover.png'}
                    alt={room.title}
                    decoding="async"
                    fetchPriority="low"
                    className="w-full h-full rounded-full object-cover"
                  />
                </div>
              </div>
              <span className="text-[11px] max-w-full truncate" style={{ color: isActive ? '#262626' : IG_SUB, fontWeight: isActive ? 600 : 400 }}>
                {room.title}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

// === 5. Tab Bar (게시물/사람/러브스토리) ===
type ContentTab = 'all' | 'people' | 'story'

function TabBar({ activeTab, onTabChange, visitedTabs, hiddenTabs = [], stickyTop = 0 }: { activeTab: ContentTab; onTabChange: (tab: ContentTab) => void; visitedTabs: Set<ContentTab>; hiddenTabs?: ContentTab[]; stickyTop?: number }) {
  const getIconColor = (tabId: ContentTab, isActive: boolean) => {
    if (isActive) return '#262626'
    if (tabId !== 'all' && !visitedTabs.has(tabId)) return '#3B82F6'
    return '#6E6E6E'
  }

  const tabs: { id: ContentTab; label: string; icon: (color: string, active: boolean) => React.ReactNode }[] = [
    {
      id: 'all',
      label: 'All',
      icon: (color, active) => (
        <svg width="18" height="18" viewBox="0 0 24 24" fill={active ? '#262626' : 'none'} stroke={active ? 'none' : color} strokeWidth="1.5">
          <rect x="1" y="1" width="6.5" height="6.5" rx="0.5" />
          <rect x="8.75" y="1" width="6.5" height="6.5" rx="0.5" />
          <rect x="16.5" y="1" width="6.5" height="6.5" rx="0.5" />
          <rect x="1" y="8.75" width="6.5" height="6.5" rx="0.5" />
          <rect x="8.75" y="8.75" width="6.5" height="6.5" rx="0.5" />
          <rect x="16.5" y="8.75" width="6.5" height="6.5" rx="0.5" />
          <rect x="1" y="16.5" width="6.5" height="6.5" rx="0.5" />
          <rect x="8.75" y="16.5" width="6.5" height="6.5" rx="0.5" />
          <rect x="16.5" y="16.5" width="6.5" height="6.5" rx="0.5" />
        </svg>
      ),
    },
    {
      id: 'people',
      label: '소개',
      icon: (color) => (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.5">
          <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      ),
    },
    {
      id: 'story',
      label: '러브스토리',
      icon: (color) => (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.5">
          <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
        </svg>
      ),
    },
  ]

  return (
    <div className="sticky z-30 border-b flex transition-all duration-300" style={{ top: stickyTop, borderColor: '#DBDBDB', background: '#FFFFFF' }}>
      {tabs.filter(tab => !hiddenTabs.includes(tab.id)).map((tab) => {
        const isActive = activeTab === tab.id
        return (
          <button
            key={tab.id}
            className="flex-1 py-2.5 flex flex-col items-center gap-1 relative"
            style={{ borderBottom: isActive ? '1px solid #262626' : '1px solid transparent' }}
            onClick={() => onTabChange(tab.id)}
          >
            <div className="relative">
              {tab.icon(getIconColor(tab.id, isActive), isActive)}
              {tab.id !== 'all' && !visitedTabs.has(tab.id) && (
                <span className="absolute -top-0.5 -right-1.5 w-[6px] h-[6px] bg-[#FF3040] rounded-full" />
              )}
            </div>
            <span
              className={`text-[10px] ${tab.id !== 'all' && !visitedTabs.has(tab.id) && !isActive ? 'tab-neon-blue' : ''}`}
              style={tab.id !== 'all' && !visitedTabs.has(tab.id) && !isActive ? undefined : { color: isActive ? '#262626' : IG_SUB }}
            >
              {tab.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}

// 인스타 스타일 좋아요 하트 (탭하면 빨갛게 토글)
function LikeHeart({ size = 24 }: { size?: number }) {
  const [liked, setLiked] = useState(false)
  return (
    <button
      type="button"
      aria-label={liked ? '좋아요 취소' : '좋아요'}
      onClick={(e) => { e.stopPropagation(); setLiked((v) => !v) }}
      className="active:scale-90 transition-transform"
      style={{ lineHeight: 0 }}
    >
      <svg width={size} height={size} viewBox="0 0 24 24" fill={liked ? '#ED4956' : 'none'} stroke={liked ? '#ED4956' : '#262626'} strokeWidth="1.5">
        <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
      </svg>
    </button>
  )
}

// === 5-1. People Tab (신랑/신부 소개) ===
function ProfileCarousel({ images, imageSettings }: { images: string[]; imageSettings?: any }) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const scrollRef = useRef<HTMLDivElement>(null)

  if (images.length <= 1) {
    return (
      <CroppedImageDiv
        src={images[0]}
        crop={imageSettings}
        className="w-full overflow-hidden"
        style={{ aspectRatio: '4/5', backgroundColor: '#FAFAFA' }}
      />
    )
  }

  // Native scroll-snap: one image per swipe on both desktop (trackpad/wheel) and mobile (touch).
  // scroll-snap-stop: always prevents fast flings from skipping multiple images.
  const handleScroll = () => {
    const el = scrollRef.current
    if (!el) return
    setCurrentIndex(Math.round(el.scrollLeft / el.clientWidth))
  }

  return (
    <div className="relative w-full" style={{ aspectRatio: '4/5', background: '#FAFAFA' }}>
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex w-full h-full overflow-x-auto ig-scroll"
        style={{ scrollSnapType: 'x mandatory', WebkitOverflowScrolling: 'touch' }}
      >
        {images.map((img, idx) => (
          <div
            key={idx}
            className="w-full h-full flex-shrink-0"
            style={{ scrollSnapAlign: 'start', scrollSnapStop: 'always' }}
          >
            <CroppedImageDiv src={img} crop={imageSettings} className="w-full h-full" />
          </div>
        ))}
      </div>
      {/* Dot indicators */}
      <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1 pointer-events-none">
        {images.map((_, idx) => (
          <div
            key={idx}
            className="rounded-full transition-all"
            style={{
              width: idx === currentIndex ? 6 : 5,
              height: idx === currentIndex ? 6 : 5,
              background: idx === currentIndex ? '#0095F6' : 'rgba(255,255,255,0.6)',
            }}
          />
        ))}
      </div>
    </div>
  )
}

function PeopleTab({ content, profileImage, username }: { content: any; profileImage: string; username: string }) {
  const groom = content?.groom
  const bride = content?.bride
  const groomImages = (groom?.profile?.images || []).filter(Boolean)
  const brideImages = (bride?.profile?.images || []).filter(Boolean)
  const groomMainImage = extractImageUrl(groomImages[0]) || extractImageUrl(groom?.profile?.image) || extractImageUrl(content?.media?.groomImage) || profileImage
  const brideMainImage = extractImageUrl(brideImages[0]) || extractImageUrl(bride?.profile?.image) || extractImageUrl(content?.media?.brideImage) || profileImage
  const groomAllImages = groomImages.length > 0 ? groomImages.map(extractImageUrl).filter(Boolean) : [groomMainImage]
  const brideAllImages = brideImages.length > 0 ? brideImages.map(extractImageUrl).filter(Boolean) : [brideMainImage]

  // 이름에서 성 제거 (2글자면 그대로, 3글자 이상이면 첫 글자 제거)
  const getFirstName = (fullName: string) => {
    if (!fullName) return ''
    return fullName.length >= 3 ? fullName.slice(1) : fullName
  }

  const groomFirstName = getFirstName(groom?.name || '')
  const brideFirstName = getFirstName(bride?.name || '')

  const people = [
    {
      name: groom?.name || '',
      firstName: groomFirstName,
      introducedBy: brideFirstName,
      role: '신랑',
      images: groomAllImages,
      image: groomMainImage,
      imageSettings: groom?.profile?.imageSettings,
      intro: groom?.profile?.intro || groom?.profile?.bio || '',
      subtitle: groom?.profile?.subtitle || '',
      color: '#0095F6',
    },
    {
      name: bride?.name || '',
      firstName: brideFirstName,
      introducedBy: groomFirstName,
      role: '신부',
      images: brideAllImages,
      image: brideMainImage,
      imageSettings: bride?.profile?.imageSettings,
      intro: bride?.profile?.intro || bride?.profile?.bio || '',
      subtitle: bride?.profile?.subtitle || '',
      color: '#E91E63',
    },
  ]

  return (
    <div style={{ background: '#FFFFFF' }}>
      {people.map((person, i) => (
        <div key={i} className="border-b" style={{ borderColor: '#EFEFEF' }}>
          {/* Post header */}
          <div className="flex items-center gap-3 px-3 py-2.5">
            <CroppedImageDiv
              src={person.image}
              crop={person.imageSettings}
              className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0"
            />

            <div className="flex items-center gap-2">
              <span className="text-[13px] font-semibold" style={{ color: '#262626' }}>{person.name}</span>
              <span className="text-[11px] px-2 py-0.5 rounded-full font-medium" style={{ background: person.color === '#0095F6' ? '#E8F4FD' : '#FFF0F5', color: person.color }}>
                {person.role}
              </span>
            </div>
          </div>

          {/* Portrait photo(s) */}
          <ProfileCarousel images={person.images} imageSettings={person.imageSettings} />

          {/* Caption */}
          <div className="px-3 py-3">
            <div className="flex items-center gap-4 mb-2">
              <LikeHeart size={24} />
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#262626" strokeWidth="1.5">
                <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
              </svg>
            </div>
            {/* 제목(위계 높게) */}
            <p className="text-[14px] font-semibold mb-1" style={{ color: '#1A1A1A' }}>
              {person.subtitle || (person.role === '신랑' ? '신부가 소개하는 신랑 🤵' : '신랑이 소개하는 신부 👰')}
            </p>
            {/* 본문(보조) */}
            <p className="text-[13px] leading-[1.7] whitespace-pre-line" style={{ color: IG_SUB }}>
              {person.intro || (person.role === '신랑'
                ? '처음 만났을 때부터 따뜻한 미소가 인상적이었던 사람. 항상 제 이야기에 귀 기울여주고, 힘들 때 묵묵히 곁에 있어주는 든든한 사람입니다.'
                : '밝은 웃음소리가 참 예쁜 사람. 제가 지칠 때마다 힘이 되어주고, 작은 것에도 감사할 줄 아는 따뜻한 마음의 소유자입니다.')}
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}

// === 5-2. Love Story Tab (러브스토리) ===
function StoryCarousel({ images }: { images: string[] }) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const handleScroll = () => {
      const scrollLeft = el.scrollLeft
      const width = el.clientWidth
      const idx = Math.round(scrollLeft / width)
      setCurrentIndex(idx)
    }
    el.addEventListener('scroll', handleScroll, { passive: true })
    return () => el.removeEventListener('scroll', handleScroll)
  }, [])

  return (
    <div className="relative">
      <div
        ref={scrollRef}
        className="flex overflow-x-auto"
        style={{
          scrollSnapType: 'x mandatory',
          WebkitOverflowScrolling: 'touch',
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
        }}
      >
        <style>{`
          .story-carousel::-webkit-scrollbar { display: none; }
        `}</style>
        {images.map((img, idx) => (
          <div
            key={idx}
            className="w-full flex-shrink-0"
            style={{
              scrollSnapAlign: 'start',
              scrollSnapStop: 'always',
              aspectRatio: '4/5',
              background: '#FAFAFA',
              backgroundImage: `url(${img})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          />
        ))}
      </div>
      {images.length > 1 && (
        <>
          {/* 상단 카운터 */}
          <div
            className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-medium"
            style={{ background: 'rgba(0,0,0,0.6)', color: '#FFFFFF' }}
          >
            {currentIndex + 1}/{images.length}
          </div>
          {/* 하단 dots */}
          <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-[5px]">
            {images.map((_, idx) => (
              <div
                key={idx}
                className="rounded-full transition-all duration-200"
                style={{
                  width: idx === currentIndex ? 6 : 5,
                  height: idx === currentIndex ? 6 : 5,
                  background: idx === currentIndex ? '#3897F0' : 'rgba(255,255,255,0.6)',
                }}
              />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function LoveStoryTab({ content, profileImage, username }: { content: any; profileImage: string; username: string }) {
  const avatarSettings = content?.media?.profileAvatarSettings || null
  const stories = content?.content?.stories || []

  return (
    <div style={{ background: '#FFFFFF' }}>
      {stories.length > 0 ? (
        stories.map((story: any, i: number) => {
          // 레거시 호환: images 배열이 없으면 단일 image 사용
          const storyImages: string[] = (story.images && story.images.length > 0)
            ? story.images
            : (story.image ? [story.image] : [])

          return (
            <InstagramPost
              key={i}
              username={username}
              profileImage={profileImage}
              profileImageSettings={avatarSettings}
              caption={
                <div className="pb-3">
                  <p className="text-[13px] leading-[1.7] whitespace-pre-line" style={{ color: IG_SUB }}>
                    <span style={{ fontWeight: 800, color: '#1A1A1A' }}>{username}</span>{' '}
                    {story.caption || story.content || ''}
                  </p>
                </div>
              }
            >
              {storyImages.length > 0 ? (
                storyImages.length === 1 ? (
                  <div
                    className="w-full overflow-hidden"
                    style={{
                      aspectRatio: '4/5',
                      background: '#FAFAFA',
                      backgroundImage: `url(${storyImages[0]})`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    }}
                  />
                ) : (
                  <StoryCarousel images={storyImages} />
                )
              ) : (
                <div
                  className="w-full flex items-center justify-center"
                  style={{ aspectRatio: '4/5', background: '#FAFAFA' }}
                >
                  <p className="text-[14px]" style={{ color: IG_SUB }}>No photo</p>
                </div>
              )}
            </InstagramPost>
          )
        })
      ) : (
        <div className="py-16 text-center">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#DBDBDB" strokeWidth="1" className="mx-auto mb-4">
            <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
          </svg>
          <p className="text-[14px] font-medium mb-1" style={{ color: '#262626' }}>Our Love Story</p>
          <p className="text-[13px]" style={{ color: IG_SUB }}>아직 러브스토리가 작성되지 않았습니다.</p>
        </div>
      )}
    </div>
  )
}

// === 6. Photo Grid (3열 세로 사진 그리드, 탭 필터링) ===
function PhotoGrid({
  rooms,
  activeRoom,
  onPhotoClick,
  onHighlightClick,
  galleryPreviewCount = 3,
}: {
  rooms: Room[]
  activeRoom: number // -1 = all
  onPhotoClick: (roomIndex: number, localIdx: number) => void
  onHighlightClick: (index: number) => void
  galleryPreviewCount?: number
}) {
  // 각 룸별 펼침 상태 관리
  const [expandedRooms, setExpandedRooms] = useState<Set<number>>(new Set())

  const toggleExpand = useCallback((roomIdx: number) => {
    setExpandedRooms(prev => {
      const next = new Set(prev)
      if (next.has(roomIdx)) next.delete(roomIdx)
      else next.add(roomIdx)
      return next
    })
  }, [])

  // 특정 룸 탭 선택 시 펼침 상태 초기화
  useEffect(() => {
    if (activeRoom !== -1) setExpandedRooms(new Set())
  }, [activeRoom])

  // Filter rooms based on active tab
  const visibleRooms = activeRoom === -1 ? rooms : [rooms[activeRoom]].filter(Boolean)
  const visibleRoomIndices = activeRoom === -1 ? rooms.map((_, i) => i) : [activeRoom]

  return (
    <div style={{ background: '#FFFFFF' }}>
      {visibleRooms.map((room, vi) => {
        const roomIdx = visibleRoomIndices[vi]
        const allImages = room.images.map(extractImageUrl).filter(Boolean)
        if (allImages.length === 0) return null

        // In "All" mode, limit images per room unless expanded
        const isAllMode = activeRoom === -1
        const isExpanded = expandedRooms.has(roomIdx)
        const maxInAll = room.galleryPreviewCount || galleryPreviewCount
        const images = (isAllMode && !isExpanded) ? allImages.slice(0, maxInAll) : allImages
        const hasMore = isAllMode && allImages.length > maxInAll

        // Build rows of 3
        const rows: string[][] = []
        for (let i = 0; i < images.length; i += 3) {
          rows.push(images.slice(i, i + 3))
        }

        return (
          <div key={roomIdx}>
            {/* Room header — only show in "All" mode */}
            {isAllMode && (
              <div className="flex items-center px-4 py-2" style={{ background: '#FAFAFA' }}>
                <div className="flex-1 h-[0.5px]" style={{ background: '#DBDBDB' }} />
                <span className="ig-room-title px-3 text-[11px] font-medium tracking-wider" style={{ color: IG_SUB }}>
                  {room.title}
                </span>
                <div className="flex-1 h-[0.5px]" style={{ background: '#DBDBDB' }} />
              </div>
            )}

            {/* 3-col grid, portrait aspect */}
            <PhotoGridRows rows={rows} roomIdx={roomIdx} onPhotoClick={onPhotoClick} key={`grid-${roomIdx}-${activeRoom}-${isExpanded}`} />

            {/* 접기/펼치기 버튼 */}
            {hasMore && (
              <button
                onClick={() => toggleExpand(roomIdx)}
                className="w-full py-3 text-center text-[12px] font-medium flex items-center justify-center gap-1"
                style={{ color: '#262626', background: '#FAFAFA', borderBottom: '1px solid #EFEFEF' }}
              >
                {isExpanded ? (
                  <>
                    접기
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#262626" strokeWidth="2">
                      <polyline points="18 15 12 9 6 15" />
                    </svg>
                  </>
                ) : (
                  <>
                    사진 더보기 ({allImages.length - maxInAll}+)
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#262626" strokeWidth="2">
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </>
                )}
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}

function PhotoGridRows({
  rows,
  roomIdx,
  onPhotoClick,
}: {
  rows: string[][]
  roomIdx: number
  onPhotoClick: (roomIndex: number, localIdx: number) => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [revealedRows, setRevealedRows] = useState<Set<number>>(new Set())

  useEffect(() => {
    // Reset revealed rows when content changes
    setRevealedRows(new Set())
    const el = containerRef.current
    if (!el) return
    // Small delay for DOM to update
    const timer = setTimeout(() => {
      const rowEls = el.querySelectorAll('[data-row-idx]')
      const observers: IntersectionObserver[] = []
      rowEls.forEach((rowEl) => {
        const idx = Number(rowEl.getAttribute('data-row-idx'))
        const obs = new IntersectionObserver(
          ([entry]) => {
            if (entry.isIntersecting) {
              setRevealedRows(prev => new Set(prev).add(idx))
              obs.disconnect()
            }
          },
          { threshold: 0.1 }
        )
        obs.observe(rowEl)
        observers.push(obs)
      })
      return () => observers.forEach(obs => obs.disconnect())
    }, 50)
    return () => clearTimeout(timer)
  }, [rows.length, roomIdx])

  return (
    <div ref={containerRef} className="grid gap-[1px]" style={{ background: '#FFFFFF' }}>
      {rows.map((row, rowIdx) => {
        const baseIdx = rowIdx * 3
        const isVisible = revealedRows.has(rowIdx)
        return (
          <div
            key={rowIdx}
            data-row-idx={rowIdx}
            className="grid grid-cols-3 gap-[1px]"
            style={{
              opacity: isVisible ? 1 : 0,
              transform: isVisible ? 'translateY(0)' : 'translateY(12px)',
              transition: `all 0.4s ease-out ${rowIdx * 0.08}s`,
            }}
          >
            {row.map((img, colIdx) => (
              <button
                key={colIdx}
                className="relative overflow-hidden"
                style={{ background: '#FAFAFA', aspectRatio: '3/4' }}
                onClick={() => onPhotoClick(roomIdx, baseIdx + colIdx)}
              >
                <img src={img} alt="" loading="lazy" decoding="async" fetchPriority="low" className="w-full h-full object-cover" />
              </button>
            ))}
            {/* Fill empty cells */}
            {row.length < 3 && Array.from({ length: 3 - row.length }).map((_, i) => (
              <div key={`empty-${i}`} style={{ aspectRatio: '3/4', background: '#FAFAFA' }} />
            ))}
          </div>
        )
      })}
    </div>
  )
}

// === 7. Instagram Post Layout (재사용) ===
function InstagramPost({
  username,
  profileImage,
  profileImageSettings,
  children,
  likes,
  caption,
}: {
  username: string
  profileImage: string
  profileImageSettings?: { scale?: number; positionX?: number; positionY?: number } | null
  children: React.ReactNode
  likes?: number
  caption?: React.ReactNode
}) {
  const [liked, setLiked] = useState(false)

  return (
    <div className="border-t" style={{ borderColor: '#DBDBDB', background: '#FFFFFF' }}>
      {/* Post header */}
      <div className="flex items-center gap-3 px-3 py-2.5">
        <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0">
          <AvatarImage src={profileImage} settings={profileImageSettings} className="w-full h-full" />
        </div>
        <span className="text-[13px] font-semibold" style={{ color: '#262626' }}>{username}</span>
      </div>

      {/* Post content */}
      {children}

      {/* Action bar */}
      <div className="px-3 pt-3 pb-1">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-4">
            <button onClick={() => setLiked(!liked)}>
              {liked ? (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="#ED4956">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
              ) : (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#262626" strokeWidth="1.5">
                  <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
                </svg>
              )}
            </button>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#262626" strokeWidth="1.5">
              <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
            </svg>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#262626" strokeWidth="1.5">
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </div>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#262626" strokeWidth="1.5">
            <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" />
          </svg>
        </div>

        {/* 하트나 숫자를 누르면 +1 (저장 안 함 — 새로고침하면 원래 숫자) */}
        {likes !== undefined && (
          <button type="button" onClick={() => setLiked(!liked)} className="block text-[13px] font-semibold mb-1 tabular-nums" style={{ color: '#262626' }}>
            좋아요 {(likes + (liked ? 1 : 0)).toLocaleString()}개
          </button>
        )}

        {caption}
      </div>
    </div>
  )
}

// === 8. Wedding Info Post (미니 캘린더 + 장소 카드 캐러셀) ===
function WeddingInfoPost({
  content,
  invitation,
  profileImage,
  username,
}: {
  content: any
  invitation: any
  profileImage: string
  username: string
}) {
  const { ref, isRevealed } = useScrollReveal(0.1)
  const wedding = content?.wedding || {}
  const venue = wedding?.venue || {}
  const date = wedding?.date || invitation?.wedding_date || ''
  const time = wedding?.timeDisplay || wedding?.time || invitation?.wedding_time || ''
  const venueName = venue?.name || invitation?.venue_name || ''
  const venueHall = venue?.hall || ''
  const venueAddress = venue?.address || invitation?.venue_address || ''
  const directions = wedding?.directions || {}
  const showDate = wedding?.showDate !== false
  const showVenue = wedding?.showVenue !== false

  // Parse date
  const dateObj = useMemo(() => {
    if (!date) return null
    return parseDateOnly(date)
  }, [date])

  const formattedDate = useMemo(() => {
    if (!dateObj) return ''
    const y = dateObj.getFullYear()
    const m = dateObj.getMonth() + 1
    const day = dateObj.getDate()
    const dayOfWeek = ['일', '월', '화', '수', '목', '금', '토'][dateObj.getDay()]
    return `${y}년 ${m}월 ${day}일 ${dayOfWeek}요일`
  }, [dateObj])

  // Calendar grid data
  const calendarData = useMemo(() => {
    if (!dateObj) return null
    const year = dateObj.getFullYear()
    const month = dateObj.getMonth()
    const targetDay = dateObj.getDate()
    const firstDay = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
    return { year, month, monthName: monthNames[month], firstDay, daysInMonth, targetDay }
  }, [dateObj])

  const totalSlides = (showDate ? 1 : 0) + (showVenue ? 1 : 0)
  const { currentIndex: infoSlide, setCurrentIndex: setInfoSlide, style: infoSwipeStyle, handlers: infoHandlers, containerRef: infoContainerRef } = useSwipeCarousel(Math.max(1, totalSlides))
  const hasDirections = !!(directions?.car || directions?.publicTransport || directions?.train || directions?.expressBus)
  const avatarSettings = content?.media?.profileAvatarSettings || null

  return (
    <div ref={ref} style={{ opacity: isRevealed ? 1 : 0, transition: 'opacity 0.6s ease-out' }}>
      <InstagramPost
        username={username}
        profileImage={profileImage}
        profileImageSettings={avatarSettings}
        likes={128}
        caption={
          <div className="pb-3">
            <p className="text-[13px] mb-3" style={{ color: IG_SUB }}>
              <span style={{ fontWeight: 800, color: '#1A1A1A' }}>{username}</span>{' '}
              {content?.postCaptions?.weddingInfo || '우리의 특별한 날에 초대합니다 💌'}
            </p>

            {/* Compact info row */}
            {showDate && (
              <div className="flex items-center gap-2 text-[13px] mb-2" style={{ color: '#262626' }}>
                <span>📅 {formattedDate}</span>
                <span style={{ color: '#DBDBDB' }}>·</span>
                <span>🕐 {time}</span>
              </div>
            )}
            {showVenue && (
              <p className="text-[13px] mb-1" style={{ color: '#262626' }}>
                📍 {venueName}{venueHall ? ` ${venueHall}` : ''}
              </p>
            )}
            {showVenue && venueAddress && <p className="text-[11px] mb-3" style={{ color: IG_SUB }}>{venueAddress}</p>}

            {/* Directions — always expanded */}
            {showVenue && hasDirections && (
              <div className="mt-2">
                <p className="text-[12px] font-semibold mb-2" style={{ color: '#262626' }}>
                  오시는 길 안내
                </p>
                <div className="space-y-2 rounded-lg p-3" style={{ background: '#FAFAFA' }}>
                  {directions.car && (
                    <div className="flex gap-2">
                      <span className="text-[13px] flex-shrink-0">🚗</span>
                      <div>
                        <p className="text-[11px] font-semibold mb-0.5" style={{ color: '#262626' }}>자가용 / 주차</p>
                        <p className="text-[11px] leading-[1.6] whitespace-pre-line" style={{ color: IG_SUB }}>{directions.car}</p>
                      </div>
                    </div>
                  )}
                  {directions.publicTransport && (
                    <div className="flex gap-2">
                      <span className="text-[13px] flex-shrink-0">🚌</span>
                      <div>
                        <p className="text-[11px] font-semibold mb-0.5" style={{ color: '#262626' }}>버스 / 지하철</p>
                        <p className="text-[11px] leading-[1.6] whitespace-pre-line" style={{ color: IG_SUB }}>{directions.publicTransport}</p>
                      </div>
                    </div>
                  )}
                  {directions.train && (
                    <div className="flex gap-2">
                      <span className="text-[13px] flex-shrink-0">🚆</span>
                      <div>
                        <p className="text-[11px] font-semibold mb-0.5" style={{ color: '#262626' }}>기차 (KTX/SRT)</p>
                        <p className="text-[11px] leading-[1.6] whitespace-pre-line" style={{ color: IG_SUB }}>{directions.train}</p>
                      </div>
                    </div>
                  )}
                  {directions.expressBus && (
                    <div className="flex gap-2">
                      <span className="text-[13px] flex-shrink-0">🚍</span>
                      <div>
                        <p className="text-[11px] font-semibold mb-0.5" style={{ color: '#262626' }}>고속버스</p>
                        <p className="text-[11px] leading-[1.6] whitespace-pre-line" style={{ color: IG_SUB }}>{directions.expressBus}</p>
                      </div>
                    </div>
                  )}
                  {/* Multi extra items */}
                  {(directions as any)?.extraItems?.length > 0 ? (
                    (directions as any).extraItems
                      .filter((item: { enabled: boolean; text: string }) => item.enabled && item.text)
                      .map((item: { id: string; emoji?: string; title: string; text: string }) => (
                        <div key={item.id} className="flex gap-2">
                          <span className="text-[13px] flex-shrink-0">{item.emoji || '📌'}</span>
                          <div>
                            <p className="text-[11px] font-semibold mb-0.5" style={{ color: '#262626' }}>{item.title}</p>
                            <p className="text-[11px] leading-[1.6] whitespace-pre-line" style={{ color: IG_SUB }}>{item.text}</p>
                          </div>
                        </div>
                      ))
                  ) : (
                    /* Legacy single extra info backward compat */
                    (directions as any)?.extraInfoEnabled && (directions as any)?.extraInfoText && (
                      <div className="flex gap-2">
                        <span className="text-[13px] flex-shrink-0">📌</span>
                        <div>
                          <p className="text-[11px] font-semibold mb-0.5" style={{ color: '#262626' }}>{(directions as any)?.extraInfoTitle || '추가 안내사항'}</p>
                          <p className="text-[11px] leading-[1.6] whitespace-pre-line" style={{ color: IG_SUB }}>{(directions as any)?.extraInfoText}</p>
                        </div>
                      </div>
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        }
      >
        {/* Carousel: Calendar + Venue Card */}
        <div className="relative">
          <div ref={infoContainerRef} className="overflow-hidden" {...infoHandlers}>
            <div
              className="flex"
              style={infoSwipeStyle}
            >
              {/* Slide 1: Mini Calendar */}
              {showDate && (
              <div className="w-full flex-shrink-0 aspect-square flex items-center justify-center" style={{ background: '#FAFAFA' }}>
                {calendarData && (
                  <div className="w-[280px] text-center">
                    {/* Month & Year */}
                    <p className="text-[11px] tracking-[0.3em] uppercase mb-1" style={{ color: IG_SUB }}>
                      {calendarData.monthName}
                    </p>
                    <p className="text-[64px] font-extralight leading-none mb-1" style={{ color: '#262626' }}>
                      {calendarData.targetDay}
                    </p>
                    <p className="text-[13px] mb-6" style={{ color: IG_SUB }}>
                      {['일', '월', '화', '수', '목', '금', '토'][dateObj!.getDay()]}요일 {time}
                    </p>

                    {/* Mini calendar grid */}
                    <div className="grid grid-cols-7 gap-y-1 text-[10px] mx-auto" style={{ maxWidth: 220 }}>
                      {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                        <div key={i} className="py-1 font-medium" style={{ color: i === 0 ? '#E5484D' : i === 6 ? '#0095F6' : '#DBDBDB' }}>{d}</div>
                      ))}
                      {/* Empty cells before first day */}
                      {Array.from({ length: calendarData.firstDay }).map((_, i) => (
                        <div key={`e-${i}`} />
                      ))}
                      {/* Days — 일요일 빨강, 토요일 파랑 */}
                      {Array.from({ length: calendarData.daysInMonth }).map((_, i) => {
                        const day = i + 1
                        const isTarget = day === calendarData.targetDay
                        const dow = (calendarData.firstDay + i) % 7 // 0=일 … 6=토
                        const dowColor = dow === 0 ? '#E5484D' : dow === 6 ? '#0095F6' : IG_SUB
                        return (
                          <div
                            key={day}
                            className="py-1 rounded-full flex items-center justify-center mx-auto"
                            style={{
                              width: isTarget ? 26 : 'auto',
                              height: isTarget ? 26 : 'auto',
                              background: isTarget ? '#262626' : 'transparent',
                              color: isTarget ? '#FFFFFF' : dowColor,
                              fontWeight: isTarget ? 600 : 400,
                              fontSize: isTarget ? 11 : 10,
                            }}
                          >
                            {day}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
              )}

              {/* Slide 2: Venue Card with Map Link */}
              {showVenue && (
              <div className="w-full flex-shrink-0 aspect-square flex flex-col items-center justify-center" style={{ background: '#FAFAFA' }}>
                <div className="w-[300px] text-center">
                  {/* Location pin with gradient circle */}
                  <div className="w-14 h-14 rounded-full mx-auto mb-4 flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #E8F4FD, #F3E8FF)' }}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#262626" strokeWidth="1.5">
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                  </div>
                  <p className="text-[18px] font-medium mb-0.5" style={{ color: '#262626' }}>{venueName}</p>
                  {venueHall && <p className="text-[13px] mb-1.5" style={{ color: IG_SUB }}>{venueHall}</p>}
                  <div className="w-8 h-[0.5px] mx-auto my-3" style={{ background: '#DBDBDB' }} />
                  {venueAddress && <p className="text-[11px] leading-[1.6] mb-2" style={{ color: IG_SUB }}>{venueAddress}</p>}
                  {showDate && <p className="text-[11px]" style={{ color: IG_SUB }}>{formattedDate} {time}</p>}

                  {/* Map buttons on venue card */}
                  {venueAddress && (
                    <div className="flex gap-2 mt-4 px-4">
                      <a
                        href={`https://map.kakao.com/?q=${encodeURIComponent(venueAddress || venueName)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 py-2 rounded-lg text-[11px] font-semibold text-center flex items-center justify-center gap-1"
                        style={{ background: '#FFF8E1', color: '#F9A825' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#F9A825" strokeWidth="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" /><circle cx="12" cy="10" r="3" /></svg>
                        카카오맵
                      </a>
                      <a
                        href={`https://map.naver.com/v5/search/${encodeURIComponent(venueAddress || venueName)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 py-2 rounded-lg text-[11px] font-semibold text-center flex items-center justify-center gap-1"
                        style={{ background: '#E8F4FD', color: '#0095F6' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#0095F6" strokeWidth="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" /><circle cx="12" cy="10" r="3" /></svg>
                        네이버맵
                      </a>
                      <a
                        href={`tmap://search?name=${encodeURIComponent(venueName || venueAddress)}`}
                        className="flex-1 py-2 rounded-lg text-[11px] font-semibold text-center flex items-center justify-center gap-1"
                        style={{ background: '#F0F7FF', color: '#4285F4' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#4285F4" strokeWidth="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" /><circle cx="12" cy="10" r="3" /></svg>
                        티맵
                      </a>
                    </div>
                  )}
                </div>
              </div>
              )}
            </div>
          </div>

          {/* Nav arrows */}
          {infoSlide > 0 && (
            <button
              onClick={() => setInfoSlide(infoSlide - 1)}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 shadow flex items-center justify-center"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#262626" strokeWidth="2"><polyline points="15 18 9 12 15 6" /></svg>
            </button>
          )}
          {infoSlide < totalSlides - 1 && (
            <button
              onClick={() => setInfoSlide(infoSlide + 1)}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 shadow flex items-center justify-center"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#262626" strokeWidth="2"><polyline points="9 18 15 12 9 6" /></svg>
            </button>
          )}

          {/* Dots */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
            {Array.from({ length: totalSlides }).map((_, i) => (
              <div
                key={i}
                className="rounded-full transition-all duration-200"
                style={{
                  width: i === infoSlide ? 6 : 5,
                  height: i === infoSlide ? 6 : 5,
                  background: i === infoSlide ? '#0095F6' : '#DBDBDB',
                }}
              />
            ))}
          </div>
        </div>
      </InstagramPost>
    </div>
  )
}

// === 9. Guidance Post (안내사항 포스트) ===
function GuidancePost({
  content,
  profileImage,
  username,
}: {
  content: any
  profileImage: string
  username: string
}) {
  const info = content?.content?.info
  if (!info) return null

  type GuideItem = { title: string; text: string; icon: string; buttonText?: string; url?: string }
  // 항목 키 → 카드 (꺼진 항목은 null)
  const byKey: Record<string, GuideItem | null> = {
    dressCode: info.dressCode?.enabled ? { title: info.dressCode.title || '드레스코드', text: info.dressCode.content, icon: '👔' } : null,
    photoShare: info.photoShare?.enabled ? { title: info.photoShare.title || '사진 공유', text: info.photoShare.content, icon: '📸', buttonText: info.photoShare.buttonText, url: info.photoShare.url } : null,
    photoBooth: info.photoBooth?.enabled ? { title: info.photoBooth.title || '포토부스', text: info.photoBooth.content, icon: '📷' } : null,
    flowerChild: info.flowerChild?.enabled ? { title: info.flowerChild.title || '화동', text: info.flowerChild.content, icon: '🌸' } : null,
    flowerGift: info.flowerGift?.enabled ? { title: info.flowerGift.title || '꽃 답례품', text: info.flowerGift.content, icon: '💐' } : null,
    wreath: info.wreath?.enabled ? { title: info.wreath.title || '화환', text: info.wreath.content, icon: '🎀' } : null,
    shuttle: info.shuttle?.enabled ? { title: info.shuttle.title || '셔틀버스', text: info.shuttle.content, icon: '🚌' } : null,
    reception: info.reception?.enabled ? { title: info.reception.title || '피로연', text: info.reception.content, icon: '🍽️' } : null,
  }
  const baseKeys = Object.keys(byKey)
  const customIds: string[] = []
  if (info.customItems && Array.isArray(info.customItems)) {
    info.customItems.forEach((item: any, i: number) => {
      const id = item.id || `custom-index-${i}`
      customIds.push(id)
      byKey[id] = item.enabled ? { title: item.title, text: item.content, icon: item.emoji || '📋' } : null
    })
  }
  // 순서 — 에디터에서 정한 itemOrder 먼저, 나머지는 기본 순서(기본 항목 → 직접 추가한 항목). itemOrder 가 없으면 기존과 같음
  const all = [...baseKeys, ...customIds]
  const saved: string[] = Array.isArray(info.itemOrder) ? info.itemOrder.filter((k: string) => all.includes(k)) : []
  const order = [...saved, ...all.filter((k) => !saved.includes(k))]
  const items = order.map((k) => byKey[k]).filter((x): x is GuideItem => !!x)

  const pastelBgs = ['#F0F7FF', '#FFF5F5', '#F5FFF0', '#FFF8E1', '#F3F0FF', '#FFF0F7', '#F0FFFA', '#FFFBF0']
  const { currentIndex: activeSlide, setCurrentIndex: setActiveSlide, style: guidanceSwipeStyle, handlers: guidanceHandlers, containerRef: guidanceContainerRef } = useSwipeCarousel(items.length || 1)
  // 사진 공유 화면에서 돌아온 경우 — 넘겨 두었던 사진 공유 카드 그대로
  const shareSlide = items.findIndex((it) => isOwnShareUrl(it.url))
  useEffect(() => {
    if (shareSlide > 0 && isReturningFromShare()) setActiveSlide(shareSlide)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const avatarSettings = content?.media?.profileAvatarSettings || null

  if (items.length === 0) return null

  return (
    <InstagramPost
      username={username}
      profileImage={profileImage}
      profileImageSettings={avatarSettings}
      caption={
        <div className="pb-3">
          <p className="text-[13px]" style={{ color: IG_SUB }}>
            <span style={{ fontWeight: 800, color: '#1A1A1A' }}>{username}</span>{' '}
            {content?.postCaptions?.guidance || '결혼식 안내사항을 알려드립니다 ✨'}
          </p>
        </div>
      }
    >
      {/* Carousel of guidance items */}
      <div className="relative">
        <div ref={guidanceContainerRef} className="overflow-hidden" {...guidanceHandlers}>
          <div
            className="flex"
            style={guidanceSwipeStyle}
          >
            {items.map((item, i) => (
              <div
                key={i}
                className="w-full flex-shrink-0 aspect-square flex items-center justify-center px-10"
                style={{ background: pastelBgs[i % pastelBgs.length] }}
              >
                <div className="text-center">
                  <div className="w-16 h-16 rounded-full mx-auto mb-5 flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.7)' }}>
                    <span className="text-[32px]">{item.icon}</span>
                  </div>
                  <h4 className="text-[17px] font-semibold mb-3" style={{ color: '#262626' }}>{item.title}</h4>
                  <p className="text-[13px] leading-[1.8] whitespace-pre-line" style={{ color: '#666666' }}>{item.text}</p>
                  {item.buttonText && item.url && (
                    <a
                      href={item.url}
                      // 우리 사진 공유 화면은 같은 창에서 — '청첩장 보기'로 보던 자리에 돌아옴. 바깥 주소는 새 창
                      {...(isOwnShareUrl(item.url) ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
                      className="inline-block mt-5 px-6 py-2.5 rounded-full text-[13px] font-semibold text-white"
                      style={{ background: '#0095F6' }}
                    >
                      {item.buttonText}
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Nav arrows */}
        {items.length > 1 && activeSlide > 0 && (
          <button
            onClick={() => setActiveSlide(activeSlide - 1)}
            className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 shadow flex items-center justify-center"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#262626" strokeWidth="2">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
        )}
        {items.length > 1 && activeSlide < items.length - 1 && (
          <button
            onClick={() => setActiveSlide(activeSlide + 1)}
            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 shadow flex items-center justify-center"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#262626" strokeWidth="2">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        )}

        {/* Dots */}
        {items.length > 1 && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1">
            {items.map((_, i) => (
              <div
                key={i}
                className="rounded-full transition-all duration-200"
                style={{
                  width: i === activeSlide ? 6 : 4,
                  height: i === activeSlide ? 6 : 4,
                  background: i === activeSlide ? '#0095F6' : '#DBDBDB',
                }}
              />
            ))}
          </div>
        )}
      </div>
    </InstagramPost>
  )
}

// === 10. Guestbook Section (Instagram 댓글 스타일) ===
function GuestbookSection({
  invitationId,
  isSample,
  guestbookQuestions,
  sectionRef,
  sampleMessages,
}: {
  invitationId: string
  isSample: boolean
  guestbookQuestions: string[]
  sectionRef: React.RefObject<HTMLDivElement | null>
  sampleMessages?: GuestbookMessage[]
}) {
  const [messages, setMessages] = useState<GuestbookMessage[]>([])
  const [guestName, setGuestName] = useState('')
  const [guestPassword, setGuestPassword] = useState('')
  const [guestMessage, setGuestMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showAll, setShowAll] = useState(false)
  // Start at 0 so SSR and first client render match (avoids hydration mismatch),
  // then pick a random question after mount.
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)

  useEffect(() => {
    if (guestbookQuestions.length > 1) {
      setCurrentQuestionIndex(Math.floor(Math.random() * guestbookQuestions.length))
    }
  }, [guestbookQuestions.length])

  // Fetch guestbook messages (or use sample)
  useEffect(() => {
    if (isSample) {
      if (sampleMessages && sampleMessages.length > 0) {
        setMessages(sampleMessages)
      }
      return
    }
    const fetchMessages = async () => {
      try {
        const res = await fetch(`/api/guestbook?invitationId=${invitationId}`)
        if (res.ok) {
          const data: { data?: GuestbookMessage[] } = await res.json()
          setMessages(data.data || [])
        }
      } catch (error) {
        console.error('Failed to fetch guestbook messages:', error)
      }
    }
    fetchMessages()
  }, [invitationId, isSample, sampleMessages])

  // 이름 없이 게시를 누르면 이름 칸으로 보내고 빨갛게 알려 줌
  const nameRef = useRef<HTMLInputElement>(null)
  // 댓글을 올리고 비우면 늘어났던 칸 높이도 처음대로
  const msgRef = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { if (!guestMessage && msgRef.current) msgRef.current.style.height = '' }, [guestMessage])
  const [nameMissing, setNameMissing] = useState(false)
  const needName = !!guestMessage.trim() && !guestName.trim()
  const trySubmit = () => {
    if (!guestMessage.trim() || isSubmitting) return
    if (!guestName.trim()) { setNameMissing(true); nameRef.current?.focus(); return }
    handleSubmit()
  }
  const handleSubmit = async () => {
    if (!guestName.trim() || !guestMessage.trim() || isSubmitting) return
    setIsSubmitting(true)
    try {
      const res = await fetch('/api/guestbook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invitationId,
          guestName: guestName.trim(),
          message: guestMessage.trim(),
          question: guestbookQuestions[currentQuestionIndex] || null,
          password: guestPassword || undefined,
        }),
      })
      if (res.ok) {
        const data: { data?: GuestbookMessage } = await res.json()
        saveKeyFromResponse(invitationId, data)
        if (data.data) setMessages((prev) => [data.data!, ...prev])
        setGuestName('')
        setGuestPassword('')
        setGuestMessage('')
        alert('방명록이 등록되었습니다!')
      }
    } catch (err) {
      console.error('Failed to post guestbook:', err)
    } finally {
      setIsSubmitting(false)
    }
  }

  const displayMessages = showAll ? messages : messages.slice(0, 4)

  return (
    <div
      ref={sectionRef}
      className="border-t px-4 py-5"
      style={{ borderColor: '#DBDBDB', background: '#FFFFFF' }}
    >
      {/* Title */}
      <p className="text-[14px] font-semibold mb-3" style={{ color: '#262626' }}>
        방명록
      </p>

      {/* Question */}
      {guestbookQuestions.length > 0 && (
        <div className="mb-4">
          <p className="text-[13px] mb-2" style={{ color: '#262626' }}>
            {guestbookQuestions[currentQuestionIndex] || '축하 메시지를 남겨주세요'}
          </p>
          {guestbookQuestions.length > 1 && (
            <button
              onClick={() => setCurrentQuestionIndex((prev) => (prev + 1) % guestbookQuestions.length)}
              className="text-[11px]"
              style={{ color: '#0095F6' }}
            >
              다른 질문 보기
            </button>
          )}
        </div>
      )}

      {/* Show all link */}
      {messages.length > 4 && !showAll && (
        <button
          onClick={() => setShowAll(true)}
          className="text-[13px] mb-3 block"
          style={{ color: IG_SUB }}
        >
          댓글 {messages.length}개 모두 보기
        </button>
      )}

      {/* Messages */}
      <div className="space-y-3 mb-4">
        {displayMessages.map((msg) => (
          <div key={msg.id} className="flex gap-2.5">
            {/* Avatar */}
            <div className="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-[11px] font-medium text-white" style={{ background: '#DBDBDB' }}>
              {msg.guest_name.charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[13px]" style={{ color: '#262626' }}>
                <span style={{ fontWeight: 800, color: '#1A1A1A' }}>{msg.guest_name}</span>{' '}
                <span style={{ fontWeight: 400, color: IG_SUB }}>{msg.message}</span>
              </p>
              <p className="text-[11px] mt-0.5" style={{ color: IG_SUB }}>
                {timeAgo(msg.created_at)}
              </p>
              <GuestbookOwnActions
                invitationId={isSample ? null : invitationId}
                message={msg}
                onUpdated={(id, text) => setMessages(prev => prev.map(m => m.id === id ? { ...m, message: text } : m))}
                onDeleted={(id) => setMessages(prev => prev.filter(m => m.id !== id))}
                style={{ fontSize: '11px', marginTop: '2px', color: IG_SUB }}
              />
            </div>
          </div>
        ))}

        {messages.length === 0 && (
          <p className="text-[13px] py-4 text-center" style={{ color: IG_SUB }}>
            아직 댓글이 없습니다. 첫 번째로 축하 메시지를 남겨보세요!
          </p>
        )}
      </div>

      {/* Input area — SNS 댓글처럼: 여러 줄 댓글 칸(오른쪽 아래 보내기) · 그 아래 이름 · 비밀번호를 보조 정보처럼 한 줄에 */}
      <div className="border-t pt-3 flex flex-col gap-2" style={{ borderColor: '#DBDBDB' }}>
        <div className="relative">
          <textarea
            ref={msgRef}
            value={guestMessage}
            onChange={(e) => {
              setGuestMessage(e.target.value)
              // 쓰는 만큼 늘어남 (최대 5줄쯤, 그 뒤로는 칸 안에서 스크롤)
              const el = e.target; el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 120)}px`
            }}
            onFocus={e => setTimeout(() => e.target.scrollIntoView({ behavior: 'smooth', block: 'center' }), 300)}
            placeholder="축하 메시지를 남겨 주세요"
            rows={2}
            className="block w-full resize-none text-[13px] leading-[1.5] outline-none"
            style={{ minHeight: 60, padding: '9px 46px 9px 12px', background: '#FAFAFA', border: '1px solid #DBDBDB', borderRadius: 8, color: '#262626' }}
          />
          <button
            onClick={trySubmit}
            disabled={isSubmitting || !guestMessage.trim() || !guestName.trim() || (guestPassword.length > 0 && guestPassword.length < 4)}
            aria-label="게시"
            className="absolute right-2 bottom-2 w-8 h-8 rounded-full flex items-center justify-center disabled:opacity-25 transition-opacity"
            style={{ background: '#1A1A1A' }}
          >
            {/* 보내기 — 위쪽 화살표 */}
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5" /><path d="m5 12 7-7 7 7" /></svg>
          </button>
        </div>
        <div className="flex items-start gap-2">
          <div className="flex-1 min-w-0">
            <input
              ref={nameRef}
              type="text"
              value={guestName}
              onChange={(e) => { setGuestName(e.target.value); if (e.target.value.trim()) setNameMissing(false) }}
              onFocus={e => setTimeout(() => e.target.scrollIntoView({ behavior: 'smooth', block: 'center' }), 300)}
              placeholder="이름"
              className="block w-full h-9 px-2.5 text-[12px] outline-none"
              style={{ background: '#FFFFFF', border: `1px solid ${nameMissing ? '#ED4956' : needName ? '#0095F6' : '#EFEFEF'}`, borderRadius: 6, color: '#262626' }}
            />
            {(nameMissing || needName) && (
              <p className="text-[11px] mt-1 px-0.5" style={{ color: nameMissing ? '#ED4956' : '#0095F6' }}>
                이름을 입력해주세요.
              </p>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <GuestbookPasswordField
              value={guestPassword}
              onChange={setGuestPassword}
              placeholder="비밀번호 4자리"
              hideNote
              className="block w-full h-9 px-2.5 text-[12px] outline-none"
              style={{ background: '#FFFFFF', border: '1px solid #EFEFEF', borderRadius: 6, color: '#262626' }}
            />
          </div>
        </div>
        <p className="text-[11px] -mt-1 px-0.5" style={{ color: guestPassword.length > 0 && guestPassword.length < 4 ? '#ED4956' : '#8E8E8E' }}>
          {guestPassword.length > 0 && guestPassword.length < 4 ? '숫자 4자리로 입력해 주세요' : '비밀번호를 설정하면 댓글을 수정하거나 삭제할 수 있어요.'}
        </p>
      </div>
    </div>
  )
}

// === 10-1. YouTube Video Post (영상) ===
function VideoPost({
  content,
  profileImage,
  username,
  onPlay,
  onStop,
}: {
  content: any
  profileImage: string
  username: string
  onPlay?: () => void
  onStop?: () => void
}) {
  const youtube = content?.youtube
  if (!youtube?.enabled || !youtube?.url) return null

  const match = youtube.url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|youtube\.com\/live\/)([a-zA-Z0-9_-]+)/)
  const videoId = match?.[1]
  if (!videoId) return null
  const avatarSettings = content?.media?.profileAvatarSettings || null

  return (
    <div className="border-b" style={{ borderColor: '#EFEFEF', background: '#FFFFFF' }}>
      {/* Post header */}
      <div className="flex items-center gap-3 px-3 py-2.5">
        <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0">
          <AvatarImage src={profileImage} settings={avatarSettings} className="w-full h-full" />
        </div>
        <span className="text-[13px] font-semibold" style={{ color: '#262626' }}>{username}</span>
      </div>

      {/* Video embed */}
      <YouTubeLite videoId={videoId} onPlay={onPlay} onStop={onStop} />

      {/* Caption */}
      {youtube.title && (
        <div className="px-3 py-3">
          <p className="text-[13px]" style={{ color: IG_SUB }}>
            <span style={{ fontWeight: 800, color: '#1A1A1A' }}>{username}</span>{' '}
            {youtube.title}
          </p>
        </div>
      )}
    </div>
  )
}

// === 11. Account Post (계좌번호 안내) ===
function AccountPost({
  content,
  profileImage,
  username,
}: {
  content: any
  profileImage: string
  username: string
}) {
  const groom = content?.groom
  const bride = content?.bride

  const groomAccounts: { name: string; bank: string; account: string; holder: string; role: string }[] = []
  const brideAccounts: { name: string; bank: string; account: string; holder: string; role: string }[] = []

  if (groom?.bank?.enabled) groomAccounts.push({ name: groom.name, bank: groom.bank.bank, account: groom.bank.account, holder: groom.bank.holder, role: '신랑' })
  if (groom?.father?.bank?.enabled) groomAccounts.push({ name: groom.father.name, bank: groom.father.bank.bank, account: groom.father.bank.account, holder: groom.father.bank.holder, role: '아버지' })
  if (groom?.mother?.bank?.enabled) groomAccounts.push({ name: groom.mother.name, bank: groom.mother.bank.bank, account: groom.mother.bank.account, holder: groom.mother.bank.holder, role: '어머니' })

  if (bride?.bank?.enabled) brideAccounts.push({ name: bride.name, bank: bride.bank.bank, account: bride.bank.account, holder: bride.bank.holder, role: '신부' })
  if (bride?.father?.bank?.enabled) brideAccounts.push({ name: bride.father.name, bank: bride.father.bank.bank, account: bride.father.bank.account, holder: bride.father.bank.holder, role: '아버지' })
  if (bride?.mother?.bank?.enabled) brideAccounts.push({ name: bride.mother.name, bank: bride.mother.bank.bank, account: bride.mother.bank.account, holder: bride.mother.bank.holder, role: '어머니' })

  if (groomAccounts.length === 0 && brideAccounts.length === 0) return null

  const copyToClipboard = (text: string) => {
    const cleaned = text.replace(/[^0-9]/g, '')
    navigator.clipboard.writeText(cleaned).then(() => {
      alert('계좌번호가 복사되었습니다.')
    }).catch(() => {
      const ta = document.createElement('textarea')
      ta.value = cleaned
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      alert('계좌번호가 복사되었습니다.')
    })
  }

  const [openSection, setOpenSection] = useState<'groom' | 'bride' | null>(null)

  const toggleSection = (section: 'groom' | 'bride') => {
    setOpenSection(openSection === section ? null : section)
  }

  const renderAccountCards = (accounts: typeof groomAccounts, side: 'groom' | 'bride') => (
    <div
      className="overflow-hidden transition-all duration-300"
      style={{
        maxHeight: openSection === side ? `${accounts.length * 100}px` : '0px',
        opacity: openSection === side ? 1 : 0,
      }}
    >
      <div className="pt-3 space-y-2.5">
        {accounts.map((acc, i) => (
          <div
            key={i}
            className="rounded-xl p-3.5"
            style={{ background: '#FFFFFF', border: '1px solid #EFEFEF' }}
          >
            <div className="flex items-center justify-between">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-[11px] px-2 py-0.5 rounded-full font-medium"
                    style={{ background: side === 'groom' ? '#E8F4FD' : '#FFF0F5', color: side === 'groom' ? '#0095F6' : '#E91E63' }}>
                    {acc.role}
                  </span>
                  {(acc.holder || acc.name) && <span className="text-[12px]" style={{ color: IG_SUB }}>{acc.holder || acc.name}</span>}
                </div>
                <p className="text-[13px] font-medium tracking-wide" style={{ color: '#262626' }}>{acc.bank} {acc.account}</p>
              </div>
              <button
                onClick={() => copyToClipboard(acc.account)}
                className="px-3 py-1.5 rounded-lg text-[11px] font-semibold"
                style={{ background: '#EFEFEF', color: '#262626' }}
              >
                복사
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )

  const avatarSettings = content?.media?.profileAvatarSettings || null

  return (
    <InstagramPost
      username={username}
      profileImage={profileImage}
      profileImageSettings={avatarSettings}
      caption={
        <div className="pb-3">
          <p className="text-[13px]" style={{ color: IG_SUB }}>
            <span style={{ fontWeight: 800, color: '#1A1A1A' }}>{username}</span>{' '}
            {content?.postCaptions?.account || '전해주시는 축하와 응원, 오래도록 기억하겠습니다. 💛'}
          </p>
        </div>
      }
    >
      <div className="w-full" style={{ background: '#FAFAFA' }}>
        {/* Header area */}
        <div className="pt-10 pb-6 text-center px-8">
          <div className="w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #FFF8E1, #FFE0B2)' }}>
            <span className="text-[28px]">💌</span>
          </div>
          <p className="text-[18px] font-medium mb-3" style={{ color: '#262626' }}>마음 전하실 곳</p>
          <p className="text-[13px] leading-[1.8]" style={{ color: IG_SUB }}>
            멀리서도 함께해주시는 마음에 감사드립니다.
          </p>
        </div>

        {/* Accordion: 신랑측 */}
        <div className="px-6 pb-2">
          {groomAccounts.length > 0 && (
            <div className="mb-3">
              <button
                onClick={() => toggleSection('groom')}
                className="w-full flex items-center justify-between py-3 px-4 rounded-xl transition-colors"
                style={{
                  background: openSection === 'groom' ? '#262626' : '#FFFFFF',
                  border: '1px solid #EFEFEF',
                }}
              >
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#0095F6' }} />
                  <span className="text-[13px] font-semibold" style={{ color: openSection === 'groom' ? '#FFFFFF' : '#262626' }}>
                    신랑측
                  </span>
                </div>
                <svg
                  width="16" height="16" viewBox="0 0 24 24" fill="none"
                  stroke={openSection === 'groom' ? '#FFFFFF' : '#6E6E6E'} strokeWidth="2"
                  style={{ transform: openSection === 'groom' ? 'rotate(180deg)' : 'rotate(0)', transition: 'transform 0.3s' }}
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>
              {renderAccountCards(groomAccounts, 'groom')}
            </div>
          )}

          {/* Accordion: 신부측 */}
          {brideAccounts.length > 0 && (
            <div className="mb-3">
              <button
                onClick={() => toggleSection('bride')}
                className="w-full flex items-center justify-between py-3 px-4 rounded-xl transition-colors"
                style={{
                  background: openSection === 'bride' ? '#262626' : '#FFFFFF',
                  border: '1px solid #EFEFEF',
                }}
              >
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#E91E63' }} />
                  <span className="text-[13px] font-semibold" style={{ color: openSection === 'bride' ? '#FFFFFF' : '#262626' }}>
                    신부측
                  </span>
                </div>
                <svg
                  width="16" height="16" viewBox="0 0 24 24" fill="none"
                  stroke={openSection === 'bride' ? '#FFFFFF' : '#6E6E6E'} strokeWidth="2"
                  style={{ transform: openSection === 'bride' ? 'rotate(180deg)' : 'rotate(0)', transition: 'transform 0.3s' }}
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>
              {renderAccountCards(brideAccounts, 'bride')}
            </div>
          )}
        </div>

        <div className="pb-6" />
      </div>
    </InstagramPost>
  )
}

// === 12. RSVP DM Modal (Instagram DM 스타일) ===
function RsvpDmModal({
  isOpen,
  onClose,
  username,
  profileImage,
  invitationId,
  allowGuestCount,
  rsvpMealOption,
  rsvpShuttleOption,
  rsvpAfterPartyOption,
  rsvpOptionTitles,
  rsvpNotice,
  rsvpPhoneOption,
  rsvpSideDetail,
  rsvpSideDetailOptions,
  rsvpMessagePlaceholder,
  isSample,
  isPreview,
}: {
  isOpen: boolean
  onClose: () => void
  username: string
  profileImage: string
  invitationId: string
  allowGuestCount?: boolean
  rsvpMealOption?: boolean
  rsvpShuttleOption?: boolean
  rsvpAfterPartyOption?: boolean
  rsvpOptionTitles?: { meal?: string; shuttle?: string; afterParty?: string }
  rsvpNotice?: string
  rsvpPhoneOption?: boolean
  rsvpSideDetail?: boolean
  rsvpSideDetailOptions?: { groomSelf?: boolean; groomFather?: boolean; groomMother?: boolean; brideSelf?: boolean; brideFather?: boolean; brideMother?: boolean }
  rsvpMessagePlaceholder?: string
  isSample?: boolean
  isPreview?: boolean
}) {
  const [step, setStep] = useState(0) // 0: form, 1: success
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [side, setSide] = useState<'groom' | 'bride' | null>(null)
  const [sideDetail, setSideDetail] = useState<'' | 'self' | 'father' | 'mother'>('')
  const [attendance, setAttendance] = useState<'attending' | 'not_attending' | 'pending' | null>(null)
  const [guestCount, setGuestCount] = useState(1)
  const [message, setMessage] = useState('')
  const [mealAttendance, setMealAttendance] = useState<'' | 'yes' | 'no'>('')
  const [shuttleBus, setShuttleBus] = useState<'' | 'yes' | 'no'>('')
  const [afterParty, setAfterParty] = useState<'' | 'yes' | 'no'>('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async () => {
    setError(null)
    if (!name.trim()) { setError('이름을 입력해 주세요.'); return }
    if (!attendance) { setError('참석 여부를 선택해 주세요.'); return }

    if (isSample) {
      setStep(1)
      return
    }

    setIsSubmitting(true)
    try {
      const res = await fetch('/api/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invitationId,
          guestName: name.trim(),
          guestPhone: phone.trim() || undefined,
          attendance,
          guestCount: attendance === 'attending' ? guestCount : 0,
          message: message.trim() || undefined,
          side: side || undefined,
          sideDetail: sideDetail || undefined,
          mealAttendance: attendance === 'attending' && mealAttendance ? mealAttendance : undefined,
          shuttleBus: attendance === 'attending' && shuttleBus ? shuttleBus : undefined,
          afterParty: attendance === 'attending' && afterParty ? afterParty : undefined,
        }),
      })
      if (!res.ok) {
        const data = await res.json() as { error?: string }
        throw new Error(data.error || '전송에 실패했습니다.')
      }
      setStep(1)
    } catch (err) {
      setError(err instanceof Error ? err.message : '전송에 실패했습니다.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleClose = () => {
    onClose()
    // Reset after animation
    setTimeout(() => {
      setStep(0)
      setName('')
      setPhone('')
      setSide(null)
      setSideDetail('')
      setAttendance(null)
      setGuestCount(1)
      setMessage('')
      setMealAttendance('')
      setShuttleBus('')
      setAfterParty('')
      setError(null)
    }, 300)
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[9999] flex items-end justify-center" onClick={handleClose}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50" />

      {/* DM Modal */}
      <div
        className="relative w-full max-w-[430px] rounded-t-2xl overflow-hidden flex flex-col"
        style={{ background: '#FFFFFF', maxHeight: 'min(92vh, calc(100% - 16px))', animation: 'slideUp 0.3s ease-out' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* DM Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b shrink-0" style={{ borderColor: '#DBDBDB' }}>
          <button onClick={handleClose} className="text-[14px] font-medium" style={{ color: '#262626' }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#262626" strokeWidth="2">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </button>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full overflow-hidden">
              <img src={profileImage} alt="" className="w-full h-full object-cover" />
            </div>
            <span className="text-[14px] font-semibold" style={{ color: '#262626' }}>{username}</span>
          </div>
          <div className="w-6" />
        </div>

        {step === 0 ? (
          <div className="flex-1 min-h-0 overflow-y-auto" style={{ WebkitOverflowScrolling: 'touch' as const }}>
            {/* Chat area */}
            <div className="px-4 py-4 space-y-3">
              {/* Received message bubble */}
              <div className="flex gap-2 max-w-[85%]">
                <div className="w-7 h-7 rounded-full overflow-hidden flex-shrink-0 mt-1">
                  <img src={profileImage} alt="" className="w-full h-full object-cover" />
                </div>
                <div className="rounded-2xl rounded-tl-sm px-4 py-2.5" style={{ background: '#EFEFEF' }}>
                  <p className="text-[14px] leading-[1.5] whitespace-pre-line" style={{ color: '#262626' }}>
                    {rsvpNotice || '결혼식에 와주실 수 있나요? 💌\n참석 여부를 알려주세요!'}
                  </p>
                </div>
              </div>
            </div>

            {/* Form area — styled as DM input */}
            <div className="px-4 pb-6 space-y-4" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 24px)' }}>
              {/* Name */}
              <div>
                <label className="text-[11px] font-medium mb-1.5 block" style={{ color: IG_SUB }}>이름 *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="이름을 입력하세요"
                  className="w-full text-[14px] py-2.5 px-4 rounded-2xl outline-none"
                  style={{ background: '#FAFAFA', border: '1px solid #DBDBDB', color: '#262626' }}
                  onFocus={(e) => setTimeout(() => e.target.scrollIntoView({ behavior: 'smooth', block: 'center' }), 350)}
                />
              </div>

              {/* Phone */}
              {rsvpPhoneOption && (
              <div>
                <label className="text-[11px] font-medium mb-1.5 block" style={{ color: IG_SUB }}>연락처 뒷자리</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="뒷자리 4자리"
                  maxLength={4}
                  inputMode="numeric"
                  className="w-full text-[14px] py-2.5 px-4 rounded-2xl outline-none"
                  style={{ background: '#FAFAFA', border: '1px solid #DBDBDB', color: '#262626' }}
                  onFocus={(e) => setTimeout(() => e.target.scrollIntoView({ behavior: 'smooth', block: 'center' }), 350)}
                />
              </div>
              )}

              {/* Side */}
              <div>
                <label className="text-[11px] font-medium mb-1.5 block" style={{ color: IG_SUB }}>소속</label>
                <div className="flex gap-2">
                  {[{ value: 'groom' as const, label: '신랑측' }, { value: 'bride' as const, label: '신부측' }].map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => { setSide(side === opt.value ? null : opt.value); setSideDetail('') }}
                      className="flex-1 py-2.5 rounded-2xl text-[13px] font-medium transition-colors"
                      style={{
                        background: side === opt.value ? '#262626' : '#FAFAFA',
                        color: side === opt.value ? '#FFFFFF' : IG_SUB,
                        border: `1px solid ${side === opt.value ? '#262626' : '#DBDBDB'}`,
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Side Detail */}
              {rsvpSideDetail && side && (
              <div>
                <label className="text-[11px] font-medium mb-1.5 block" style={{ color: IG_SUB }}>초대 경로</label>
                <div className="flex gap-2 flex-wrap" style={{ wordBreak: 'keep-all' }}>
                  {((side === 'groom' && (rsvpSideDetailOptions?.groomSelf ?? true)) || (side === 'bride' && (rsvpSideDetailOptions?.brideSelf ?? true))) && (
                    <button onClick={() => setSideDetail('self')} className="flex-1 py-2.5 rounded-2xl text-[13px] font-medium transition-colors" style={{ background: sideDetail === 'self' ? '#262626' : '#FAFAFA', color: sideDetail === 'self' ? '#FFFFFF' : IG_SUB, border: `1px solid ${sideDetail === 'self' ? '#262626' : '#DBDBDB'}` }}>{side === 'groom' ? '신랑' : '신부'}</button>
                  )}
                  {((side === 'groom' && (rsvpSideDetailOptions?.groomFather ?? true)) || (side === 'bride' && (rsvpSideDetailOptions?.brideFather ?? true))) && (
                    <button onClick={() => setSideDetail('father')} className="flex-1 py-2.5 rounded-2xl text-[13px] font-medium transition-colors" style={{ background: sideDetail === 'father' ? '#262626' : '#FAFAFA', color: sideDetail === 'father' ? '#FFFFFF' : IG_SUB, border: `1px solid ${sideDetail === 'father' ? '#262626' : '#DBDBDB'}` }}>{side === 'groom' ? '신랑' : '신부'} 아버지</button>
                  )}
                  {((side === 'groom' && (rsvpSideDetailOptions?.groomMother ?? true)) || (side === 'bride' && (rsvpSideDetailOptions?.brideMother ?? true))) && (
                    <button onClick={() => setSideDetail('mother')} className="flex-1 py-2.5 rounded-2xl text-[13px] font-medium transition-colors" style={{ background: sideDetail === 'mother' ? '#262626' : '#FAFAFA', color: sideDetail === 'mother' ? '#FFFFFF' : IG_SUB, border: `1px solid ${sideDetail === 'mother' ? '#262626' : '#DBDBDB'}` }}>{side === 'groom' ? '신랑' : '신부'} 어머니</button>
                  )}
                </div>
              </div>
              )}

              {/* Attendance */}
              <div>
                <label className="text-[11px] font-medium mb-1.5 block" style={{ color: IG_SUB }}>참석 여부 *</label>
                <div className="flex gap-2">
                  {[
                    { value: 'attending' as const, label: '참석', emoji: '🥰' },
                    { value: 'not_attending' as const, label: '불참', emoji: '😢' },
                    { value: 'pending' as const, label: '미정', emoji: '🤔' },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => setAttendance(opt.value)}
                      className="flex-1 py-2.5 rounded-2xl text-[13px] font-medium transition-colors"
                      style={{
                        background: attendance === opt.value ? '#0095F6' : '#FAFAFA',
                        color: attendance === opt.value ? '#FFFFFF' : IG_SUB,
                        border: `1px solid ${attendance === opt.value ? '#0095F6' : '#DBDBDB'}`,
                      }}
                    >
                      {opt.emoji} {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Guest Count */}
              {allowGuestCount && attendance === 'attending' && (
                <div>
                  <label className="text-[11px] font-medium mb-1.5 block" style={{ color: IG_SUB }}>동반 인원 (본인 포함)</label>
                  <div className="flex items-center gap-3 justify-center">
                    <button
                      onClick={() => setGuestCount(Math.max(1, guestCount - 1))}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-[18px]"
                      style={{ background: '#EFEFEF', color: '#262626' }}
                    >
                      -
                    </button>
                    <span className="text-[18px] font-semibold w-8 text-center" style={{ color: '#262626' }}>{guestCount}</span>
                    <button
                      onClick={() => setGuestCount(Math.min(10, guestCount + 1))}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-[18px]"
                      style={{ background: '#EFEFEF', color: '#262626' }}
                    >
                      +
                    </button>
                  </div>
                </div>
              )}

              {/* Meal */}
              {rsvpMealOption && attendance === 'attending' && (
                <div>
                  <label className="text-[11px] font-medium mb-1.5 block" style={{ color: IG_SUB }}>{rsvpOptionTitles?.meal?.trim() || '식사 여부'}</label>
                  <div className="flex gap-2">
                    {([{ v: 'yes' as const, l: '식사 예정' }, { v: 'no' as const, l: '식사 안 함' }]).map(opt => (
                      <button key={opt.v} onClick={() => setMealAttendance(mealAttendance === opt.v ? '' : opt.v)}
                        className="flex-1 py-2.5 rounded-2xl text-[13px] font-medium transition-colors"
                        style={{ background: mealAttendance === opt.v ? '#0095F6' : '#FAFAFA', color: mealAttendance === opt.v ? '#FFFFFF' : IG_SUB, border: `1px solid ${mealAttendance === opt.v ? '#0095F6' : '#DBDBDB'}` }}>
                        {opt.l}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Shuttle */}
              {rsvpShuttleOption && attendance === 'attending' && (
                <div>
                  <label className="text-[11px] font-medium mb-1.5 block" style={{ color: IG_SUB }}>{rsvpOptionTitles?.shuttle?.trim() || '대절버스 이용 여부'}</label>
                  <div className="flex gap-2">
                    {([{ v: 'yes' as const, l: '이용 예정' }, { v: 'no' as const, l: '이용 안 함' }]).map(opt => (
                      <button key={opt.v} onClick={() => setShuttleBus(shuttleBus === opt.v ? '' : opt.v)}
                        className="flex-1 py-2.5 rounded-2xl text-[13px] font-medium transition-colors"
                        style={{ background: shuttleBus === opt.v ? '#0095F6' : '#FAFAFA', color: shuttleBus === opt.v ? '#FFFFFF' : IG_SUB, border: `1px solid ${shuttleBus === opt.v ? '#0095F6' : '#DBDBDB'}` }}>
                        {opt.l}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* After Party */}
              {rsvpAfterPartyOption && attendance === 'attending' && (
                <div>
                  <label className="text-[11px] font-medium mb-1.5 block" style={{ color: IG_SUB }}>{rsvpOptionTitles?.afterParty?.trim() || '애프터파티 참석 여부'}</label>
                  <div className="flex gap-2">
                    {([{ v: 'yes' as const, l: '참석' }, { v: 'no' as const, l: '불참' }]).map(opt => (
                      <button key={opt.v} onClick={() => setAfterParty(afterParty === opt.v ? '' : opt.v)}
                        className="flex-1 py-2.5 rounded-2xl text-[13px] font-medium transition-colors"
                        style={{ background: afterParty === opt.v ? '#0095F6' : '#FAFAFA', color: afterParty === opt.v ? '#FFFFFF' : IG_SUB, border: `1px solid ${afterParty === opt.v ? '#0095F6' : '#DBDBDB'}` }}>
                        {opt.l}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Message */}
              <div>
                <label className="text-[11px] font-medium mb-1.5 block" style={{ color: IG_SUB }}>축하 메시지</label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={rsvpMessagePlaceholder || "축하 메시지를 남겨주세요..."}
                  rows={3}
                  className="w-full text-[14px] py-2.5 px-4 rounded-2xl outline-none resize-none"
                  style={{ background: '#FAFAFA', border: '1px solid #DBDBDB', color: '#262626' }}
                  onFocus={(e) => setTimeout(() => e.target.scrollIntoView({ behavior: 'smooth', block: 'center' }), 350)}
                />
              </div>

              {/* Error */}
              {error && (
                <p className="text-[12px] text-center" style={{ color: '#ED4956' }}>{error}</p>
              )}

              {/* Send button */}
              <button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="w-full py-3 rounded-2xl text-[14px] font-semibold text-white disabled:opacity-50"
                style={{ background: '#0095F6' }}
              >
                {isSubmitting ? '전송 중...' : '보내기'}
              </button>
            </div>
          </div>
        ) : (
          /* Success state */
          <div className="px-6 py-16 text-center">
            <div className="mb-4">
              <svg
                width="56" height="56" viewBox="0 0 24 24" fill="#0095F6"
                className="mx-auto"
              >
                <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
              </svg>
            </div>
            <p className="text-[18px] font-semibold mb-2" style={{ color: '#262626' }}>
              전송 완료!
            </p>
            <p className="text-[14px] mb-6" style={{ color: IG_SUB }}>
              참석 여부가 전달되었습니다.{'\n'}감사합니다 💕
            </p>
            <button
              onClick={handleClose}
              className="px-8 py-2.5 rounded-2xl text-[14px] font-semibold"
              style={{ background: '#EFEFEF', color: '#262626' }}
            >
              닫기
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

// === 13. RSVP Section ===
function RsvpSection({
  onRsvpClick,
  rsvpDeadline,
}: {
  onRsvpClick: () => void
  rsvpDeadline?: string
}) {
  const { ref, isRevealed } = useScrollReveal(0.2)

  const formattedDeadline = useMemo(() => {
    if (!rsvpDeadline) return ''
    const d = parseDateOnly(rsvpDeadline)
    return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일까지`
  }, [rsvpDeadline])

  return (
    <div
      ref={ref}
      className="border-t py-12 px-6 text-center"
      style={{
        borderColor: '#DBDBDB',
        background: '#FFFFFF',
        opacity: isRevealed ? 1 : 0,
        transform: isRevealed ? 'translateY(0)' : 'translateY(16px)',
        transition: 'all 0.6s ease-out',
      }}
    >
      {/* Heart animation */}
      <div className="mb-6">
        <svg
          width="48" height="48" viewBox="0 0 24 24" fill="#ED4956"
          className="mx-auto"
          style={{ animation: 'heartBeat 1.5s ease-in-out infinite' }}
        >
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
        </svg>
      </div>

      <p className="text-[16px] font-semibold mb-2" style={{ color: '#262626' }}>
        초대합니다
      </p>
      <p className="text-[13px] mb-6" style={{ color: IG_SUB }}>
        소중한 자리에 함께해 주세요
      </p>

      <button
        onClick={onRsvpClick}
        className="px-8 py-3 rounded-lg text-[14px] font-semibold text-white flex items-center gap-2 mx-auto"
        style={{ background: '#0095F6' }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
          <line x1="22" y1="2" x2="11" y2="13" />
          <polygon points="22 2 15 22 11 13 2 9 22 2" />
        </svg>
        참석 여부 남기기
      </button>

      {formattedDeadline && (
        <p className="text-[11px] mt-3" style={{ color: IG_SUB }}>
          마감일: {formattedDeadline}
        </p>
      )}
    </div>
  )
}

// === 12. Thank You Post ===
function ThankYouPost({
  content,
  profileImage,
  username,
}: {
  content: any
  profileImage: string
  username: string
}) {
  const thankYou = content?.content?.thankYou
  if (!thankYou) return null
  const avatarSettings = content?.media?.profileAvatarSettings || null

  return (
    <InstagramPost
      username={username}
      profileImage={profileImage}
      profileImageSettings={avatarSettings}
      caption={
        <div className="pb-3">
          <p className="text-[13px]" style={{ color: IG_SUB }}>
            <span style={{ fontWeight: 800, color: '#1A1A1A' }}>{username}</span>{' '}
            {thankYou.caption || '축하해주셔서 감사합니다'}
          </p>
          {thankYou.sign && (
            <p className="text-[12px] mt-1" style={{ color: IG_SUB }}>{thankYou.sign}</p>
          )}
        </div>
      }
    >
      <div
        className="w-full aspect-square flex items-center justify-center"
        style={{ background: '#FAFAFA' }}
      >
        <div className="text-center px-8">
          <p
            className="text-[24px] font-light tracking-wider mb-4"
            // 청첩장 글꼴 그대로 — 영문 필기체는 대문자(THANK YOU)가 따로 놀아 어색해서 쓰지 않음 (2026-12-27)
            style={{ color: '#262626' }}
          >
            {thankYou.title || 'Thank You'}
          </p>
          <div className="w-12 h-[0.5px] mx-auto mb-4" style={{ background: '#DBDBDB' }} />
          <p className="text-[13px] leading-[2] whitespace-pre-line" style={{ color: IG_SUB }}>
            {thankYou.message || '함께해 주셔서 감사합니다'}
          </p>
        </div>
      </div>
    </InstagramPost>
  )
}

// === 13. Footer ===
function InstagramFooter() {
  return (
    <div className="py-8 text-center border-t" style={{ borderColor: '#DBDBDB', background: '#FAFAFA' }}>
      <p
        className="text-[16px] mb-1"
        style={{ fontFamily: "'Dancing Script', cursive", color: IG_SUB }}
      >
        dear drawer
      </p>
      <p className="text-[10px] tracking-wider" style={{ color: '#DBDBDB' }}>
        WEDDING INVITATION
      </p>
    </div>
  )
}

// === Highlight Story Viewer (Instagram-style) ===
function HighlightStoryViewer({
  images,
  title,
  thumbnail,
  isOpen,
  onClose,
}: {
  images: string[]
  title: string
  thumbnail: string
  isOpen: boolean
  onClose: () => void
}) {
  const [idx, setIdx] = useState(0)
  const [progress, setProgress] = useState(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const DURATION = 5000 // 5초 per image

  // Reset on open
  useEffect(() => {
    if (isOpen) { setIdx(0); setProgress(0) }
  }, [isOpen])

  // Auto-advance timer
  useEffect(() => {
    if (!isOpen) return
    setProgress(0)
    const start = Date.now()
    timerRef.current = setInterval(() => {
      const elapsed = Date.now() - start
      const pct = Math.min(elapsed / DURATION, 1)
      setProgress(pct)
      if (pct >= 1) {
        if (timerRef.current) clearInterval(timerRef.current)
        setIdx(prev => {
          if (prev >= images.length - 1) { onClose(); return prev }
          return prev + 1
        })
      }
    }, 30)
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [isOpen, idx, images.length, onClose])

  if (!isOpen || images.length === 0) return null

  const handleTap = (e: React.MouseEvent) => {
    e.stopPropagation()
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const x = e.clientX - rect.left
    if (x < rect.width / 3) {
      // Left tap: prev
      if (idx > 0) setIdx(idx - 1)
    } else {
      // Right tap: next
      if (idx < images.length - 1) setIdx(idx + 1)
      else onClose()
    }
  }

  return (
    <div className="fixed inset-0 z-[9999] bg-black flex flex-col" onClick={onClose}>
      <div
        className="relative flex-1 flex flex-col max-w-[500px] w-full mx-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Progress bars */}
        <div className="absolute top-0 left-0 right-0 z-20 flex gap-[3px] px-3 pt-3">
          {images.map((_, i) => (
            <div key={i} className="flex-1 h-[2px] rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.3)' }}>
              <div
                className="h-full rounded-full"
                style={{
                  background: '#FFFFFF',
                  width: i < idx ? '100%' : i === idx ? `${progress * 100}%` : '0%',
                  transition: i === idx ? 'none' : 'width 0.2s',
                }}
              />
            </div>
          ))}
        </div>

        {/* Header */}
        <div className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-3 pt-6 pb-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full overflow-hidden border border-white/30">
              <img src={thumbnail} alt="" className="w-full h-full object-cover" />
            </div>
            <span className="text-[13px] font-semibold text-white">{title}</span>
            <span className="text-[12px] text-white/50">{idx + 1}/{images.length}</span>
          </div>
          <button onClick={onClose} className="p-1">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Image — full screen, tap zones */}
        <div className="flex-1 relative" onClick={handleTap}>
          {/* Gradient top */}
          <div className="absolute top-0 left-0 right-0 h-24 z-10" style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.4), transparent)' }} />
          <img
            src={images[idx]}
            alt=""
            className="w-full h-full object-contain"
            draggable={false}
          />
          {/* Gradient bottom */}
          <div className="absolute bottom-0 left-0 right-0 h-20 z-10" style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.3), transparent)' }} />
        </div>
      </div>
    </div>
  )
}

// === Gallery Lightbox ===
function GalleryLightbox({
  images,
  isOpen,
  initialIndex,
  title,
  nextTitle,
  onNextGallery,
  prevTitle,
  onPrevGallery,
  onClose,
  zoomEnabled = true,
}: {
  images: string[]
  isOpen: boolean
  initialIndex: number
  title?: string
  nextTitle?: string
  onNextGallery?: () => void
  prevTitle?: string
  onPrevGallery?: () => void
  onClose: () => void
  zoomEnabled?: boolean
}) {
  const [idx, setIdx] = useState(initialIndex)
  const [zoomed, setZoomed] = useState(false) // 줌 중엔 좌우 네비게이션(클릭 존) 비활성화
  // 갤러리(이미지 배열)나 시작 인덱스가 바뀌면 인덱스 리셋
  useEffect(() => { setIdx(initialIndex); setZoomed(false) }, [initialIndex, images])

  const hasNext = !!(nextTitle && onNextGallery)
  const hasPrev = !!(prevTitle && onPrevGallery)
  const atEnd = idx >= images.length - 1

  // 좌/우 영역 클릭 네비게이션 (경계에서 이전/다음 갤러리로)
  const prev = () => {
    if (idx > 0) setIdx(idx - 1)
    else if (onPrevGallery) onPrevGallery()
  }
  const next = () => {
    if (idx < images.length - 1) setIdx(idx + 1)
    else if (onNextGallery) onNextGallery()
  }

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

  if (!isOpen || images.length === 0) return null

  return (
    <div
      className="fixed inset-0 z-[9999] bg-black/95 flex items-center justify-center"
      onClick={onClose}
    >
      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute top-4 right-4 w-10 h-10 flex items-center justify-center text-white/60 hover:text-white z-10"
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>

      {/* 섹션 라벨 + 카운터 — 좌상단 한 줄 */}
      <div className="absolute top-4 left-4 z-10">
        <span className="text-[13px] font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>
          {title ? `${title} · ` : ''}{idx + 1} / {images.length}
        </span>
      </div>

      {/* Image — 좌/우 영역 클릭으로 이전·다음, 이미지들을 겹쳐 두고 opacity 크로스페이드(미리 로드되어 깜빡임 없음) */}
      <div className="relative w-full h-full p-4" onClick={(e) => e.stopPropagation()}>
        {zoomEnabled ? (
          /* 핀치·더블탭 확대 — 현재 이미지 하나만 줌 가능하게 렌더 */
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <ZoomableImage
              key={idx}
              src={images[idx]}
              alt=""
              className="w-full h-[80vh]"
              onZoomChange={setZoomed}
              onSwipe={d => { if (d > 0) next(); else prev() }}
            />
          </div>
        ) : (
          images.map((src, i) => (
            <img
              key={i}
              src={src}
              alt=""
              className="absolute inset-0 m-auto max-w-full max-h-full object-contain"
              style={{
                opacity: i === idx ? 1 : 0,
                transition: 'opacity .35s ease',
                pointerEvents: 'none',
                WebkitTouchCallout: 'none',
                userSelect: 'none',
                WebkitUserSelect: 'none',
              } as React.CSSProperties}
            />
          ))
        )}
        {/* 좌/우 클릭 존 — 줌 허용 시엔 렌더하지 않음(이미지 위를 덮어 핀치·더블탭을 막으므로, 화살표·좌우 스와이프로 이동) */}
        {images.length > 1 && !zoomEnabled && !zoomed && (
          <>
            <button
              aria-label="이전 사진"
              onClick={(e) => { e.stopPropagation(); prev() }}
              className="absolute left-0 top-0 h-full w-1/2 bg-transparent z-[1]"
              style={{ cursor: (idx > 0 || hasPrev) ? 'pointer' : 'default' }}
            />
            <button
              aria-label="다음 사진"
              onClick={(e) => { e.stopPropagation(); next() }}
              className="absolute right-0 top-0 h-full w-1/2 bg-transparent z-[1]"
              style={{ cursor: (idx < images.length - 1 || hasNext) ? 'pointer' : 'default' }}
            />
          </>
        )}
      </div>

      {/* Prev — 원형 배경 없이 화살표만 */}
      {(idx > 0 || hasPrev) && (
        <button
          aria-label="이전"
          onClick={(e) => { e.stopPropagation(); prev() }}
          className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-white/80 hover:text-white z-10"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
      )}

      {/* Next — 원형 배경 없이 화살표만 */}
      {(idx < images.length - 1 || hasNext) && (
        <button
          aria-label="다음"
          onClick={(e) => { e.stopPropagation(); next() }}
          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-white/80 hover:text-white z-10"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      )}

      {/* (이전 갤러리 표시는 두지 않음 — 좌측 화살표로만 이동) */}

      {/* 마지막 사진 + 다음 갤러리 있음 → 다음 갤러리로 이동 표시 (우하단) */}
      {atEnd && hasNext && (
        <button
          onClick={(e) => { e.stopPropagation(); onNextGallery!() }}
          className="absolute bottom-6 right-4 z-10 flex items-center gap-1.5 px-4 py-2 rounded-full"
          style={{ background: 'rgba(255,255,255,0.16)', color: '#FFFFFF' }}
        >
          <span className="text-[12px] font-medium">다음 갤러리 · {nextTitle}</span>
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      )}
    </div>
  )
}

// ============================================================
// Font mapping
// ============================================================
const FONT_MAP: Record<string, string> = {
  classic: "'Ridibatang', serif",
  modern: "-apple-system, BlinkMacSystemFont, 'Pretendard', sans-serif",
  romantic: "'Okticon', serif",
  contemporary: "'JeonnamEducationBarun', sans-serif",
  luxury: "'ELandChoice', serif",
  gulim: "'JoseonGulim', serif",
  adulthand: "'GangwonEducationModuche', sans-serif",
  neathand: "'OmuDaye', sans-serif",
  roundhand: "'OngleipKonkon', sans-serif",
  roundgothic: "'NanumSquareRound', sans-serif",
  suit: "'Suit', sans-serif",
  myungjo: "'ChosunIlboMyungjo', serif",
  dandi: "'BusanDandiMyeongjo', serif",
}

// THE PHONE 잠금화면 인트로 (선택) — 켠 청첩장에서만 불러옴 (THE PHONE 화면 코드가 커서)
const PhoneLockIntro = dynamic(() => import('@/components/invitation/phone/PhoneLockIntro'), { ssr: false })

// ============================================================
// Main Component
// ============================================================
function InvitationClientExhibitContent({
  invitation,
  content,
  isPaid,
  isPreview,
  guestInfo,
  isSample,
  overrideFontStyle,
  photoShareHref,
}: InvitationClientProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const guestbookRef = useRef<HTMLDivElement>(null)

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

  // Active room tab (-1 = show all rooms)
  const [activeRoom, setActiveRoom] = useState(-1)

  // Content tab (all/people/story)
  const [contentTab, setContentTab] = useState<ContentTab>('all')
  const [visitedTabs, setVisitedTabs] = useState<Set<ContentTab>>(new Set(['all']))
  const tabAnchorRef = useRef<HTMLDivElement>(null)
  const handleTabChange = (tab: ContentTab) => {
    setContentTab(tab)
    setVisitedTabs(prev => {
      const next = new Set(prev)
      next.add(tab)
      return next
    })
    // 탭 콘텐츠 시작점으로 스크롤
    requestAnimationFrame(() => {
      tabAnchorRef.current?.scrollIntoView({ behavior: 'instant', block: 'start' })
    })
  }

  // Instagram header visibility (show after scrolling past cover)
  const [showHeader, setShowHeader] = useState(false)

  // Cover story 완료 전 스크롤 방지
  const [coverComplete, setCoverComplete] = useState(false)
  const handleCoverComplete = useCallback(() => setCoverComplete(true), [])

  useEffect(() => {
    if (coverComplete) return
    const el = scrollContainerRef.current
    if (!el) return
    const prevent = (e: Event) => {
      // 커버 영역 내에서만 스크롤 방지
      if (window.scrollY < window.innerHeight * 0.5) {
        e.preventDefault()
      }
    }
    window.addEventListener('wheel', prevent, { passive: false })
    window.addEventListener('touchmove', prevent, { passive: false })
    return () => {
      window.removeEventListener('wheel', prevent)
      window.removeEventListener('touchmove', prevent)
    }
  }, [coverComplete])

  useEffect(() => {
    const handleScroll = () => {
      setShowHeader(window.scrollY > window.innerHeight * 0.7)
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // THE PHONE 잠금화면 인트로 — 잠금(lock) → 열림(open, 위로 밀려 사라지는 중) → 끝(done). 에디터 미리보기에서는 건너뜀(따로 '미리보기' 버튼)
  const phoneIntro = content?.phoneIntro as PhoneIntroSettings | undefined
  const [introStage, setIntroStage] = useState<'lock' | 'open' | 'done'>(phoneIntro?.enabled && !isPreview ? 'lock' : 'done')
  // 사진 공유 화면 갔다가 '청첩장 보기'로 돌아올 때 — 새로 불러오게 되면 인트로 없이 보던 자리로
  useRememberShareReturn(isPreview || isSample ? null : invitation?.id, () => setIntroStage('done'))
  const bgmEnabled = !!(content?.bgm?.enabled && content?.bgm?.url)
  // 잠금을 푸는 손가락 동작에 맞춰 배경음악 시작 (자동재생 막힘 없음)
  const handleIntroUnlock = useCallback(() => {
    setIntroStage('open')
    if (!bgmEnabled) return
    try { if (localStorage.getItem('musicEnabled') === 'false') return } catch { /* 저장소를 못 쓰면 그냥 켬 */ }
    audioRef.current?.play().catch(() => {})
  }, [bgmEnabled])

  // 잠금화면 왼쪽 아래 음악 버튼 — 배경음악이 있을 때만 (켜고 끄기 · 하객 설정 기억)
  const [introMusicOn, setIntroMusicOn] = useState(false)
  useEffect(() => {
    const a = audioRef.current
    if (!a || introStage === 'done') return
    const on = () => setIntroMusicOn(true), off = () => setIntroMusicOn(false)
    a.addEventListener('play', on); a.addEventListener('pause', off)
    return () => { a.removeEventListener('play', on); a.removeEventListener('pause', off) }
  }, [introStage])
  const toggleIntroMusic = useCallback(() => {
    const a = audioRef.current
    if (!a) return
    if (a.paused) { a.play().then(() => { try { localStorage.setItem('musicEnabled', 'true') } catch { /* 무시 */ } }).catch(() => {}) }
    else { a.pause(); try { localStorage.setItem('musicEnabled', 'false') } catch { /* 무시 */ } }
  }, [])

  // Auto-play BGM (잠금화면 인트로가 있으면 잠금을 푼 뒤부터)
  useEffect(() => {
    if (introStage === 'lock') return
    if (!bgmEnabled || !audioRef.current) return
    const savedPref = localStorage.getItem('musicEnabled')
    if (savedPref === 'false') return

    const tryPlay = () => {
      audioRef.current?.play().catch(() => {
        const handleInteraction = () => {
          audioRef.current?.play().catch(() => {})
          document.removeEventListener('click', handleInteraction)
          document.removeEventListener('touchstart', handleInteraction)
        }
        document.addEventListener('click', handleInteraction)
        document.addEventListener('touchstart', handleInteraction)
      })
    }
    setTimeout(tryPlay, 500)
  }, [bgmEnabled, introStage])

  // Rooms data
  const rooms: Room[] = useMemo(() => {
    if (content?.rooms && Array.isArray(content.rooms)) return content.rooms
    const galleryImages = content?.gallery?.images || []
    if (galleryImages.length > 0) {
      return [{ title: 'Gallery', subtitle: '', images: galleryImages.map(extractImageUrl) }]
    }
    return []
  }, [content])

  // Flatten all images for lightbox
  const allImages = useMemo(() => {
    return rooms.flatMap((room) => room.images.map(extractImageUrl).filter(Boolean))
  }, [rooms])

  // D-Day popup
  const ddayPopup = normalizeDdayPopup(content?.ddayPopup)
  const [showDdayPopup, setShowDdayPopup] = useState(false)
  useEffect(() => {
    if (isPreview || introStage !== 'done') return
    if (ddayPopup?.enabled) {
      const t = setTimeout(() => setShowDdayPopup(true), 800)
      return () => clearTimeout(t)
    }
  }, [ddayPopup?.enabled, isPreview, introStage])

  // Lightbox state — 탭한 섹션(room)의 이미지만 보여준다(B안)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(0)
  const [lightboxImages, setLightboxImages] = useState<string[]>([])
  const [lightboxTitle, setLightboxTitle] = useState('')
  const [lightboxRoomIndex, setLightboxRoomIndex] = useState(0)

  // Room story viewer (for highlight clicks)
  const [roomStoryOpen, setRoomStoryOpen] = useState(false)
  const [roomStoryData, setRoomStoryData] = useState<{ images: string[]; title: string; thumbnail: string }>({ images: [], title: '', thumbnail: '' })

  const handlePhotoClick = useCallback(
    (roomIndex: number, localIdx: number) => {
      const room = rooms[roomIndex]
      if (!room) return
      const imgs = room.images.map(extractImageUrl).filter(Boolean)
      if (imgs.length === 0) return
      setLightboxImages(imgs)
      setLightboxTitle(room.title || '')
      setLightboxIndex(localIdx)
      setLightboxRoomIndex(roomIndex)
      setLightboxOpen(true)
    },
    [rooms]
  )

  // 현재 라이트박스 룸의 '다음 갤러리'(사진 있는 다음 room) 인덱스
  const nextRoomIndex = useMemo(() => {
    for (let r = lightboxRoomIndex + 1; r < rooms.length; r++) {
      if (rooms[r].images.map(extractImageUrl).filter(Boolean).length > 0) return r
    }
    return -1
  }, [rooms, lightboxRoomIndex])

  const openNextGallery = useCallback(() => {
    if (nextRoomIndex < 0) return
    const room = rooms[nextRoomIndex]
    const imgs = room.images.map(extractImageUrl).filter(Boolean)
    if (imgs.length === 0) return
    setLightboxImages(imgs)
    setLightboxTitle(room.title || '')
    setLightboxIndex(0)
    setLightboxRoomIndex(nextRoomIndex)
  }, [nextRoomIndex, rooms])

  // 현재 라이트박스 룸의 '이전 갤러리'(사진 있는 이전 room) 인덱스
  const prevRoomIndex = useMemo(() => {
    for (let r = lightboxRoomIndex - 1; r >= 0; r--) {
      if (rooms[r].images.map(extractImageUrl).filter(Boolean).length > 0) return r
    }
    return -1
  }, [rooms, lightboxRoomIndex])

  const openPrevGallery = useCallback(() => {
    if (prevRoomIndex < 0) return
    const room = rooms[prevRoomIndex]
    const imgs = room.images.map(extractImageUrl).filter(Boolean)
    if (imgs.length === 0) return
    setLightboxImages(imgs)
    setLightboxTitle(room.title || '')
    setLightboxIndex(imgs.length - 1) // 이전 갤러리의 마지막 사진으로
    setLightboxRoomIndex(prevRoomIndex)
  }, [prevRoomIndex, rooms])

  // Handle highlight click -> All: filter reset, Room: open story viewer
  const handleHighlightClick = useCallback((index: number) => {
    if (index === -1) {
      setActiveRoom(-1)
    } else {
      const room = rooms[index]
      if (room) {
        const imgs = room.images.map(extractImageUrl).filter(Boolean)
        if (imgs.length > 0) {
          setRoomStoryData({
            images: imgs,
            title: room.title || '',
            thumbnail: extractImageUrl(room.images[0]) || '',
          })
          setRoomStoryOpen(true)
        }
      }
    }
  }, [rooms])

  // Profile data
  const coverImage = extractImageUrl(content?.media?.coverImage) || '/sample/cover.png'
  const profileAvatar = extractImageUrl(content?.media?.profileAvatar) || ''
  const profileAvatarSettings = content?.media?.profileAvatarSettings || null
  const profileImage = profileAvatar || coverImage
  const groomName = content?.groom?.name || invitation?.groom_name || ''
  const brideName = content?.bride?.name || invitation?.bride_name || ''
  const displayId = content?.displayId || `${groomName}_${brideName}`
  const username = displayId

  // RSVP DM Modal
  const [rsvpDmOpen, setRsvpDmOpen] = useState(false)
  const handleRsvpClick = useCallback(() => {
    setRsvpDmOpen(true)
  }, [])

  // Scroll to guestbook
  const handleGuestbookScroll = useCallback(() => {
    guestbookRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  // Guestbook questions
  const guestbookQuestions = content?.content?.guestbookQuestions || ['축하 메시지를 남겨주세요']

  // Font style
  // ?fontStyle= 로 폰트를 바꿔 볼 수 있다 (다른 템플릿과 같은 방식 · /templates 미리보기)
  const fontFamily = FONT_MAP[(overrideFontStyle && overrideFontStyle in FONT_MAP) ? overrideFontStyle : (content?.fontStyle || 'modern')] || FONT_MAP.modern

  // Section visibility
  const showGuestbook = content?.sectionVisibility?.guestbook !== false
  const showGuidance = content?.sectionVisibility?.guidance !== false

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: globalStyles }} />
      <div className={`ig-container${bodyTracking(overrideFontStyle || content?.fontStyle, 'modern') ? ' ig-tight' : ''}${THIN_FONTS.has(overrideFontStyle || content?.fontStyle || 'modern') ? ' ig-thin' : ''}`}
        style={{ '--ig-sub': SUB_BY_FONT[overrideFontStyle || content?.fontStyle || 'modern'] || '#6E6E6E' } as React.CSSProperties}>
        {!isPaid && !isPreview && (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '10px 16px', backgroundColor: 'rgba(0,0,0,0.9)' }}>
            <span style={{ color: 'rgba(255,255,255,0.95)', fontSize: '13px', fontWeight: 500 }}>결제 후 워터마크가 제거됩니다</span>
          </div>
        )}
        <WatermarkOverlay isPaid={isPaid || !!isPreview}>
          <div className="flex justify-center min-h-screen" style={{ background: '#FAFAFA' }}>
            <div
              ref={scrollContainerRef}
              className="w-full max-w-[430px] relative ig-scroll"
              style={{
                fontFamily,
                background: '#FFFFFF',
              }}
            >
              {/* Instagram Header */}
              <InstagramHeader showHeader={showHeader} />

              {/* 1. Cover (Story style) — 잠금화면 인트로가 있으면 연출까지 끝난 뒤 처음부터 (5초 넘김이 미리 흘러가지 않게) */}
              {introStage === 'done' ? (
                <CoverSection content={content} invitation={invitation} displayId={displayId} audioRef={audioRef} bgmEnabled={bgmEnabled} fontFamily={fontFamily} onComplete={handleCoverComplete} fromIntro={!!phoneIntro?.enabled && !isPreview} isPreview={!!isPreview} />
              ) : (
                // 잠금을 푸는 동안(하트 · '스토리로 이동 중') — 커버 첫 사진만 멈춰 두고, 연출이 끝나면 스토리를 처음부터
                // 사진은 잠금화면을 보는 동안부터 미리 받아 둠 (잠금화면 사진과 다르면 열 때 처음 받느라 잠깐 검게 비던 것)
                <div style={{ height: '100dvh', background: '#000' }}>
                  {extractImageUrl(content?.media?.coverImages?.[0] || content?.media?.coverImage || '') && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={extractImageUrl(content?.media?.coverImages?.[0] || content?.media?.coverImage || '')} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: coverFocusPos(content, extractImageUrl(content?.media?.coverImages?.[0] || content?.media?.coverImage || '')), display: 'block' }} />
                  )}
                </div>
              )}

              {/* 2. Profile Section */}
              <ProfileSection
                content={content}
                invitation={invitation}
                allImagesCount={allImages.length}
                onRsvpClick={handleRsvpClick}
                onGuestbookScroll={handleGuestbookScroll}
                displayId={displayId}
              />

              {/* 3. Story Highlights (탭 전환) */}
              <StoryHighlights rooms={rooms} activeRoom={activeRoom} onHighlightClick={handleHighlightClick} />

              {/* 4. Tab Bar (sticky — 스크롤 시 상단 고정) */}
              <div ref={tabAnchorRef} />
              <TabBar
                activeTab={contentTab}
                onTabChange={handleTabChange}
                visitedTabs={visitedTabs}
                stickyTop={showHeader ? 44 : 0}
                hiddenTabs={[
                  ...(content?.sectionVisibility?.profile === false ? ['people' as ContentTab] : []),
                  ...(content?.sectionVisibility?.loveStory === false ? ['story' as ContentTab] : []),
                ]}
              />

              {/* 5. Tab Content */}
              {contentTab === 'all' && (
                <>
                  <PhotoGrid
                    rooms={rooms}
                    activeRoom={activeRoom}
                    onPhotoClick={handlePhotoClick}
                    onHighlightClick={handleHighlightClick}
                    galleryPreviewCount={content?.galleryPreviewCount || 3}
                  />

                  {/* 6. Video Post (영상) - 오시는길 상단 */}
                  <VideoPost
                    content={content}
                    profileImage={profileImage}
                    username={username}
                    onPlay={handleVideoPlay}
                    onStop={handleVideoStop}
                  />

                  {/* 7. Wedding Info Post */}
                  <WeddingInfoPost
                    content={content}
                    invitation={invitation}
                    profileImage={profileImage}
                    username={username}
                  />

                  {/* 8. Guidance Post */}
                  {showGuidance && (
                    <GuidancePost
                      content={content}
                      profileImage={profileImage}
                      username={username}
                    />
                  )}

                  {/* 8. Account Post (계좌번호 안내) */}
                  <AccountPost
                    content={content}
                    profileImage={profileImage}
                    username={username}
                  />

                  {/* 9. Thank You Post */}
                  <ThankYouPost
                    content={content}
                    profileImage={profileImage}
                    username={username}
                  />

                  {/* 9. Guestbook (Comments) */}
                  {showGuestbook && (
                    <GuestbookSection
                      invitationId={invitation?.id || ''}
                      isSample={!!isSample}
                      guestbookQuestions={guestbookQuestions}
                      sectionRef={guestbookRef}
                      sampleMessages={content?.content?.sampleGuestbook}
                    />
                  )}

                  {/* 10. RSVP */}
                  {content?.rsvpEnabled !== false && (
                    <RsvpSection
                      onRsvpClick={handleRsvpClick}
                      rsvpDeadline={content?.rsvpDeadline}
                    />
                  )}

                  {/* 11. Footer */}
                  <InstagramFooter />
                </>
              )}

              {contentTab === 'people' && content?.sectionVisibility?.profile !== false && (
                <PeopleTab content={content} profileImage={profileImage} username={username} />
              )}
              {contentTab === 'story' && content?.sectionVisibility?.loveStory !== false && (
                <LoveStoryTab content={content} profileImage={profileImage} username={username} />
              )}

              {/* Bottom padding */}
              <div className="h-12" />
            </div>
          </div>

          {/* BGM Audio */}
          {bgmEnabled && (
            <audio ref={audioRef} loop preload="none">
              <source src={content.bgm.url} type="audio/mpeg" />
            </audio>
          )}

        </WatermarkOverlay>

        {/* Gallery Lightbox */}
        <GalleryLightbox
          images={lightboxImages}
          isOpen={lightboxOpen}
          initialIndex={lightboxIndex}
          title={lightboxTitle}
          nextTitle={nextRoomIndex >= 0 ? (rooms[nextRoomIndex]?.title || '다음 갤러리') : undefined}
          onNextGallery={nextRoomIndex >= 0 ? openNextGallery : undefined}
          prevTitle={prevRoomIndex >= 0 ? (rooms[prevRoomIndex]?.title || '이전 갤러리') : undefined}
          onPrevGallery={prevRoomIndex >= 0 ? openPrevGallery : undefined}
          onClose={() => setLightboxOpen(false)}
          zoomEnabled={content?.gallery?.zoomEnabled === true}
        />

        {/* Room Story Viewer (highlight click) */}
        <HighlightStoryViewer
          images={roomStoryData.images}
          title={roomStoryData.title}
          thumbnail={roomStoryData.thumbnail}
          isOpen={roomStoryOpen}
          onClose={() => setRoomStoryOpen(false)}
        />

        {/* RSVP DM Modal */}
        <RsvpDmModal
          isOpen={rsvpDmOpen}
          onClose={() => setRsvpDmOpen(false)}
          username={username}
          profileImage={profileImage}
          invitationId={invitation?.id || ''}
          allowGuestCount={content?.rsvpAllowGuestCount}
          rsvpMealOption={content?.rsvpMealOption}
          rsvpShuttleOption={content?.rsvpShuttleOption}
          rsvpAfterPartyOption={content?.rsvpAfterPartyOption}
          rsvpOptionTitles={content?.rsvpOptionTitles}
          rsvpNotice={content?.rsvpNotice}
          rsvpPhoneOption={content?.rsvpPhoneOption}
          rsvpSideDetail={content?.rsvpSideDetail}
          rsvpSideDetailOptions={content?.rsvpSideDetailOptions}
          rsvpMessagePlaceholder={content?.rsvpMessagePlaceholder}
          isSample={!!isSample}
          isPreview={isPreview}
        />
      </div>
      {introStage !== 'done' && phoneIntro?.enabled && (
        <>
          {/* 잠금화면을 불러오는 동안 — 피드가 먼저 비치지 않게 검정으로 덮어 둠 */}
          {introStage === 'lock' && <div aria-hidden style={{ position: 'fixed', inset: 0, background: '#000', zIndex: 8999 }} />}
          <PhoneLockIntro
            settings={phoneIntro}
            names={{ groom: content?.groom?.name || invitation?.groom_name || '', bride: content?.bride?.name || invitation?.bride_name || '' }}
            wedding={{
              date: content?.wedding?.date || String(invitation?.wedding_date || '').slice(0, 10),
              time: content?.wedding?.time,
              timeDisplay: content?.wedding?.timeDisplay || invitation?.wedding_time,
              venue: { name: content?.wedding?.venue?.name || invitation?.venue_name || '', hall: content?.wedding?.venue?.hall || '', address: content?.wedding?.venue?.address || invitation?.venue_address || '' },
            }}
            coverImage={extractImageUrl(content?.media?.coverImages?.[0] || content?.media?.coverImage || '')}
            cameraHref={photoShareHref ?? null}
            bodyFont={overrideFontStyle || content?.fontStyle || 'modern'}
            avatar={{ src: extractImageUrl(content?.media?.profileAvatar) || undefined, crop: content?.media?.profileAvatarSettings || null }}
            handle={content?.displayId}
            music={bgmEnabled ? { playing: introMusicOn, toggle: toggleIntroMusic } : null}
            onUnlock={handleIntroUnlock}
            onDone={() => setIntroStage('done')}
          />
        </>
      )}
      {showDdayPopup && ddayPopup?.enabled && content?.wedding?.showDate !== false && (
        <DdayPopupOverlay
          data={ddayPopup}
          weddingDate={content?.wedding?.date}
          onDismiss={() => setShowDdayPopup(false)}
          fontFamily={resolveKoreanFontFamily(content?.fontStyle)}
        />
      )}
    </>
  )
}

// Error Boundary Fallback
function InvitationErrorFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <div className="text-center px-8">
        <p className="text-[13px]" style={{ color: IG_SUB }}>
          청첩장을 불러오는 중 오류가 발생했습니다.
        </p>
      </div>
    </div>
  )
}

// Main Export
export default function InvitationClientExhibit(props: InvitationClientProps) {
  return <InvitationClientExhibitContent {...props} />
}
