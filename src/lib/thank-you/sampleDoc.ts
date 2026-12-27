// 에디터 미리보기 샘플 — 비어 있는 칸(이름 · 날짜 · 사진)을 샘플 감사장 내용으로 채워 보여 줌 (저장되는 문서는 그대로)
// 사진은 public/thank-you/samples/ (실서비스 정적 파일은 jpg/png 만)
import type { PhotoSlot, ThankYouCommon, ThankYouDoc } from './schema'
import { getDesignSpec } from '@/components/thank-you/designs/registry'

const P = (n: number) => ({ id: `sample-${n}`, url: `/thank-you/samples/sample-${n}.jpg` })
const SAMPLE_PHOTOS = [1, 2, 3, 4, 5, 6].map(P)

const SAMPLE_PEOPLE: Pick<ThankYouCommon, 'groom' | 'bride' | 'weddingDate'> = {
  groom: { name: '지훈', fullName: '한지훈', nameEn: 'Jihoon', father: { name: '한영수' }, mother: { name: '김미경' } },
  bride: { name: '서연', fullName: '윤서연', nameEn: 'Seoyeon', father: { name: '윤한수' }, mother: { name: '김혜정' } },
  weddingDate: '2027-01-09',
}

/** 디자인별 샘플 사진 칸 (크롭은 샘플 감사장에서 맞춘 그대로) */
const SAMPLE_SLOTS: Record<string, Record<string, PhotoSlot>> = {
  album: { hero: { photoId: 'sample-3' }, p1: { photoId: 'sample-4' }, p2: { photoId: 'sample-5' }, background: { photoId: 'sample-6' } },
  letter: { card: { photoId: 'sample-1', crop: { cropX: 0.02, cropY: 0.0732, cropWidth: 0.98, cropHeight: 0.5444 } } },
  heart: { heart: { photoId: 'sample-1', crop: { cropX: 0.02, cropY: 0.0141, cropWidth: 0.98, cropHeight: 0.596 } } },
  sleeve: { window: { photoId: 'sample-1' }, mount: { photoId: 'sample-2' } },
}

export function withSample(doc: ThankYouDoc): ThankYouDoc {
  const c = doc.common
  const noNames = !c.groom.name && !c.bride.name
  const person = (p: ThankYouCommon['groom'], s: ThankYouCommon['groom']) => ({
    ...p,
    // 이름을 아직 안 적었을 때만 샘플 이름 · 부모님 성함
    ...(noNames ? { name: s.name, fullName: s.fullName, nameEn: p.nameEn || s.nameEn, father: p.father?.name ? p.father : s.father, mother: p.mother?.name ? p.mother : s.mother } : {}),
  })
  const common: ThankYouCommon = {
    ...c,
    groom: person(c.groom, SAMPLE_PEOPLE.groom),
    bride: person(c.bride, SAMPLE_PEOPLE.bride),
    weddingDate: c.weddingDate || SAMPLE_PEOPLE.weddingDate,
    photos: [...c.photos, ...SAMPLE_PHOTOS],
  }
  // 사진 칸 — 고객 사진이 없는 칸만 샘플로 (비워 둘 수 있는 칸은 고객 사진이 하나도 없을 때만)
  const spec = getDesignSpec(doc.design)
  const st = { ...spec.defaults(c), ...(doc.designs[doc.design] || {}) } as Record<string, unknown>
  const has = (s?: PhotoSlot) => !!s?.photoId && c.photos.some(p => p.id === s.photoId)
  const samples = SAMPLE_SLOTS[doc.design] || {}
  for (const slot of spec.photoSlots) {
    if (has(st[slot.key] as PhotoSlot | undefined) || !samples[slot.key]) continue
    if (slot.optional && c.photos.length) continue
    st[slot.key] = samples[slot.key]
  }
  return { ...doc, common, designs: { ...doc.designs, [doc.design]: st } }
}
