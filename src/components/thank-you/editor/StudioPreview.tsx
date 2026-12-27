'use client'
// 에디터 미리보기 — 휴대폰 화면 비율(폭 360 기준)로 그린 뒤 미리보기 칸에 맞게 줄여 보여 줌
// 칸이 낮아도(모바일 분할 화면) 디자인 비율이 찌그러지지 않게 최소 높이 640 을 지킴
import { useEffect, useRef, useState } from 'react'
import ThankYouDocView from '@/components/thank-you/ThankYouDocView'
import { useThankYouDocStore } from '@/store/thankYou/docStore'
import { getDesignSpec } from '@/components/thank-you/designs/registry'
import { useThankYouUiStore } from '@/store/thankYou/uiStore'
import { thankYouFont } from '@/lib/thank-you/fonts'
import PhotoSharePopup, { PhotoShareButton, photoShareLook } from '@/components/thank-you/PhotoSharePopup'

const W = 360, MIN_H = 640

export default function StudioPreview() {
  const doc = useThankYouDocStore(s => s.doc)
  const boxRef = useRef<HTMLDivElement>(null)
  const ref = useRef<HTMLDivElement>(null)
  const [key, setKey] = useState(0)
  const replayable = !!getDesignSpec(doc.design).replayable
  const [fit, setFit] = useState({ s: 1, h: 710 })
  const { popupPreview, setPopupPreview, buttonPreview: onPublish } = useThankYouUiStore()
  // 발행 탭에서 '사진 공유 안내 표시'가 켜져 있을 때만 버튼을 미리보기에
  const buttonPreview = onPublish && doc.meta.guestShareFab !== false
  const look = photoShareLook(doc.design, { ...getDesignSpec(doc.design).defaults(doc.common), ...(doc.designs[doc.design] || {}) } as Record<string, unknown>)

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const measure = () => {
      const cw = box.clientWidth, ch = box.clientHeight
      if (!cw || !ch) return
      let s = cw / W, h = ch / s
      if (h < MIN_H) { h = MIN_H; s = ch / MIN_H }
      setFit(f => (Math.abs(f.s - s) < 0.001 && Math.abs(f.h - h) < 0.5 ? f : { s, h: Math.round(h) }))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(box)
    return () => ro.disconnect()
  }, [])

  return (
    <div ref={boxRef} className="ed-preview relative h-full w-full overflow-hidden" style={{ minHeight: 0 }}>
      {/* absolute — 안쪽 크기가 바깥(분할 화면) 높이를 밀어 올리지 않게 */}
      <div style={{ position: 'absolute', top: 0, left: '50%', width: W, height: fit.h, transform: `translateX(-50%) scale(${fit.s})`, transformOrigin: 'top center' }}>
        <div ref={ref} className="ty-preview-scroll h-full overflow-y-auto" style={{ WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', scrollbarWidth: 'none' }}>
          <style>{'.ty-preview-scroll::-webkit-scrollbar{display:none}'}</style>
          <ThankYouDocView key={`${doc.design}-${fit.h}-${key}`} doc={doc} scrollRoot={ref} sample shareHref={buttonPreview && ['album', 'letter'].includes(doc.design) ? '' : undefined} />
        </div>
        {buttonPreview && !['album', 'letter'].includes(doc.design) && <PhotoShareButton href="" accent={look.accent} contained />}
        {popupPreview && <PhotoSharePopup href="" message={doc.meta.photoShareMessage as string | undefined} accent={look.accent} fontFamily={look.fontId ? thankYouFont(look.fontId).fontFamily : undefined} onClose={() => setPopupPreview(false)} contained />}
      </div>
      {/* ALBUM — 첫 화면 연출 다시 보기 */}
      {replayable && (
        <button
          onClick={() => { if (ref.current) ref.current.scrollTop = 0; setKey(k => k + 1) }}
          className="ed-ui absolute top-3 right-3 z-50 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium backdrop-blur-sm opacity-70 hover:opacity-100"
          style={{ background: 'rgba(0,0,0,0.5)', color: '#fff' }}
        >
          처음부터
        </button>
      )}
    </div>
  )
}
