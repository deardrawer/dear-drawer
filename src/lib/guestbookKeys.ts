/**
 * 방명록 — 글을 쓴 브라우저에 그 글의 열쇠를 저장 (같은 브라우저에서 수정 · 삭제) · 2026-12-23
 * 서버(POST /api/guestbook)가 돌려준 editKey 를 청첩장별로 보관
 */
const keyOf = (invitationId: string) => `dd-gb-keys:${invitationId}`

function read(invitationId: string): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(keyOf(invitationId)) || '{}') || {} } catch { return {} }
}

export function saveGuestbookKey(invitationId: string | undefined | null, messageId: string | undefined | null, editKey: string | undefined | null) {
  if (!invitationId || !messageId || !editKey) return
  try {
    const m = read(invitationId)
    m[messageId] = editKey
    localStorage.setItem(keyOf(invitationId), JSON.stringify(m))
  } catch { /* 저장 못 해도 글쓰기는 됨 */ }
}

export function getGuestbookKey(invitationId: string | undefined | null, messageId: string): string | null {
  if (!invitationId) return null
  return read(invitationId)[messageId] || null
}

export function removeGuestbookKey(invitationId: string | undefined | null, messageId: string) {
  if (!invitationId) return
  try {
    const m = read(invitationId)
    delete m[messageId]
    localStorage.setItem(keyOf(invitationId), JSON.stringify(m))
  } catch { /* 무시 */ }
}

/** POST 응답({ data, editKey })에서 열쇠를 꺼내 저장 */
export function saveKeyFromResponse(invitationId: string | undefined | null, json: unknown) {
  const j = json as { data?: { id?: string }; editKey?: string } | null
  saveGuestbookKey(invitationId, j?.data?.id, j?.editKey)
}
