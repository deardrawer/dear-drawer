// 감사장 데이터 구조 (schema 'thankyou/1')
// - common: 디자인을 바꿔도 그대로인 공통 정보 (이름 · 예식일 · 보내는 사람 · 기본 감사 인사 · 사진 보관함)
// - designs: 디자인마다 따로 저장 · 복원되는 설정 (사진 칸 · 크롭 · 컬러 · 그 디자인에서만 고친 문구)
// 구매 · 발행 · 워터마크는 여기에 두지 않는다 — 기존 invitations 행(is_paid 등)과 관리자 승인 흐름 그대로

export const THANKYOU_SCHEMA = 'thankyou/1' as const

export type ThankYouDesignId = 'sleeve' | 'album' | 'letter' | 'heart'

export interface CropBox {
  cropX?: number
  cropY?: number
  cropWidth?: number
  cropHeight?: number
}

export interface ParentName {
  name: string
  deceased?: boolean
}

export interface Person {
  name: string           // 한글 이름 (예: 지훈) — 성 없이 부르는 이름
  fullName?: string      // 성 포함 (예: 한지훈) — 서명에 사용
  nameEn?: string        // 영문 이름 (예: Jihun)
  relation?: string      // 장남 · 차남 · 장녀 · 딸 · 아들 …
  father?: ParentName
  mother?: ParentName
}

export interface LibraryPhoto {
  id: string
  url: string
}

export interface PhotoSlot {
  photoId?: string
  crop?: CropBox
}

export interface Sender {
  type: 'couple' | 'hosts'
  hostSide?: 'groom' | 'bride' | 'both'
}

export interface CommonText {
  presetId?: string
  greeting: string        // 짧은 인사 — 빈 줄로 문단 구분, 줄바꿈은 그대로
  letter: string          // 긴 편지 — 빈 줄로 문단 구분
  signature?: string      // 없으면(undefined) 보내는 사람 기준 자동 · '' 이면 서명 빼기 · 그 외 직접 쓴 서명
}

export interface ThankYouCommon {
  source?: { invitationId: string; importedAt: string }
  sender: Sender
  showParents: boolean
  groom: Person
  bride: Person
  weddingDate: string     // 'YYYY-MM-DD'
  weddingTime?: string    // 'HH:mm'
  venueName?: string
  photos: LibraryPhoto[]
  text: CommonText
}

/** 디자인에서만 고친 문구 — base 는 고칠 때의 공통 문구 (공통 문구가 바뀌면 안내) */
export interface TextOverride {
  value: string
  base: string
}

export interface ThankYouMeta {
  title: string
  description: string
  ogImage: string
  [key: string]: unknown
}

export interface ThankYouDoc {
  schema: typeof THANKYOU_SCHEMA
  design: ThankYouDesignId
  common: ThankYouCommon
  designs: Partial<Record<ThankYouDesignId, Record<string, unknown>>>
  meta: ThankYouMeta
}

export function emptyCommon(): ThankYouCommon {
  return {
    sender: { type: 'couple' },
    showParents: false,
    groom: { name: '' },
    bride: { name: '' },
    weddingDate: '',
    photos: [],
    text: { greeting: '', letter: '' },
  }
}

export function emptyMeta(): ThankYouMeta {
  return { title: '', description: '', ogImage: '' }
}

export function isThankYouDoc(content: unknown): content is ThankYouDoc {
  return !!content && typeof content === 'object' && (content as { schema?: unknown }).schema === THANKYOU_SCHEMA
}

/** 저장된 content → 문서. 빠진 칸은 기본값으로 채움 (새 칸이 생겨도 깨지지 않게) */
export function parseDoc(content: unknown, fallbackDesign: ThankYouDesignId = 'sleeve'): ThankYouDoc {
  const c = (isThankYouDoc(content) ? content : {}) as Partial<ThankYouDoc>
  const base = emptyCommon()
  const common = { ...base, ...(c.common || {}) } as ThankYouCommon
  common.sender = { ...base.sender, ...(c.common?.sender || {}) }
  common.groom = { ...base.groom, ...(c.common?.groom || {}) }
  common.bride = { ...base.bride, ...(c.common?.bride || {}) }
  common.text = { ...base.text, ...(c.common?.text || {}) }
  common.photos = Array.isArray(c.common?.photos) ? c.common!.photos : []
  return {
    schema: THANKYOU_SCHEMA,
    design: (['album', 'letter', 'heart', 'sleeve'] as string[]).includes(c.design as string) ? (c.design as ThankYouDesignId) : fallbackDesign,
    common,
    designs: (c.designs && typeof c.designs === 'object') ? c.designs : {},
    meta: { ...emptyMeta(), ...(c.meta || {}) },
  }
}

export function photoUrl(common: ThankYouCommon, slot?: PhotoSlot): string {
  if (!slot?.photoId) return ''
  return common.photos.find(p => p.id === slot.photoId)?.url || ''
}

export function newPhotoId(): string {
  return 'p' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4)
}
