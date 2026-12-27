// 감사장 에디터 상태 — 청첩장 에디터 저장소(editorStore)와 분리
// 공통 정보(common) 와 디자인별 설정(designs[id]) 을 따로 두어, 디자인을 바꿨다 돌아와도 그대로 복원
import { linkImage } from '@/lib/thank-you/share/final'
import { isLegacyThankYou, migrateLegacyThankYou } from '@/lib/thank-you/migrateLegacy'
import { create } from 'zustand'
import {
  emptyCommon, emptyMeta, newPhotoId, parseDoc, THANKYOU_SCHEMA,
  type LibraryPhoto, type PhotoSlot, type ThankYouCommon, type ThankYouDesignId, type ThankYouDoc, type ThankYouMeta,
} from '@/lib/thank-you/schema'
import { DEFAULT_PRESET_ID, TEXT_PRESETS } from '@/lib/thank-you/text'
import { DEFAULT_LETTER_PRESET_ID, LETTER_PRESETS } from '@/lib/thank-you/presets'
import type { ImportResult } from '@/lib/thank-you/importInvitation'
import { getDesignSpec } from '@/components/thank-you/designs/registry'

export type StudioStep = 1 | 2 | 3 | 4

interface DocState {
  doc: ThankYouDoc
  step: StudioStep
  isDirty: boolean
  isSaving: boolean

  newDoc: (design?: ThankYouDesignId) => void
  load: (content: unknown, weddingDate?: string | null) => void
  setStep: (s: StudioStep) => void
  setDesign: (id: ThankYouDesignId) => void
  updateCommon: (fn: (c: ThankYouCommon) => ThankYouCommon) => void
  updateDesign: (patch: Record<string, unknown>, id?: ThankYouDesignId) => void
  setOverride: (key: string, value: string | null, base?: string) => void
  addPhotos: (urls: string[]) => string[]
  removePhoto: (photoId: string) => void
  applyImport: (r: ImportResult, mode: 'fill' | 'replace') => void
  updateMeta: (patch: Partial<ThankYouMeta>) => void
  setIsDirty: (v: boolean) => void
  setIsSaving: (v: boolean) => void
  toSavePayload: () => string
}

const firstPreset = TEXT_PRESETS.find(p => p.id === DEFAULT_PRESET_ID)!

function freshDoc(design: ThankYouDesignId): ThankYouDoc {
  const common = emptyCommon()
  common.text = { presetId: firstPreset.id, greeting: firstPreset.greeting, letter: LETTER_PRESETS.find(p => p.id === DEFAULT_LETTER_PRESET_ID)!.letter }
  const doc: ThankYouDoc = { schema: THANKYOU_SCHEMA, design, common, designs: {}, meta: emptyMeta() }
  doc.designs[design] = getDesignSpec(design).defaults(common)
  return doc
}

/** 고른 디자인의 비어 있는 사진 칸을 사진 보관함 순서대로 채움 (이미 고른 칸 · 크롭은 그대로) */
function fillEmptySlots(doc: ThankYouDoc): ThankYouDoc {
  const spec = getDesignSpec(doc.design)
  const st = { ...spec.defaults(doc.common), ...(doc.designs[doc.design] || {}) } as Record<string, unknown>
  const ids = new Set(doc.common.photos.map(p => p.id))
  let changed = false
  for (const slot of spec.photoSlots) {
    if (slot.optional) continue
    const cur = st[slot.key] as PhotoSlot | undefined
    if (cur?.photoId && ids.has(cur.photoId)) continue
    const pick = doc.common.photos[slot.pick] || doc.common.photos[0]
    if (pick) { st[slot.key] = { photoId: pick.id }; changed = true }
  }
  if (!changed && doc.designs[doc.design]) return doc
  return { ...doc, designs: { ...doc.designs, [doc.design]: st } }
}

export const useThankYouDocStore = create<DocState>((set, get) => ({
  doc: freshDoc('sleeve'),
  step: 1,
  isDirty: false,
  isSaving: false,

  newDoc: (design = 'sleeve') => set({ doc: freshDoc(design), step: 1, isDirty: false }),

  load: (content, weddingDate) => {
    // 예전 형식(ALBUM 에디터가 저장하던 모양)은 ALBUM 문서로 옮김 — 사진 · 문구 · 컬러를 잃지 않게 (저장 전까지 DB 는 그대로)
    const doc = isLegacyThankYou(content) ? migrateLegacyThankYou(content, weddingDate) : parseDoc(content)
    if (!doc.designs[doc.design]) doc.designs[doc.design] = getDesignSpec(doc.design).defaults(doc.common)
    set({ doc, step: 1, isDirty: false })
  },

  setStep: (step) => set({ step }),

  // 디자인 변경 — 다른 디자인의 설정은 지우지 않음. 처음 고르는 디자인만 기본값으로 시작
  setDesign: (id) => set((s) => {
    const designs = { ...s.doc.designs }
    if (!designs[id]) designs[id] = getDesignSpec(id).defaults(s.doc.common)
    return { doc: fillEmptySlots({ ...s.doc, design: id, designs }), isDirty: true }
  }),

  updateCommon: (fn) => set((s) => ({ doc: { ...s.doc, common: fn(s.doc.common) }, isDirty: true })),

  updateDesign: (patch, id) => set((s) => {
    const d = id || s.doc.design
    const cur = { ...getDesignSpec(d).defaults(s.doc.common), ...(s.doc.designs[d] || {}) }
    return { doc: { ...s.doc, designs: { ...s.doc.designs, [d]: { ...cur, ...patch } } }, isDirty: true }
  }),

  // 이 디자인에서만 고친 문구 — 다른 디자인과 공통 문구는 바뀌지 않음. value=null 이면 공통 문구로 되돌림
  setOverride: (key, value, base = '') => set((s) => {
    const d = s.doc.design
    const cur = { ...getDesignSpec(d).defaults(s.doc.common), ...(s.doc.designs[d] || {}) } as Record<string, unknown>
    const overrides = { ...((cur.overrides as Record<string, unknown>) || {}) }
    if (value === null) delete overrides[key]
    else overrides[key] = { value, base }
    return { doc: { ...s.doc, designs: { ...s.doc.designs, [d]: { ...cur, overrides } } }, isDirty: true }
  }),

  addPhotos: (urls) => {
    const added: LibraryPhoto[] = urls.filter(Boolean).map(url => ({ id: newPhotoId(), url }))
    set((s) => ({ doc: fillEmptySlots({ ...s.doc, common: { ...s.doc.common, photos: [...s.doc.common.photos, ...added] } }), isDirty: true }))
    return added.map(p => p.id)
  },

  removePhoto: (photoId) => set((s) => {
    // 보관함에서 빼면 그 사진을 쓰던 칸(모든 디자인)은 비워짐
    const photos = s.doc.common.photos.filter(p => p.id !== photoId)
    const designs = Object.fromEntries(Object.entries(s.doc.designs).map(([id, st]) => [id, Object.fromEntries(Object.entries(st || {}).map(([k, v]) =>
      [k, v && typeof v === 'object' && (v as { photoId?: string }).photoId === photoId ? {} : v]))]))
    return { doc: { ...s.doc, common: { ...s.doc.common, photos }, designs: designs as typeof s.doc.designs }, isDirty: true }
  }),

  // 청첩장 불러오기 — fill: 빈 칸만 채움 / replace: 불러온 값으로 바꿈 (문구 · 사진 보관함의 기존 사진은 유지)
  applyImport: (r, mode) => set((s) => {
    const c = s.doc.common
    const pick = <T,>(cur: T, next: T | undefined, empty: (v: T) => boolean): T => (next === undefined ? cur : mode === 'replace' || empty(cur) ? next : cur)
    const isEmptyStr = (v: unknown) => !v
    const mergePerson = (cur: ThankYouCommon['groom'], next?: ThankYouCommon['groom']) => {
      if (!next) return cur
      if (mode === 'replace') return { ...cur, ...next, relation: cur.relation || next.relation }
      return {
        ...cur,
        name: cur.name || next.name,
        fullName: cur.fullName || next.fullName,
        nameEn: cur.nameEn || next.nameEn,
        father: cur.father?.name ? cur.father : next.father,
        mother: cur.mother?.name ? cur.mother : next.mother,
      }
    }
    const known = new Set(c.photos.map(p => p.url))
    const newPhotos = r.photos.filter(p => !known.has(p.url))
    const common: ThankYouCommon = {
      ...c,
      source: r.common.source || c.source,
      sender: r.common.sender && (mode === 'replace' || c.sender.type === 'couple') ? r.common.sender : c.sender,
      groom: mergePerson(c.groom, r.common.groom),
      bride: mergePerson(c.bride, r.common.bride),
      weddingDate: pick(c.weddingDate, r.common.weddingDate, isEmptyStr),
      weddingTime: pick(c.weddingTime, r.common.weddingTime, isEmptyStr),
      venueName: pick(c.venueName, r.common.venueName, isEmptyStr),
      photos: [...c.photos, ...newPhotos],
    }
    return { doc: fillEmptySlots({ ...s.doc, common }), isDirty: true }
  }),

  updateMeta: (patch) => set((s) => ({ doc: { ...s.doc, meta: { ...s.doc.meta, ...patch } }, isDirty: true })),
  setIsDirty: (isDirty) => set({ isDirty }),
  setIsSaving: (isSaving) => set({ isSaving }),

  toSavePayload: () => {
    const { doc } = get()
    // URL 링크 미리보기(og:image) — 직접 올린 이미지 · 자동 이미지, 둘 다 없으면 지금 디자인의 첫 사진
    const spec = getDesignSpec(doc.design)
    const st = { ...spec.defaults(doc.common), ...(doc.designs[doc.design] || {}) } as Record<string, unknown>
    const firstSlot = spec.photoSlots[0] ? (st[spec.photoSlots[0].key] as PhotoSlot | undefined) : undefined
    const cover = linkImage(doc.meta) || doc.common.photos.find(p => p.id === firstSlot?.photoId)?.url || doc.common.photos[0]?.url || ''
    const meta = { ...doc.meta }
    if (!meta.ogImage || meta.ogAuto) { meta.ogImage = cover; meta.ogAuto = true }
    return JSON.stringify({ ...doc, meta })
  },
}))
