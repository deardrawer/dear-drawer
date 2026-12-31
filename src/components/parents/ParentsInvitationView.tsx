'use client'
import { kakaoShareButtons } from '@/lib/kakaoShareButtons'

import { preloadOpeningImage, usePrefetchAfter } from '@/lib/imageLoading'
import { useState, useRef, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { SectionHighlightProvider } from './SectionHighlightContext'
import PinchZoomGuard from '@/components/invitation/PinchZoomGuard'
import EnvelopeScreen from './EnvelopeScreen'
import SectionDivider from './SectionDivider'
import GreetingSection from './GreetingSection'
import TimelineSection from './TimelineSection'
import MainPhotoSection from './MainPhotoSection'
import DateSection from './DateSection'
import VenueSection from './VenueSection'
import WeddingInfoSection from './WeddingInfoSection'
import AccountSection from './AccountSection'
import ShareSection from './ShareSection'
import RsvpModal from './RsvpModal'
import { COLOR_THEMES, FONT_STYLES, resolveHeadingFont, type ParentsInvitationContent, type GuestInfo } from './types'
import { ThemeProvider, SectionTint } from './ThemeContext'
import { C_BG, C_INK, C_SANS, C_SUB, cCaption, cTitle, isDarkColor, onPointColor, sectionTone } from './cStyle'
import { buildParentsCover } from './coverInfo'
import DdayPopupOverlay from '@/components/dday/DdayPopupOverlay'
import { resolveKoreanFontFamily } from '@/app/editor/the-simple/fontOptions'
import { normalizeDdayPopup } from '@/lib/ddayPopupNormalize'
import '@/components/dday/dday-popup.css'
import { YouTubeLite } from '@/components/invitation/YouTubeLite'

// 국화 아이콘 (고인 표시 - 꽃 스타일)
const ChrysanthemumIcon = () => (
  <img
    src="/icons/chrysanthemum.svg"
    alt="고인"
    className="inline w-3 h-3 mr-0.5 opacity-70 align-middle"
    style={{ verticalAlign: 'middle', marginTop: '-2px' }}
  />
)

// 한자 고인 표시
const HanjaDeceasedIcon = () => (
  <span className="inline-block mr-0.5 opacity-70" style={{ fontSize: 'inherit' }}>故</span>
)

// 부모님 이름 표시 (고인 시 선택된 스타일로 표시)
const ParentName = ({ name, deceased, displayStyle = 'flower' }: { name: string; deceased?: boolean; displayStyle?: 'hanja' | 'flower' }) => (
  <span>
    {deceased && (displayStyle === 'hanja' ? <HanjaDeceasedIcon /> : <ChrysanthemumIcon />)}
    {name}
  </span>
)

// 글자 크기 타입
type FontSizeLevel = 'normal' | 'large' | 'xlarge'

// 글자 크기 설정 (zoom 사용)
export const FONT_SIZE_CONFIG: Record<FontSizeLevel, { label: string; zoom: number; icon: string }> = {
  normal: { label: '보통', zoom: 1, icon: '가' },
  large: { label: '크게', zoom: 1.12, icon: '가+' },
  xlarge: { label: '아주 크게', zoom: 1.24, icon: '가++' },
}

const FONT_SIZE_ORDER: FontSizeLevel[] = ['normal', 'large', 'xlarge']

interface ParentsInvitationViewProps {
  data: ParentsInvitationContent
  guestInfo?: GuestInfo | null
  isPreview?: boolean
  isPaid?: boolean
  hideInternalFrame?: boolean  // 외부에서 프레임을 제공할 때 내부 프레임 숨김
  invitationId?: string  // RSVP 저장을 위한 청첩장 ID
}


export default function ParentsInvitationView({
  data,
  guestInfo,
  isPreview = false,
  isPaid = true,
  hideInternalFrame = false,
  invitationId,
}: ParentsInvitationViewProps) {
  const [isEnvelopeOpen, setIsEnvelopeOpen] = useState(isPreview)
  const [isPlaying, setIsPlaying] = useState(false)
  // 처음 글자 크기 — 에디터에서 정한 기본값 (하객이 이 청첩장에서 직접 바꾼 적 있으면 그 크기)
  const defaultFontSize: FontSizeLevel = data.defaultFontSize && FONT_SIZE_ORDER.includes(data.defaultFontSize) ? data.defaultFontSize : 'normal'
  const [fontSize, setFontSize] = useState<FontSizeLevel>(defaultFontSize)
  // 에디터 미리보기 — 기본 글자 크기를 바꾸면 바로 반영
  useEffect(() => { if (isPreview) setFontSize(defaultFontSize) }, [isPreview, defaultFontSize])
  const fontSizeKey = `parents-invitation-font-size${invitationId ? `:${invitationId}` : ''}`
  const [showFontSizeToast, setShowFontSizeToast] = useState(false)
  const [fontSizeToastMessage, setFontSizeToastMessage] = useState('')
  const audioRef = useRef<HTMLAudioElement>(null)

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

  // D-Day popup
  const ddayPopup = normalizeDdayPopup(data.ddayPopup)
  const [showDdayPopup, setShowDdayPopup] = useState(false)
  useEffect(() => {
    if (ddayPopup?.enabled) {
      const t = setTimeout(() => setShowDdayPopup(true), 800)
      return () => clearTimeout(t)
    }
  }, [ddayPopup?.enabled])

  // localStorage에서 글자 크기 설정 불러오기 + 첫 방문 안내
  useEffect(() => {
    if (typeof window !== 'undefined' && !isPreview) {
      // 샘플(청첩장 id 없음)은 기억하지 않음 — 볼 때마다 정해 둔 기본 크기로 열림
      const saved = invitationId ? localStorage.getItem(fontSizeKey) : null
      const hasSeenGuide = localStorage.getItem('parents-font-size-guide-seen')

      if (saved && FONT_SIZE_ORDER.includes(saved as FontSizeLevel)) {
        setFontSize(saved as FontSizeLevel)
      }

      // 첫 방문자에게 안내 (봉투 열린 후 2초 뒤)
      if (!hasSeenGuide) {
        const timer = setTimeout(() => {
          setFontSizeToastMessage('좌측 상단 버튼으로 글자 크기를 조절할 수 있어요')
          setShowFontSizeToast(true)
          localStorage.setItem('parents-font-size-guide-seen', 'true')
          setTimeout(() => setShowFontSizeToast(false), 4000)
        }, 2000)
        return () => clearTimeout(timer)
      }
    }
  }, [isPreview, isEnvelopeOpen])

  // 봉투 열리면 BGM 자동재생 (autoplay 설정 시)
  useEffect(() => {
    if (isEnvelopeOpen && data.bgm?.enabled && data.bgm?.autoplay && data.bgm?.url && audioRef.current && !isPlaying) {
      audioRef.current.play()
        .then(() => setIsPlaying(true))
        .catch(() => { /* 브라우저 정책으로 자동재생 차단 가능 */ })
    }
  }, [isEnvelopeOpen]) // eslint-disable-line react-hooks/exhaustive-deps

  // 글자 크기 변경
  const cycleFontSize = () => {
    const currentIndex = FONT_SIZE_ORDER.indexOf(fontSize)
    const nextIndex = (currentIndex + 1) % FONT_SIZE_ORDER.length
    const nextSize = FONT_SIZE_ORDER[nextIndex]
    setFontSize(nextSize)

    if (typeof window !== 'undefined' && invitationId) {  // 샘플은 기억하지 않음
      localStorage.setItem(fontSizeKey, nextSize)
    }

    // 변경 알림 토스트
    setFontSizeToastMessage(`글자 크기: ${FONT_SIZE_CONFIG[nextSize].label}`)
    setShowFontSizeToast(true)
    setTimeout(() => setShowFontSizeToast(false), 1500)
  }

  // 컬러 테마 (커스텀 색상 오버라이드)
  const baseTheme = COLOR_THEMES[data.colorTheme || 'burgundy']
  const theme = {
    ...baseTheme,
    ...(data.customPrimaryColor && { primary: data.customPrimaryColor }),
    ...(data.customAccentColor && { accent: data.customAccentColor }),
    ...(data.customBackgroundColor && { background: data.customBackgroundColor }),
    ...(data.customTextColor && { text: data.customTextColor, textLight: data.customTextColor }),
    tintedBg: !!data.tintedBg,
    cardText: data.cardTextColor || baseTheme.text,
    cardTextLight: data.cardTextColor || baseTheme.textLight,
  }

  // C안: 배경은 항상 흰색, 포인트는 고객이 메인 컬러를 직접 고른 경우에만
  const point = data.customPrimaryColor || C_INK  // 고객이 고른 색 그대로
  const pointOnDark = data.customPrimaryColor && !isDarkColor(data.customPrimaryColor) ? data.customPrimaryColor : '#FFFFFF'


  // 섹션 배경 (C안): 기본 배경 + 틴티드 배경, 고객이 고른 섹션만 틴티드
  //   예전 tintedBg / tintOffSections 값은 사용하지 않음 (기존 청첩장은 C안 흰 바탕 그대로)
  const baseBg = data.sectionBaseColor || C_BG
  const tintBg = data.sectionTintColor || (data.customPrimaryColor ? `color-mix(in srgb, ${point} 7%, #FFFFFF)` : '#F4F4F5')
  const tintedSections = data.tintedSections || []
  const secTinted = (k: string) => tintedSections.includes(k)

  // 폰트 스타일
  const fontStyle = FONT_STYLES[data.fontStyle || 'elegant']

  // 게스트 정보 처리
  // 기본 인사 — 비워 두면(게스트 정보도 없으면) 받는 분 줄을 표시하지 않음 (2026-12-20)
  const defaultGreetingText = (data.envelope.defaultGreeting ?? '소중한 분께').trim()
  const recipientName = guestInfo?.name || defaultGreetingText.replace(/님께$|께$|님$|에게$/, '') || (guestInfo ? '소중한 분' : '')
  const recipientTitle = guestInfo?.honorific || defaultGreetingText.match(/님께$|께$|님$|에게$/)?.[0] || (guestInfo || defaultGreetingText ? '께' : '')

  // 부모님 서명 생성 (이름만, 호칭 없음, 비어있으면 빈 문자열)
  const senderNames = [data.sender.fatherName, data.sender.motherName]
    .map(n => (n || '').trim())
    .filter(Boolean)

  // 자녀 이름 (sender side에 따라) - 인사말에는 이름만 사용
  const childFirstName = data.sender.side === 'groom' ? data.groom.firstName : data.bride.firstName

  // ── C안 첫 화면용 문구 (기존 데이터로만 구성, 영문 이름은 입력값 우선) ──
  const { coverNames, childLine, dateVenueLine, groomEn, brideEn, textDateLine, textVenueLine, fromNames } = buildParentsCover(data)

  // 고인 표시 스타일
  const deceasedStyle = data.deceasedDisplayStyle || 'flower'

  // sender 고인 표시 포함 서명 (JSX)
  const hasSenderDeceased = data.sender.fatherDeceased || data.sender.motherDeceased
  const senderSignatureNode = senderNames.length > 0 ? (
    <>
      {[
        { name: (data.sender.fatherName || '').trim(), deceased: data.sender.fatherDeceased },
        { name: (data.sender.motherName || '').trim(), deceased: data.sender.motherDeceased },
      ]
        .filter(p => p.name)
        .map((p, i, arr) => (
          <span key={i}>
            {i > 0 && ' · '}
            <ParentName name={p.name} deceased={p.deceased} displayStyle={deceasedStyle} />
          </span>
        ))}
      {' 올림'}
    </>
  ) : null
  // 고인 없으면 단순 문자열, 있으면 JSX
  const senderSignature = hasSenderDeceased ? senderSignatureNode : (senderNames.length > 0 ? `${senderNames.join(' · ')} 올림` : '')

  // 갤러리 사진 (크롭 데이터 포함 + 빈 URL 필터링 강화)
  const photos = data.gallery.images.length > 0
    ? data.gallery.images
        .filter(img => {
          const url = typeof img === 'string' ? img : img.url
          return url && url.trim() !== ''
        })
        .map((img, i) => ({
          id: i + 1,
          url: typeof img === 'string' ? img : img.url,
          cropX: typeof img === 'string' ? 0 : img.cropX,
          cropY: typeof img === 'string' ? 0 : img.cropY,
          cropWidth: typeof img === 'string' ? 1 : img.cropWidth,
          cropHeight: typeof img === 'string' ? 1 : img.cropHeight,
          wide: typeof img === 'string' ? undefined : img.wide,
        }))
    : [
        { id: 1, url: '/samples/parents/1.png' },
        { id: 2, url: '/samples/parents/2.png' },
        { id: 3, url: '/samples/parents/3.png' },
        { id: 4, url: '/samples/parents/4.png' },
        { id: 5, url: '/samples/parents/5.png' },
        { id: 6, url: '/samples/parents/6.png' },
      ]

  // 계좌 정보
  const sideLabel = data.sender.side === 'bride' ? '신부' : '신랑'
  const slotLabels = [sideLabel, '아버지', '어머니']
  const accounts = data.accounts?.list
    ?.map((acc, index) => ({
      label: slotLabels[index] || '',
      name: acc.name || '예금주',
      bank: acc.bank || '은행',
      account: acc.accountNumber || '계좌번호',
    }))
    .filter(acc => acc.name !== '예금주' || acc.bank !== '은행' || acc.account !== '계좌번호') || [
    { label: '아버지', name: data.sender.fatherName || '○○○', bank: '국민은행', account: '123-45-6789012' },
    { label: '어머니', name: data.sender.motherName || '○○○', bank: '신한은행', account: '110-456-789012' },
  ]

  // 음악 재생/일시정지
  const toggleMusic = async () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause()
        setIsPlaying(false)
      } else {
        try {
          await audioRef.current.play()
          setIsPlaying(true)
        } catch (error) {
          console.error('Audio play failed:', error)
        }
      }
    }
  }

  // 현재 글자 크기 설정
  const currentFontConfig = FONT_SIZE_CONFIG[fontSize]
  // 본문 글자 크기 버튼 — 화면 위에 고정, 아래로 내리면 숨고 위로 올리면 다시 나타남 (2026-12-20)
  const [fontBarMounted, setFontBarMounted] = useState(false)
  const [fontBarHidden, setFontBarHidden] = useState(false)
  useEffect(() => {
    if (isPreview || !isEnvelopeOpen) return
    setFontBarMounted(true)
    let lastY = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      if (y < 80) setFontBarHidden(false)
      else if (y > lastY + 6) setFontBarHidden(true)
      else if (y < lastY - 6) setFontBarHidden(false)
      if (Math.abs(y - lastY) > 6 || y < 80) lastY = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [isPreview, isEnvelopeOpen])

  // 글자 크기 버튼 — 본문 왼쪽 위 · 편지 화면 왼쪽 위 (편지부터 크게 볼 수 있게 · 2026-12-20)
  const fontSizeButton = (
    <button
      onClick={cycleFontSize}
      className="flex items-center gap-1.5 transition-all active:scale-95"
      style={{
        position: 'absolute',
        top: '20px',
        left: '20px',
        zIndex: 100,
        backgroundColor: 'rgba(255, 255, 255, 0.94)',
        boxShadow: 'inset 0 0 0 1px rgba(31,29,26,0.14), 0 2px 10px rgba(31,29,26,0.08)',  // 내용 위에 떠 있을 때 구분되게
        borderRadius: '999px',
        padding: '8px 14px',
        height: '40px',
      }}
      title={`글자 크기: ${currentFontConfig.label}`}
    >
      <span style={{ color: C_INK, fontSize: '16px', fontWeight: 600 }}>
        가
      </span>
      <span style={{ color: C_SUB, fontSize: '12px', fontWeight: 500 }}>
        {currentFontConfig.label}
      </span>
    </button>
  )


  // 봉투 배경 사진 먼저 받기(우선순위 high) → 다 받으면 대표 사진·갤러리 앞 3장을 뒤에서 미리 받기
  //   본문은 봉투를 연 뒤에야 그려지므로, 봉투를 여는 동안 받아 두면 열자마자 바로 보임
  preloadOpeningImage(data.envelope.backgroundImage)
  usePrefetchAfter(data.envelope.backgroundImage, [data.mainImage?.url, ...photos.slice(0, 3).map((p) => p.url)])
  return (
    <ThemeProvider themeId={data.colorTheme || 'burgundy'} customPrimary={data.customPrimaryColor} customAccent={data.customAccentColor} customBackground={data.customBackgroundColor} customText={data.customTextColor} customCardText={data.cardTextColor} tintedBg={data.tintedBg} tintedColor={data.tintedColor}>
      {/* 핀치 줌 비활성화(페이지) — 스크롤·가로 스와이프는 허용 */}
      <style dangerouslySetInnerHTML={{ __html: 'html, body { touch-action: pan-x pan-y; -webkit-touch-callout: none; } @keyframes parentsMainIn { from { opacity: 0 } to { opacity: 1 } }' }} />
      <PinchZoomGuard />
      {/* 전체 화면 배경색 (max-w-[390px] 바깥 영역 커버) */}
      <div style={{ backgroundColor: baseBg, minHeight: '100vh' }}>
      <div
        className="relative max-w-[390px] mx-auto min-h-screen overflow-x-clip"
        style={{
          ...sectionTone(baseBg),
          ['--parents-title-light' as string]: data.titleColor || C_INK,
          ['--parents-body-light' as string]: data.bodyColor || '#5B554D',
          ['--parents-caption-light' as string]: data.captionColor || (data.customPrimaryColor ? point : C_SUB),
          color: C_INK,
          // C안: 화면 글씨는 Pretendard, 고객이 고른 서체는 본문 단락(--parents-body-font)에만 적용
          fontFamily: C_SANS,
          ['--parents-body-font' as string]: fontStyle.cssVariable,
          ['--parents-heading-font' as string]: resolveHeadingFont(data.headingFont),
          ['--parents-point-light' as string]: point,
          ['--parents-on-point-light' as string]: onPointColor(point),
          // 어두운 섹션 위: 고른 포인트가 어두우면(잘 안 보이면) 흰색으로
          ['--parents-point-dark' as string]: pointOnDark,
          ['--parents-on-point-dark' as string]: onPointColor(pointOnDark),
          WebkitFontSmoothing: 'antialiased',
          wordBreak: 'keep-all',
          // 글자 크기(zoom)는 본문에서만 적용 (봉투는 제외)
          ...(isEnvelopeOpen ? {
            zoom: currentFontConfig.zoom,
            // 앨범(화면 높이에 맞추는 섹션)이 글자 배율만큼 커지지 않게 나눠 쓰는 값
            ['--parents-zoom' as string]: String(currentFontConfig.zoom),
            // Firefox 대응 (zoom 미지원)
            MozTransform: currentFontConfig.zoom !== 1 ? `scale(${currentFontConfig.zoom})` : undefined,
            MozTransformOrigin: currentFontConfig.zoom !== 1 ? 'top center' : undefined,
          } : {}),
        }}
      >
        {/* 봉투 화면 */}
        {!isEnvelopeOpen && (
          <EnvelopeScreen
          recipientName={recipientName}
          recipientTitle={recipientTitle}
          // 편지 숨기기여도 게스트 관리에서 맞춤 메시지를 쓴 하객에게는 편지를 보여 줌
          message={guestInfo?.custom_message ? guestInfo.custom_message.split('\n') : data.envelope.letterHidden ? [] : data.envelope.message}
          signature={senderSignature}
          onOpen={() => setIsEnvelopeOpen(true)}
          isPreview={isPreview}
          themeColor={theme.primary}
          accentColor={theme.accent}
          sealColor={data.sealColor}
          fontClassName={fontStyle.className}
          fontFamily={fontStyle.cssVariable}
          letterTopLeft={!isPreview ? fontSizeButton : undefined}
          letterZoom={currentFontConfig.zoom}
          bodyColor={data.bodyColor}
          backgroundImage={data.envelope.backgroundImage}
          backgroundImageSettings={data.envelope.backgroundImageSettings}
          hintTextColor={data.envelope.hintTextColor}
          textOnly={!!data.envelope.textOnly}
          letterBg={data.envelope.letterBg}
          textDateLine={textDateLine}
          textVenueLine={textVenueLine}
          fromNames={fromNames}
          deceasedStyle={deceasedStyle}
          coverNames={coverNames}
          childLine={childLine}
          dateVenueLine={dateVenueLine}
        />
      )}

      {/* 본문 */}
      {isEnvelopeOpen && (
        <SectionHighlightProvider>
          {/* 프레임 제거됨 */}
          {/* 흐려졌다 나타나기만 (transform 을 남기면 안쪽 fixed 요소 — 참석 여부 창 — 가 화면이 아닌 본문 끝에 붙음) */}
          <main className="relative" style={{ animation: 'parentsMainIn 0.3s ease-out' }}>
            {/* 상단 컨트롤 버튼들 */}
            {!isPreview && (
              <>
                {/* 글자 크기 조절 버튼 + 안내 토스트 — 좌측 상단에 고정 (본문의 움직임 효과 때문에 body 로 꺼냄) */}
                {fontBarMounted && createPortal(
                  <div
                    style={{
                      position: 'fixed', top: 0, left: 0, right: 0, maxWidth: 390, margin: '0 auto', height: 0, zIndex: 100,
                      transform: fontBarHidden ? 'translateY(-76px)' : 'translateY(0)',
                      opacity: fontBarHidden ? 0 : 1,
                      transition: 'transform 0.4s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.3s ease',
                      pointerEvents: fontBarHidden ? 'none' : 'auto',
                    }}
                  >
                    {fontSizeButton}
                    {/* 글자 크기 안내 토스트 */}
                    {showFontSizeToast && (
                      <div
                        className="animate-fade-in"
                        style={{
                          position: 'absolute',
                          top: '70px',
                          left: 0,
                          right: 0,
                          margin: '0 auto',
                          width: 'fit-content',  // 가운데 — fade-in 애니메이션이 transform 을 덮어써서 translateX 대신
                          zIndex: 100,
                          backgroundColor: 'rgba(31, 29, 26, 0.86)',
                          color: '#fff',
                          padding: '10px 16px',
                          borderRadius: '999px',
                          fontSize: '13px',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {fontSizeToastMessage}
                      </div>
                    )}
                  </div>,
                  document.body,
                )}

                {/* 음악 재생 버튼 - 우측 상단 */}
                {data.bgm?.enabled && data.bgm.url && (
                  <>
                    <audio ref={audioRef} loop preload="none">
                      <source src={data.bgm.url} type="audio/mpeg" />
                    </audio>
                    <button
                      onClick={toggleMusic}
                      className="w-10 h-10 rounded-full flex items-center justify-center transition-all"
                      style={{
                        position: 'absolute',
                        top: '20px',
                        right: '20px',
                        zIndex: 100,
                        backgroundColor: 'rgba(255, 255, 255, 0.94)',
                        boxShadow: 'inset 0 0 0 1px rgba(31,29,26,0.14)',
                      }}
                      aria-label={isPlaying ? '음악 끄기' : '음악 켜기'}
                    >
                      {isPlaying ? (
                        <svg className="w-5 h-5" fill={C_INK} viewBox="0 0 24 24">
                          <rect x="6" y="4" width="4" height="16" rx="1" />
                          <rect x="14" y="4" width="4" height="16" rx="1" />
                        </svg>
                      ) : (
                        <svg className="w-5 h-5" fill={C_INK} viewBox="0 0 24 24">
                          <path d="M8 5v14l11-7z" />
                        </svg>
                      )}
                    </button>
                  </>
                )}
              </>
            )}
            <div id="preview-greeting">
              <SectionTint tinted={secTinted('greeting')} tintColor={tintBg} baseBackground={baseBg} tintedText={data.tintedTextColor}>
              <GreetingSection
                title={data.greetingTitle}
                childName={childFirstName || '○○'}
                greeting={data.greeting}
                parentSignature={hasSenderDeceased ? senderSignatureNode : (senderNames.length > 0 ? `${senderNames.join(' · ')} 올림` : '')}
                senderSide={data.sender.side}
              />
              </SectionTint>
            </div>
            {data.timelineEnabled !== false && (!data.timeline || data.timeline.length > 0) && (
              <div id="preview-timeline">
                <SectionDivider />
                <SectionTint tinted={secTinted('timeline')} tintColor={tintBg} baseBackground={baseBg} tintedText={data.tintedTextColor}>
                  <TimelineSection items={data.timeline} title={data.timelineTitle} caption={data.timelineCaption} layout={data.timelineStyle === 'frame' ? 'frame' : 'list'} ribbon={data.timelineRibbon !== false} auto={data.timelineAuto === true} />
                </SectionTint>
              </div>
            )}
            <div id="preview-couple">
              <SectionDivider />
              {(() => {
                // 신랑측: parentsHidden이거나 두 이름 모두 비어있으면 숨김
                const groomFather = (data.groom.fatherName || '').trim()
                const groomMother = (data.groom.motherName || '').trim()
                const groomHidden = data.groom.parentsHidden || (!groomFather && !groomMother)

                // 신부측: parentsHidden이거나 두 이름 모두 비어있으면 숨김
                const brideFather = (data.bride.fatherName || '').trim()
                const brideMother = (data.bride.motherName || '').trim()
                const brideHidden = data.bride.parentsHidden || (!brideFather && !brideMother)

                // 텍스트 버전 (고인 표시 없을 때)
                const groomParentsText = groomHidden
                  ? ''
                  : `${[groomFather, groomMother].filter(Boolean).join(' · ')}의 아들`
                const brideParentsText = brideHidden
                  ? ''
                  : `${[brideFather, brideMother].filter(Boolean).join(' · ')}의 딸`

                // 고인 표시가 있을 때 노드 버전
                const groomHasDeceased = !groomHidden && (data.groom.fatherDeceased || data.groom.motherDeceased)
                const brideHasDeceased = !brideHidden && (data.bride.fatherDeceased || data.bride.motherDeceased)

                const groomParentsNode = groomHasDeceased ? (
                  <>
                    {groomFather && (
                      <ParentName name={groomFather} deceased={data.groom.fatherDeceased} displayStyle={deceasedStyle} />
                    )}
                    {groomFather && groomMother && ' · '}
                    {groomMother && (
                      <ParentName name={groomMother} deceased={data.groom.motherDeceased} displayStyle={deceasedStyle} />
                    )}
                    의 아들
                  </>
                ) : undefined

                const brideParentsNode = brideHasDeceased ? (
                  <>
                    {brideFather && (
                      <ParentName name={brideFather} deceased={data.bride.fatherDeceased} displayStyle={deceasedStyle} />
                    )}
                    {brideFather && brideMother && ' · '}
                    {brideMother && (
                      <ParentName name={brideMother} deceased={data.bride.motherDeceased} displayStyle={deceasedStyle} />
                    )}
                    의 딸
                  </>
                ) : undefined

                return (
                  <SectionTint tinted={secTinted('couple')} tintColor={tintBg} baseBackground={baseBg} tintedText={data.tintedTextColor}>
                  <MainPhotoSection
                    photos={photos}
                    mainImage={data.mainImage}
                    mainImageFrame={data.mainImageFrame}
                    galleryBg={baseBg}
                    part="couple"
                    photoShape={data.mainPhotoShape}
                    coupleHeadline={data.coupleHeadline}
                    groomNameEn={groomEn}
                    brideNameEn={brideEn}
                    groomName={data.coupleShowLastName ? `${(data.groom.lastName || '').trim()}${(data.groom.firstName || '').trim()}` || '지훈' : ((data.groom.firstName || '').trim() || '지훈')}
                    brideName={data.coupleShowLastName ? `${(data.bride.lastName || '').trim()}${(data.bride.firstName || '').trim()}` || '서연' : ((data.bride.firstName || '').trim() || '서연')}
                    groomParents={groomParentsText}
                    brideParents={brideParentsText}
                    isPreview={isPreview}
                    groomParentsNode={groomParentsNode}
                    brideParentsNode={brideParentsNode}
                    zoomEnabled={data.gallery?.zoomEnabled === true}
                  />
                  </SectionTint>
                )
              })()}
            </div>
            {/* 유튜브 영상 */}
            {data.youtube?.enabled && data.youtube?.url && (() => {
              const url = data.youtube.url
              const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|youtube\.com\/live\/)([a-zA-Z0-9_-]+)/)
              const videoId = match?.[1]
              if (!videoId) return null
              return (
                <div id="preview-youtube">
                  <SectionDivider />
                  <SectionTint tinted={secTinted('youtube')} tintColor={tintBg}>
                  <section style={{ padding: '72px 28px 80px' }}>
                    <p style={cCaption}>영상</p>
                    {data.youtube.title && (
                      <h2 style={cTitle(22, 12)}>{data.youtube.title}</h2>
                    )}
                    <div className="w-full aspect-video overflow-hidden" style={{ borderRadius: 4, marginTop: 24, backgroundColor: '#000' }}>
                      <YouTubeLite videoId={videoId} onPlay={handleVideoPlay} onStop={handleVideoStop} />
                    </div>
                  </section>
                  </SectionTint>
                </div>
              )
            })()}
            <div id="preview-wedding">
              {data.wedding.showDate !== false && (
                <>
              <SectionDivider />
              <SectionTint tinted={secTinted('date')} tintColor={tintBg} baseBackground={baseBg} tintedText={data.tintedTextColor}>
              <DateSection
                weddingDate={data.wedding.date || '2027-01-09'}
                weddingTimeDisplay={data.wedding.timeDisplay || ''}
                venueName={data.wedding.showVenue !== false ? data.wedding.venue?.name : undefined}
                venueHall={data.wedding.showVenue !== false ? data.wedding.venue?.hall : undefined}
                dateFormat={data.dateFormat}
              />
              </SectionTint>
                </>
              )}
              {data.wedding.showVenue !== false && (
                <>
              <SectionDivider />
              <div id="preview-venue">
              <SectionTint tinted={secTinted('venue')} tintColor={tintBg} baseBackground={baseBg} tintedText={data.tintedTextColor}>
              <VenueSection
                venue={{
                  name: data.wedding.venue.name || '예식장',
                  hall: data.wedding.venue.hall || '',
                  address: data.wedding.venue.address || '주소를 입력해주세요',
                }}
                directions={{
                  bus: data.wedding.directions?.bus?.enabled ? {
                    lines: data.wedding.directions.bus.lines || '',
                    stop: data.wedding.directions.bus.stop || '',
                  } : undefined,
                  subway: data.wedding.directions?.subway?.enabled ? {
                    line: data.wedding.directions.subway.line || '',
                    station: data.wedding.directions.subway.station || '',
                    exit: data.wedding.directions.subway.exit || '',
                    walk: data.wedding.directions.subway.walk || '',
                    lines: data.wedding.directions.subway.lines,
                  } : undefined,
                  expressBus: data.wedding.directions?.expressBus?.enabled ? {
                    route: data.wedding.directions.expressBus.route || '',
                    stop: data.wedding.directions.expressBus.stop || '',
                    note: data.wedding.directions.expressBus.note || '',
                    stops: data.wedding.directions.expressBus.stops,
                  } : undefined,
                  train: data.wedding.directions?.train?.enabled ? {
                    line: data.wedding.directions.train.line || '',
                    station: data.wedding.directions.train.station || '',
                    note: data.wedding.directions.train.note || '',
                    stations: data.wedding.directions.train.stations,
                  } : undefined,
                  parking: data.wedding.directions?.parking?.enabled ? {
                    capacity: data.wedding.directions.parking.capacity || '',
                    free: data.wedding.directions.parking.free || '',
                    note: data.wedding.directions.parking.note || '',
                  } : undefined,
                  extraInfoEnabled: data.wedding.directions?.extraInfoEnabled,
                  extraInfoText: data.wedding.directions?.extraInfoText,
                }}
              />
              </SectionTint>
              </div>
                </>
              )}
            </div>
            {/* 옵션 2 — 예식 장소 다음에 참석 여부 버튼 (답 안 했으면 맨 끝에서 창이 한 번 더) */}
            {data.rsvpEnabled !== false && data.rsvpGuide === 'venue' && (
              <div id="preview-rsvp">
                <SectionDivider />
                <RsvpModal isPreview={isPreview} invitationId={invitationId} guide="venue" inline rsvpMealOption={data.rsvpMealOption} rsvpShuttleOption={data.rsvpShuttleOption} rsvpAfterPartyOption={data.rsvpAfterPartyOption} rsvpOptionTitles={data.rsvpOptionTitles} rsvpNotice={data.rsvpNotice} rsvpPhoneOption={data.rsvpPhoneOption} rsvpSideDetail={data.rsvpSideDetail} rsvpSideDetailOptions={data.rsvpSideDetailOptions} rsvpMessagePlaceholder={data.rsvpMessagePlaceholder} senderSide={data.sender?.side} rsvpCaption={data.rsvpCaption} rsvpTitle={data.rsvpTitle} />
              </div>
            )}
            {/* 갤러리 — C안: 오시는 길 다음에 사진을 모아 보여줌 */}
            <div id="preview-gallery">
              <SectionTint tinted={secTinted('gallery')} tintColor={tintBg}>
              <MainPhotoSection
                part="gallery"
                photos={photos}
                mainImage={data.mainImage}
                isPreview={isPreview}
                zoomEnabled={data.gallery?.zoomEnabled === true}
              />
              </SectionTint>
            </div>
            {/* 결혼식 안내 - 활성화된 항목이 있을 때만 표시 */}
            {data.weddingInfo?.enabled && (
              data.weddingInfo?.flowerGift?.enabled ||
              data.weddingInfo?.wreath?.enabled ||
              data.weddingInfo?.flowerChild?.enabled ||
              data.weddingInfo?.reception?.enabled ||
              data.weddingInfo?.photoBooth?.enabled ||
              data.weddingInfo?.shuttle?.enabled ||
              data.weddingInfo?.customItems?.some(item => item.enabled && item.title)
            ) && (
              <div id="preview-weddingInfo">
                <SectionDivider />
                <SectionTint tinted={secTinted('weddingInfo')} tintColor={tintBg} baseBackground={baseBg} tintedText={data.tintedTextColor}>
                <WeddingInfoSection
                  enabled={data.weddingInfo?.enabled}
                  flowerGift={data.weddingInfo?.flowerGift}
                  wreath={data.weddingInfo?.wreath}
                  flowerChild={data.weddingInfo?.flowerChild}
                  reception={data.weddingInfo?.reception}
                  photoBooth={data.weddingInfo?.photoBooth}
                  shuttle={data.weddingInfo?.shuttle}
                  customItems={data.weddingInfo?.customItems}
                  itemOrder={data.weddingInfo?.itemOrder}
                />
                </SectionTint>
              </div>
            )}
            {/* 계좌 안내 - 활성화되고 계좌가 있을 때만 표시 */}
            {data.accounts?.enabled !== false && accounts.length > 0 && (
              <div id="preview-accounts">
                <SectionDivider />
                <SectionTint tinted={secTinted('account')} tintColor={tintBg} baseBackground={baseBg} tintedText={data.tintedTextColor}>
                  <AccountSection accounts={accounts} note={data.accountsNote} />
                </SectionTint>
              </div>
            )}
            <div id="preview-share">
            <SectionDivider />
            <SectionTint tinted={secTinted('share')} tintColor={tintBg} baseBackground={baseBg} tintedText={data.tintedTextColor}>
            <ShareSection
              shareTitle={data.meta?.title || `${data.groom?.lastName || ''}${data.groom?.firstName || ''} ❤️ ${data.bride?.lastName || ''}${data.bride?.firstName || ''}의 결혼식`}
              shareDescription={data.meta?.description}
              thumbnailUrl={
                (typeof data.meta?.kakaoThumbnail === 'string' ? data.meta.kakaoThumbnail : (data.meta?.kakaoThumbnail as { url?: string })?.url)
                || data.meta?.ogImage
                || data.gallery?.images?.[0]?.url
                || data.mainImage?.url
              }
              kakaoThumbnailRatio={data.meta?.kakaoThumbnailRatio}
              signature={senderSignature}
              showCaption
              caption={data.shareCaption}
              invitationId={invitationId}
              hasVenue={data.wedding.showVenue !== false && !!(data.wedding.venue?.address || data.wedding.venue?.name)}
              showButtons={data.shareEnabled !== false}
            />
            </SectionTint>
            </div>
            {/* 맨 끝 참석 여부 창 — 떠 있는 버튼 방식이어도, 아직 답하지 않은 하객에게는 맨 끝에서 올라옴 */}
            {data.rsvpEnabled !== false && (
              <RsvpModal isPreview={isPreview} invitationId={invitationId} guide={data.rsvpGuide || 'bottom'} rsvpMealOption={data.rsvpMealOption} rsvpShuttleOption={data.rsvpShuttleOption} rsvpAfterPartyOption={data.rsvpAfterPartyOption} rsvpOptionTitles={data.rsvpOptionTitles} rsvpNotice={data.rsvpNotice} rsvpPhoneOption={data.rsvpPhoneOption} rsvpSideDetail={data.rsvpSideDetail} rsvpSideDetailOptions={data.rsvpSideDetailOptions} rsvpMessagePlaceholder={data.rsvpMessagePlaceholder} senderSide={data.sender?.side} rsvpCaption={data.rsvpCaption} rsvpTitle={data.rsvpTitle} />
            )}
          </main>
        </SectionHighlightProvider>
      )}

      </div>
      </div>
      {showDdayPopup && ddayPopup?.enabled && data.wedding.showDate !== false && (
        <DdayPopupOverlay
          data={ddayPopup}
          weddingDate={data.wedding?.date}
          onDismiss={() => setShowDdayPopup(false)}
          pointColor={point}
          fontFamily={resolveKoreanFontFamily(data.fontStyle)}
        />
      )}
    </ThemeProvider>
  )
}
