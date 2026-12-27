'use client'
/* eslint-disable @next/next/no-img-element */
// 디자인의 사진 칸 — 사진 보관함에서 고르거나 새로 올리고, 이 디자인 비율로 크롭 (크롭은 디자인마다 따로 저장)
import { useRef, useState } from 'react'
import { Loader2, Plus, X } from 'lucide-react'
import InlineCropEditor from '@/components/editor/InlineCropEditor'
import { uploadImage } from '@/lib/imageUpload'
import type { CropBox, LibraryPhoto, PhotoSlot } from '@/lib/thank-you/schema'

export default function PhotoSlotField({ label, aspect, slot, photos, invitationId, onPick, onCrop, onUploaded, onClear, onRemove }: {
  label: string
  aspect: number
  slot?: PhotoSlot
  photos: LibraryPhoto[]
  invitationId: string | null
  onPick: (photoId: string) => void
  onCrop: (crop: CropBox) => void
  onUploaded: (url: string) => void
  onClear?: () => void      // 비워 둘 수 있는 칸
  onRemove?: (photoId: string) => void   // 보관함에서 사진 빼기
}) {
  const [uploading, setUploading] = useState(false)
  const [picking, setPicking] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const current = photos.find(p => p.id === slot?.photoId)

  const upload = async (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) { alert('이미지 파일만 업로드 가능합니다.'); return }
    if (file.size > 10 * 1024 * 1024) { alert('파일 크기는 10MB 이하여야 합니다.'); return }
    setUploading(true)
    try {
      const r = await uploadImage(file, { invitationId: invitationId || undefined })
      if (r.success && r.webUrl) { onUploaded(r.webUrl); setPicking(false) }
      else alert(r.error || '업로드에 실패했습니다.')
    } catch {
      alert('업로드 중 오류가 발생했습니다.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-[#2C2824]">{label}</p>
        {onClear && current && <button type="button" onClick={onClear} className="text-xs text-gray-400 underline underline-offset-2">빼기</button>}
      </div>
      <div className="flex justify-center">
        {current ? (
          <InlineCropEditor
            key={current.id}
            imageUrl={current.url}
            settings={{ scale: 1, positionX: 0, positionY: 0, ...(slot?.crop || {}) }}
            onUpdate={(s) => onCrop({ cropX: s.cropX, cropY: s.cropY, cropWidth: s.cropWidth, cropHeight: s.cropHeight })}
            aspectRatio={aspect}
            containerWidth={220}
            colorClass="amber"
          />
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex flex-col items-center justify-center w-[220px] border-2 border-dashed border-gray-300 rounded-xl hover:border-[#A37E69] hover:bg-[#A37E69]/5 transition-colors bg-gray-50"
            style={{ aspectRatio: String(aspect) }}
          >
            {uploading ? <Loader2 className="w-6 h-6 text-gray-400 animate-spin" /> : <span className="text-sm text-gray-500">사진 추가</span>}
          </button>
        )}
      </div>
      {/* 사진이 있으면 '사진 바꾸기'로 열고, 비어 있으면 보관함 사진만 바로 (올리기는 위 상자) */}
      {current && (
        <div className="flex justify-center">
          <button type="button" onClick={() => setPicking(v => !v)} className="text-xs text-gray-500 px-3 py-1.5 rounded-full border border-gray-200 hover:border-[#A37E69]">
            {picking ? '닫기' : '사진 바꾸기'}
          </button>
        </div>
      )}
      {(current ? picking : photos.length > 0) && (
        // 사진이 많아도 한눈에 보이게 격자로 (3줄 넘으면 안에서 스크롤)
        <div className="grid grid-cols-5 gap-2 max-h-[212px] overflow-y-auto p-0.5">
          {photos.map(p => (
            <div key={p.id} className="relative aspect-square">
              <button
                type="button"
                onClick={() => { onPick(p.id); setPicking(false) }}
                className={`w-full h-full rounded-lg overflow-hidden border-2 transition-colors ${p.id === slot?.photoId ? 'border-[#A37E69]' : 'border-transparent'}`}
                aria-label="이 사진 넣기"
              >
                <img src={p.url} alt="" className="w-full h-full object-cover" />
              </button>
              {onRemove && (
                <button
                  type="button"
                  onClick={() => onRemove(p.id)}
                  className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"
                  aria-label="사진 삭제"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
          {current && (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="aspect-square rounded-lg border border-dashed border-gray-300 flex items-center justify-center text-gray-400 hover:border-[#A37E69] hover:text-[#A37E69]"
              aria-label="사진 올리기"
            >
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            </button>
          )}
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; upload(f) }}
      />
    </div>
  )
}
