'use client'
import AccountRevealField from '@/components/editor/AccountRevealField'

import { useState, useRef, useEffect } from 'react'
import WeddingDateNote from '@/components/editor/WeddingDateNote'
import HdReuploadButton from '@/components/editor/HdReuploadButton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Plus, X, GripVertical, ChevronUp, ChevronDown } from 'lucide-react'
import { SortableList, SortableItem } from '@/components/ui/sortable-list'
import ImageCropEditor from '@/components/parents/ImageCropEditor'
import { uploadImage } from '@/lib/imageUpload'
import { DEFAULT_GREETING_TITLE, DEFAULT_ALBUM_TITLE, DEFAULT_ALBUM_CAPTION, DEFAULT_TIMELINE_TITLE, DEFAULT_TIMELINE_CAPTION, DEFAULT_RSVP_CAPTION, DEFAULT_RSVP_TITLE, DEFAULT_ACCOUNTS_NOTE, DEFAULT_SHARE_CAPTION } from '@/components/parents/cStyle'
import { POLAROID_PHOTO_ASPECT } from '@/components/parents/FrameGallery'

// C안 사진 모양 선택지 (기본 = 저장값 없음)
const PHOTO_SHAPES: { id: 'basic' | 'bleed' | 'arch' | 'mat'; label: string }[] = [
  { id: 'basic', label: '기본' },
  { id: 'bleed', label: '화면 가득' },
  { id: 'arch', label: '아치' },
  { id: 'mat', label: '여백 액자' },
]
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { ImageCropData, ParentsInvitationData, TimelineItem } from '../../page'
import {
  SVG_ICON_KEYS, SVG_ICON_LABELS, renderSvgIcon, type SvgIconKey,
  BusIcon, SubwayIcon, ExpressBusIcon, TrainIcon, ParkingIcon,
} from '@/components/parents/icons'
import SharedRsvpLinkField from '@/components/editor/SharedRsvpLinkField'

import { LONE_ASPECT, wideEditValue } from '@/lib/loneWide'
interface ParentsStep3ContentProps {
  data: ParentsInvitationData
  updateData: (updates: Partial<ParentsInvitationData>) => void
  updateNestedData: (path: string, value: unknown) => void
  invitationId: string | null
  setActiveSection?: (section: string | null) => void
}

// 드래그 가능한 갤러리 카드
function SortableGalleryCard({
  id,
  img,
  index,
  onDelete,
  onChange,
  invitationId,
  hdOption = false,
  lone = false,
}: {
  id: string
  img: ImageCropData
  index: number
  onDelete: () => void
  onChange: (cropData: ImageCropData) => void
  lone?: boolean // 하객 화면에서 마지막 줄에 혼자 남는 사진 — 가로(3:2)로 보이므로 가로 범위를 정함
  invitationId?: string
  galleryIndex: number
  hdOption?: boolean // 사진 확대 허용 시 '고화질로 다시 올리기'
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id })

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    zIndex: isDragging ? 50 : undefined,
  }

  return (
    <div ref={setNodeRef} style={style} {...attributes} className="border rounded-lg p-3 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div
            {...listeners}
            className="p-1 rounded cursor-grab active:cursor-grabbing hover:bg-gray-100 touch-manipulation"
          >
            <GripVertical className="w-4 h-4 text-gray-400" />
          </div>
          <span className="text-xs font-medium text-gray-600">사진 {index + 1}</span>
          {hdOption && (
            <HdReuploadButton
              className="text-[11px]"
              invitationId={invitationId}
              url={img.url}
              onUploaded={(res) => onChange({ ...img, url: res.webUrl! })}
              onToggle={(u) => onChange({ ...img, url: u })}
            />
          )}
        </div>
        <button
          onClick={onDelete}
          className="p-1 rounded hover:bg-red-100 text-red-400"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      {lone ? (
        <ImageCropEditor
          key="wide"
          value={wideEditValue(img)}
          onChange={(d) => onChange({ ...img, url: d.url || img.url, wide: { cropX: d.cropX, cropY: d.cropY, cropWidth: d.cropWidth, cropHeight: d.cropHeight } })}
          aspectRatio={LONE_ASPECT}
          containerWidth={240}
          invitationId={invitationId}
          label=""
        />
      ) : (
        <ImageCropEditor
          key="tall"
          value={img}
          onChange={(d) => onChange({ ...d, ...(img.wide ? { wide: img.wide } : null) })}
          aspectRatio={3/4}
          containerWidth={240}
          invitationId={invitationId}
          label=""
        />
      )}
    </div>
  )
}

// SVG 아이콘 선택 팝오버
function IconPickerButton({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const isSvg = value.startsWith('svg:')
  const displayIcon = isSvg ? renderSvgIcon(value, { size: 20, color: '#8B7E74' }) : null

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-14 h-9 flex items-center justify-center rounded-md border border-input bg-background text-sm hover:bg-accent/10 transition-colors"
        title="아이콘 선택"
      >
        {displayIcon || (value || '📌')}
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 z-50 bg-white border rounded-lg shadow-lg p-2 w-[240px]">
          <p className="text-[10px] text-gray-400 mb-1.5 px-1">SVG 아이콘</p>
          <div className="grid grid-cols-6 gap-1 mb-2">
            {SVG_ICON_KEYS.map((key) => {
              const isSelected = value === `svg:${key}`
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => { onChange(`svg:${key}`); setOpen(false) }}
                  className={`w-8 h-8 flex items-center justify-center rounded transition-colors ${
                    isSelected ? 'bg-orange-50 ring-1 ring-orange-300' : 'hover:bg-gray-100'
                  }`}
                  title={SVG_ICON_LABELS[key as SvgIconKey]}
                >
                  {renderSvgIcon(`svg:${key}`, { size: 18, color: isSelected ? '#C4956A' : '#888' })}
                </button>
              )
            })}
          </div>
          <p className="text-[10px] text-gray-400 mb-1.5 px-1">직접 입력</p>
          <div className="flex gap-1">
            <Input
              value={isSvg ? '' : value}
              onChange={(e) => onChange(e.target.value)}
              placeholder="이모지 입력"
              className="text-sm text-center h-8"
              maxLength={2}
            />
            {value && (
              <button
                type="button"
                onClick={() => { onChange(''); setOpen(false) }}
                className="px-2 h-8 text-xs text-gray-400 hover:text-gray-600 border rounded"
              >
                초기화
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// 결혼식 안내 항목 설정
const PARENTS_INFO_ITEMS_CONFIG: { key: string; label: string; iconKey: SvgIconKey }[] = [
  { key: 'flowerGift', label: '꽃 답례품 안내', iconKey: 'flower' },
  { key: 'wreath', label: '화환 안내', iconKey: 'clover' },
  { key: 'flowerChild', label: '화동 안내', iconKey: 'baby' },
  { key: 'reception', label: '피로연 안내', iconKey: 'champagne' },
  { key: 'photoBooth', label: '포토부스 안내', iconKey: 'camera' },
  { key: 'shuttle', label: '셔틀버스 운행', iconKey: 'van' },
]

const DEFAULT_ITEM_ORDER = PARENTS_INFO_ITEMS_CONFIG.map(item => item.key)

export default function ParentsStep3Content({
  data,
  updateData,
  updateNestedData,
  invitationId,
  setActiveSection,
}: ParentsStep3ContentProps) {
  const gallerySensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  )

  // 갤러리 — 사진 여러 장을 한 번에 골라 올리기 (전에는 빈 칸을 하나씩 만들어 한 장씩만 가능했음)
  const galleryFileRef = useRef<HTMLInputElement>(null)
  const [galleryUploading, setGalleryUploading] = useState<{ done: number; total: number } | null>(null)
  const handleGalleryFiles = async (fileList: FileList | null) => {
    // FileList 는 input 을 비우면 같이 비워지므로 먼저 배열로 복사
    const files = Array.from(fileList || [])
    if (galleryFileRef.current) galleryFileRef.current.value = ''
    const current = data.gallery?.images || []
    // 비어 있는 칸(이미지 추가만 누르고 사진은 안 넣은 칸)은 먼저 채우고, 나머지는 뒤에 붙임 — 최대 30장
    const emptyIdx = current.map((img, i) => (img?.url ? -1 : i)).filter((i) => i >= 0)
    const room = emptyIdx.length + Math.max(0, 30 - current.length)
    const pick = files.slice(0, room)
    if (pick.length === 0) return
    setGalleryUploading({ done: 0, total: pick.length })
    const urls: (string | null)[] = []
    for (const f of pick) {
      const res = await uploadImage(f, { invitationId: invitationId || 'temp' })
      urls.push(res.success && res.webUrl ? res.webUrl : null)
      setGalleryUploading({ done: urls.length, total: pick.length })
    }
    const ok = urls.filter((u): u is string => !!u)
    const next = [...current]
    let k = 0
    for (const i of emptyIdx) { if (k >= ok.length) break; next[i] = { url: ok[k++], cropX: 0, cropY: 0, cropWidth: 1, cropHeight: 1 } }
    while (k < ok.length) next.push({ url: ok[k++], cropX: 0, cropY: 0, cropWidth: 1, cropHeight: 1 })
    updateNestedData('gallery.images', next)
    setGalleryUploading(null)
    if (ok.length < pick.length) alert(`${pick.length - ok.length}장은 올리지 못했어요. JPG · PNG · WebP 파일인지 확인해 주세요.`)
  }

  // 결혼식 안내 항목 사진 (선택, 16:10) — 컴포넌트가 아닌 함수로 그려 입력 중 다시 만들어지지 않게 함
  const renderInfoPhoto = (path: string, image?: { url: string; cropX: number; cropY: number; cropWidth: number; cropHeight: number }) => (
    <div className="space-y-1.5 pt-1">
      <div className="flex items-center justify-between">
        <Label className="text-[10px]">사진 (선택)</Label>
        {image?.url && (
          <button
            type="button"
            onClick={() => updateNestedData(path, undefined)}
            className="text-[11px] underline"
            style={{ color: 'var(--ed-text-muted)' }}
          >
            사진 삭제
          </button>
        )}
      </div>
      <ImageCropEditor
        value={image || { url: '', cropX: 0, cropY: 0, cropWidth: 1, cropHeight: 1 }}
        onChange={(d) => updateNestedData(path, d)}
        aspectRatio={16 / 10}
        containerWidth={260}
        invitationId={invitationId || undefined}
        label=""
      />
    </div>
  )

  // 안내 항목 순서 변경 함수 (드래그 앤 드롭)
  const handleInfoItemReorder = (newOrder: string[]) => {
    if (!Array.isArray(newOrder) || newOrder.length === 0) {
      return
    }

    const validKeys = PARENTS_INFO_ITEMS_CONFIG.map(item => item.key)
    const isValidOrder = newOrder.every(key => validKeys.includes(key) || key.startsWith('custom-'))

    if (!isValidOrder) {
      return
    }

    updateNestedData('weddingInfo.itemOrder', newOrder)
  }

  return (
    <div className="p-6 space-y-8">
      {/* 본문 인사말 */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-gray-900">
          본문 인사말
        </h3>

        <div className="space-y-1.5">
          <Label className="text-xs">인사말 제목 (선택)</Label>
          <Textarea
            value={data.greetingTitle ?? DEFAULT_GREETING_TITLE}
            onChange={(e) => updateData({ greetingTitle: e.target.value })}
            onFocus={() => setActiveSection?.('greeting')}
            placeholder={DEFAULT_GREETING_TITLE}
            rows={2}
            className="leading-relaxed"
          />
          <p className="text-[11px]" style={{ color: 'var(--ed-text-muted)' }}>비워 두면 하객 화면에 표시되지 않습니다.</p>
        </div>

        <Label className="text-xs">인사말 본문</Label>
        <Textarea
          value={data.greeting}
          onChange={(e) => updateData({ greeting: e.target.value })}
          onFocus={() => setActiveSection?.('greeting')}
          placeholder="서로 다른 길을 걸어온 두 사람이&#10;이제 같은 길을 함께 걸어가려 합니다.&#10;&#10;저희의 새로운 시작을&#10;축복해 주시면 감사하겠습니다."
          rows={6}
          className="font-light leading-relaxed"
        />
      </section>

      {/* 타임라인 */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-gray-900">
          타임라인
        </h3>

        {/* ON/OFF 토글 */}
        <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
          <div>
            <p className="text-sm font-medium">타임라인 표시</p>
          </div>
          <Switch
            checked={data.timelineEnabled !== false}
            onCheckedChange={(checked) => updateData({ timelineEnabled: checked })}
          />
        </div>

        {data.timelineEnabled !== false && (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-gray-600">스토리 모양</span>
              <div className="flex gap-1">
                {([{ v: 'list', l: '기본' }, { v: 'frame', l: '앨범' }] as const).map((o) => (
                  <button
                    key={o.v}
                    type="button"
                    onClick={() => { updateData({ timelineStyle: o.v }); setActiveSection?.('timeline') }}
                    className={`px-3 py-1 rounded-md text-xs border transition-colors ${
                      (data.timelineStyle || 'list') === o.v
                        ? 'border-[var(--ed-accent,#7A5A44)] text-[var(--ed-accent,#7A5A44)] bg-[var(--ed-accent,#7A5A44)]/5'
                        : 'border-gray-200 text-gray-500 hover:border-gray-300'
                    }`}
                  >
                    {o.l}
                  </button>
                ))}
              </div>
            </div>
            {data.timelineStyle === 'frame' && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-gray-600">앨범 리본</span>
                <Switch checked={data.timelineRibbon !== false} onCheckedChange={(v) => { updateData({ timelineRibbon: v }); setActiveSection?.('timeline') }} />
              </div>
            )}
            {data.timelineStyle === 'frame' && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-gray-600">앨범 자동 넘김</span>
                <Switch checked={data.timelineAuto === true} onCheckedChange={(v) => { updateData({ timelineAuto: v }); setActiveSection?.('timeline') }} />
              </div>
            )}
            {/* 부제목 · 제목 — 기본 · 앨범 모두 고침 (비워 둔 기본값은 모양마다 다름) */}
            {(() => {
              const album = data.timelineStyle === 'frame'
              const defCaption = album ? DEFAULT_ALBUM_CAPTION : DEFAULT_TIMELINE_CAPTION
              const defTitle = album ? DEFAULT_ALBUM_TITLE : DEFAULT_TIMELINE_TITLE
              return (<>
            <div className="space-y-1.5">
              <Label className="text-xs">부제목</Label>
              <Input
                value={data.timelineCaption ?? defCaption}
                onChange={(e) => updateData({ timelineCaption: e.target.value })}
                onFocus={() => setActiveSection?.('timeline')}
                placeholder={defCaption}
                className="text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">제목</Label>
              <Input
                value={data.timelineTitle ?? defTitle}
                onChange={(e) => updateData({ timelineTitle: e.target.value })}
                onFocus={() => setActiveSection?.('timeline')}
                placeholder={defTitle}
                className="text-sm"
              />
              <p className="text-[11px]" style={{ color: 'var(--ed-text-muted)' }}>비워 두면 하객 화면에 표시되지 않습니다.</p>
            </div>
              </>)
            })()}
            {data.timeline?.map((item, index) => (
              // key 에 사진을 넣음 — 순서를 바꾸면 사진 자르기 칸이 새 사진으로 다시 그려지게
              <div key={`${index}-${item.image?.url || item.imageUrl || ''}`} className="border rounded-lg p-3 space-y-3 bg-white">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-gray-600">스토리 {index + 1}</span>
                  <div className="flex items-center gap-0.5">
                    {/* 순서 바꾸기 — 위 · 아래 */}
                    {([[-1, ChevronUp, '위로'], [1, ChevronDown, '아래로']] as const).map(([d, Icon, label]) => {
                      const to = index + d
                      const off = to < 0 || to >= (data.timeline?.length || 0)
                      return (
                        <button
                          key={label}
                          type="button"
                          aria-label={`스토리 ${label}`}
                          disabled={off}
                          onClick={() => {
                            const t = [...(data.timeline || [])]
                            ;[t[index], t[to]] = [t[to], t[index]]
                            updateData({ timeline: t })
                            setActiveSection?.('timeline')
                          }}
                          className="p-1 rounded hover:bg-gray-100 text-gray-500 disabled:opacity-25 disabled:hover:bg-transparent"
                        >
                          <Icon className="w-4 h-4" />
                        </button>
                      )
                    })}
                    <button
                      onClick={() => {
                        const newTimeline = data.timeline?.filter((_, i) => i !== index) || []
                        updateData({ timeline: newTimeline })
                      }}
                      className="p-1 rounded hover:bg-red-100 text-red-400"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <Label className="text-[10px]">연도</Label>
                    <Input
                      value={item.year}
                      onChange={(e) => {
                        const newTimeline = [...(data.timeline || [])]
                        newTimeline[index] = { ...newTimeline[index], year: e.target.value }
                        updateData({ timeline: newTimeline })
                      }}
                      onFocus={() => setActiveSection?.('timeline')}
                      placeholder="1992"
                      className="text-sm"
                    />
                  </div>
                  <div className="col-span-2 space-y-1">
                    <Label className="text-[10px]">설명</Label>
                    <Textarea
                      value={item.description}
                      onChange={(e) => {
                        const newTimeline = [...(data.timeline || [])]
                        newTimeline[index] = { ...newTimeline[index], description: e.target.value }
                        updateData({ timeline: newTimeline })
                      }}
                      onFocus={() => setActiveSection?.('timeline')}
                      placeholder="저희가 결혼하던 날"
                      rows={2}
                      className="text-sm resize-none"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-[10px]">이미지</Label>
                  <ImageCropEditor
                    value={item.image || { url: item.imageUrl || '', cropX: 0, cropY: 0, cropWidth: 1, cropHeight: 1 }}
                    onChange={(cropData) => {
                      const newTimeline = [...(data.timeline || [])]
                      newTimeline[index] = {
                        ...newTimeline[index],
                        image: cropData,
                        imageUrl: cropData.url
                      }
                      updateData({ timeline: newTimeline })
                    }}
                    aspectRatio={data.timelineStyle === 'frame' ? POLAROID_PHOTO_ASPECT : 4/3}
                    containerWidth={220}
                    invitationId={invitationId || undefined}
                    label=""
                  />
                </div>
              </div>
            ))}

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const newTimeline = [...(data.timeline || []), {
                  year: '',
                  description: '',
                  imageUrl: '',
                  image: { url: '', cropX: 0, cropY: 0, cropWidth: 1, cropHeight: 1 }
                }]
                updateData({ timeline: newTimeline })
              }}
              className="w-full"
            >
              <Plus className="w-4 h-4 mr-2" />
              스토리 추가
            </Button>
          </>
        )}
      </section>

      {/* 메인 사진 (커플정보) */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-gray-900">
          메인 사진
        </h3>

        <ImageCropEditor
          value={data.mainImage || { url: '', cropX: 0, cropY: 0, cropWidth: 1, cropHeight: 1 }}
          onChange={(cropData) => updateNestedData('mainImage', cropData)}
          aspectRatio={3/4}
          containerWidth={240}
          invitationId={invitationId || undefined}
          label=""
        />

        {/* 사진 모양 (C안) — 예전 사진 프레임 자리 */}
        <div className="space-y-2">
          <p className="text-sm font-medium" style={{ color: 'var(--ed-text)' }}>사진 모양</p>
          <div className="grid grid-cols-4 gap-2">
            {PHOTO_SHAPES.map((opt) => {
              const isSelected = (data.mainPhotoShape || 'basic') === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateData({ mainPhotoShape: opt.id === 'basic' ? undefined : opt.id })}
                  className="flex flex-col items-center gap-1.5 pt-2.5 pb-2 transition-all"
                  style={{
                    borderRadius: 'var(--ed-radius-sm)',
                    border: `1.5px solid ${isSelected ? 'var(--ed-accent)' : 'var(--ed-border)'}`,
                    backgroundColor: isSelected ? 'var(--ed-accent-weak)' : 'var(--ed-surface)',
                  }}
                >
                  <span className="relative block" style={{ width: 34, height: 42 }}>
                    {opt.id === 'mat' ? (
                      <span className="absolute inset-0" style={{ background: '#FFFFFF', boxShadow: 'inset 0 0 0 1px rgba(31,29,26,0.18)', padding: 4 }}>
                        <span className="block w-full h-full" style={{ background: '#8A8378' }} />
                      </span>
                    ) : (
                      <span
                        className="absolute"
                        style={{
                          inset: opt.id === 'bleed' ? '0 -4px' : 0,
                          background: '#8A8378',
                          borderRadius: opt.id === 'arch' ? '50% 50% 2px 2px / 40% 40% 2px 2px' : opt.id === 'bleed' ? 0 : 2,
                        }}
                      />
                    )}
                  </span>
                  <span className="text-[11px]" style={{ color: 'var(--ed-text)' }}>{opt.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* 커플 이름 표시 옵션 */}
        <div className="space-y-3 pt-2 border-t border-gray-100">
          <h4 className="text-sm font-semibold text-gray-900 pt-2">이름 표시</h4>
          <div>
            <label className="text-xs text-gray-600">이름 위 문구 <span className="text-gray-400">(선택)</span></label>
            <Input
              value={data.coupleHeadline || ''}
              onChange={(e) => updateData({ coupleHeadline: e.target.value })}
              placeholder="예: 결혼합니다"
              className="mt-1"
            />
          </div>
          <label className="flex items-center justify-between gap-2">
            <span className="text-xs text-gray-600">이름에 성(姓) 붙이기</span>
            <Switch
              checked={!!data.coupleShowLastName}
              onCheckedChange={(c) => updateData({ coupleShowLastName: c })}
              className="scale-75 origin-right"
            />
          </label>
        </div>

        {/* 양가 부모님 정보 - 메인 사진 아래에 함께 표시되는 영역 */}
        <div className="space-y-3 pt-2">
          <div>
            <h4 className="text-sm font-semibold text-gray-900">양가 부모님</h4>
            <p className="text-[11px] text-gray-500 leading-relaxed mt-0.5">
              ※ 이름을 비운 분은 본문 커플소개에 표시되지 않습니다.<br />
              두 분 모두 비우거나 &ldquo;부모님 입력 안함&rdquo;을 켜면 해당 측 전체가 숨겨집니다.
            </p>
          </div>

          {/* 신랑 측 부모님 */}
          <div className="space-y-3 p-3 rounded-lg" style={{ backgroundColor: 'var(--ed-surface-2)' }}>
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium" style={{ color: 'var(--ed-text)' }}>신랑 측 부모님</div>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <Switch
                  checked={data.groom.parentsHidden ?? false}
                  onCheckedChange={(checked) => updateNestedData('groom.parentsHidden', checked)}
                  className="scale-75 origin-right"
                />
                <span className="text-[10px] text-gray-500">부모님 입력 안함</span>
              </label>
            </div>
            {!data.groom.parentsHidden && (
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-[10px] text-gray-500">아버지 성함</Label>
                  <Input
                    value={data.groom.fatherName}
                    onChange={(e) => updateNestedData('groom.fatherName', e.target.value)}
                    placeholder="홍길동"
                    className="text-sm"
                  />
                  <div className="flex items-center gap-1.5 mt-1">
                    <Switch
                      checked={data.groom.fatherDeceased ?? false}
                      onCheckedChange={(checked) => updateNestedData('groom.fatherDeceased', checked)}
                      className="scale-75 origin-left"
                    />
                    <span className="text-[10px] text-gray-400">고인</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px] text-gray-500">어머니 성함</Label>
                  <Input
                    value={data.groom.motherName}
                    onChange={(e) => updateNestedData('groom.motherName', e.target.value)}
                    placeholder="김영희"
                    className="text-sm"
                  />
                  <div className="flex items-center gap-1.5 mt-1">
                    <Switch
                      checked={data.groom.motherDeceased ?? false}
                      onCheckedChange={(checked) => updateNestedData('groom.motherDeceased', checked)}
                      className="scale-75 origin-left"
                    />
                    <span className="text-[10px] text-gray-400">고인</span>
                  </div>
                </div>
              </div>
            )}
            {data.groom.parentsHidden && (
              <p className="text-[10px] text-gray-500">※ 신랑측 부모님은 본문에 표시되지 않습니다.</p>
            )}
          </div>

          {/* 신부 측 부모님 */}
          <div className="space-y-3 p-3 rounded-lg" style={{ backgroundColor: 'var(--ed-surface-2)' }}>
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium" style={{ color: 'var(--ed-text)' }}>신부 측 부모님</div>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <Switch
                  checked={data.bride.parentsHidden ?? false}
                  onCheckedChange={(checked) => updateNestedData('bride.parentsHidden', checked)}
                  className="scale-75 origin-right"
                />
                <span className="text-[10px] text-gray-500">부모님 입력 안함</span>
              </label>
            </div>
            {!data.bride.parentsHidden && (
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-[10px] text-gray-500">아버지 성함</Label>
                  <Input
                    value={data.bride.fatherName}
                    onChange={(e) => updateNestedData('bride.fatherName', e.target.value)}
                    placeholder="홍길동"
                    className="text-sm"
                  />
                  <div className="flex items-center gap-1.5 mt-1">
                    <Switch
                      checked={data.bride.fatherDeceased ?? false}
                      onCheckedChange={(checked) => updateNestedData('bride.fatherDeceased', checked)}
                      className="scale-75 origin-left"
                    />
                    <span className="text-[10px] text-gray-400">고인</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px] text-gray-500">어머니 성함</Label>
                  <Input
                    value={data.bride.motherName}
                    onChange={(e) => updateNestedData('bride.motherName', e.target.value)}
                    placeholder="김영희"
                    className="text-sm"
                  />
                  <div className="flex items-center gap-1.5 mt-1">
                    <Switch
                      checked={data.bride.motherDeceased ?? false}
                      onCheckedChange={(checked) => updateNestedData('bride.motherDeceased', checked)}
                      className="scale-75 origin-left"
                    />
                    <span className="text-[10px] text-gray-400">고인</span>
                  </div>
                </div>
              </div>
            )}
            {data.bride.parentsHidden && (
              <p className="text-[10px] text-gray-500">※ 신부측 부모님은 본문에 표시되지 않습니다.</p>
            )}
          </div>

          {/* 고인 표시 스타일 (고인이 한 명이라도 있을 때만 노출) */}
          {(data.groom.fatherDeceased || data.groom.motherDeceased || data.bride.fatherDeceased || data.bride.motherDeceased || data.sender.fatherDeceased || data.sender.motherDeceased) && (
            <div className="p-3 bg-gray-50 rounded-lg space-y-2">
              <Label className="text-xs font-medium text-gray-700">고인 표시 스타일</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => updateData({ deceasedDisplayStyle: 'flower' })}
                  className={`p-3 rounded-lg border-2 text-center transition-all ${
                    (data.deceasedDisplayStyle || 'flower') === 'flower'
                      ? 'border-gray-800 bg-white'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <img src="/icons/chrysanthemum.svg" alt="" className="w-4 h-4 opacity-70" />
                    <span className="text-sm font-medium">국화꽃</span>
                  </div>
                </button>
                <button
                  onClick={() => updateData({ deceasedDisplayStyle: 'hanja' })}
                  className={`p-3 rounded-lg border-2 text-center transition-all ${
                    data.deceasedDisplayStyle === 'hanja'
                      ? 'border-gray-800 bg-white'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <span className="text-sm opacity-70">故</span>
                    <span className="text-sm font-medium">한자</span>
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 갤러리 */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-gray-900">
          갤러리
          <span className="text-xs text-gray-400 font-normal ml-1.5">({data.gallery?.images?.length || 0}장)</span>
        </h3>
        <p className="text-sm" style={{ color: 'var(--ed-text-muted)' }}>최대 30장</p>

        {/* 사진 확대(줌) 허용 토글 */}
        <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
          <div>
            <p className="text-sm font-medium">사진 확대(줌) 허용</p>
          </div>
          <Switch
            checked={data.gallery?.zoomEnabled === true}
            onCheckedChange={(checked) => updateNestedData('gallery.zoomEnabled', checked)}
          />
        </div>
        {data.gallery?.zoomEnabled === true && (
          <p className="text-xs text-gray-500 leading-snug">사진은 2.5배까지 확대됩니다. 더 선명하게 확대하려면 사진 번호 옆 &apos;고화질로 다시 올리기&apos;로 다시 올릴 수 있습니다.</p>
        )}

        {(() => {
          const images = data.gallery?.images || []
          const sortableIds = images.map((_, i) => `gallery-img-${i}`)

          const handleGalleryDragEnd = (event: DragEndEvent) => {
            const { active, over } = event
            if (!over || active.id === over.id) return
            const oldIndex = sortableIds.indexOf(active.id as string)
            const newIndex = sortableIds.indexOf(over.id as string)
            if (oldIndex === -1 || newIndex === -1) return
            updateNestedData('gallery.images', arrayMove(images, oldIndex, newIndex))
          }

          // 갤러리 인덱스 계산: mainImage가 설정되면 gallery[0]이 갤러리 첫 번째, 아니면 gallery[0]은 히어로이므로 gallery[1]이 갤러리 첫 번째
          const hasMainImage = data.mainImage?.url && data.mainImage.url.trim() !== ''
          const getGalleryIndex = (idx: number) => hasMainImage ? idx : idx - 1
          // 하객 화면 갤러리(2칸)에서 마지막 줄에 혼자 남는 사진 — 이 사진만 가로(3:2)로 자름
          const filled = images.map((im, i) => (im.url && im.url.trim() ? i : -1)).filter((i) => i >= 0)
          const galleryCount = hasMainImage ? filled.length : filled.length - 1
          const loneIndex = galleryCount > 0 && galleryCount % 2 === 1 ? filled[filled.length - 1] : -1

          if (images.length < 2) {
            return images.map((img, index) => {
              return (
              <div key={index} className="border rounded-lg p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-gray-600">사진 {index + 1}</span>
                    {data.gallery?.zoomEnabled === true && (
                      <HdReuploadButton
                        className="text-[11px]"
                        invitationId={invitationId || undefined}
                        url={img.url}
                        onUploaded={(res) => {
                          const newImages = [...images]
                          newImages[index] = { ...img, url: res.webUrl! }
                          updateNestedData('gallery.images', newImages)
                        }}
                        onToggle={(u) => {
                          const newImages = [...images]
                          newImages[index] = { ...img, url: u }
                          updateNestedData('gallery.images', newImages)
                        }}
                      />
                    )}
                  </div>
                  <button
                    onClick={() => {
                      const newImages = images.filter((_, i) => i !== index)
                      updateNestedData('gallery.images', newImages)
                    }}
                    className="p-1 rounded hover:bg-red-100 text-red-400"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <ImageCropEditor
                  key={index === loneIndex ? 'wide' : 'tall'}
                  value={index === loneIndex ? wideEditValue(img) : img}
                  onChange={(cropData) => {
                    const newImages = [...images]
                    newImages[index] = index === loneIndex
                      ? { ...img, url: cropData.url || img.url, wide: { cropX: cropData.cropX, cropY: cropData.cropY, cropWidth: cropData.cropWidth, cropHeight: cropData.cropHeight } }
                      : { ...cropData, ...(img.wide ? { wide: img.wide } : null) }
                    updateNestedData('gallery.images', newImages)
                  }}
                  aspectRatio={index === loneIndex ? LONE_ASPECT : 3/4}
                  containerWidth={240}
                  invitationId={invitationId || undefined}
                  label=""
                />
              </div>
            )})
          }

          return (
            <DndContext sensors={gallerySensors} collisionDetection={closestCenter} onDragEnd={handleGalleryDragEnd}>
              <SortableContext items={sortableIds} strategy={verticalListSortingStrategy}>
                {images.map((img, index) => (
                  <SortableGalleryCard
                    key={sortableIds[index]}
                    id={sortableIds[index]}
                    img={img}
                    index={index}
                    galleryIndex={getGalleryIndex(index)}
                    lone={index === loneIndex}
                    onDelete={() => {
                      const newImages = images.filter((_, i) => i !== index)
                      updateNestedData('gallery.images', newImages)
                    }}
                    onChange={(cropData) => {
                      const newImages = [...images]
                      newImages[index] = cropData
                      updateNestedData('gallery.images', newImages)
                    }}
                    invitationId={invitationId || undefined}
                    hdOption={data.gallery?.zoomEnabled === true}
                  />
                ))}
              </SortableContext>
            </DndContext>
          )
        })()}

        {(data.gallery?.images?.length || 0) < 30 && (
          <>
            <input
              ref={galleryFileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="hidden"
              onChange={(e) => handleGalleryFiles(e.target.files)}
            />
            <Button
              variant="outline"
              size="sm"
              disabled={!!galleryUploading}
              onClick={() => galleryFileRef.current?.click()}
              className="w-full"
            >
              <Plus className="w-4 h-4 mr-2" />
              {galleryUploading ? `올리는 중 ${galleryUploading.done}/${galleryUploading.total}` : '이미지 추가 (여러 장 선택 가능)'}
            </Button>
          </>
        )}
      </section>

      {/* 유튜브 영상 */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-gray-900">
            영상
          </h3>
          <Switch
            checked={data.youtube?.enabled ?? false}
            onCheckedChange={(checked) => updateNestedData('youtube.enabled', checked)}
          />
        </div>

        {data.youtube?.enabled && (
          <div className="space-y-3 p-4 bg-gray-50 rounded-lg">
            <div className="space-y-1.5">
              <Label className="text-xs">영상 제목</Label>
              <Input
                value={data.youtube?.title || ''}
                onChange={(e) => updateNestedData('youtube.title', e.target.value)}
                placeholder="우리의 웨딩 영상"
                className="text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">유튜브 URL</Label>
              <Input
                value={data.youtube?.url || ''}
                onChange={(e) => updateNestedData('youtube.url', e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... 또는 https://youtu.be/..."
                className="text-sm"
              />
            </div>
            {/* 미리보기 */}
            {data.youtube?.url && (() => {
              const url = data.youtube.url
              const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|youtube\.com\/live\/)([a-zA-Z0-9_-]+)/)
              const videoId = match?.[1]
              if (!videoId) return (
                <p className="text-xs text-red-500">올바른 유튜브 URL을 입력해주세요.</p>
              )
              return (
                <div className="aspect-video rounded-lg overflow-hidden bg-black">
                  <iframe
                    src={`https://www.youtube.com/embed/${videoId}`}
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              )
            })()}
          </div>
        )}
      </section>

      {/* 결혼식 정보 */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-gray-900">
          결혼식 정보
        </h3>

        {/* 날짜·시간 표시 토글 */}
        <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
          <div>
            <p className="text-sm font-medium">날짜 · 시간 표시</p>
          </div>
          <Switch
            checked={data.wedding.showDate !== false}
            onCheckedChange={(checked) => updateNestedData('wedding.showDate', checked)}
          />
        </div>

        {/* 날짜/시간 */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs">결혼식 날짜</Label>
            <Input
              type="date"
              value={data.wedding.date}
              onChange={(e) => updateNestedData('wedding.date', e.target.value)}
              onFocus={() => setActiveSection?.('wedding')}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">시간 표시</Label>
            <Input
              value={data.wedding.timeDisplay}
              onChange={(e) => updateNestedData('wedding.timeDisplay', e.target.value)}
              onFocus={() => setActiveSection?.('wedding')}
              placeholder="오후 12시"
            />
          </div>
        </div>
        <WeddingDateNote className="-mt-1" />

        {/* 날짜 표기 — 예식 일시의 큰 날짜 (영문 · 숫자) */}
        <div className="space-y-1.5">
          <Label className="text-xs">날짜 표기</Label>
          <div className="grid grid-cols-2 gap-2">
            {([
              { id: 'en', sample: 'January 9, 2027', label: '영문' },
              { id: 'num', sample: '2027. 01. 09', label: '숫자' },
            ] as const).map((o) => {
              const isSelected = (data.dateFormat || 'en') === o.id
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => { updateData({ dateFormat: o.id === 'en' ? undefined : o.id }); setActiveSection?.('date') }}
                  className="p-3 text-left transition-all rounded-lg"
                  style={{
                    border: `1.5px solid ${isSelected ? 'var(--ed-accent)' : 'var(--ed-border)'}`,
                    backgroundColor: isSelected ? 'var(--ed-accent-weak)' : 'var(--ed-surface)',
                  }}
                >
                  <div className="text-[16px] leading-snug" style={{ fontFamily: "'EB Garamond', 'Cormorant Garamond', serif", color: 'var(--ed-text)' }}>{o.sample}</div>
                  <div className="text-[11px] mt-1" style={{ color: 'var(--ed-text-muted)' }}>{o.label}</div>
                </button>
              )
            })}
          </div>
        </div>

        {/* 장소·오시는 길 표시 토글 */}
        <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
          <div>
            <p className="text-sm font-medium">장소 · 오시는 길 표시</p>
          </div>
          <Switch
            checked={data.wedding.showVenue !== false}
            onCheckedChange={(checked) => updateNestedData('wedding.showVenue', checked)}
          />
        </div>

        {/* 장소 */}
        <div className="space-y-1.5">
          <Label className="text-xs">예식장 이름</Label>
          <Input
            value={data.wedding.venue.name}
            onChange={(e) => updateNestedData('wedding.venue.name', e.target.value)}
            onFocus={() => setActiveSection?.('venue')}
            placeholder="더채플앳청담"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">홀 이름</Label>
          <Input
            value={data.wedding.venue.hall}
            onChange={(e) => updateNestedData('wedding.venue.hall', e.target.value)}
            onFocus={() => setActiveSection?.('venue')}
            placeholder="그랜드볼룸"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">주소</Label>
          <Input
            value={data.wedding.venue.address}
            onChange={(e) => updateNestedData('wedding.venue.address', e.target.value)}
            onFocus={() => setActiveSection?.('venue')}
            placeholder="서울시 강남구..."
          />
        </div>

        {/* 오시는 길 안내 */}
        <div className="pt-3 border-t space-y-3">
          <p className="text-xs font-medium text-gray-700">오시는 길 안내</p>

          {/* 버스 */}
          <div className="border rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium flex items-center gap-1.5">
                <BusIcon size={14} color="#8B7E74" /> 버스
              </Label>
              <Switch
                checked={data.wedding.directions?.bus?.enabled ?? false}
                onCheckedChange={(checked) => updateNestedData('wedding.directions.bus.enabled', checked)}
              />
            </div>
            {data.wedding.directions?.bus?.enabled && (
              <div className="space-y-2">
                <Input
                  value={data.wedding.directions?.bus?.lines || ''}
                  onChange={(e) => updateNestedData('wedding.directions.bus.lines', e.target.value)}
                  placeholder="143, 240, 463 / 3412, 4412"
                  className="text-sm"
                />
                <Input
                  value={data.wedding.directions?.bus?.stop || ''}
                  onChange={(e) => updateNestedData('wedding.directions.bus.stop', e.target.value)}
                  placeholder="청담사거리 정류장 하차 후 도보 5분"
                  className="text-sm"
                />
              </div>
            )}
          </div>

          {/* 지하철 */}
          <div className="border rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium flex items-center gap-1.5">
                <SubwayIcon size={14} color="#8B7E74" /> 지하철
              </Label>
              <Switch
                checked={data.wedding.directions?.subway?.enabled ?? false}
                onCheckedChange={(checked) => updateNestedData('wedding.directions.subway.enabled', checked)}
              />
            </div>
            {data.wedding.directions?.subway?.enabled && (
              <div className="space-y-3">
                {/* 다중 노선 지원 */}
                {(data.wedding.directions?.subway?.lines && data.wedding.directions.subway.lines.length > 0) ? (
                  // 다중 노선 모드
                  <>
                    {data.wedding.directions.subway.lines.map((subwayLine, idx) => (
                      <div key={idx} className="relative">
                        <div className="grid grid-cols-3 gap-2">
                          <Input
                            value={subwayLine.line || ''}
                            onChange={(e) => {
                              const newLines = [...(data.wedding.directions?.subway?.lines || [])]
                              newLines[idx] = { ...newLines[idx], line: e.target.value }
                              updateNestedData('wedding.directions.subway.lines', newLines)
                            }}
                            placeholder="7호선"
                            className="text-sm"
                          />
                          <Input
                            value={subwayLine.station || ''}
                            onChange={(e) => {
                              const newLines = [...(data.wedding.directions?.subway?.lines || [])]
                              newLines[idx] = { ...newLines[idx], station: e.target.value }
                              updateNestedData('wedding.directions.subway.lines', newLines)
                            }}
                            placeholder="청담역"
                            className="text-sm"
                          />
                          <div className="flex gap-1">
                            <Input
                              value={subwayLine.exit || ''}
                              onChange={(e) => {
                                const newLines = [...(data.wedding.directions?.subway?.lines || [])]
                                newLines[idx] = { ...newLines[idx], exit: e.target.value }
                                updateNestedData('wedding.directions.subway.lines', newLines)
                              }}
                              placeholder="9번 출구"
                              className="text-sm flex-1"
                            />
                            {(data.wedding.directions?.subway?.lines?.length || 0) > 1 && (
                              <button
                                onClick={() => {
                                  const newLines = data.wedding.directions?.subway?.lines?.filter((_, i) => i !== idx) || []
                                  updateNestedData('wedding.directions.subway.lines', newLines)
                                }}
                                className="p-1.5 rounded hover:bg-red-100 text-red-400 shrink-0"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const newLines = [...(data.wedding.directions?.subway?.lines || []), { line: '', station: '', exit: '' }]
                        updateNestedData('wedding.directions.subway.lines', newLines)
                      }}
                      className="w-full text-xs"
                    >
                      <Plus className="w-3 h-3 mr-1" />
                      지하철 노선 추가
                    </Button>
                  </>
                ) : (
                  // 단일 노선 모드 (기존 데이터 호환성 + 다중 노선 전환)
                  <>
                    <div className="grid grid-cols-3 gap-2">
                      <Input
                        value={data.wedding.directions?.subway?.line || ''}
                        onChange={(e) => updateNestedData('wedding.directions.subway.line', e.target.value)}
                        placeholder="7호선"
                        className="text-sm"
                      />
                      <Input
                        value={data.wedding.directions?.subway?.station || ''}
                        onChange={(e) => updateNestedData('wedding.directions.subway.station', e.target.value)}
                        placeholder="청담역"
                        className="text-sm"
                      />
                      <Input
                        value={data.wedding.directions?.subway?.exit || ''}
                        onChange={(e) => updateNestedData('wedding.directions.subway.exit', e.target.value)}
                        placeholder="9번 출구"
                        className="text-sm"
                      />
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        // 기존 단일 노선 데이터를 다중 노선 배열로 변환
                        const currentLine = {
                          line: data.wedding.directions?.subway?.line || '',
                          station: data.wedding.directions?.subway?.station || '',
                          exit: data.wedding.directions?.subway?.exit || ''
                        }
                        const hasData = currentLine.line || currentLine.station || currentLine.exit
                        const newLines = hasData
                          ? [currentLine, { line: '', station: '', exit: '' }]
                          : [{ line: '', station: '', exit: '' }]
                        updateNestedData('wedding.directions.subway.lines', newLines)
                      }}
                      className="w-full text-xs"
                    >
                      <Plus className="w-3 h-3 mr-1" />
                      지하철 노선 추가
                    </Button>
                  </>
                )}
                {/* 도보 안내 (공통) */}
                <Input
                  value={data.wedding.directions?.subway?.walk || ''}
                  onChange={(e) => updateNestedData('wedding.directions.subway.walk', e.target.value)}
                  placeholder="도보 약 7분 / 택시 약 3분"
                  className="text-sm"
                />
              </div>
            )}
          </div>

          {/* 고속버스 */}
          <div className="border rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium flex items-center gap-1.5">
                <ExpressBusIcon size={14} color="#8B7E74" /> 고속버스
              </Label>
              <Switch
                checked={data.wedding.directions?.expressBus?.enabled ?? false}
                onCheckedChange={(checked) => updateNestedData('wedding.directions.expressBus.enabled', checked)}
              />
            </div>
            {data.wedding.directions?.expressBus?.enabled && (
              <div className="space-y-2">
                {(data.wedding.directions?.expressBus?.stops && data.wedding.directions.expressBus.stops.length > 0) ? (
                  <>
                    {data.wedding.directions.expressBus.stops.map((item, idx) => (
                      <div key={idx} className="space-y-1.5 p-2 bg-gray-50 rounded">
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-gray-400 w-4 shrink-0">{idx + 1}</span>
                          <Input
                            value={item.stop || ''}
                            onChange={(e) => {
                              const newStops = [...(data.wedding.directions?.expressBus?.stops || [])]
                              newStops[idx] = { ...newStops[idx], stop: e.target.value }
                              updateNestedData('wedding.directions.expressBus.stops', newStops)
                            }}
                            placeholder="원주시외버스터미널 하차"
                            className="text-sm flex-1"
                          />
                        </div>
                        <div className="flex gap-1 pl-5">
                          <Input
                            value={item.note || ''}
                            onChange={(e) => {
                              const newStops = [...(data.wedding.directions?.expressBus?.stops || [])]
                              newStops[idx] = { ...newStops[idx], note: e.target.value }
                              updateNestedData('wedding.directions.expressBus.stops', newStops)
                            }}
                            placeholder="터미널에서 택시 약 10분"
                            className="text-sm flex-1"
                          />
                          {(data.wedding.directions?.expressBus?.stops?.length || 0) > 1 && (
                            <button
                              onClick={() => {
                                const newStops = data.wedding.directions?.expressBus?.stops?.filter((_, i) => i !== idx) || []
                                updateNestedData('wedding.directions.expressBus.stops', newStops)
                              }}
                              className="p-1.5 rounded hover:bg-red-100 text-red-400 shrink-0"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const newStops = [...(data.wedding.directions?.expressBus?.stops || []), { stop: '', note: '' }]
                        updateNestedData('wedding.directions.expressBus.stops', newStops)
                      }}
                      className="w-full text-xs"
                    >
                      <Plus className="w-3 h-3 mr-1" />
                      고속버스 노선 추가
                    </Button>
                  </>
                ) : (
                  <>
                    <Input
                      value={data.wedding.directions?.expressBus?.stop || ''}
                      onChange={(e) => updateNestedData('wedding.directions.expressBus.stop', e.target.value)}
                      placeholder="원주시외버스터미널 하차"
                      className="text-sm"
                    />
                    <Input
                      value={data.wedding.directions?.expressBus?.note || ''}
                      onChange={(e) => updateNestedData('wedding.directions.expressBus.note', e.target.value)}
                      placeholder="터미널에서 택시 약 10분"
                      className="text-sm"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const currentStop = data.wedding.directions?.expressBus?.stop || ''
                        const currentNote = data.wedding.directions?.expressBus?.note || ''
                        const hasData = currentStop || currentNote
                        const newStops = hasData
                          ? [{ stop: currentStop, note: currentNote }, { stop: '', note: '' }]
                          : [{ stop: '', note: '' }]
                        updateNestedData('wedding.directions.expressBus.stops', newStops)
                      }}
                      className="w-full text-xs"
                    >
                      <Plus className="w-3 h-3 mr-1" />
                      고속버스 노선 추가
                    </Button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* 기차 */}
          <div className="border rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium flex items-center gap-1.5">
                <TrainIcon size={14} color="#8B7E74" /> 기차 (KTX/SRT)
              </Label>
              <Switch
                checked={data.wedding.directions?.train?.enabled ?? false}
                onCheckedChange={(checked) => updateNestedData('wedding.directions.train.enabled', checked)}
              />
            </div>
            {data.wedding.directions?.train?.enabled && (
              <div className="space-y-2">
                {(data.wedding.directions?.train?.stations && data.wedding.directions.train.stations.length > 0) ? (
                  <>
                    {data.wedding.directions.train.stations.map((item, idx) => (
                      <div key={idx} className="space-y-1.5 p-2 bg-gray-50 rounded">
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-gray-400 w-4 shrink-0">{idx + 1}</span>
                          <Input
                            value={item.station || ''}
                            onChange={(e) => {
                              const newStations = [...(data.wedding.directions?.train?.stations || [])]
                              newStations[idx] = { ...newStations[idx], station: e.target.value }
                              updateNestedData('wedding.directions.train.stations', newStations)
                            }}
                            placeholder="동대구역 하차"
                            className="text-sm flex-1"
                          />
                        </div>
                        <div className="flex gap-1 pl-5">
                          <Input
                            value={item.note || ''}
                            onChange={(e) => {
                              const newStations = [...(data.wedding.directions?.train?.stations || [])]
                              newStations[idx] = { ...newStations[idx], note: e.target.value }
                              updateNestedData('wedding.directions.train.stations', newStations)
                            }}
                            placeholder="역에서 택시 약 15분"
                            className="text-sm flex-1"
                          />
                          {(data.wedding.directions?.train?.stations?.length || 0) > 1 && (
                            <button
                              onClick={() => {
                                const newStations = data.wedding.directions?.train?.stations?.filter((_, i) => i !== idx) || []
                                updateNestedData('wedding.directions.train.stations', newStations)
                              }}
                              className="p-1.5 rounded hover:bg-red-100 text-red-400 shrink-0"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const newStations = [...(data.wedding.directions?.train?.stations || []), { station: '', note: '' }]
                        updateNestedData('wedding.directions.train.stations', newStations)
                      }}
                      className="w-full text-xs"
                    >
                      <Plus className="w-3 h-3 mr-1" />
                      기차역 추가
                    </Button>
                  </>
                ) : (
                  <>
                    <Input
                      value={data.wedding.directions?.train?.station || ''}
                      onChange={(e) => updateNestedData('wedding.directions.train.station', e.target.value)}
                      placeholder="동대구역 하차"
                      className="text-sm"
                    />
                    <Input
                      value={data.wedding.directions?.train?.note || ''}
                      onChange={(e) => updateNestedData('wedding.directions.train.note', e.target.value)}
                      placeholder="역에서 택시 약 15분"
                      className="text-sm"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const currentStation = data.wedding.directions?.train?.station || ''
                        const currentNote = data.wedding.directions?.train?.note || ''
                        const hasData = currentStation || currentNote
                        const newStations = hasData
                          ? [{ station: currentStation, note: currentNote }, { station: '', note: '' }]
                          : [{ station: '', note: '' }]
                        updateNestedData('wedding.directions.train.stations', newStations)
                      }}
                      className="w-full text-xs"
                    >
                      <Plus className="w-3 h-3 mr-1" />
                      기차역 추가
                    </Button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* 주차 */}
          <div className="border rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium flex items-center gap-1.5">
                <ParkingIcon size={14} color="#8B7E74" /> 주차 안내
              </Label>
              <Switch
                checked={data.wedding.directions?.parking?.enabled ?? false}
                onCheckedChange={(checked) => updateNestedData('wedding.directions.parking.enabled', checked)}
              />
            </div>
            {data.wedding.directions?.parking?.enabled && (
              <div className="space-y-2">
                <Input
                  value={data.wedding.directions?.parking?.capacity || ''}
                  onChange={(e) => updateNestedData('wedding.directions.parking.capacity', e.target.value)}
                  placeholder="지하 2~4층 주차 가능 (200대)"
                  className="text-sm"
                />
                <Input
                  value={data.wedding.directions?.parking?.free || ''}
                  onChange={(e) => updateNestedData('wedding.directions.parking.free', e.target.value)}
                  placeholder="주차권 2시간 무료 (안내데스크 수령)"
                  className="text-sm"
                />
                <Input
                  value={data.wedding.directions?.parking?.note || ''}
                  onChange={(e) => updateNestedData('wedding.directions.parking.note', e.target.value)}
                  placeholder="주말 혼잡하오니 대중교통 이용을 권장드립니다."
                  className="text-sm"
                />
              </div>
            )}
          </div>

          {/* 추가 안내사항 */}
          <div className="border rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium">추가 안내사항</Label>
              <Switch
                checked={data.wedding.directions?.extraInfoEnabled ?? false}
                onCheckedChange={(checked) => updateNestedData('wedding.directions.extraInfoEnabled', checked)}
              />
            </div>
            {data.wedding.directions?.extraInfoEnabled && (
              <Textarea
                value={data.wedding.directions?.extraInfoText || ''}
                onChange={(e) => updateNestedData('wedding.directions.extraInfoText', e.target.value)}
                placeholder="예: 주차권은 안내데스크에서 수령 / 혼잡 시간대는 대중교통 추천 / 예식장 입구는 ○○문입니다"
                rows={3}
                className="text-sm resize-none"
              />
            )}
          </div>
        </div>
      </section>

      {/* 결혼식 안내 */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-gray-900">
          결혼식 안내
        </h3>

        {/* 섹션 전체 ON/OFF */}
        <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
          <Label className="text-sm font-medium">결혼식 안내 섹션 표시</Label>
          <Switch
            checked={data.weddingInfo?.enabled ?? true}
            onCheckedChange={(checked) => updateNestedData('weddingInfo.enabled', checked)}
          />
        </div>

        {data.weddingInfo?.enabled !== false && (
          <>
          <SortableList
            items={data.weddingInfo?.itemOrder || DEFAULT_ITEM_ORDER}
            onReorder={handleInfoItemReorder}
            renderDragOverlay={(activeId) => {
              const config = PARENTS_INFO_ITEMS_CONFIG.find(c => c.key === activeId)
              if (config) {
                return (
                  <div className="p-3 bg-white">
                    <span className="text-xs font-medium flex items-center gap-1.5">
                      {renderSvgIcon(`svg:${config.iconKey}`, { size: 14, color: '#8B7E74' })}
                      {config.label}
                    </span>
                  </div>
                )
              }
              if (activeId.startsWith('custom-')) {
                const customId = activeId.replace('custom-', '')
                const custom = data.weddingInfo?.customItems?.find(c => c.id === customId)
                return (
                  <div className="p-3 bg-white">
                    <span className="text-xs font-medium flex items-center gap-1">
                      {renderSvgIcon(custom?.emoji || '', { size: 14, color: '#8B7E74' }) || (custom?.emoji || '📌')}
                      {' '}{custom?.title || '사용자 안내'}
                    </span>
                  </div>
                )
              }
              return null
            }}
          >
            <div className="space-y-3">
              {(data.weddingInfo?.itemOrder || DEFAULT_ITEM_ORDER).map((itemKey) => {
                // 커스텀 항목 처리
                if (itemKey.startsWith('custom-')) {
                  const customId = itemKey.replace('custom-', '')
                  const customItems = data.weddingInfo?.customItems || []
                  const customIdx = customItems.findIndex(c => c.id === customId)
                  const custom = customIdx >= 0 ? customItems[customIdx] : null
                  if (!custom) return null

                  return (
                    <SortableItem key={itemKey} id={itemKey}>
                      <div className="border rounded-lg p-3 space-y-2 bg-white hover:border-gray-300 transition-colors">
                        <div className="flex items-center justify-between gap-2">
                          <Label className="text-xs font-medium flex items-center gap-1">
                            {renderSvgIcon(custom.emoji || '', { size: 14, color: '#8B7E74' }) || (custom.emoji || '📌')}
                            {' '}{custom.title || '사용자 안내'}
                          </Label>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => {
                                const newItems = customItems.filter(c => c.id !== customId)
                                updateNestedData('weddingInfo.customItems', newItems)
                                const newOrder = (data.weddingInfo?.itemOrder || DEFAULT_ITEM_ORDER).filter(k => k !== itemKey)
                                updateNestedData('weddingInfo.itemOrder', newOrder)
                              }}
                              className="p-1 rounded hover:bg-red-100 text-red-400"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                            <Switch
                              checked={custom.enabled ?? false}
                              onCheckedChange={(checked) => updateNestedData(`weddingInfo.customItems.${customIdx}.enabled`, checked)}
                            />
                          </div>
                        </div>

                        {custom.enabled && (
                          <div className="space-y-2">
                            <div className="grid grid-cols-[1fr_auto] gap-2">
                              <Input
                                value={custom.title || ''}
                                onChange={(e) => updateNestedData(`weddingInfo.customItems.${customIdx}.title`, e.target.value)}
                                placeholder="안내 제목"
                                className="text-sm"
                              />
                              <IconPickerButton
                                value={custom.emoji || ''}
                                onChange={(v) => updateNestedData(`weddingInfo.customItems.${customIdx}.emoji`, v)}
                              />
                            </div>
                            <Textarea
                              value={custom.content || ''}
                              onChange={(e) => updateNestedData(`weddingInfo.customItems.${customIdx}.content`, e.target.value)}
                              placeholder="안내 내용을 입력하세요"
                              rows={3}
                              className="text-sm"
                            />
                            {renderInfoPhoto(`weddingInfo.customItems.${customIdx}.image`, custom.image)}
                          </div>
                        )}
                      </div>
                    </SortableItem>
                  )
                }

                // 기본 항목 처리
                const config = PARENTS_INFO_ITEMS_CONFIG.find(c => c.key === itemKey)
                if (!config) return null

                const weddingInfo = data.weddingInfo || {}
                const itemData = weddingInfo[itemKey as keyof typeof weddingInfo]
                const isEnabled = typeof itemData === 'object' && itemData !== null && 'enabled' in itemData ? itemData.enabled : false

                const placeholders: Record<string, string> = {
                  flowerGift: '예식 후 하객분들께 감사의 마음을 전하기 위해...',
                  wreath: '축하의 마음만으로도 충분히 감사하여...',
                  flowerChild: '예식 중 사랑스러운 화동 입장이 예정되어 있습니다...',
                  reception: '피로연 자리를 마련하였습니다...',
                  photoBooth: '소중한 하루를 오래 기억할 수 있도록...',
                }

                return (
                  <SortableItem key={itemKey} id={itemKey}>
                    <div className="border rounded-lg p-3 space-y-2 bg-white hover:border-gray-300 transition-colors">
                      <div className="flex items-center justify-between gap-2">
                        <Label className="text-xs font-medium flex items-center gap-1.5">
                          {renderSvgIcon(`svg:${config.iconKey}`, { size: 14, color: '#8B7E74' })}
                          {config.label}
                        </Label>
                        <Switch
                          checked={isEnabled ?? false}
                          onCheckedChange={(checked) => updateNestedData(`weddingInfo.${itemKey}.enabled`, checked)}
                        />
                      </div>

                      {isEnabled && (
                        <div className="space-y-2">
                          {itemKey !== 'shuttle' && (
                            <Textarea
                              value={(itemData as { content?: string })?.content || ''}
                              onChange={(e) => updateNestedData(`weddingInfo.${itemKey}.content`, e.target.value)}
                              placeholder={placeholders[itemKey] || '안내 내용을 입력하세요'}
                              rows={3}
                              className="text-sm"
                            />
                          )}

                          {itemKey === 'reception' && (
                            <div className="grid grid-cols-2 gap-2">
                              <div className="space-y-1">
                                <Label className="text-[10px]">장소</Label>
                                <Input
                                  value={data.weddingInfo?.reception?.venue || ''}
                                  onChange={(e) => updateNestedData('weddingInfo.reception.venue', e.target.value)}
                                  placeholder="피로연 장소"
                                  className="text-sm"
                                />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-[10px]">일시</Label>
                                <Input
                                  value={data.weddingInfo?.reception?.datetime || ''}
                                  onChange={(e) => updateNestedData('weddingInfo.reception.datetime', e.target.value)}
                                  placeholder="0년 0월 0일 오후 0시"
                                  className="text-sm"
                                />
                              </div>
                            </div>
                          )}

                          {itemKey === 'shuttle' && (
                            <div className="space-y-3 pt-2">
                              <div className="grid grid-cols-2 gap-2">
                                <div className="space-y-1">
                                  <Label className="text-[10px]">출발 일시</Label>
                                  <Input
                                    value={data.weddingInfo?.shuttle?.departureDate || ''}
                                    onChange={(e) => updateNestedData('weddingInfo.shuttle.departureDate', e.target.value)}
                                    placeholder="2027년 1월 9일"
                                    className="text-sm"
                                  />
                                </div>
                                <div className="space-y-1">
                                  <Label className="text-[10px]">출발 시간</Label>
                                  <Input
                                    value={data.weddingInfo?.shuttle?.departureTime || ''}
                                    onChange={(e) => updateNestedData('weddingInfo.shuttle.departureTime', e.target.value)}
                                    placeholder="오전 10시"
                                    className="text-sm"
                                  />
                                </div>
                              </div>
                              <div className="space-y-1">
                                <Label className="text-[10px]">탑승 장소</Label>
                                <Input
                                  value={data.weddingInfo?.shuttle?.departureLocation || ''}
                                  onChange={(e) => updateNestedData('weddingInfo.shuttle.departureLocation', e.target.value)}
                                  placeholder="서울시 강남구 청담역 9번 출구"
                                  className="text-sm"
                                />
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <div className="space-y-1">
                                  <Label className="text-[10px]">복귀 시간</Label>
                                  <Input
                                    value={data.weddingInfo?.shuttle?.returnTime || ''}
                                    onChange={(e) => updateNestedData('weddingInfo.shuttle.returnTime', e.target.value)}
                                    placeholder="오후 5시"
                                    className="text-sm"
                                  />
                                </div>
                                <div className="space-y-1">
                                  <Label className="text-[10px]">차량 번호</Label>
                                  <Input
                                    value={data.weddingInfo?.shuttle?.vehicleNumber || ''}
                                    onChange={(e) => updateNestedData('weddingInfo.shuttle.vehicleNumber', e.target.value)}
                                    placeholder="전세버스 1234호"
                                    className="text-sm"
                                  />
                                </div>
                              </div>
                            </div>
                          )}

                          {renderInfoPhoto(`weddingInfo.${itemKey}.image`, (itemData as { image?: { url: string; cropX: number; cropY: number; cropWidth: number; cropHeight: number } })?.image)}
                        </div>
                      )}
                    </div>
                  </SortableItem>
                )
              })}
            </div>
          </SortableList>

          {/* 사용자 정의 안내 항목 추가 버튼 */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const customItems = [...(data.weddingInfo?.customItems || [])]
              const newId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
              customItems.push({ id: newId, enabled: true, title: '', content: '', emoji: 'svg:pin' })
              updateNestedData('weddingInfo.customItems', customItems)
              const currentOrder = data.weddingInfo?.itemOrder || DEFAULT_ITEM_ORDER
              updateNestedData('weddingInfo.itemOrder', [...currentOrder, `custom-${newId}`])
            }}
            className="w-full"
          >
            <Plus className="w-4 h-4 mr-2" />
            안내 항목 추가
          </Button>
          </>
        )}
      </section>

      {/* RSVP (참석의사전달) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-gray-900">
            RSVP (참석의사전달)
          </h3>
          <Switch
            checked={data.rsvpEnabled !== false}
            onCheckedChange={(checked) => updateData({ rsvpEnabled: checked })}
          />
        </div>

        <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-lg">
          <Switch
            checked={data.sharedRsvpEnabled ?? false}
            onCheckedChange={(checked) => updateData({ sharedRsvpEnabled: checked })}
          />
          <span className="text-sm text-gray-700">별도 RSVP 링크 (RSVP 폼만 공유)</span>
        </div>
        <SharedRsvpLinkField
          enabled={data.sharedRsvpEnabled ?? false}
          invitationId={invitationId || undefined}
          shareTitle={data.sharedRsvpShareTitle}
          shareDesc={data.sharedRsvpShareDesc}
          shareImage={data.sharedRsvpShareImage}
          pagePhoto={data.sharedRsvpPhoto}
          pagePhotoCrop={data.sharedRsvpPhotoCrop}
          onShareChange={(p) => updateData(
            'shareTitle' in p ? { sharedRsvpShareTitle: p.shareTitle }
              : 'shareDesc' in p ? { sharedRsvpShareDesc: p.shareDesc }
              : 'shareImage' in p ? { sharedRsvpShareImage: p.shareImage }
              : 'pagePhoto' in p ? { sharedRsvpPhoto: p.pagePhoto }
            : { sharedRsvpPhotoCrop: p.pagePhotoCrop }
          )}
        />

        {/* 참석 여부 안내 방식 — 입력 항목 설정과 별개라 따로 */}
        {data.rsvpEnabled !== false && (
          <div className="p-4 bg-gray-50 rounded-lg space-y-2">
            <p className="text-sm font-medium text-gray-900">참석 여부 안내 방식</p>
            {([
              { value: 'bottom', label: '기본｜하단 팝업형', desc: '청첩장 하단에 도달하면 참석 여부 입력창이 나타납니다.' },
              { value: 'date', label: '옵션 1｜예식 일정부터 안내', desc: '예식 일정부터 화면 하단에 버튼이 고정되며, 미응답 시 청첩장 하단에서 입력창이 나타납니다.' },
              { value: 'venue', label: '옵션 2｜예식 장소부터 안내', desc: '예식 장소 다음에 참석 여부 버튼이 생성되며, 미응답 시 청첩장 하단에서 입력창이 나타납니다.' },
            ] as const).map((opt) => {
              const selected = (data.rsvpGuide || 'bottom') === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateData({ rsvpGuide: opt.value === 'bottom' ? undefined : opt.value })}
                  className="w-full flex items-start gap-3 p-3 text-left rounded-lg transition-colors"
                  style={{ backgroundColor: 'var(--ed-surface, #fff)', boxShadow: selected ? 'inset 0 0 0 1.5px var(--ed-accent, #1F1D1A)' : 'inset 0 0 0 1px var(--ed-border, #E5E5E5)' }}
                >
                  <span
                    aria-hidden
                    className="mt-0.5 flex-shrink-0 rounded-full"
                    style={{ width: 16, height: 16, boxShadow: selected ? 'inset 0 0 0 5px var(--ed-accent, #1F1D1A)' : 'inset 0 0 0 1.5px var(--ed-border-strong, #BDBDBD)' }}
                  />
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-medium" style={{ color: 'var(--ed-text)' }}>{opt.label}</span>
                    <span className="block text-xs mt-0.5" style={{ color: 'var(--ed-text-muted)' }}>{opt.desc}</span>
                  </span>
                  <RsvpGuideFigure kind={opt.value} />
                </button>
              )
            })}
          </div>
        )}

        {data.rsvpEnabled !== false && (
          <div className="space-y-3 p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center gap-3">
              <Switch
                checked={data.rsvpMealOption ?? false}
                onCheckedChange={(checked) => updateData({ rsvpMealOption: checked })}
              />
              <span className="text-sm text-gray-700">식사 여부 입력 허용</span>
            </div>
            {data.rsvpMealOption && (
              <Input
                value={data.rsvpOptionTitles?.meal ?? ''}
                onChange={(e) => updateData({ rsvpOptionTitles: { ...data.rsvpOptionTitles, meal: e.target.value } })}
                placeholder="식사 여부"
                aria-label="식사 여부 제목"
                className="text-sm bg-white ml-12 w-[calc(100%-3rem)]"
              />
            )}
            <div className="flex items-center gap-3">
              <Switch
                checked={data.rsvpShuttleOption ?? false}
                onCheckedChange={(checked) => updateData({ rsvpShuttleOption: checked })}
              />
              <span className="text-sm text-gray-700">대절버스 이용 여부 입력 허용</span>
            </div>
            {data.rsvpShuttleOption && (
              <Input
                value={data.rsvpOptionTitles?.shuttle ?? ''}
                onChange={(e) => updateData({ rsvpOptionTitles: { ...data.rsvpOptionTitles, shuttle: e.target.value } })}
                placeholder="대절버스 이용 여부"
                aria-label="대절버스 이용 여부 제목"
                className="text-sm bg-white ml-12 w-[calc(100%-3rem)]"
              />
            )}
            <div className="flex items-center gap-3">
              <Switch
                checked={data.rsvpAfterPartyOption ?? false}
                onCheckedChange={(checked) => updateData({ rsvpAfterPartyOption: checked })}
              />
              <span className="text-sm text-gray-700">애프터파티 참석 여부 입력 허용</span>
            </div>
            {data.rsvpAfterPartyOption && (
              <Input
                value={data.rsvpOptionTitles?.afterParty ?? ''}
                onChange={(e) => updateData({ rsvpOptionTitles: { ...data.rsvpOptionTitles, afterParty: e.target.value } })}
                placeholder="애프터파티 참석 여부"
                aria-label="애프터파티 참석 여부 제목"
                className="text-sm bg-white ml-12 w-[calc(100%-3rem)]"
              />
            )}
            <div className="flex items-center gap-3">
              <Switch
                checked={data.rsvpPhoneOption ?? false}
                onCheckedChange={(checked) => updateData({ rsvpPhoneOption: checked })}
              />
              <span className="text-sm text-gray-700">연락처 뒷자리 4자리 입력</span>
            </div>
            <div className="flex items-center gap-3">
              <Switch
                checked={data.rsvpSideDetail ?? false}
                onCheckedChange={(checked) => updateData({ rsvpSideDetail: checked })}
              />
              <span className="text-sm text-gray-700">부모님 하객 구분 (아버지/어머니)</span>
            </div>
            {data.rsvpSideDetail && (
              <div className="pl-4 space-y-2 border-l-2 border-gray-200">
                <p className="text-xs text-gray-500">표시할 항목 선택</p>
                {[
                  { key: 'groomSelf' as const, label: '신랑' },
                  { key: 'groomFather' as const, label: '신랑 아버지' },
                  { key: 'groomMother' as const, label: '신랑 어머니' },
                  { key: 'brideSelf' as const, label: '신부' },
                  { key: 'brideFather' as const, label: '신부 아버지' },
                  { key: 'brideMother' as const, label: '신부 어머니' },
                ].map(item => (
                  <label key={item.key} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={data.rsvpSideDetailOptions?.[item.key] ?? true}
                      onChange={(e) => updateData({ rsvpSideDetailOptions: { ...data.rsvpSideDetailOptions, [item.key]: e.target.checked } })}
                      className="w-3.5 h-3.5 rounded border-gray-300"
                    />
                    <span className="text-xs text-gray-600">{item.label}</span>
                  </label>
                ))}
              </div>
            )}
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">참석 여부 창 부제목</Label>
              <input
                className="w-full px-3 py-2 rounded-md border text-sm outline-none"
                value={data.rsvpCaption ?? DEFAULT_RSVP_CAPTION}
                onChange={(e) => updateData({ rsvpCaption: e.target.value })}
                placeholder={DEFAULT_RSVP_CAPTION}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">참석 여부 창 제목</Label>
              <Textarea
                value={data.rsvpTitle ?? DEFAULT_RSVP_TITLE}
                onChange={(e) => updateData({ rsvpTitle: e.target.value })}
                placeholder={DEFAULT_RSVP_TITLE}
                rows={2}
                className="resize-none"
              />
              <p className="text-[11px]" style={{ color: 'var(--ed-text-muted)' }}>비워 두면 하객 화면에 표시되지 않습니다.</p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">축하 메시지 안내 문구</Label>
              <input
                className="w-full px-3 py-2 rounded-md border text-sm outline-none"
                value={data.rsvpMessagePlaceholder ?? ''}
                onChange={(e) => updateData({ rsvpMessagePlaceholder: e.target.value })}
                placeholder="기본: 신랑신부에게 전할 메시지를 남겨주세요"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">안내 문구</Label>
              <Textarea
                value={data.rsvpNotice ?? ''}
                onChange={(e) => updateData({ rsvpNotice: e.target.value })}
                placeholder="예) 소규모로 진행되는 예식입니다.&#10;참석 여부를 미리 알려주시면 감사하겠습니다."
                rows={2}
                className="resize-none"
              />
            </div>
          </div>
        )}
      </section>

      {/* 계좌 안내 */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-gray-900">
          계좌 안내
        </h3>

        {/* ON/OFF 토글 */}
        <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
          <div>
            <p className="text-sm font-medium">계좌 안내 표시</p>
          </div>
          <Switch
            checked={data.accounts?.enabled !== false}
            onCheckedChange={(checked) => updateNestedData('accounts.enabled', checked)}
          />
        </div>
        {data.accounts?.enabled !== false && (
          <AccountRevealField value={data.accountReveal} weddingDate={data.wedding?.date} onChange={(v) => updateData({ accountReveal: v })} />
        )}

        {data.accounts?.enabled !== false && (
          <div className="space-y-1.5">
            <Label className="text-xs">안내 문구</Label>
            <Textarea
              value={data.accountsNote ?? DEFAULT_ACCOUNTS_NOTE}
              onChange={(e) => updateData({ accountsNote: e.target.value })}
              onFocus={() => setActiveSection?.('account')}
              placeholder={DEFAULT_ACCOUNTS_NOTE}
              rows={2}
              className="resize-none text-sm"
            />
            <p className="text-[11px]" style={{ color: 'var(--ed-text-muted)' }}>비워 두면 하객 화면에 표시되지 않습니다.</p>
          </div>
        )}

        {data.accounts?.enabled !== false && (
          <div className="p-4 rounded-lg space-y-4" style={{ backgroundColor: 'var(--ed-surface-2)' }}>
            <p className="text-sm font-semibold" style={{ color: 'var(--ed-text)' }}>
              {data.sender.side === 'bride' ? '신부측' : '신랑측'}
            </p>

            {/* 슬롯 0: 본인 (신랑 or 신부) */}
            {(() => {
              const list = data.accounts?.list || []
              const slot0 = list[0] || { name: '', bank: '', accountNumber: '' }
              const slot1 = list[1] || { name: '', bank: '', accountNumber: '' }
              const slot2 = list[2] || { name: '', bank: '', accountNumber: '' }

              const updateSlot = (slotIndex: number, field: string, value: string) => {
                const newList = [...list]
                while (newList.length <= slotIndex) {
                  newList.push({ name: '', bank: '', accountNumber: '' })
                }
                newList[slotIndex] = { ...newList[slotIndex], [field]: value }
                updateNestedData('accounts.list', newList)
              }

              const sideLabel = data.sender.side === 'bride' ? '신부' : '신랑'

              return (
                <div className="space-y-4">
                  {/* 본인 계좌 */}
                  <div className="space-y-2">
                    <span className="text-xs font-medium text-gray-700">{sideLabel} 계좌</span>
                    <div className="grid grid-cols-3 gap-2">
                      <Input value={slot0.bank} onChange={(e) => updateSlot(0, 'bank', e.target.value)} onFocus={() => setActiveSection?.('accounts')} placeholder="은행" className="text-sm" />
                      <Input value={slot0.accountNumber} onChange={(e) => updateSlot(0, 'accountNumber', e.target.value)} onFocus={() => setActiveSection?.('accounts')} placeholder="계좌번호" className="text-sm" />
                      <Input value={slot0.name} onChange={(e) => updateSlot(0, 'name', e.target.value)} onFocus={() => setActiveSection?.('accounts')} placeholder="예금주" className="text-sm" />
                    </div>
                  </div>

                  {/* 아버지 계좌 */}
                  <div className="space-y-2">
                    <span className="text-xs font-medium text-gray-700">아버지 계좌</span>
                    <div className="grid grid-cols-3 gap-2">
                      <Input value={slot1.bank} onChange={(e) => updateSlot(1, 'bank', e.target.value)} onFocus={() => setActiveSection?.('accounts')} placeholder="은행" className="text-sm" />
                      <Input value={slot1.accountNumber} onChange={(e) => updateSlot(1, 'accountNumber', e.target.value)} onFocus={() => setActiveSection?.('accounts')} placeholder="계좌번호" className="text-sm" />
                      <Input value={slot1.name} onChange={(e) => updateSlot(1, 'name', e.target.value)} onFocus={() => setActiveSection?.('accounts')} placeholder="예금주" className="text-sm" />
                    </div>
                  </div>

                  {/* 어머니 계좌 */}
                  <div className="space-y-2">
                    <span className="text-xs font-medium text-gray-700">어머니 계좌</span>
                    <div className="grid grid-cols-3 gap-2">
                      <Input value={slot2.bank} onChange={(e) => updateSlot(2, 'bank', e.target.value)} onFocus={() => setActiveSection?.('accounts')} placeholder="은행" className="text-sm" />
                      <Input value={slot2.accountNumber} onChange={(e) => updateSlot(2, 'accountNumber', e.target.value)} onFocus={() => setActiveSection?.('accounts')} placeholder="계좌번호" className="text-sm" />
                      <Input value={slot2.name} onChange={(e) => updateSlot(2, 'name', e.target.value)} onFocus={() => setActiveSection?.('accounts')} placeholder="예금주" className="text-sm" />
                    </div>
                  </div>
                </div>
              )
            })()}
          </div>
        )}
      </section>

      {/* 공유 — 맨 아래 카카오톡 공유 · 링크 복사 */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-gray-900">
          공유
        </h3>
        <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
          <p className="text-sm font-medium">공유 버튼 표시</p>
          <Switch
            checked={data.shareEnabled !== false}
            onCheckedChange={(checked) => { updateData({ shareEnabled: checked }); setActiveSection?.('share') }}
          />
        </div>
        {data.shareEnabled !== false && (
          <div className="space-y-1.5">
            <Label className="text-xs">안내 문구</Label>
            <Input
              value={data.shareCaption ?? DEFAULT_SHARE_CAPTION}
              onChange={(e) => updateData({ shareCaption: e.target.value })}
              onFocus={() => setActiveSection?.('share')}
              placeholder={DEFAULT_SHARE_CAPTION}
              className="text-sm"
            />
            <p className="text-[11px]" style={{ color: 'var(--ed-text-muted)' }}>비워 두면 하객 화면에 표시되지 않습니다.</p>
          </div>
        )}
      </section>
    </div>
  )
}

/** 참석 여부 안내 방식 — 휴대폰 화면 그림 (어디에 창 · 버튼이 나오는지) */
function RsvpGuideFigure({ kind }: { kind: 'bottom' | 'date' | 'venue' }) {
  const ink = '#1F1D1A', line = '#E7E5E2', soft = '#F4F2EF'
  const bars = (ys: number[]) => ys.map((y) => <rect key={y} x={9} y={y} width={y % 2 ? 22 : 30} height={2.6} rx={1.3} fill={line} />)
  return (
    <svg width="46" height="78" viewBox="0 0 46 78" aria-hidden className="flex-shrink-0">
      <rect x="0.75" y="0.75" width="44.5" height="76.5" rx="8" fill="#FFFFFF" stroke="#DAD7D3" strokeWidth="1.5" />
      {kind === 'bottom' && (<>
        {bars([10, 16, 22, 30, 36])}
        {/* 맨 아래에서 올라온 참석 여부 창 */}
        <path d="M1.5 50 Q1.5 45 6.5 45 H39.5 Q44.5 45 44.5 50 V69 Q44.5 76.5 37 76.5 H9 Q1.5 76.5 1.5 69 Z" fill={soft} stroke={ink} strokeWidth="1.2" />
        <rect x="19" y="48" width="8" height="1.6" rx="0.8" fill="#C9C5BF" />
        <rect x="12" y="54" width="22" height="2.4" rx="1.2" fill={ink} />
        <rect x="9" y="61" width="28" height="5" rx="1.5" fill="#FFFFFF" stroke="#D9D5CF" strokeWidth="0.8" />
      </>)}
      {kind === 'date' && (<>
        {/* 예식 일정 (달력) */}
        <rect x="9" y="10" width="28" height="3" rx="1.5" fill={line} />
        {[0, 1, 2].map((r) => [0, 1, 2, 3, 4].map((c) => (
          <circle key={`${r}-${c}`} cx={11 + c * 6} cy={19 + r * 6} r={1.3} fill={r === 1 && c === 3 ? ink : '#D5D2CD'} />
        )))}
        {bars([40, 46, 52])}
        {/* 화면 아래 떠 있는 버튼 */}
        <rect x="9" y="64" width="28" height="7" rx="3.5" fill="#FFFFFF" stroke={ink} strokeWidth="1.2" />
        <rect x="15" y="66.8" width="16" height="1.6" rx="0.8" fill={ink} />
      </>)}
      {kind === 'venue' && (<>
        {/* 예식 장소 (지도 + 핀) */}
        <rect x="9" y="9" width="28" height="18" rx="2" fill={soft} />
        <path d="M23 12.5c-2.2 0-3.8 1.6-3.8 3.7 0 2.7 3.8 6.3 3.8 6.3s3.8-3.6 3.8-6.3c0-2.1-1.6-3.7-3.8-3.7z" fill={ink} />
        <circle cx="23" cy="16.2" r="1.2" fill={soft} />
        {/* 장소 다음 참석 여부 버튼 */}
        <rect x="12" y="34" width="22" height="2.4" rx="1.2" fill="#BDB8B1" />
        <rect x="9" y="40" width="28" height="7" rx="3.5" fill={ink} />
        {bars([55, 61, 67])}
      </>)}
    </svg>
  )
}
