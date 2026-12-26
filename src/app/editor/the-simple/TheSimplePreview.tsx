'use client'

import { Fragment, createContext, useContext, useMemo, useRef, useEffect, useLayoutEffect, useState, useCallback } from 'react'
import type { TheSimpleInvitationData, ImageWithSettings, TheSimpleImageSettings, GalleryImage } from './page'
import { getSectionType } from './utils'
import { useCroppedImageStyle, getImageCropStyleFallback } from '@/hooks/useCroppedImageStyle'
import { useVisible } from '@/lib/imageLoading'
import { DISPLAY_FONTS, resolveDisplayFontFamily, resolveKoreanFontFamily } from './fontOptions'
import { loadKakaoMapSDK } from '@/lib/geunnalKakaoMap'
import { ParkingIcon, BusIcon, SubwayIcon, TrainIcon, ExpressBusIcon, InfoIcon } from '@/components/parents/icons'
import { sanitizeTextForRender } from '@/lib/utils'
import GuestFloatingButton from '@/components/invitation/GuestFloatingButton'
import { YouTubeLite } from '@/components/invitation/YouTubeLite'
import ZoomableImage from '@/components/invitation/ZoomableImage'
import './the-simple-preview.css'
import '@/components/dday/dday-popup.css'
import { parseDateOnly } from '@/lib/dateOnly'
import GuestbookOwnActions, { GuestbookPasswordField } from '@/components/invitation/GuestbookOwnActions'
import { saveKeyFromResponse } from '@/lib/guestbookKeys'

/* ── AutoFitGroup + AutoFitText: 양가 부모님 이름 넘침 방지 (모듈 레벨) ── */
function AutoFitGroup({ children, className, style }: {
  children: React.ReactNode
  className?: string
  style?: React.CSSProperties
}) {
  const groupRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = groupRef.current
    if (!el) return

    const fit = () => {
      const outers = el.querySelectorAll<HTMLDivElement>('[data-autofit]')
      if (outers.length === 0) return

      outers.forEach(outer => {
        const inner = outer.querySelector<HTMLSpanElement>(':scope > span')
        if (inner) inner.style.transform = 'none'
      })

      let minScale = 1
      outers.forEach(outer => {
        const inner = outer.querySelector<HTMLSpanElement>(':scope > span')
        if (!inner) return
        const ow = outer.clientWidth
        const iw = inner.scrollWidth
        if (iw > ow && iw > 0) {
          minScale = Math.min(minScale, ow / iw)
        }
      })

      if (minScale < 1) {
        outers.forEach(outer => {
          const inner = outer.querySelector<HTMLSpanElement>(':scope > span')
          if (inner) inner.style.transform = `scale(${minScale})`
        })
      }
    }
    fit()

    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  })

  return <div ref={groupRef} className={className} style={style}>{children}</div>
}

function AutoFitText({ children, className, style }: {
  children: React.ReactNode
  className?: string
  style?: React.CSSProperties
}) {
  return (
    <div data-autofit className={className} style={{ ...style, overflow: 'hidden' }}>
      <span style={{ display: 'inline-block', whiteSpace: 'nowrap', transformOrigin: 'left center' }}>
        {children}
      </span>
    </div>
  )
}

interface TheSimplePreviewProps {
  data: TheSimpleInvitationData
  fullscreen?: boolean
  /** 커버가 활성화된 상태 — 인트로 배경 fade-in 생략 (즉시 표시) */
  skipIntroBgFade?: boolean
  /** 동영상 재생 시작 콜백 (BGM 페이드아웃 등) */
  onVideoPlay?: () => void
  /** 동영상 종료/닫기 콜백 (BGM 페이드인 등) */
  onVideoStop?: () => void
  /** 하객 페이지 전용 — 오프닝 사진 외 사진은 섹션이 화면 가까이 올 때 받기 (에디터 미리보기는 즉시) */
  lazyImages?: boolean
}

/* ==========================================================================
 * useContainedOverlay — 에디터 폰 프레임 안에서 모달 오버레이 위치 고정
 * 스크롤 컨테이너를 찾아 absolute 포지셔닝 + 스크롤 잠금 처리.
 * 게스트 뷰(전체 화면)에서는 position:fixed가 유지됨.
 * ========================================================================== */
function useContainedOverlay(
  ref: React.RefObject<HTMLDivElement | null>,
  isOpen: boolean,
) {
  useEffect(() => {
    if (!isOpen || !ref.current) return
    const el = ref.current

    // 가장 가까운 overflow-y:auto/scroll 부모 찾기
    let scrollParent: HTMLElement | null = el.parentElement
    while (scrollParent) {
      const ov = getComputedStyle(scrollParent).overflowY
      if (ov === 'auto' || ov === 'scroll') break
      scrollParent = scrollParent.parentElement
    }

    // body/html이 아닌 스크롤 컨테이너 = 에디터 폰 프레임
    if (
      scrollParent &&
      scrollParent !== document.documentElement &&
      scrollParent !== document.body
    ) {
      // transform 조상이 있는지 확인
      let hasTransform = false
      let tp: HTMLElement | null = scrollParent
      while (tp) {
        if (getComputedStyle(tp).transform !== 'none') { hasTransform = true; break }
        tp = tp.parentElement
      }

      if (hasTransform) {
        // 모바일: transform이 있으면 CSS position:fixed + inset:0 이 transform 컨테이너를 채움
        // 스타일 오버라이드 하지 않고 스크롤만 잠금
      } else {
        // 데스크톱: transform 없으므로 스크롤 컨테이너의 뷰포트 좌표로 fixed 배치
        const rect = scrollParent.getBoundingClientRect()
        el.style.position = 'fixed'
        el.style.top = `${rect.top}px`
        el.style.left = `${rect.left}px`
        el.style.width = `${rect.width}px`
        el.style.height = `${rect.height}px`
        el.style.zIndex = '9999'
        el.style.bottom = 'auto'
        el.style.right = 'auto'
      }

      const prev = scrollParent.style.overflowY
      scrollParent.style.overflowY = 'hidden'
      return () => {
        scrollParent!.style.overflowY = prev
      }
    }
    // 게스트 뷰: CSS의 position:fixed 그대로 사용
  }, [isOpen, ref])
}

/* ==========================================================================
 * IntersectionObserver 훅 — 한 번 화면에 들어오면 inView=true
 * ========================================================================== */
function useInView(threshold = 0.1): [(node: HTMLElement | null) => void, boolean] {
  const [inView, setInView] = useState(false)
  const ioRef = useRef<IntersectionObserver | null>(null)
  const ioScrollRef = useRef<IntersectionObserver | null>(null)

  // 언마운트 시 정리
  useEffect(() => () => {
    ioRef.current?.disconnect()
    ioScrollRef.current?.disconnect()
  }, [])

  // callback ref: 노드가 DOM에 붙는 순간 옵저버 생성
  const ref = useCallback((node: HTMLElement | null) => {
    ioRef.current?.disconnect()
    ioScrollRef.current?.disconnect()
    if (!node) return

    const markInView = () => {
      setInView(true)
      ioRef.current?.disconnect()
      ioScrollRef.current?.disconnect()
    }

    // 에디터 스크롤 컨테이너 찾기
    let scrollRoot: HTMLElement | null = null
    let sp: HTMLElement | null = node.parentElement
    while (sp) {
      if (sp !== document.documentElement && sp !== document.body &&
          /(auto|scroll)/.test(getComputedStyle(sp).overflowY)) {
        scrollRoot = sp
        break
      }
      sp = sp.parentElement
    }

    // 주 옵저버 (뷰포트)
    const io = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) markInView() },
      { threshold, rootMargin: '0px 0px -50% 0px' }
    )
    io.observe(node)
    ioRef.current = io

    // 에디터 스크롤 컨테이너용 옵저버
    if (scrollRoot) {
      const ioScroll = new IntersectionObserver(
        ([entry]) => { if (entry.isIntersecting) markInView() },
        { root: scrollRoot, threshold, rootMargin: '0px 0px -50% 0px' }
      )
      ioScroll.observe(node)
      ioScrollRef.current = ioScroll
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return [ref, inView]
}

/* ==========================================================================
 * PhotoBox — 신랑/신부 사진 공통 렌더러
 * photo가 없으면 .ts-ph placeholder로 graceful fallback.
 * ========================================================================== */
type PhotoShape = 'circle' | 'square' | 'portrait' | 'arch'

interface PhotoBoxProps {
  photo?: ImageWithSettings
  shape: PhotoShape
  size: number | string
  className?: string
  rounded?: number
}

function PhotoBox({ photo, shape, size, className = '', rounded }: PhotoBoxProps) {
  const aspect = shape === 'arch' ? '5/7' : shape === 'portrait' ? '3/4' : '1/1'
  const radius = shape === 'circle' ? '50%' : shape === 'arch' ? '50% 50% 0 0 / 36% 36% 0 0' : rounded ?? 2
  const widthStyle = typeof size === 'number' ? `${size}px` : size

  const containerStyle: React.CSSProperties = {
    width: widthStyle,
    height: shape === 'arch' || shape === 'portrait' ? 'auto' : undefined,
    aspectRatio: aspect,
    borderRadius: radius,
    overflow: 'hidden',
    position: 'relative',
    flexShrink: 0,
  }

  if (!photo?.url) {
    return <div className={`ts-ph ${className}`} style={containerStyle} />
  }

  return (
    <CropBg
      src={photo.url}
      settings={photo.settings as TheSimpleImageSettings}
      className={className}
      style={containerStyle}
    />
  )
}

/* ==========================================================================
 * getPhotos — photos 배열 우선, 없으면 기존 photo를 배열로 변환
 * ========================================================================== */
function getPhotos(person: { photo?: ImageWithSettings; photos?: ImageWithSettings[] }): ImageWithSettings[] {
  if (person.photos && person.photos.length > 0) return person.photos
  if (person.photo) return [person.photo]
  return []
}

/* ==========================================================================
 * PhotoSlideBox — fade 기반 자동 슬라이드 커플 사진 컴포넌트
 * 1장 이하: 단일 PhotoBox, 2장 이상: fade auto-slide + dot indicators
 * ========================================================================== */
function PhotoSlideBox({
  photos,
  shape,
  size,
  className = '',
  rounded,
  delay = 0,
}: {
  photos: ImageWithSettings[]
  shape: PhotoShape
  size: number | string
  className?: string
  rounded?: number
  delay?: number
}) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [started, setStarted] = useState(delay === 0)
  const resetKey = useRef(0)
  const visRef = useRef<HTMLDivElement>(null)
  const visible = useVisible(visRef, photos.length > 1)

  // 초기 지연 타이머
  useEffect(() => {
    if (delay <= 0) return
    const t = setTimeout(() => setStarted(true), delay)
    return () => clearTimeout(t)
  }, [delay])

  // 자동 전환 (5초 간격) — resetKey 변경 시 타이머 재시작
  useEffect(() => {
    if (!started || !visible || photos.length <= 1) return
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % photos.length)
    }, 5000)
    return () => clearInterval(interval)
  }, [started, visible, photos.length, resetKey.current]) // eslint-disable-line react-hooks/exhaustive-deps

  // 클릭 시 다음 사진으로 전환 + 자동 슬라이드 타이머 리셋
  const handleClick = () => {
    setCurrentIndex((prev) => (prev + 1) % photos.length)
    resetKey.current += 1
  }

  // 1장 이하: 기존 PhotoBox와 동일
  if (photos.length <= 1) {
    return <PhotoBox photo={photos[0]} shape={shape} size={size} className={className} rounded={rounded} />
  }

  const aspect = shape === 'arch' ? '5/7' : shape === 'portrait' ? '3/4' : '1/1'
  const radius = shape === 'circle' ? '50%' : shape === 'arch' ? '50% 50% 0 0 / 36% 36% 0 0' : rounded ?? 2
  const widthStyle = typeof size === 'number' ? `${size}px` : size

  return (
    <div ref={visRef} className={className} style={{ position: 'relative', width: widthStyle, flexShrink: 0 }}>
      <div
        onClick={handleClick}
        style={{
          position: 'relative',
          width: '100%',
          aspectRatio: aspect,
          borderRadius: radius,
          overflow: 'hidden',
          cursor: 'pointer',
        }}
      >
        {photos.map((photo, i) => (
          <CropBg
            key={i}
            src={photo.url}
            settings={photo.settings as TheSimpleImageSettings}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              opacity: i === currentIndex ? 1 : 0,
              transition: 'opacity 0.8s ease-in-out',
            }}
          />
        ))}
      </div>
      {/* Dot indicators */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          gap: 4,
          marginTop: 6,
        }}
      >
        {photos.map((_, i) => (
          <div
            key={i}
            style={{
              width: 5,
              height: 5,
              borderRadius: '50%',
              background: i === currentIndex ? 'var(--ink, #333)' : 'var(--ink, #333)',
              opacity: i === currentIndex ? 0.7 : 0.2,
              transition: 'opacity 0.3s',
            }}
          />
        ))}
      </div>
    </div>
  )
}

/* ==========================================================================
 * 사진 순서 로딩 (하객 페이지 전용, lazyImages)
 * - 처음엔 오프닝 사진만 받고, 오프닝 사진을 다 받으면(최대 2.5초) 나머지 사진을 전부 뒤에서 미리 받음
 *   → 카톡 첫 진입 때 사진 수십 장이 한꺼번에 받아지며 오프닝 사진이 늦어지는 문제 방지
 *   → 갤러리 등 아래 사진도 스크롤해 내려가기 전에 미리 받아 둠 (스크롤 때 반쯤 그려진 사진 방지)
 * - 그 전에 빠르게 스크롤해 섹션(.ts-sec)이 화면 아래 약 1.5화면 안으로 들어오면 그 섹션은 바로 받음
 * - 사진 자체가 아니라 섹션을 감시: 가로 슬라이드(갤러리·커플 사진)의 화면 밖 장도 섹션이 가까워지면 같이 받아 넘길 때 비지 않게
 * - 한 번 가까워진 섹션은 기억 → 자동 슬라이드로 새로 그려지는 썸네일도 첫 프레임부터 바로 표시(깜빡임 없음)
 * ========================================================================== */
const LazyImagesContext = createContext(false)
const nearSections = typeof WeakSet !== 'undefined' ? new WeakSet<Element>() : null
const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

function useNearViewport(ref: React.RefObject<HTMLElement | null>, eager?: boolean): boolean {
  const lazy = useContext(LazyImagesContext) && !eager
  const [near, setNear] = useState(!lazy)
  const shown = near || !lazy
  useIsoLayoutEffect(() => {
    if (shown) return
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setNear(true)
      return
    }
    const target = (el.closest('.ts-sec, section') as HTMLElement | null) || el
    if (nearSections?.has(target)) {
      setNear(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          nearSections?.add(target)
          setNear(true)
          io.disconnect()
        }
      },
      { rootMargin: '1200px 0px 1200px 0px' }
    )
    io.observe(target)
    return () => io.disconnect()
  }, [shown, ref])
  return shown
}

/* ==========================================================================
 * GalleryImg — 갤러리 이미지 공통 렌더러 (imageSettings 적용)
 * ========================================================================== */
interface GalleryImgProps {
  src?: string | null
  settings?: TheSimpleImageSettings
  aspectRatio?: string | number
  className?: string
  style?: React.CSSProperties
  onClick?: () => void
}

function GalleryImg({ src, settings, aspectRatio = '1 / 1', className = '', style, onClick }: GalleryImgProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const near = useNearViewport(containerRef)
  const exactStyle = useCroppedImageStyle(near ? src ?? undefined : undefined, settings, containerRef)

  const containerStyle: React.CSSProperties = {
    aspectRatio: typeof aspectRatio === 'number' ? String(aspectRatio) : aspectRatio,
    background: '#eee',
    overflow: 'hidden',
    position: 'relative',
    cursor: onClick ? 'pointer' : undefined,
    ...style,
  }
  if (!src) return <div className={className} style={containerStyle} />
  if (!near) return <div ref={containerRef} className={className} onClick={onClick} style={containerStyle} />

  // 픽셀 정확값 우선, 없으면 fallback
  const bg = exactStyle || getImageCropStyleFallback(src, settings ?? { scale: 1, positionX: 0, positionY: 0 })
  return (
    <div
      ref={containerRef}
      className={className}
      onClick={onClick}
      style={{
        ...containerStyle,
        ...bg,
      }}
    />
  )
}

/* ==========================================================================
 * CropBg — 크롭 설정을 픽셀 정확하게 렌더링하는 배경 div
 * ========================================================================== */
interface CropBgProps {
  src: string
  settings?: TheSimpleImageSettings
  className?: string
  style?: React.CSSProperties
  /** 오프닝(인트로) 사진 — 지연 로딩 없이 바로 */
  eager?: boolean
}

function CropBg({ src, settings, className, style, eager }: CropBgProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const near = useNearViewport(containerRef, eager)
  const exactStyle = useCroppedImageStyle(near ? src : undefined, settings, containerRef)
  if (!near) return <div ref={containerRef} className={className} style={style} />
  const bg = exactStyle || getImageCropStyleFallback(src, settings ?? { scale: 1, positionX: 0, positionY: 0 })
  return <div ref={containerRef} className={className} style={{ ...bg, ...style }} />
}

/* ==========================================================================
 * SectionToggle — 접기/펼치기 토글 래퍼
 * ========================================================================== */
function SectionToggle({
  enabled,
  label,
  children,
  btnStyle = 1,
}: {
  enabled: boolean
  label: string
  children: React.ReactNode
  btnStyle?: number
}) {
  const [open, setOpen] = useState(!enabled) // 토글 비활성이면 항상 열림
  // 토글이 한 번이라도 열렸는지 추적 → CSS 애니메이션 트리거용
  const [revealed, setRevealed] = useState(!enabled)
  const btnRef = useRef<HTMLDivElement>(null)
  const rafId = useRef(0)
  const scrollCtx = useRef<{ targetY: number; container: HTMLElement | null } | null>(null)

  useEffect(() => () => { if (rafId.current) cancelAnimationFrame(rafId.current) }, [])

  if (!enabled) return <>{children}</>

  const getButtonStyle = (): React.CSSProperties => {
    const base: React.CSSProperties = {
      fontFamily: 'var(--font-ko)',
      fontSize: 'calc(12px * var(--ts-font-scale, 1))',
      cursor: 'pointer',
      transition: 'all 0.2s',
    }
    switch (btnStyle) {
      case 2:
        return { ...base, background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: 20, padding: '8px 24px' }
      case 3:
        return { ...base, background: 'transparent', color: 'var(--mute)', border: 'none', padding: '6px 0', textDecoration: 'underline', textUnderlineOffset: '3px' }
      case 4:
        return { ...base, background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 28px' }
      default:
        return { ...base, color: 'var(--mute)', border: '1px solid var(--line)', borderRadius: 20, padding: '8px 24px', background: 'transparent' }
    }
  }

  // 매 프레임 버튼 위치 보정
  const tick = () => {
    const el = btnRef.current
    const ctx = scrollCtx.current
    if (!el || !ctx) return
    const diff = el.getBoundingClientRect().top - ctx.targetY
    if (Math.abs(diff) > 0.5) {
      if (ctx.container) ctx.container.scrollTop += diff
      else window.scrollBy(0, diff)
    }
    rafId.current = requestAnimationFrame(tick)
  }

  const handleToggle = () => {
    if (open && btnRef.current) {
      // 접기: 버튼 화면 Y 고정 시작
      const targetY = btnRef.current.getBoundingClientRect().top
      let container: HTMLElement | null = null
      let node: HTMLElement | null = btnRef.current.parentElement
      while (node) {
        if (/(auto|scroll)/.test(getComputedStyle(node).overflowY)) { container = node; break }
        node = node.parentElement
      }
      scrollCtx.current = { targetY, container }
      rafId.current = requestAnimationFrame(tick)
    }
    if (!open) setRevealed(true)
    setOpen(prev => !prev)
  }

  const handleTransitionEnd = (e: React.TransitionEvent) => {
    if (e.propertyName === 'grid-template-rows') {
      if (rafId.current) { cancelAnimationFrame(rafId.current); rafId.current = 0 }
      scrollCtx.current = null
    }
  }

  const buttonLabel = open
    ? (btnStyle === 3 ? '접기 ▲' : '접기')
    : (btnStyle === 3 ? `${label} ▼` : label)

  return (
    <div>
      <div
        className={revealed ? 'ts-toggle-revealed' : ''}
        onTransitionEnd={handleTransitionEnd}
        style={{
          display: 'grid',
          gridTemplateRows: open ? '1fr' : '0fr',
          transition: 'grid-template-rows 0.7s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      >
        <div style={{
          overflow: 'hidden',
          opacity: open ? 1 : 0,
          transform: open ? 'translateY(0)' : 'translateY(-12px)',
          transition: open
            ? 'opacity 0.5s ease 0.15s, transform 0.6s ease 0.1s'
            : 'opacity 0.35s ease, transform 0.35s ease',
        }}>
          {children}
        </div>
      </div>
      <div ref={btnRef} style={{ textAlign: 'center', paddingTop: 8 }}>
        <button
          type="button"
          onClick={handleToggle}
          style={getButtonStyle()}
        >
          {buttonLabel}
        </button>
      </div>
    </div>
  )
}

/* ==========================================================================
 * AnimatedSection — 각 섹션 variant 컨테이너에 useInView 적용
 * ========================================================================== */
interface AnimatedSectionProps {
  className?: string
  style?: React.CSSProperties
  children: React.ReactNode
  threshold?: number
}

function AnimatedSection({ className = '', style, children, threshold }: AnimatedSectionProps) {
  const [ioRef, inView] = useInView(threshold)
  const [settled, setSettled] = useState(false)
  const settledRef = useRef(false)
  const sectionRef = useRef<HTMLElement | null>(null)

  // inView 전환 후 모든 자식 animation이 끝나면 settled → 재트리거 방지
  useEffect(() => {
    if (!inView || settledRef.current) return
    const el = sectionRef.current
    if (!el) return

    // 한 프레임 대기: CSS 애니메이션이 적용된 후 검사
    const raf = requestAnimationFrame(() => {
      const pending = new Set<HTMLElement>()

      // 1) 이름 기반 타겟 (ts-anim-*, ts-in-anim 등)
      el.querySelectorAll<HTMLElement>('[class*="ts-anim-"], [class*="ts-in-anim"]').forEach((child) => {
        if (getComputedStyle(child).animationName !== 'none') pending.add(child)
      })
      // 2) 직접 자식도 검사 (> :nth-child() 셀렉터로 애니메이션 받는 경우)
      Array.from(el.children).forEach((child) => {
        if (child instanceof HTMLElement && getComputedStyle(child).animationName !== 'none') {
          pending.add(child)
        }
      })

      if (pending.size === 0) { settledRef.current = true; setSettled(true); return }

      const onEnd = (e: AnimationEvent) => {
        pending.delete(e.target as HTMLElement)
        if (pending.size === 0) {
          settledRef.current = true
          setSettled(true)
          el.removeEventListener('animationend', onEnd)
        }
      }
      el.addEventListener('animationend', onEnd)
      const t = setTimeout(() => { if (!settledRef.current) { settledRef.current = true; setSettled(true); el.removeEventListener('animationend', onEnd) } }, 4000)
      // cleanup 시 timeout + listener 해제
      cleanupRef.current = () => { clearTimeout(t); el.removeEventListener('animationend', onEnd) }
    })

    const cleanupRef = { current: () => {} }
    return () => { cancelAnimationFrame(raf); cleanupRef.current() }
  }, [inView])

  const setRefs = useCallback((el: HTMLElement | null) => {
    sectionRef.current = el
    ioRef(el)
  }, [ioRef])

  const mergedStyle: React.CSSProperties = {
    ...style,
    ...(!inView ? { opacity: 0 } : {}),
  }

  return (
    <section ref={setRefs} className={`${className} ${inView ? 'in-view' : ''} ${settled ? 'ts-settled' : ''}`} style={mergedStyle}>
      {children}
    </section>
  )
}

/* ==========================================================================
 * FamilyContactSheet — 연락하기 버튼 + 인라인 펼침 (variant별 레이아웃)
 * V1 클래식: 세로 리스트 (그룹 라벨 + 카드 행)
 * V2 카드: 좌우 2열 그리드 (신랑측 왼쪽 · 신부측 오른쪽)
 * V3 가로: 컴팩트 가로 나열 (이름 + 아이콘만)
 * ========================================================================== */
interface ContactPerson { role: string; name: string; phone: string }

function FamilyContactSheet({
  variant = 1,
  order,
  groomName, brideName, groomPhone, bridePhone,
  groomFather, groomMother, brideFather, brideMother,
}: {
  variant?: number
  order?: 'groom-first' | 'bride-first'
  groomName: string; brideName: string
  groomPhone?: string; bridePhone?: string
  groomFather?: { name: string; phone?: string }
  groomMother?: { name: string; phone?: string }
  brideFather?: { name: string; phone?: string }
  brideMother?: { name: string; phone?: string }
}) {
  const [open, setOpen] = useState(false)

  const groom: ContactPerson[] = [
    groomPhone ? { role: '신랑', name: groomName, phone: groomPhone } : null,
    groomFather?.phone ? { role: '아버지', name: groomFather.name, phone: groomFather.phone } : null,
    groomMother?.phone ? { role: '어머니', name: groomMother.name, phone: groomMother.phone } : null,
  ].filter((c): c is ContactPerson => c !== null)

  const bride: ContactPerson[] = [
    bridePhone ? { role: '신부', name: brideName, phone: bridePhone } : null,
    brideFather?.phone ? { role: '아버지', name: brideFather.name, phone: brideFather.phone } : null,
    brideMother?.phone ? { role: '어머니', name: brideMother.name, phone: brideMother.phone } : null,
  ].filter((c): c is ContactPerson => c !== null)

  if (groom.length === 0 && bride.length === 0) return null

  const smsIcon = (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  )
  const phoneIcon = (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.362 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  )
  const phoneIconSm = (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.362 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  )

  /* V1 — 리스트 (아이콘 + 라벨/이름 + 액션, 구분선) */
  const userIcon = (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
    </svg>
  )
  const allV1 = order === 'bride-first'
    ? [...bride.map((c) => ({ ...c, group: '신부측' })), ...groom.map((c) => ({ ...c, group: '신랑측' }))]
    : [...groom.map((c) => ({ ...c, group: '신랑측' })), ...bride.map((c) => ({ ...c, group: '신부측' }))]
  const renderV1 = () => (
    <div className="ts-fcs-panel ts-fcs-panel--v1">
      {allV1.map((c, i) => {
        const prevGroup = i > 0 ? allV1[i - 1].group : null
        const showLabel = c.group !== prevGroup
        return (
          <div key={`${c.group}-${c.role}`}>
            {showLabel && (
              <div className="ts-fcs-v1-group">{c.group}</div>
            )}
            <div className="ts-fcs-v1-item">
              <div className="ts-fcs-v1-icon">{userIcon}</div>
              <div className="ts-fcs-v1-info">
                <div className="ts-fcs-v1-label">{c.role}</div>
                <div className="ts-fcs-v1-name">{c.name}</div>
              </div>
              <div className="ts-fcs-actions">
                <a href={`sms:${c.phone}`} className="ts-fcs-btn">{smsIcon}</a>
                <a href={`tel:${c.phone}`} className="ts-fcs-btn">{phoneIcon}</a>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )

  /* V2 — 심플 리스트 (신랑측/신부측 구분) */
  const v2Sides = order === 'bride-first'
    ? [{ label: '신부측', list: bride }, { label: '신랑측', list: groom }]
    : [{ label: '신랑측', list: groom }, { label: '신부측', list: bride }]
  const renderV2 = () => (
    <div className="ts-fcs-panel ts-fcs-panel--v2">
      {v2Sides.map((side) =>
        side.list.length > 0 ? (
          <div key={side.label} className="ts-fcs-simple-group">
            <div className="ts-fcs-simple-label">{side.label}</div>
            {side.list.map((c, i) => (
              <div key={`${side.label}-${i}`} className="ts-fcs-simple-row">
                <div className="ts-fcs-simple-info">
                  <span className="ts-fcs-simple-name">{c.name}</span>
                  <span className="ts-fcs-simple-role">{c.role}</span>
                </div>
                <div className="ts-fcs-actions-sm">
                  <a href={`sms:${c.phone}`} className="ts-fcs-btn-sm">{smsIcon}</a>
                  <a href={`tel:${c.phone}`} className="ts-fcs-btn-sm">{phoneIcon}</a>
                </div>
              </div>
            ))}
          </div>
        ) : null
      )}
    </div>
  )

  /* V3 — 좌우 2열 (신랑측 · 신부측 미러링) */
  const v3Sides = order === 'bride-first'
    ? [{ list: bride }, { list: groom }]
    : [{ list: groom }, { list: bride }]
  const renderV3 = () => (
    <div className="ts-fcs-panel ts-fcs-panel--v3">
      <div className="ts-fcs-grid3">
        {v3Sides.map((side, si) =>
          side.list.length > 0 ? (
            <div key={si} className="ts-fcs-col3">
              {side.list.map((c) => (
                <div key={`${si}-${c.role}`} className="ts-fcs-row3">
                  <div className="ts-fcs-row3-info">
                    <span className="ts-fcs-row3-name">{c.name}</span>
                    <span className="ts-fcs-row3-role">{c.role}</span>
                  </div>
                  <div className="ts-fcs-actions-sm">
                    <a href={`sms:${c.phone}`} className="ts-fcs-btn-sm">{smsIcon}</a>
                    <a href={`tel:${c.phone}`} className="ts-fcs-btn-sm">{phoneIcon}</a>
                  </div>
                </div>
              ))}
            </div>
          ) : null
        )}
      </div>
    </div>
  )

  return (
    <div className="ts-fcs-wrap ts-anim-item">
      <button type="button" className="ts-fam-contact-btn" onClick={() => setOpen(!open)}>
        <svg className="ts-fam-contact-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.362 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
        </svg>
        연락하기
        <svg
          width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
          className={`ts-fam-contact-chevron ${open ? 'ts-fam-contact-chevron--open' : ''}`}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
      {open && (variant === 3 ? renderV3() : variant === 2 ? renderV2() : renderV1())}
    </div>
  )
}

/* ==========================================================================
 * AccountTabbed — GROOM/BRIDE 아코디언 (각각 접기/펼치기) + 역할별 계좌 목록 + 복사
 * ========================================================================== */
function AccountTabbed({
  groomRole,
  brideRole,
  groomTitle,
  brideTitle,
  groomAccounts,
  brideAccounts,
  groomFather,
  groomMother,
  brideFather,
  brideMother,
  groomFatherName,
  groomMotherName,
  brideFatherName,
  brideMotherName,
  groomName,
  brideName,
  variant = 1,
  order,
  alwaysOpen = false,
}: {
  groomRole: string
  brideRole: string
  groomTitle?: string
  brideTitle?: string
  groomAccounts: Array<{ bank: string; number: string; holder: string }>
  brideAccounts: Array<{ bank: string; number: string; holder: string }>
  groomFather: Array<{ bank: string; number: string; holder: string }>
  groomMother: Array<{ bank: string; number: string; holder: string }>
  brideFather: Array<{ bank: string; number: string; holder: string }>
  brideMother: Array<{ bank: string; number: string; holder: string }>
  groomFatherName?: string
  groomMotherName?: string
  brideFatherName?: string
  brideMotherName?: string
  groomName?: string
  brideName?: string
  variant?: number
  order?: 'groom-first' | 'bride-first'
  alwaysOpen?: boolean
}) {
  const [groomOpenState, setGroomOpen] = useState(false)
  const [brideOpenState, setBrideOpen] = useState(false)
  // '항상 펼쳐보기'(alwaysOpen):
  //   - V3(세로): 신랑·신부 둘 다 펼침
  //   - 듀얼(V1/V2/V4/V5): 항상 한쪽은 펼침(탭). 클릭으로 전환만, 접힘 없음. 초기엔 firstSide.
  const accFirstSide: 'groom' | 'bride' = order === 'bride-first' ? 'bride' : 'groom'
  const dualNoneSel = !groomOpenState && !brideOpenState
  const groomOpen = variant === 3
    ? (alwaysOpen || groomOpenState)
    : (alwaysOpen ? (groomOpenState || (dualNoneSel && accFirstSide === 'groom')) : groomOpenState)
  const brideOpen = variant === 3
    ? (alwaysOpen || brideOpenState)
    : (alwaysOpen ? (brideOpenState || (dualNoneSel && accFirstSide === 'bride')) : brideOpenState)
  const isAccBrideFirst = order === 'bride-first'
  const [copied, setCopied] = useState<string | null>(null)

  const copyAccount = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(text)
      setTimeout(() => setCopied(null), 1500)
    }).catch(() => {})
  }

  const hasGroom = groomAccounts.length > 0 || groomFather.length > 0 || groomMother.length > 0
  const hasBride = brideAccounts.length > 0 || brideFather.length > 0 || brideMother.length > 0

  type AccRow = { role: string; name?: string; accounts: Array<{ bank: string; number: string; holder: string }> }
  const groomRows: AccRow[] = []
  if (groomAccounts.length > 0) groomRows.push({ role: groomTitle || groomRole || '신랑', name: variant === 3 ? groomName : undefined, accounts: groomAccounts })
  if (groomFather.length > 0) groomRows.push({ role: '아버지', name: groomFatherName, accounts: groomFather })
  if (groomMother.length > 0) groomRows.push({ role: '어머니', name: groomMotherName, accounts: groomMother })

  const brideRows: AccRow[] = []
  if (brideAccounts.length > 0) brideRows.push({ role: brideTitle || brideRole || '신부', name: variant === 3 ? brideName : undefined, accounts: brideAccounts })
  if (brideFather.length > 0) brideRows.push({ role: '아버지', name: brideFatherName, accounts: brideFather })
  if (brideMother.length > 0) brideRows.push({ role: '어머니', name: brideMotherName, accounts: brideMother })

  /* ── 리스트 래퍼 스타일 (variant별) ── */
  const getListStyle = (): React.CSSProperties => {
    if (variant === 2) return { padding: '0 4px' }
    if (variant === 3) return {}
    if (variant === 4) return {}
    if (variant === 5) return {}
    return { border: '1px solid var(--line)', padding: '0 14px' }
  }

  /* ── 행 구분선 스타일 ── */
  const getRowBorder = (isLast: boolean): React.CSSProperties => {
    if (isLast) return {}
    if (variant === 5) return { borderBottom: '1px dashed var(--line)' }
    return { borderBottom: '1px solid var(--line)' }
  }

  /* ── COPY 버튼 스타일 ── */
  const getCopyStyle = (num: string): React.CSSProperties => {
    const done = copied === num
    if (variant === 2) {
      return {
        fontFamily: 'var(--font-display)',
        fontSize: 'calc(9px * var(--ts-font-scale, 1))',
        letterSpacing: '0.1em',
        color: done ? 'var(--accent)' : 'var(--mute)',
        background: 'transparent',
        border: '1px solid var(--line)',
        borderRadius: 12,
        padding: '4px 12px',
        cursor: 'pointer',
        flexShrink: 0,
        marginLeft: 10,
        textTransform: 'uppercase' as const,
      }
    }
    if (variant === 4) {
      return {
        fontFamily: 'var(--font-display)',
        fontSize: 'calc(10px * var(--ts-font-scale, 1))',
        letterSpacing: '0.08em',
        color: done ? 'var(--accent)' : 'var(--accent)',
        background: 'transparent',
        border: 'none',
        borderBottom: '1px solid var(--accent)',
        padding: '2px 0',
        cursor: 'pointer',
        flexShrink: 0,
        marginLeft: 10,
        textTransform: 'uppercase' as const,
      }
    }
    if (variant === 5) {
      return {
        fontFamily: 'var(--font-display)',
        fontSize: 'calc(9px * var(--ts-font-scale, 1))',
        letterSpacing: '0.15em',
        color: done ? 'var(--accent)' : '#fff',
        background: done ? 'transparent' : 'var(--accent)',
        border: done ? '1px solid var(--accent)' : 'none',
        borderRadius: 2,
        padding: '5px 14px',
        cursor: 'pointer',
        flexShrink: 0,
        marginLeft: 10,
        textTransform: 'uppercase' as const,
      }
    }
    return {
      fontFamily: 'var(--font-display)',
      fontSize: 'calc(10px * var(--ts-font-scale, 1))',
      letterSpacing: '0.1em',
      color: done ? 'var(--accent)' : 'var(--accent)',
      background: 'transparent',
      border: '1px solid var(--line)',
      padding: '5px 12px',
      cursor: 'pointer',
      flexShrink: 0,
      marginLeft: 10,
      textTransform: 'uppercase' as const,
    }
  }

  /* ── 듀얼 헤더 스타일 (variant별, 좌/우 위치 인식) ── */
  const getDualHeaderStyle = (side: 'groom' | 'bride', open: boolean): React.CSSProperties => {
    const isRight = isAccBrideFirst ? side === 'groom' : side === 'bride'
    const base: React.CSSProperties = {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      fontFamily: 'var(--font-ko)',
      cursor: 'pointer',
      textTransform: 'uppercase',
      transition: 'all 0.25s ease',
      background: 'transparent',
    }
    if (variant === 2) return { ...base, fontSize: 'calc(11px * var(--ts-font-scale, 1))', letterSpacing: '0.12em', padding: '9px 0', borderRadius: isRight ? '0 20px 20px 0' : '20px 0 0 20px', border: '1px solid var(--line)', borderLeft: isRight ? 'none' : '1px solid var(--line)', background: open ? 'var(--accent)' : 'transparent', color: open ? '#fff' : 'var(--mute)' }
    if (variant === 4) return { ...base, fontSize: 'calc(11px * var(--ts-font-scale, 1))', letterSpacing: '0.2em', padding: '8px 0 10px', border: 'none', borderBottom: open ? '2px solid var(--accent)' : '1px solid var(--line)', background: 'transparent', color: open ? 'var(--accent)' : 'var(--mute)' }
    if (variant === 5) return { ...base, fontSize: 'calc(10px * var(--ts-font-scale, 1))', letterSpacing: '0.25em', padding: '8px 0', border: 'none', background: open ? 'var(--accent)' : 'var(--bg, #f5f5f0)', color: open ? '#fff' : 'var(--mute)', borderRadius: isRight ? '0 4px 4px 0' : '4px 0 0 4px' }
    // V1 기본
    return { ...base, fontSize: 'calc(12px * var(--ts-font-scale, 1))', letterSpacing: '0.15em', padding: '10px 0', border: '1px solid var(--accent)', borderLeft: isRight ? 'none' : '1px solid var(--accent)', background: open ? 'var(--accent)' : 'transparent', color: open ? '#fff' : 'var(--accent)' }
  }

  /* ── V3 전용 세로 헤더 스타일 ── */
  const getV3HeaderStyle = (): React.CSSProperties => ({
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    fontFamily: 'var(--font-ko)',
    cursor: 'pointer',
    textTransform: 'uppercase',
    transition: 'all 0.25s ease',
    background: 'transparent',
    fontSize: 'calc(11px * var(--ts-font-scale, 1))',
    letterSpacing: '0.2em',
    padding: '10px 0',
    border: 'none',
    borderBottom: '1px solid var(--line)',
    color: 'var(--accent)',
  })

  /* ── 셰브론 화살표 ── */
  const Chevron = ({ open, size = 12 }: { open: boolean; size?: number }) => (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
      style={{
        transition: 'transform 0.35s cubic-bezier(0.4, 0, 0.2, 1)',
        transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
        flexShrink: 0,
        opacity: 0.55,
      }}
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  )

  /* ── V3 전용 행 렌더링 ── */
  const renderV3Rows = (rows: AccRow[]) => (
    <div style={{ paddingTop: 8 }}>
      {rows.map((group, gi) => (
        <div key={gi} style={{ padding: '16px 0', borderBottom: gi < rows.length - 1 ? '1px solid var(--line)' : 'none' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 10 }}>
            <span style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(10px * var(--ts-font-scale, 1))', letterSpacing: '0.2em', color: 'var(--accent)', textTransform: 'uppercase' as const }}>{group.role}</span>
            {group.name && <span style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(14px * var(--ts-font-scale, 1))', fontWeight: 600, color: 'var(--ink)' }}>{group.name}</span>}
          </div>
          {group.accounts.map((acc, i) => (
            <div key={i} style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(12px * var(--ts-font-scale, 1))', color: '#5d5850', lineHeight: 1.9, paddingLeft: 2 }}>
              <span style={{ color: 'var(--mute)', marginRight: 6 }}>{acc.bank}</span>
              <span style={{ fontFamily: 'var(--font-mono, monospace)' }}>{acc.number}</span>
              {acc.holder && <span style={{ color: 'var(--mute)', marginLeft: 6 }}>· {acc.holder}</span>}
            </div>
          ))}
        </div>
      ))}
    </div>
  )

  /* ── 기본 행 렌더링 (V1/V2/V4/V5) ── */
  const renderDefaultRows = (rows: AccRow[]) => (
    <div style={{ ...getListStyle(), marginTop: 8 }}>
      {rows.map((group, gi) =>
        group.accounts.map((acc, ai) => {
          const isLast = gi === rows.length - 1 && ai === group.accounts.length - 1
          return (
            <div
              key={`${gi}-${ai}`}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 0',
                ...getRowBorder(isLast),
              }}
            >
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(12px * var(--ts-font-scale, 1))', color: 'var(--mute)', marginBottom: 2 }}>
                  {group.role}{group.name ? ` · ${group.name}` : ''}
                </div>
                <div style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(12px * var(--ts-font-scale, 1))', color: 'var(--ink)', lineHeight: 1.5 }}>
                  <span style={{ color: 'var(--mute)' }}>{acc.bank}</span>
                  <span style={{ marginLeft: 4 }}>{acc.number}</span>
                  {acc.holder && <span style={{ color: 'var(--mute)', marginLeft: 4 }}>({acc.holder})</span>}
                </div>
              </div>
              <button type="button" onClick={() => copyAccount(acc.number)} style={getCopyStyle(acc.number)}>
                {copied === acc.number ? 'DONE' : 'COPY'}
              </button>
            </div>
          )
        })
      )}
    </div>
  )

  /* ── 콘텐츠 접기/펼치기 래퍼 ── */
  const renderContent = (side: 'groom' | 'bride') => {
    const isGroom = side === 'groom'
    const open = isGroom ? groomOpen : brideOpen
    const rows = isGroom ? groomRows : brideRows

    return (
      <div key={`content-${side}`} style={{
        display: 'grid',
        gridTemplateRows: open ? '1fr' : '0fr',
        transition: 'grid-template-rows 0.45s cubic-bezier(0.4, 0, 0.2, 1)',
      }}>
        <div style={{
          overflow: 'hidden',
          opacity: open ? 1 : 0,
          transition: open ? 'opacity 0.35s ease 0.1s' : 'opacity 0.2s ease',
        }}>
          {rows.length > 0
            ? (variant === 3 ? renderV3Rows(rows) : renderDefaultRows(rows))
            : <p style={{ textAlign: 'center', fontSize: 'calc(11px * var(--ts-font-scale, 1))', color: '#b8b0a6', marginTop: 12, marginBottom: 4 }}>계좌를 추가하면 여기에 표시됩니다</p>
          }
        </div>
      </div>
    )
  }

  /* ── V3: 세로 아코디언 ── */
  if (variant === 3) {
    const renderV3Side = (side: 'groom' | 'bride') => {
      const isGroom = side === 'groom'
      const open = isGroom ? groomOpen : brideOpen
      const toggle = () => {
        if (isGroom) setGroomOpen(p => { if (!p) setBrideOpen(false); return !p })
        else setBrideOpen(p => { if (!p) setGroomOpen(false); return !p })
      }
      const label = isGroom ? (groomRole || 'Groom') : (brideRole || 'Bride')
      return (
        <div key={side}>
          <button type="button" onClick={() => { if (!alwaysOpen) toggle() }} style={{ ...getV3HeaderStyle(), ...(alwaysOpen ? { cursor: 'default' } : {}) }}>
            <span>{label}</span>
            {!alwaysOpen && <Chevron open={open} size={14} />}
          </button>
          {renderContent(side)}
        </div>
      )
    }
    const v3sides = isAccBrideFirst
      ? [renderV3Side('bride'), renderV3Side('groom')]
      : [renderV3Side('groom'), renderV3Side('bride')]
    return <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{v3sides}</div>
  }

  /* ── V1/V2/V4/V5: 듀얼 (나란히) 헤더 + 아래 콘텐츠 ── */
  const toggleSide = (side: 'groom' | 'bride') => {
    if (alwaysOpen) {
      // 탭: 클릭한 쪽 선택, 반대쪽 닫힘. 이미 선택된 쪽 재클릭해도 접히지 않음.
      if (side === 'groom') { setGroomOpen(true); setBrideOpen(false) }
      else { setBrideOpen(true); setGroomOpen(false) }
      return
    }
    if (side === 'groom') {
      setGroomOpen(p => { if (!p) setBrideOpen(false); return !p })
    } else {
      setBrideOpen(p => { if (!p) setGroomOpen(false); return !p })
    }
  }

  const firstSide: 'groom' | 'bride' = isAccBrideFirst ? 'bride' : 'groom'
  const secondSide: 'groom' | 'bride' = isAccBrideFirst ? 'groom' : 'bride'

  const headerBtn = (side: 'groom' | 'bride') => {
    const sideOpen = side === 'groom' ? groomOpen : brideOpen
    const label = side === 'groom' ? (groomRole || 'Groom') : (brideRole || 'Bride')
    return (
      <button
        type="button"
        onClick={() => toggleSide(side)}
        style={getDualHeaderStyle(side, sideOpen)}
      >
        <span>{label}</span>
        {!alwaysOpen && <Chevron open={sideOpen} />}
      </button>
    )
  }

  return (
    <div>
      {/* 듀얼 헤더 (alwaysOpen이면 탭: 클릭 전환, 접힘 없음) */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', marginBottom: 0 }}>
        {headerBtn(firstSide)}
        {headerBtn(secondSide)}
      </div>
      {/* 콘텐츠 — 열려 있는 쪽만 표시 (alwaysOpen 듀얼은 항상 한쪽 표시) */}
      {renderContent(firstSide)}
      {renderContent(secondSide)}
    </div>
  )
}

/* ==========================================================================
 * TransportInfo — 교통편 안내 (Direction 섹션 공통)
 * ========================================================================== */
const TRANSPORT_ITEMS: Array<{
  key: keyof NonNullable<import('./page').SectionContents['direction']['transport']>
  icon: (props: { size?: number; color?: string }) => React.JSX.Element
  label: string
}> = [
  { key: 'car', icon: ParkingIcon, label: '자가용/주차' },
  { key: 'bus', icon: BusIcon, label: '버스' },
  { key: 'subway', icon: SubwayIcon, label: '지하철' },
  { key: 'train', icon: TrainIcon, label: '기차' },
  { key: 'expressBus', icon: ExpressBusIcon, label: '고속버스' },
]

function TransportInfo({ transport }: { transport?: Record<string, string | undefined> }) {
  if (!transport) return null
  // custom 항목은 customLabel이 있으면 해당 제목 사용
  const allItems = [
    ...TRANSPORT_ITEMS,
    ...(transport.custom ? [{ key: 'custom' as const, icon: InfoIcon, label: transport.customLabel || '안내' }] : []),
  ]
  const items = allItems.filter((t) => transport[t.key])
  if (items.length === 0) return null

  return (
    <div className="ts-transport" style={{ marginTop: 16, textAlign: 'left' }}>
      <div style={{ borderTop: '1px solid var(--line)', paddingTop: 16 }}>
        {items.map((item, i) => {
          const Icon = item.icon
          return (
            <div
              key={item.key}
              style={{
                display: 'flex',
                gap: 10,
                padding: '10px 0',
                borderBottom: i < items.length - 1 ? '1px solid var(--line)' : 'none',
              }}
            >
              <div style={{ flexShrink: 0, paddingTop: 1 }}>
                <Icon size={16} color="var(--accent)" />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 'calc(10px * var(--ts-font-scale, 1))', letterSpacing: '0.15em', color: 'var(--accent)', marginBottom: 3 }}>
                  {item.label}
                </div>
                <div style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(12px * var(--ts-font-scale, 1))', color: '#5d5850', lineHeight: 1.7, whiteSpace: 'pre-line', wordBreak: 'keep-all', overflowWrap: 'break-word', lineBreak: 'strict' }}>
                  {sanitizeTextForRender(transport[item.key])}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function NavButtons({ address, useGoogle }: { address: string; useGoogle?: boolean }) {
  const encoded = encodeURIComponent(address)
  const links = useGoogle
    ? [
        { label: 'Google Maps', url: `https://www.google.com/maps/search/?api=1&query=${encoded}`, external: true },
      ]
    : [
        { label: '카카오맵', url: `https://map.kakao.com/link/search/${encoded}`, external: true },
        { label: '네이버지도', url: `https://map.naver.com/v5/search/${encoded}`, external: true },
        { label: '티맵', url: `tmap://search?name=${encoded}`, external: false },
      ]
  return (
    <div className="ts-nav-buttons" style={{ display: 'flex', gap: 8, marginTop: 12 }}>
      {links.map((l) => (
        <a
          key={l.label}
          href={l.url}
          {...(l.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          style={{
            flex: 1,
            textAlign: 'center',
            padding: '8px 0',
            border: 'none',
            background: 'var(--point)',
            fontFamily: 'var(--font-ko)',
            fontSize: 'calc(11px * var(--ts-font-scale, 1))',
            color: '#fff',
            textDecoration: 'none',
            letterSpacing: '0.02em',
          }}
        >
          {l.label}
        </a>
      ))}
    </div>
  )
}

/* ==========================================================================
 * GalleryV1Feature — 피처+썸네일 자동 슬라이드 (V1)
 * 메인 이미지 자동 페이드 전환 + 하단 썸네일 클릭 네비게이션.
 * ========================================================================== */
interface GalleryAutoSlideProps {
  images: GalleryImage[]
  galleryEyebrow: string
  onOpenLightbox?: (images: string[], index: number) => void
}

function GalleryV1Feature({ images, galleryEyebrow, onOpenLightbox }: GalleryAutoSlideProps) {
  const total = images.length
  const [activeIdx, setActiveIdx] = useState(0)
  const intervalRef = useRef<ReturnType<typeof setInterval>>(undefined)
  const visRef = useRef<HTMLDivElement>(null)
  const visible = useVisible(visRef, total > 0)

  const resetTimer = useCallback(() => {
    clearInterval(intervalRef.current)
    if (total > 1) {
      intervalRef.current = setInterval(() => {
        setActiveIdx(p => (p + 1) % total)
      }, 3500)
    }
  }, [total])

  // 화면에 보이는 동안만 자동 전환 (처음 보일 때 첫 사진부터)
  useEffect(() => {
    if (visible) resetTimer()
    else clearInterval(intervalRef.current)
    return () => clearInterval(intervalRef.current)
  }, [resetTimer, visible])

  useEffect(() => {
    if (total > 0 && activeIdx >= total) setActiveIdx(0)
  }, [total, activeIdx])

  const settingsFor = (i: number): TheSimpleImageSettings =>
    images[i]?.settings ?? { scale: 1, positionX: 0, positionY: 0 }

  if (total === 0) {
    return (
      <AnimatedSection className="ts-sec ts-gallery ts-anim-gallery-v1">
        {galleryEyebrow && <div className="ts-eyebrow">{galleryEyebrow}</div>}
        <div style={{ aspectRatio: '4/5', background: '#eee', marginBottom: 6 }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 6 }}>
          {[0,1,2,3].map(i => <div key={i} style={{ aspectRatio: '1/1', background: '#eee' }} />)}
        </div>
      </AnimatedSection>
    )
  }

  // 하단 썸네일: 현재 이미지 다음 장들 (순환)
  const thumbIndices: number[] = []
  for (let t = 1; t <= Math.min(total - 1, 4); t++) {
    thumbIndices.push((activeIdx + t) % total)
  }

  const webUrls = images.map(img => img.webUrl).filter(Boolean) as string[]

  return (
    <AnimatedSection className="ts-sec ts-gallery ts-anim-gallery-v1">
      {galleryEyebrow && <div className="ts-eyebrow">{galleryEyebrow}</div>}
      {/* 메인 피처 — 무한 루프 페이드 전환 */}
      <div
        ref={visRef}
        className="ts-anim-item ts-anim-delay-1"
        style={{ position: 'relative', aspectRatio: '4/5', overflow: 'hidden', background: '#eee', marginBottom: 6, cursor: 'pointer' }}
        onClick={() => onOpenLightbox?.(webUrls, activeIdx)}
      >
        {images.map((img, i) => (
          <div key={img.id} style={{
            position: 'absolute', inset: 0,
            opacity: i === activeIdx ? 1 : 0,
            transition: 'opacity 0.8s ease',
          }}>
            <GalleryImg
              src={img.webUrl}
              settings={settingsFor(i)}
              aspectRatio="4/5"
              style={{ width: '100%', height: '100%' }}
            />
          </div>
        ))}
        {total > 1 && (
          <div style={{
            position: 'absolute', bottom: 8, right: 10, zIndex: 2,
            background: 'rgba(0,0,0,0.45)', borderRadius: 10,
            padding: '2px 8px', fontSize: 'calc(10px * var(--ts-font-scale, 1))', color: '#fff',
            letterSpacing: '0.05em',
          }}>
            {activeIdx + 1} / {total}
          </div>
        )}
      </div>
      {/* 다음 장 썸네일 (자동 갱신) */}
      {thumbIndices.length > 0 && (
        <div
          className="ts-anim-item ts-anim-delay-2"
          style={{ display: 'grid', gridTemplateColumns: `repeat(${thumbIndices.length},1fr)`, gap: 6 }}
        >
          {thumbIndices.map((imgIdx) => (
            <div
              key={images[imgIdx].id}
              onClick={() => { onOpenLightbox?.(webUrls, imgIdx) }}
              style={{ cursor: 'pointer' }}
            >
              <GalleryImg src={images[imgIdx].webUrl} settings={settingsFor(imgIdx)} aspectRatio="1/1" />
            </div>
          ))}
        </div>
      )}
    </AnimatedSection>
  )
}

/* ==========================================================================
 * GalleryShowMore — V3/V4/V5 커스텀 레이아웃 + 사진 더보기 접기/펼치기
 * showMoreRow=0 → 전체 표시, 1~N → 해당 행까지만 보이고 "사진 더보기" 버튼
 * ========================================================================== */
function GalleryShowMore({
  instanceId,
  rows,
  showMoreRow,
  v,
  gap,
  galleryEyebrow,
  aspectForCount,
  settingsFor,
  keyFor,
  validSrcs,
  openLightbox,
}: {
  instanceId: string
  rows: Array<{ count: number; items: Array<{ src: string | null; idx: number }> }>
  showMoreRow: number
  v: number
  gap: number
  galleryEyebrow: string
  aspectForCount: (n: number) => string
  settingsFor: (idx: number) => TheSimpleImageSettings | undefined
  keyFor: (idx: number) => string
  validSrcs: string[]
  openLightbox: (srcs: string[], idx: number) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const expandRef = useRef<HTMLDivElement>(null)
  const btnAreaRef = useRef<HTMLButtonElement>(null)
  const rafId = useRef(0)
  const scrollCtx = useRef<{ targetY: number; container: HTMLElement | null } | null>(null)
  const hasFold = showMoreRow > 0 && rows.length > showMoreRow
  const initialRows = hasFold ? rows.slice(0, showMoreRow) : rows
  const hiddenRows = hasFold ? rows.slice(showMoreRow) : []
  const hiddenCount = hasFold ? hiddenRows.reduce((sum, r) => sum + r.items.filter(i => i.src).length, 0) : 0

  useEffect(() => () => { if (rafId.current) cancelAnimationFrame(rafId.current) }, [])

  // 매 프레임 버튼 위치 보정 (접기 시)
  const tick = useCallback(() => {
    const el = btnAreaRef.current
    const ctx = scrollCtx.current
    if (!el || !ctx) return
    const diff = el.getBoundingClientRect().top - ctx.targetY
    if (Math.abs(diff) > 0.5) {
      if (ctx.container) ctx.container.scrollTop += diff
      else window.scrollBy(0, diff)
    }
    rafId.current = requestAnimationFrame(tick)
  }, [])

  // Animate expand/collapse height
  useEffect(() => {
    const el = expandRef.current
    if (!el) return
    if (expanded) {
      el.style.height = el.scrollHeight + 'px'
      const onEnd = () => { el.style.height = 'auto' }
      el.addEventListener('transitionend', onEnd, { once: true })
    } else {
      if (el.style.height === 'auto') {
        el.style.height = el.scrollHeight + 'px'
        el.offsetHeight // force reflow
      }
      el.style.height = '0px'
    }
  }, [expanded])

  let imgCounter = 0
  return (
    <AnimatedSection className={`ts-sec ts-gallery ts-anim-gallery-v${v}`} key={instanceId}>
      {galleryEyebrow && <div className="ts-eyebrow">{galleryEyebrow}</div>}
      <div style={{ display: 'flex', flexDirection: 'column', gap }}>
        {initialRows.map((row, rowIdx) => (
          <div
            key={rowIdx}
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${row.count}, 1fr)`,
              gap,
            }}
          >
            {row.items.map((item) => {
              const delay = imgCounter * (v === 5 ? 180 : 100)
              imgCounter++
              return (
                <div key={keyFor(item.idx)} className="ts-anim-item" style={{ animationDelay: `${delay}ms` }}>
                  <GalleryImg
                    src={item.src}
                    settings={settingsFor(item.idx)}
                    aspectRatio={aspectForCount(row.count)}
                    onClick={item.src ? () => openLightbox(validSrcs, validSrcs.indexOf(item.src!)) : undefined}
                  />
                </div>
              )
            })}
          </div>
        ))}
      </div>
      {hasFold && (
        <>
          <div
            ref={expandRef}
            onTransitionEnd={(e) => {
              if (e.propertyName === 'height') {
                if (rafId.current) { cancelAnimationFrame(rafId.current); rafId.current = 0 }
                scrollCtx.current = null
              }
            }}
            style={{
              height: 0,
              overflow: 'hidden',
              transition: 'height 0.7s cubic-bezier(0.4, 0, 0.2, 1)',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap, paddingTop: gap }}>
              {hiddenRows.map((row, rowIdx) => {
                return (
                  <div
                    key={rowIdx}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `repeat(${row.count}, 1fr)`,
                      gap,
                      opacity: expanded ? 1 : 0,
                      transform: expanded ? 'translateY(0)' : 'translateY(12px)',
                      transition: `opacity 0.5s ease ${rowIdx * 0.1}s, transform 0.6s ease ${rowIdx * 0.1}s`,
                    }}
                  >
                    {row.items.map((item) => {
                      imgCounter++
                      return (
                        <div key={keyFor(item.idx)}>
                          <GalleryImg
                            src={item.src}
                            settings={settingsFor(item.idx)}
                            aspectRatio={aspectForCount(row.count)}
                            onClick={item.src ? () => openLightbox(validSrcs, validSrcs.indexOf(item.src!)) : undefined}
                          />
                        </div>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          </div>
          <button
            ref={btnAreaRef}
            type="button"
            onClick={() => {
              if (expanded && btnAreaRef.current) {
                const targetY = btnAreaRef.current.getBoundingClientRect().top
                let container: HTMLElement | null = null
                let node: HTMLElement | null = btnAreaRef.current.parentElement
                while (node) {
                  if (/(auto|scroll)/.test(getComputedStyle(node).overflowY)) { container = node; break }
                  node = node.parentElement
                }
                scrollCtx.current = { targetY, container }
                rafId.current = requestAnimationFrame(tick)
              }
              setExpanded(!expanded)
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              width: '100%',
              marginTop: 12,
              padding: '10px 0',
              border: '1px solid var(--point, #B8A88A)',
              borderRadius: 4,
              background: 'transparent',
              color: 'var(--point, #B8A88A)',
              fontFamily: 'var(--font-ko)',
              fontSize: 'calc(12px * var(--ts-font-scale, 1))',
              letterSpacing: '0.03em',
              cursor: 'pointer',
              opacity: 0.7,
              transition: 'opacity 0.2s',
            }}
          >
            {expanded ? '접기' : `사진 더보기 (+${hiddenCount})`}
            <span style={{
              display: 'inline-block',
              transition: 'transform 0.3s',
              transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
              fontSize: 'calc(10px * var(--ts-font-scale, 1))',
            }}>
              ▼
            </span>
          </button>
        </>
      )}
    </AnimatedSection>
  )
}

/* ==========================================================================
 * GalleryV2Slideshow — 풀 슬라이드쇼 자동 전환 (V2)
 * 자동 스크롤 + 도트 인디케이터 + 좌우 화살표 네비게이션.
 * ========================================================================== */
function GalleryV2Slideshow({ images, galleryEyebrow, onOpenLightbox }: GalleryAutoSlideProps) {
  const total = images.length
  const [activeIdx, setActiveIdx] = useState(0)
  const intervalRef = useRef<ReturnType<typeof setInterval>>(undefined)
  const visRef = useRef<HTMLDivElement>(null)
  const visible = useVisible(visRef, total > 0)

  const settingsFor = (i: number): TheSimpleImageSettings =>
    images[i]?.settings ?? { scale: 1, positionX: 0, positionY: 0 }

  const resetTimer = useCallback(() => {
    clearInterval(intervalRef.current)
    if (total > 1) {
      intervalRef.current = setInterval(() => {
        setActiveIdx(prev => (prev + 1) % total)
      }, 3500)
    }
  }, [total])

  // 화면에 보이는 동안만 자동 전환 (처음 보일 때 첫 사진부터)
  useEffect(() => {
    if (visible) resetTimer()
    else clearInterval(intervalRef.current)
    return () => clearInterval(intervalRef.current)
  }, [resetTimer, visible])

  useEffect(() => {
    if (total > 0 && activeIdx >= total) setActiveIdx(0)
  }, [total, activeIdx])

  const goPrev = () => {
    setActiveIdx(p => (p - 1 + total) % total)
    resetTimer()
  }
  const goNext = () => {
    setActiveIdx(p => (p + 1) % total)
    resetTimer()
  }

  // placeholder
  if (total === 0) {
    return (
      <AnimatedSection className="ts-sec ts-gallery ts-anim-gallery-v2">
        {galleryEyebrow && <div className="ts-eyebrow">{galleryEyebrow}</div>}
        <div style={{ aspectRatio: '4/5', background: '#eee' }} />
        <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 12 }}>
          {[0,1,2].map(i => <div key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: i === 0 ? '#1a1a1a' : '#d4d4d4' }} />)}
        </div>
      </AnimatedSection>
    )
  }

  const webUrls = images.map(img => img.webUrl).filter(Boolean) as string[]

  return (
    <AnimatedSection className="ts-sec ts-gallery ts-anim-gallery-v2">
      {galleryEyebrow && <div className="ts-eyebrow">{galleryEyebrow}</div>}
      {/* 무한 루프 페이드 슬라이드 + 화살표 */}
      <div ref={visRef} style={{ position: 'relative' }}>
        <div
          className="ts-anim-item ts-anim-delay-1"
          style={{ position: 'relative', aspectRatio: '4/5', overflow: 'hidden', background: '#eee', cursor: 'pointer' }}
          onClick={() => onOpenLightbox?.(webUrls, activeIdx)}
        >
          {images.map((img, i) => (
            <div key={img.id} style={{
              position: 'absolute', inset: 0,
              opacity: i === activeIdx ? 1 : 0,
              transition: 'opacity 1.2s ease-in-out',
            }}>
              <GalleryImg
                src={img.webUrl}
                settings={settingsFor(i)}
                aspectRatio="4/5"
                style={{ width: '100%', height: '100%' }}
              />
            </div>
          ))}
        </div>
        {/* 좌우 화살표 */}
        {total > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="이전"
              style={{
                position: 'absolute', left: 4, top: '50%', transform: 'translateY(-50%)',
                width: 28, height: 28,
                background: 'transparent', border: 'none',
                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 'calc(22px * var(--ts-font-scale, 1))', color: '#fff', lineHeight: 1,
                textShadow: '0 1px 4px rgba(0,0,0,0.45)', zIndex: 2,
              }}
            >
              ‹
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="다음"
              style={{
                position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)',
                width: 28, height: 28,
                background: 'transparent', border: 'none',
                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 'calc(22px * var(--ts-font-scale, 1))', color: '#fff', lineHeight: 1,
                textShadow: '0 1px 4px rgba(0,0,0,0.45)', zIndex: 2,
              }}
            >
              ›
            </button>
          </>
        )}
      </div>
      {/* 도트 인디케이터 */}
      {total > 1 && (
        <div
          className="ts-anim-item ts-anim-delay-2"
          style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 12 }}
        >
          {images.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => { setActiveIdx(i); resetTimer() }}
              style={{
                width: 6, height: 6, borderRadius: '50%', padding: 0, border: 'none',
                background: i === activeIdx ? '#1a1a1a' : '#d4d4d4',
                transition: 'background 0.3s', cursor: 'pointer',
              }}
            />
          ))}
        </div>
      )}
    </AnimatedSection>
  )
}

/* ==========================================================================
 * CountingNumber — 0 → target 까지 숫자가 올라가는 카운터
 * 화면에 보이는 순간 requestAnimationFrame 으로 카운팅 시작.
 * easeOutCubic 으로 처음 빠르게, 끝에서 천천히.
 * ========================================================================== */
function CountingNumber({ target, className }: { target: number; className?: string }) {
  const [ioRef, inView] = useInView()
  const spanRef = useRef<HTMLSpanElement | null>(null)
  const [current, setCurrent] = useState(0)
  const hasAnimated = useRef(false)
  const prevTarget = useRef(target)

  const setRefs = useCallback((el: HTMLSpanElement | null) => {
    spanRef.current = el
    ioRef(el)
  }, [ioRef])

  useEffect(() => {
    // target 변경 시 재애니메이션 허용
    if (prevTarget.current !== target) {
      hasAnimated.current = false
      prevTarget.current = target
    }
    if (!inView || hasAnimated.current) return
    hasAnimated.current = true

    const duration = 1600
    const start = performance.now()

    function tick(now: number) {
      const elapsed = now - start
      const progress = Math.min(elapsed / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3) // easeOutCubic
      setCurrent(Math.round(eased * target))
      if (progress < 1) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }, [inView, target])

  // 목표와 동일한 자릿수로 패딩
  const targetLen = String(target).length
  const digits = String(current).padStart(targetLen, '0').split('')

  return (
    <span ref={setRefs} className={className}>
      {digits.map((d, i) => (
        <span key={i} className="ts-i5-n ts-count-digit">{d}</span>
      ))}
    </span>
  )
}

/* ==========================================================================
 * LiveCountdown — 실시간 카운트다운 (DAYS : HOUR : MIN : SEC)
 * 1초마다 갱신. 결혼식 전/당일/후 상태별 메시지 표시.
 * ========================================================================== */
function LiveCountdown({ targetDate, beforeMsg, todayMsg, afterMsg }: {
  targetDate: Date
  beforeMsg: string
  todayMsg: string
  afterMsg: string
}) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  // 결혼식 시각 기준 판정
  const timeDiff = targetDate.getTime() - now.getTime()
  const isPast = timeDiff <= 0 // 결혼식 시간 지남

  // 날짜 기준 D-day (문구용)
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const targetMid = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate())
  const dayDiff = Math.round((targetMid.getTime() - todayMid.getTime()) / (1000 * 60 * 60 * 24))
  const isToday = dayDiff === 0 && !isPast

  // 실시간 시분초 계산 (결혼식 시각까지)
  const absDiff = Math.max(0, timeDiff)
  const days = Math.floor(absDiff / (1000 * 60 * 60 * 24))
  const hours = Math.floor((absDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
  const minutes = Math.floor((absDiff % (1000 * 60 * 60)) / (1000 * 60))
  const seconds = Math.floor((absDiff % (1000 * 60)) / 1000)

  const pad = (n: number) => String(n).padStart(2, '0')

  // 상태별 메시지
  let message: string
  if (isPast) {
    message = afterMsg
  } else if (isToday) {
    message = todayMsg
  } else {
    message = beforeMsg.replace('{d}', String(dayDiff))
  }

  return (
    <div className="ts-live-countdown">
      {!isPast && (
        <>
          <div className="ts-lcd-labels">
            <span>DAYS</span><span>HOUR</span><span>MIN</span><span>SEC</span>
          </div>
          <div className="ts-lcd-digits">
            <span className="ts-lcd-num">{days}</span>
            <span className="ts-lcd-sep">:</span>
            <span className="ts-lcd-num">{pad(hours)}</span>
            <span className="ts-lcd-sep">:</span>
            <span className="ts-lcd-num">{pad(minutes)}</span>
            <span className="ts-lcd-sep">:</span>
            <span className="ts-lcd-num">{pad(seconds)}</span>
          </div>
        </>
      )}
      <p className="ts-lcd-msg">{message}</p>
    </div>
  )
}

/* ==========================================================================
 * GoogleMapEmbed — 영어권 청첩장용 구글지도 (keyless 클래식 output=embed iframe)
 * API 키 불필요. 모바일 드래그/줌 동작. 주소 없으면 회색 placeholder.
 * ========================================================================== */
function GoogleMapEmbed({ address, venueName, aspectRatio = '16 / 10', className }: { address: string; venueName?: string; aspectRatio?: string; className?: string }) {
  // keyless 클래식 임베드(output=embed): 모바일에서 한 손가락 드래그/핀치 줌 정상 동작.
  // API 키 불필요(Maps Embed API의 place 모드는 모바일에서 탭 시 앱으로 넘어가 드래그가 안 되던 문제 해결).
  const q = encodeURIComponent((address || venueName || '').trim())
  if (!q) {
    return <div className={className} style={{ width: '100%', aspectRatio, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#eee', color: '#999', fontSize: 12 }}>Map unavailable</div>
  }
  return (
    <iframe
      className={className}
      title={venueName || 'map'}
      src={`https://maps.google.com/maps?q=${q}&hl=en&z=16&output=embed`}
      style={{ width: '100%', aspectRatio, border: 0, display: 'block' }}
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      allowFullScreen
    />
  )
}

// 언어에 따라 지도 제공자 선택 (en=구글 임베드, ko=카카오)
function MapBox({ useGoogle, ...props }: { useGoogle?: boolean; address: string; venueName?: string; aspectRatio?: string; className?: string }) {
  return useGoogle ? <GoogleMapEmbed {...props} /> : <KakaoMapBox {...props} />
}

/* ==========================================================================
 * KakaoMapBox — 주소 기반 카카오맵 렌더링
 * Geocoder로 주소→좌표 변환 후 지도 + 마커 표시.
 * SDK 실패 시 회색 placeholder 표시.
 * ========================================================================== */

function KakaoMapBox({
  address,
  venueName,
  aspectRatio = '16 / 10',
  className = '',
}: {
  address: string
  venueName?: string
  aspectRatio?: string
  className?: string
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<unknown>(null)
  const [failed, setFailed] = useState(false)
  // 'locked' = 잠금(메시지 없음), 'hint' = 안내 메시지 표시, 'active' = 지도 활성화
  const [mapState, setMapState] = useState<'locked' | 'hint' | 'active'>('locked')
  const mapActive = mapState === 'active'
  const deactivateTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // 오버레이 터치 핸들러: locked → hint → active
  const handleOverlayTap = useCallback(() => {
    if (mapState === 'locked') {
      setMapState('hint')
      // 3초 후 힌트가 아직 보이면 다시 잠금
      if (hintTimer.current) clearTimeout(hintTimer.current)
      hintTimer.current = setTimeout(() => {
        setMapState(prev => prev === 'hint' ? 'locked' : prev)
      }, 3000)
    } else if (mapState === 'hint') {
      if (hintTimer.current) clearTimeout(hintTimer.current)
      setMapState('active')
    }
  }, [mapState])

  // 지도 외부 터치 시 비활성화
  useEffect(() => {
    if (mapState === 'locked') return
    const handler = (e: TouchEvent | MouseEvent) => {
      if (containerRef.current && !containerRef.current.parentElement?.contains(e.target as Node)) {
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

  useEffect(() => {
    // 주소 변경 시 기존 맵 제거 후 재생성
    if (mapRef.current) {
      mapRef.current = null
      if (containerRef.current) containerRef.current.innerHTML = ''
    }
    setFailed(false)
    if (!address || !containerRef.current) return
    let cancelled = false

    loadKakaoMapSDK()
      .then(() => {
        if (cancelled || !containerRef.current) return
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const kakao = (window as any).kakao
        if (!kakao?.maps) { setFailed(true); return }

        const geocoder = new kakao.maps.services.Geocoder()
        geocoder.addressSearch(address, (result: { x: string; y: string }[], status: string) => {
          if (cancelled || !containerRef.current) return
          if (status !== kakao.maps.services.Status.OK || !result[0]) {
            // fallback: 키워드 검색
            const places = new kakao.maps.services.Places()
            const keyword = venueName ? `${venueName} ${address}` : address
            places.keywordSearch(keyword, (pResult: { x: string; y: string }[], pStatus: string) => {
              if (cancelled || !containerRef.current) return
              if (pStatus !== kakao.maps.services.Status.OK || !pResult[0]) {
                setFailed(true)
                return
              }
              createMap(kakao, containerRef.current!, pResult[0].y, pResult[0].x)
            })
            return
          }
          createMap(kakao, containerRef.current!, result[0].y, result[0].x)
        })
      })
      .catch(() => { if (!cancelled) setFailed(true) })

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    function createMap(kakao: any, el: HTMLDivElement, lat: string, lng: string) {
      const pos = new kakao.maps.LatLng(parseFloat(lat), parseFloat(lng))
      const map = new kakao.maps.Map(el, { center: pos, level: 3 })
      new kakao.maps.Marker({ position: pos, map })
      mapRef.current = map
    }

    return () => { cancelled = true }
  }, [address, venueName])

  if (failed || !address) {
    return (
      <div
        className={`ts-ph ${className}`}
        style={{ aspectRatio, background: 'linear-gradient(135deg, #e8e8e8 0%, #d4d4d4 100%)' }}
      />
    )
  }

  return (
    <div style={{ position: 'relative' }}>
      <div
        ref={containerRef}
        className={className}
        style={{ aspectRatio, width: '100%', background: '#eee' }}
      />
      {/* 지도 스크롤 가로채기 방지 오버레이 — 1차 터치: 안내, 2차 터치: 활성화 */}
      {!mapActive && (
        <div
          onClick={handleOverlayTap}
          style={{
            position: 'absolute', inset: 0, zIndex: 1, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'rgba(255,255,255,0.01)',
          }}
        >
          {mapState === 'hint' && (
            <span style={{
              padding: '6px 14px', borderRadius: 20,
              background: 'rgba(0,0,0,0.45)', color: '#fff',
              fontSize: 11, fontFamily: 'var(--font-ko)', letterSpacing: '0.02em',
              pointerEvents: 'none',
            }}>
              지도를 한 번 더 터치하면 이동할 수 있어요
            </span>
          )}
        </div>
      )}
    </div>
  )
}

/* ==========================================================================
 * AddressCopy — 주소 텍스트 + 📋 복사 버튼
 * ========================================================================== */
function AddressCopy({ address, className = '' }: { address: string; className?: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = useCallback(() => {
    if (!address) return
    navigator.clipboard.writeText(address).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }, [address])

  return (
    <span className={`ts-addr-copy ${className}`}>
      <span className="ts-addr-text">{sanitizeTextForRender(address)}</span>
      <button type="button" className="ts-addr-btn" onClick={handleCopy} title="주소 복사">
        {copied ? (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
        ) : (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
        )}
      </button>
    </span>
  )
}

/* ==========================================================================
 * GuestbookForm — 방명록 글쓰기 폼
 * invitationId가 있으면 실제 API 호출, 없으면 시각적 표시만.
 * ========================================================================== */
function GuestbookForm({
  invitationId,
  onSubmitted,
}: {
  invitationId?: string
  onSubmitted?: () => void
}) {
  const [name, setName] = useState('')
  const [guestPassword, setGuestPassword] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)

  const handleSubmit = useCallback(async () => {
    if (!name.trim() || !message.trim() || submitting) return
    if (!invitationId) return // 에디터 프리뷰에서는 작동하지 않음
    setSubmitting(true)
    try {
      const res = await fetch('/api/guestbook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invitationId,
          guestName: name.trim(),
          message: message.trim(),
          password: guestPassword || undefined,
        }),
      })
      if (res.ok) {
        try { saveKeyFromResponse(invitationId, await res.json()) } catch { /* ignore */ }
        setName('')
        setGuestPassword('')
        setMessage('')
        setDone(true)
        setTimeout(() => setDone(false), 2000)
        onSubmitted?.()
      }
    } catch {
      // silently fail
    } finally {
      setSubmitting(false)
    }
  }, [name, guestPassword, message, invitationId, submitting, onSubmitted])

  return (
    <div className="ts-gb-form">
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="이름"
        maxLength={50}
        className="ts-gb-input"
      />
      {invitationId && <GuestbookPasswordField value={guestPassword} onChange={setGuestPassword} className="ts-gb-input" />}
      <textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="축하 메시지를 남겨주세요"
        maxLength={500}
        rows={3}
        className="ts-gb-textarea"
      />
      <button
        type="button"
        onClick={handleSubmit}
        disabled={submitting || !name.trim() || !message.trim()}
        className="ts-gb-submit"
      >
        {done ? '등록 완료!' : submitting ? '등록 중...' : '등록'}
      </button>
    </div>
  )
}

/* ==========================================================================
 * RsvpModal — 참석 의사 모달
 * .ts-preview 안에 absolute로 배치되며, 현재 보이는 영역(스크롤 위치)에
 * 모달을 표시. 모바일 키보드에 의해 필드가 가려지지 않도록 visualViewport 대응.
 * ========================================================================== */
function RsvpModal({
  open,
  onClose,
  invitationId,
  showMealOption,
  showShuttleOption,
  showAfterPartyOption,
  optionTitles,
  showPhoneOption,
  showSideDetail,
  sideDetailOptions,
  rsvpNotice,
  messagePlaceholder,
  initialAttendance,
  language,
}: {
  open: boolean
  onClose: () => void
  invitationId?: string
  showMealOption?: boolean
  showShuttleOption?: boolean
  showAfterPartyOption?: boolean
  optionTitles?: { meal?: string; shuttle?: string; afterParty?: string }
  showPhoneOption?: boolean
  showSideDetail?: boolean
  sideDetailOptions?: { groomSelf?: boolean; groomFather?: boolean; groomMother?: boolean; brideSelf?: boolean; brideFather?: boolean; brideMother?: boolean }
  rsvpNotice?: string
  messagePlaceholder?: string
  initialAttendance?: 'attending' | 'not_attending'
  language?: 'ko' | 'en'
}) {
  const isEn = language === 'en'
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [attendance, setAttendance] = useState<'attending' | 'not_attending' | 'undecided' | ''>('')
  const [count, setCount] = useState(1)
  const [mealAttendance, setMealAttendance] = useState<'yes' | 'no' | ''>('')
  const [shuttleBus, setShuttleBus] = useState<'yes' | 'no' | ''>('')
  const [afterParty, setAfterParty] = useState<'yes' | 'no' | ''>('')
  const [side, setSide] = useState<'groom' | 'bride' | ''>('')
  const [sideDetail, setSideDetail] = useState<'self' | 'father' | 'mother' | ''>('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const overlayRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)

  useContainedOverlay(overlayRef, open)

  // initialAttendance가 전달되면 모달 열릴 때 반영
  useEffect(() => {
    if (open && initialAttendance) {
      setAttendance(initialAttendance)
    }
  }, [open, initialAttendance])

  // 모바일 키보드 대응 + body 스크롤 잠금
  useEffect(() => {
    if (!open) return
    // body 스크롤 잠금
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const vv = window.visualViewport
    if (vv) {
      const handleVVResize = () => {
        if (!contentRef.current) return
        // 키보드가 올라왔을 때만 maxHeight 제한 (뷰포트가 100px 이상 줄어든 경우)
        const keyboardOpen = vv.height < window.innerHeight - 100
        if (keyboardOpen) {
          contentRef.current.style.maxHeight = `${vv.height - 40}px`
        } else {
          contentRef.current.style.maxHeight = ''
        }
      }
      vv.addEventListener('resize', handleVVResize)
      handleVVResize()
      return () => {
        document.body.style.overflow = prev
        vv.removeEventListener('resize', handleVVResize)
      }
    }

    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  const handleSubmit = useCallback(async () => {
    if (!name.trim() || submitting) return
    if (!invitationId) return
    if (!attendance) return
    if (showPhoneOption && phone.length > 0 && phone.length < 4) return
    if (showSideDetail && side && !sideDetail) return
    setSubmitting(true)
    try {
      const res = await fetch('/api/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invitationId,
          guestName: name.trim(),
          guestPhone: phone || undefined,
          attendance,
          guestCount: attendance === 'attending' ? count : 0,
          message: message.trim() || undefined,
          ...(showMealOption && attendance === 'attending' && mealAttendance ? { mealAttendance } : {}),
          ...(showShuttleOption && attendance === 'attending' && shuttleBus ? { shuttleBus } : {}),
          ...(showAfterPartyOption && attendance === 'attending' && afterParty ? { afterParty } : {}),
          side: side || undefined,
          sideDetail: sideDetail || undefined,
        }),
      })
      if (res.ok) {
        setDone(true)
        setTimeout(() => {
          onClose()
          setDone(false)
          setName('')
          setPhone('')
          setAttendance('')
          setCount(1)
          setMealAttendance('')
          setShuttleBus('')
          setAfterParty('')
          setSide('')
          setSideDetail('')
          setMessage('')
        }, 1500)
      }
    } catch {
      // silently fail
    } finally {
      setSubmitting(false)
    }
  }, [name, phone, attendance, count, mealAttendance, shuttleBus, afterParty, side, sideDetail, message, invitationId, submitting, onClose, showMealOption, showShuttleOption, showAfterPartyOption, showPhoneOption, showSideDetail])

  const [closing, setClosing] = useState(false)

  const handleClose = useCallback(() => {
    setClosing(true)
    setTimeout(() => {
      setClosing(false)
      onClose()
    }, 350)
  }, [onClose])

  if (!open) return null

  return (
    <div
      ref={overlayRef}
      className={`ts-rsvp-modal-overlay ${closing ? 'ts-rsvp-modal-overlay--closing' : ''}`}
      onClick={(e) => { if (e.target === overlayRef.current) handleClose() }}
    >
      <div ref={contentRef} className={`ts-rsvp-modal ${closing ? 'ts-rsvp-modal--closing' : ''}`}>
        <div className="ts-rsvp-modal-header">
          <button type="button" className="ts-rsvp-modal-close" onClick={handleClose}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {done ? (
          <div className="ts-rsvp-modal-done">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--accent, #888)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            <div style={{ marginTop: 12, fontFamily: 'var(--font-ko)', fontSize: 'calc(14px * var(--ts-font-scale, 1))', color: 'var(--ink)' }}>
              {isEn ? 'Thank you!' : '감사합니다!'}
            </div>
          </div>
        ) : (
          <div className="ts-rsvp-modal-body">
            <div className="ts-rsvp-modal-title">{isEn ? 'Your Response' : '참석 의사 전달'}</div>
            {rsvpNotice && (
              <p style={{
                fontFamily: 'var(--font-ko)',
                fontSize: 'calc(11px * var(--ts-font-scale, 1))',
                color: 'var(--mute)',
                lineHeight: 1.6,
                marginBottom: 12,
                textAlign: 'center',
                whiteSpace: 'pre-line',
              }}>
                {rsvpNotice}
              </p>
            )}
            <div className="ts-rsvp-modal-fields">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isEn ? 'Your Name' : '이름'}
                maxLength={50}
                className="ts-rsvp-modal-input"
              />
              {showPhoneOption && (
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder={isEn ? 'Last 4 Digits of Phone Number' : '연락처 뒷자리 4자리'}
                  className="ts-rsvp-modal-input"
                />
              )}
              <div>
                <span style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(13px * var(--ts-font-scale, 1))', color: 'var(--ink)', display: 'block', marginBottom: 6 }}>{isEn ? 'Guest of' : '하객 구분'}</span>
                <div className="ts-rsvp-modal-toggle">
                  <button type="button" className={`ts-rsvp-modal-opt ${side === 'groom' ? 'active' : ''}`} onClick={() => { setSide('groom'); setSideDetail('') }}>{isEn ? 'Groom' : '신랑측'}</button>
                  <button type="button" className={`ts-rsvp-modal-opt ${side === 'bride' ? 'active' : ''}`} onClick={() => { setSide('bride'); setSideDetail('') }}>{isEn ? 'Bride' : '신부측'}</button>
                </div>
              </div>
              {showSideDetail && side && (
                <div>
                  <span style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(13px * var(--ts-font-scale, 1))', color: 'var(--ink)', display: 'block', marginBottom: 6 }}>{isEn ? 'Attending as' : '초대 경로'}</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {((side === 'groom' && (sideDetailOptions?.groomSelf ?? true)) || (side === 'bride' && (sideDetailOptions?.brideSelf ?? true))) && (
                      <button type="button" className={`ts-rsvp-modal-opt ${sideDetail === 'self' ? 'active' : ''}`} onClick={() => setSideDetail('self')} style={{ flex: 1, minWidth: 0, padding: '6px 4px', fontSize: 'calc(12px * var(--ts-font-scale, 1))', textAlign: 'center' }}>{isEn ? (side === 'groom' ? 'Groom' : 'Bride') : (side === 'groom' ? '신랑' : '신부')}</button>
                    )}
                    {((side === 'groom' && (sideDetailOptions?.groomFather ?? true)) || (side === 'bride' && (sideDetailOptions?.brideFather ?? true))) && (
                      <button type="button" className={`ts-rsvp-modal-opt ${sideDetail === 'father' ? 'active' : ''}`} onClick={() => setSideDetail('father')} style={{ flex: 1, minWidth: 0, padding: '6px 4px', fontSize: 'calc(12px * var(--ts-font-scale, 1))', textAlign: 'center' }}>{isEn ? (side === 'groom' ? "Groom's Father" : "Bride's Father") : ((side === 'groom' ? '신랑' : '신부') + ' 아버지')}</button>
                    )}
                    {((side === 'groom' && (sideDetailOptions?.groomMother ?? true)) || (side === 'bride' && (sideDetailOptions?.brideMother ?? true))) && (
                      <button type="button" className={`ts-rsvp-modal-opt ${sideDetail === 'mother' ? 'active' : ''}`} onClick={() => setSideDetail('mother')} style={{ flex: 1, minWidth: 0, padding: '6px 4px', fontSize: 'calc(12px * var(--ts-font-scale, 1))', textAlign: 'center' }}>{isEn ? (side === 'groom' ? "Groom's Mother" : "Bride's Mother") : ((side === 'groom' ? '신랑' : '신부') + ' 어머니')}</button>
                    )}
                  </div>
                </div>
              )}
              <div className="ts-rsvp-modal-toggle ts-rsvp-modal-toggle--3">
                <button
                  type="button"
                  className={`ts-rsvp-modal-opt ${attendance === 'attending' ? 'active' : ''}`}
                  onClick={() => setAttendance('attending')}
                >
                  {isEn ? 'Yes' : '참석'}
                </button>
                <button
                  type="button"
                  className={`ts-rsvp-modal-opt ${attendance === 'undecided' ? 'active' : ''}`}
                  onClick={() => setAttendance('undecided')}
                >
                  {isEn ? 'Pending' : '미정'}
                </button>
                <button
                  type="button"
                  className={`ts-rsvp-modal-opt ${attendance === 'not_attending' ? 'active' : ''}`}
                  onClick={() => setAttendance('not_attending')}
                >
                  {isEn ? 'No' : '불참'}
                </button>
              </div>
              {attendance === 'attending' && (
                <div className="ts-rsvp-modal-count">
                  <span style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(13px * var(--ts-font-scale, 1))', color: 'var(--ink)' }}>{isEn ? 'Number of Guests' : '참석 인원'}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <button
                      type="button"
                      className="ts-rsvp-modal-cnt-btn"
                      onClick={() => setCount((c) => Math.max(1, c - 1))}
                    >
                      -
                    </button>
                    <span style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(16px * var(--ts-font-scale, 1))', fontWeight: 600, minWidth: 20, textAlign: 'center' }}>{count}</span>
                    <button
                      type="button"
                      className="ts-rsvp-modal-cnt-btn"
                      onClick={() => setCount((c) => Math.min(10, c + 1))}
                    >
                      +
                    </button>
                  </div>
                </div>
              )}
              {showMealOption && attendance === 'attending' && (
                <div>
                  <span style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(13px * var(--ts-font-scale, 1))', color: 'var(--ink)', display: 'block', marginBottom: 6 }}>{optionTitles?.meal?.trim() || (isEn ? 'Meal' : '식사 여부')}</span>
                  <div className="ts-rsvp-modal-toggle">
                    <button type="button" className={`ts-rsvp-modal-opt ${mealAttendance === 'yes' ? 'active' : ''}`} onClick={() => setMealAttendance('yes')}>{isEn ? 'Yes' : '식사 예정'}</button>
                    <button type="button" className={`ts-rsvp-modal-opt ${mealAttendance === 'no' ? 'active' : ''}`} onClick={() => setMealAttendance('no')}>{isEn ? 'No' : '식사 안 함'}</button>
                  </div>
                </div>
              )}
              {showShuttleOption && attendance === 'attending' && (
                <div>
                  <span style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(13px * var(--ts-font-scale, 1))', color: 'var(--ink)', display: 'block', marginBottom: 6 }}>{optionTitles?.shuttle?.trim() || (isEn ? 'Shuttle Bus' : '대절버스 이용')}</span>
                  <div className="ts-rsvp-modal-toggle">
                    <button type="button" className={`ts-rsvp-modal-opt ${shuttleBus === 'yes' ? 'active' : ''}`} onClick={() => setShuttleBus('yes')}>{isEn ? 'Yes' : '이용 예정'}</button>
                    <button type="button" className={`ts-rsvp-modal-opt ${shuttleBus === 'no' ? 'active' : ''}`} onClick={() => setShuttleBus('no')}>{isEn ? 'No' : '이용 안 함'}</button>
                  </div>
                </div>
              )}
              {showAfterPartyOption && attendance === 'attending' && (
                <div>
                  <span style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(13px * var(--ts-font-scale, 1))', color: 'var(--ink)', display: 'block', marginBottom: 6 }}>{optionTitles?.afterParty?.trim() || (isEn ? 'After-party' : '애프터파티 참석')}</span>
                  <div className="ts-rsvp-modal-toggle">
                    <button type="button" className={`ts-rsvp-modal-opt ${afterParty === 'yes' ? 'active' : ''}`} onClick={() => setAfterParty('yes')}>{isEn ? 'Yes' : '참석'}</button>
                    <button type="button" className={`ts-rsvp-modal-opt ${afterParty === 'no' ? 'active' : ''}`} onClick={() => setAfterParty('no')}>{isEn ? 'No' : '불참'}</button>
                  </div>
                </div>
              )}
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={messagePlaceholder || (isEn ? 'Leave a Message (Optional)' : '축하 메시지 (선택)')}
                maxLength={500}
                rows={2}
                className="ts-rsvp-modal-textarea"
              />
            </div>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting || !name.trim() || !attendance || (showPhoneOption && phone.length > 0 && phone.length < 4) || !!(showSideDetail && side && !sideDetail)}
              className="ts-rsvp-modal-submit"
            >
              {submitting ? (isEn ? 'Sending...' : '전송 중...') : (isEn ? 'Confirm' : '전송하기')}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

/** 한글이 들어간 짧은 영문용 라벨(인트로 위 작은 글) — 자간을 좁힘 (영문 대문자용 넓은 자간이면 한글이 듬성듬성) */
const koCls = (t?: string) => (t && /[가-힣]/.test(t) ? ' ts-ko' : '')

/**
 * THE SIMPLE 청첩장 프리뷰
 *
 * 각 섹션 렌더러는 `variant` 번호를 받아 UI 대안을 분기합니다.
 * 아직 포팅되지 않은 variant는 자동으로 V1 JSX로 폴백합니다.
 */
export default function TheSimplePreview({ data, skipIntroBgFade, onVideoPlay, onVideoStop, lazyImages }: TheSimplePreviewProps) {
  const [rsvpOpen, setRsvpOpen] = useState(false)
  const [rsvpInitAttendance, setRsvpInitAttendance] = useState<'attending' | 'not_attending' | undefined>(undefined)
  const [linkCopied, setLinkCopied] = useState(false)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  // 하객 페이지: 오프닝 사진을 다 받은 뒤(또는 최대 2.5초) 나머지 사진을 뒤에서 미리 받기 시작
  const [imagesReleased, setImagesReleased] = useState(!lazyImages)
  const openingIntroId = data.sectionOrder.find((id) => getSectionType(id) === 'intro' && !data.hiddenSections?.includes(id))
  const openingPhotoUrl = openingIntroId && (data.sectionVariants[openingIntroId] ?? 1) !== 8 ? data.sections.intro?.photo?.url : undefined
  useEffect(() => {
    if (imagesReleased) return
    let done = false
    const release = () => {
      if (done) return
      done = true
      setImagesReleased(true)
    }
    const fallback = setTimeout(release, 2500)
    let after: ReturnType<typeof setTimeout> | undefined
    if (openingPhotoUrl) {
      // 같은 주소라 preload/화면용과 한 번만 받음 — 끝났는지만 확인
      const img = new Image()
      img.onload = img.onerror = () => { after = setTimeout(release, 200) }
      img.src = openingPhotoUrl
    } else {
      after = setTimeout(release, 200)
    }
    return () => {
      done = true
      clearTimeout(fallback)
      if (after) clearTimeout(after)
    }
  }, [imagesReleased, openingPhotoUrl])
  const [lightboxIndex, setLightboxIndex] = useState(0)
  const [lightboxImages, setLightboxImages] = useState<string[]>([])


  // 게스트북 메시지 fetch (실제 청첩장에서만)
  const [guestbookMessages, setGuestbookMessages] = useState<{ id?: string; hasPassword?: boolean; name: string; date: string; text: string }[]>([])
  const [gbFetchKey, setGbFetchKey] = useState(0)

  useEffect(() => {
    if (!data.id) return
    let cancelled = false
    fetch(`/api/guestbook?invitationId=${data.id}`)
      .then((r) => r.ok ? r.json() as Promise<{ data: { id?: string | number; guest_name: string; message: string; created_at: string; hasPassword?: boolean }[] }> : null)
      .then((json) => {
        if (cancelled || !json?.data) return
        setGuestbookMessages(
          json.data.map((m) => {
            const d = new Date(m.created_at)
            return {
              id: m.id != null ? String(m.id) : undefined,
              hasPassword: m.hasPassword,
              name: m.guest_name,
              date: `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`,
              text: m.message,
            }
          }),
        )
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [data.id, gbFetchKey])

  const renderGbOwn = (s: { id?: string; hasPassword?: boolean; text: string }, style: React.CSSProperties) =>
    data.id && s.id ? (
      <GuestbookOwnActions
        invitationId={data.id}
        message={{ id: s.id, message: s.text, hasPassword: s.hasPassword }}
        onUpdated={(id, text) => setGuestbookMessages((prev) => prev.map((m) => (m.id === id ? { ...m, text } : m)))}
        onDeleted={(id) => setGuestbookMessages((prev) => prev.filter((m) => m.id !== id))}
        style={style}
      />
    ) : null

  const handleGuestbookSubmitted = useCallback(() => {
    setGbFetchKey((k) => k + 1)
  }, [])

  const openLightbox = useCallback((images: string[], index: number) => {
    setLightboxImages(images)
    setLightboxIndex(index)
    setLightboxOpen(true)
  }, [])

  // 영어권 청첩장(language==='en')용: 시간을 "2:00 PM" 형식으로 변환 ("HH:MM" 파싱)
  const isEnLang = data.language === 'en'
  const formatTimeEn = (t?: string): string => {
    const mt = /^(\d{1,2}):(\d{2})/.exec(t || '')
    if (!mt) return '1:00 PM'
    let h = parseInt(mt[1], 10); const mm = mt[2]
    const ampm = h >= 12 ? 'PM' : 'AM'
    h = h % 12; if (h === 0) h = 12
    return mm === '00' ? `${h}:00 ${ampm}` : `${h}:${mm} ${ampm}`
  }

  const weddingMeta = useMemo(() => {
    const date = data.wedding.date ? parseDateOnly(data.wedding.date) : parseDateOnly('2026-05-16')
    const y = date.getFullYear()
    const m = date.getMonth() + 1
    const d = date.getDate()
    const monthName = date.toLocaleString('en-US', { month: 'long' }).toUpperCase()
    const weekday = date.toLocaleString(data.language === 'en' ? 'en-US' : 'ko-KR', { weekday: 'long' })
    return { y, m, d, monthName, weekday }
  }, [data.wedding.date, data.language])

  // Variant 1 · 달력 생성 (전체 월)
  const calendar = useMemo(() => {
    const date = data.wedding.date ? parseDateOnly(data.wedding.date) : parseDateOnly('2026-05-16')
    const year = date.getFullYear()
    const month = date.getMonth()
    const target = date.getDate()
    const firstDay = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const cells: { day: number | null; pick: boolean }[] = []
    for (let i = 0; i < firstDay; i++) cells.push({ day: null, pick: false })
    for (let d = 1; d <= daysInMonth; d++) cells.push({ day: d, pick: d === target })
    while (cells.length % 7 !== 0) cells.push({ day: null, pick: false })
    const rows: { day: number | null; pick: boolean }[][] = []
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7))
    return rows
  }, [data.wedding.date])

  const groomName = data.groom.name || '한지훈'
  const brideName = data.bride.name || '윤서연'
  const groomNameEn = data.groom.nameEn || ''
  const brideNameEn = data.bride.nameEn || ''
  const venueName = data.wedding.venue.name || '그랜드 하얏트 서울'
  const venueHall = data.wedding.venue.hall || ''
  const venueAddress = data.wedding.venue.address || '서울특별시 용산구 소월로 322'
  const sdTs = data.wedding.showDate !== false
  const svTs = data.wedding.showVenue !== false
  const intro = data.sections.intro
  const greeting = data.sections.greeting
  const couple = data.sections.couple
  const info = data.sections.info
  const direction = data.sections.direction
  const interview = data.sections.interview
  const guide = data.sections.guide
  const video = data.sections.video
  const account = data.sections.account
  const rsvp = data.sections.rsvp
  const thanks = data.sections.thanks
  const family = data.sections.family

  // 섹션 렌더러 매핑 — variant 번호에 따라 분기
  // 포팅되지 않은 variant는 V1 JSX로 자동 폴백
  // 두 번째 인자는 섹션 인스턴스 ID (예: 'gallery', 'gallery-1734567890')
  const renderers: Record<string, (variant: number, instanceId: string) => React.ReactNode> = {
    intro: (v) => {
      // 공통 데이터 포맷
      const mm = String(weddingMeta.m).padStart(2, '0')
      const dd = String(weddingMeta.d).padStart(2, '0')
      const yy = weddingMeta.y
      const monthUpper = (weddingMeta.monthName || '').toUpperCase()
      const weekdayUpper = (weddingMeta.weekday || '').toUpperCase()
      const timeDisplay = isEnLang ? formatTimeEn(data.wedding.time) : (data.wedding.timeDisplay || '오후 1시')
      const initials = `${groomName.slice(0, 1)}&${brideName.slice(0, 1)}`
      const showNames = intro.showNames || 'korean'
      const textPos = intro.textPosition || 'center'
      // 미세 조정 (화면 높이의 -15% ~ +15%) — 위치에 더해짐
      const textDy = typeof intro.textOffset === 'number' ? Math.max(-15, Math.min(15, intro.textOffset)) : 0
      const textPosCls = (textPos !== 'center' ? ` ts-text-${textPos}` : '') + (textDy ? ' ts-text-nudge' : '')
      const textDyStyle = (textDy ? { ['--ts-text-dy' as string]: `${textDy}svh` } : {}) as React.CSSProperties

      // IntroBg 헬퍼 — 사진 or 배경색 렌더링 + 오버레이 (V2~V9 공통)
      // 오버레이를 직접 정했으면(0% 포함) 디자인마다 깔린 고정 어둡게(그라데이션 · 55% 막)를 빼고 그 값만
      const ownOverlayCls = intro.overlayColor ? ' ts-own-overlay' : ''
      const introBg = () => {
        const photo = intro.photo
        if (photo?.url) {
          return (
            <>
              <CropBg eager src={photo.url} settings={photo.settings} className="ts-in-bg" style={{ position: 'absolute', inset: 0 }} />
              {intro.overlayColor && (
                <div style={{ position: 'absolute', inset: 0, background: intro.overlayColor, pointerEvents: 'none', zIndex: 1 }} />
              )}
            </>
          )
        }
        return <div className="ts-in-bg ts-in-bg--black" style={intro.bgColor ? { background: intro.bgColor } : undefined} />
      }

      // 이름 렌더링 헬퍼 — showNames 값에 따라 렌더
      // mode: 'stack' (줄바꿈), 'inline' (한 줄)
      const renderNames = (mode: 'stack' | 'inline' = 'stack') => {
        if (showNames === 'english') {
          const gEn = groomNameEn || groomName
          const bEn = brideNameEn || brideName
          return mode === 'stack' ? <>{gEn}<br />&amp; {bEn}</> : <>{gEn} &amp; {bEn}</>
        }
        if (showNames === 'custom') {
          const custom = intro.customNames || `${groomName} & ${brideName}`
          const lines = custom.split('\n')
          return <>{lines.map((l, i) => <span key={i}>{i > 0 && <br />}{l}</span>)}</>
        }
        // korean (기본)
        return mode === 'stack' ? <>{groomName}<br />&amp; {brideName}</> : <>{groomName} &amp; {brideName}</>
      }

      // 한글 이름일 때 폰트 크기 축소용 클래스
      // 표지 이름만 다른 영문 폰트 (intro.nameFont) — 한글은 본문 한글 폰트로 이어짐
      const namesCls = (showNames === 'english' ? '' : ' ts-names-ko') + (intro.nameFont && DISPLAY_FONTS.some((f) => f.id === intro.nameFont) ? ' ts-intro-name-font' : '')

      // 텍스트 색상 클래스 (V1-V9: 기본 light, V10: 기본 dark)
      const introTextCls = (() => {
        if (v === 10) return intro.textColor === 'light' ? ' ts-in10--light' : ''
        return intro.textColor === 'dark' ? ' ts-intro-dark' : ''
      })()

      // V1 · Editorial Cover (photo background)
      if (v === 1) {
        const photo = intro.photo
        return (
          <AnimatedSection className="ts-sec ts-intro" key={`intro-${v}`} style={{ padding: 0 }}>
            <div className={`ts-in1${textPosCls}${introTextCls}${ownOverlayCls}`} style={textDyStyle}>
              {photo?.url
                ? <>
                    <CropBg eager src={photo.url} settings={photo.settings} className={`bg ${skipIntroBgFade ? 'ts-in-anim-cover' : 'ts-in-anim'}`} style={{ position: 'absolute', inset: 0 }} />
                    {intro.overlayColor && (
                      <div style={{ position: 'absolute', inset: 0, background: intro.overlayColor, pointerEvents: 'none', zIndex: 1 }} />
                    )}
                  </>
                : <div className={`bg ${skipIntroBgFade ? 'ts-in-anim-cover' : 'ts-in-anim'}`} style={intro.bgColor ? { background: intro.bgColor } : undefined} />
              }
              <div className="content">
                <div className="top ts-in-anim">
                  <div>
                    Vol. I
                    <br />
                    <b>MMXXVI</b>
                  </div>
                  <div className="r">
                    <b>Wedding</b>
                    Invitation
                  </div>
                </div>
                <div className="center">
                  <div className={`kicker ts-in-anim${koCls(intro.eyebrow)}`}>{intro.eyebrow || 'The Simple'}</div>
                  <div className="rule ts-in-anim" />
                  <h3 className={`ts-in-anim${namesCls}`}>
                    {renderNames('stack')}
                  </h3>
                  {sdTs && (
                    <div className="sub ts-in-anim">
                      {yy} · {mm} · {dd}
                    </div>
                  )}
                </div>
                <div className="bottom ts-in-anim">
                  {sdTs && (
                    <div>
                      <b>Save the Date</b>
                      {weekdayUpper} · {timeDisplay}
                    </div>
                  )}
                  {svTs && (
                    <div className="r">
                      <b>{venueName}</b>
                      {venueHall && venueHall}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </AnimatedSection>
        )
      }

      // V2 · Cinematic Fade (다크 배경)
      if (v === 2) {
        const splitBottom = textPos === 'top'
        return (
          <AnimatedSection className="ts-sec ts-intro" key={`intro-${v}`} style={{ padding: 0 }}>
            <div className={`ts-in2${textPosCls}${introTextCls}${ownOverlayCls}`} style={textDyStyle}>
              {introBg()}
              <div className="ts-in2-content">
                <div className={`eng ts-in-anim${koCls(intro.eyebrow)}`}>{intro.eyebrow || 'We Invite You'}</div>
                <h3 className={`ts-in-anim${namesCls}`}>
                  {renderNames('stack')}
                </h3>
                {!splitBottom && sdTs && (
                  <>
                    <div className="rule ts-in-anim" />
                    <div className="date ts-in-anim">{yy} · {mm} · {dd}</div>
                    <div className="day ts-in-anim">{weekdayUpper} · {timeDisplay}</div>
                  </>
                )}
              </div>
              {splitBottom && sdTs && (
                <div className="ts-in2-bottom ts-in-anim">
                  <div className="date">{yy} · {mm} · {dd}</div>
                  <div className="day">{weekdayUpper} · {timeDisplay}</div>
                </div>
              )}
            </div>
          </AnimatedSection>
        )
      }

      // V3 · Minimal Frame (다크 배경 + 화이트 프레임)
      if (v === 3) {
        return (
          <AnimatedSection className="ts-sec ts-intro" key={`intro-${v}`} style={{ padding: 0 }}>
            <div className={`ts-in3${textPosCls}${introTextCls}${ownOverlayCls}`} style={textDyStyle}>
              {introBg()}
              <div className="ts-in3-frame ts-in-anim">
                <div className="ts-in3-inner">
                  <div className={`eng ts-in-child${koCls(intro.eyebrow)}`}>{intro.eyebrow || 'Save the Date'}</div>
                  <h3 className={`ts-in-child${namesCls}`}>
                    {renderNames('inline')}
                  </h3>
                  {sdTs && (
                    <div className="date ts-in-child">
                      {monthUpper} · {dd} · {yy}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </AnimatedSection>
        )
      }

      // V4 · Arch Doorway (아치 문)
      if (v === 4) {
        return (
          <AnimatedSection className="ts-sec ts-intro" key={`intro-${v}`} style={{ padding: 0 }}>
            <div className={`ts-in4${introTextCls}${ownOverlayCls}`} style={intro.bgColor ? { background: intro.bgColor } : undefined}>
              <div className="ts-in4-gate ts-in-anim">
                {intro.photo?.url
                  ? <>
                      <CropBg eager src={intro.photo.url} settings={intro.photo.settings} className="ts-in-bg" style={{ position: 'absolute', inset: 0 }} />
                      {intro.overlayColor && (
                        <div style={{ position: 'absolute', inset: 0, background: intro.overlayColor, pointerEvents: 'none', zIndex: 1 }} />
                      )}
                    </>
                  : <div className="ts-in-bg ts-in-bg--black" />
                }
                <div className="ts-in4-gate-overlay" />
                <div className="ts-in4-gate-text">
                  <div className={`eyebrow ts-in-anim${koCls(intro.eyebrow)}`}>{intro.eyebrow || 'Save the Date'}</div>
                  <div className={`names ts-in-anim${namesCls}`}>
                    {renderNames('stack')}
                  </div>
                  {sdTs && (
                    <div className="date ts-in-anim">
                      {monthUpper} · {dd} · {yy}
                    </div>
                  )}
                </div>
              </div>
              <div className="ts-in4-below">
                {svTs && <div className="venue ts-in-anim">{venueName}{venueHall && ` · ${venueHall}`}</div>}
              </div>
            </div>
          </AnimatedSection>
        )
      }

      // V5 · Editorial Giant Date (에디토리얼)
      if (v === 5) {
        const digits = dd.split('')
        const splitBottom5 = textPos === 'top'
        return (
          <AnimatedSection className="ts-sec ts-intro" key={`intro-${v}`} style={{ padding: 0 }}>
            <div className={`ts-in5${textPosCls}${introTextCls}${ownOverlayCls}`} style={textDyStyle}>
              {introBg()}
              <div className="ts-in5-top-bar ts-in-anim">
                <span>청첩장 &mdash; No. 001</span>
                {sdTs && <span>{isEnLang ? `${weddingMeta.monthName} ${yy}` : `${yy}년 ${weddingMeta.m}월`}</span>}
              </div>
              <div className="ts-in5-content">
                {sdTs && (
                  <div className="big-number ts-in-anim">
                    {digits.map((d, i) => <span key={i}>{d}</span>)}
                  </div>
                )}
                <div className="ts-in5-title-block">
                  <div className={`eyebrow ts-in-anim${koCls(intro.eyebrow)}`}>{intro.eyebrow || 'Wedding Ceremony'}</div>
                  <div className={`names ts-in-anim${namesCls}`}>{renderNames('inline')}</div>
                  {!splitBottom5 && (sdTs || svTs) && (
                    <>
                      <div className="divider ts-in-anim" />
                      <div className="venue-info ts-in-anim">
                        {sdTs && <>{weekdayUpper} · {timeDisplay}<br /></>}
                        {svTs && <>{venueName}{venueHall && ` · ${venueHall}`}</>}
                      </div>
                    </>
                  )}
                </div>
              </div>
              {splitBottom5 && (sdTs || svTs) && (
                <div className="ts-in5-bottom-info ts-in-anim">
                  {sdTs && (
                    <div className="venue-info">
                      {weekdayUpper} · {timeDisplay}
                    </div>
                  )}
                  {svTs && (
                    <div className="venue-name">
                      {venueName}{venueHall && ` · ${venueHall}`}
                    </div>
                  )}
                </div>
              )}
              <div className="ts-in5-bottom-bar ts-in-anim">
                <div className="open-label">
                  열기
                  <div className="arrow-line" />
                </div>
                <div className="page-num">01 / 01</div>
              </div>
            </div>
          </AnimatedSection>
        )
      }

      // V6 · Ticket Band (티켓)
      if (v === 6) {
        const tickerItems = [
          intro.eyebrow || 'Save the Date',
          ...(sdTs ? [`${monthUpper} ${dd}, ${yy}`] : []),
          renderNames('inline'),
          ...(svTs ? [venueName] : []),
        ]
        const tickerBottom = [
          ...(sdTs ? [weekdayUpper] : []),
          ...(svTs ? [venueHall || 'Grand Ballroom'] : []),
          ...(sdTs ? [timeDisplay] : []),
          `${groomName} & ${brideName}`,
        ]
        return (
          <AnimatedSection className="ts-sec ts-intro" key={`intro-${v}`} style={{ padding: 0 }}>
            <div className={`ts-in6${introTextCls}${ownOverlayCls}`}>
              {introBg()}
              <div className="ts-in6-band ts-in-anim">
                <div className="ts-in6-band-inner">
                  {tickerItems.map((item, i) => <span key={i}>{item}</span>)}
                  {tickerItems.map((item, i) => <span key={`dup-${i}`}>{item}</span>)}
                </div>
              </div>
              <div className="ts-in6-center">
                <div className={`eyebrow ts-in-anim${koCls(intro.eyebrow)}`}>{intro.eyebrow || 'Wedding Invitation'}</div>
                <div className={`names ts-in-anim${namesCls}`}>{renderNames('inline')}</div>
                <div className="rule ts-in-anim" />
                {sdTs && (
                  <div className="date ts-in-anim">
                    {yy} · {mm} · {dd}
                  </div>
                )}
              </div>
              <div className="ts-in6-band ts-in-anim">
                <div className="ts-in6-band-inner reverse">
                  {tickerBottom.map((item, i) => <span key={i}>{item}</span>)}
                  {tickerBottom.map((item, i) => <span key={`dup-${i}`}>{item}</span>)}
                </div>
              </div>
            </div>
          </AnimatedSection>
        )
      }

      // V7 · Crosshair Grid (그리드)
      if (v === 7) {
        return (
          <AnimatedSection className="ts-sec ts-intro" key={`intro-${v}`} style={{ padding: 0 }}>
            <div className={`ts-in7${textPosCls}${introTextCls}${ownOverlayCls}`} style={textDyStyle}>
              {introBg()}
              <div className="h-line ts-in-anim" />
              <div className="h-line ts-in-anim" />
              <div className="v-line ts-in-anim" />
              <div className="v-line ts-in-anim" />
              <div className="corner corner--tl ts-in-anim" />
              <div className="corner corner--tr ts-in-anim" />
              <div className="corner corner--bl ts-in-anim" />
              <div className="corner corner--br ts-in-anim" />
              <div className="ts-in7-content">
                <div className={`tag ts-in-anim${koCls(intro.eyebrow)}`}>No. 001 — {intro.eyebrow || 'Wedding Invitation'}</div>
                <div className={`names ts-in-anim${namesCls}`}>{renderNames('inline')}</div>
                {sdTs && <div className="date ts-in-anim">{monthUpper} {dd}, {yy} · {weekdayUpper}</div>}
              </div>
            </div>
          </AnimatedSection>
        )
      }

      // V8 · Monogram Seal (실) — 항상 영문 이니셜
      if (v === 8) {
        const gEn = groomNameEn || groomName
        const bEn = brideNameEn || brideName
        const enInitials = `${gEn.slice(0, 1).toUpperCase()}&${bEn.slice(0, 1).toUpperCase()}`
        return (
          <AnimatedSection className="ts-sec ts-intro" key={`intro-${v}`} style={{ padding: 0 }}>
            <div className={`ts-in8${introTextCls}`} style={intro.bgColor ? { background: intro.bgColor } : undefined}>
              <div className="seal ts-in-anim">
                <div className="monogram">{enInitials}</div>
              </div>
              <div className="ts-in8-below">
                <div className="names ts-in-anim">{gEn.toUpperCase()} &amp; {bEn.toUpperCase()}</div>
                <div className="rule ts-in-anim" />
                {sdTs && <div className="date ts-in-anim">{monthUpper} · {dd} · {yy}</div>}
                {svTs && <div className="venue ts-in-anim">{venueName}</div>}
              </div>
            </div>
          </AnimatedSection>
        )
      }

      // V9 · Horizontal Rule Stack (룰스택)
      if (v === 9) {
        return (
          <AnimatedSection className="ts-sec ts-intro" key={`intro-${v}`} style={{ padding: 0 }}>
            <div className={`ts-in9${textPosCls}${introTextCls}${ownOverlayCls}`} style={textDyStyle}>
              {introBg()}
              <div className="ts-in9-stack">
                <div className="h-line ts-in-anim" />
                <div className={`h-row eyebrow ts-in-anim${koCls(intro.eyebrow)}`}>{intro.eyebrow || 'Wedding Invitation'}</div>
                <div className="h-line ts-in-anim" />
                <div className={`h-row names ts-in-anim${namesCls}`}>
                  {renderNames('stack')}
                </div>
                <div className="h-line ts-in-anim" />
                <div className="h-row meta ts-in-anim">
                  {sdTs && <>{yy} · {mm} · {dd} · {weekdayUpper}</>}
                  {svTs && <span>{venueName}{venueHall && ` · ${venueHall}`}</span>}
                </div>
                <div className="h-line ts-in-anim" />
              </div>
            </div>
          </AnimatedSection>
        )
      }

      // V10 · Cream Card (크림)
      if (v === 10) {
        return (
          <AnimatedSection className="ts-sec ts-intro" key={`intro-${v}`} style={{ padding: 0 }}>
            <div className={`ts-in10${introTextCls}`} style={intro.bgColor ? { background: intro.bgColor } : undefined}>
              {/* 라벨 */}
              <div className={`eyebrow ts-in-anim${koCls(intro.eyebrow)}`}>{intro.eyebrow || 'Wedding Day'}</div>
              {/* 이름 — 필기체 */}
              <div className={`names ts-in-anim${namesCls}`}>{renderNames('inline')}</div>
              {/* 사진 — 정사각형 프레임 */}
              {intro.photo?.url && (
                <div className="ts-in10-photo ts-in-anim">
                  <CropBg eager src={intro.photo.url} settings={intro.photo.settings} className="ts-in10-img" style={{ position: 'absolute', inset: 0 }} />
                  {intro.overlayColor && (
                    <div style={{ position: 'absolute', inset: 0, background: intro.overlayColor, pointerEvents: 'none', zIndex: 1 }} />
                  )}
                </div>
              )}
              {/* 하단 날짜 + 장소 */}
              <div className="meta ts-in-anim">
                {sdTs && <span>{yy}. {mm}. {dd}</span>}
                {svTs && <span>{venueName}{venueHall && ` ${venueHall}`}</span>}
              </div>
            </div>
          </AnimatedSection>
        )
      }

      // Fallback to V1
      return null
    },

    greeting: (v) => {
      const greetBodyScale = greeting.bodyScale ?? 1
      const greetBodyFs = `calc(13px * var(--ts-font-scale, 1) * ${greetBodyScale})`

      // 하단 서명: 부모님 이름 표시 옵션 (켜면 커플소개 형식, family 데이터 사용)
      // 두 가지 스타일 — cols(커플소개2: 2열+하트) / lines(커플소개1: 가로줄 스택)
      const SigColumn = ({ entry }: { entry: { parents: React.ReactNode; hasParents: boolean; rel: string; name: string } }) => (
        <div style={{ textAlign: 'center' }}>
          {entry.hasParents && <div style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(10.5px * var(--ts-font-scale, 1))', color: 'var(--mute)', marginBottom: 5, whiteSpace: 'nowrap' }}>{entry.parents}<span style={{ opacity: 0.7 }}>의 {entry.rel}</span></div>}
          <div style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(15px * var(--ts-font-scale, 1))', color: 'var(--ink, #333)' }}>{entry.name}</div>
        </div>
      )
      const { parentsSigCols, parentsSigLines } = (() => {
        const fam = data.sections.family
        const decStyle = fam?.deceasedStyle || 'flower'
        // 고인 표시 — 부모님 섹션과 동일 (故 한자 / 국화 아이콘)
        const decIcon = (deceased?: boolean) => {
          if (!deceased) return null
          if (decStyle === 'hanja') return <span className="ts-fam-deceased">故</span>
          return <img src="/icons/chrysanthemum.svg" alt="고인" className="ts-fam-chrysanthemum" />
        }
        const parentNode = (
          f?: { name?: string; deceased?: boolean },
          m?: { name?: string; deceased?: boolean },
        ): { node: React.ReactNode; has: boolean } => {
          const parts: React.ReactNode[] = []
          if (f?.name) parts.push(<span key="f">{decIcon(f.deceased)}{f.name}</span>)
          if (m?.name) {
            if (parts.length) parts.push(<span key="d" className="ts-fam-dot"> · </span>)
            parts.push(<span key="m">{decIcon(m.deceased)}{m.name}</span>)
          }
          return { node: parts.length ? <>{parts}</> : null, has: parts.length > 0 }
        }
        const g = parentNode(fam?.groomFather, fam?.groomMother)
        const b = parentNode(fam?.brideFather, fam?.brideMother)
        if (!greeting.showParents || (!g.has && !b.has)) return { parentsSigCols: null, parentsSigLines: null }
        const groomEntry = { parents: g.node, hasParents: g.has, rel: fam?.groomRelation || '아들', name: groomName }
        const brideEntry = { parents: b.node, hasParents: b.has, rel: fam?.brideRelation || '딸', name: brideName }
        const list = fam?.order === 'bride-first' ? [brideEntry, groomEntry] : [groomEntry, brideEntry]
        const sigMt = 'calc(38px * var(--ts-spacing-scale, 1))'

        // 커플소개2 참고 — 2열, 열 사이에 작은 하트
        const cols = (
          <div className="ts-greet-sig" style={{ marginTop: sigMt, display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: 'calc(16px * var(--ts-font-scale, 1))' }}>
            <SigColumn entry={list[0]} />
            <span style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(10px * var(--ts-font-scale, 1))', color: 'var(--accent, #b76e79)', opacity: 0.7, paddingBottom: 'calc(4px * var(--ts-font-scale, 1))', lineHeight: 1 }}>&#9829;</span>
            <SigColumn entry={list[1]} />
          </div>
        )

        // 커플소개1 참고 — 부모 · 부모의 아들/딸 + 이름 가로줄, 세로 스택 (V1 서명 스타일)
        const lines = (
          <div className="ts-greet-sig" style={{ marginTop: sigMt, display: 'grid', gridTemplateColumns: 'auto auto', columnGap: 'calc(8px * var(--ts-font-scale, 1))', rowGap: 'calc(7px * var(--ts-font-scale, 1))', justifyContent: 'start', alignItems: 'baseline' }}>
            {list.flatMap((c, i) => [
              <div key={`p${i}`} style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(11px * var(--ts-font-scale, 1))', color: 'var(--mute)', textAlign: 'left', whiteSpace: 'nowrap' }}>
                {c.hasParents ? <>{c.parents}<span style={{ opacity: 0.7 }}>의 {c.rel}</span></> : ''}
              </div>,
              <div key={`n${i}`} style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(14px * var(--ts-font-scale, 1))', color: 'var(--ink, #333)', whiteSpace: 'nowrap' }}>{c.name}</div>,
            ])}
          </div>
        )
        return { parentsSigCols: cols, parentsSigLines: lines }
      })()

      // V2 · Karaoke Fill (회색→검정 채워지기, 줄 단위 stagger)
      if (v === 2) {
        const bodyLines = (greeting.body || '').split('\n')
        const ruleDelay = 800 + bodyLines.length * 550
        return (
          <AnimatedSection className="ts-sec ts-greet ts-greet--v2 ts-anim-greet-v2" key={`greeting-${v}`} style={{ textAlign: 'left', ['--sig-delay' as string]: `${ruleDelay + 700}ms` } as React.CSSProperties} threshold={0.15}>
            <div className="ts-greet-label ts-anim-item">{greeting.label}</div>
            <div className="ts-greet-title ts-anim-item" style={{ marginTop: 14, marginBottom: 24 }}>
              {greeting.title}
            </div>
            {bodyLines.map((line, i) => (
              <div
                className="ts-g2-karaoke"
                key={i}
                style={{ fontSize: greetBodyFs, animationDelay: `${800 + i * 550}ms`, minHeight: line.trim() ? undefined : '0.5em' }}
              >
                {line}
              </div>
            ))}
            <div
              className="ts-greet-rule ts-anim-rule"
              style={{ marginLeft: 0, marginTop: 28, animationDelay: `${ruleDelay}ms` }}
            />
            {parentsSigLines}
          </AnimatedSection>
        )
      }
      // V3 · 인용 블록 (이탤릭 quote + attribution)
      if (v === 3) {
        return (
          <AnimatedSection className="ts-sec ts-greet ts-greet--v3 ts-anim-greet-v3" key={`greeting-${v}`} threshold={0.15}>
            <blockquote className="ts-g3-quote ts-anim-item" style={{ fontSize: greetBodyFs }}>
              {greeting.body}
              <span className="ts-g3-attr">— {greeting.label || 'INVITATION'} —</span>
            </blockquote>
            {parentsSigCols}
          </AnimatedSection>
        )
      }
      // V4 · 프레임 박스
      if (v === 4) {
        return (
          <AnimatedSection className="ts-sec ts-greet ts-greet--v4 ts-anim-greet-v4" key={`greeting-${v}`} threshold={0.15}>
            <div className="ts-g4-frame ts-anim-card">
              <div
                className="ts-greet-title ts-anim-item"
                style={{ fontFamily: 'var(--font-display)', fontSize: 'calc(22px * var(--ts-font-scale, 1))', letterSpacing: '0.12em', marginBottom: 14 }}
              >
                {greeting.title || 'SAVE THE DATE'}
              </div>
              <p className="ts-greet-body ts-anim-item" style={{ fontSize: greetBodyFs, lineHeight: 2 }}>
                {greeting.body}
              </p>
              {parentsSigCols ?? (
                <div className="ts-anim-item" style={{ marginTop: 18, fontFamily: 'var(--font-ko)', fontSize: 'calc(13px * var(--ts-font-scale, 1))', color: 'var(--mute)' }}>
                  {groomName} · {brideName}
                </div>
              )}
            </div>
          </AnimatedSection>
        )
      }
      // V5 · Vertical Rule (좌측 세로선 + 우측 텍스트)
      if (v === 5) {
        return (
          <AnimatedSection
            className="ts-sec ts-greet ts-greet--v5 ts-anim-greet-v5"
            key={`greeting-${v}`}
            threshold={0.15}
          >
            <div className="ts-g5-bar ts-anim-vline" />
            <div className="ts-g5-txt">
              <div className="ts-greet-label ts-anim-item" style={{ textAlign: 'left' }}>
                {greeting.label || 'WE INVITE YOU'}
              </div>
              <div
                className="ts-greet-title ts-anim-item"
                style={{ textAlign: 'left', fontSize: 'calc(17px * var(--ts-font-scale, 1))', lineHeight: 1.9, margin: '10px 0 14px' }}
              >
                {greeting.title}
              </div>
              <p
                className="ts-greet-body ts-anim-item"
                style={{ textAlign: 'left', fontSize: greetBodyFs, lineHeight: 2 }}
              >
                {greeting.body}
              </p>
              {parentsSigLines}
            </div>
          </AnimatedSection>
        )
      }
      // V1 (default · classic centered)
      return (
        <AnimatedSection className="ts-sec ts-greet ts-anim-greet-v1" key={`greeting-${v}`} threshold={0.15}>
          <div className="ts-greet-label ts-anim-item">{greeting.label}</div>
          <div className="ts-greet-title ts-anim-item" style={{ margin: '14px 0 18px' }}>{greeting.title}</div>
          <p className="ts-greet-body ts-anim-item" style={{ fontSize: greetBodyFs, marginBottom: 12 }}>{greeting.body}</p>
          {parentsSigCols}
        </AnimatedSection>
      )
    },

    couple: (v) => {
      // 순서 변경 지원 — bride-first이면 신부/신랑 순
      const bf = couple.order === 'bride-first'
      const first = bf ? { side: 'bride' as const, role: couple.bride.role, name: brideName, bio: couple.bride.bio, photos: getPhotos(couple.bride), tags: couple.bride.tags } : { side: 'groom' as const, role: couple.groom.role, name: groomName, bio: couple.groom.bio, photos: getPhotos(couple.groom), tags: couple.groom.tags }
      const second = bf ? { side: 'groom' as const, role: couple.groom.role, name: groomName, bio: couple.groom.bio, photos: getPhotos(couple.groom), tags: couple.groom.tags } : { side: 'bride' as const, role: couple.bride.role, name: brideName, bio: couple.bride.bio, photos: getPhotos(couple.bride), tags: couple.bride.tags }
      const pair = [first, second]

      // 태그 렌더 헬퍼 (V3 제외 모든 variant에서 사용)
      const renderTags = (tags?: string[], variant?: string, align?: 'left' | 'right' | 'center') => {
        if (!tags || tags.length === 0) return null
        const cls = variant ? `ts-c-tags ts-c-tags--${variant}` : 'ts-c-tags'
        const st = align ? { justifyContent: align === 'right' ? 'flex-end' : align === 'center' ? 'center' : 'flex-start' } : undefined
        return (
          <div className={cls} style={st}>
            {tags.map((tag, ti) => (
              <span key={ti}>{tag.startsWith('#') ? tag : `#${tag}`}</span>
            ))}
          </div>
        )
      }

      // V2 · 세로 스택 · 큰 포토 프레임
      if (v === 2) {
        return (
          <AnimatedSection className="ts-sec ts-couple ts-couple--v2 ts-anim-couple-v2" key={`couple-${v}`}>
            <div className="ts-eyebrow">{couple.eyebrow}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
              {pair.map((p, i) => (
                <div
                  key={i}
                  className={`ts-anim-row ts-anim-delay-${i + 1}`}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '88px 1fr',
                    gap: 18,
                    alignItems: 'center',
                  }}
                >
                  <PhotoSlideBox photos={p.photos} shape="circle" size={88} delay={i * 500} />
                  <div style={{ textAlign: 'left' }}>
                    <div className="ts-couple-role" style={{ marginBottom: 4 }}>{p.role}</div>
                    <div className="ts-couple-name" style={{ fontFamily: koreanFontFamily, fontSize: 'calc(18px * var(--ts-font-scale, 1))' }}>{p.name}</div>
                    <p className="ts-couple-bio" style={{ textAlign: 'left', maxWidth: '100%', marginTop: 6 }}>{p.bio}</p>
                    {renderTags(p.tags, 'v2', 'left')}
                  </div>
                </div>
              ))}
            </div>
          </AnimatedSection>
        )
      }
      // V3 · 오버랩 포트레이트 (사진 겹침 + 하단 이름/bio — 태그 없음)
      if (v === 3) {
        return (
          <AnimatedSection className="ts-sec ts-couple ts-couple--v3 ts-anim-couple-v3" key={`couple-${v}`}>
            <div className="ts-eyebrow">{couple.eyebrow}</div>
            <div className="ts-c3-photos">
              <div className="ts-c3-photo ts-c3-photo--left ts-anim-photo-l">
                <PhotoSlideBox photos={first.photos} shape="portrait" size="100%" rounded={4} delay={0} />
              </div>
              <div className="ts-c3-photo ts-c3-photo--right ts-anim-photo-r">
                <PhotoSlideBox photos={second.photos} shape="portrait" size="100%" rounded={4} delay={500} />
              </div>
            </div>
            <div className="ts-c3-names ts-anim-item">
              <span className="ts-c3-name" style={{ fontFamily: koreanFontFamily, fontSynthesis: 'none', WebkitFontSmoothing: 'antialiased' }}>{first.name}</span>
              <span className="ts-c3-amp">&amp;</span>
              <span className="ts-c3-name" style={{ fontFamily: koreanFontFamily, fontSynthesis: 'none', WebkitFontSmoothing: 'antialiased' }}>{second.name}</span>
            </div>
            {(first.bio || second.bio) && (
              <div className="ts-c3-bio ts-anim-item">
                {first.bio && <p>{first.bio}</p>}
                {second.bio && <p>{second.bio}</p>}
              </div>
            )}
          </AnimatedSection>
        )
      }
      // V4 · 카드 그리드 (박스 + 상단 풀 3:4 사진)
      if (v === 4) {
        return (
          <AnimatedSection className="ts-sec ts-couple ts-couple--v4 ts-anim-couple-v4" key={`couple-${v}`}>
            <div className="ts-eyebrow">{couple.eyebrow}</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {pair.map((p, i) => (
                <div
                  key={i}
                  className={`ts-anim-card ts-anim-delay-${i + 1}`}
                  style={{ padding: 0, textAlign: 'center', overflow: 'hidden' }}
                >
                  <PhotoSlideBox photos={p.photos} shape="portrait" size="100%" rounded={0} delay={i * 500} />
                  <div style={{ padding: '14px 12px 18px' }}>
                    <div className="ts-couple-role">{p.role}</div>
                    <div className="ts-couple-name" style={{ fontFamily: koreanFontFamily, marginTop: 2 }}>{p.name}</div>
                    <p className="ts-couple-bio" style={{ margin: '8px auto 0', fontSize: 'calc(11px * var(--ts-font-scale, 1))' }}>{p.bio}</p>
                    {renderTags(p.tags, 'v4', 'center')}
                  </div>
                </div>
              ))}
            </div>
          </AnimatedSection>
        )
      }
      // V5 · 좌우 분할 + 센터 라인
      if (v === 5) {
        return (
          <AnimatedSection className="ts-sec ts-couple ts-couple--v5 ts-anim-couple-v5" key={`couple-${v}`}>
            <div className="ts-eyebrow">{couple.eyebrow}</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1px 1fr', alignItems: 'start', gap: 18 }}>
              {/* 좌측 */}
              <div className="ts-anim-left" style={{ textAlign: 'right', paddingRight: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 10 }}>
                  <PhotoSlideBox photos={first.photos} shape="square" size={100} delay={0} />
                </div>
                <div className="ts-couple-role">{first.role}</div>
                <div style={{ fontFamily: koreanFontFamily, fontSize: 'calc(20px * var(--ts-font-scale, 1))', lineHeight: 1.2, margin: '4px 0', fontSynthesis: 'none', WebkitFontSmoothing: 'antialiased' }}>{first.name}</div>
                <p className="ts-couple-bio" style={{ textAlign: 'right', maxWidth: '100%', marginLeft: 'auto', fontSize: 'calc(11px * var(--ts-font-scale, 1))' }}>{first.bio}</p>
                {renderTags(first.tags, 'v5', 'right')}
              </div>
              {/* 세로선 */}
              <div className="ts-anim-vline" style={{ background: 'var(--accent)', width: 1, minHeight: 180, opacity: 0.3 }} />
              {/* 우측 */}
              <div className="ts-anim-right" style={{ textAlign: 'left', paddingLeft: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: 10 }}>
                  <PhotoSlideBox photos={second.photos} shape="square" size={100} delay={500} />
                </div>
                <div className="ts-couple-role">{second.role}</div>
                <div style={{ fontFamily: koreanFontFamily, fontSize: 'calc(20px * var(--ts-font-scale, 1))', lineHeight: 1.2, margin: '4px 0', fontSynthesis: 'none', WebkitFontSmoothing: 'antialiased' }}>{second.name}</div>
                <p className="ts-couple-bio" style={{ textAlign: 'left', maxWidth: '100%', fontSize: 'calc(11px * var(--ts-font-scale, 1))' }}>{second.bio}</p>
                {renderTags(second.tags, 'v5', 'left')}
              </div>
            </div>
          </AnimatedSection>
        )
      }
      // V1 (default) · 좌우 원형 아바타 + & + 이름
      return (
        <AnimatedSection className="ts-sec ts-couple ts-anim-couple-v1" key={`couple-${v}`}>
          <div className="ts-eyebrow">{couple.eyebrow}</div>
          <div className="ts-couple-grid">
            <div className="ts-couple-cell ts-anim-left">
              <PhotoSlideBox photos={first.photos} shape="arch" size={120} className="ts-couple-avatar" delay={0} />
              <div className="ts-couple-role">{first.role}</div>
              <div className="ts-couple-name" style={{ fontFamily: koreanFontFamily }}>{first.name}</div>
              <p className="ts-couple-bio">{first.bio}</p>
              {renderTags(first.tags, 'v1', 'center')}
            </div>
            <div className="ts-couple-amp ts-anim-amp">&amp;</div>
            <div className="ts-couple-cell ts-anim-right">
              <PhotoSlideBox photos={second.photos} shape="arch" size={120} className="ts-couple-avatar" delay={500} />
              <div className="ts-couple-role">{second.role}</div>
              <div className="ts-couple-name" style={{ fontFamily: koreanFontFamily }}>{second.name}</div>
              <p className="ts-couple-bio">{second.bio}</p>
              {renderTags(second.tags, 'v1', 'center')}
            </div>
          </div>
        </AnimatedSection>
      )
    },

    family: (v) => {
      if (!family) return null

      const decStyle = family.deceasedStyle || 'flower'

      const decIcon = (deceased?: boolean) => {
        if (!deceased) return null
        if (decStyle === 'hanja') return <span className="ts-fam-deceased">故</span>
        return (
          <img
            src="/icons/chrysanthemum.svg"
            alt="고인"
            className="ts-fam-chrysanthemum"
          />
        )
      }

      const renderParentLine = (
        father: { name: string; phone?: string; deceased?: boolean } | undefined,
        mother: { name: string; phone?: string; deceased?: boolean } | undefined,
        style?: React.CSSProperties,
      ) => {
        const parts: React.ReactNode[] = []
        if (father?.name) {
          parts.push(<span key="f">{decIcon(father.deceased)}{father.name}</span>)
        }
        if (mother?.name) {
          if (parts.length > 0) parts.push(<span key="dot" className="ts-fam-dot"> · </span>)
          parts.push(<span key="m">{decIcon(mother.deceased)}{mother.name}</span>)
        }
        if (parts.length === 0) return null
        return <span className="ts-fam-parents" style={style}>{parts}</span>
      }

      const groomRelLabel = family.groomRelation || '아들'
      const brideRelLabel = family.brideRelation || '딸'

      const renderRelation = (
        father: { name: string; deceased?: boolean } | undefined,
        mother: { name: string; deceased?: boolean } | undefined,
        childName: string,
        gender: 'son' | 'daughter',
      ) => {
        const parentLine = renderParentLine(father, mother)
        if (!parentLine) return null
        return (
          <span className="ts-fam-line">
            <AutoFitText className="ts-fam-parents" style={{ flex: 1, minWidth: 0 }}>
              {parentLine}
              <span className="ts-fam-relation">의 {gender === 'son' ? groomRelLabel : brideRelLabel}</span>
            </AutoFitText>
            <span className="ts-fam-child">{childName}</span>
          </span>
        )
      }

      const familyOrder = family.order
      const isFamBrideFirst = familyOrder === 'bride-first'
      const contactSheet = family.showContact ? (
        <FamilyContactSheet
          variant={v}
          order={familyOrder}
          groomName={groomName || '신랑'}
          brideName={brideName || '신부'}
          groomPhone={data.groom.phone}
          bridePhone={data.bride.phone}
          groomFather={family.groomFather}
          groomMother={family.groomMother}
          brideFather={family.brideFather}
          brideMother={family.brideMother}
        />
      ) : null

      const famPhoto = (aspectClass: string) => {
        if (!family.photo?.url) return (
          <div className={`ts-fam-photo ${aspectClass} ts-ph ts-anim-item`} />
        )
        return (
          <div className={`ts-fam-photo ${aspectClass} ts-anim-item`}>
            <CropBg
              src={family.photo.url}
              settings={family.photo.settings as TheSimpleImageSettings}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
            />
          </div>
        )
      }

      // 부모님 이름 영역 커스텀 스케일
      const famScale = family.familyFontScale && family.familyFontScale !== 1 ? family.familyFontScale : null
      const famNameStyle = famScale ? { fontSize: `calc(13px * var(--ts-font-scale, 1) * ${famScale})` } as React.CSSProperties : undefined
      const famParentStyle = famScale ? { fontSize: `calc(12px * var(--ts-font-scale, 1) * ${famScale})` } as React.CSSProperties : undefined
      const famRelStyle = famScale ? { fontSize: `calc(11px * var(--ts-font-scale, 1) * ${famScale})` } as React.CSSProperties : undefined

      // V2 · 카드 — 사진 + 양가 정보 하나의 카드
      if (v === 2) {
        const groomParent = renderParentLine(family.groomFather, family.groomMother, famNameStyle)
        const brideParent = renderParentLine(family.brideFather, family.brideMother, famNameStyle)
        const hasPhoto = !!family.photo?.url
        const v2First = isFamBrideFirst
          ? { parent: brideParent, relSuffix: '의', relLabel: brideRelLabel, name: brideName || '신부' }
          : { parent: groomParent, relSuffix: '의', relLabel: groomRelLabel, name: groomName || '신랑' }
        const v2Second = isFamBrideFirst
          ? { parent: groomParent, relSuffix: '의', relLabel: groomRelLabel, name: groomName || '신랑' }
          : { parent: brideParent, relSuffix: '의', relLabel: brideRelLabel, name: brideName || '신부' }
        return (
          <AnimatedSection className="ts-sec ts-fam ts-fam--v2 ts-anim-fam-v2" key={`family-${v}`}>
            <div className="ts-eyebrow ts-anim-item">{family.eyebrow}</div>
            <div className="ts-fam-card ts-anim-item">
              {/* 사진 (카드 상단, 좌우 여백 없이) */}
              {hasPhoto ? (
                <div className="ts-fam-card-photo">
                  <CropBg
                    src={family.photo!.url}
                    settings={family.photo!.settings as TheSimpleImageSettings}
                    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
                  />
                </div>
              ) : (
                <div className="ts-fam-card-photo ts-ph" />
              )}
              {/* 텍스트 영역 — 좌우 그리드 */}
              <div className="ts-fam-card-body">
                <AutoFitGroup className="ts-fam-card-grid">
                  <div className="ts-fam-card-cell">
                    {v2First.parent && (
                      <AutoFitText className="ts-fam-card-parents" style={famParentStyle}>
                        {v2First.parent}<span className="ts-fam-relation" style={famRelStyle}>{v2First.relSuffix}</span>{' '}<span className="ts-fam-relation" style={famRelStyle}>{v2First.relLabel}</span>
                      </AutoFitText>
                    )}
                    <div className="ts-fam-card-name" style={{ fontFamily: koreanFontFamily }}>{v2First.name}</div>
                  </div>
                  <div className="ts-fam-card-heart">&#9829;</div>
                  <div className="ts-fam-card-cell">
                    {v2Second.parent && (
                      <AutoFitText className="ts-fam-card-parents" style={famParentStyle}>
                        {v2Second.parent}<span className="ts-fam-relation" style={famRelStyle}>{v2Second.relSuffix}</span>{' '}<span className="ts-fam-relation" style={famRelStyle}>{v2Second.relLabel}</span>
                      </AutoFitText>
                    )}
                    <div className="ts-fam-card-name" style={{ fontFamily: koreanFontFamily }}>{v2Second.name}</div>
                  </div>
                </AutoFitGroup>
              </div>
            </div>
            {contactSheet}
          </AnimatedSection>
        )
      }

      // V3 · 가로사진 + 좌우 하트
      if (v === 3) {
        const groomParent = renderParentLine(family.groomFather, family.groomMother, famNameStyle)
        const brideParent = renderParentLine(family.brideFather, family.brideMother, famNameStyle)
        const v3First = isFamBrideFirst
          ? { parent: brideParent, relSuffix: '의', relLabel: brideRelLabel, name: brideName || '신부' }
          : { parent: groomParent, relSuffix: '의', relLabel: groomRelLabel, name: groomName || '신랑' }
        const v3Second = isFamBrideFirst
          ? { parent: groomParent, relSuffix: '의', relLabel: groomRelLabel, name: groomName || '신랑' }
          : { parent: brideParent, relSuffix: '의', relLabel: brideRelLabel, name: brideName || '신부' }
        return (
          <AnimatedSection className="ts-sec ts-fam ts-fam--v3 ts-anim-fam-v3" key={`family-${v}`}>
            <div className="ts-eyebrow ts-anim-item">{family.eyebrow}</div>
            {famPhoto('ts-fam-photo--landscape')}
            <AutoFitGroup className="ts-fam-v3-grid ts-anim-item">
              <div className="ts-fam-v3-cell">
                {v3First.parent && (
                  <AutoFitText className="ts-fam-v3-role" style={famRelStyle}>
                    {v3First.parent}<span className="ts-fam-relation" style={famRelStyle}>{v3First.relSuffix}</span>{' '}<span className="ts-fam-relation" style={famRelStyle}>{v3First.relLabel}</span>
                  </AutoFitText>
                )}
                <div className="ts-fam-child" style={{ fontFamily: koreanFontFamily }}>{v3First.name}</div>
              </div>
              <div className="ts-fam-v3-heart">&#9829;</div>
              <div className="ts-fam-v3-cell">
                {v3Second.parent && (
                  <AutoFitText className="ts-fam-v3-role" style={famRelStyle}>
                    {v3Second.parent}<span className="ts-fam-relation" style={famRelStyle}>{v3Second.relSuffix}</span>{' '}<span className="ts-fam-relation" style={famRelStyle}>{v3Second.relLabel}</span>
                  </AutoFitText>
                )}
                <div className="ts-fam-child" style={{ fontFamily: koreanFontFamily }}>{v3Second.name}</div>
              </div>
            </AutoFitGroup>
            {contactSheet}
          </AnimatedSection>
        )
      }

      // V1 · 클래식 (default) — 세로사진 + 세로나열
      {
        const v1Rows = isFamBrideFirst
          ? [
              { father: family.brideFather, mother: family.brideMother, name: brideName || '신부', gender: 'daughter' as const },
              { father: family.groomFather, mother: family.groomMother, name: groomName || '신랑', gender: 'son' as const },
            ]
          : [
              { father: family.groomFather, mother: family.groomMother, name: groomName || '신랑', gender: 'son' as const },
              { father: family.brideFather, mother: family.brideMother, name: brideName || '신부', gender: 'daughter' as const },
            ]
        return (
          <AnimatedSection className="ts-sec ts-fam ts-fam--v1 ts-anim-fam-v1" key={`family-${v}`}>
            <div className="ts-eyebrow ts-anim-item">{family.eyebrow}</div>
            {famPhoto('ts-fam-photo--portrait')}
            <AutoFitGroup>
              {v1Rows.map((row, i) => (
                <div className="ts-fam-row ts-anim-item" key={i}>
                  {renderRelation(row.father, row.mother, row.name, row.gender)}
                </div>
              ))}
            </AutoFitGroup>
            {contactSheet}
          </AnimatedSection>
        )
      }
    },

    info: (v) => {
      const timeDisplay = isEnLang ? formatTimeEn(data.wedding.time) : (data.wedding.timeDisplay || '오후 1시')

      // V2 · Big Date (큰 날짜 + 메타 그리드)
      if (v === 2) {
        const dayStr = String(weddingMeta.d).padStart(2, '0')
        return (
          <AnimatedSection className="ts-sec ts-info ts-anim-info-v2" key={`info-${v}`}>
            <div className="ts-i2">
              <div className="ts-i2-top ts-anim-item">{weddingMeta.y}. {String(weddingMeta.m).padStart(2, '0')}</div>
              <div className="ts-i2-day ts-anim-item">
                {dayStr.split('').map((ch, i) => (
                  <span key={i} className="ts-digit" style={{ animationDelay: `${280 + i * 120}ms` }}>{ch}</span>
                ))}
              </div>
              <div className="ts-i2-bot ts-anim-item">{weddingMeta.weekday}</div>
              <div className="ts-i2-divider ts-anim-item" />
              <div className="ts-i2-meta ts-anim-item">
                <div><b>TIME</b>{timeDisplay}</div>
                {data.sections.info.showVenue && <div><b>PLACE</b>{venueName}</div>}
                {data.sections.info.showVenue && venueHall && <div><b>HALL</b>{venueHall}</div>}
              </div>
              {data.sections.info.showCountdown && (
                <div className="ts-countdown-inline ts-cd-v2 ts-anim-item">
                  <LiveCountdown
                    targetDate={(() => { const d = data.wedding.date || '2026-05-16'; const t = data.wedding.time || '13:00'; return new Date(`${d}T${t}`) })()}
                    beforeMsg={data.sections.info.countdownBeforeMsg || (isEnLang ? `{d} days until ${groomName} & ${brideName}'s wedding.` : `${brideName}, ${groomName}의 결혼식이 {d}일 남았습니다.`)}
                    todayMsg={data.sections.info.countdownTodayMsg || (isEnLang ? "We're getting married today!" : '오늘 결혼합니다.')}
                    afterMsg={data.sections.info.countdownAfterMsg || (isEnLang ? "We'll live happily and warmly together." : '행복하고 따뜻하게 살겠습니다.')}
                  />
                </div>
              )}
            </div>
          </AnimatedSection>
        )
      }

      // V3 · Week Strip (주간 캘린더 스트립)
      if (v === 3) {
        // 예식일이 속한 주(일~토) 추출
        const wDate = data.wedding.date ? parseDateOnly(data.wedding.date) : parseDateOnly('2026-05-16')
        const dayOfWeek = wDate.getDay()
        const weekStart = new Date(wDate)
        weekStart.setDate(wDate.getDate() - dayOfWeek)
        const weekDays = Array.from({ length: 7 }, (_, i) => {
          const d = new Date(weekStart)
          d.setDate(weekStart.getDate() + i)
          return { day: d.getDate(), isTarget: d.getDate() === wDate.getDate() && d.getMonth() === wDate.getMonth() }
        })
        const dows = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
        const v3Shape = info.dateShape || 'filled-circle'
        const v3ShapeColor = info.dateShapeColor
        const v3PointColor = info.datePointColor
        const getV3MarkClass = () => {
          if (v3Shape === 'diamond') return ' mark ts-mark-diamond'
          if (v3Shape === 'heart') return ' mark ts-mark-heart'
          if (v3Shape === 'empty-circle') return ' mark ts-mark-empty'
          return ' mark'
        }
        const getV3MarkStyle = (): React.CSSProperties | undefined => {
          const style: Record<string, string> = {}
          if (v3ShapeColor) style['--ts-shape-color'] = v3ShapeColor
          if (v3PointColor) style['--ts-text-color'] = v3PointColor
          return Object.keys(style).length > 0 ? style as unknown as React.CSSProperties : undefined
        }
        return (
          <AnimatedSection className="ts-sec ts-info ts-anim-info-v3" key={`info-${v}`}>
            <div className="ts-i3">
              <div className="ts-i3-title ts-anim-item">
                <div className="ts-i3-month">{weddingMeta.y}. {String(weddingMeta.m).padStart(2, '0')}</div>
              </div>
              <div className="ts-i3-week ts-anim-item">
                {dows.map((dow, i) => (
                  <div className="ts-i3-dow ts-i3-cell" key={dow} style={{ animationDelay: `${350 + i * 50}ms` }}>{dow}</div>
                ))}
                {weekDays.map((wd, i) => (
                  <div className={`ts-i3-dd ts-i3-cell${wd.isTarget ? getV3MarkClass() : ''}`} key={i} style={{ animationDelay: `${700 + i * 70}ms`, ...(wd.isTarget ? getV3MarkStyle() : {}) }}>
                    {wd.isTarget ? <span><i className="ts-mark-text">{wd.day}</i></span> : wd.day}
                  </div>
                ))}
              </div>
              <div className="ts-i3-foot ts-anim-item">
                <b>{weddingMeta.weekday} · {timeDisplay}</b>
                {data.sections.info.showVenue && (
                  <div className="ts-i3-venue">
                    <span className="ts-venue-name">{venueName}</span>
                    {venueHall && <><br /><span className="ts-venue-hall">{venueHall}</span></>}
                  </div>
                )}
              </div>
              {data.sections.info.showCountdown && (
                <div className="ts-countdown-inline ts-cd-v3 ts-anim-item">
                  <LiveCountdown
                    targetDate={(() => { const d = data.wedding.date || '2026-05-16'; const t = data.wedding.time || '13:00'; return new Date(`${d}T${t}`) })()}
                    beforeMsg={data.sections.info.countdownBeforeMsg || (isEnLang ? `{d} days until ${groomName} & ${brideName}'s wedding.` : `${brideName}, ${groomName}의 결혼식이 {d}일 남았습니다.`)}
                    todayMsg={data.sections.info.countdownTodayMsg || (isEnLang ? "We're getting married today!" : '오늘 결혼합니다.')}
                    afterMsg={data.sections.info.countdownAfterMsg || (isEnLang ? "We'll live happily and warmly together." : '행복하고 따뜻하게 살겠습니다.')}
                  />
                </div>
              )}
            </div>
          </AnimatedSection>
        )
      }

      // V4 · Ticket (티켓 스타일)
      if (v === 4) {
        return (
          <AnimatedSection className="ts-sec ts-info ts-anim-info-v4" key={`info-${v}`}>
            <div className="ts-i4">
              <div className="ts-i4-ticket ts-anim-card">
                <div className="ts-i4-top">
                  <div className="ts-i4-cap ts-anim-item">WEDDING INVITATION</div>
                  <div className="ts-i4-names ts-anim-item">{groomName.toUpperCase()} &amp; {brideName.toUpperCase()}</div>
                </div>
                <div className="ts-i4-bot ts-anim-item">
                  <div><b>Date</b>{weddingMeta.y}.{String(weddingMeta.m).padStart(2, '0')}.{String(weddingMeta.d).padStart(2, '0')} {weddingMeta.weekday}</div>
                  <div><b>Time</b>{timeDisplay}</div>
                  {data.sections.info.showVenue && <div><b>Venue</b>{venueName}</div>}
                  {data.sections.info.showVenue && venueHall && <div><b>Hall</b>{venueHall}</div>}
                </div>
              </div>
              {data.sections.info.showCountdown && (
                <div className="ts-countdown-inline ts-cd-v4 ts-anim-item">
                  <LiveCountdown
                    targetDate={(() => { const d = data.wedding.date || '2026-05-16'; const t = data.wedding.time || '13:00'; return new Date(`${d}T${t}`) })()}
                    beforeMsg={data.sections.info.countdownBeforeMsg || (isEnLang ? `{d} days until ${groomName} & ${brideName}'s wedding.` : `${brideName}, ${groomName}의 결혼식이 {d}일 남았습니다.`)}
                    todayMsg={data.sections.info.countdownTodayMsg || (isEnLang ? "We're getting married today!" : '오늘 결혼합니다.')}
                    afterMsg={data.sections.info.countdownAfterMsg || (isEnLang ? "We'll live happily and warmly together." : '행복하고 따뜻하게 살겠습니다.')}
                  />
                </div>
              )}
            </div>
          </AnimatedSection>
        )
      }

      // V5 · Countdown Hero (D-Day 카운트다운 + 정보 행)
      if (v === 5) {
        const target = data.wedding.date ? parseDateOnly(data.wedding.date) : parseDateOnly('2026-05-16')
        // 날짜 기준 계산 (시/분/초 무시)
        const todayMid = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate())
        const targetMid = new Date(target.getFullYear(), target.getMonth(), target.getDate())
        const diff = Math.round((targetMid.getTime() - todayMid.getTime()) / (1000 * 60 * 60 * 24))
        const isToday = diff === 0
        const isPast = diff < 0 && !isToday
        const dNum = Math.abs(diff)
        return (
          <AnimatedSection className="ts-sec ts-info ts-anim-info-v5" key={`info-${v}`}>
            <div className="ts-i5">
              <div className="ts-i5-cap ts-anim-item">
                {isToday ? 'TODAY IS THE DAY' : isPast ? 'WE GOT MARRIED' : 'COUNTDOWN TO THE DAY'}
              </div>
              <div className="ts-i5-box ts-anim-item">
                <div className="ts-i5-count">
                  {isToday ? (
                    <div className="ts-i5-dash ts-digit" style={{ animationDelay: '200ms', fontSize: 'calc(48px * var(--ts-font-scale, 1))' }}>D-DAY</div>
                  ) : isPast ? (
                    <>
                      <div className="ts-i5-dash ts-digit" style={{ animationDelay: '200ms' }}>D+</div>
                      <CountingNumber target={dNum} className="ts-i5-counter" />
                    </>
                  ) : (
                    <>
                      <div className="ts-i5-dash ts-digit" style={{ animationDelay: '200ms' }}>D—</div>
                      <CountingNumber target={dNum} className="ts-i5-counter" />
                    </>
                  )}
                </div>
                <div className="ts-i5-note">
                  {weddingMeta.monthName} {weddingMeta.d}, {weddingMeta.y}
                </div>
              </div>
              <div className="ts-i5-rule ts-anim-item" />
              <div className="ts-i5-rows ts-anim-item">
                <div className="ts-i5-row"><b>DATE</b><span>{isEnLang ? `${weddingMeta.monthName} ${weddingMeta.d}, ${weddingMeta.y} · ${weddingMeta.weekday}` : `${weddingMeta.m}월 ${weddingMeta.d}일 ${weddingMeta.weekday}`}</span></div>
                <div className="ts-i5-row"><b>TIME</b><span>{timeDisplay}</span></div>
                {data.sections.info.showVenue && <div className="ts-i5-row"><b>VENUE</b><span>{venueName}</span></div>}
                {data.sections.info.showVenue && venueHall && <div className="ts-i5-row"><b>HALL</b><span>{venueHall}</span></div>}
              </div>
              {data.sections.info.showCountdown && (
                <div className="ts-countdown-inline ts-cd-v5 ts-anim-item">
                  <LiveCountdown
                    targetDate={(() => { const d = data.wedding.date || '2026-05-16'; const t = data.wedding.time || '13:00'; return new Date(`${d}T${t}`) })()}
                    beforeMsg={data.sections.info.countdownBeforeMsg || (isEnLang ? `{d} days until ${groomName} & ${brideName}'s wedding.` : `${brideName}, ${groomName}의 결혼식이 {d}일 남았습니다.`)}
                    todayMsg={data.sections.info.countdownTodayMsg || (isEnLang ? "We're getting married today!" : '오늘 결혼합니다.')}
                    afterMsg={data.sections.info.countdownAfterMsg || (isEnLang ? "We'll live happily and warmly together." : '행복하고 따뜻하게 살겠습니다.')}
                  />
                </div>
              )}
            </div>
          </AnimatedSection>
        )
      }

      // V1 · Calendar (기본 — 풀 캘린더)
      {
        const dateStr = `${weddingMeta.y}.${String(weddingMeta.m).padStart(2, '0')}.${String(weddingMeta.d).padStart(2, '0')}`
        const v1Shape = info.dateShape || 'empty-circle'
        const v1ShapeColor = info.dateShapeColor || 'var(--point)'
        const v1PointColor = info.datePointColor
        const renderV1DateShape = () => {
          if (v1Shape === 'filled-circle') {
            return (
              <svg className="ts-circle-draw ts-shape-filled" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
                <circle cx="20" cy="20" r="15" fill={v1ShapeColor} stroke={v1ShapeColor} strokeWidth="1.5" />
              </svg>
            )
          }
          if (v1Shape === 'diamond') {
            return (
              <svg className="ts-circle-draw ts-shape-diamond" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
                <polygon points="20,4 36,20 20,36 4,20" fill={v1ShapeColor} stroke={v1ShapeColor} strokeWidth="0.5" strokeLinejoin="round" />
              </svg>
            )
          }
          if (v1Shape === 'heart') {
            return (
              <svg className="ts-circle-draw ts-shape-heart" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
                <path d="M20,35 C8,24 2,18 2,12 C2,5.5 6.5,2 12,2 C15.5,2 18,4.5 20,8 C22,4.5 24.5,2 28,2 C33.5,2 38,5.5 38,12 C38,18 32,24 20,35Z" fill={v1ShapeColor} stroke={v1ShapeColor} strokeWidth="0.5" />
              </svg>
            )
          }
          // empty-circle (default)
          return (
            <svg className="ts-circle-draw" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
              <circle cx="20" cy="20" r="15" fill="none" stroke={v1ShapeColor} strokeWidth="1.5" />
            </svg>
          )
        }
        return (
        <AnimatedSection className="ts-sec ts-info ts-anim-info-v1" key={`info-${v}`}>
          <div className="ts-eyebrow">{info.eyebrow}</div>
          <div className="ts-i1">
            <div className="ts-i1-big ts-anim-item">
              {dateStr.split('').map((ch, i) => (
                <span key={i} className={ch === '.' ? 'ts-dot' : 'ts-digit'} style={{ animationDelay: `${180 + i * 60}ms` }}>{ch}</span>
              ))}
            </div>
            <div className="ts-i1-sub ts-anim-item">{weddingMeta.weekday} · {timeDisplay}</div>
          </div>
          <div className="ts-cal ts-anim-item">
            <div className="ts-cal-head">
              {['S','M','T','W','T','F','S'].map((d, i) => <span key={i}>{d}</span>)}
            </div>
            {calendar.map((row, i) => (
              <div className="ts-cal-row" key={i}>
                {row.map((cell, j) => {
                  const isFilled = cell.pick && (v1Shape === 'filled-circle' || v1Shape === 'heart' || v1Shape === 'diamond')
                  const pickTextColor = cell.pick ? (v1PointColor || (isFilled ? '#fff' : undefined)) : undefined
                  return (
                    <span key={j} className={`${cell.day === null ? 'mute' : cell.pick ? 'pick' : ''}${isFilled ? ' ts-pick-filled' : ''}`}>
                      {cell.pick ? <span style={{ position: 'relative', zIndex: 1, ...(pickTextColor ? { color: pickTextColor } : {}) }}>{cell.day ?? ''}</span> : (cell.day ?? '')}
                      {cell.pick && renderV1DateShape()}
                    </span>
                  )
                })}
              </div>
            ))}
          </div>
          {data.sections.info.showVenue && (
            <div className="ts-i1-venue ts-anim-item">
              <span className="ts-venue-name">{venueName}</span>
              {venueHall && <><br /><span className="ts-venue-hall">{venueHall}</span></>}
            </div>
          )}
          {data.sections.info.showCountdown && (
            <div className="ts-countdown-inline ts-cd-v1 ts-anim-item">
              <LiveCountdown
                targetDate={(() => { const d = data.wedding.date || '2026-05-16'; const t = data.wedding.time || '13:00'; return new Date(`${d}T${t}`) })()}
                beforeMsg={data.sections.info.countdownBeforeMsg || (isEnLang ? `{d} days until ${groomName} & ${brideName}'s wedding.` : `${brideName}, ${groomName}의 결혼식이 {d}일 남았습니다.`)}
                todayMsg={data.sections.info.countdownTodayMsg || (isEnLang ? "We're getting married today!" : '오늘 결혼합니다.')}
                afterMsg={data.sections.info.countdownAfterMsg || (isEnLang ? "We'll live happily and warmly together." : '행복하고 따뜻하게 살겠습니다.')}
              />
            </div>
          )}
        </AnimatedSection>
      )
      }
    },

    direction: (v) => {
      // V2 · Full Map · 하단 정보 박스
      if (v === 2) {
        return (
          <AnimatedSection className="ts-sec ts-dir ts-anim-dir-v2" key={`direction-${v}`}>
            <div className="ts-eyebrow">{direction.eyebrow}</div>
            {direction.showMap !== false && (
              <div className="ts-anim-item" style={{ marginBottom: 10 }}>
                <MapBox useGoogle={isEnLang} address={venueAddress} venueName={venueName} aspectRatio="4 / 3" />
              </div>
            )}
            <div className="ts-anim-item" style={{ border: '1px solid var(--line)', padding: '18px 16px', textAlign: 'center' }}>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 'calc(16px * var(--ts-font-scale, 1))', letterSpacing: '0.08em', color: 'var(--ink)', marginBottom: 4 }}>
                {venueName}
              </div>
              {venueHall && <div style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(12px * var(--ts-font-scale, 1))', color: 'var(--mute)', marginBottom: 10 }}>
                {venueHall}
              </div>}
              <div style={{ width: 24, height: 1, background: 'var(--line)', margin: '0 auto 10px' }} />
              <AddressCopy address={venueAddress} />
            </div>
            {direction.showNavButtons !== false && <NavButtons address={venueAddress} useGoogle={isEnLang} />}
            <TransportInfo transport={direction.transport} />
          </AnimatedSection>
        )
      }

      // V3 · 정보 상단 · 맵 하단
      if (v === 3) {
        return (
          <AnimatedSection className="ts-sec ts-dir ts-anim-dir-v3" key={`direction-${v}`}>
            <div className="ts-eyebrow">{direction.eyebrow}</div>
            <div className="ts-anim-item" style={{ textAlign: 'center', padding: '12px 0 18px' }}>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 'calc(22px * var(--ts-font-scale, 1))', letterSpacing: '0.06em', color: 'var(--point)', marginBottom: venueHall ? 4 : 6 }}>
                {venueName}
              </div>
              {venueHall && <p style={{ fontFamily: 'var(--font-display)', fontSize: 'calc(10px * var(--ts-font-scale, 1))', letterSpacing: '0.2em', color: 'var(--accent)', textTransform: 'uppercase', marginBottom: 6 }}>
                {venueHall}
              </p>}
              <div style={{ width: 30, height: 1, background: 'var(--line)', margin: '0 auto 10px' }} />
              <AddressCopy address={venueAddress} />
            </div>
            {direction.showMap !== false && (
              <div className="ts-anim-item">
                <MapBox useGoogle={isEnLang} address={venueAddress} venueName={venueName} aspectRatio="16 / 9" />
              </div>
            )}
            {direction.showNavButtons !== false && <NavButtons address={venueAddress} useGoogle={isEnLang} />}
            <TransportInfo transport={direction.transport} />
          </AnimatedSection>
        )
      }

      // V4 · 맵 + 정보 카드
      if (v === 4) {
        return (
          <AnimatedSection className="ts-sec ts-dir ts-anim-dir-v4" key={`direction-${v}`}>
            <div className="ts-eyebrow">{direction.eyebrow}</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 12, marginTop: 8 }}>
              {direction.showMap !== false && (
                <div className="ts-anim-item">
                  <MapBox useGoogle={isEnLang} address={venueAddress} venueName={venueName} aspectRatio="3 / 2" />
                </div>
              )}
              <div className="ts-anim-card" style={{ border: '1px solid var(--line)', padding: '16px 14px', background: 'var(--card)' }}>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 'calc(10px * var(--ts-font-scale, 1))', letterSpacing: '0.2em', color: 'var(--point)', textTransform: 'uppercase', marginBottom: 4 }}>
                  Venue
                </div>
                <div style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(15px * var(--ts-font-scale, 1))', fontWeight: 600, color: 'var(--ink)', marginBottom: 2 }}>
                  {venueName}
                </div>
                {venueHall && <div style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(12px * var(--ts-font-scale, 1))', color: 'var(--mute)', marginBottom: 10, paddingBottom: 10, borderBottom: '1px solid var(--line)' }}>
                  {venueHall}
                </div>}
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 'calc(10px * var(--ts-font-scale, 1))', letterSpacing: '0.2em', color: 'var(--point)', textTransform: 'uppercase', marginBottom: 4 }}>
                  Address
                </div>
                <AddressCopy address={venueAddress} />
              </div>
            </div>
            {direction.showNavButtons !== false && <NavButtons address={venueAddress} useGoogle={isEnLang} />}
            <TransportInfo transport={direction.transport} />
          </AnimatedSection>
        )
      }

      // V5 · 좌측 라벨 · 우측 정보 · 맵 풀 폭
      if (v === 5) {
        return (
          <AnimatedSection className="ts-sec ts-dir ts-anim-dir-v5" key={`direction-${v}`}>
            <div className="ts-eyebrow">{direction.eyebrow}</div>
            {direction.showMap !== false && (
              <div className="ts-anim-item" style={{ marginBottom: 14 }}>
                <MapBox useGoogle={isEnLang} address={venueAddress} venueName={venueName} aspectRatio="16 / 10" />
              </div>
            )}
            <div className="ts-anim-item" style={{ display: 'flex', alignItems: 'baseline', gap: 16, padding: '14px 0', borderTop: '1px solid var(--line)', borderBottom: '1px solid var(--line)' }}>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 'calc(10px * var(--ts-font-scale, 1))', letterSpacing: '0.2em', color: 'var(--mute)', textTransform: 'uppercase', flexShrink: 0, width: 70 }}>
                Venue
              </div>
              <div style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(13px * var(--ts-font-scale, 1))', fontWeight: 600, color: 'var(--ink)', lineHeight: 1.5 }}>
                {venueName}{venueHall && ` · ${venueHall}`}
              </div>
            </div>
            <div className="ts-anim-item" style={{ display: 'flex', alignItems: 'baseline', gap: 16, padding: '14px 0', borderBottom: '1px solid var(--line)' }}>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 'calc(10px * var(--ts-font-scale, 1))', letterSpacing: '0.2em', color: 'var(--mute)', textTransform: 'uppercase', flexShrink: 0, width: 70 }}>
                Address
              </div>
              <div style={{ flex: 1, textAlign: 'left', wordBreak: 'keep-all' }}>
                <AddressCopy address={venueAddress} />
              </div>
            </div>
            {direction.showNavButtons !== false && <NavButtons address={venueAddress} useGoogle={isEnLang} />}
            <TransportInfo transport={direction.transport} />
          </AnimatedSection>
        )
      }

      // V1 · Map Card (기본)
      return (
        <AnimatedSection className="ts-sec ts-dir ts-anim-dir-v1" key={`direction-${v}`}>
          <div className="ts-eyebrow">{direction.eyebrow}</div>
          {direction.showMap !== false && (
            <div className="ts-anim-item">
              <MapBox useGoogle={isEnLang} address={venueAddress} venueName={venueName} className="ts-dir-map" />
            </div>
          )}
          <div className="ts-dir-name ts-anim-item">
            {venueName}
            {venueHall && <div style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(13px * var(--ts-font-scale, 1))', fontStyle: 'normal', color: 'var(--mute)', marginTop: 2 }}>{venueHall}</div>}
          </div>
          <div className="ts-dir-addr ts-anim-item">
            <AddressCopy address={venueAddress} />
          </div>
          {direction.showNavButtons !== false && <NavButtons address={venueAddress} useGoogle={isEnLang} />}
          <TransportInfo transport={direction.transport} />
        </AnimatedSection>
      )
    },

    interview: (v) => {
      const intvToggle = interview.toggle
      // V2 · 번호 매김 · 라인 구분
      if (v === 2) {
        return (
          <AnimatedSection className={`ts-sec ts-interview ts-anim-intv-v${v}`} key={`interview-${v}`}>
            <div className="ts-eyebrow">{interview.eyebrow}</div>
            <SectionToggle enabled={intvToggle?.enabled ?? false} label={intvToggle?.label || '인터뷰 보기'} btnStyle={intvToggle?.style}>
            <div style={{ marginTop: 8 }}>
              {interview.items.map((item, i) => (
                <div
                  key={i}
                  style={{
                    padding: '20px 0',
                    borderBottom:
                      i === interview.items.length - 1 ? 'none' : '1px solid var(--line)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 10 }}>
                    <span
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: 'calc(22px * var(--ts-font-scale, 1))',
                        color: 'var(--accent)',
                        lineHeight: 1,
                      }}
                    >
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span
                      style={{
                        fontFamily: 'var(--font-ko)',
                        fontSize: 'calc(13px * var(--ts-font-scale, 1))',
                        fontWeight: 600,
                        color: 'var(--ink)',
                      }}
                    >
                      {item.question}
                    </span>
                  </div>
                  <p
                    style={{
                      fontFamily: 'var(--font-ko)',
                      fontSize: 'calc(13px * var(--ts-font-scale, 1))',
                      color: '#5d5850',
                      lineHeight: 1.85,
                      paddingLeft: 34,
                      whiteSpace: 'pre-line',
                    }}
                  >
                    {item.answer}
                  </p>
                </div>
              ))}
            </div>
            </SectionToggle>
          </AnimatedSection>
        )
      }

      // V3 · 말풍선 · 좌우 교차
      if (v === 3) {
        return (
          <AnimatedSection className={`ts-sec ts-interview ts-anim-intv-v${v}`} key={`interview-${v}`}>
            <div className="ts-eyebrow">{interview.eyebrow}</div>
            <SectionToggle enabled={intvToggle?.enabled ?? false} label={intvToggle?.label || '인터뷰 보기'} btnStyle={intvToggle?.style}>
            <div style={{ marginTop: 12 }}>
              {interview.items.map((item, i) => (
                <div key={i} style={{ marginBottom: 24 }}>
                  <div
                    style={{
                      background: 'var(--card)',
                      border: '1px solid var(--line)',
                      borderRadius: 16,
                      padding: '12px 16px',
                      marginBottom: 8,
                      marginRight: 40,
                      position: 'relative',
                    }}
                  >
                    <div
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: 'calc(10px * var(--ts-font-scale, 1))',
                        letterSpacing: '0.2em',
                        color: 'var(--accent)',
                        marginBottom: 4,
                      }}
                    >
                      QUESTION
                    </div>
                    <div
                      style={{
                        fontFamily: 'var(--font-ko)',
                        fontSize: 'calc(13px * var(--ts-font-scale, 1))',
                        color: 'var(--ink)',
                      }}
                    >
                      {item.question}
                    </div>
                  </div>
                  <div
                    style={{
                      background: 'var(--bg, #fff)',
                      border: '1px solid var(--line)',
                      borderRadius: 16,
                      padding: '12px 16px',
                      marginLeft: 40,
                    }}
                  >
                    <div
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: 'calc(10px * var(--ts-font-scale, 1))',
                        letterSpacing: '0.2em',
                        color: 'var(--mute)',
                        marginBottom: 4,
                      }}
                    >
                      ANSWER
                    </div>
                    <div
                      style={{
                        fontFamily: 'var(--font-ko)',
                        fontSize: 'calc(13px * var(--ts-font-scale, 1))',
                        color: '#3d3d3d',
                        lineHeight: 1.75,
                        whiteSpace: 'pre-line',
                      }}
                    >
                      {item.answer}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            </SectionToggle>
          </AnimatedSection>
        )
      }

      // V4 · 인용 타이포 · 풀번드너리스
      if (v === 4) {
        return (
          <AnimatedSection className={`ts-sec ts-interview ts-anim-intv-v${v}`} key={`interview-${v}`}>
            <div className="ts-eyebrow">{interview.eyebrow}</div>
            <SectionToggle enabled={intvToggle?.enabled ?? false} label={intvToggle?.label || '인터뷰 보기'} btnStyle={intvToggle?.style}>
            <div style={{ marginTop: 12 }}>
              {interview.items.map((item, i) => (
                <div
                  key={i}
                  style={{
                    textAlign: 'center',
                    padding: '20px 0',
                    borderTop: i === 0 ? 'none' : '1px solid var(--line)',
                  }}
                >
                  <div
                    style={{
                      fontFamily: 'var(--font-serif)',
                      fontSize: 'calc(13px * var(--ts-font-scale, 1))',
                      fontStyle: 'italic',
                      color: 'var(--mute)',
                      marginBottom: 10,
                    }}
                  >
                    "{item.question}"
                  </div>
                  <p
                    style={{
                      fontFamily: 'var(--font-ko)',
                      fontSize: 'calc(13px * var(--ts-font-scale, 1))',
                      color: 'var(--ink)',
                      lineHeight: 1.85,
                      fontWeight: 600,
                      whiteSpace: 'pre-line',
                    }}
                  >
                    {item.answer}
                  </p>
                </div>
              ))}
            </div>
            </SectionToggle>
          </AnimatedSection>
        )
      }

      // V5 · 카드 · 라벨 분리
      if (v === 5) {
        return (
          <AnimatedSection className={`ts-sec ts-interview ts-anim-intv-v${v}`} key={`interview-${v}`}>
            <div className="ts-eyebrow">{interview.eyebrow}</div>
            <SectionToggle enabled={intvToggle?.enabled ?? false} label={intvToggle?.label || '인터뷰 보기'} btnStyle={intvToggle?.style}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
              {interview.items.map((item, i) => (
                <div
                  key={i}
                  style={{
                    border: '1px solid var(--line)',
                    padding: '16px 14px',
                    background: 'var(--card)',
                  }}
                >
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '50px 1fr',
                      gap: 10,
                      alignItems: 'start',
                    }}
                  >
                    <span
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: 'calc(10px * var(--ts-font-scale, 1))',
                        letterSpacing: '0.2em',
                        color: 'var(--accent)',
                        paddingTop: 2,
                      }}
                    >
                      Q.
                    </span>
                    <span
                      style={{
                        fontFamily: 'var(--font-ko)',
                        fontSize: 'calc(13px * var(--ts-font-scale, 1))',
                        color: 'var(--ink)',
                        fontWeight: 600,
                      }}
                    >
                      {item.question}
                    </span>
                    <span
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: 'calc(10px * var(--ts-font-scale, 1))',
                        letterSpacing: '0.2em',
                        color: 'var(--mute)',
                        borderTop: '1px solid var(--line)',
                        paddingTop: 12,
                        marginTop: 10,
                      }}
                    >
                      A.
                    </span>
                    <span
                      style={{
                        fontFamily: 'var(--font-ko)',
                        fontSize: 'calc(13px * var(--ts-font-scale, 1))',
                        color: '#5d5850',
                        lineHeight: 1.75,
                        borderTop: '1px solid var(--line)',
                        paddingTop: 12,
                        marginTop: 10,
                        whiteSpace: 'pre-line',
                      }}
                    >
                      {item.answer}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            </SectionToggle>
          </AnimatedSection>
        )
      }

      // V1 · 기본
      return (
        <AnimatedSection className={`ts-sec ts-interview ts-anim-intv-v${v}`} key={`interview-${v}`}>
          <div className="ts-eyebrow">{interview.eyebrow}</div>
          <SectionToggle enabled={intvToggle?.enabled ?? false} label={intvToggle?.label || '인터뷰 보기'} btnStyle={intvToggle?.style}>
          {interview.items.map((item, i) => (
            <div className="ts-qa" key={i}>
              <div className="ts-q">
                <b>Q.</b> {item.question}
              </div>
              <p className="ts-a">{item.answer}</p>
            </div>
          ))}
          </SectionToggle>
        </AnimatedSection>
      )
    },

    gallery: (v, instanceId) => {
      const images = data.galleries?.[instanceId] ?? []
      const srcs: (string | null)[] =
        images.length > 0 ? images.map((img) => img.webUrl) : [null, null, null, null, null, null]
      const keyFor = (i: number) => images[i]?.id ?? `ph-${i}`
      const settingsFor = (i: number): TheSimpleImageSettings =>
        images[i]?.settings ?? { scale: 1, positionX: 0, positionY: 0 }
      const galleryEyebrow = data.galleryEyebrows?.[instanceId] ?? 'Gallery'

      // V1 · 피처 포토 + 하단 썸네일 (자동 페이드 전환)
      if (v === 1) {
        return <GalleryV1Feature key={instanceId} images={images} galleryEyebrow={galleryEyebrow} onOpenLightbox={openLightbox} />
      }

      // V2 · 풀 슬라이드쇼 (자동 스크롤 + 도트 + 화살표)
      if (v === 2) {
        return <GalleryV2Slideshow key={instanceId} images={images} galleryEyebrow={galleryEyebrow} onOpenLightbox={openLightbox} />
      }

      // V3 / V4 / V5 · 커스텀 행 패턴 레이아웃 (비율 차별화)
      {
        const defaultPatterns: Record<number, number[]> = {
          3: [1, 2, 1],
          4: [1, 2, 1],
          5: [1, 3, 2, 1],
        }
        const rowPattern = data.galleryRowPatterns?.[instanceId] ?? defaultPatterns[v] ?? [1]
        const gap = 6

        // V3: 전부 16:9, V4: 전부 3:4, V5: 행별 가변
        const aspectForCount = (n: number): string => {
          if (v === 3) return '16 / 9'
          if (v === 4) return '3 / 4'
          // V5 혼합: 1장=16:9, 2장=4:5, 3+장=1:1
          if (n === 1) return '16 / 9'
          if (n === 2) return '4 / 5'
          return '1 / 1'
        }

        // 이미지를 행 패턴에 따라 배분 (패턴 순환 반복)
        const rows: Array<{ count: number; items: Array<{ src: string | null; idx: number }> }> = []
        let imgIdx = 0
        const totalImages = srcs.length
        if (totalImages === 0) {
          for (const count of rowPattern) {
            const items: Array<{ src: string | null; idx: number }> = []
            for (let c = 0; c < count; c++) {
              items.push({ src: null, idx: imgIdx++ })
            }
            rows.push({ count, items })
          }
        } else {
          let patternIdx = 0
          while (imgIdx < totalImages) {
            const count = rowPattern[patternIdx % rowPattern.length]
            const items: Array<{ src: string | null; idx: number }> = []
            for (let c = 0; c < count && imgIdx < totalImages; c++) {
              items.push({ src: srcs[imgIdx], idx: imgIdx })
              imgIdx++
            }
            rows.push({ count, items })
            patternIdx++
          }
        }

        const validSrcs = srcs.filter(Boolean) as string[]
        let imgCounter = 0
        const showMoreRow = data.galleryShowMoreRow?.[instanceId] ?? 0
        return (
          <GalleryShowMore
            key={instanceId}
            instanceId={instanceId}
            rows={rows}
            showMoreRow={showMoreRow}
            v={v}
            gap={gap}
            galleryEyebrow={galleryEyebrow}
            aspectForCount={aspectForCount}
            settingsFor={settingsFor}
            keyFor={keyFor}
            validSrcs={validSrcs}
            openLightbox={openLightbox}
          />
        )
      }
    },

    video: (v) => {
      const fileUrl = video?.fileUrl || ''
      const isFile = !!fileUrl
      const videoUrl = video?.url || ''
      const videoMatch = videoUrl.match(
        /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|youtube\.com\/live\/)([a-zA-Z0-9_-]+)/
      )
      const videoId = !isFile ? videoMatch?.[1] : undefined

      // 파일도 없고 유튜브도 유효하지 않으면 placeholder
      if (!isFile && !videoId) {
        return (
          <AnimatedSection className={`ts-sec ts-video ts-anim-vid-v${v}`} key={`video-${v}`}>
            <div className="ts-eyebrow">{video?.eyebrow || 'Video'}</div>
            <div
              style={{
                aspectRatio: '16/9',
                background: 'linear-gradient(135deg, #e8e8e8, #d4d4d4)',
                borderRadius: v === 1 ? 8 : 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#aaa',
                fontFamily: 'var(--font-ko)',
                fontSize: 'calc(12px * var(--ts-font-scale, 1))',
              }}
            >
              유튜브 URL 또는 동영상 파일을 넣어주세요
            </div>
          </AnimatedSection>
        )
      }

      const isPortrait = video?.portrait === true
      // 파일: <video> 스트리밍(preload=metadata로 첫 프레임만, 초기 로딩 최소화). 유튜브: 기존 경량 임베드.
      const player = isFile ? (
        <video
          src={fileUrl}
          controls
          playsInline
          // 컨트롤 정리: 점3개(⋮) 오버플로 메뉴(다운로드/재생속도/원격재생)와 전체화면(⛶) 버튼 숨김.
          //   → 영상은 인라인으로만 재생(카카오톡 인앱 전체화면 회전/오프닝 튐 이슈 회피).
          controlsList="nodownload noplaybackrate noremoteplayback nofullscreen"
          disablePictureInPicture
          poster={video?.posterUrl || undefined}
          preload={video?.posterUrl ? 'none' : 'metadata'}
          onPlay={onVideoPlay}
          onPause={onVideoStop}
          onEnded={onVideoStop}
          style={{
            width: '100%',
            display: 'block',
            background: '#000',
            borderRadius: v === 1 ? 8 : 0,
            aspectRatio: isPortrait ? '9 / 16' : '16 / 9',
            objectFit: 'contain',
          }}
        />
      ) : (
        <YouTubeLite videoId={videoId as string} aspectRatio={isPortrait ? '9 / 16' : undefined} onPlay={onVideoPlay} onStop={onVideoStop} />
      )
      const thumbEl = isPortrait ? <div style={{ maxWidth: '84%', margin: '0 auto' }}>{player}</div> : player

      // V2 · 풀폭 (패딩 없음)
      if (v === 2) {
        return (
          <AnimatedSection className={`ts-sec ts-video ts-anim-vid-v${v}`} key={`video-${v}`} style={{ padding: 0 }}>
            {video?.eyebrow && (
              <div className="ts-eyebrow" style={{ padding: '0 26px', paddingTop: 'calc(56px * var(--ts-spacing-scale))' }}>
                {video.eyebrow}
              </div>
            )}
            <div style={{ marginTop: video?.eyebrow ? 18 : 0 }}>
              {thumbEl}
            </div>
          </AnimatedSection>
        )
      }

      // V3 · 시네마 (어두운 배경 + letterbox)
      if (v === 3) {
        return (
          <AnimatedSection
            className={`ts-sec ts-video ts-anim-vid-v${v}`}
            key={`video-${v}`}
            style={{ background: '#111', padding: '40px 0' }}
          >
            {video?.eyebrow && (
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'calc(11px * var(--ts-font-scale, 1))',
                  letterSpacing: '0.32em',
                  color: 'rgba(255,255,255,0.5)',
                  textTransform: 'uppercase',
                  textAlign: 'center',
                  marginBottom: 18,
                }}
              >
                {video.eyebrow}
              </div>
            )}
            <div style={{ padding: '0 16px' }}>
              <div style={{ borderRadius: 4, overflow: 'hidden' }}>
                {thumbEl}
              </div>
            </div>
          </AnimatedSection>
        )
      }

      // V1 · 기본 (패딩 + 라운드)
      return (
        <AnimatedSection className={`ts-sec ts-video ts-anim-vid-v${v}`} key={`video-${v}`}>
          <div className="ts-eyebrow">{video?.eyebrow || 'Video'}</div>
          <div style={{ borderRadius: 8, overflow: 'hidden', marginTop: 18 }}>
            {thumbEl}
          </div>
        </AnimatedSection>
      )
    },

    guide: (v) => {
      /** 링크 버튼 공통 렌더러 */
      const renderLink = (link: string | undefined, small = false) => {
        if (!link) return null
        return (
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-block',
              marginTop: 8,
              fontFamily: 'var(--font-display)',
              fontSize: small ? 'calc(10px * var(--ts-font-scale, 1))' : 'calc(11px * var(--ts-font-scale, 1))',
              letterSpacing: '0.12em',
              color: 'var(--accent)',
              borderBottom: '1px solid var(--accent)',
              paddingBottom: 1,
              textDecoration: 'none',
            }}
          >
            LINK →
          </a>
        )
      }

      // V2 · 세로 리스트 · 아이콘 슬롯
      if (v === 2) {
        return (
          <AnimatedSection className={`ts-sec ts-guide ts-anim-guide-v${v}`} key={`guide-${v}`}>
            <div className="ts-eyebrow">{guide.eyebrow}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 8 }}>
              {guide.items.map((item, i) => (
                <div
                  key={i}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '40px 1fr',
                    gap: 12,
                    padding: '16px 0',
                    borderBottom:
                      i === guide.items.length - 1 ? 'none' : '1px solid var(--line)',
                  }}
                >
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: '50%',
                      background: '#f5f5f5',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: 'var(--font-display)',
                      fontSize: 'calc(14px * var(--ts-font-scale, 1))',
                      color: 'var(--accent)',
                    }}
                  >
                    {String(i + 1).padStart(2, '0')}
                  </div>
                  <div>
                    <div
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: 'calc(10px * var(--ts-font-scale, 1))',
                        letterSpacing: '0.2em',
                        color: 'var(--mute)',
                        textTransform: 'uppercase',
                        marginBottom: 2,
                        whiteSpace: 'pre-line',
                      }}
                    >
                      {item.label}
                    </div>
                    <div
                      style={{
                        fontFamily: 'var(--font-ko)',
                        fontSize: 'calc(14px * var(--ts-font-scale, 1))',
                        fontWeight: 600,
                        color: 'var(--ink)',
                        marginBottom: 4,
                        whiteSpace: 'pre-line',
                      }}
                    >
                      {item.title}
                    </div>
                    <p
                      style={{
                        fontFamily: 'var(--font-ko)',
                        fontSize: 'calc(12px * var(--ts-font-scale, 1))',
                        color: '#5d5850',
                        lineHeight: 1.75,
                        whiteSpace: 'pre-line',
                      }}
                    >
                      {item.body}
                    </p>
                    {renderLink(item.link)}
                  </div>
                </div>
              ))}
            </div>
          </AnimatedSection>
        )
      }

      // V3 · 아코디언 느낌 · 좌측 라벨
      if (v === 3) {
        return (
          <AnimatedSection className={`ts-sec ts-guide ts-anim-guide-v${v}`} key={`guide-${v}`}>
            <div className="ts-eyebrow">{guide.eyebrow}</div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'max-content 1fr',
                gap: 0,
                marginTop: 8,
              }}
            >
              {guide.items.map((item, i) => {
                const cellBorder = {
                  padding: '18px 0',
                  borderBottom: '1px solid var(--line)',
                  borderTop: i === 0 ? '1px solid var(--line)' : undefined,
                } as const
                return (<Fragment key={i}>
                  <div style={cellBorder}>
                    <div
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: 'calc(10px * var(--ts-font-scale, 1))',
                        letterSpacing: '0.2em',
                        color: 'var(--accent)',
                        textTransform: 'uppercase',
                        marginBottom: 4,
                        whiteSpace: 'pre-line',
                      }}
                    >
                      {item.label}
                    </div>
                    <div
                      style={{
                        fontFamily: 'var(--font-ko)',
                        fontSize: 'calc(14px * var(--ts-font-scale, 1))',
                        fontWeight: 600,
                        color: 'var(--ink)',
                        whiteSpace: 'pre-line',
                      }}
                    >
                      {item.title}
                    </div>
                  </div>
                  <div style={{ ...cellBorder, paddingLeft: 14 }}>
                    <p
                      style={{
                        fontFamily: 'var(--font-ko)',
                        fontSize: 'calc(12px * var(--ts-font-scale, 1))',
                        color: '#5d5850',
                        lineHeight: 1.85,
                        whiteSpace: 'pre-line',
                      }}
                    >
                      {item.body}
                    </p>
                    {renderLink(item.link)}
                  </div>
                </Fragment>)
              })}
            </div>
          </AnimatedSection>
        )
      }

      // V4 · 베이지 배경 카드 2열
      if (v === 4) {
        return (
          <AnimatedSection className={`ts-sec ts-guide ts-anim-guide-v${v}`} key={`guide-${v}`}>
            <div className="ts-eyebrow">{guide.eyebrow}</div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 8,
                marginTop: 10,
              }}
            >
              {guide.items.map((item, i) => (
                <div
                  key={i}
                  style={{
                    background: 'var(--card)',
                    padding: '20px 14px',
                    textAlign: 'center',
                  }}
                >
                  <div
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 'calc(10px * var(--ts-font-scale, 1))',
                      letterSpacing: '0.2em',
                      color: 'var(--accent)',
                      textTransform: 'uppercase',
                      marginBottom: 8,
                      whiteSpace: 'pre-line',
                    }}
                  >
                    {item.label}
                  </div>
                  <div
                    style={{
                      fontFamily: 'var(--font-ko)',
                      fontSize: 'calc(14px * var(--ts-font-scale, 1))',
                      fontWeight: 600,
                      color: 'var(--ink)',
                      marginBottom: 8,
                      whiteSpace: 'pre-line',
                    }}
                  >
                    {item.title}
                  </div>
                  <div
                    style={{
                      width: 20,
                      height: 1,
                      background: 'var(--line)',
                      margin: '0 auto 8px',
                    }}
                  />
                  <p
                    style={{
                      fontFamily: 'var(--font-ko)',
                      fontSize: 'calc(12px * var(--ts-font-scale, 1))',
                      color: '#5d5850',
                      lineHeight: 1.75,
                      whiteSpace: 'pre-line',
                    }}
                  >
                    {item.body}
                  </p>
                  {renderLink(item.link, true)}
                </div>
              ))}
            </div>
          </AnimatedSection>
        )
      }

      // V5 · 노트 스타일 · 좌측 정렬 리스트
      if (v === 5) {
        // V5 · 카드 목록: 라벨 · 제목 · 본문만 같은 세로줄로 (번호·기호 없이)
        // 여백: 라벨 줄은 줄 높이를 글자에 딱 맞추고(line-height 1), 본문 마지막 줄 아래 반행간(약 4px)만큼
        // 아래 간격을 줄여 점선 위아래 · 카드 위아래가 같은 간격으로 보이게
        const GAP = 18
        const BODY_TAIL = 4 // 본문(12px · 행간 1.75) 마지막 줄 아래 반행간
        return (
          <AnimatedSection className={`ts-sec ts-guide ts-anim-guide-v${v}`} key={`guide-${v}`}>
            <div className="ts-eyebrow">{guide.eyebrow}</div>
            <div
              style={{
                marginTop: 10,
                padding: `${GAP + 2}px 20px ${GAP + 2 - BODY_TAIL}px`,
                border: '1px solid var(--line)',
                background: 'var(--card)',
              }}
            >
              {guide.items.map((item, i) => (
                <div
                  key={i}
                  style={{
                    paddingTop: i === 0 ? 0 : GAP,
                    paddingBottom: i === guide.items.length - 1 ? 0 : GAP - BODY_TAIL,
                    borderBottom:
                      i === guide.items.length - 1 ? 'none' : '1px dashed var(--line)',
                  }}
                >
                  <div style={{ lineHeight: 1 }}>
                    <span
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: 'calc(10px * var(--ts-font-scale, 1))',
                        color: 'var(--accent)',
                        letterSpacing: '0.15em',
                        textTransform: 'uppercase',
                        whiteSpace: 'pre-line',
                      }}
                    >
                      {item.label}
                    </span>
                  </div>
                  <div
                    style={{
                      fontFamily: 'var(--font-ko)',
                      fontSize: 'calc(14px * var(--ts-font-scale, 1))',
                      fontWeight: 600,
                      lineHeight: 1.4,
                      color: 'var(--ink)',
                      marginTop: 8,
                      whiteSpace: 'pre-line',
                    }}
                  >
                    {item.title}
                  </div>
                  <p
                    style={{
                      margin: '4px 0 0',
                      fontFamily: 'var(--font-ko)',
                      fontSize: 'calc(12px * var(--ts-font-scale, 1))',
                      color: '#5d5850',
                      lineHeight: 1.75,
                      whiteSpace: 'pre-line',
                    }}
                  >
                    {item.body}
                  </p>
                  {renderLink(item.link)}
                </div>
              ))}
            </div>
          </AnimatedSection>
        )
      }

      // V1 · 기본
      return (
        <AnimatedSection className={`ts-sec ts-guide ts-anim-guide-v${v}`} key={`guide-${v}`}>
          <div className="ts-eyebrow">{guide.eyebrow}</div>
          <div className="ts-guide-grid">
            {guide.items.map((item, i) => (
              <div className="ts-guide-cell" key={i}>
                <div className="ts-guide-label">{item.label}</div>
                <b>{item.title}</b>
                <p style={{ whiteSpace: 'pre-line' }}>{item.body}</p>
                {renderLink(item.link)}
              </div>
            ))}
          </div>
        </AnimatedSection>
      )
    },

    account: (v) => {
      const guideText = account.guide || ''
      const accountGuideEl = guideText ? (
        <p style={{
          fontFamily: 'var(--font-ko)',
          fontSize: 'calc(12px * var(--ts-font-scale, 1))',
          color: '#5d5850',
          textAlign: 'center',
          lineHeight: 1.55,
          marginBottom: 16,
          whiteSpace: 'pre-line',
        }}>
          {guideText}
        </p>
      ) : null
      const tabbedProps = {
        groomRole: account.groomLabel || couple.groom.role,
        brideRole: account.brideLabel || couple.bride.role,
        groomTitle: account.groomTitle,
        brideTitle: account.brideTitle,
        groomAccounts: account.groom,
        brideAccounts: account.bride,
        groomFather: account.groomFather || [],
        groomMother: account.groomMother || [],
        brideFather: account.brideFather || [],
        brideMother: account.brideMother || [],
        groomFatherName: account.groomFatherName,
        groomMotherName: account.groomMotherName,
        brideFatherName: account.brideFatherName,
        brideMotherName: account.brideMotherName,
        groomName,
        brideName,
        variant: v,
        order: account.order,
        alwaysOpen: account.alwaysOpen ?? false,
      }

      // V2 · 베이지 카드
      if (v === 2) {
        return (
          <AnimatedSection className={`ts-sec ts-account ts-anim-acc-v${v}`} key={`account-${v}`}>
            <div className="ts-eyebrow">{account.eyebrow}</div>
            <div style={{ background: 'var(--card)', padding: '20px 16px', marginTop: 8 }}>
              {accountGuideEl}
              <AccountTabbed {...tabbedProps} />
            </div>
          </AnimatedSection>
        )
      }

      // V3 · 전체 펼침
      if (v === 3) {
        return (
          <AnimatedSection className={`ts-sec ts-account ts-anim-acc-v${v}`} key={`account-${v}`}>
            <div className="ts-eyebrow">{account.eyebrow}</div>
            <div style={{ marginTop: 8 }}>
              {accountGuideEl}
              <AccountTabbed {...tabbedProps} />
            </div>
          </AnimatedSection>
        )
      }

      // V4 · 보더 카드
      if (v === 4) {
        return (
          <AnimatedSection className={`ts-sec ts-account ts-anim-acc-v${v}`} key={`account-${v}`}>
            <div className="ts-eyebrow">{account.eyebrow}</div>
            <div style={{ border: '1px solid var(--line)', padding: '20px 16px', marginTop: 8 }}>
              {accountGuideEl}
              <AccountTabbed {...tabbedProps} />
            </div>
          </AnimatedSection>
        )
      }

      // V5 · 세로 스택 · 중앙정렬
      if (v === 5) {
        return (
          <AnimatedSection className={`ts-sec ts-account ts-anim-acc-v${v}`} key={`account-${v}`}>
            <div className="ts-eyebrow">{account.eyebrow}</div>
            <div style={{ textAlign: 'center', padding: '16px 0' }}>
              {accountGuideEl}
              <AccountTabbed {...tabbedProps} />
            </div>
          </AnimatedSection>
        )
      }

      // V1 · 기본
      return (
        <AnimatedSection className={`ts-sec ts-account ts-anim-acc-v${v}`} key={`account-${v}`}>
          <div className="ts-eyebrow">{account.eyebrow}</div>
          <div style={{ marginTop: 8 }}>
            {accountGuideEl}
            <AccountTabbed {...tabbedProps} />
          </div>
        </AnimatedSection>
      )
    },

    rsvp: (v) => {
      // V2 · 베이지 블록 · 큰 필기체
      if (v === 2) {
        return (
          <AnimatedSection className={`ts-sec ts-rsvp ts-anim-rsvp-v${v}`} key={`rsvp-${v}`}>
            <div
              style={{
                background: 'var(--card)',
                padding: '36px 24px',
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  fontFamily: 'var(--font-serif)',
                  fontSize: 'calc(40px * var(--ts-font-scale, 1))',
                  fontStyle: 'italic',
                  color: 'var(--accent)',
                  lineHeight: 1,
                  marginBottom: 10,
                }}
              >
                R.s.v.p
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'calc(11px * var(--ts-font-scale, 1))',
                  letterSpacing: '0.25em',
                  color: 'var(--mute)',
                  textTransform: 'uppercase',
                  marginBottom: 16,
                }}
              >
                Kindly Respond
              </div>
              <p
                style={{
                  fontFamily: 'var(--font-ko)',
                  fontSize: 'calc(12px * var(--ts-font-scale, 1))',
                  color: '#5d5850',
                  lineHeight: 1.8,
                  marginBottom: 18,
                  whiteSpace: 'pre-line',
                }}
              >
                {rsvp.body}
              </p>
              <span
                onClick={() => setRsvpOpen(true)}
                style={{
                  display: 'inline-block',
                  fontFamily: 'var(--font-display)',
                  fontSize: 'calc(10px * var(--ts-font-scale, 1))',
                  letterSpacing: '0.3em',
                  color: '#fff',
                  background: 'var(--accent)',
                  padding: '10px 24px',
                  textTransform: 'uppercase',
                  cursor: 'pointer',
                }}
              >
                {rsvp.buttonLabel || 'Reply'}
              </span>
            </div>
          </AnimatedSection>
        )
      }

      // V3 · 미니멀 · 중앙 라인 · 얇은 버튼
      if (v === 3) {
        return (
          <AnimatedSection className={`ts-sec ts-rsvp ts-anim-rsvp-v${v}`} key={`rsvp-${v}`}>
            <div style={{ textAlign: 'center', padding: '40px 24px' }}>
              <div
                style={{
                  width: 1,
                  height: 30,
                  background: 'var(--line)',
                  margin: '0 auto 16px',
                }}
              />
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'calc(14px * var(--ts-font-scale, 1))',
                  letterSpacing: '0.4em',
                  color: 'var(--ink)',
                  textTransform: 'uppercase',
                  marginBottom: 12,
                }}
              >
                R S V P
              </div>
              <p
                style={{
                  fontFamily: 'var(--font-ko)',
                  fontSize: 'calc(12px * var(--ts-font-scale, 1))',
                  color: '#5d5850',
                  lineHeight: 1.8,
                  marginBottom: 20,
                  whiteSpace: 'pre-line',
                }}
              >
                {rsvp.body}
              </p>
              <span
                onClick={() => setRsvpOpen(true)}
                style={{
                  display: 'inline-block',
                  fontFamily: 'var(--font-display)',
                  fontSize: 'calc(11px * var(--ts-font-scale, 1))',
                  letterSpacing: '0.2em',
                  color: 'var(--accent)',
                  borderBottom: '1px solid var(--accent)',
                  padding: '2px 4px 4px',
                  textTransform: 'uppercase',
                  cursor: 'pointer',
                }}
              >
                {rsvp.buttonLabel || 'Reply Here'}
              </span>
              <div
                style={{
                  width: 1,
                  height: 30,
                  background: 'var(--line)',
                  margin: '16px auto 0',
                }}
              />
            </div>
          </AnimatedSection>
        )
      }

      // V4 · 듀얼 버튼 · 참석/불참 (YES / NO)
      if (v === 4) {
        return (
          <AnimatedSection className={`ts-sec ts-rsvp ts-anim-rsvp-v${v}`} key={`rsvp-${v}`}>
            <div
              style={{
                border: '1px solid var(--line)',
                padding: '32px 20px',
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'calc(22px * var(--ts-font-scale, 1))',
                  letterSpacing: '0.2em',
                  color: 'var(--point)',
                  marginBottom: 6,
                }}
              >
                {rsvp.title || 'R.S.V.P.'}
              </div>
              <p
                style={{
                  fontFamily: 'var(--font-ko)',
                  fontSize: 'calc(12px * var(--ts-font-scale, 1))',
                  color: '#5d5850',
                  lineHeight: 1.75,
                  marginBottom: 20,
                  whiteSpace: 'pre-line',
                }}
              >
                {rsvp.body}
              </p>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 8,
                }}
              >
                <span
                  onClick={() => { setRsvpInitAttendance('attending'); setRsvpOpen(true) }}
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: 'calc(11px * var(--ts-font-scale, 1))',
                    letterSpacing: '0.2em',
                    color: '#fff',
                    background: 'var(--accent)',
                    padding: '12px 0',
                    textTransform: 'uppercase',
                    cursor: 'pointer',
                  }}
                >
                  {rsvp.attendLabel || 'Attending'}
                </span>
                <span
                  onClick={() => { setRsvpInitAttendance('not_attending'); setRsvpOpen(true) }}
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: 'calc(11px * var(--ts-font-scale, 1))',
                    letterSpacing: '0.2em',
                    color: 'var(--accent)',
                    background: 'transparent',
                    border: '1px solid var(--accent)',
                    padding: '11px 0',
                    textTransform: 'uppercase',
                    cursor: 'pointer',
                  }}
                >
                  {rsvp.regretLabel || 'Regrets'}
                </span>
              </div>
            </div>
          </AnimatedSection>
        )
      }

      // V5 · 상단 라벨 · 카드 프레임 · 액센트 버튼
      if (v === 5) {
        return (
          <AnimatedSection className={`ts-sec ts-rsvp ts-anim-rsvp-v${v}`} key={`rsvp-${v}`}>
            <div style={{ position: 'relative', padding: '32px 20px' }}>
              <div
                style={{
                  position: 'absolute',
                  top: 22,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  background: 'var(--bg, #fff)',
                  padding: '0 14px',
                  fontFamily: 'var(--font-display)',
                  fontSize: 'calc(10px * var(--ts-font-scale, 1))',
                  letterSpacing: '0.3em',
                  color: 'var(--accent)',
                  textTransform: 'uppercase',
                }}
              >
                Save the Date
              </div>
              <div
                style={{
                  border: '1px solid var(--accent)',
                  padding: '32px 20px 28px',
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    fontFamily: 'var(--font-serif)',
                    fontSize: 'calc(28px * var(--ts-font-scale, 1))',
                    fontStyle: 'italic',
                    color: 'var(--point)',
                    marginBottom: 14,
                  }}
                >
                  Will you join us?
                </div>
                <p
                  style={{
                    fontFamily: 'var(--font-ko)',
                    fontSize: 'calc(12px * var(--ts-font-scale, 1))',
                    color: '#5d5850',
                    lineHeight: 1.8,
                    marginBottom: 20,
                    whiteSpace: 'pre-line',
                  }}
                >
                  {rsvp.body}
                </p>
                <span
                  onClick={() => setRsvpOpen(true)}
                  style={{
                    display: 'inline-block',
                    fontFamily: 'var(--font-display)',
                    fontSize: 'calc(11px * var(--ts-font-scale, 1))',
                    letterSpacing: '0.25em',
                    color: 'var(--accent)',
                    border: '1px solid var(--accent)',
                    padding: '10px 28px',
                    textTransform: 'uppercase',
                    cursor: 'pointer',
                  }}
                >
                  {rsvp.buttonLabel || 'Reply'}
                </span>
              </div>
            </div>
          </AnimatedSection>
        )
      }

      // V1 · 기본
      return (
        <AnimatedSection className={`ts-sec ts-rsvp ts-anim-rsvp-v${v}`} key={`rsvp-${v}`}>
          <div className="ts-rsvp-box">
            <div className="ts-rsvp-title">{rsvp.title || 'R.S.V.P.'}</div>
            <p className="ts-rsvp-sub" style={{ whiteSpace: 'pre-line' }}>
              {rsvp.body}
            </p>
            <span className="ts-rsvp-btn" onClick={() => setRsvpOpen(true)} style={{ cursor: 'pointer' }}>{rsvp.buttonLabel || '참석 회신하기'}</span>
          </div>
        </AnimatedSection>
      )
    },

    guestbook: (v) => {
      const gbSubtitle = data.sections.guestbook?.subtitle || '따뜻한 한 마디를 남겨주세요'
      const samples = [
        { name: '민지', date: '5.12', text: '두 분의 시작을 진심으로 축하드려요. 행복하세요!' },
        { name: '지훈', date: '5.13', text: '결혼 축하드립니다. 늘 행복한 일만 가득하길 바랍니다.' },
        { name: '수현', date: '5.14', text: '아름다운 두 분, 앞으로도 서로를 아끼며 살아가시길!' },
      ]
      const entries = data.id && guestbookMessages.length > 0 ? guestbookMessages : !data.id ? samples : guestbookMessages

      // V2 · 카드 그리드 · 베이지 톤
      if (v === 2) {
        return (
          <AnimatedSection className={`ts-sec ts-guestbook ts-anim-gb-v${v}`} key={`guestbook-${v}`}>
            <div style={{ textAlign: 'center', marginBottom: 14 }}>
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'calc(11px * var(--ts-font-scale, 1))',
                  letterSpacing: '0.32em',
                  color: 'var(--point)',
                  textTransform: 'uppercase',
                  marginBottom: 14,
                }}
              >
                Guestbook
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-ko)',
                  fontSize: 'calc(11px * var(--ts-font-scale, 1))',
                  color: 'var(--mute)',
                }}
              >
                {gbSubtitle}
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              {entries.slice(0, 2).map((s, i) => (
                <div
                  key={i}
                  style={{
                    background: 'var(--card)',
                    padding: '14px 14px',
                    borderLeft: '3px solid var(--accent)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'baseline',
                      marginBottom: 6,
                    }}
                  >
                    <span
                      style={{
                        fontFamily: 'var(--font-ko)',
                        fontSize: 'calc(12px * var(--ts-font-scale, 1))',
                        fontWeight: 600,
                        color: 'var(--ink)',
                      }}
                    >
                      {s.name}
                    </span>
                    <span
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: 'calc(10px * var(--ts-font-scale, 1))',
                        color: 'var(--mute)',
                      }}
                    >
                      {s.date}
                    </span>
                  </div>
                  <p
                    style={{
                      fontFamily: 'var(--font-ko)',
                      fontSize: 'calc(12px * var(--ts-font-scale, 1))',
                      color: '#5d5850',
                      lineHeight: 1.75,
                    }}
                  >
                    {s.text}
                  </p>
                  {renderGbOwn(s, { fontSize: 'calc(10px * var(--ts-font-scale, 1))', marginTop: 6 })}
                </div>
              ))}
            </div>
            <div
              style={{
                textAlign: 'center',
                marginTop: 14,
                fontFamily: 'var(--font-display)',
                fontSize: 'calc(10px * var(--ts-font-scale, 1))',
                letterSpacing: '0.25em',
                color: 'var(--accent)',
                textTransform: 'uppercase',
              }}
            >
              + Write a Message
            </div>
            <GuestbookForm invitationId={data.id} onSubmitted={handleGuestbookSubmitted} />
          </AnimatedSection>
        )
      }

      // V3 · 타임라인 스타일 · 좌측 도트
      if (v === 3) {
        return (
          <AnimatedSection className={`ts-sec ts-guestbook ts-anim-gb-v${v}`} key={`guestbook-${v}`}>
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'calc(10px * var(--ts-font-scale, 1))',
                letterSpacing: '0.25em',
                color: 'var(--accent)',
                textTransform: 'uppercase',
                marginBottom: 14,
              }}
            >
              Messages
            </div>
            <div style={{ position: 'relative', paddingLeft: 20 }}>
              <div
                style={{
                  position: 'absolute',
                  left: 4,
                  top: 4,
                  bottom: 4,
                  width: 1,
                  background: 'var(--line)',
                }}
              />
              {entries.map((s, i) => (
                <div
                  key={i}
                  style={{
                    position: 'relative',
                    marginBottom: i === entries.length - 1 ? 0 : 18,
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      left: -20,
                      top: 6,
                      width: 9,
                      height: 9,
                      borderRadius: '50%',
                      background: 'var(--bg, #fff)',
                      border: '1px solid var(--accent)',
                    }}
                  />
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      gap: 8,
                      marginBottom: 4,
                    }}
                  >
                    <span
                      style={{
                        fontFamily: 'var(--font-ko)',
                        fontSize: 'calc(13px * var(--ts-font-scale, 1))',
                        fontWeight: 600,
                        color: 'var(--ink)',
                      }}
                    >
                      {s.name}
                    </span>
                    <span
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: 'calc(10px * var(--ts-font-scale, 1))',
                        color: 'var(--mute)',
                      }}
                    >
                      {s.date}
                    </span>
                  </div>
                  <p
                    style={{
                      fontFamily: 'var(--font-ko)',
                      fontSize: 'calc(12px * var(--ts-font-scale, 1))',
                      color: '#5d5850',
                      lineHeight: 1.75,
                    }}
                  >
                    {s.text}
                  </p>
                  {renderGbOwn(s, { fontSize: 'calc(10px * var(--ts-font-scale, 1))', marginTop: 6 })}
                </div>
              ))}
            </div>
            <GuestbookForm invitationId={data.id} onSubmitted={handleGuestbookSubmitted} />
          </AnimatedSection>
        )
      }

      // V4 · 편지지 스타일 · 가운데 인용
      if (v === 4) {
        return (
          <AnimatedSection className={`ts-sec ts-guestbook ts-anim-gb-v${v}`} key={`guestbook-${v}`}>
            {entries.length > 0 && (
              <div
                style={{
                  border: '1px solid var(--line)',
                  padding: '24px 20px',
                  textAlign: 'center',
                  background: 'var(--card)',
                }}
              >
                <div
                  style={{
                    fontFamily: 'var(--font-serif)',
                    fontSize: 'calc(28px * var(--ts-font-scale, 1))',
                    fontStyle: 'italic',
                    color: 'var(--accent)',
                    lineHeight: 0.5,
                    marginBottom: 14,
                  }}
                >
                  &ldquo;
                </div>
                <p
                  style={{
                    fontFamily: 'var(--font-serif)',
                    fontSize: 'calc(14px * var(--ts-font-scale, 1))',
                    fontStyle: 'italic',
                    color: 'var(--ink)',
                    lineHeight: 1.8,
                    marginBottom: 12,
                  }}
                >
                  {entries[0].text}
                </p>
                <div
                  style={{
                    width: 20,
                    height: 1,
                    background: 'var(--line)',
                    margin: '0 auto 8px',
                  }}
                />
                <div
                  style={{
                    fontFamily: 'var(--font-ko)',
                    fontSize: 'calc(11px * var(--ts-font-scale, 1))',
                    color: 'var(--mute)',
                  }}
                >
                  {entries[0].name} · {entries[0].date}
                </div>
                {renderGbOwn(entries[0], { fontSize: 'calc(10px * var(--ts-font-scale, 1))', marginTop: 6 })}
              </div>
            )}
            <div
              style={{
                textAlign: 'center',
                marginTop: 14,
                fontFamily: 'var(--font-display)',
                fontSize: 'calc(10px * var(--ts-font-scale, 1))',
                letterSpacing: '0.25em',
                color: 'var(--accent)',
                textTransform: 'uppercase',
              }}
            >
              View All Messages
            </div>
            <GuestbookForm invitationId={data.id} onSubmitted={handleGuestbookSubmitted} />
          </AnimatedSection>
        )
      }

      // V5 · 컴팩트 리스트 · 라인 구분 · 우측 화살표
      if (v === 5) {
        return (
          <AnimatedSection className={`ts-sec ts-guestbook ts-anim-gb-v${v}`} key={`guestbook-${v}`}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                marginBottom: 10,
                paddingBottom: 10,
                borderBottom: '1px solid var(--accent)',
              }}
            >
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'calc(11px * var(--ts-font-scale, 1))',
                  letterSpacing: '0.32em',
                  color: 'var(--point)',
                  textTransform: 'uppercase',
                }}
              >
                Guestbook
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'calc(10px * var(--ts-font-scale, 1))',
                  letterSpacing: '0.2em',
                  color: 'var(--accent)',
                  textTransform: 'uppercase',
                }}
              >
                + New
              </div>
            </div>
            {entries.map((s, i) => (
              <div
                key={i}
                style={{
                  padding: '14px 0',
                  borderBottom:
                    i === entries.length - 1 ? 'none' : '1px solid var(--line)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    marginBottom: 4,
                  }}
                >
                  <span
                    style={{
                      fontFamily: 'var(--font-ko)',
                      fontSize: 'calc(13px * var(--ts-font-scale, 1))',
                      fontWeight: 600,
                      color: 'var(--ink)',
                    }}
                  >
                    {s.name}
                  </span>
                  <span
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 'calc(10px * var(--ts-font-scale, 1))',
                      color: 'var(--mute)',
                    }}
                  >
                    {s.date}
                  </span>
                </div>
                <p
                  style={{
                    fontFamily: 'var(--font-ko)',
                    fontSize: 'calc(12px * var(--ts-font-scale, 1))',
                    color: '#5d5850',
                    lineHeight: 1.7,
                  }}
                >
                  {s.text}
                </p>
                {renderGbOwn(s, { fontSize: 'calc(10px * var(--ts-font-scale, 1))', marginTop: 6 })}
              </div>
            ))}
            <GuestbookForm invitationId={data.id} onSubmitted={handleGuestbookSubmitted} />
          </AnimatedSection>
        )
      }

      // V1 · 기본
      return (
        <AnimatedSection className={`ts-sec ts-guestbook ts-anim-gb-v${v}`} key={`guestbook-${v}`}>
          <div className="ts-gb-head">
            <div className="ts-gb-title">Guestbook</div>
            <div className="ts-gb-sub">{gbSubtitle}</div>
          </div>
          {entries.map((s, i) => (
            <div key={i} className="ts-gb-entry">
              <div className="ts-gb-meta">{s.name} · {s.date}</div>
              <p className="ts-gb-text">{s.text}</p>
              {renderGbOwn(s, { fontSize: 11, marginTop: 6 })}
            </div>
          ))}
          <GuestbookForm invitationId={data.id} onSubmitted={handleGuestbookSubmitted} />
        </AnimatedSection>
      )
    },

    lovestory: (v) => {
      const ls = data.sections.lovestory
      const lsToggle = ls?.toggle
      const items = ls?.items ?? []
      if (items.length === 0) return null
      // 본문 정렬 (기본 왼쪽 — 값 없으면 기존과 동일)
      const lsAlign = ls?.bodyAlign && ls.bodyAlign !== 'left' ? ls.bodyAlign : undefined

      /** 아이템별 사진 배열 추출 헬퍼 */
      const getPhotos = (item: typeof items[number]) =>
        [item.photo1, item.photo2].filter((p): p is ImageWithSettings => !!p?.url)

      /** 아이템 하나를 렌더링하는 공통 블록 (사진 위 + 텍스트 아래) */
      const renderItemV1 = (item: typeof items[number], idx: number) => {
        const photos = getPhotos(item)
        return (
          <div key={idx} className="ts-ls-stagger" style={{ '--ls-i': idx, marginTop: idx > 0 ? 28 : 0 } as React.CSSProperties}>
            {photos.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  gap: 8,
                  marginBottom: 12,
                }}
              >
                {photos.map((p, i) => (
                  <CropBg
                    key={i}
                    src={p.url}
                    settings={p.settings}
                    style={{
                      flex: 1,
                      aspectRatio: photos.length === 1 ? '16/9' : '4/3',
                      borderRadius: 4,
                      overflow: 'hidden',
                    }}
                  />
                ))}
              </div>
            )}
            {item.body && (
              <p style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(13px * var(--ts-font-scale, 1))', lineHeight: 2, textAlign: lsAlign, color: '#5d5850', whiteSpace: 'pre-line' }}>
                {item.body}
              </p>
            )}
          </div>
        )
      }

      // V2 · 좌우 교차 레이아웃 (홀수: 좌 사진 + 우 텍스트, 짝수: 좌 텍스트 + 우 사진)
      if (v === 2) {
        return (
          <AnimatedSection className={`ts-sec ts-anim-ls-v2`} key={`lovestory-${v}`}>
            <div className="ts-eyebrow ts-anim-item">{ls.eyebrow}</div>
            <SectionToggle enabled={lsToggle?.enabled ?? false} label={lsToggle?.label || '스토리 보기'} btnStyle={lsToggle?.style}>
            {items.map((item, idx) => {
              const photos = getPhotos(item)
              const isReversed = idx % 2 === 1
              return (
                <div
                  key={idx}
                  className="ts-ls-stagger"
                  style={{
                    '--ls-i': idx,
                    display: photos.length > 0 ? 'flex' : 'block',
                    flexDirection: isReversed ? 'row-reverse' : 'row',
                    gap: 16,
                    marginTop: idx === 0 ? 16 : 28,
                  } as React.CSSProperties}
                >
                  {photos.length > 0 && (
                    <div style={{ width: 140, flexShrink: 0 }}>
                      <CropBg
                        src={photos[0].url}
                        settings={photos[0].settings}
                        style={{
                          width: '100%', aspectRatio: '3/4', borderRadius: 4, overflow: 'hidden',
                        }}
                      />
                    </div>
                  )}
                  {item.body && (
                    <p style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(13px * var(--ts-font-scale, 1))', lineHeight: 2, textAlign: lsAlign, color: '#5d5850', whiteSpace: 'pre-line', flex: 1 }}>
                      {item.body}
                    </p>
                  )}
                </div>
              )
            })}
            </SectionToggle>
          </AnimatedSection>
        )
      }

      // V3 · 풀폭 사진 배경 + 오버레이 (모든 아이템 각각 배경)
      if (v === 3) {
        return (
          <AnimatedSection className={`ts-sec ts-anim-ls-v3`} key={`lovestory-${v}`} style={{ padding: 0 }}>
            <SectionToggle enabled={lsToggle?.enabled ?? false} label={lsToggle?.label || '스토리 보기'} btnStyle={lsToggle?.style}>
            {items.map((item, idx) => {
              const photos = getPhotos(item)
              const photo = photos[0]
              if (photo) {
                return (
                  <div key={idx} className="ts-ls-stagger" style={{ '--ls-i': idx, position: 'relative', width: '100%', minHeight: 320, overflow: 'hidden' } as React.CSSProperties}>
                    <CropBg src={photo.url} settings={photo.settings} style={{ position: 'absolute', inset: 0 }} />
                    <div
                      style={{
                        position: 'relative', zIndex: 1, background: 'rgba(0,0,0,0.35)',
                        minHeight: 320, display: 'flex', flexDirection: 'column', justifyContent: 'center',
                        padding: '40px 28px', color: '#fff',
                      }}
                    >
                      {idx === 0 && (
                        <div style={{ fontFamily: 'var(--font-display)', fontSize: 'calc(10px * var(--ts-font-scale, 1))', letterSpacing: '0.25em', textTransform: 'uppercase', marginBottom: 16, opacity: 0.85 }}>
                          {ls.eyebrow}
                        </div>
                      )}
                      {item.body && (
                        <p style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(13px * var(--ts-font-scale, 1))', lineHeight: 2, textAlign: lsAlign, whiteSpace: 'pre-line', opacity: 0.92 }}>
                          {item.body}
                        </p>
                      )}
                    </div>
                  </div>
                )
              }
              // 사진 없는 아이템: 텍스트만
              return item.body ? (
                <div key={idx} className="ts-ls-stagger" style={{ '--ls-i': idx, padding: '24px 28px' } as React.CSSProperties}>
                  <p style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(13px * var(--ts-font-scale, 1))', lineHeight: 2, textAlign: lsAlign, color: '#5d5850', whiteSpace: 'pre-line' }}>
                    {item.body}
                  </p>
                </div>
              ) : null
            })}
            </SectionToggle>
          </AnimatedSection>
        )
      }

      // V4 · 카드 레이아웃 (아이템별 카드)
      if (v === 4) {
        return (
          <AnimatedSection className={`ts-sec ts-anim-ls-v4`} key={`lovestory-${v}`}>
            <div className="ts-eyebrow ts-anim-item">{ls.eyebrow}</div>
            <SectionToggle enabled={lsToggle?.enabled ?? false} label={lsToggle?.label || '스토리 보기'} btnStyle={lsToggle?.style}>
            {items.map((item, idx) => {
              const photos = getPhotos(item)
              return (
                <div
                  key={idx}
                  className="ts-ls-stagger"
                  style={{
                    '--ls-i': idx,
                    marginTop: idx === 0 ? 16 : 16,
                    border: '1px solid var(--line)',
                    borderRadius: 4,
                    overflow: 'hidden',
                  } as React.CSSProperties}
                >
                  {photos.length > 0 && (
                    <div style={{ display: 'flex', gap: 0 }}>
                      {photos.map((p, i) => (
                        <CropBg key={i} src={p.url} settings={p.settings} style={{ flex: 1, aspectRatio: '4/3' }} />
                      ))}
                    </div>
                  )}
                  {item.body && (
                    <div style={{ padding: '20px 20px', background: 'var(--card)' }}>
                      <p style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(13px * var(--ts-font-scale, 1))', lineHeight: 2, textAlign: lsAlign, color: '#5d5850', whiteSpace: 'pre-line' }}>
                        {item.body}
                      </p>
                    </div>
                  )}
                </div>
              )
            })}
            </SectionToggle>
          </AnimatedSection>
        )
      }

      // V5 · 타임라인 스타일 (dot + vertical line + 타이틀 라벨 + 사진)
      if (v === 5) {
        return (
          <AnimatedSection className={`ts-sec ts-anim-ls-v5`} key={`lovestory-${v}`}>
            <div className="ts-eyebrow ts-anim-item">{ls.eyebrow}</div>
            <SectionToggle enabled={lsToggle?.enabled ?? false} label={lsToggle?.label || '스토리 보기'} btnStyle={lsToggle?.style}>
            <div style={{ marginTop: 24, textAlign: 'left' }}>
              {items.map((item, idx) => {
                const isLast = idx === items.length - 1
                const photos = getPhotos(item)
                return (
                  <div
                    key={idx}
                    className="ts-ls-stagger"
                    style={{
                      '--ls-i': idx,
                      position: 'relative',
                      paddingLeft: 28,
                      paddingBottom: isLast ? 0 : 32,
                    } as React.CSSProperties}
                  >
                    {/* 타임라인 세로선 */}
                    {!isLast && (
                      <div style={{
                        position: 'absolute', left: 6, top: 10, bottom: 0, width: 1,
                        background: 'color-mix(in srgb, var(--point) 30%, transparent)',
                      }} />
                    )}
                    {/* 타임라인 dot */}
                    <div style={{
                      position: 'absolute', left: 1, top: 6,
                      width: 11, height: 11, borderRadius: '50%',
                      border: '2px solid var(--point)',
                      background: 'var(--bg, #fff)',
                    }} />
                    {/* 타이틀 라벨 */}
                    {item.title && (
                      <div style={{
                        fontFamily: 'var(--font-display)', fontSize: 'calc(10px * var(--ts-font-scale, 1))', fontWeight: 600,
                        letterSpacing: '0.1em', textTransform: 'uppercase',
                        color: 'var(--point)', marginBottom: 8,
                      }}>
                        {item.title}
                      </div>
                    )}
                    {item.body && (
                      <p style={{ fontFamily: 'var(--font-ko)', fontSize: 'calc(13px * var(--ts-font-scale, 1))', lineHeight: 2, textAlign: lsAlign, color: '#5d5850', whiteSpace: 'pre-line' }}>
                        {item.body}
                      </p>
                    )}
                    {photos.length > 0 && (
                      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                        {photos.map((p, i) => (
                          <CropBg
                            key={i}
                            src={p.url}
                            settings={p.settings}
                            style={{ flex: 1, aspectRatio: '4/3', borderRadius: 4, overflow: 'hidden' }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
            </SectionToggle>
          </AnimatedSection>
        )
      }

      // V1 · 기본 (사진 위 + 텍스트 아래, 아이템별 반복)
      return (
        <AnimatedSection className={`ts-sec ts-anim-ls-v1`} key={`lovestory-${v}`}>
          <div className="ts-eyebrow ts-anim-item">{ls.eyebrow}</div>
          <SectionToggle enabled={lsToggle?.enabled ?? false} label={lsToggle?.label || '스토리 보기'} btnStyle={lsToggle?.style}>
          {items.map((item, idx) => renderItemV1(item, idx))}
          </SectionToggle>
        </AnimatedSection>
      )
    },

    thanks: (v) => {
      const thanksNameScale = thanks.nameScale ?? 1
      const defaultNames = <>{groomName} &amp; {brideName}</>
      const thanksNames = thanks.names || defaultNames

      // V2 · 미니멀 · 이름 + 얇은 라인
      if (v === 2) {
        const v2DefaultNames = <>{groomName} &middot; {brideName}</>
        const v2Names = thanks.names || v2DefaultNames
        return (
          <AnimatedSection className={`ts-thanks ts-anim-thx-v${v}`} key={`thanks-${v}`} style={{ textAlign: 'center', padding: '40px 24px' }}>
            <div
              style={{
                fontFamily: 'var(--font-ko)',
                fontSize: 'calc(13px * var(--ts-font-scale, 1))',
                color: 'var(--mute)',
                lineHeight: 2,
                whiteSpace: 'pre-line',
                textWrap: 'pretty',
                paddingInline: 10,
                marginBottom: 24,
              }}
            >
              {thanks.body}
            </div>
            <div
              style={{
                width: 30,
                height: 1,
                background: 'var(--line)',
                margin: '0 auto 20px',
              }}
            />
            <div
              style={{
                fontFamily: 'var(--font-ko)',
                fontSize: `calc(15px * ${thanksNameScale})`,
                letterSpacing: '0.1em',
                color: 'var(--ink)',
              }}
            >
              {v2Names}
            </div>
          </AnimatedSection>
        )
      }

      // V3 · 스크립트 마크 · 큰 타이틀
      if (v === 3) {
        return (
          <AnimatedSection className={`ts-thanks ts-anim-thx-v${v}`} key={`thanks-${v}`} style={{ textAlign: 'center', padding: '48px 24px' }}>
            <div
              style={{
                fontFamily: 'var(--font-serif)',
                fontSize: 'calc(32px * var(--ts-font-scale, 1))',
                fontStyle: 'italic',
                color: 'var(--accent)',
                lineHeight: 1,
                marginBottom: 16,
              }}
            >
              {thanks.mark || 'Thank you'}
            </div>
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'calc(13px * var(--ts-font-scale, 1))',
                letterSpacing: '0.3em',
                color: 'var(--ink)',
                textTransform: 'uppercase',
                marginBottom: 20,
              }}
            >
              {thanks.title}
            </div>
            <p
              style={{
                fontFamily: 'var(--font-ko)',
                fontSize: 'calc(13px * var(--ts-font-scale, 1))',
                color: 'var(--mute)',
                lineHeight: 1.9,
                whiteSpace: 'pre-line',
                textWrap: 'pretty',
                paddingInline: 10,
                marginBottom: 24,
              }}
            >
              {thanks.body}
            </p>
            <div
              style={{
                fontFamily: 'var(--font-ko)',
                fontSize: `calc(16px * ${thanksNameScale})`,
                color: 'var(--ink)',
              }}
            >
              {thanksNames}
            </div>
          </AnimatedSection>
        )
      }

      // V4 · 카드 프레임 · 베이지 박스
      if (v === 4) {
        return (
          <AnimatedSection className={`ts-thanks ts-anim-thx-v${v}`} key={`thanks-${v}`} style={{ padding: '32px 20px' }}>
            <div
              style={{
                background: 'var(--card)',
                border: '1px solid var(--line)',
                padding: '36px 24px',
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'calc(11px * var(--ts-font-scale, 1))',
                  letterSpacing: '0.3em',
                  color: 'var(--accent)',
                  textTransform: 'uppercase',
                  marginBottom: 14,
                }}
              >
                {thanks.mark || 'With Gratitude'}
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'calc(20px * var(--ts-font-scale, 1))',
                  color: 'var(--ink)',
                  letterSpacing: '0.05em',
                  marginBottom: 16,
                }}
              >
                {thanks.title}
              </div>
              <p
                style={{
                  fontFamily: 'var(--font-ko)',
                  fontSize: 'calc(13px * var(--ts-font-scale, 1))',
                  color: '#5d5850',
                  lineHeight: 1.9,
                  whiteSpace: 'pre-line',
                  textWrap: 'pretty',
                  paddingInline: 10,
                  marginBottom: 20,
                }}
              >
                {thanks.body}
              </p>
              <div
                style={{
                  width: 24,
                  height: 1,
                  background: 'var(--accent)',
                  margin: '0 auto 12px',
                }}
              />
              <div
                style={{
                  fontFamily: 'var(--font-ko)',
                  fontSize: `calc(18px * ${thanksNameScale})`,
                  letterSpacing: '0.1em',
                  color: 'var(--ink)',
                }}
              >
                {thanksNames}
              </div>
            </div>
          </AnimatedSection>
        )
      }

      // V5 · 센터 스탬프 · 데코 보더
      if (v === 5) {
        return (
          <AnimatedSection className={`ts-thanks ts-anim-thx-v${v}`} key={`thanks-${v}`} style={{ padding: '48px 24px', textAlign: 'center' }}>
            <div
              style={{
                display: 'inline-block',
                border: '1px double var(--accent)',
                padding: '28px 32px',
                minWidth: 220,
              }}
            >
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'calc(11px * var(--ts-font-scale, 1))',
                  letterSpacing: '0.4em',
                  color: 'var(--mute)',
                  textTransform: 'uppercase',
                  marginBottom: 10,
                }}
              >
                {thanks.mark || 'Thank You'}
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'calc(18px * var(--ts-font-scale, 1))',
                  color: 'var(--ink)',
                  letterSpacing: '0.08em',
                  marginBottom: 14,
                }}
              >
                {thanks.title}
              </div>
              <div
                style={{
                  width: 40,
                  height: 1,
                  background: 'var(--line)',
                  margin: '0 auto 12px',
                }}
              />
              <div
                style={{
                  fontFamily: 'var(--font-ko)',
                  fontSize: `calc(14px * ${thanksNameScale})`,
                  color: 'var(--ink)',
                }}
              >
                {thanksNames}
              </div>
            </div>
            <p
              style={{
                fontFamily: 'var(--font-ko)',
                fontSize: 'calc(12px * var(--ts-font-scale, 1))',
                color: 'var(--mute)',
                lineHeight: 1.9,
                whiteSpace: 'pre-line',
                textWrap: 'pretty',
                paddingInline: 10,
                marginTop: 20,
              }}
            >
              {thanks.body}
            </p>
          </AnimatedSection>
        )
      }

      // V1 · 기본
      return (
        <AnimatedSection className={`ts-thanks ts-anim-thx-v${v}`} key={`thanks-${v}`}>
          <div className="ts-thanks-mark">{thanks.mark}</div>
          <div className="ts-thanks-title">{thanks.title}</div>
          <div className="ts-thanks-rule" />
          <p className="ts-thanks-body">
            {thanks.body}
          </p>
          <div className="ts-thanks-sign" style={{ fontSize: `calc(12px * ${thanksNameScale})` }}>
            {thanksNames}
          </div>
        </AnimatedSection>
      )
    },
  }

  // 숨김 섹션 필터링
  const visibleSections = data.sectionOrder.filter((id) => {
    if (data.hiddenSections.includes(id)) return false
    const t = getSectionType(id)
    // 하객용 표시 옵션 (기본 ON, === false 일 때만 숨김)
    if (t === 'info' && data.wedding.showDate === false) return false
    if (t === 'direction' && data.wedding.showVenue === false) return false
    return true
  })

  // 폰트 설정 (에디터에서 선택) → CSS 변수로 주입
  const displayFontFamily = resolveDisplayFontFamily(data.displayFont)
  const koreanFontFamily = resolveKoreanFontFamily(data.fontStyle)
  const fontScale = typeof data.fontScale === 'number' ? data.fontScale : 1
  // 인트로 글자: 미설정 시 본문(fontScale)을 따라감 — 기존 배포 청첩장 모습 유지 (하위 호환)
  const introFontScale = typeof data.introFontScale === 'number' ? data.introFontScale : fontScale
  const eyebrowScale = typeof data.eyebrowScale === 'number' ? data.eyebrowScale : 1
  const spacingScale = typeof data.sectionSpacing === 'number' ? data.sectionSpacing : 1
  const dividerV = data.dividerVariant ?? 1
  const pointColor = data.pointColor || '#B8A88A'
  const cardBg = data.cardBg || '#f5f5f5'
  // 원색 배경 — 섹션 바탕색 (비우면 흰색)
  const plainBg = data.plainBg || '#ffffff'
  const previewFontStyle = {
    ['--font-display' as string]: displayFontFamily,
    // 표지 이름 폰트 (인트로 설정에서 따로 고른 경우)
    ['--font-intro-name' as string]: `${DISPLAY_FONTS.find((f) => f.id === data.sections.intro?.nameFont)?.fontFamily ?? displayFontFamily}, ${koreanFontFamily}`,
    ['--font-ko' as string]: koreanFontFamily,
    ['--font-sans' as string]: koreanFontFamily,
    ['--font-serif' as string]: koreanFontFamily,
    ['--ts-font-scale' as string]: String(fontScale),
    ['--ts-intro-font-scale' as string]: String(introFontScale),
    ['--ts-eyebrow-scale' as string]: String(eyebrowScale),
    // 좁은 폰 줄바꿈 고정용 본문 글자 배율 — --ts-fit 은 하객 페이지에서 폭 390 미만일 때만 1보다 작음(에디터는 없음 = 1)
    ['--ts-font-scale-fit' as string]: `calc(${fontScale} * var(--ts-fit, 1))`,
    ['--ts-spacing-scale' as string]: String(spacingScale),
    ['--point' as string]: pointColor,
    ['--card' as string]: cardBg,
    ['--bg' as string]: plainBg,
  } as React.CSSProperties

  return (
    <LazyImagesContext.Provider value={!!lazyImages && !imagesReleased}>
    <div className="ts-preview" style={previewFontStyle}>
      {/* 인트로는 sticky로 화면에 고정 — 본문이 그 위를 덮으며 올라옴 */}
      <div className="ts-intro-sticky">
        {(() => {
          const introId = visibleSections.find((id) => getSectionType(id) === 'intro')
          if (!introId) return null
          const introVariant = data.sectionVariants[introId] ?? 1
          const intro = data.sections.intro
          const isIntroDark = introVariant === 10 ? intro.textColor !== 'light' : intro.textColor === 'dark'
          return (
            <>
              {renderers.intro(introVariant, introId)}
              {/* 스크롤 유도 인디케이터 — 인트로 애니메이션 완료 후 등장 */}
              <div className={`ts-scroll-hint${isIntroDark ? ' ts-scroll-hint--dark' : ''}`} aria-hidden="true">
                <span className="ts-scroll-hint-label">SCROLL</span>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="7 10 12 15 17 10" />
                </svg>
              </div>
            </>
          )
        })()}
      </div>
      {/* 본문 래퍼 — 인트로 위로 겹쳐 올라오는 오버랩 */}
      <div className="ts-body-wrap">
      {(() => {
        const bodySections = visibleSections.filter((id) => getSectionType(id) !== 'intro')
        // 각 섹션의 틴트 여부를 미리 계산
        const tintedColor = data.tintedColor || '#FAF8F5'
        const isSectionTinted = (sId: string) => {
          const override = data.sectionBgMap?.[sId]
          if (override === 'tinted') return true
          if (override === 'default') return false
          return data.sectionBgMode === 'tinted' && data.sectionOrder.indexOf(sId) % 2 === 1
        }
        return bodySections.map((id, _filteredIndex) => {
          const type = getSectionType(id)
          const renderer = renderers[type]
          if (!renderer) return null
          const variant = data.sectionVariants[id] ?? 1
          const isTinted = isSectionTinted(id)
          const sectionBg = isTinted ? tintedColor : plainBg
          // 디바이더 배경: 위쪽 절반은 이전 섹션 색, 아래쪽 절반은 현재 섹션 색
          // → 디바이더 라인이 정확히 배경색 전환 경계가 됨
          const prevId = _filteredIndex > 0 ? bodySections[_filteredIndex - 1] : null
          const prevTinted = prevId ? isSectionTinted(prevId) : false
          const topColor = prevTinted ? tintedColor : plainBg
          const bottomColor = isTinted ? tintedColor : plainBg
          const needsDividerGradient = topColor !== bottomColor
          const dividerStyle = needsDividerGradient
            ? { background: `linear-gradient(to bottom, ${topColor} 50%, ${bottomColor} 50%)` }
            : topColor !== plainBg ? { background: topColor } : undefined
          return (
            <div key={id}>
              {_filteredIndex > 0 && !(data.hiddenDividers || []).includes(id) && (
                <div style={dividerStyle}>
                  <div className="ts-sec ts-sec--compact" aria-hidden="true">
                    <Divider variant={dividerV} />
                  </div>
                </div>
              )}
              <div style={isTinted ? { background: tintedColor } : undefined}>
                {renderer(variant, id)}
              </div>
            </div>
          )
        })
      })()}
      {/* 공유 버튼 + 푸터 */}
      <div
        style={{
          textAlign: 'center',
          padding: '32px 24px 20px',
          borderTop: '1px solid var(--line)',
        }}
      >
        <div
          style={{
            display: data.showFooterShare === false ? 'none' : 'flex',
            justifyContent: 'center',
            gap: 10,
            marginBottom: 28,
          }}
        >
          {/* 카카오 공유 */}
          <button
            type="button"
            onClick={() => {
              const kakaoWindow = window as typeof window & {
                Kakao?: {
                  isInitialized?: () => boolean
                  Share?: { sendDefault: (config: object) => void }
                }
              }
              const url = typeof window !== 'undefined' ? window.location.href : ''
              const gN = data.groom?.name || '신랑'
              const bN = data.bride?.name || '신부'

              // 크롭된 카카오 > 카카오 원본 > 크롭된 OG > OG 원본 > 인트로 사진 > 갤러리 첫 번째
              const firstGalleryUrl = (() => {
                if (!data.galleries) return ''
                for (const key of Object.keys(data.galleries)) {
                  const imgs = data.galleries[key]
                  if (Array.isArray(imgs) && imgs.length > 0) return (imgs[0] as { webUrl?: string })?.webUrl || ''
                }
                return ''
              })()
              const rawImg = data.meta?.kakaoThumbnailCropped
                || data.meta?.kakaoThumbnail?.url
                || data.meta?.ogImageCropped
                || (typeof data.meta?.ogImage === 'string' && data.meta.ogImage ? data.meta.ogImage : data.meta?.ogImage && typeof data.meta.ogImage === 'object' ? data.meta.ogImage.url : '')
                || data.sections?.intro?.photo?.url
                || firstGalleryUrl
                || ''
              // 카카오는 절대 URL만 인식 - 상대경로를 절대경로로 변환
              const toAbsolute = (u: string) => {
                if (!u) return ''
                if (u.startsWith('https://') || u.startsWith('http://')) return u
                return `https://invite.deardrawer.com${u.startsWith('/') ? '' : '/'}${u}`
              }
              const kakaoImg = toAbsolute(rawImg)
              const shareTitle = data.meta?.title || `${gN} ♥ ${bN} 결혼합니다`
              // 설명: 커스텀 설명 > 날짜+시간+장소 자동생성 > 장소명만
              let shareDesc = data.meta?.description || ''
              if (!shareDesc && data.wedding?.date) {
                const d = new Date(data.wedding.date + 'T00:00:00')
                if (!isNaN(d.getTime())) {
                  const wd = ['일','월','화','수','목','금','토']
                  if (sdTs) {
                    shareDesc = `${d.getFullYear()}년 ${d.getMonth()+1}월 ${d.getDate()}일 ${wd[d.getDay()]}요일`
                    if (data.wedding.timeDisplay) shareDesc += ` ${data.wedding.timeDisplay}`
                  }
                  if (svTs && data.wedding.venue?.name) shareDesc += `${shareDesc ? '\n' : ''}${data.wedding.venue.name}`
                }
              }
              if (!shareDesc && svTs) shareDesc = data.wedding?.venue?.name || ''

              if (kakaoWindow.Kakao?.Share && kakaoWindow.Kakao.isInitialized?.()) {
                const kakaoRatioSizes: Record<string, { w: number; h: number }> = { '3:4': { w: 900, h: 1200 }, '1:1': { w: 800, h: 800 }, '3:2': { w: 1200, h: 800 } }
                const kakaoImgSize = kakaoRatioSizes[data.meta?.kakaoThumbnailRatio || '1:1']

                kakaoWindow.Kakao.Share.sendDefault({
                  objectType: 'feed',
                  content: {
                    title: shareTitle,
                    description: shareDesc,
                    imageUrl: kakaoImg || 'https://invite.deardrawer.com/og-image.png',
                    imageWidth: kakaoImgSize.w,
                    imageHeight: kakaoImgSize.h,
                    link: { mobileWebUrl: url, webUrl: url },
                  },
                  buttons: [{ title: isEnLang ? 'View Invitation' : '청첩장 보기', link: { mobileWebUrl: url, webUrl: url } }],
                })
              } else {
                navigator.clipboard.writeText(url)
                alert(isEnLang ? 'KakaoTalk sharing is unavailable, so the link was copied instead.' : '카카오톡 공유를 사용할 수 없어 링크가 복사되었습니다.')
              }
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontFamily: 'var(--font-ko)',
              fontSize: 'calc(12px * var(--ts-font-scale, 1))',
              color: 'var(--ink)',
              border: '1px solid var(--line)',
              borderRadius: 6,
              padding: '10px 18px',
              background: 'var(--bg, #fff)',
              cursor: 'pointer',
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3C6.48 3 2 6.58 2 10.94c0 2.8 1.86 5.27 4.66 6.67l-.9 3.33c-.07.28.24.51.48.36l3.87-2.57c.6.08 1.23.13 1.89.13 5.52 0 10-3.58 10-7.92S17.52 3 12 3z" /></svg>
            {isEnLang ? 'Share via KakaoTalk' : '카카오톡 공유'}
          </button>
          {/* 링크 복사 */}
          <button
            type="button"
            onClick={() => {
              const url = typeof window !== 'undefined' ? window.location.href : ''
              navigator.clipboard.writeText(url).then(() => {
                setLinkCopied(true)
                setTimeout(() => setLinkCopied(false), 2000)
              })
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontFamily: 'var(--font-ko)',
              fontSize: 'calc(12px * var(--ts-font-scale, 1))',
              color: 'var(--ink)',
              border: '1px solid var(--line)',
              borderRadius: 6,
              padding: '10px 18px',
              background: 'var(--bg, #fff)',
              cursor: 'pointer',
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
            {linkCopied ? (isEnLang ? 'Copied!' : '복사됨!') : (isEnLang ? 'Copy Link' : '링크 복사')}
          </button>
        </div>
        {/* dear drawer 푸터 */}
        <div
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'calc(10px * var(--ts-font-scale, 1))',
            letterSpacing: '0.2em',
            color: '#bbb',
            textTransform: 'uppercase',
          }}
        >
          dear drawer
        </div>
        {/* 네비게이션바 여유 공간 */}
        <div style={{ height: 72 }} />
      </div>
      </div>{/* /ts-body-wrap */}
      <RsvpModal open={rsvpOpen} onClose={() => { setRsvpOpen(false); setRsvpInitAttendance(undefined) }} invitationId={data.id} showMealOption={data.sections.rsvp.showMealOption} showShuttleOption={data.sections.rsvp.showShuttleOption} showAfterPartyOption={data.sections.rsvp.showAfterPartyOption} optionTitles={data.sections.rsvp.optionTitles} showPhoneOption={data.sections.rsvp.showPhoneOption} showSideDetail={data.sections.rsvp.showSideDetail} sideDetailOptions={data.sections.rsvp.sideDetailOptions} rsvpNotice={data.sections.rsvp.rsvpNotice} messagePlaceholder={data.sections.rsvp.messagePlaceholder} initialAttendance={rsvpInitAttendance} language={data.language} />
      <GalleryLightbox images={lightboxImages} isOpen={lightboxOpen} initialIndex={lightboxIndex} onClose={() => setLightboxOpen(false)} variant={data.lightboxVariant ?? 1} zoomEnabled={data.galleryZoomEnabled === true} />
      {/* 네비게이션 프리뷰 */}
      {(() => {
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
          primary: pointColor,
          cardBg,
          sectionBg: data.tintedColor || '#FAF8F5',
          text: '#1a1a1a',
          gray: '#6b7280',
          background: plainBg,
        }

        return (
          <GuestFloatingButton
            themeColors={themeColors}
            fonts={{ displayKr: koreanFontFamily }}
            navStyle={data.navStyle || 'hamburger'}
            language={data.language}
            showShare={data.showFooterShare !== false}
            invitation={{
              venue_name: data.wedding.venue.name,
              venue_address: data.wedding.venue.address,
              contacts,
              accounts,
              directions,
              rsvpEnabled,
              rsvpMealOption: data.sections.rsvp?.showMealOption,
              rsvpShuttleOption: data.sections.rsvp?.showShuttleOption,
              rsvpAfterPartyOption: data.sections.rsvp?.showAfterPartyOption,
              rsvpOptionTitles: data.sections.rsvp?.optionTitles,
              rsvpPhoneOption: data.sections.rsvp?.showPhoneOption,
              rsvpSideDetail: data.sections.rsvp?.showSideDetail,
              rsvpSideDetailOptions: data.sections.rsvp?.sideDetailOptions,
              rsvpNotice: data.sections.rsvp?.rsvpNotice,
              rsvpMessagePlaceholder: data.sections.rsvp?.messagePlaceholder,
              accountNotice: data.sections.account?.guide,
              invitationId: data.id,
              groomName: data.groom.name,
              brideName: data.bride.name,
              weddingDate: data.wedding.date,
              weddingTime: data.wedding.timeDisplay || data.wedding.time,
            }}
          />
        )
      })()}
    </div>
    </LazyImagesContext.Provider>
  )
}

/* ==========================================================================
 * GalleryLightbox — 9 variant 갤러리 뷰어
 * ========================================================================== */
function GalleryLightbox({ images, isOpen, initialIndex, onClose, variant = 1, zoomEnabled = true }: {
  images: string[]
  isOpen: boolean
  initialIndex: number
  onClose: () => void
  variant?: number
  zoomEnabled?: boolean
}) {
  const [idx, setIdx] = useState(initialIndex)
  const [animClass, setAnimClass] = useState('')
  const [transitioning, setTransitioning] = useState(false)
  // 사진 확대(줌) 중에는 스와이프/탭 네비게이션을 막는다
  const [zoomed, setZoomed] = useState(false)
  const touchStartX = useRef(0)
  const overlayRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  // V9: 확대 중에 시작했거나 두 손가락(핀치)으로 시작한 제스처는 손가락을 모두 뗄 때까지 스와이프로 보지 않음
  const v9NoSwipeRef = useRef(false)
  // V9: 오버레이 전환용 — 새 사진이 기존 위에 페이드인
  const [v9Next, setV9Next] = useState<number | null>(null)

  useContainedOverlay(overlayRef, isOpen)

  useEffect(() => {
    if (isOpen) {
      setIdx(initialIndex)
      setAnimClass('')
      setTransitioning(false)
      setZoomed(false)
    }
  }, [initialIndex, isOpen, variant])

  const goTo = useCallback((nextIdx: number, dir: 'next' | 'prev') => {
    if (transitioning || nextIdx === idx) return
    setTransitioning(true)
    // V5(시네마틱) 페이드 전환
    if (variant === 5) {
      setAnimClass('ts-lb-img--fade-out')
      setTimeout(() => {
        setIdx(nextIdx)
        setAnimClass('ts-lb-img--fade-in')
        setTimeout(() => { setAnimClass(''); setTransitioning(false) }, 500)
      }, 500)
      return
    }
    // V9: 기존 사진 위에 새 사진 오버레이 페이드인
    if (variant === 9) {
      setV9Next(nextIdx)
      setTimeout(() => {
        setIdx(nextIdx)
        setV9Next(null)
        setTransitioning(false)
      }, 500)
      return
    }
    // 기본 슬라이드 전환
    setAnimClass(`ts-lb-img--exit-${dir}`)
    setTimeout(() => {
      setIdx(nextIdx)
      setAnimClass(`ts-lb-img--enter-${dir}`)
      setTimeout(() => { setAnimClass(''); setTransitioning(false) }, 350)
    }, 350)
  }, [transitioning, idx, variant])

  const goNext = useCallback(() => {
    goTo((idx + 1) % images.length, 'next')
  }, [goTo, idx, images.length])

  const goPrev = useCallback(() => {
    goTo((idx - 1 + images.length) % images.length, 'prev')
  }, [goTo, idx, images.length])

  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (variant !== 4) {
        if (e.key === 'ArrowRight') goNext()
        if (e.key === 'ArrowLeft') goPrev()
      }
    }
    const onGesture = (e: Event) => e.preventDefault()
    const onTouchMove = (e: TouchEvent) => { if (e.touches.length > 1) e.preventDefault() }
    window.addEventListener('keydown', onKey)
    document.addEventListener('gesturestart', onGesture, { passive: false })
    document.addEventListener('gesturechange', onGesture, { passive: false })
    document.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('gesturestart', onGesture)
      document.removeEventListener('gesturechange', onGesture)
      document.removeEventListener('touchmove', onTouchMove)
    }
  }, [isOpen, onClose, goNext, goPrev, variant])


  if (!isOpen || images.length === 0) return null

  const pad = (n: number) => String(n).padStart(2, '0')
  const v = variant

  // 길게누르기 / 우클릭 방지 (이미지 저장 차단)
  const preventContext = (e: React.MouseEvent | React.TouchEvent) => e.preventDefault()

  // === V4: 룩북 스크롤 (전체 이미지 세로 나열) ===
  if (v === 4) {
    return (
      <div ref={overlayRef} className="ts-lightbox ts-lb--v4" onContextMenu={preventContext} onClick={onClose}>
        <button className="ts-lb-v4-close" onClick={onClose}>&times;</button>
        <div ref={scrollRef} className="ts-lb-v4-scroll" onClick={e => e.stopPropagation()}>
          {images.map((src, i) => {
            const img = <img key={i} src={src} alt="" className="ts-lb-v4-img" draggable={false} />
            // 확대 허용 시 사진마다 제자리 확대 (더블탭·핀치, 1배에선 세로 스크롤 유지)
            return zoomEnabled ? <ZoomableImage key={i} idleTouchAction="pan-y">{img}</ZoomableImage> : img
          })}
        </div>
      </div>
    )
  }

  // 줌 허용 시 V9 외 타입은 ZoomableImage의 onSwipe가 스와이프를 처리. V9는 캐러셀 스와이프를 그대로 쓰되 확대 중·핀치 제스처는 제외
  const inlineZoom = zoomEnabled && v !== 9

  // 공통 터치/스와이프 핸들러 (줌 중에는 스와이프 비활성 → 패닝 우선)
  const touchProps = {
    onTouchStart: (e: React.TouchEvent) => {
      if (inlineZoom) return
      if (zoomEnabled && (zoomed || e.touches.length > 1)) { v9NoSwipeRef.current = true; return }
      touchStartX.current = e.touches[0].clientX
    },
    onTouchEnd: (e: React.TouchEvent) => {
      if (inlineZoom) return
      if (v9NoSwipeRef.current) { if (e.touches.length === 0) v9NoSwipeRef.current = false; return }
      if (zoomed) return
      const diff = e.changedTouches[0].clientX - touchStartX.current
      if (Math.abs(diff) > 50) { diff < 0 ? goNext() : goPrev() }
    },
  }

  // 탭하여 다음 사진 (줌 중에는 비활성) — 줌 허용 시엔 더블탭과 충돌하므로 탭 이동 없음(스와이프·화살표·점으로 이동)
  const tapNext = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (zoomed || zoomEnabled) return
    goNext()
  }

  // 메인 이미지 렌더러 — zoomEnabled 시 ZoomableImage(핀치/더블탭 줌), 아니면 기존 <img>
  // 주의: 컴포넌트가 아닌 렌더 함수로 유지 (render 중 컴포넌트 생성 금지 규칙 회피)
  const renderMainImage = (src: string, imgClass = '') => {
    if (zoomEnabled) {
      // 슬라이드/페이드 전환 클래스(animClass)는 줌 박스에 그대로 적용, 사진을 넘기면 줌 리셋
      return <ZoomableImage src={src} className={`ts-lb-zoom ${animClass}`.trim()} onZoomChange={setZoomed} resetKey={idx} onSwipe={d => { if (d > 0) goNext(); else goPrev() }} />
    }
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" className={`ts-lb-img ${imgClass} ${animClass}`.trim()} draggable={false} />
  }

  // === V9: 필름 스트립 (좌우 캐러셀 — 중앙 사진 슬라이드) ===
  if (v === 9) {
    const prevIdx = (idx - 1 + images.length) % images.length
    const nextIdx = (idx + 1) % images.length
    return (
      <div ref={overlayRef} className="ts-lightbox ts-lb--v9" onContextMenu={preventContext} onClick={onClose}>
        <button className="ts-lb-topbar-close ts-lb-v9-close" onClick={onClose}>&times;</button>
        <div className="ts-lb-v9-carousel" onClick={e => e.stopPropagation()} {...touchProps}>
          <div className="ts-lb-v9-side ts-lb-v9-side--prev" onClick={goPrev}>
            <img src={images[prevIdx]} alt="" draggable={false} />
          </div>
          {(() => {
            const imgs = (
              <>
                <img src={images[idx]} alt="" draggable={false} />
                {v9Next !== null && (
                  <img src={images[v9Next]} alt="" draggable={false} className="ts-lb-v9-overlay" />
                )}
              </>
            )
            // 확대 허용 시 가운데 사진 칸 자체가 확대 영역 (확대한 사진은 이 칸 안에서만 보임)
            return zoomEnabled
              ? <ZoomableImage className="ts-lb-v9-current" idleTouchAction="none" onZoomChange={setZoomed} resetKey={idx}>{imgs}</ZoomableImage>
              : <div className="ts-lb-v9-current">{imgs}</div>
          })()}
          <div className="ts-lb-v9-side ts-lb-v9-side--next" onClick={goNext}>
            <img src={images[nextIdx]} alt="" draggable={false} />
          </div>
        </div>
        <div className="ts-lb-counter">{pad(idx + 1)} / {pad(images.length)}</div>
      </div>
    )
  }

  // === V1: 에디토리얼 (기존) ===
  if (v === 1) {
    return (
      <div ref={overlayRef} className="ts-lightbox ts-lb--v1" onContextMenu={preventContext} onClick={onClose}>
        <div className="ts-lb-topbar">
          <span className="ts-lb-topbar-title">Gallery</span>
          <button className="ts-lb-topbar-close" onClick={onClose}>&times;</button>
        </div>
        <div className="ts-lb-image-wrap" onClick={tapNext} {...touchProps}>
          {images[idx] && renderMainImage(images[idx])}
        </div>
        <div className="ts-lb-counter">{pad(idx + 1)} / {pad(images.length)}</div>
        <div className="ts-lb-progress">
          <div className="ts-lb-progress-fill" style={{ width: `${((idx + 1) / images.length) * 100}%` }} />
        </div>
      </div>
    )
  }

  // === V2: 글라스모피즘 ===
  if (v === 2) {
    return (
      <div ref={overlayRef} className="ts-lightbox ts-lb--v2" onContextMenu={preventContext} onClick={onClose}>
        <button className="ts-lb-topbar-close ts-lb-v2-close" onClick={onClose}>&times;</button>
        <div className="ts-lb-image-wrap ts-lb-v2-wrap" onClick={tapNext} {...touchProps}>
          {images[idx] && renderMainImage(images[idx], "ts-lb-v2-img")}
        </div>
        <div className="ts-lb-v2-dots">
          {images.map((_, i) => (
            <span key={i} className={`ts-lb-v2-dot ${i === idx ? 'ts-lb-v2-dot--active' : ''}`} onClick={e => { e.stopPropagation(); if (i !== idx) goTo(i, i > idx ? 'next' : 'prev') }} />
          ))}
        </div>
      </div>
    )
  }

  // === V5: 시네마틱 페이드 ===
  if (v === 5) {
    return (
      <div ref={overlayRef} className="ts-lightbox ts-lb--v5" onContextMenu={preventContext} onClick={onClose}>
        <div className="ts-lb-image-wrap ts-lb-v5-wrap" onClick={tapNext} {...touchProps}>
          {images[idx] && renderMainImage(images[idx], "ts-lb-v5-img")}
        </div>
      </div>
    )
  }

  // === V6: 미니멀 화이트 ===
  if (v === 6) {
    return (
      <div ref={overlayRef} className="ts-lightbox ts-lb--v6" onContextMenu={preventContext} onClick={onClose}>
        <button className="ts-lb-topbar-close ts-lb-v6-close" onClick={onClose}>&times;</button>
        <div className="ts-lb-image-wrap ts-lb-v6-wrap" onClick={e => e.stopPropagation()} {...touchProps}>
          <button className="ts-lb-v6-arrow ts-lb-v6-arrow--prev" onClick={e => { e.stopPropagation(); goPrev() }} aria-label="이전">&#8249;</button>
          {images[idx] && renderMainImage(images[idx])}
          <button className="ts-lb-v6-arrow ts-lb-v6-arrow--next" onClick={e => { e.stopPropagation(); goNext() }} aria-label="다음">&#8250;</button>
        </div>
        <div className="ts-lb-v6-counter">{idx + 1} / {images.length}</div>
      </div>
    )
  }

  // === V7: 매거진 (썸네일 스트립) ===
  if (v === 7) {
    return (
      <div ref={overlayRef} className="ts-lightbox ts-lb--v7" onContextMenu={preventContext} onClick={onClose}>
        <button className="ts-lb-topbar-close ts-lb-v7-close" onClick={onClose}>&times;</button>
        <div className="ts-lb-image-wrap ts-lb-v7-wrap" onClick={e => e.stopPropagation()} {...touchProps}>
          <button className="ts-lb-v7-arrow ts-lb-v7-arrow--prev" onClick={e => { e.stopPropagation(); goPrev() }} aria-label="이전">&#8249;</button>
          {images[idx] && renderMainImage(images[idx])}
          <button className="ts-lb-v7-arrow ts-lb-v7-arrow--next" onClick={e => { e.stopPropagation(); goNext() }} aria-label="다음">&#8250;</button>
        </div>
        <div className="ts-lb-v7-thumbs" onClick={e => e.stopPropagation()}>
          {(() => {
            const total = images.length
            const visible: number[] = []
            for (let offset = -2; offset <= 2; offset++) {
              visible.push(((idx + offset) % total + total) % total)
            }
            return visible.map((i) => (
              <div key={i} className={`ts-lb-v7-thumb ${i === idx ? 'ts-lb-v7-thumb--active' : ''}`} onClick={() => { if (i !== idx) goTo(i, i > idx ? 'next' : 'prev') }}>
                <img src={images[i]} alt="" draggable={false} />
              </div>
            ))
          })()}
        </div>
      </div>
    )
  }

  // fallback → V1
  return (
    <div ref={overlayRef} className="ts-lightbox ts-lb--v1" onContextMenu={preventContext} onClick={onClose}>
      <div className="ts-lb-topbar">
        <span className="ts-lb-topbar-title">Gallery</span>
        <button className="ts-lb-topbar-close" onClick={onClose}>&times;</button>
      </div>
      <div className="ts-lb-image-wrap" onClick={tapNext} {...touchProps}>
        {images[idx] && renderMainImage(images[idx])}
      </div>
      <div className="ts-lb-counter">{pad(idx + 1)} / {pad(images.length)}</div>
      <div className="ts-lb-progress">
        <div className="ts-lb-progress-fill" style={{ width: `${((idx + 1) / images.length) * 100}%` }} />
      </div>
    </div>
  )
}

/**
 * 섹션 사이 구분선 · 6 variants
 * 0=none, 1=line, 2=dots, 3=dashed, 4=double, 5=ornament
 */
function Divider({ variant }: { variant: number }) {
  switch (variant) {
    case 0:
      return null
    case 2:
      return (
        <div className="ts-divider--v2" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      )
    case 3:
      return <div className="ts-divider--v3" aria-hidden="true" />
    case 4:
      return <div className="ts-divider--v4" aria-hidden="true" />
    case 5:
      return (
        <div className="ts-divider--v5" aria-hidden="true">
          <i />
        </div>
      )
    case 1:
    default:
      return <div className="ts-divider--v1" aria-hidden="true" />
  }
}
