// 청첩장 → 감사장 공통 정보 불러오기 (읽기 전용 — 원본 청첩장 데이터는 바꾸지 않음)
// 템플릿마다 저장 모양이 달라서 아는 모양을 차례로 살펴보고, 없으면 행(row)의 기본 칸으로 채운다
import type { Person, ParentName, ThankYouCommon, LibraryPhoto } from './schema'
import { newPhotoId } from './schema'

export interface InvitationRowLike {
  id: string
  template_id?: string | null
  groom_name?: string | null
  bride_name?: string | null
  wedding_date?: string | null
  wedding_time?: string | null
  venue_name?: string | null
  main_image?: string | null
  gallery_images?: string | null
  content?: string | null
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v)
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
const get = (o: unknown, path: string): unknown => path.split('.').reduce<unknown>((a, k) => (isObj(a) ? a[k] : undefined), o)

function splitKoreanName(full: string): { name: string; fullName: string } {
  const f = full.replace(/\s+/g, '')
  // 세 글자 한글 이름은 성 + 이름으로 보고 부르는 이름만 따로 (예: 한지훈 → 지훈)
  if (/^[가-힣]{3}$/.test(f)) return { name: f.slice(1), fullName: f }
  return { name: f, fullName: f }
}

function parent(o: unknown, nameKey: string, deadKey: string, nested: string): ParentName | undefined {
  const n = isObj(get(o, nested)) ? str(get(o, `${nested}.name`)) : str(get(o, nameKey))
  if (!n) return undefined
  const dead = isObj(get(o, nested)) ? !!get(o, `${nested}.deceased`) : !!get(o, deadKey)
  return { name: n, deceased: dead || undefined }
}

function person(raw: unknown, fallbackName: string): Person {
  const last = str(get(raw, 'lastName')), first = str(get(raw, 'firstName'))
  const nm = str(get(raw, 'name'))
  let name = '', fullName = ''
  if (first) { name = first; fullName = `${last}${first}` }
  else if (nm) ({ name, fullName } = splitKoreanName(nm))
  else if (fallbackName) ({ name, fullName } = splitKoreanName(fallbackName))
  const p: Person = { name, fullName }
  const en = str(get(raw, 'nameEn'))
  if (en) p.nameEn = en
  const father = parent(raw, 'fatherName', 'fatherDeceased', 'father')
  const mother = parent(raw, 'motherName', 'motherDeceased', 'mother')
  if (father) p.father = father
  if (mother) p.mother = mother
  return p
}

const IMG_RE = /^(https?:\/\/|\/api\/r2\/|\/uploads\/)[^\s"']+$/i

function urlOf(v: unknown): string {
  if (typeof v === 'string') return IMG_RE.test(v.trim()) ? v.trim() : ''
  if (isObj(v)) return urlOf(v.url) || urlOf(v.src) || urlOf(v.image)
  return ''
}

/** 대표 사진 → 갤러리 순으로 사진 주소 모으기 (최대 12장) */
function collectPhotos(content: unknown, row: InvitationRowLike): string[] {
  const out: string[] = []
  const add = (u: string) => { if (u && !out.includes(u) && !/\.(mp3|mp4|mov|m4a)(\?|$)/i.test(u)) out.push(u) }
  for (const k of ['media.coverImage', 'phone.wallpaper', 'heroImage', 'media.jacketImage', 'cover.image', 'mainImage']) add(urlOf(get(content, k)))
  add(urlOf(row.main_image))
  for (const k of ['gallery.images', 'gallery', 'photos', 'media.gallery']) {
    const arr = get(content, k)
    if (Array.isArray(arr)) arr.forEach(x => add(urlOf(x)))
  }
  if (row.gallery_images) {
    try { const arr = JSON.parse(row.gallery_images); if (Array.isArray(arr)) arr.forEach(x => add(urlOf(x))) } catch { /* 형식 다름 */ }
  }
  return out.slice(0, 12)
}

function ymd(v: string): string {
  const m = /(\d{4})[-./\s]+(\d{1,2})[-./\s]+(\d{1,2})/.exec(v || '')
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : ''
}
function hm(v: string): string {
  const m = /^(\d{1,2}):(\d{2})/.exec(v || '')
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : ''
}

export interface ImportResult {
  common: Partial<ThankYouCommon>
  photos: LibraryPhoto[]
}

export function importFromInvitation(row: InvitationRowLike): ImportResult {
  let content: unknown = {}
  try { content = row.content ? JSON.parse(row.content) : {} } catch { content = {} }
  const groom = person(get(content, 'groom'), str(row.groom_name))
  const bride = person(get(content, 'bride'), str(row.bride_name))
  const weddingDate = ymd(str(get(content, 'wedding.date'))) || ymd(str(row.wedding_date))
  const weddingTime = hm(str(get(content, 'wedding.time'))) || hm(str(row.wedding_time))
  const venueName = str(get(content, 'wedding.venue.name')) || str(row.venue_name)
  const photos = collectPhotos(content, row).map(url => ({ id: newPhotoId(), url }))

  const common: Partial<ThankYouCommon> = {
    source: { invitationId: row.id, importedAt: new Date().toISOString() },
    groom, bride, weddingDate,
    ...(weddingTime ? { weddingTime } : {}),
    ...(venueName ? { venueName } : {}),
  }
  // 부모님이 보내는 청첩장(PARENTS)이면 보내는 사람도 혼주로
  const side = str(get(content, 'sender.side'))
  if (row.template_id === 'narrative-parents' && (side === 'groom' || side === 'bride')) common.sender = { type: 'hosts', hostSide: side }
  return { common, photos }
}

/** 감사장 목록에서 불러올 수 있는 청첩장만 (감사장 제외) */
export function isImportableInvitation(row: InvitationRowLike): boolean {
  return row.template_id !== 'narrative-thankyou'
}
