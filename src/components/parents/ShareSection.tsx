'use client'
import { kakaoShareButtons } from '@/lib/kakaoShareButtons'

import { useSectionHighlight } from './SectionHighlightContext'
import { C_TXT_BODY, C_TXT, C_KSERIF, C_SERIF, C_TXT_SUB, cCaption, cDim, cPill, cStagger, DEFAULT_SHARE_CAPTION, pillFont, pillSize } from './cStyle'

interface ShareSectionProps {
  onKakaoShare?: () => void
  onSmsShare?: () => void
  onCopyLink?: () => void
  shareTitle?: string
  shareDescription?: string
  thumbnailUrl?: string
  kakaoThumbnailRatio?: '3:4' | '1:1' | '3:2'
  signature?: React.ReactNode   // C안 맺음말 아래 보내는 분 (선택)
  showCaption?: boolean         // 참석 여부 섹션이 없을 때 작은 안내 문구 표시
  caption?: string              // 작은 안내 문구 — undefined 면 기본, '' 면 숨김
  invitationId?: string         // 카톡 카드 '위치보기' 버튼용
  hasVenue?: boolean            // 예식장 주소가 있을 때만 '위치보기'
  showButtons?: boolean         // 공유 버튼(+ 안내 문구) — 꺼도 with love · 서명 · dear drawer 는 남김
}

export default function ShareSection({
  onKakaoShare,
  onCopyLink,
  shareTitle,
  shareDescription,
  thumbnailUrl,
  kakaoThumbnailRatio,
  signature,
  showCaption = false,
  caption,
  showButtons = true,
  invitationId,
  hasVenue = false,
}: ShareSectionProps) {
  const captionText = caption === undefined ? DEFAULT_SHARE_CAPTION : caption.trim()
  const capOn = showButtons && showCaption && !!captionText
  const { ref, isActive, hasAppeared } = useSectionHighlight('share')

  const handleCopyLink = () => {
    if (onCopyLink) {
      onCopyLink()
    } else {
      navigator.clipboard.writeText(window.location.href)
      alert('링크가 복사되었습니다.')
    }
  }

  const handleKakaoShare = () => {
    if (onKakaoShare) {
      onKakaoShare()
    } else {
      const kakaoWindow = window as typeof window & {
        Kakao?: {
          isInitialized?: () => boolean
          init?: (key: string) => void
          Share?: { sendDefault: (config: object) => void }
        }
      }

      if (typeof window !== 'undefined' && kakaoWindow.Kakao) {
        try {
          if (!kakaoWindow.Kakao.isInitialized?.()) {
            const kakaoKey = process.env.NEXT_PUBLIC_KAKAO_JS_KEY || '0890847927f3189d845391481ead8ecc'
            kakaoWindow.Kakao.init?.(kakaoKey)
          }

          if (kakaoWindow.Kakao.Share?.sendDefault) {
            let imageUrl = 'https://invite.deardrawer.com/og-image.png'
            if (thumbnailUrl) {
              if (thumbnailUrl.startsWith('https://')) {
                imageUrl = thumbnailUrl
              } else if (thumbnailUrl.startsWith('/')) {
                imageUrl = `https://invite.deardrawer.com${thumbnailUrl}`
              }
            }

            const kakaoRatioSizes: Record<string, { w: number; h: number }> = { '3:4': { w: 900, h: 1200 }, '1:1': { w: 800, h: 800 }, '3:2': { w: 1200, h: 800 } }
            const kakaoImgSize = kakaoRatioSizes[kakaoThumbnailRatio || '1:1']

            kakaoWindow.Kakao.Share.sendDefault({
              objectType: 'feed',
              content: {
                title: shareTitle || '결혼식에 초대합니다',
                description: shareDescription || '소중한 분들을 결혼식에 초대합니다.',
                imageUrl,
                imageWidth: kakaoImgSize.w,
                imageHeight: kakaoImgSize.h,
                link: {
                  mobileWebUrl: window.location.href,
                  webUrl: window.location.href,
                },
              },
              // 청첩장 보기 + 위치보기 (예식장 주소가 있을 때)
              buttons: kakaoShareButtons(window.location.href, invitationId, { hasVenue }),
            })
          } else {
            navigator.clipboard.writeText(window.location.href)
            alert('카카오톡 공유 준비 중입니다. 링크가 복사되었습니다.')
          }
        } catch (error) {
          console.error('Kakao share error:', error)
          navigator.clipboard.writeText(window.location.href)
          alert('카카오톡 공유에 실패했습니다. 링크가 복사되었습니다.')
        }
      } else {
        navigator.clipboard.writeText(window.location.href)
        alert('카카오톡 공유를 사용할 수 없습니다. 링크가 복사되었습니다.')
      }
    }
  }

  return (
    <section
      ref={ref as React.RefObject<HTMLDivElement>}
      // 높이는 내용만큼 — 맨 끝 참석 여부 창이 올라오는 자리는 RsvpModal 이 창 높이만큼 따로 둠 (2026-12-20)
      style={{ backgroundColor: 'transparent', padding: showCaption ? '72px 28px 110px' : '0 28px 110px', ...cDim(isActive) }}
    >
      {capOn && (
        <p style={{ ...cCaption, textAlign: 'center', marginBottom: 20, ...cStagger(hasAppeared, 0) }}>{captionText}</p>
      )}
      {showButtons && <div style={{ display: 'flex', justifyContent: 'center', gap: 8, ...cStagger(hasAppeared, 0.2) }}>
        {/* 같은 크기의 작은 버튼 두 개를 가운데에 (꽉 찬 너비는 너무 커 보임) — 큰 글씨에서는 버튼 글자 · 높이만 덜 커지게 */}
        <button type="button" onClick={handleKakaoShare} style={{ ...cPill(false, 48), flex: 'none', width: pillSize(130), padding: 0, fontSize: pillFont(13.5), height: pillSize(42) }}>
          카카오톡 공유
        </button>
        <button type="button" onClick={handleCopyLink} style={{ ...cPill(false, 48), flex: 'none', width: pillSize(130), padding: 0, fontSize: pillFont(13.5), height: pillSize(42) }}>
          링크 복사
        </button>
      </div>}

      <div style={{ textAlign: 'center', marginTop: showButtons ? 64 : 0, ...cStagger(hasAppeared, 0.4) }}>
        <div style={{ fontFamily: C_SERIF, fontStyle: 'italic', fontSize: 22, color: C_TXT }}>with love</div>
        {signature && (
          <div style={{ fontFamily: C_KSERIF, fontSize: 15, marginTop: 8, color: C_TXT_BODY }}>{signature}</div>
        )}
        <div style={{ fontSize: 11, letterSpacing: '0.12em', color: C_TXT_SUB, marginTop: 40, opacity: 0.7 }}>dear drawer</div>
      </div>
    </section>
  )
}
