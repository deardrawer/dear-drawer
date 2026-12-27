'use client'

import { useState, useRef, useEffect } from 'react'
import ThankYouPage, { type ThankYouFontStyle } from '@/components/thank-you/ThankYouPage'
import type { ThankYouData } from '@/components/thank-you/types'
import type { Invitation } from '@/types/invitation'
import { isThankYouDoc } from '@/lib/thank-you/schema'
import ThankYouDocClient from '@/components/thank-you/ThankYouDocClient'
import GuestShareFab from './GuestShareFab'

interface InvitationClientThankYouProps {
  invitation: Invitation
  content: Record<string, unknown> | null
  isPaid: boolean
  isPreview?: boolean
  isSample?: boolean
  /** 하객 사진 공유 링크 — 공유가 켜져 있고 받는 기간일 때만 */
  photoShareHref?: string
}

function LegacyThankYou({
  invitation,
  content,
  isPaid,
  isPreview,
  isSample,
}: InvitationClientThankYouProps) {
  const [bgmPlaying, setBgmPlaying] = useState(false)
  const audioRef = useRef<HTMLAudioElement>(null)

  // content JSON -> ThankYouData 파싱
  const thankYouData: ThankYouData | undefined = content ? {
    coupleNames: (content.coupleNames as string) || '',
    date: (content.date as string) || '',
    heroMessage: (content.heroMessage as string) || '',
    heroImage: (content.heroImage as string) || '',
    heroCrop: content.heroCrop as ThankYouData['heroCrop'],
    polaroids: Array.isArray(content.polaroids) ? content.polaroids.map((p: Record<string, unknown>) => ({
      image: (p.image as string) || '',
      caption: (p.caption as string) || '',
      rotation: (p.rotation as number) || 0,
      offsetX: (p.offsetX as number) || 0,
      crop: p.crop as ThankYouData['heroCrop'],
    })) : [],
    closingLines: Array.isArray(content.closingLines) ? content.closingLines as string[] : [],
    photoShare: content.photoShare as ThankYouData['photoShare'],
  } : undefined

  // 폰트 스타일
  const fontStyleValue = (content?.fontStyle as ThankYouFontStyle) || 'classic'

  // 메인컬러 + 실링 (하위호환: colorTheme → accentColor)
  let accentColorValue = (content?.accentColor as string) || ''
  if (!accentColorValue && content?.colorTheme) {
    const legacyMap: Record<string, string> = {
      burgundy: '#B89878', navy: '#8898A8', sage: '#98907E',
      dustyRose: '#A898A8', emerald: '#B8B0A5', slateBlue: '#B5A590',
    }
    accentColorValue = legacyMap[content.colorTheme as string] || '#B89878'
  }
  if (!accentColorValue) accentColorValue = '#B89878'
  const sealColorValue = (content?.sealColor as string) || '#722F37'

  // BGM 설정
  const bgmConfig = content?.bgm as { enabled?: boolean; url?: string; autoplay?: boolean } | undefined
  const bgmEnabled = bgmConfig?.enabled ?? false
  const bgmUrl = bgmConfig?.url || ''
  const bgmAutoplay = bgmConfig?.autoplay ?? false

  // 자동 재생 — iOS Safari는 click/touchend만 "사용자 제스처"로 인정
  useEffect(() => {
    if (!bgmEnabled || !bgmUrl || !bgmAutoplay || !audioRef.current) return

    let resolved = false
    const playBgm = () => {
      if (resolved) return
      audioRef.current?.play().then(() => {
        resolved = true
        setBgmPlaying(true)
        cleanup()
      }).catch(() => {
        // 자동 재생 실패 — 다음 인터랙션에서 재시도
      })
    }

    const handleInteraction = () => playBgm()

    const cleanup = () => {
      document.removeEventListener('click', handleInteraction)
      document.removeEventListener('touchend', handleInteraction)
      document.removeEventListener('scroll', handleInteraction)
    }

    // iOS: click, touchend가 가장 안정적인 user gesture
    document.addEventListener('click', handleInteraction)
    document.addEventListener('touchend', handleInteraction)
    document.addEventListener('scroll', handleInteraction)
    // 즉시 시도 (데스크톱에서는 성공할 수 있음)
    playBgm()

    return cleanup
  }, [bgmEnabled, bgmUrl, bgmAutoplay])

  const toggleBgm = () => {
    if (!audioRef.current) return
    if (bgmPlaying) {
      audioRef.current.pause()
      setBgmPlaying(false)
    } else {
      audioRef.current.play().then(() => setBgmPlaying(true)).catch(() => {})
    }
  }

  return (
    <div className="relative">
      <ThankYouPage data={thankYouData} fontStyle={fontStyleValue} accentColor={accentColorValue} sealColor={sealColorValue} />

      {/* BGM 토글 버튼 */}
      {bgmEnabled && bgmUrl && (
        <>
          <audio ref={audioRef} src={bgmUrl} loop preload="none" />
          <button
            onClick={toggleBgm}
            className="fixed top-4 right-4 z-50 w-10 h-10 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center hover:bg-black/50 transition-colors"
            aria-label={bgmPlaying ? '음악 끄기' : '음악 켜기'}
          >
            {bgmPlaying ? (
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M9 9v6m-3-3h.01M12 12h.01" />
              </svg>
            ) : (
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
              </svg>
            )}
          </button>
        </>
      )}

      {/* 미리보기/무료 워터마크 */}
      {isPreview && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-black/60 backdrop-blur-sm rounded-full">
          <p className="text-xs text-white/80">미리보기 모드</p>
        </div>
      )}
      {!isPaid && !isPreview && !isSample && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '10px 16px', backgroundColor: 'rgba(0,0,0,0.9)' }}>
          <span style={{ color: 'rgba(255,255,255,0.95)', fontSize: '13px', fontWeight: 500 }}>결제 후 워터마크가 제거됩니다</span>
        </div>
      )}
    </div>
  )
}

// 새 감사장(schema 'thankyou/1' — 디자인 선택형)은 디자인 화면으로, 그 외는 기존 감사장 화면
// 하객 사진 공유: 새 감사장은 기존 감사장 팝업, 기존 감사장은 예전처럼 떠 있는 버튼
export default function InvitationClientThankYou(props: InvitationClientThankYouProps) {
  if (isThankYouDoc(props.content)) {
    return <ThankYouDocClient content={props.content} isPaid={props.isPaid} isPreview={props.isPreview} isSample={props.isSample} photoShareHref={props.photoShareHref} />
  }
  return (
    <>
      <LegacyThankYou {...props} />
      {props.photoShareHref && <GuestShareFab href={props.photoShareHref} />}
    </>
  )
}
