'use client'
// 하객 화면 — 새 감사장(디자인 선택형). 워터마크 · 미리보기 표시는 기존 감사장과 같은 방식(is_paid)
// 하객 사진 공유: 감사장을 끝까지 본 뒤(스크롤 끝 · 프레임 디자인은 마지막 장면) 기존 감사장 팝업이 한 번 뜸
import { useEffect, useState } from 'react'
import { parseDoc, type ThankYouDoc } from '@/lib/thank-you/schema'
import { getDesignSpec } from './designs/registry'
import { thankYouFont } from '@/lib/thank-you/fonts'
import ThankYouDocView from './ThankYouDocView'
import PhotoSharePopup, { PhotoShareButton, photoShareLook } from './PhotoSharePopup'

export default function ThankYouDocClient({ content, isPaid, isPreview, isSample, photoShareHref, photoSharePopup = true }: {
  content: ThankYouDoc
  isPaid: boolean
  isPreview?: boolean
  isSample?: boolean
  photoShareHref?: string
  photoSharePopup?: boolean   // false = 팝업 없이 처음부터 버튼만 (팝업 끄기)
}) {
  const doc = parseDoc(content)
  const st = { ...getDesignSpec(doc.design).defaults(doc.common), ...(doc.designs[doc.design] || {}) } as Record<string, unknown>
  const look = photoShareLook(doc.design, st)
  const [popup, setPopup] = useState<'wait' | 'open' | 'closed'>('wait')
  const [letterSeen, setLetterSeen] = useState(false)
  // 편지지가 보이기 시작하는 지점 — ALBUM 은 마지막 감사 카드(스크롤 70%), SLEEVE 는 첫 화면을 지나 편지지를 뽑기 시작할 때
  const letterAt = doc.design === 'album' ? 0.7 : 0.08

  useEffect(() => {
    if (!photoShareHref) return
    // 팝업을 껐거나 이번 방문에 이미 닫았으면 팝업은 다시 띄우지 않음 (버튼은 편지지에서 그대로)
    let popupOn = photoSharePopup
    try { if (sessionStorage.getItem(`photoShare_dismissed_${location.pathname}`)) popupOn = false } catch { /* 저장소 사용 불가 */ }
    let timer: ReturnType<typeof setTimeout> | null = null
    // 다 읽은 뒤 숨 돌릴 틈 — 스크롤 디자인(ALBUM · SLEEVE)은 끝에 닿고 2.5초, 프레임 디자인(LETTER 뒷면 · HEART 펼침)은 인사를 읽을 4초
    const reach = (ms: number) => { if (popupOn && !timer) timer = setTimeout(() => setPopup(p => (p === 'wait' ? 'open' : p)), ms) }
    // 스크롤 디자인 — 편지지가 보이기 시작하면 버튼, 끝에 닿으면 팝업 (내부 스크롤 칸까지 잡도록 capture)
    const onScroll = (e: Event) => {
      const t = e.target as Document | HTMLElement
      const el = t instanceof HTMLElement ? t : document.scrollingElement || document.documentElement
      const range = el.scrollHeight - el.clientHeight
      if (range <= 200) return
      if (el.scrollTop >= range * letterAt) setLetterSeen(true)
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 40) { setLetterSeen(true); reach(2500) }
    }
    // 프레임 디자인(LETTER · HEART) — 편지지가 보이면 'letter', 마지막 장면이면 'end' 를 알려 옴
    const onMsg = (e: MessageEvent) => {
      const ty = (e.data as { ty?: string } | null)?.ty
      if (ty === 'letter') setLetterSeen(true)
      if (ty === 'end') { setLetterSeen(true); reach(4000) }
    }
    window.addEventListener('scroll', onScroll, { capture: true, passive: true })
    window.addEventListener('message', onMsg)
    return () => { window.removeEventListener('scroll', onScroll, { capture: true } as EventListenerOptions); window.removeEventListener('message', onMsg); if (timer) clearTimeout(timer) }
  }, [photoShareHref, photoSharePopup, letterAt])
  const close = () => { setPopup('closed'); try { sessionStorage.setItem(`photoShare_dismissed_${location.pathname}`, '1') } catch { /* 무시 */ } }

  return (
    <div className="relative">
      <ThankYouDocView doc={doc} zoomable shareHref={['album', 'letter'].includes(doc.design) ? photoShareHref : undefined} />   {/* 편지 끝에 버튼을 둔 디자인 */}
      {photoShareHref && popup === 'open' && <PhotoSharePopup href={photoShareHref} message={doc.meta.photoShareMessage as string | undefined} accent={look.accent} fontFamily={look.fontId ? thankYouFont(look.fontId).fontFamily : undefined} onClose={close} />}
      {photoShareHref && letterSeen && !['album', 'letter'].includes(doc.design) && <PhotoShareButton href={photoShareHref} accent={look.accent} />}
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
