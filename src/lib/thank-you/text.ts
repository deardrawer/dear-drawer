// 감사장 문구 도구 — 예시 문구 · 자리표시자 · 서명 · 날짜 표기 · 글자 수 안내
import type { Person, ThankYouCommon, TextOverride } from './schema'

/* ── 날짜 ── */
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export function parseYmd(d: string): { y: number; m: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || '')
  if (!m) return null
  return { y: +m[1], m: +m[2], day: +m[3] }
}
/** 26 December 2026 */
export function dateEn(d: string): string {
  const p = parseYmd(d)
  return p ? `${p.day} ${EN_MONTHS[p.m - 1]} ${p.y}` : ''
}
/** 2026. 12. 26 */
export function dateKo(d: string): string {
  const p = parseYmd(d)
  return p ? `${p.y}. ${String(p.m).padStart(2, '0')}. ${String(p.day).padStart(2, '0')}` : ''
}
/** 12월 26일 */
export function dateKoShort(d: string): string {
  const p = parseYmd(d)
  return p ? `${p.m}월 ${p.day}일` : ''
}

/* ── 이름 · 부모 ── */
const fullOf = (p: Person) => (p.fullName || p.name || '').trim()
const parentName = (n?: { name: string; deceased?: boolean }) => (n?.name ? `${n.deceased ? '故 ' : ''}${n.name}` : '')

/** 한성호 · 김미정의 장남 지훈 — 부모 이름이 없으면 '' */
export function parentsLine(p: Person): string {
  const names = [parentName(p.father), parentName(p.mother)].filter(Boolean).join(' · ')
  if (!names) return ''
  const rel = (p.relation || '').trim()
  return `${names}의 ${rel}${rel ? ' ' : ''}${p.name || ''}`.trim()
}

/** 양쪽에 나눠 적을 때 — { parents: '한성호 · 김미정의', child: '장남 지훈' }, 부모 이름이 없으면 null */
export function parentsParts(p: Person): { parents: string; child: string } | null {
  const names = [parentName(p.father), parentName(p.mother)].filter(Boolean).join(' · ')
  if (!names) return null
  const rel = (p.relation || '').trim()
  return { parents: `${names}의`, child: `${rel ? rel + ' ' : ''}${p.name || ''}`.trim() }
}

/** 서명 — 직접 쓴 서명이 있으면 그대로 */
/** 화면에 들어갈 서명 — 직접 쓰지 않았으면 자동(이름이 아직 없으면 fallback), 지웠으면 빈 값(서명 빠짐) */
export function autoSignature(c: ThankYouCommon, fallback = ''): string {
  if (c.text.signature !== undefined) return c.text.signature.trim()
  return defaultSignature(c) || fallback
}
export function defaultSignature(c: ThankYouCommon): string {
  const living = (p: Person) => [p.father, p.mother].filter(x => x?.name && !x.deceased).map(x => x!.name).join(' · ')
  if (c.sender.type === 'hosts') {
    const g = living(c.groom), b = living(c.bride)
    const side = c.sender.hostSide || 'groom'
    if (side === 'groom' && g) return `${g} 올림`
    if (side === 'bride' && b) return `${b} 올림`
    if (side === 'both' && (g || b)) return [g, b].filter(Boolean).join('\n') + ' 올림'
  }
  const names = [fullOf(c.groom), fullOf(c.bride)].filter(Boolean).join(' · ')
  return names ? `${names} 드림` : ''
}

/* ── 자리표시자 ── {신랑} {신부} {자녀} {예식일} ── */
export function fillPlaceholders(text: string, c: ThankYouCommon): string {
  const side = c.sender.hostSide || 'groom'
  const child = c.sender.type === 'hosts'
    ? (side === 'bride' ? c.bride.name : side === 'groom' ? c.groom.name : `${c.groom.name}와 ${c.bride.name}`)
    : ''
  return (text || '')
    .replace(/\{신랑\}/g, c.groom.name || '신랑')
    .replace(/\{신부\}/g, c.bride.name || '신부')
    .replace(/\{자녀\}/g, child || '두 사람')
    .replace(/\{예식일\}/g, dateKoShort(c.weddingDate) || '결혼식 날')
}

export function paragraphs(text: string): string[] {
  return (text || '').replace(/\r/g, '').split(/\n\s*\n/).map(s => s.trim()).filter(Boolean)
}

/* ── 예시 문구 — presets.ts ── */
export { TEXT_PRESETS, TONE_LABEL, presetsFor, DEFAULT_PRESET_ID, type Tone, type TextPreset } from './presets'

/* ── 디자인별 문구 · 그 디자인에서만 고친 문구 ── */
export function resolveOverride(o: TextOverride | undefined, common: string): { value: string; overridden: boolean; stale: boolean } {
  if (!o) return { value: common, overridden: false, stale: false }
  return { value: o.value, overridden: true, stale: o.base !== common }
}

/* ── 글자 수 — 디자인에 알맞은 글자 수(권장)와 최대 글자 수. 줄바꿈은 세지 않음 ── */
export interface TextLimit {
  recommend?: number    // 디자인상 가장 보기 좋은 글자 수
  max: number           // 최대 — 이보다 길게는 입력되지 않음 (이미 긴 글은 자르지 않음)
}
export interface LimitReport {
  ok: boolean           // 최대 이내
  count: number
  over: boolean         // 권장보다 김
}

export const countChars = (s: string) => [...(s || '').replace(/\r?\n/g, '')].length

export function checkLimit(text: string, limit?: TextLimit): LimitReport {
  const count = countChars(text)
  if (!limit) return { ok: true, count, over: false }
  return { ok: count <= limit.max, count, over: !!limit.recommend && count > limit.recommend }
}

/* ── 카카오톡 · 링크 미리보기 기본 문구 ── */
export const SHARE_DESCRIPTION_DEFAULT = '보내 주신 따뜻한 마음에 감사드립니다.'
/** 한지훈 ♥ 윤서연 모바일 감사장 — 성까지 적은 이름 우선 */
export function shareTitleDefault(c: ThankYouCommon): string {
  const g = c.groom.fullName || c.groom.name || '신랑', b = c.bride.fullName || c.bride.name || '신부'
  return `${g} ♥ ${b} 모바일 감사장`
}
