'use client'

import { ChevronUp, ChevronDown, Trash2, Plus } from 'lucide-react'
import { MultiImageUploader } from '@/components/editor/ImageUploader'
import type { ImageSettings } from '@/store/editorStore'
import type { FeedInvitationData } from '../../page'

interface StepProps {
  data: FeedInvitationData
  updateData: (updates: Partial<FeedInvitationData>) => void
  updateNestedData: (path: string, value: unknown) => void
  invitationId: string | null
}

// 포토룸은 최대 4개 — 하이라이트 동그라미가 한 줄에 꽉 차는 수 (이미 더 만든 청첩장은 그대로 보이고, 새로 추가만 막음)
const MAX_ROOMS = 4

function ToggleSwitch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`relative w-10 h-5 rounded-full transition-colors shrink-0 ${checked ? 'bg-[var(--ed-accent,#7A5A44)]' : 'bg-gray-300'}`}
      aria-pressed={checked}
    >
      <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform ${checked ? 'translate-x-5' : ''}`} />
    </button>
  )
}

export default function FeedStep3Rooms({
  data,
  updateData,
  updateNestedData,
  invitationId,
}: StepProps) {
  const rooms = data.rooms

  const updateRoom = (index: number, field: 'title', value: string) => {
    const newRooms = [...rooms]
    newRooms[index] = { ...newRooms[index], [field]: value }
    updateData({ rooms: newRooms })
  }

  const updateRoomImages = (index: number, newImages: string[]) => {
    const newRooms = [...rooms]
    const existingSettings = newRooms[index].imageSettings || []
    newRooms[index] = {
      ...newRooms[index],
      images: newImages,
      imageSettings: newImages.map((_, i) =>
        existingSettings[i] || { scale: 1, positionX: 0, positionY: 0, cropX: 0, cropY: 0, cropWidth: 1, cropHeight: 1 } as ImageSettings
      ),
    }
    updateData({ rooms: newRooms })
  }

  const addRoom = () => {
    if (rooms.length >= MAX_ROOMS) return
    updateData({
      rooms: [...rooms, { title: '', subtitle: '', images: [], imageSettings: [] as ImageSettings[] }],
    })
  }

  const deleteRoom = (index: number) => {
    if (rooms.length <= 1) return
    updateData({ rooms: rooms.filter((_, i) => i !== index) })
  }

  const moveRoom = (index: number, direction: -1 | 1) => {
    const newIndex = index + direction
    if (newIndex < 0 || newIndex >= rooms.length) return
    const newRooms = [...rooms]
    const temp = newRooms[index]
    newRooms[index] = newRooms[newIndex]
    newRooms[newIndex] = temp
    updateData({ rooms: newRooms })
  }

  return (
    <div className="pb-4">
      {/* Step header */}
      <div className="px-6 pt-6 pb-4 border-b border-gray-100">
        <h2 className="text-base font-semibold text-gray-900">포토룸</h2>
        <p className="text-xs text-gray-500 mt-1">
          룸당 최대 30장까지 추가할 수 있습니다.
        </p>

        {/* 사진 확대(줌) 허용 토글 */}
        <div className="flex items-center justify-between mt-4">
          <div>
            <p className="text-sm font-medium text-gray-900">사진 확대(줌) 허용</p>
          </div>
          <ToggleSwitch
            checked={data.gallery?.zoomEnabled === true}
            onChange={(c) => updateNestedData('gallery.zoomEnabled', c)}
          />
        </div>
        {data.gallery?.zoomEnabled === true && (
          <p className="text-xs text-gray-500 leading-snug">사진은 2.5배까지 확대됩니다. 더 선명하게 확대하려면 사진에 마우스를 올려 &apos;고화질&apos;로 다시 올릴 수 있습니다.</p>
        )}
      </div>

      {/* Room list */}
      {rooms.map((room, index) => (
        <div key={index} className="px-6 py-5 border-b border-gray-100">
          {/* Room header */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-gray-400">ROOM {index + 1}</span>
              <h3 className="text-sm font-semibold text-gray-900">
                {room.title || '새 룸'}
              </h3>
            </div>
            <div className="flex items-center gap-1">
              {/* Move up */}
              <button
                type="button"
                disabled={index === 0}
                onClick={() => moveRoom(index, -1)}
                className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-30"
                aria-label="위로 이동"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              {/* Move down */}
              <button
                type="button"
                disabled={index === rooms.length - 1}
                onClick={() => moveRoom(index, 1)}
                className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-30"
                aria-label="아래로 이동"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
              {/* Delete */}
              <button
                type="button"
                disabled={rooms.length <= 1}
                onClick={() => deleteRoom(index)}
                className="p-1.5 rounded hover:bg-red-50 text-red-400 disabled:opacity-30"
                aria-label="룸 삭제"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Room title input */}
          <input
            value={room.title}
            onChange={(e) => updateRoom(index, 'title', e.target.value)}
            placeholder="룸 제목 (예: Studio)"
            className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm mb-2 focus:outline-none focus:ring-1 focus:ring-[var(--ed-accent,#7A5A44)]"
          />

          <div className="mb-4" />

          {/* All 갤러리 미리보기 수 (per room) */}
          <div className="mb-4">
            <p className="text-[11px] font-medium text-gray-500 mb-1.5">All 갤러리 미리보기</p>
            <div className="flex gap-2">
              {([3, 6] as const).map((count) => (
                <button
                  key={count}
                  onClick={() => {
                    const newRooms = [...rooms]
                    newRooms[index] = { ...newRooms[index], galleryPreviewCount: count }
                    updateData({ rooms: newRooms })
                  }}
                  className={`flex-1 py-1.5 rounded-md border text-center transition-all text-[11px] font-medium ${
                    (room.galleryPreviewCount || 3) === count
                      ? 'border-[var(--ed-accent,#7A5A44)] bg-[var(--ed-accent,#7A5A44)] text-white'
                      : 'border-gray-200 bg-white text-gray-500 hover:border-gray-400'
                  }`}
                >
                  {count}장 ({count === 3 ? '1줄' : '2줄'})
                </button>
              ))}
            </div>
          </div>

          {/* Photo grid */}
          <MultiImageUploader
            hdOption={data.gallery?.zoomEnabled === true}
            images={room.images}
            onChange={(newImages) => updateRoomImages(index, newImages)}
            invitationId={invitationId || undefined}
            maxImages={30}
            placeholder="사진 추가"
            aspectRatio="aspect-[3/4]"
            sortable
          />
        </div>
      ))}

      {/* Add room button */}
      {rooms.length < MAX_ROOMS && (
        <div className="px-6 py-4">
          <button
            type="button"
            onClick={addRoom}
            className="w-full py-3 border-2 border-dashed border-gray-300 rounded-lg text-sm text-gray-500 hover:border-gray-400 hover:text-gray-600 flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            새 포토룸 추가 ({rooms.length}/{MAX_ROOMS})
          </button>
        </div>
      )}
    </div>
  )
}
