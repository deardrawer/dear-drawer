/**
 * 방명록 — 하객이 자기 글을 수정 · 삭제 (2026-12-23)
 * - 글을 쓰면 서버가 그 글 전용 열쇠(editKey)를 만들어 글쓴이 브라우저에만 돌려줌 → 같은 브라우저에서 수정 · 삭제
 * - 하객이 비밀번호(선택)를 정해 두면 다른 브라우저 · 기기에서도 그 비밀번호로 수정 · 삭제
 * DB 에는 해시만 저장하고, 응답에서는 해시를 빼서 보냄 (publicGuestbookMessage)
 */
import type { GuestbookMessage } from '@/lib/db'

const PEPPER = process.env.NEXTAUTH_SECRET || process.env.JWT_SECRET || 'deardrawer-guestbook'

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** 글마다 다른 해시 — 같은 비밀번호라도 글이 다르면 다른 값 */
export const hashEditKey = (messageId: string, key: string) => sha256Hex(`gb-key:${messageId}:${key}:${PEPPER}`)
export const hashPassword = (messageId: string, password: string) => sha256Hex(`gb-pw:${messageId}:${password}:${PEPPER}`)

export function newEditKey(): string {
  const a = new Uint8Array(24)
  crypto.getRandomValues(a)
  return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** 비밀번호 규칙 — 숫자 4자리 (비우면 없음) */
export function normalizePassword(v: unknown): string | null | 'invalid' {
  if (v == null || v === '') return null
  const s = String(v).trim()
  if (!s) return null
  return /^\d{4}$/.test(s) ? s : 'invalid'
}

/** 열쇠 또는 비밀번호가 맞는지 */
export async function canGuestEdit(msg: GuestbookMessage, editKey?: string | null, password?: string | null): Promise<boolean> {
  if (editKey && msg.edit_key_hash && (await hashEditKey(msg.id, editKey)) === msg.edit_key_hash) return true
  if (password && msg.password_hash && (await hashPassword(msg.id, password)) === msg.password_hash) return true
  return false
}

/** 하객에게 보내는 모양 — 해시는 빼고, 비밀번호가 있는지만 */
export function publicGuestbookMessage(m: GuestbookMessage) {
  const { edit_key_hash: _k, password_hash, ...rest } = m
  void _k
  return { ...rest, hasPassword: !!password_hash }
}

/** 비밀번호 맞히기 막기 — IP 마다 1분에 10번 (작업자 메모리 기준, 대략적) */
const tries = new Map<string, { n: number; reset: number }>()
export function passwordRateLimited(ip: string): boolean {
  const now = Date.now()
  const t = tries.get(ip)
  if (!t || now > t.reset) { tries.set(ip, { n: 1, reset: now + 60_000 }); return false }
  t.n++
  return t.n > 10
}
