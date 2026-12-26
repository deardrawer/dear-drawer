'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import { preload } from 'react-dom'
import TheSimplePreview from '@/app/editor/the-simple/TheSimplePreview'
import TapToOpenCover from '@/app/editor/the-simple/TapToOpenCover'
import type {
  TheSimpleInvitationData,
  GalleryImage,
  ImageWithSettings,
  TheSimpleImageSettings,
} from '@/app/editor/the-simple/page'
import DdayPopupOverlay from '@/components/dday/DdayPopupOverlay'
import { resolveKoreanFontFamily } from '@/app/editor/the-simple/fontOptions'
import { getSectionType } from '@/app/editor/the-simple/utils'
import { normalizeDdayPopup } from '@/lib/ddayPopupNormalize'
import '@/components/dday/dday-popup.css'
import type { Invitation } from '@/types/invitation'
import { WatermarkOverlay } from '@/components/ui/WatermarkOverlay'
import GuestFloatingButton from '@/components/invitation/GuestFloatingButton'

function MusicToggle({ audioRef, shouldAutoPlay, showNotification, notificationText }: { audioRef: React.RefObject<HTMLAudioElement | null>; shouldAutoPlay: boolean; showNotification?: boolean; notificationText?: string }) {
  const [isPlaying, setIsPlaying] = useState(false)
  const hasAutoPlayed = useRef(false)
  const [notifVisible, setNotifVisible] = useState(false)
  const notifDismissed = useRef(false)

  useEffect(() => {
    if (showNotification && !isPlaying && !notifDismissed.current) {
      const t = setTimeout(() => setNotifVisible(true), 1000)
      return () => clearTimeout(t)
    }
  }, [showNotification, isPlaying])
  useEffect(() => { if (notifVisible) { const t = setTimeout(() => { setNotifVisible(false); notifDismissed.current = true }, 4000); return () => clearTimeout(t) } }, [notifVisible])
  useEffect(() => { if (isPlaying && notifVisible) { setNotifVisible(false); notifDismissed.current = true } }, [isPlaying, notifVisible])

  useEffect(() => {
    if (shouldAutoPlay && !hasAutoPlayed.current && audioRef.current) {
      hasAutoPlayed.current = true
      const saved = localStorage.getItem('musicEnabled')
      if (saved === 'false') return
      setTimeout(() => {
        audioRef.current?.play().then(() => setIsPlaying(true)).catch(() => {})
      }, 100)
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

  return (
    <div className="fixed top-4 right-4 z-50">
      {notifVisible && !isPlaying && (
        <div className="absolute right-12 top-1 whitespace-nowrap rounded-full shadow-lg"
          style={{ animation: 'fadeInUp 0.3s ease-out', background: 'rgba(255,255,255,0.97)', padding: '8px 16px', backdropFilter: 'blur(8px)', border: '1px solid rgba(0,0,0,0.08)' }}>
          <span style={{ fontSize: '12px', color: '#555', letterSpacing: '0.02em' }}>🎵 {notificationText || '배경음악이 준비되어 있어요'}</span>
        </div>
      )}
      {showNotification && !isPlaying && !notifDismissed.current && (
        <span className="absolute inset-0 rounded-full animate-ping" style={{ background: 'rgba(0,0,0,0.1)' }} />
      )}
      <button
        onClick={toggle}
        className="relative w-9 h-9 rounded-full flex items-center justify-center transition-all hover:scale-110"
        style={{ background: 'rgba(255,255,255,0.9)', boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}
      >
        {isPlaying ? (
          <svg className="w-4 h-4 text-stone-700" viewBox="0 0 24 24" fill="currentColor"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" /></svg>
        ) : (
          <svg className="w-4 h-4 text-stone-400" viewBox="0 0 24 24" fill="currentColor"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z" /></svg>
        )}
      </button>
    </div>
  )
}

const DEFAULT_IMG_SETTINGS: TheSimpleImageSettings = { scale: 1, positionX: 0, positionY: 0 }

/**
 * 문자열 URL 또는 { url, settings } 객체를 ImageWithSettings로 정규화.
 * 기존 저장 데이터 하위호환 용도.
 */
function normalizePhoto(input: unknown): ImageWithSettings | undefined {
  if (!input) return undefined
  if (typeof input === 'string') {
    return { url: input, settings: { ...DEFAULT_IMG_SETTINGS } }
  }
  if (typeof input === 'object') {
    const obj = input as Partial<ImageWithSettings> & { url?: string }
    if (!obj.url) return undefined
    return {
      url: obj.url,
      settings: {
        scale: obj.settings?.scale ?? 1,
        positionX: obj.settings?.positionX ?? 0,
        positionY: obj.settings?.positionY ?? 0,
        ...(obj.settings?.cropX !== undefined && { cropX: obj.settings.cropX }),
        ...(obj.settings?.cropY !== undefined && { cropY: obj.settings.cropY }),
        ...(obj.settings?.cropWidth !== undefined && { cropWidth: obj.settings.cropWidth }),
        ...(obj.settings?.cropHeight !== undefined && { cropHeight: obj.settings.cropHeight }),
      },
    }
  }
  return undefined
}

/**
 * photos 배열 정규화 — photos 배열 우선, 없으면 단일 photo를 배열로 변환
 */
function normalizePhotos(photosRaw: unknown, photoFallback: unknown): ImageWithSettings[] {
  if (Array.isArray(photosRaw) && photosRaw.length > 0) {
    return photosRaw.map((p) => normalizePhoto(p)).filter((p): p is ImageWithSettings => !!p)
  }
  const single = normalizePhoto(photoFallback)
  return single ? [single] : []
}

/**
 * 갤러리 이미지 배열 정규화 - 각 이미지의 settings 기본값 보장.
 */
function normalizeGalleryImages(input: unknown): GalleryImage[] {
  if (!Array.isArray(input)) return []
  return input
    .map((img): GalleryImage | null => {
      if (!img || typeof img !== 'object') return null
      const obj = img as Partial<GalleryImage>
      if (!obj.id || !obj.webUrl) return null
      return {
        id: obj.id,
        webUrl: obj.webUrl,
        thumbUrl: obj.thumbUrl || obj.webUrl,
        width: obj.width,
        height: obj.height,
        settings: obj.settings
          ? {
              scale: obj.settings.scale ?? 1,
              positionX: obj.settings.positionX ?? 0,
              positionY: obj.settings.positionY ?? 0,
              ...(obj.settings.cropX !== undefined && { cropX: obj.settings.cropX }),
              ...(obj.settings.cropY !== undefined && { cropY: obj.settings.cropY }),
              ...(obj.settings.cropWidth !== undefined && { cropWidth: obj.settings.cropWidth }),
              ...(obj.settings.cropHeight !== undefined && { cropHeight: obj.settings.cropHeight }),
            }
          : { ...DEFAULT_IMG_SETTINGS },
      }
    })
    .filter((img): img is GalleryImage => img !== null)
}

interface GuestInfo {
  id: string
  name: string | null
  relation: string | null
  honorific: string | null
  introGreeting: string | null
  customMessage: string | null
}

interface InvitationClientTheSimpleProps {
  invitation: Invitation
  content: unknown
  isPaid: boolean
  isPreview?: boolean
  overrideColorTheme?: string
  overrideFontStyle?: string
  skipIntro?: boolean
  guestInfo?: GuestInfo | null
  isSample?: boolean
}

const TS_FIT_BASE = 390
const TS_FIT_GUTTER = 52 // .ts-sec 좌우 여백 26px × 2
// 바로 바깥 상자(청첩장 루트)에 --ts-fit 을 넣음 — <html>에 넣으면 React 하이드레이션 불일치 경고
const TS_FIT_SCRIPT = `(function(){try{var s=document.currentScript,r=s&&s.parentElement;if(!r)return;var de=document.documentElement;var w=Math.min(de.clientWidth||window.innerWidth||${TS_FIT_BASE},${TS_FIT_BASE});r.style.setProperty('--ts-fit',String(Math.min(1,(w-${TS_FIT_GUTTER})/${TS_FIT_BASE - TS_FIT_GUTTER})))}catch(e){}})()`

/**
 * THE SIMPLE 템플릿 전용 게스트 뷰 클라이언트 컴포넌트.
 *
 * 에디터와 동일한 TheSimplePreview 컴포넌트를 공개 페이지에서 재사용합니다.
 * 저장된 invitation.content 가 이미 `TheSimpleInvitationData` 형태이므로
 * 최소한의 정규화만 거쳐서 그대로 넘깁니다.
 */
export default function InvitationClientTheSimple({
  invitation,
  content,
  isPaid,
  isPreview,
}: InvitationClientTheSimpleProps) {
  // content 가 null 이거나 잘못 파싱된 경우를 대비한 최소 fallback
  const data: TheSimpleInvitationData = normalizeTheSimpleData(content, invitation)
  const hasCover = (data.coverVariant ?? 0) > 0

  // 오프닝 사진 먼저 받기 — 서버 렌더 때 <head>에 preload(우선순위 high)로 넣어 폰트·스크립트보다 먼저 받게.
  // 표지(탭해서 열기)가 있으면 본문은 탭한 뒤에야 그려지므로, 표지를 보는 동안 미리 받아 두는 효과.
  // 화면에 실제로 그려지는 주소(intro.photo.url)와 똑같아야 중복 다운로드가 없음. V8은 사진 없는 인트로.
  const openingPhotoUrl = (() => {
    const introId = data.sectionOrder.find((id) => getSectionType(id) === 'intro' && !data.hiddenSections?.includes(id))
    if (!introId || (data.sectionVariants[introId] ?? 1) === 8) return undefined
    return data.sections.intro?.photo?.url || undefined
  })()
  if (openingPhotoUrl) preload(openingPhotoUrl, { as: 'image', fetchPriority: 'high' })

  // 좁은 폰 줄바꿈 고정 — 디자인 기준 폭은 390px(편집화면 미리보기와 같음). 폰이 390보다 좁으면 글 칸(폭 − 좌우 여백 52px)이
  // 좁아져 줄바꿈이 달라지므로, 글자 크기를 그 비율만큼 줄여 편집화면과 같은 자리에서 줄바꿈되게 한다 (390 이상 폰은 그대로 1).
  // 첫 화면부터 맞도록 HTML 안 인라인 스크립트로 먼저 넣고, 회전·창 크기 변경은 effect에서 갱신.
  // 띄어쓰기 보정(--ts-ws): 일부 폰트(리디바탕 등)는 글자를 줄여도 띄어쓰기 폭이 같은 비율로 줄지 않아 문장이 ~1% 길어짐
  //   → 기준(13px)과 줄인 크기의 띄어쓰기 폭을 실제로 재서, 모자라거나 넘치는 만큼 word-spacing 으로 맞춤 (차이 없으면 0)
  const fitFontFamily = resolveKoreanFontFamily(data.fontStyle)
  const fitRootRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = fitRootRef.current
    if (!root) return
    let seq = 0
    const apply = () => {
      const de = document.documentElement
      const w = Math.min(de.clientWidth || window.innerWidth || TS_FIT_BASE, TS_FIT_BASE)
      const fit = Math.min(1, (w - TS_FIT_GUTTER) / (TS_FIT_BASE - TS_FIT_GUTTER))
      root.style.setProperty('--ts-fit', String(fit))
      const my = ++seq
      if (fit >= 1) {
        root.style.removeProperty('--ts-ws')
        return
      }
      document.fonts?.ready.then(() => {
        if (my !== seq) return
        const probe = document.createElement('span')
        probe.style.cssText = `position:absolute;left:-9999px;top:0;visibility:hidden;white-space:pre;font-family:${fitFontFamily}`
        document.body.appendChild(probe)
        const spaceAt = (px: number) => {
          probe.style.fontSize = `${px}px`
          probe.textContent = '가 가'
          const a = probe.getBoundingClientRect().width
          probe.textContent = '가가'
          return a - probe.getBoundingClientRect().width
        }
        const base = 13
        const diff = spaceAt(base) * fit - spaceAt(base * fit)
        probe.remove()
        // em 단위로 넣어 글자 크기가 다른 곳에도 비례 적용
        root.style.setProperty('--ts-ws', `${(diff / (base * fit)).toFixed(4)}em`)
      })
    }
    apply()
    window.addEventListener('resize', apply)
    return () => {
      seq++
      window.removeEventListener('resize', apply)
      root.style.removeProperty('--ts-fit')
      root.style.removeProperty('--ts-ws')
    }
  }, [fitFontFamily])

  const [coverOpen, setCoverOpen] = useState(false)
  const [overlayFading, setOverlayFading] = useState(false)
  const [overlayGone, setOverlayGone] = useState(false)
  const [curtainRevealed, setCurtainRevealed] = useState(false)
  const audioRef = useRef<HTMLAudioElement>(null)
  const bgmWasPlayingRef = useRef(false)
  const bgmFadeTimer = useRef<ReturnType<typeof setInterval> | null>(null)
  const hasBgm = data.bgm?.enabled && !!data.bgm?.url
  const [showDdayPopup, setShowDdayPopup] = useState(false)

  // 동영상 재생 시: BGM 상태 저장 → 페이드아웃 → 일시정지
  const handleVideoPlay = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    bgmWasPlayingRef.current = !audio.paused
    if (audio.paused) return
    if (bgmFadeTimer.current) { clearInterval(bgmFadeTimer.current); bgmFadeTimer.current = null }
    const startVol = audio.volume
    const steps = 10
    let step = 0
    bgmFadeTimer.current = setInterval(() => {
      step++
      audio.volume = Math.max(0, startVol * (1 - step / steps))
      if (step >= steps) {
        if (bgmFadeTimer.current) clearInterval(bgmFadeTimer.current)
        bgmFadeTimer.current = null
        audio.pause()
        audio.volume = startVol
      }
    }, 50)
  }, [])

  // 동영상 종료/닫기/화면이탈 시: 저장된 상태가 재생 중이었으면 페이드인 복구
  const handleVideoStop = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    if (bgmFadeTimer.current) { clearInterval(bgmFadeTimer.current); bgmFadeTimer.current = null }
    const saved = localStorage.getItem('musicEnabled')
    if (saved === 'false') { bgmWasPlayingRef.current = false; return }
    if (bgmWasPlayingRef.current) {
      audio.volume = 0
      audio.play().catch(() => {})
      const steps = 15
      let step = 0
      bgmFadeTimer.current = setInterval(() => {
        step++
        audio.volume = Math.min(1, step / steps)
        if (step >= steps) {
          if (bgmFadeTimer.current) clearInterval(bgmFadeTimer.current)
          bgmFadeTimer.current = null
        }
      }, 47)
      bgmWasPlayingRef.current = false
    }
  }, [])

  const handleCoverOpen = useCallback(() => {
    setCoverOpen(true)
    // 커버 콘텐츠가 사라진 뒤 검정 오버레이를 fade out
    setOverlayFading(true)
    setTimeout(() => setOverlayGone(true), 800)
    // 커버 열린 후 800ms 딜레이로 D-Day 팝업 표시
    if (data.ddayPopup?.enabled) {
      setTimeout(() => setShowDdayPopup(true), 800)
    }
  }, [data.ddayPopup?.enabled])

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

  // 커버가 없으면 즉시 D-Day 팝업 표시
  useEffect(() => {
    if (!hasCover && data.ddayPopup?.enabled) {
      const t = setTimeout(() => setShowDdayPopup(true), 800)
      return () => clearTimeout(t)
    }
  }, [hasCover, data.ddayPopup?.enabled])

  // 동영상 전체화면 진입/이탈 시 스크롤 위치 보존.
  //  - 전체화면은 (특히 iOS/카카오톡 인앱) 화면을 가로로 회전시키고, 세로 복귀 시 zoom 스케일
  //    레이아웃이 리플로우되며 스크롤이 맨 위(오프닝)로 튄다.
  //  - 카카오톡 안드로이드 WebView는 fullscreenchange를 안 쏘는 경우가 많아, 이벤트에만 의존하지
  //    않고 (1) 평소 스크롤 위치를 계속 추적 → (2) 세로로 복귀할 때 그 위치로 복원한다.
  useEffect(() => {
    let lastY = 0
    let restoring = false
    const track = () => { if (!restoring) lastY = window.scrollY || 0 }
    const restore = () => {
      restoring = true
      const y = lastY
      const doRestore = () => window.scrollTo(0, y)
      doRestore()
      requestAnimationFrame(doRestore)
      const timers = [60, 200, 450, 800, 1200].map((ms) => setTimeout(doRestore, ms))
      setTimeout(() => { restoring = false }, 1300)
      return timers
    }
    // 세로 화면으로 돌아왔을 때만 복원(전체화면 진입=가로 전환 시엔 건드리지 않음)
    const onOrient = () => {
      setTimeout(() => {
        if (window.innerHeight >= window.innerWidth) restore()
      }, 50)
    }
    // 이벤트를 쏘는 브라우저(iOS <video>/데스크톱)에서는 더 정확히 처리
    const save = () => { lastY = window.scrollY || 0 }
    const onFsChange = () => {
      const fsEl = document.fullscreenElement || (document as unknown as { webkitFullscreenElement?: Element }).webkitFullscreenElement
      if (fsEl) save()
      else restore()
    }
    window.addEventListener('scroll', track, { passive: true })
    window.addEventListener('orientationchange', onOrient)
    document.addEventListener('fullscreenchange', onFsChange)
    document.addEventListener('webkitfullscreenchange', onFsChange as EventListener)
    document.addEventListener('webkitbeginfullscreen', save, true)
    document.addEventListener('webkitendfullscreen', restore, true)
    return () => {
      window.removeEventListener('scroll', track)
      window.removeEventListener('orientationchange', onOrient)
      document.removeEventListener('fullscreenchange', onFsChange)
      document.removeEventListener('webkitfullscreenchange', onFsChange as EventListener)
      document.removeEventListener('webkitbeginfullscreen', save, true)
      document.removeEventListener('webkitendfullscreen', restore, true)
    }
  }, [])

  const coverData = {
    groomName: data.groom.name,
    brideName: data.bride.name,
    groomNameEn: data.groom.nameEn || '',
    brideNameEn: data.bride.nameEn || '',
    weddingDate: data.wedding?.showDate === false ? '' : data.wedding.date,
    weddingTime: data.wedding?.showDate === false ? '' : data.wedding.timeDisplay,
    venueName: data.wedding?.showVenue === false ? '' : data.wedding.venue.name,
    venueHall: data.wedding?.showVenue === false ? '' : data.wedding.venue.hall,
  }

  return (
    <div
      ref={fitRootRef}
      suppressHydrationWarning
      style={{
        background: '#f5f5f4',
        minHeight: '100vh',
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <script dangerouslySetInnerHTML={{ __html: TS_FIT_SCRIPT }} />
      {/* 워터마크 배너 */}
      {!isPaid && !isPreview && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, zIndex: 10000,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '10px 16px', backgroundColor: 'rgba(0, 0, 0, 0.9)',
        }}>
          <span style={{ color: 'rgba(255, 255, 255, 0.95)', fontSize: '13px', fontWeight: 500 }}>
            결제 후 워터마크가 제거됩니다
          </span>
        </div>
      )}

      {/* Cover overlay */}
      {hasCover && !overlayGone && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 9999,
            display: 'flex',
            justifyContent: 'center',
            background: data.coverVariant === 5 ? 'transparent' : '#000',
            opacity: overlayFading ? 0 : 1,
            transition: overlayFading ? 'opacity 0.8s ease-out' : 'none',
            pointerEvents: coverOpen ? 'none' : 'auto',
          }}
        >
          <div style={{ width: '390px', zoom: 'min(calc(100vw / 390), 1.103)', height: '100%' }}>
            <TapToOpenCover
              variant={data.coverVariant!}
              data={coverData}
              onOpen={handleCoverOpen}
              onStartOpen={() => setCurtainRevealed(true)}
            />
          </div>
        </div>
      )}

      <WatermarkOverlay
        isPaid={isPaid || !!isPreview}
        style={{
          width: '390px',
          zoom: 'min(calc(100vw / 390), 1.103)',
          background: data.plainBg || '#fff',
          position: 'relative',
        }}
      >
        {(!hasCover || coverOpen || curtainRevealed) && <TheSimplePreview data={data} skipIntroBgFade={hasCover} onVideoPlay={handleVideoPlay} onVideoStop={handleVideoStop} lazyImages />}
      </WatermarkOverlay>

      {/* 네비게이션 (GuestFloatingButton) */}
      {(!hasCover || coverOpen) && !isPreview && (() => {
        const contacts = [
          data.groom.phone && { name: data.groom.name, phone: data.groom.phone, role: '신랑', side: 'groom' as const },
          data.bride.phone && { name: data.bride.name, phone: data.bride.phone, role: '신부', side: 'bride' as const },
          data.sections.family?.groomFather?.phone && { name: data.sections.family.groomFather.name, phone: data.sections.family.groomFather.phone, role: '아버지', side: 'groom' as const },
          data.sections.family?.groomMother?.phone && { name: data.sections.family.groomMother.name, phone: data.sections.family.groomMother.phone, role: '어머니', side: 'groom' as const },
          data.sections.family?.brideFather?.phone && { name: data.sections.family.brideFather.name, phone: data.sections.family.brideFather.phone, role: '아버지', side: 'bride' as const },
          data.sections.family?.brideMother?.phone && { name: data.sections.family.brideMother.name, phone: data.sections.family.brideMother.phone, role: '어머니', side: 'bride' as const },
        ].filter(Boolean) as { name: string; phone: string; role: string; side: 'groom' | 'bride' }[]

        const mapAccounts = (arr: { bank: string; number: string; holder: string }[] | undefined, name: string, role: string, side: 'groom' | 'bride') =>
          (arr || []).filter(a => a.bank && a.number).map(a => ({
            name: a.holder || name,
            bank: { bank: a.bank, account: a.number, holder: a.holder, enabled: true },
            role,
            side,
          }))

        const accounts = [
          ...mapAccounts(data.sections.account?.groom, data.groom.name, '신랑', 'groom'),
          ...mapAccounts(data.sections.account?.bride, data.bride.name, '신부', 'bride'),
          ...mapAccounts(data.sections.account?.groomFather, data.sections.account?.groomFatherName || '아버지', '아버지', 'groom'),
          ...mapAccounts(data.sections.account?.groomMother, data.sections.account?.groomMotherName || '어머니', '어머니', 'groom'),
          ...mapAccounts(data.sections.account?.brideFather, data.sections.account?.brideFatherName || '아버지', '아버지', 'bride'),
          ...mapAccounts(data.sections.account?.brideMother, data.sections.account?.brideMotherName || '어머니', '어머니', 'bride'),
        ]

        const transport = data.sections.direction?.transport
        const directions = transport ? {
          car: transport.car || '',
          bus: transport.bus,
          subway: transport.subway,
          train: transport.train,
          expressBus: transport.expressBus,
          extraInfoEnabled: !!transport.custom,
          extraInfoText: transport.custom,
          extraInfoTitle: transport.customLabel,
        } : undefined

        const rsvpEnabled = !data.hiddenSections.includes('rsvp')

        const themeColors = {
          primary: data.pointColor || '#B8A88A',
          cardBg: data.cardBg || '#f5f5f5',
          sectionBg: data.tintedColor || '#FAF8F5',
          text: '#1a1a1a',
          gray: '#6b7280',
          background: '#ffffff',
        }

        // thumbnail for share
        const thumbUrl = (() => {
          const meta = data.meta
          if (meta?.kakaoThumbnail) {
            return typeof meta.kakaoThumbnail === 'string' ? meta.kakaoThumbnail : meta.kakaoThumbnail.url
          }
          if (meta?.ogImage) {
            return typeof meta.ogImage === 'string' ? meta.ogImage : meta.ogImage.url
          }
          return ''
        })()

        return (
          <GuestFloatingButton
            themeColors={themeColors}
            fonts={{ displayKr: data.fontStyle || 'Pretendard' }}
            navStyle={data.navStyle || 'hamburger'}
            language={data.language}
            showShare={data.showFooterShare !== false}
            showLocation={data.wedding?.showVenue !== false}
            invitation={{
              venue_name: data.wedding.venue.name,
              venue_address: data.wedding.venue.address,
              contacts,
              accounts,
              directions,
              rsvpEnabled,
              rsvpMealOption: data.sections.rsvp?.showMealOption,
              rsvpAfterPartyOption: data.sections.rsvp?.showAfterPartyOption,
              rsvpOptionTitles: data.sections.rsvp?.optionTitles,
              rsvpShuttleOption: data.sections.rsvp?.showShuttleOption,
              rsvpPhoneOption: data.sections.rsvp?.showPhoneOption,
              rsvpSideDetail: data.sections.rsvp?.showSideDetail,
              rsvpSideDetailOptions: data.sections.rsvp?.sideDetailOptions,
              rsvpNotice: data.sections.rsvp?.rsvpNotice,
              rsvpMessagePlaceholder: data.sections.rsvp?.messagePlaceholder,
              accountNotice: data.sections.account?.guide,
              invitationId: data.id,
              groomName: data.groom.name,
              brideName: data.bride.name,
              weddingDate: data.wedding?.showDate !== false ? data.wedding.date : '',
              weddingTime: data.wedding?.showDate !== false ? (data.wedding.timeDisplay || data.wedding.time) : '',
              thumbnailUrl: thumbUrl,
              shareTitle: data.meta?.title,
              shareDescription: data.meta?.description,
              kakaoThumbnailRatio: data.meta?.kakaoThumbnailRatio,
            }}
          />
        )
      })()}

      {/* BGM */}
      {hasBgm && (
        <>
          <audio ref={audioRef} loop preload="none">
            <source src={data.bgm!.url} type="audio/mpeg" />
          </audio>
          <MusicToggle
            audioRef={audioRef}
            shouldAutoPlay={(!hasCover || coverOpen) && data.bgm?.autoplay === true}
            showNotification={data.bgm?.showNotification}
            notificationText={data.bgm?.notificationText}
          />
        </>
      )}

      {/* D-Day 팝업 */}
      {showDdayPopup && data.ddayPopup?.enabled && data.wedding?.showDate !== false && (
        <DdayPopupOverlay
          data={data.ddayPopup}
          weddingDate={data.wedding.date}
          onDismiss={() => setShowDdayPopup(false)}
          pointColor={data.pointColor}
          fontFamily={resolveKoreanFontFamily(data.fontStyle)}
        />
      )}
    </div>
  )
}

/**
 * 저장된 content 가 예상 스키마와 다를 경우를 방지하기 위한 보정.
 * - 필수 필드 기본값 채움
 * - invitation 테이블의 컬럼 값으로 누락된 필드 보완
 */
function normalizeTheSimpleData(
  content: unknown,
  invitation: Invitation
): TheSimpleInvitationData {
  const c = (content && typeof content === 'object' ? content : {}) as Partial<TheSimpleInvitationData>

  const DEFAULT_ORDER = [
    'intro',
    'greeting',
    'couple',
    'lovestory',
    'info',
    'direction',
    'interview',
    'gallery',
    'video',
    'guide',
    'account',
    'rsvp',
    'guestbook',
    'thanks',
  ]

  const defaultSections = {
    intro: { eyebrow: 'The Simple · Invitation', title: 'THE SIMPLE', body: '' },
    greeting: { label: 'Invitation', title: '초대합니다', body: '' },
    couple: {
      eyebrow: 'The Couple',
      groom: { role: 'Groom', bio: '' },
      bride: { role: 'Bride', bio: '' },
    },
    info: { eyebrow: 'Wedding Date', timeLabel: 'Time', placeLabel: 'Place' },
    direction: { eyebrow: 'Direction' },
    interview: { eyebrow: 'Q&A', items: [] as { question: string; answer: string }[] },
    guide: {
      eyebrow: 'Guide',
      items: [] as { label: string; title: string; body: string; link?: string }[],
    },
    account: {
      eyebrow: 'Account',
      guide: '',
      groom: [] as { bank: string; number: string; holder: string }[],
      bride: [] as { bank: string; number: string; holder: string }[],
      groomFather: [] as { bank: string; number: string; holder: string }[],
      groomMother: [] as { bank: string; number: string; holder: string }[],
      brideFather: [] as { bank: string; number: string; holder: string }[],
      brideMother: [] as { bank: string; number: string; holder: string }[],
    },
    lovestory: { eyebrow: 'Love Story', items: [] as { body: string; photo1?: unknown; photo2?: unknown }[] },
    video: { eyebrow: 'Video', url: '' },
    rsvp: { title: 'R.S.V.P.', body: '참석 여부를 전해주시면\n정성껏 준비하겠습니다.' },
    thanks: { mark: 'Thank You', title: '', body: '' },
  }

  const sectionsRaw = {
    ...defaultSections,
    ...(c.sections || {}),
  } as TheSimpleInvitationData['sections']

  // couple.groom/bride.photo + photos 정규화 (기존 데이터에 photo/photos 없을 수 있음)
  const coupleRaw = sectionsRaw.couple as TheSimpleInvitationData['sections']['couple'] & {
    groom: { photo?: unknown; photos?: unknown }
    bride: { photo?: unknown; photos?: unknown }
  }
  const introRaw = sectionsRaw.intro as TheSimpleInvitationData['sections']['intro'] & {
    photo?: unknown
  }
  // lovestory items 정규화 (각 아이템의 photo1/photo2 정규화)
  const lovestoryRaw = sectionsRaw.lovestory as { eyebrow?: string; items?: unknown[] }
  const normalizedLsItems = Array.isArray(lovestoryRaw?.items)
    ? lovestoryRaw.items.map((raw: unknown) => {
        const item = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
        return {
          title: typeof item.title === 'string' ? item.title : undefined,
          body: typeof item.body === 'string' ? item.body : '',
          photo1: normalizePhoto(item.photo1),
          photo2: normalizePhoto(item.photo2),
        }
      })
    : []

  const sections: TheSimpleInvitationData['sections'] = {
    ...sectionsRaw,
    intro: {
      ...sectionsRaw.intro,
      photo: normalizePhoto(introRaw.photo),
    },
    couple: {
      ...sectionsRaw.couple,
      groom: {
        ...sectionsRaw.couple.groom,
        photo: normalizePhoto(coupleRaw.groom?.photo),
        photos: normalizePhotos(coupleRaw.groom?.photos, coupleRaw.groom?.photo),
      },
      bride: {
        ...sectionsRaw.couple.bride,
        photo: normalizePhoto(coupleRaw.bride?.photo),
        photos: normalizePhotos(coupleRaw.bride?.photos, coupleRaw.bride?.photo),
      },
    },
    lovestory: {
      eyebrow: lovestoryRaw?.eyebrow || 'Love Story',
      items: normalizedLsItems,
      toggle: (sectionsRaw.lovestory as { toggle?: { enabled: boolean; label: string; style?: number } }).toggle,
      bodyAlign: (sectionsRaw.lovestory as { bodyAlign?: 'left' | 'center' | 'right' }).bodyAlign,
    },
  }

  // galleries 정규화 (각 인스턴스별 이미지 settings 채움)
  const rawGalleries = (c.galleries || { gallery: [] }) as Record<string, unknown>
  const galleries: Record<string, GalleryImage[]> = {}
  for (const [key, value] of Object.entries(rawGalleries)) {
    galleries[key] = normalizeGalleryImages(value)
  }
  if (!galleries.gallery) galleries.gallery = []

  return {
    id: invitation.id,
    slug: invitation.slug || undefined,
    groom: {
      name: c.groom?.name || invitation.groom_name || '',
      phone: c.groom?.phone || invitation.contact_groom || '',
      nameEn: c.groom?.nameEn || undefined,
    },
    bride: {
      name: c.bride?.name || invitation.bride_name || '',
      phone: c.bride?.phone || invitation.contact_bride || '',
      nameEn: c.bride?.nameEn || undefined,
    },
    wedding: {
      date: c.wedding?.date || invitation.wedding_date || '2026-05-16',
      time: c.wedding?.time || '13:00',
      timeDisplay: c.wedding?.timeDisplay || invitation.wedding_time || '오후 1시',
      venue: {
        name: c.wedding?.venue?.name || invitation.venue_name || '',
        hall: c.wedding?.venue?.hall || '',
        address: c.wedding?.venue?.address || invitation.venue_address || '',
      },
      // 하객용 표시 옵션 (미설정=표시). 저장값 그대로 전달.
      showDate: c.wedding?.showDate,
      showVenue: c.wedding?.showVenue,
    },
    sections,
    sectionOrder: c.sectionOrder && c.sectionOrder.length > 0 ? c.sectionOrder : DEFAULT_ORDER,
    sectionVariants: (() => {
      // 구 variant 번호 하위호환 (9-variant → 5-variant 전환)
      // 새 체계에서 유효한 범위는 1~5. 6 이상은 구 체계이므로 매핑 필요.
      // 6(풀슬라이드)→2, 7(커스텀)→5, 8(시네마)→3, 9(커스텀)→5, 10(슬라이드)→2
      const GALLERY_OLD_MAP: Record<number, number> = {
        6: 2,   // 풀슬라이드(구) → V2 슬라이드쇼
        7: 5,   // 커스텀(구) → V5 혼합
        8: 3,   // 시네마틱(구) → V3 가로전용
        9: 5,   // 커스텀(구) → V5 혼합
        10: 2,  // 슬라이드쇼(구) → V2 슬라이드쇼
      }
      const raw = c.sectionVariants && Object.keys(c.sectionVariants).length > 0
        ? { ...c.sectionVariants }
        : Object.fromEntries(DEFAULT_ORDER.map((id) => [id, 1]))
      // gallery 인스턴스 중 범위 밖(>5) variant 번호만 매핑
      for (const key of Object.keys(raw)) {
        const isGallery = key === 'gallery' || key.startsWith('gallery-')
        if (isGallery && raw[key] > 5) {
          raw[key] = GALLERY_OLD_MAP[raw[key]] ?? 5
        }
      }
      return raw
    })(),
    hiddenSections: c.hiddenSections || [],
    hiddenDividers: c.hiddenDividers || [],
    galleries,
    galleryRowPatterns: (c as Record<string, unknown>).galleryRowPatterns as Record<string, number[]> | undefined,
    galleryShowMoreRow: (c as Record<string, unknown>).galleryShowMoreRow as Record<string, number> | undefined,
    galleryEyebrows: (c as Record<string, unknown>).galleryEyebrows as Record<string, string> | undefined,
    coverVariant: typeof c.coverVariant === 'number' ? c.coverVariant : 0,
    dividerVariant: c.dividerVariant ?? 1,
    pointColor: c.pointColor,
    cardBg: typeof c.cardBg === 'string' ? c.cardBg : undefined,
    sectionBgMode: c.sectionBgMode || 'plain',
    tintedColor: c.tintedColor,
    plainBg: typeof (c as Record<string, unknown>).plainBg === 'string' ? (c as Record<string, unknown>).plainBg as string : undefined,
    sectionBgMap: (c as Record<string, unknown>).sectionBgMap as Record<string, 'default' | 'tinted'> | undefined,
    lightboxVariant: typeof c.lightboxVariant === 'number' ? c.lightboxVariant : 1,
    galleryZoomEnabled: typeof c.galleryZoomEnabled === 'boolean' ? c.galleryZoomEnabled : undefined,
    displayFont: c.displayFont,
    fontStyle: c.fontStyle,
    fontScale: typeof c.fontScale === 'number' ? c.fontScale : 1,
    // 미설정(기존 청첩장)이면 undefined 유지 → 렌더에서 fontScale로 fallback (하위 호환)
    introFontScale: typeof (c as Record<string, unknown>).introFontScale === 'number' ? (c as Record<string, unknown>).introFontScale as number : undefined,
    eyebrowScale: typeof (c as Record<string, unknown>).eyebrowScale === 'number' ? (c as Record<string, unknown>).eyebrowScale as number : 1,
    sectionSpacing: typeof c.sectionSpacing === 'number' ? c.sectionSpacing : 1,
    navStyle: ((c as Record<string, unknown>).navStyle as 'hamburger' | 'bottom-nav' | 'bottom-mini') || 'hamburger',
    // 영어권 옵션 (미설정=기존 청첩장 → undefined 유지 → ko/공유표시 기본 동작)
    language: c.language === 'en' ? 'en' : c.language === 'ko' ? 'ko' : undefined,
    showFooterShare: typeof c.showFooterShare === 'boolean' ? c.showFooterShare : undefined,
    bgm: c.bgm ? {
      enabled: !!c.bgm.enabled,
      url: c.bgm.url || '',
      autoplay: c.bgm.autoplay !== false,
      showNotification: !!c.bgm.showNotification,
      notificationText: c.bgm.notificationText || '',
    } : undefined,
    ddayPopup: normalizeDdayPopup(c.ddayPopup),
    meta: {
      title: c.meta?.title || '',
      description: c.meta?.description || '',
      ogImage: c.meta?.ogImage || '',
      ...(c.meta?.kakaoThumbnail && { kakaoThumbnail: c.meta.kakaoThumbnail }),
      ...(c.meta?.ogImageCropped && { ogImageCropped: c.meta.ogImageCropped }),
      ...(c.meta?.kakaoThumbnailCropped && { kakaoThumbnailCropped: c.meta.kakaoThumbnailCropped }),
      ...(c.meta?.kakaoThumbnailRatio && { kakaoThumbnailRatio: c.meta.kakaoThumbnailRatio }),
    },
  }
}
