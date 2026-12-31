'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useSectionHighlight } from './SectionHighlightContext'
import CroppedImageDiv from '@/components/ui/CroppedImageDiv'
import FrameGallery from './FrameGallery'
import { C_FIELD, C_POINT, C_SERIF, C_TXT_SUB, C_BODY_FONT, DEFAULT_TIMELINE_TITLE, DEFAULT_TIMELINE_CAPTION, DEFAULT_ALBUM_TITLE, DEFAULT_ALBUM_CAPTION, cCaption, cStagger, cTitle } from './cStyle'

interface TimelineItem {
  year: string
  description: string
  imageUrl: string
  image?: {
    url: string
    cropX: number
    cropY: number
    cropWidth: number
    cropHeight: number
  }
}

interface TimelineSectionProps {
  items?: TimelineItem[]
  title?: string  // 타임라인 제목 — undefined 면 기본 문구, '' 면 안 보임
  caption?: string  // 제목 위 작은 문구 — 같은 규칙
  layout?: 'list' | 'frame'  // 기본(사진 + 글 목록) / 액자(가로 폴라로이드, 스크롤하면 한 장씩)
  ribbon?: boolean  // 액자 아래 리본 (기본 켬)
  auto?: boolean  // 앨범 자동 넘김 (기본 끔 = 스크롤로 넘김)
}

/** 항목 하나 — 기존 FamilyTimeline과 같은 등장 · 활성 강조 · 사진 확대 움직임 */
function TimelineRow({
  item,
  index,
  isItemActive,
  onVisibilityChange,
  sectionAppeared,
}: {
  item: TimelineItem
  index: number
  isItemActive: boolean
  onVisibilityChange: (index: number, ratio: number) => void
  sectionAppeared: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [hasAppeared, setHasAppeared] = useState(false)
  const [isPressed, setIsPressed] = useState(false)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasAppeared) setHasAppeared(true)
        onVisibilityChange(index, entry.intersectionRatio)
      },
      { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], rootMargin: '-20% 0px -20% 0px' }
    )
    if (ref.current) observer.observe(ref.current)
    return () => observer.disconnect()
  }, [index, onVisibilityChange, hasAppeared])

  const showItem = sectionAppeared && hasAppeared
  const imageUrl = item.image?.url || item.imageUrl
  const hasCropData = !!item.image && (item.image.cropWidth < 1 || item.image.cropHeight < 1)

  return (
    <div
      ref={ref}
      style={{
        // 사진 · 글을 조금 좁게 가운데로 (액자 모양과 같은 느낌)
        width: '86%', margin: '0 auto',
        opacity: showItem ? (isItemActive ? 1 : 0.3) : 0,
        transform: showItem ? 'translateY(0)' : 'translateY(28px)',
        filter: showItem ? (isItemActive ? 'blur(0px) grayscale(0%)' : 'blur(0px) grayscale(30%)') : 'blur(6px) grayscale(0%)',
        transition: 'opacity 0.7s cubic-bezier(0.22, 1, 0.36, 1), transform 0.9s cubic-bezier(0.22, 1, 0.36, 1), filter 0.7s cubic-bezier(0.22, 1, 0.36, 1)',
        transitionDelay: !hasAppeared && showItem ? `${0.15 * index}s` : '0s',
      }}
    >
      <div
        style={{
          width: '100%', aspectRatio: '4 / 3', borderRadius: 4, overflow: 'hidden', backgroundColor: C_FIELD,
          transform: isPressed ? 'scale(0.97)' : (isItemActive ? 'scale(1)' : 'scale(0.96)'),
          transition: 'transform 0.5s',
        }}
        onPointerDown={() => setIsPressed(true)}
        onPointerUp={() => setIsPressed(false)}
        onPointerLeave={() => setIsPressed(false)}
      >
        {/* 지금 보고 있는 사진은 아주 천천히 다가옴 */}
        <div className="w-full h-full" style={{ transform: isItemActive ? 'scale(1.05)' : 'scale(1)', transition: 'transform 3.5s cubic-bezier(0.22, 1, 0.36, 1)' }}>
          {hasCropData && item.image ? (
            <CroppedImageDiv
              src={item.image.url}
              crop={{ cropX: item.image.cropX, cropY: item.image.cropY, cropWidth: item.image.cropWidth, cropHeight: item.image.cropHeight }}
              className="w-full h-full"
            />
          ) : imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageUrl}
              alt={item.description}
              style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 30%' }}
            />
          ) : null}
        </div>
      </div>
      {(item.year || item.description) && (
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 14 }}>
          {item.year && (
            <span style={{ fontFamily: C_SERIF, fontSize: 30, lineHeight: 1, color: C_POINT, flexShrink: 0 }}>{item.year}</span>
          )}
          {item.description && (
            <span style={{ fontFamily: C_BODY_FONT, fontSize: 14.5, lineHeight: 1.6, color: C_TXT_SUB, wordBreak: 'keep-all', whiteSpace: 'pre-line' }}>{item.description}</span>
          )}
        </div>
      )}
    </div>
  )
}

export default function TimelineSection({
  items = [
    { year: '1992', description: '저희가 결혼하던 날', imageUrl: '/samples/parents/timeline/story1.jpg' },
    { year: '1998', description: '서연이 5살 생일에 강원도 여행간 날', imageUrl: '/samples/parents/timeline/story2.jpeg' },
    { year: '2018', description: '대학 졸업하던 날', imageUrl: '/samples/parents/timeline/story3.jpeg' },
    { year: '2025', description: '평생의 반쪽을 만나다', imageUrl: '/samples/parents/timeline/story4.jpg' },
  ],
  title,
  caption,
  layout = 'list',
  ribbon = true,
  auto = false,
}: TimelineSectionProps) {
  // 한 번도 안 건드린 청첩장(undefined)은 기존처럼 기본 문구, 직접 지운 경우('')는 숨김
  // 기본 문구는 모양마다 — 앨범: '소중히 간직해 온 / 우리 가족의 작은 앨범', 기본: '우리 가족의 시간 / 저희 가족이 걸어온 날들'
  const album = layout === 'frame'
  const captionText = caption === undefined ? (album ? DEFAULT_ALBUM_CAPTION : DEFAULT_TIMELINE_CAPTION) : caption.trim()
  const titleText = title === undefined ? (album ? DEFAULT_ALBUM_TITLE : DEFAULT_TIMELINE_TITLE) : title.trim()
  const { ref, hasAppeared } = useSectionHighlight('timeline')

  // 제목 등장 (기존과 같이 제목이 절반 이상 보일 때)
  const titleRef = useRef<HTMLParagraphElement>(null)
  const [isTitleVisible, setIsTitleVisible] = useState(false)
  // 앨범 ↔ 기본을 바꾸면 제목 자리가 새로 생기므로 다시 지켜봄 (처음 한 번만 보면 앨범으로 열었다 기본으로 바꿨을 때 제목이 안 보임)
  const hasFramePhotos = items.some((it) => !!(it.image?.url || it.imageUrl))
  const showsList = !(layout === 'frame' && hasFramePhotos)
  useEffect(() => {
    if (!showsList) return
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setIsTitleVisible(true) }, { threshold: 0.5 })
    if (titleRef.current) observer.observe(titleRef.current)
    return () => observer.disconnect()
  }, [showsList])
  const titleAppeared = hasAppeared && isTitleVisible

  // 가장 많이 보이는 항목을 활성으로
  const [activeIndex, setActiveIndex] = useState(0)
  const visibilityRatios = useRef<Map<number, number>>(new Map())
  const handleVisibilityChange = useCallback((index: number, ratio: number) => {
    visibilityRatios.current.set(index, ratio)
    let maxRatio = 0
    let maxIndex = 0
    visibilityRatios.current.forEach((r, i) => { if (r > maxRatio) { maxRatio = r; maxIndex = i } })
    if (maxRatio > 0) setActiveIndex(maxIndex)
  }, [])

  // 액자 모양 — 사진이 있는 스토리만, 가로 폴라로이드 안에서 한 장씩 (연도 · 설명은 액자 아래)
  const framePhotos = items
    .map((it, i) => {
      const url = it.image?.url || it.imageUrl
      return url ? { id: i, url, cropX: it.image?.cropX, cropY: it.image?.cropY, cropWidth: it.image?.cropWidth, cropHeight: it.image?.cropHeight, year: it.year, text: it.description } : null
    })
    .filter((x): x is NonNullable<typeof x> => !!x)
  if (layout === 'frame' && framePhotos.length > 0) {
    return (
      <section ref={ref as React.RefObject<HTMLDivElement>} style={{ backgroundColor: 'transparent', padding: '24px 0' }}>
        <FrameGallery
          photos={framePhotos}
          realFrame
          ribbon={ribbon}
          auto={auto}
          frameWidth="72%"
          maxWidth={310}
          heading={(captionText || titleText) ? (
            <div style={{ padding: '0 28px', textAlign: 'center' }}>
              {captionText && <p style={{ ...cCaption, margin: 0 }}>{captionText}</p>}
              {titleText && <h2 style={{ ...cTitle(21, 10), whiteSpace: 'pre-line' }}>{titleText}</h2>}
            </div>
          ) : <span />}
        />
      </section>
    )
  }

  return (
    <section
      ref={ref as React.RefObject<HTMLDivElement>}
      style={{ backgroundColor: 'transparent', padding: '72px 28px 80px' }}
    >
      {/* 제목 등장 감지용 — 두 문구를 다 지워도 남겨 둠 · 사진과 왼쪽 줄을 맞춤 */}
      <div ref={titleRef} style={{ width: '86%', margin: '0 auto' }}>
        {captionText && <p style={{ ...cCaption, ...cStagger(titleAppeared, 0) }}>{captionText}</p>}
        {titleText && <h2 style={{ ...cTitle(23, 12), whiteSpace: 'pre-line', ...cStagger(titleAppeared, 0.15) }}>{titleText}</h2>}
      </div>

      <div style={{ marginTop: captionText || titleText ? 36 : 0, display: 'flex', flexDirection: 'column', gap: 34 }}>
        {items.map((item, index) => (
          <TimelineRow
            key={`${item.year}-${index}`}
            item={item}
            index={index}
            isItemActive={index === activeIndex}
            onVisibilityChange={handleVisibilityChange}
            sectionAppeared={hasAppeared}
          />
        ))}
      </div>
    </section>
  )
}
