import { getDB, getGuestbookMessages, getInvitationsByUserId } from './db'
import { buildShareLook } from '@/lib/guestShareLook'
import { getProjectStorage } from './cloudStorage'
import { rsvpTemplateLabel } from './rsvpShare'
import { milestoneStatuses, daysSinceWeddingKST, isWeddingArchivedKST, isPostDrawerActiveKST } from './weddingLifecycle'
import type { Invitation } from '@/types/invitation'

/**
 * POST DRAWER 데이터 레이어 (UI 비의존 기반).
 * - invitation 데이터(이름/날짜/카카오썸네일)는 중복 저장하지 않고 여기서 읽어 계산.
 * - post_drawers 행은 archive_slug/공유/한조각이 필요할 때만 lazy 생성.
 * - 우표 사진 = 카카오톡 공유 썸네일(content.meta.kakaoThumbnail) 단일 source. 없으면 null(다른 이미지 fallback 없음).
 */

export interface PostDrawerRow {
  invitation_id: string
  archive_slug: string | null
  stamp_display_name: string | null
  stamp_message: string | null
  created_at: string
  updated_at: string
  // Mode 2(결혼 후 비밀번호 청첩장 = P3). archive_slug와 별개의 공개용 식별자 share_slug 사용.
  share_enabled?: number | null
  share_password_hash?: string | null
  share_slug?: string | null
}

/** 우표(공개 collection에서 노출 가능한 최소 정보만) */
export interface Stamp {
  photo: string | null // 카카오톡 공유 썸네일만
  name: string
  weddingDate: string | null
  message: string | null // 결혼식 한 조각(선택)
}

const nowIso = () => new Date().toISOString()

// 상수는 서버 무의존 파일로 분리(클라이언트 재사용). 여기서 import해서 쓰고 재노출도 유지.
import { STAMP_MESSAGE_MAX, POST_DRAWER_MAX_PER_ACCOUNT, pickLoveFragment } from './postDrawerConstants'
export { STAMP_MESSAGE_MAX }

/**
 * 이미지 필드 정규화. 템플릿에 따라 string 또는 { url } 객체(THE SIMPLE 등)로 저장되므로 둘 다 처리.
 */
function imageUrlOf(v: unknown): string | null {
  if (typeof v === 'string') return v.trim() ? v : null
  if (v && typeof v === 'object') {
    const u = (v as { url?: unknown }).url
    if (typeof u === 'string' && u.trim()) return u
  }
  return null
}

/** content JSON에서 카카오톡 공유 썸네일만 추출. 없거나 파싱 실패 시 null. */
export function kakaoThumbnailOf(contentJson: string | null): string | null {
  if (!contentJson) return null
  try {
    const c = JSON.parse(contentJson) as { meta?: { kakaoThumbnail?: unknown } }
    return imageUrlOf(c?.meta?.kakaoThumbnail)
  } catch {
    return null
  }
}

/**
 * 서랍 우표 전용 사진(content.meta.drawerStampPhoto). 카카오 공유 썸네일과 독립.
 * 지정 시 우표 사진으로 우선 사용, 없으면 카카오 썸네일로 fallback. (신규 DB 컬럼 없이 content.meta 재사용)
 */
export function drawerStampPhotoOf(contentJson: string | null): string | null {
  if (!contentJson) return null
  try {
    const c = JSON.parse(contentJson) as { meta?: { drawerStampPhoto?: unknown } }
    return imageUrlOf(c?.meta?.drawerStampPhoto)
  } catch {
    return null
  }
}

/** invitation(+선택 post_drawers override)로 우표 데이터 계산. 사진 = 서랍 전용값 || 카카오 썸네일. */
export function resolveStamp(inv: Pick<Invitation, 'groom_name' | 'bride_name' | 'wedding_date' | 'content'>, row?: PostDrawerRow | null): Stamp {
  const names = [inv.groom_name, inv.bride_name].filter(Boolean).join(' · ')
  return {
    photo: drawerStampPhotoOf(inv.content) || kakaoThumbnailOf(inv.content),
    name: (row?.stamp_display_name && row.stamp_display_name.trim()) || names || '',
    weddingDate: inv.wedding_date ?? null,
    message: (row?.stamp_message && row.stamp_message.trim()) || null,
  }
}

/** 공개 컬렉션에서 이 우표를 숨길지(content.meta.stampHidden). admin 모더레이션용. */
export function stampHiddenOf(contentJson: string | null): boolean {
  if (!contentJson) return false
  try {
    const c = JSON.parse(contentJson) as { meta?: { stampHidden?: unknown } }
    return c?.meta?.stampHidden === true || c?.meta?.stampHidden === 1
  } catch {
    return false
  }
}

/** 공개 우표 숨김 설정/해제(admin). true → 공개 컬렉션에서 제외(데이터는 보존). */
export async function setStampHidden(invitationId: string, hidden: boolean): Promise<void> {
  const db = await getDB()
  const row = await db.prepare('SELECT content FROM invitations WHERE id = ? LIMIT 1').bind(invitationId).first<{ content: string | null }>()
  let content: Record<string, unknown> = {}
  try {
    content = row?.content ? (JSON.parse(row.content) as Record<string, unknown>) : {}
  } catch {
    content = {}
  }
  const meta = content.meta && typeof content.meta === 'object' ? (content.meta as Record<string, unknown>) : {}
  if (hidden) meta.stampHidden = true
  else delete meta.stampHidden
  content.meta = meta
  await db.prepare('UPDATE invitations SET content = ?, updated_at = ? WHERE id = ?').bind(JSON.stringify(content), nowIso(), invitationId).run()
}

/** 이 청첩장 우표를 공개 컬렉션에 노출할지(content.meta.stampPublic). 기본값=false(비공개). admin opt-in용. */
export function stampPublicOf(contentJson: string | null): boolean {
  if (!contentJson) return false
  try {
    const c = JSON.parse(contentJson) as { meta?: { stampPublic?: unknown } }
    return c?.meta?.stampPublic === true || c?.meta?.stampPublic === 1
  } catch {
    return false
  }
}

/** 공개 우표 노출 opt-in 설정/해제(admin). true → 공개 컬렉션에 노출. 기본값(미설정)은 비공개. */
export async function setStampPublic(invitationId: string, isPublic: boolean): Promise<void> {
  const db = await getDB()
  const row = await db.prepare('SELECT content FROM invitations WHERE id = ? LIMIT 1').bind(invitationId).first<{ content: string | null }>()
  let content: Record<string, unknown> = {}
  try {
    content = row?.content ? (JSON.parse(row.content) as Record<string, unknown>) : {}
  } catch {
    content = {}
  }
  const meta = content.meta && typeof content.meta === 'object' ? (content.meta as Record<string, unknown>) : {}
  if (isPublic) meta.stampPublic = true
  else delete meta.stampPublic
  content.meta = meta
  await db.prepare('UPDATE invitations SET content = ?, updated_at = ? WHERE id = ?').bind(JSON.stringify(content), nowIso(), invitationId).run()
}

/**
 * POST DRAWER 장기보관 신청 여부(content.meta.postDrawerLongTerm). 기본 false=미신청.
 * 미신청 + 예식+30일 경과 시 내 서랍·시크릿 청첩장이 자동 차단된다.
 * admin이 수동으로 on 하면(=신청 처리) 이후에도 계속 열린다.
 */
export function postDrawerLongTermOf(contentJson: string | null): boolean {
  if (!contentJson) return false
  try {
    const c = JSON.parse(contentJson) as { meta?: { postDrawerLongTerm?: unknown } }
    return c?.meta?.postDrawerLongTerm === true || c?.meta?.postDrawerLongTerm === 1
  } catch {
    return false
  }
}

export async function setPostDrawerLongTerm(invitationId: string, on: boolean): Promise<void> {
  const db = await getDB()
  const row = await db.prepare('SELECT content FROM invitations WHERE id = ? LIMIT 1').bind(invitationId).first<{ content: string | null }>()
  let content: Record<string, unknown> = {}
  try {
    content = row?.content ? (JSON.parse(row.content) as Record<string, unknown>) : {}
  } catch {
    content = {}
  }
  const meta = (content.meta as Record<string, unknown>) || {}
  if (on) meta.postDrawerLongTerm = true
  else delete meta.postDrawerLongTerm
  content.meta = meta
  await db.prepare('UPDATE invitations SET content = ?, updated_at = ? WHERE id = ?').bind(JSON.stringify(content), nowIso(), invitationId).run()
}

/**
 * 내 서랍·시크릿 청첩장을 만료로 잠글지 판정.
 * = 장기보관 미신청(off) AND 예식+30일 경과(isWeddingArchivedKST).
 * 데이터는 보존한다 — 잠금만. admin이 장기보관을 on 하면 즉시 다시 열린다.
 */
export function isPostDrawerLockedByExpiry(contentJson: string | null, weddingDate: string | null | undefined): boolean {
  return !postDrawerLongTermOf(contentJson) && isWeddingArchivedKST(weddingDate)
}

/** 내 서랍 목록에서 표시할 청첩장 별칭 (content.meta.drawerLabel). */
export function drawerLabelOf(contentJson: string | null): string {
  if (!contentJson) return ''
  try {
    const c = JSON.parse(contentJson) as { meta?: { drawerLabel?: unknown } }
    const v = c?.meta?.drawerLabel
    return typeof v === 'string' ? v.trim() : ''
  } catch {
    return ''
  }
}

/** 서랍 별칭 저장/해제 (content.meta.drawerLabel). 빈 값 → 삭제. 최대 40자. */
/**
 * 청첩장 이름 저장 — 내 청첩장 목록의 이름(invitations.title)과 같은 값 하나로.
 * (예전엔 서랍 전용 별칭 content.meta.drawerLabel 에 따로 저장 → 남아 있으면 지워 하나로 합침)
 * 목록 이름 바꾸기와 같게 '수정일'은 건드리지 않음.
 */
export async function setDrawerLabel(invitationId: string, label: string | null): Promise<string> {
  const db = await getDB()
  const trimmed = (label ?? '').toString().trim().slice(0, 40)
  await db.prepare('UPDATE invitations SET title = ? WHERE id = ?').bind(trimmed || null, invitationId).run()
  const row = await db.prepare('SELECT content FROM invitations WHERE id = ? LIMIT 1').bind(invitationId).first<{ content: string | null }>()
  let content: Record<string, unknown> | null = null
  try {
    content = row?.content ? (JSON.parse(row.content) as Record<string, unknown>) : null
  } catch {
    content = null
  }
  const meta = content?.meta && typeof content.meta === 'object' ? (content.meta as Record<string, unknown>) : null
  if (content && meta && 'drawerLabel' in meta) {
    delete meta.drawerLabel
    await db.prepare('UPDATE invitations SET content = ? WHERE id = ?').bind(JSON.stringify(content), invitationId).run()
  }
  return trimmed
}

/** 우표 전용 사진 오버라이드 설정/해제. url=null → 해제(카카오 썸네일로 fallback). */
export async function setDrawerStampPhoto(invitationId: string, url: string | null): Promise<void> {
  const db = await getDB()
  const row = await db.prepare('SELECT content FROM invitations WHERE id = ? LIMIT 1').bind(invitationId).first<{ content: string | null }>()
  let content: Record<string, unknown> = {}
  try {
    content = row?.content ? (JSON.parse(row.content) as Record<string, unknown>) : {}
  } catch {
    content = {}
  }
  const meta = content.meta && typeof content.meta === 'object' ? (content.meta as Record<string, unknown>) : {}
  if (url) meta.drawerStampPhoto = url
  else delete meta.drawerStampPhoto
  content.meta = meta
  await db.prepare('UPDATE invitations SET content = ?, updated_at = ? WHERE id = ?').bind(JSON.stringify(content), nowIso(), invitationId).run()
}

/** 결혼식 한 조각(한마디, post_drawers.stamp_message) 설정. 빈 값 → NULL. 최대 길이 절삭. */
export async function setStampMessage(invitationId: string, message: string | null): Promise<string | null> {
  await ensurePostDrawer(invitationId)
  const trimmed = (message ?? '').toString().trim()
  const final = trimmed ? trimmed.slice(0, STAMP_MESSAGE_MAX) : null
  const db = await getDB()
  await db.prepare('UPDATE post_drawers SET stamp_message = ?, updated_at = ? WHERE invitation_id = ?').bind(final, nowIso(), invitationId).run()
  return final
}

// ── 타임머신 우표(마일스톤 기록) — content.meta.timeCapsules에 저장(migration 없음) ──
export interface TimeCapsuleEntry {
  photo: string | null
  message: string
  createdAt: string
}
/** 서랍 타임라인 카드(결혼식 + 마일스톤). 서랍 전용(공개 컬렉션엔 노출 안 함). */
export interface CapsuleStamp {
  key: string // 'wedding' | 'd100' | 'y1' | 'y2' | 'y3'
  label: string
  dateIso: string | null
  dday: number // 남은 일수(양수=미래, 0/음수=열림)
  unlocked: boolean
  recorded: boolean
  photo: string | null
  message: string | null
}

export function getTimeCapsules(contentJson: string | null): Record<string, TimeCapsuleEntry> {
  if (!contentJson) return {}
  try {
    const c = JSON.parse(contentJson) as { meta?: { timeCapsules?: unknown } }
    const t = c?.meta?.timeCapsules
    return t && typeof t === 'object' ? (t as Record<string, TimeCapsuleEntry>) : {}
  } catch {
    return {}
  }
}

/** 마일스톤 기록 저장(사진/한마디). 주어진 필드만 갱신. */
export async function setTimeCapsule(
  invitationId: string,
  key: string,
  fields: { photo?: string | null; message?: string | null },
): Promise<void> {
  const db = await getDB()
  const row = await db.prepare('SELECT content FROM invitations WHERE id = ? LIMIT 1').bind(invitationId).first<{ content: string | null }>()
  let content: Record<string, unknown> = {}
  try {
    content = row?.content ? (JSON.parse(row.content) as Record<string, unknown>) : {}
  } catch {
    content = {}
  }
  const meta = content.meta && typeof content.meta === 'object' ? (content.meta as Record<string, unknown>) : {}
  const caps = meta.timeCapsules && typeof meta.timeCapsules === 'object' ? (meta.timeCapsules as Record<string, TimeCapsuleEntry>) : {}
  const prev = caps[key] || { photo: null, message: '', createdAt: nowIso() }
  caps[key] = {
    photo: fields.photo !== undefined ? fields.photo : prev.photo,
    message: fields.message !== undefined ? (fields.message ?? '').toString().trim().slice(0, STAMP_MESSAGE_MAX) : prev.message,
    createdAt: prev.createdAt || nowIso(),
  }
  meta.timeCapsules = caps
  content.meta = meta
  await db.prepare('UPDATE invitations SET content = ?, updated_at = ? WHERE id = ?').bind(JSON.stringify(content), nowIso(), invitationId).run()
}

/** 서랍 타임라인 = 결혼식 우표 + 마일스톤 우표(잠금/D-day/기록 상태 포함). */
export function buildCapsules(
  weddingDate: string | null,
  contentJson: string | null,
  weddingStamp: { photo: string | null; message: string | null },
): CapsuleStamp[] {
  const caps = getTimeCapsules(contentJson)
  const wedding: CapsuleStamp = {
    key: 'wedding',
    label: '결혼식',
    dateIso: weddingDate ?? null,
    dday: 0,
    unlocked: true,
    recorded: !!(weddingStamp.photo || weddingStamp.message),
    photo: weddingStamp.photo,
    message: weddingStamp.message,
  }
  const rest = milestoneStatuses(weddingDate, getCapsuleYears(contentJson)).map<CapsuleStamp>((m) => {
    const e = caps[m.key]
    const photo = e?.photo || null
    const message = e?.message && e.message.trim() ? e.message : null
    return { key: m.key, label: m.label, dateIso: m.dateIso, dday: m.dday, unlocked: m.unlocked, recorded: !!(photo || message), photo, message }
  })
  return [wedding, ...rest]
}

/** 타임머신 연 단위 개수(content.meta.capsuleYears). 기본 3, 범위 [3,30]. */
const CAPSULE_YEARS_MAX = 30
export function getCapsuleYears(contentJson: string | null): number {
  if (!contentJson) return 3
  try {
    const c = JSON.parse(contentJson) as { meta?: { capsuleYears?: unknown } }
    const v = c?.meta?.capsuleYears
    const n = typeof v === 'number' ? v : parseInt(String(v ?? ''), 10)
    if (!Number.isFinite(n)) return 3
    return Math.max(3, Math.min(CAPSULE_YEARS_MAX, Math.floor(n)))
  } catch {
    return 3
  }
}

/** 우표 한 칸(1년) 추가 → content.meta.capsuleYears 증가. 새 값 반환. */
export async function incrementCapsuleYears(invitationId: string): Promise<number> {
  const db = await getDB()
  const row = await db.prepare('SELECT content FROM invitations WHERE id = ? LIMIT 1').bind(invitationId).first<{ content: string | null }>()
  let content: Record<string, unknown> = {}
  try {
    content = row?.content ? (JSON.parse(row.content) as Record<string, unknown>) : {}
  } catch {
    content = {}
  }
  const meta = content.meta && typeof content.meta === 'object' ? (content.meta as Record<string, unknown>) : {}
  const next = Math.min(CAPSULE_YEARS_MAX, getCapsuleYears(row?.content ?? null) + 1)
  meta.capsuleYears = next
  content.meta = meta
  await db.prepare('UPDATE invitations SET content = ?, updated_at = ? WHERE id = ?').bind(JSON.stringify(content), nowIso(), invitationId).run()
  return next
}

// ── 커플(user) 단위 서랍 프로필: 우표 타임라인을 청첩장이 아닌 커플 단위로 보관 ──
export interface DrawerProfileRow {
  user_id: string
  wedding_date: string | null
  stamp_photo: string | null
  stamp_message: string | null
  time_capsules: string | null // JSON: Record<key, TimeCapsuleEntry>
  capsule_years: number | null
  seeded: number
  guest_share_slug: string | null // 커플 하객 사진 공유 링크 슬러그(서랍당 하나)
  guest_share_enabled: number | null
  guest_share_title: string | null
  guest_share_description: string | null
  guest_share_invitation_id: string | null // 사진 받을 '대표 청첩장' 지정(미지정 시 자동 폴백)
  guest_share_cover?: string | null // 공유 페이지 첫 화면 사진(0030, 비우면 대표 청첩장 사진)
}

export async function getDrawerProfile(userId: string): Promise<DrawerProfileRow | null> {
  const db = await getDB()
  return db.prepare('SELECT * FROM drawer_profiles WHERE user_id = ? LIMIT 1').bind(userId).first<DrawerProfileRow>()
}

/** 프로필 확보 + 최초 1회 시드(커플의 가장 최근 결제 청첩장 우표/예식일/캡슐에서). 이후엔 커플 단위로 편집. */
export async function ensureDrawerProfile(userId: string): Promise<DrawerProfileRow> {
  const db = await getDB()
  const existing = await getDrawerProfile(userId)
  if (existing?.seeded) return existing

  const invs = (await getInvitationsByUserId(userId)).filter((i) => ((i as unknown as { is_paid?: number }).is_paid ?? 0) === 1)
  const src = [...invs].sort((a, b) => ((a.wedding_date || '') < (b.wedding_date || '') ? 1 : -1))[0] || null
  let weddingDate: string | null = null
  let stampPhoto: string | null = null
  let stampMessage: string | null = null
  let timeCapsules = '{}'
  let years = 3
  if (src) {
    weddingDate = src.wedding_date ?? null
    const pdrow = await getPostDrawerByInvitationId(src.id)
    const stamp = resolveStamp(src, pdrow)
    stampPhoto = stamp.photo
    stampMessage = stamp.message
    timeCapsules = JSON.stringify(getTimeCapsules(src.content ?? null))
    years = getCapsuleYears(src.content ?? null)
  }
  const ts = nowIso()
  if (existing) {
    await db.prepare('UPDATE drawer_profiles SET wedding_date = ?, stamp_photo = ?, stamp_message = ?, time_capsules = ?, capsule_years = ?, seeded = 1, updated_at = ? WHERE user_id = ?')
      .bind(weddingDate, stampPhoto, stampMessage, timeCapsules, years, ts, userId).run()
  } else {
    await db.prepare('INSERT INTO drawer_profiles (user_id, wedding_date, stamp_photo, stamp_message, time_capsules, capsule_years, seeded, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)')
      .bind(userId, weddingDate, stampPhoto, stampMessage, timeCapsules, years, ts, ts).run()
  }
  return (await getDrawerProfile(userId))!
}

/** 커플 서랍 우표 타임라인(결혼식 + 마일스톤). buildCapsules를 프로필 데이터로 미러링. */
export async function buildCapsulesForUser(userId: string): Promise<CapsuleStamp[]> {
  const p = await ensureDrawerProfile(userId)
  let caps: Record<string, TimeCapsuleEntry> = {}
  try { caps = p.time_capsules ? (JSON.parse(p.time_capsules) as Record<string, TimeCapsuleEntry>) : {} } catch { caps = {} }
  const years = Math.max(3, Math.min(CAPSULE_YEARS_MAX, p.capsule_years || 3))
  const wedding: CapsuleStamp = {
    key: 'wedding', label: '결혼식', dateIso: p.wedding_date, dday: 0, unlocked: true,
    recorded: !!(p.stamp_photo || p.stamp_message), photo: p.stamp_photo, message: p.stamp_message,
  }
  const rest = milestoneStatuses(p.wedding_date, years).map<CapsuleStamp>((m) => {
    const e = caps[m.key]
    const photo = e?.photo || null
    const message = e?.message && e.message.trim() ? e.message : null
    return { key: m.key, label: m.label, dateIso: m.dateIso, dday: m.dday, unlocked: m.unlocked, recorded: !!(photo || message), photo, message }
  })
  return [wedding, ...rest]
}

/** 마일스톤 기록 저장(커플 단위). setTimeCapsule의 user-level 버전. */
export async function setUserTimeCapsule(userId: string, key: string, fields: { photo?: string | null; message?: string | null }): Promise<void> {
  const p = await ensureDrawerProfile(userId)
  let caps: Record<string, TimeCapsuleEntry> = {}
  try { caps = p.time_capsules ? (JSON.parse(p.time_capsules) as Record<string, TimeCapsuleEntry>) : {} } catch { caps = {} }
  const prev = caps[key] || { photo: null, message: '', createdAt: nowIso() }
  caps[key] = {
    photo: fields.photo !== undefined ? fields.photo : prev.photo,
    message: fields.message !== undefined ? (fields.message ?? '').toString().trim().slice(0, STAMP_MESSAGE_MAX) : prev.message,
    createdAt: prev.createdAt || nowIso(),
  }
  const db = await getDB()
  await db.prepare('UPDATE drawer_profiles SET time_capsules = ?, updated_at = ? WHERE user_id = ?').bind(JSON.stringify(caps), nowIso(), userId).run()
}

/** 결혼식 우표(사진/한 조각) 커플 단위 저장. */
export async function setUserWeddingStamp(userId: string, fields: { photo?: string | null; message?: string | null }): Promise<void> {
  await ensureDrawerProfile(userId)
  const db = await getDB()
  const sets: string[] = []
  const binds: (string | null)[] = []
  if (fields.photo !== undefined) { sets.push('stamp_photo = ?'); binds.push(fields.photo) }
  if (fields.message !== undefined) { sets.push('stamp_message = ?'); binds.push(fields.message ? fields.message.toString().trim().slice(0, STAMP_MESSAGE_MAX) : null) }
  if (!sets.length) return
  await db.prepare(`UPDATE drawer_profiles SET ${sets.join(', ')}, updated_at = ? WHERE user_id = ?`).bind(...binds, nowIso(), userId).run()
}

/** 우표 한 칸(1년) 추가(커플 단위). 새 값 반환. */
export async function incrementUserCapsuleYears(userId: string): Promise<number> {
  const p = await ensureDrawerProfile(userId)
  const next = Math.min(CAPSULE_YEARS_MAX, (p.capsule_years || 3) + 1)
  const db = await getDB()
  await db.prepare('UPDATE drawer_profiles SET capsule_years = ?, updated_at = ? WHERE user_id = ?').bind(next, nowIso(), userId).run()
  return next
}

// ── 커플(user) 단위 하객 사진 공유: 서랍당 링크 하나 ──
export interface CoupleGuestShare {
  userId: string
  slug: string | null
  enabled: boolean
  title: string | null
  description: string | null
  weddingDate: string | null
  invitationId: string | null // 지정한 대표 청첩장(미지정이면 null → 자동 폴백)
  cover: string | null // 첫 화면 사진(비우면 대표 청첩장 사진)
  nameStyle: 'en' | 'ko' | null // 이름 표기 — 영문 · 한글 (비우면 영문 이름 있으면 영문)
  coverY: number | null // 첫 화면 사진 세로 위치 (0 위 ~ 100 아래)
  coverCrop: ShareCoverCrop | null // 첫 화면 사진 자르기 (위치 · 크기)
  earlyOpen: boolean // 예식 전에 미리 열기 (테스트 · 미리 받기) — 마감(예식+10일)은 그대로
}
export interface ShareCoverCrop { cropX: number; cropY: number; cropWidth: number; cropHeight: number }

/** guest_share_cover 칸 — 예전엔 사진 주소만, 지금은 {cover, nameStyle, coverY, coverCrop, early} JSON */
type ShareLookRaw = { cover: string | null; nameStyle: 'en' | 'ko' | null; coverY: number | null; coverCrop: ShareCoverCrop | null; earlyOpen: boolean }
const cropOf = (c: unknown): ShareCoverCrop | null => {
  const o = c as Partial<ShareCoverCrop> | null
  if (!o || typeof o !== 'object') return null
  const n = (v: unknown) => (typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(1, v)) : null)
  const x = n(o.cropX), y = n(o.cropY), w = n(o.cropWidth), h = n(o.cropHeight)
  return x === null || y === null || w === null || h === null || w <= 0 || h <= 0 ? null : { cropX: x, cropY: y, cropWidth: w, cropHeight: h }
}
function shareLookOf(raw: string | null | undefined): ShareLookRaw {
  if (!raw) return { cover: null, nameStyle: null, coverY: null, coverCrop: null, earlyOpen: false }
  if (raw.startsWith('{')) {
    try {
      const o = JSON.parse(raw) as { cover?: string | null; nameStyle?: string | null; coverY?: number | null; coverCrop?: unknown; early?: boolean }
      return { cover: o.cover || null, nameStyle: o.nameStyle === 'en' || o.nameStyle === 'ko' ? o.nameStyle : null, coverY: typeof o.coverY === 'number' ? Math.max(0, Math.min(100, o.coverY)) : null, coverCrop: cropOf(o.coverCrop), earlyOpen: o.early === true }
    } catch { return { cover: null, nameStyle: null, coverY: null, coverCrop: null, earlyOpen: false } }
  }
  return { cover: raw, nameStyle: null, coverY: null, coverCrop: null, earlyOpen: false }
}

/** 커플 공유 슬러그 확보(없으면 생성). */
export async function ensureCoupleGuestShareSlug(userId: string): Promise<string> {
  const p = await ensureDrawerProfile(userId)
  if (p.guest_share_slug) return p.guest_share_slug
  const slug = crypto.randomUUID().replace(/-/g, '')
  const db = await getDB()
  await db.prepare('UPDATE drawer_profiles SET guest_share_slug = ?, updated_at = ? WHERE user_id = ?').bind(slug, nowIso(), userId).run()
  return slug
}

export async function getCoupleGuestShareByUser(userId: string): Promise<CoupleGuestShare | null> {
  const p = await getDrawerProfile(userId)
  if (!p) return null
  return { userId: p.user_id, slug: p.guest_share_slug ?? null, enabled: (p.guest_share_enabled ?? 0) === 1, title: p.guest_share_title ?? null, description: p.guest_share_description ?? null, weddingDate: p.wedding_date ?? null, invitationId: p.guest_share_invitation_id ?? null, ...shareLookOf(p.guest_share_cover) }
}

export async function getCoupleGuestShareBySlug(slug: string): Promise<CoupleGuestShare | null> {
  const db = await getDB()
  const p = await db.prepare('SELECT * FROM drawer_profiles WHERE guest_share_slug = ? LIMIT 1').bind(slug).first<DrawerProfileRow>()
  if (!p) return null
  return { userId: p.user_id, slug: p.guest_share_slug ?? null, enabled: (p.guest_share_enabled ?? 0) === 1, title: p.guest_share_title ?? null, description: p.guest_share_description ?? null, weddingDate: p.wedding_date ?? null, invitationId: p.guest_share_invitation_id ?? null, ...shareLookOf(p.guest_share_cover) }
}

/** 커플 하객 공유 설정 저장(켜기/제목/문구/대표 청첩장 지정). */
export async function setCoupleGuestShare(userId: string, fields: { enabled?: boolean; title?: string | null; description?: string | null; invitationId?: string | null; cover?: string | null; nameStyle?: 'en' | 'ko' | null; coverY?: number | null; coverCrop?: ShareCoverCrop | null; earlyOpen?: boolean }): Promise<void> {
  const prof = await ensureDrawerProfile(userId)
  const db = await getDB()
  const sets: string[] = []
  const binds: (string | number | null)[] = []
  if (fields.enabled !== undefined) { sets.push('guest_share_enabled = ?'); binds.push(fields.enabled ? 1 : 0) }
  if (fields.title !== undefined) { sets.push('guest_share_title = ?'); binds.push(fields.title ? fields.title.slice(0, 40) : null) }
  if (fields.description !== undefined) { sets.push('guest_share_description = ?'); binds.push(fields.description ? fields.description.slice(0, 120) : null) }
  if (fields.invitationId !== undefined) { sets.push('guest_share_invitation_id = ?'); binds.push(fields.invitationId || null) }
  if (fields.cover !== undefined || fields.nameStyle !== undefined || fields.coverY !== undefined || fields.coverCrop !== undefined || fields.earlyOpen !== undefined) {
    // 첫 화면 꾸밈(사진 · 이름 표기)을 한 칸에 — 예전 값(사진 주소만)도 읽힘
    const cur = shareLookOf(prof.guest_share_cover)
    const cover = fields.cover !== undefined ? (fields.cover ? String(fields.cover).slice(0, 500) : null) : cur.cover
    const nameStyle = fields.nameStyle !== undefined ? (fields.nameStyle === 'en' || fields.nameStyle === 'ko' ? fields.nameStyle : null) : cur.nameStyle
    // 사진을 바꾸면 위치는 처음(위쪽)으로
    const coverY = fields.coverY !== undefined ? (typeof fields.coverY === 'number' ? Math.max(0, Math.min(100, Math.round(fields.coverY))) : null) : fields.cover !== undefined ? null : cur.coverY
    // 자르기 — 사진을 바꾸면 처음으로
    const coverCrop = fields.coverCrop !== undefined ? cropOf(fields.coverCrop) : fields.cover !== undefined ? null : cur.coverCrop
    const early = fields.earlyOpen !== undefined ? fields.earlyOpen === true : cur.earlyOpen
    sets.push('guest_share_cover = ?')
    binds.push(cover || nameStyle || coverY !== null || coverCrop || early ? JSON.stringify({ cover, nameStyle, coverY, coverCrop, ...(early ? { early: true } : null) }) : null)
  }
  if (!sets.length) return
  await db.prepare(`UPDATE drawer_profiles SET ${sets.join(', ')}, updated_at = ? WHERE user_id = ?`).bind(...binds, nowIso(), userId).run()
}

/**
 * 커플 하객 사진이 저장될 '대표 청첩장' 해석.
 * 커플이 지정(guest_share_invitation_id)했고 유효한 결제 청첩장이면 그것을,
 * 아니면 자동(Drive 폴더 매핑 있는 것 우선 → 예식일이 오늘과 가장 가까운 것)으로 폴백.
 * 창(열림/마감)·이름·업로드 폴더·Drive 연결의 공통 기준.
 */
export async function resolveCoupleShareInvitation(userId: string): Promise<Invitation | null> {
  const invs = (await getInvitationsByUserId(userId)).filter((i) => ((i as unknown as { is_paid?: number }).is_paid ?? 0) === 1)
  if (!invs.length) return null
  const p = await getDrawerProfile(userId)
  const chosen = p?.guest_share_invitation_id
  if (chosen) {
    const hit = invs.find((i) => i.id === chosen)
    if (hit) return hit
  }
  return getCoupleUploadInvitation(userId)
}

export interface CouplePaidInvitationOption {
  id: string
  groomName: string | null
  brideName: string | null
  weddingDate: string | null
  templateId: string | null
}

/** 커플이 대표 청첩장으로 고를 수 있는 결제 청첩장 목록(예식일이 오늘과 가까운 순). */
export async function listCouplePaidInvitations(userId: string): Promise<CouplePaidInvitationOption[]> {
  const invs = (await getInvitationsByUserId(userId)).filter((i) => ((i as unknown as { is_paid?: number }).is_paid ?? 0) === 1)
  const dist = (d: string | null | undefined) => { const s = daysSinceWeddingKST(d ?? null); return s === null ? Infinity : Math.abs(s) }
  return [...invs]
    .sort((a, b) => dist(a.wedding_date) - dist(b.wedding_date))
    .map((i) => ({ id: i.id, groomName: i.groom_name ?? null, brideName: i.bride_name ?? null, weddingDate: i.wedding_date ?? null, templateId: i.template_id ?? null }))
}

/**
 * 커플 대표 청첩장 = 예식일이 오늘과 가장 가까운 결제 청첩장('지금의 예식' 기준).
 * 사진 공유 창(window)·이름·업로드 폴더·Drive 연결의 공통 기준.
 * 여러 청첩장의 예식일이 흩어져 있을 때 '가장 늦은 날짜'를 고르면 미래 청첩장이 잡혀
 * 창이 계속 닫혀 있으므로, 오늘과의 거리(절댓값)가 최소인 것을 선택한다.
 */
export async function getPrimaryPaidInvitation(userId: string): Promise<Invitation | null> {
  const invs = (await getInvitationsByUserId(userId)).filter((i) => ((i as unknown as { is_paid?: number }).is_paid ?? 0) === 1)
  if (!invs.length) return null
  const scored = invs.map((i) => {
    const since = daysSinceWeddingKST(i.wedding_date)
    return { i, dist: since === null ? Infinity : Math.abs(since) }
  })
  scored.sort((a, b) => a.dist - b.dist)
  return scored[0].i
}

/**
 * 커플 하객 업로드가 저장될 청첩장(Drive 폴더 호스트).
 * 이미 Drive 폴더 매핑(project_cloud_storage)이 있는 결제 청첩장을 우선(폴더 분산 방지),
 * 그중 오늘과 가장 가까운 예식일. 매핑된 게 없으면 대표(가장 가까운) 청첩장으로 폴백.
 * (창/이름은 getPrimaryPaidInvitation을 계속 쓰고, 폴더만 이 함수로 안정화)
 */
export async function getCoupleUploadInvitation(userId: string): Promise<Invitation | null> {
  const invs = (await getInvitationsByUserId(userId)).filter((i) => ((i as unknown as { is_paid?: number }).is_paid ?? 0) === 1)
  if (!invs.length) return null
  const db = await getDB()
  const ids = invs.map((i) => i.id)
  const placeholders = ids.map(() => '?').join(',')
  const rows = await db.prepare(`SELECT invitation_id FROM project_cloud_storage WHERE invitation_id IN (${placeholders})`).bind(...ids).all<{ invitation_id: string }>()
  const mapped = new Set((rows.results ?? []).map((r) => r.invitation_id))
  const dist = (i: Invitation) => { const s = daysSinceWeddingKST(i.wedding_date); return s === null ? Infinity : Math.abs(s) }
  const pool = invs.some((i) => mapped.has(i.id)) ? invs.filter((i) => mapped.has(i.id)) : invs
  return [...pool].sort((a, b) => dist(a) - dist(b))[0]
}

/**
 * 대상 청첩장에 Drive 폴더 매핑이 없으면, 커플의 계정 연결(cloud_connections)을 재사용해 생성.
 * 폴더 id는 null로 두고 Worker가 전송 시 생성한다. 계정 연결이 없으면 false(아직 Drive 미연결).
 */
export async function ensureCoupleDriveMapping(userId: string, invitationId: string): Promise<boolean> {
  const db = await getDB()
  const existing = await db.prepare('SELECT invitation_id FROM project_cloud_storage WHERE invitation_id = ? LIMIT 1').bind(invitationId).first<{ invitation_id: string }>()
  if (existing) return true
  const conn = await db.prepare("SELECT id FROM cloud_connections WHERE user_id = ? AND provider = 'google' ORDER BY updated_at DESC LIMIT 1").bind(userId).first<{ id: string }>()
  if (!conn) return false
  const ts = nowIso()
  await db.prepare('INSERT INTO project_cloud_storage (invitation_id, connection_id, root_folder_id, guest_folder_id, created_at, updated_at) VALUES (?, ?, NULL, NULL, ?, ?)').bind(invitationId, conn.id, ts, ts).run()
  return true
}

// ── post_drawers 행 ────────────────────────────────────────────────
export async function getPostDrawerByInvitationId(invitationId: string): Promise<PostDrawerRow | null> {
  const db = await getDB()
  return db.prepare('SELECT * FROM post_drawers WHERE invitation_id = ? LIMIT 1').bind(invitationId).first<PostDrawerRow>()
}

export async function getPostDrawerByArchiveSlug(archiveSlug: string): Promise<PostDrawerRow | null> {
  const db = await getDB()
  return db.prepare('SELECT * FROM post_drawers WHERE archive_slug = ? LIMIT 1').bind(archiveSlug).first<PostDrawerRow>()
}

/** Mode 2: 공개용 share_slug로 조회(/s 라우트 전용). archive_slug와 절대 혼용 금지. */
export async function getPostDrawerByShareSlug(shareSlug: string): Promise<PostDrawerRow | null> {
  const db = await getDB()
  return db.prepare('SELECT * FROM post_drawers WHERE share_slug = ? LIMIT 1').bind(shareSlug).first<PostDrawerRow>()
}

/** Mode 1: /i/[slug] 공개 링크 수동 비공개 토글(invitations.public_hidden). 데이터 삭제 아님. */
export async function setInvitationPublicHidden(invitationId: string, hidden: boolean): Promise<void> {
  const db = await getDB()
  await db.prepare('UPDATE invitations SET public_hidden = ?, updated_at = ? WHERE id = ?').bind(hidden ? 1 : 0, nowIso(), invitationId).run()
}

/** Mode 2: 비밀 청첩장 링크(share_slug) 확보. 활성 시 항상 존재(없으면 생성). post_drawers 행은 ensurePostDrawer로 보장. */
export async function ensureShareSlug(invitationId: string): Promise<string> {
  const row = await getPostDrawerByInvitationId(invitationId)
  if (row?.share_slug) return row.share_slug
  const db = await getDB()
  const slug = crypto.randomUUID().replace(/-/g, '')
  await db.prepare('UPDATE post_drawers SET share_slug = ?, share_enabled = 1, updated_at = ? WHERE invitation_id = ?').bind(slug, nowIso(), invitationId).run()
  return slug
}

/** Mode 2: share_enabled / share_password_hash 갱신(주어진 필드만). */
export async function updateShare(invitationId: string, fields: { share_enabled?: number; share_password_hash?: string | null }): Promise<void> {
  const sets: string[] = []
  const binds: (string | number | null)[] = []
  if (fields.share_enabled !== undefined) { sets.push('share_enabled = ?'); binds.push(fields.share_enabled) }
  if (fields.share_password_hash !== undefined) { sets.push('share_password_hash = ?'); binds.push(fields.share_password_hash) }
  if (sets.length === 0) return
  sets.push('updated_at = ?'); binds.push(nowIso())
  binds.push(invitationId)
  const db = await getDB()
  await db.prepare(`UPDATE post_drawers SET ${sets.join(', ')} WHERE invitation_id = ?`).bind(...binds).run()
}

/**
 * /s 인증 세션 쿠키 값 = sha256(shareSlug + ':' + share_password_hash).
 * 비밀번호가 바뀌면 hash가 바뀌어 기존 쿠키가 자동 무효화됨(별도 DB 컬럼 불필요).
 */
export async function shareCookieToken(shareSlug: string, passwordHash: string): Promise<string> {
  const data = new TextEncoder().encode(`${shareSlug}:${passwordHash}`)
  const buf = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** 행이 없으면 archive_slug와 함께 lazy 생성. 항상 archive_slug가 있는 행을 반환. */
export async function ensurePostDrawer(invitationId: string): Promise<PostDrawerRow> {
  const existing = await getPostDrawerByInvitationId(invitationId)
  if (existing && existing.archive_slug) return existing
  const db = await getDB()
  const ts = nowIso()
  if (existing && !existing.archive_slug) {
    const slug = crypto.randomUUID().replace(/-/g, '')
    await db.prepare('UPDATE post_drawers SET archive_slug = ?, updated_at = ? WHERE invitation_id = ?').bind(slug, ts, invitationId).run()
    return (await getPostDrawerByInvitationId(invitationId))!
  }
  // 신규 모임 생성: 계정당 모임 수 상한 체크 (백스톱)
  const owner = await db.prepare('SELECT user_id FROM invitations WHERE id = ?').bind(invitationId).first<{ user_id: string }>()
  if (owner?.user_id) {
    const cnt = await db
      .prepare('SELECT COUNT(*) AS c FROM post_drawers p JOIN invitations i ON p.invitation_id = i.id WHERE i.user_id = ?')
      .bind(owner.user_id)
      .first<{ c: number }>()
    if ((cnt?.c ?? 0) >= POST_DRAWER_MAX_PER_ACCOUNT) {
      throw new Error(`데이드로어 모임은 계정당 최대 ${POST_DRAWER_MAX_PER_ACCOUNT}개까지 만들 수 있어요.`)
    }
  }
  const slug = crypto.randomUUID().replace(/-/g, '')
  await db
    .prepare('INSERT INTO post_drawers (invitation_id, archive_slug, created_at, updated_at) VALUES (?, ?, ?, ?)')
    .bind(invitationId, slug, ts, ts)
    .run()
  return (await getPostDrawerByInvitationId(invitationId))!
}

// ── 공개 collection (우표 최소 필드만) ─────────────────────────────
/** 발행된 청첩장들의 우표. 금지 필드(archive_slug/비밀번호/메시지/파일/Drive/id)는 절대 포함하지 않는다. */
export async function getStampCollection(): Promise<Stamp[]> {
  const db = await getDB()
  // 공개 컬렉션(우표) = ① 관리자가 직접 추가한 우표(collection_stamps) + ② admin이 공개로 전환한 발행 청첩장 우표.
  //   ②는 기본 비공개(opt-in): meta.stampPublic === true 인 것만 노출. PII(이름)는 노출하지 않음(name:'').
  const admin = (
    await db
      .prepare('SELECT photo, message, wedding_date FROM collection_stamps WHERE IFNULL(hidden,0) = 0 ORDER BY wedding_date DESC, created_at DESC')
      .all<{ photo: string | null; message: string | null; wedding_date: string | null }>()
  ).results || []
  const adminStamps: Stamp[] = admin.map((r) => ({
    photo: r.photo && r.photo.trim() ? r.photo.trim() : null,
    name: '',
    weddingDate: r.wedding_date ?? null,
    message: r.message && r.message.trim() ? r.message.trim() : null,
  }))

  // ② 발행 청첩장 우표: 사진=우표전용사진 or 카카오썸네일, 한마디=stamp_message or 사랑문구, 숨김 제외
  const inv = (
    await db
      .prepare(
        `SELECT i.id AS id, i.content AS content, i.wedding_date AS wedding_date, p.stamp_message AS stamp_message
         FROM invitations i LEFT JOIN post_drawers p ON p.invitation_id = i.id
         WHERE i.is_published = 1`,
      )
      .all<{ id: string; content: string | null; wedding_date: string | null; stamp_message: string | null }>()
  ).results || []
  const invStamps: Stamp[] = inv
    .filter((r) => stampPublicOf(r.content))
    .map((r) => {
      const photo = drawerStampPhotoOf(r.content) || kakaoThumbnailOf(r.content)
      const msg = r.stamp_message && r.stamp_message.trim() ? r.stamp_message.trim() : pickLoveFragment(r.id || r.wedding_date || '')
      return { photo: photo || null, name: '', weddingDate: r.wedding_date ?? null, message: msg }
    })

  // 병합 + 예식일 최신순(날짜 없는 것은 뒤로)
  return [...adminStamps, ...invStamps].sort((a, b) => (b.weddingDate || '').localeCompare(a.weddingDate || ''))
}

// ── 관리자 컬렉션 우표 CRUD ─────────────────────────────────────────
export interface CollectionStamp {
  id: string
  photo: string | null
  message: string | null
  weddingDate: string | null
  hidden: boolean
  createdAt: string
}

function mapCollectionRow(r: { id: string; photo: string | null; message: string | null; wedding_date: string | null; hidden: number | null; created_at: string }): CollectionStamp {
  return { id: r.id, photo: r.photo, message: r.message, weddingDate: r.wedding_date, hidden: (r.hidden ?? 0) === 1, createdAt: r.created_at }
}

export async function listCollectionStamps(): Promise<CollectionStamp[]> {
  const db = await getDB()
  const rows = (
    await db
      .prepare('SELECT id, photo, message, wedding_date, hidden, created_at FROM collection_stamps ORDER BY wedding_date DESC, created_at DESC')
      .all<{ id: string; photo: string | null; message: string | null; wedding_date: string | null; hidden: number | null; created_at: string }>()
  ).results || []
  return rows.map(mapCollectionRow)
}

export async function createCollectionStamp(fields: { photo?: string | null; message?: string | null; weddingDate?: string | null }): Promise<CollectionStamp> {
  const db = await getDB()
  const id = `cs_${crypto.randomUUID()}`
  const ts = nowIso()
  const msg = fields.message ? fields.message.toString().trim().slice(0, STAMP_MESSAGE_MAX) : null
  await db
    .prepare('INSERT INTO collection_stamps (id, photo, message, wedding_date, hidden, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)')
    .bind(id, fields.photo ?? null, msg, fields.weddingDate ?? null, ts, ts)
    .run()
  const row = await db.prepare('SELECT id, photo, message, wedding_date, hidden, created_at FROM collection_stamps WHERE id = ?').bind(id).first<{ id: string; photo: string | null; message: string | null; wedding_date: string | null; hidden: number | null; created_at: string }>()
  return mapCollectionRow(row!)
}

export async function updateCollectionStamp(id: string, fields: { photo?: string | null; message?: string | null; weddingDate?: string | null; hidden?: boolean }): Promise<CollectionStamp | null> {
  const db = await getDB()
  const sets: string[] = []
  const binds: (string | number | null)[] = []
  if (fields.photo !== undefined) { sets.push('photo = ?'); binds.push(fields.photo) }
  if (fields.message !== undefined) { sets.push('message = ?'); binds.push(fields.message ? fields.message.toString().trim().slice(0, STAMP_MESSAGE_MAX) : null) }
  if (fields.weddingDate !== undefined) { sets.push('wedding_date = ?'); binds.push(fields.weddingDate) }
  if (fields.hidden !== undefined) { sets.push('hidden = ?'); binds.push(fields.hidden ? 1 : 0) }
  if (sets.length === 0) return null
  sets.push('updated_at = ?'); binds.push(nowIso())
  binds.push(id)
  await db.prepare(`UPDATE collection_stamps SET ${sets.join(', ')} WHERE id = ?`).bind(...binds).run()
  const row = await db.prepare('SELECT id, photo, message, wedding_date, hidden, created_at FROM collection_stamps WHERE id = ?').bind(id).first<{ id: string; photo: string | null; message: string | null; wedding_date: string | null; hidden: number | null; created_at: string }>()
  return row ? mapCollectionRow(row) : null
}

export async function deleteCollectionStamp(id: string): Promise<void> {
  const db = await getDB()
  await db.prepare('DELETE FROM collection_stamps WHERE id = ?').bind(id).run()
}

// ── 개인 POST DRAWER 집계 (owner/공유인증 통과 후에만 반환) ─────────
interface FileKindCount { images: number; videos: number }
export interface PostDrawerMessage {
  id: string
  guestName: string
  message: string
  source: string | null // null/'guestbook' | 'rsvp' | 'photo_share' | 'geunnal'
  isPublic: boolean // is_public NULL → 공개로 해석
  createdAt: string
  images: number
  videos: number
  photoUrl?: string | null // 데이드로어(근날) 모임관리 사진 등 직접 표시 가능한 URL
  group?: string | null // 데이드로어 모임(이벤트) 이름 — 모임별 그룹 표시용
}
/**
 * 함께 남겨준 순간 = Guest Share 묶음(사람 단위). 이름+메시지+개수만 담고,
 * 실제 Drive 미디어는 key로 media API를 눌러야 on-demand 로드(초기 자동 로드 없음).
 * key: 'msg_<guestbookMessageId>'(메시지 묶음) | 'ses_<sessionId>'(메시지 없이 사진만).
 * 내부 세션/파일 접근은 media API가 owner+invitation 소속으로 재검증한다.
 */
export interface MomentBundle {
  key: string
  guestName: string | null
  message: string | null
  createdAt: string
  images: number
  videos: number
}
export interface PostDrawerData {
  archiveSlug: string
  invitation: { id: string; slug: string | null; templateId: string } // 바로가기/공유 URL 구성용
  share: { enabled: boolean; shareSlug: string | null } // owner의 비밀 청첩장(/s) 바로가기용
  stamp: Stamp
  daysMarried: number | null // 예식일로부터 지난 일수(KST). 서랍 D-day 표시용.
  capsules: CapsuleStamp[] // 타임머신 우표(결혼식 + 100일/1년/2년/3년). 서랍 전용.
  messages: PostDrawerMessage[] // 받은 마음: 방명록 + RSVP + 모임(근날) + photo_share(하객 사진 메시지).
  moments: MomentBundle[] // 함께 남겨준 순간: photo_share 메시지 묶음 + 사진만 세션
  summary: { totalMessages: number; publicMessages: number; privateMessages: number; totalImages: number; totalVideos: number }
  driveFolderUrl: string | null // 하객 사진이 모이는 커플 Google Drive 폴더(있으면) — 앱에서 썸네일 대신 Drive로 열람
}

function isVideo(mime: string | null): boolean {
  return !!mime && mime.toLowerCase().startsWith('video')
}
const RECEIVED = new Set(['uploaded', 'queued', 'transferring', 'completed'])

/**
 * 개인 POST DRAWER 데이터 집계. 방명록(공개+photo_share) + 세션/파일 카운트.
 * R2 cleanup 이후에도 메시지·파일 행(google_file_id 등)이 남으므로 카운트/기록은 계속 유효.
 */
export async function getPostDrawerData(
  invitation: Pick<Invitation, 'id' | 'groom_name' | 'bride_name' | 'wedding_date' | 'content' | 'slug' | 'template_id'>,
  row: PostDrawerRow,
): Promise<PostDrawerData> {
  const db = await getDB()

  // 메시지(공개 방명록 + photo_share 전부)
  const messagesRaw = await getGuestbookMessages(invitation.id, true)

  // 세션 + 파일 (카운트용)
  const sessions = (
    await db
      .prepare('SELECT id, guestbook_message_id, guest_name, created_at FROM guest_upload_sessions WHERE invitation_id = ?')
      .bind(invitation.id)
      .all<{ id: string; guestbook_message_id: string | null; guest_name: string | null; created_at: string }>()
  ).results || []
  const files = (
    await db
      .prepare('SELECT session_id, mime_type, status FROM guest_upload_files WHERE invitation_id = ?')
      .bind(invitation.id)
      .all<{ session_id: string; mime_type: string | null; status: string }>()
  ).results || []

  // sessionId → 파일 카운트
  const bySession = new Map<string, FileKindCount>()
  for (const f of files) {
    if (!RECEIVED.has(f.status)) continue
    const c = bySession.get(f.session_id) || { images: 0, videos: 0 }
    if (isVideo(f.mime_type)) c.videos++
    else c.images++
    bySession.set(f.session_id, c)
  }
  // guestbook_message_id → 카운트(연결된 세션 합산)
  const byMessage = new Map<string, FileKindCount>()
  for (const s of sessions) {
    if (!s.guestbook_message_id) continue
    const sc = bySession.get(s.id) || { images: 0, videos: 0 }
    const c = byMessage.get(s.guestbook_message_id) || { images: 0, videos: 0 }
    c.images += sc.images
    c.videos += sc.videos
    byMessage.set(s.guestbook_message_id, c)
  }

  // 받은 마음 = 청첩장 방명록만(photo_share는 '함께 남겨준 순간'으로 분리)
  const guestbookMessages: PostDrawerMessage[] = messagesRaw
    .filter((m) => (m.source ?? null) !== 'photo_share')
    .map((m) => ({
      id: m.id,
      guestName: m.guest_name,
      message: m.message,
      source: m.source ?? null, // null/'guestbook' = 청첩장 방명록
      isPublic: (m.is_public ?? null) !== 0, // NULL/1 → 공개, 0 → 비공개
      createdAt: m.created_at,
      images: 0,
      videos: 0,
    }))

  // RSVP 메시지(rsvp_responses.message)도 '받은 마음'에 포함 (source='rsvp')
  const rsvpRaw = (
    await db
      .prepare("SELECT id, guest_name, message, created_at FROM rsvp_responses WHERE invitation_id = ? AND message IS NOT NULL AND trim(message) != '' ORDER BY created_at DESC")
      .bind(invitation.id)
      .all<{ id: string; guest_name: string; message: string; created_at: string }>()
  ).results || []
  const rsvpMessages: PostDrawerMessage[] = rsvpRaw.map((r) => ({
    id: `rsvp_${r.id}`,
    guestName: r.guest_name,
    message: r.message,
    source: 'rsvp',
    isPublic: true,
    createdAt: r.created_at,
    images: 0,
    videos: 0,
  }))

  // 데이드로어(근날) 모임관리 submissions(모임별 참석자의 message + photo)도 '받은 마음'에 포함
  let geunnalMessages: PostDrawerMessage[] = []
  try {
    const geunnalRaw = (
      await db
        .prepare(
          `SELECT s.id AS id, s.guest_name AS guest_name, s.is_anonymous AS is_anonymous,
                  s.message AS message, s.photo_url AS photo_url, s.created_at AS created_at,
                  e.name AS event_name
           FROM geunnal_submissions s
           JOIN geunnal_events e ON s.event_id = e.id
           JOIN geunnal_pages p ON e.page_id = p.id
           WHERE p.invitation_id = ?
           ORDER BY s.created_at DESC`,
        )
        .bind(invitation.id)
        .all<{ id: string; guest_name: string; is_anonymous: number | null; message: string | null; photo_url: string | null; created_at: string; event_name: string | null }>()
    ).results || []
    geunnalMessages = geunnalRaw
      .filter((sm) => (sm.message && sm.message.trim()) || sm.photo_url)
      .map((sm) => ({
        id: `geunnal_${sm.id}`,
        guestName: sm.is_anonymous ? '익명' : sm.guest_name,
        message: sm.message || '',
        source: 'geunnal',
        isPublic: true,
        createdAt: sm.created_at,
        photoUrl: sm.photo_url || null,
        group: sm.event_name || '모임',
        images: sm.photo_url ? 1 : 0,
        videos: 0,
      }))
  } catch (e) {
    console.error('geunnal submissions load failed:', e)
  }

  // photo_share(사진과 함께 온 메시지)도 '받은 마음'에 포함 — 사진은 Drive에 보관, 여기선 보낸 이·메시지·사진 수를 노출
  const photoShareMessages: PostDrawerMessage[] = messagesRaw
    .filter((m) => (m.source ?? null) === 'photo_share')
    .map((m) => {
      const c = byMessage.get(m.id) || { images: 0, videos: 0 }
      return {
        id: m.id,
        guestName: m.guest_name,
        message: m.message,
        source: 'photo_share' as const,
        isPublic: false, // 하객 사진 공유 메시지는 비공개(오너만 확인)
        createdAt: m.created_at,
        images: c.images,
        videos: c.videos,
      }
    })

  // 청첩장 방명록 + RSVP + share 비공개(photo_share) + 데이드로어(근날) 통합(최신순)
  const messages: PostDrawerMessage[] = [...guestbookMessages, ...rsvpMessages, ...geunnalMessages, ...photoShareMessages].sort((a, b) =>
    a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0,
  )

  // 함께 남겨준 순간 묶음 —
  // (1) photo_share 메시지 묶음: 메시지 + 연결된 세션 파일 합산
  const photoShareRaw = messagesRaw.filter((m) => (m.source ?? null) === 'photo_share')
  const momentsFromMsg: MomentBundle[] = photoShareRaw.map((m) => {
    const c = byMessage.get(m.id) || { images: 0, videos: 0 }
    return { key: `msg_${m.id}`, guestName: m.guest_name, message: m.message || null, createdAt: m.created_at, images: c.images, videos: c.videos }
  })
  // (2) 메시지 없이 사진만 보낸 세션
  const momentsFromSession: MomentBundle[] = sessions
    .filter((s) => !s.guestbook_message_id)
    .map((s) => {
      const c = bySession.get(s.id) || { images: 0, videos: 0 }
      return { key: `ses_${s.id}`, guestName: s.guest_name, message: null as string | null, createdAt: s.created_at, images: c.images, videos: c.videos }
    })
    .filter((b) => b.images > 0 || b.videos > 0)
  const moments: MomentBundle[] = [...momentsFromMsg, ...momentsFromSession].sort((a, b) =>
    a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0,
  )

  let totalImages = 0
  let totalVideos = 0
  for (const c of bySession.values()) {
    totalImages += c.images
    totalVideos += c.videos
  }
  const privateMessages = messages.filter((m) => !m.isPublic).length
  const stamp = resolveStamp(invitation, row)

  // 하객 사진 폴더(커플 Drive) 링크 — 있으면 앱에서 썸네일 대신 Drive로 바로 보게 한다.
  const storage = await getProjectStorage(invitation.id)
  const driveFolderUrl = storage?.guest_folder_id
    ? `https://drive.google.com/drive/folders/${storage.guest_folder_id}`
    : null

  return {
    archiveSlug: row.archive_slug || '',
    invitation: { id: invitation.id, slug: invitation.slug ?? null, templateId: invitation.template_id },
    share: { enabled: (row.share_enabled ?? 0) === 1, shareSlug: row.share_slug ?? null },
    stamp,
    daysMarried: daysSinceWeddingKST(invitation.wedding_date),
    capsules: buildCapsules(invitation.wedding_date ?? null, invitation.content ?? null, { photo: stamp.photo, message: stamp.message }),
    messages,
    moments,
    summary: {
      totalMessages: messages.length,
      publicMessages: messages.length - privateMessages,
      privateMessages,
      totalImages,
      totalVideos,
    },
    driveFolderUrl,
  }
}

// ── 통합 내 서랍 (user 단위 집계) — 통합 RSVP(getRsvpOverview) 패턴을 그대로 따른다 ──
export interface DrawerInvOverview {
  invitationId: string
  archiveSlug: string
  label: string // drawerLabel > 신랑·신부 이름 > 템플릿 라벨
  typeLabel: string // 템플릿 유형(동명 청첩장 구분용)
  weddingDate: string | null
  templateId: string
  locked: boolean // 장기보관 미신청 & 예식+30일 → 만료 잠김
  hidden: boolean // 관리자 서랍 잠금
  share: { shareSlug: string | null; enabled: boolean; hasPassword: boolean; canManage: boolean } // 청첩장별 시크릿 링크+비번(각각)
  counts: { messages: number; photos: number } | null // 잠김/숨김이면 null(데이터 미노출)
  driveFolderUrl: string | null // 하객 사진(우리의 순간) Drive 폴더
  publicHidden: boolean // 기존 청첩장(/i) 수동 비공개 여부
  canTogglePublic: boolean // 공개 토글 가능 시점(예식 다음날~30일)
  customLabel: string // 커플이 직접 정한 이름(없으면 '') — 이름 변경 칸 채우기용
  cover: string | null // 청첩장 대표 사진(하객 사진 공유 첫 화면과 같은 순서) — 서랍 카드 썸네일
  fab: boolean // 청첩장 화면에 '사진 공유' 팝업(FAB) 표시 여부(content.meta.guestShareFab, 기본 true)
}
export interface DrawerAggMessage {
  id: string
  guestName: string
  message: string
  source: string | null
  createdAt: string
  images: number
  videos: number
  photoUrl?: string | null
  group?: string | null
  invitationId: string // 어느 청첩장인지(청첩장별 필터/전체보기용)
  invLabel: string
}
export interface UserDrawerOverview {
  header: { name: string; weddingDate: string | null; daysMarried: number | null }
  capsules: CapsuleStamp[] // 커플 단위 우표 타임라인(결혼식 + 마일스톤)
  invitations: DrawerInvOverview[]
  messages: DrawerAggMessage[] // 받은 마음(방명록+RSVP+근날) 통합, 최신순. photo_share 제외(청첩장별 서랍에서).
}

/** [owner] 로그인 유저의 모든 결제완료 청첩장을 하나의 서랍으로 통합 집계. */
export async function getUserDrawerOverview(userId: string): Promise<UserDrawerOverview> {
  const all = await getInvitationsByUserId(userId)
  const paid = all.filter((i) => ((i as unknown as { is_paid?: number }).is_paid ?? 0) === 1)
  const invitations: DrawerInvOverview[] = []
  const messages: DrawerAggMessage[] = []
  for (const inv of paid) {
    const content = (inv as unknown as { content?: string | null }).content ?? null
    const hidden = stampHiddenOf(content)
    const locked = isPostDrawerLockedByExpiry(content, inv.wedding_date)
    await ensurePostDrawer(inv.id)
    if (!hidden && !locked) await ensureShareSlug(inv.id)
    const row = await getPostDrawerByInvitationId(inv.id)
    // 기본 라벨 = 템플릿 종류(OUR/THE SIMPLE 등). 커플은 이름이 모든 청첩장에 동일해 구분이 안 되고,
    // 서랍 헤더에 이미 이름이 나오므로 per-청첩장 구분은 템플릿이 유용. 커플이 '이름 변경'으로 지정하면 그게 우선.
    // 청첩장 이름(내 청첩장 목록 · 서랍 '이름 변경' 공통) > 예전 서랍 별칭 > 신랑 · 신부 이름 > 템플릿 (템플릿은 typeLabel 로 따로 함께 보여줌)
    const customLabel = (inv as unknown as { title?: string | null }).title?.trim() || drawerLabelOf(content)
    const label = customLabel || [inv.groom_name, inv.bride_name].filter(Boolean).join(' · ') || rsvpTemplateLabel(inv.template_id)
    let counts: { messages: number; photos: number } | null = null
    let driveFolderUrl: string | null = null
    if (!hidden && !locked && row) {
      const data = await getPostDrawerData(inv, row)
      counts = { messages: data.summary.totalMessages, photos: data.summary.totalImages }
      driveFolderUrl = data.driveFolderUrl
      for (const m of data.messages) {
        messages.push({ id: m.id, guestName: m.guestName, message: m.message, source: m.source, createdAt: m.createdAt, images: m.images, videos: m.videos, photoUrl: m.photoUrl ?? null, group: m.group ?? null, invitationId: inv.id, invLabel: label })
      }
    }
    invitations.push({
      invitationId: inv.id,
      archiveSlug: row?.archive_slug || '',
      label,
      customLabel: customLabel || '',
      typeLabel: rsvpTemplateLabel(inv.template_id),
      weddingDate: inv.wedding_date ?? null,
      templateId: inv.template_id,
      locked,
      hidden,
      share: {
        shareSlug: row?.share_slug ?? null,
        enabled: (row?.share_enabled ?? 0) === 1,
        hasPassword: !!row?.share_password_hash,
        canManage: !hidden && !locked && isPostDrawerActiveKST(inv.wedding_date),
      },
      counts,
      driveFolderUrl,
      publicHidden: (inv as unknown as { public_hidden?: number }).public_hidden === 1,
      canTogglePublic: isPostDrawerActiveKST(inv.wedding_date) && !isWeddingArchivedKST(inv.wedding_date),
      cover: buildShareLook(inv).cover || null,
      fab: (() => { try { return (JSON.parse(content || '{}') as { meta?: { guestShareFab?: unknown } })?.meta?.guestShareFab !== false } catch { return true } })(),
    })
  }
  messages.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
  // 헤더는 가장 최근 예식 청첩장 하나에서 이름·날짜를 함께 도출(실제 한 커플은 이름 동일). 우표 프로필 시드와 동일 기준.
  const primary = [...paid].sort((a, b) => ((a.wedding_date || '') < (b.wedding_date || '') ? 1 : -1))[0] || null
  const weddingDate = primary?.wedding_date ?? null
  const name = primary ? [primary.groom_name, primary.bride_name].filter(Boolean).join(' · ') || '우리' : '우리'
  const capsules = paid.length ? await buildCapsulesForUser(userId) : []
  return { header: { name, weddingDate, daysMarried: daysSinceWeddingKST(weddingDate) }, capsules, invitations, messages }
}
