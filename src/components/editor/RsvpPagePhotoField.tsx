'use client'

import { useEffect, useState } from 'react'
import InlineCropEditor from '@/components/editor/InlineCropEditor'
import CroppedImageDiv from '@/components/ui/CroppedImageDiv'
import RsvpShareThumb from '@/components/editor/RsvpShareThumb'
import type { ImageSettings } from '@/store/editorStore'

/** 별도 RSVP 링크 첫 화면 사진 칸 비율 (폭 390 × 사진 높이 약 440) */
export const RSVP_PAGE_PHOTO_ASPECT = 390 / 440

/** 위치 조정 값 — for: 어느 사진에 맞춘 값인지 (사진을 바꾸면 자동으로 무시됨) */
export type RsvpPhotoCrop = Partial<ImageSettings> & { for?: string }
/** 지금 사진에 맞는 위치 조정 값만 (다른 사진용이면 없음) */
export const rsvpCropFor = (src: string | undefined, crop: RsvpPhotoCrop | undefined) => (src && crop && crop.for === src ? crop : undefined)

/**
 * 별도 RSVP 링크 페이지 맨 위 사진 — 올리기 · 바꾸기 · 빼기 + 위치 조정(미리보기와 함께)
 */
export default function RsvpPagePhotoField({
  invitationId,
  value,
  crop,
  onChange,
  onCropChange,
}: {
  invitationId?: string
  value?: string
  crop?: RsvpPhotoCrop
  onChange: (url: string) => void
  onCropChange: (crop: RsvpPhotoCrop) => void
}) {
  const [open, setOpen] = useState(false)
  // 다른 사진에 맞춘 값은 쓰지 않음 (사진을 바꾸면 처음 위치로)
  const cur = rsvpCropFor(value, crop)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <div className="space-y-1.5">
      <RsvpShareThumb
        invitationId={invitationId}
        value={value}
        onChange={onChange}
        label="RSVP 링크 상단 사진 (선택)"
        hint=""
      />
      {value && (
        <button type="button" onClick={() => setOpen(true)} className="text-[11px] px-2 py-1 rounded-md border border-gray-300 text-gray-600">
          위치 조정
        </button>
      )}

      {open && value && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4" style={{ background: 'rgba(28,26,24,0.55)' }} onClick={() => setOpen(false)}>
          <div className="w-full max-w-[600px] max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-200 bg-white px-5 py-3">
              <h3 className="text-[15px] font-semibold text-gray-800">사진 위치 조정</h3>
              <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-lg bg-gray-800 px-4 text-sm font-semibold text-white">완료</button>
            </div>
            <div className="flex flex-col sm:flex-row items-center sm:items-start justify-center gap-6 p-5">
              <InlineCropEditor
                imageUrl={value}
                settings={cur || { scale: 1, positionX: 0, positionY: 0 }}
                onUpdate={(c) => onCropChange({ ...(cur || {}), ...c, for: value })}
                aspectRatio={RSVP_PAGE_PHOTO_ASPECT}
                containerWidth={260}
                clearEdges
              />
              {/* 미리보기 — 실제 RSVP 첫 화면처럼 (사진이 아래로 흐려지며 문구로 이어짐) */}
              <div className="shrink-0 flex flex-col items-center gap-2">
                <div className="relative w-[180px] h-[390px] overflow-hidden rounded-[22px] border border-gray-200 bg-white">
                  <div className="relative w-full" style={{ height: 180 / RSVP_PAGE_PHOTO_ASPECT }}>
                    <CroppedImageDiv src={value} crop={cur} className="absolute inset-0 w-full h-full" />
                    <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0) 45%, rgba(255,255,255,0.75) 78%, #FFFFFF 100%)' }} />
                  </div>
                  <p className="-mt-3 text-center text-[19px] italic leading-none text-[#B08A62]" style={{ fontFamily: "var(--font-instrument-serif), 'Instrument Serif', serif" }}>Will you join us?</p>
                  <div className="mx-auto mt-3 h-1.5 w-24 rounded bg-gray-200" />
                  <div className="mx-auto mt-1.5 h-1.5 w-20 rounded bg-gray-200" />
                  <div className="mx-4 mt-5 h-6 rounded bg-[#B08A62]/80" />
                </div>
                <span className="text-[11px] text-gray-400">미리보기</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
