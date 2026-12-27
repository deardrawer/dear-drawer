'use client'

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { getGuestbookKey, removeGuestbookKey } from '@/lib/guestbookKeys'

/**
 * 방명록 글 한 줄 옆 '수정 · 삭제' (하객 본인 글만) — 모든 템플릿 공용 · 2026-12-23
 * - 같은 브라우저에서 쓴 글: 열쇠로 바로 수정 · 삭제
 * - 다른 브라우저 · 기기: 비밀번호를 정해 둔 글이면 비밀번호를 넣고 수정 · 삭제
 * 버튼 글자색 · 글꼴은 부모를 따라감 (className · style 로 템플릿에 맞춤)
 */
const noopSubscribe = () => () => {}

export type GuestbookOwnMessage = { id: string; message: string; hasPassword?: boolean }

export default function GuestbookOwnActions({
  invitationId, message, onUpdated, onDeleted, className, style,
}: {
  invitationId?: string | null
  message: GuestbookOwnMessage
  onUpdated?: (id: string, text: string) => void
  onDeleted?: (id: string) => void
  className?: string
  style?: React.CSSProperties
}) {
  const [open, setOpen] = useState(false)
  const [theme, setTheme] = useState<Theme>(FALLBACK)
  // 브라우저에 저장된 열쇠 — 서버에서 그릴 땐 없음(null)으로 맞춰 어긋나지 않게
  const key = useSyncExternalStore(noopSubscribe, () => getGuestbookKey(invitationId, message.id), () => null)
  if (!invitationId || (!key && !message.hasPassword)) return null
  return (
    <>
      {/* 손가락으로 누르기 쉽게 — 보이지 않는 영역을 위아래 · 옆으로 넓힘 (글자 자리 · 크기는 그대로) */}
      <style href="ddgb-own-hit" precedence="default">{'.ddgb-own{position:relative;-webkit-tap-highlight-color:transparent}.ddgb-own::after{content:"";position:absolute;inset:-12px -12px}'}</style>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setTheme(pickTheme(e.currentTarget)); setOpen(true) }}
        className={className ? `ddgb-own ${className}` : 'ddgb-own'}
        style={{ background: 'none', border: 'none', padding: '2px 0', fontSize: 11.5, opacity: 0.6, cursor: 'pointer', color: 'inherit', fontFamily: 'inherit', ...style }}
      >
        수정 · 삭제
      </button>
      {open && <EditSheet invitationId={invitationId} message={message} editKey={key} theme={theme} onClose={() => setOpen(false)}
        onUpdated={(t) => { onUpdated?.(message.id, t); setOpen(false) }}
        onDeleted={() => { removeGuestbookKey(invitationId, message.id); onDeleted?.(message.id); setOpen(false) }} />}
    </>
  )
}

/* ── 수정 · 삭제 · 비밀번호 바텀시트 (2026-12-26 리디자인) ─────────────────────────
 * 여백 · 글자 위계 중심 — 테두리 · 그림자 · 캡슐 버튼 없이, 채움 버튼은 주요 동작 하나만
 * 주요 버튼 색은 그 청첩장 방명록의 '등록' 버튼 색을 따라감 (pickTheme)
 */
const INK = '#1C1B19'
const SUB = '#8B867E'
const LINE = '#E3E0DA'
const FILL = '#F5F4F1'
const DANGER = '#B8432F'
const SANS = "'Pretendard Variable', 'Pretendard', -apple-system, BlinkMacSystemFont, system-ui, sans-serif"
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'   // iOS 시트가 올라오는 곡선
const SHEET_MS = 360

type Theme = { accent: string; onAccent: string }
const FALLBACK: Theme = { accent: INK, onAccent: '#FFFFFF' }

/** 누른 버튼 가까이에 있는 채움 버튼(방명록 '등록' 등)의 색 → 주요 버튼 색. 흰 글자가 잘 읽히게 어두우면 그대로, 밝으면 같은 색조로 눌러 줌 */
function pickTheme(from: HTMLElement | null): Theme {
  if (!from) return FALLBACK
  const rgb = (c: string) => {
    const m = c.match(/rgba?\(([^)]+)\)/)
    if (!m) return null
    const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number)
    return { r, g, b, a }
  }
  const lin = (v: number) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }
  const lum = (c: { r: number; g: number; b: number }) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b)
  let node: HTMLElement | null = from.parentElement
  for (let depth = 0; depth < 14 && node; depth++, node = node.parentElement) {
    for (const el of Array.from(node.querySelectorAll<HTMLElement>('button, a, [role="button"]'))) {
      if (el === from || el.getBoundingClientRect().width === 0) continue
      const c = rgb(getComputedStyle(el).backgroundColor)
      if (!c || c.a < 0.9 || lum(c) > 0.72) continue          // 비었거나 흰 · 아주 옅은 바탕은 건너뜀
      let { r, g, b } = c
      for (let i = 0; i < 12 && 1.05 / (lum({ r, g, b }) + 0.05) < 3.6; i++) { r *= 0.9; g *= 0.9; b *= 0.9 }
      return { accent: `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`, onAccent: '#FFFFFF' }
    }
  }
  return FALLBACK
}

/** 휴대폰 키보드가 올라오면 시트를 그만큼 위로 (iOS 는 fixed 가 키보드에 가려짐) */
function useKeyboardInset() {
  const [inset, setInset] = useState(0)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const on = () => setInset(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)))
    vv.addEventListener('resize', on)
    vv.addEventListener('scroll', on)
    return () => { vv.removeEventListener('resize', on); vv.removeEventListener('scroll', on) }
  }, [])
  return inset
}

const SHEET_CSS = `
.ddgb-primary { transition: opacity 120ms ease, transform 120ms ease; }
.ddgb-primary:active:not(:disabled) { opacity: 0.86; transform: scale(0.985); }
.ddgb-text:active, .ddgb-x:active { opacity: 0.45; }
.ddgb-area::placeholder { color: #B5B0A8; }
@keyframes ddgb-shake { 0%,100% { transform: translateX(0) } 20% { transform: translateX(-7px) } 40% { transform: translateX(6px) } 60% { transform: translateX(-4px) } 80% { transform: translateX(2px) } }
`

function EditSheet({ invitationId, message, editKey, theme, onClose, onUpdated, onDeleted }: {
  invitationId: string; message: GuestbookOwnMessage; editKey: string | null; theme: Theme
  onClose: () => void; onUpdated: (text: string) => void; onDeleted: () => void
}) {
  // 열쇠가 없으면(다른 브라우저) 비밀번호부터
  const [password, setPassword] = useState('')
  const [unlocked, setUnlocked] = useState(!!editKey)
  const [text, setText] = useState(message.message)
  const [askDelete, setAskDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [shake, setShake] = useState(0)
  const [shown, setShown] = useState(false)
  const [areaFocus, setAreaFocus] = useState(false)
  const kb = useKeyboardInset()
  const pwRef = useRef<HTMLInputElement>(null)
  const auth = editKey ? { editKey } : { password }

  // 올라오는 연출 · 닫을 때 내려가는 연출
  useEffect(() => { const id = requestAnimationFrame(() => setShown(true)); return () => cancelAnimationFrame(id) }, [])
  const leave = (after: () => void) => { setShown(false); setTimeout(after, SHEET_MS - 120) }
  const close = () => { if (!busy) leave(onClose) }
  // Esc 로 닫기 · 뒤 화면 스크롤 막기
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const call = async (method: 'PATCH' | 'DELETE', body: Record<string, unknown>) => {
    setBusy(true); setErr('')
    try {
      const url = method === 'DELETE'
        ? `/api/guestbook?invitationId=${encodeURIComponent(invitationId)}&messageId=${encodeURIComponent(message.id)}`
        : '/api/guestbook'
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const j = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) { setErr(j.error || '잠시 후 다시 시도해 주세요.'); return false }
      return true
    } catch { setErr('잠시 후 다시 시도해 주세요.'); return false } finally { setBusy(false) }
  }
  // 비밀번호 확인만 (글은 고치지 않음) — 4자리를 다 넣으면 바로 확인
  const checkPassword = async (pw = password) => {
    if (busy) return
    if (!/^\d{4}$/.test(pw)) { setErr('숫자 4자리를 입력해 주세요.'); return }
    if (await call('PATCH', { invitationId, messageId: message.id, verifyOnly: true, password: pw })) { setUnlocked(true); return }
    setPassword(''); setShake((n) => n + 1); pwRef.current?.focus()
  }
  const save = async () => {
    if (!text.trim()) { setErr('메시지를 입력해 주세요.'); return }
    if (await call('PATCH', { invitationId, messageId: message.id, message: text.trim(), ...auth })) leave(() => onUpdated(text.trim()))
  }
  const remove = async () => { if (await call('DELETE', { ...auth })) leave(onDeleted) }

  const step: 'password' | 'delete' | 'edit' = !unlocked ? 'password' : askDelete ? 'delete' : 'edit'
  const title = step === 'password' ? '비밀번호 확인' : step === 'delete' ? '메시지를 삭제하시겠어요?' : '메시지 수정'
  const sub = step === 'password' ? '작성 시 설정한 비밀번호를 입력해 주세요.' : step === 'delete' ? '삭제한 메시지는 복구할 수 없습니다.' : ''

  const primary = (bg: string, fg: string, disabled = false): React.CSSProperties => ({
    display: 'block', width: '100%', height: 50, border: 'none', borderRadius: 8, background: bg, color: fg,
    fontFamily: SANS, fontSize: 15.5, fontWeight: 600, letterSpacing: '-0.01em', cursor: disabled ? 'default' : 'pointer',
    opacity: disabled ? 0.38 : busy ? 0.6 : 1, WebkitTapHighlightColor: 'transparent',
  })
  const textBtn = (color: string): React.CSSProperties => ({
    display: 'block', width: '100%', height: 46, marginTop: 4, border: 'none', background: 'none', color,
    fontFamily: SANS, fontSize: 14, fontWeight: 500, letterSpacing: '-0.01em', cursor: 'pointer', WebkitTapHighlightColor: 'transparent',
  })
  const errLine = err ? <p role="alert" style={{ margin: '12px 0 0', fontSize: 13, lineHeight: 1.5, color: DANGER, textAlign: step === 'password' ? 'center' : 'left' }}>{err}</p> : null

  return createPortal(
    <div onClick={close} style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: kb, zIndex: 10050, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', fontFamily: SANS, transition: `bottom 200ms ${EASE}` }}>
      <style>{SHEET_CSS}</style>
      {/* 뒤 화면 — 살짝 어둡게 */}
      <div aria-hidden style={{ position: 'fixed', inset: 0, background: 'rgba(18,17,15,0.34)', opacity: shown ? 1 : 0, transition: `opacity ${SHEET_MS}ms ease` }} />
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}
        style={{
          position: 'relative', width: '100%', maxWidth: 430, boxSizing: 'border-box', background: '#FFFFFF', color: INK,
          borderRadius: '14px 14px 0 0', padding: `26px 24px ${kb ? 16 : 'calc(14px + env(safe-area-inset-bottom))'}${kb ? 'px' : ''}`,
          transform: shown ? 'translateY(0)' : 'translateY(100%)', transition: `transform ${SHEET_MS}ms ${EASE}`,
        }}>
        {/* 제목 · 닫기 */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600, lineHeight: 1.35, letterSpacing: '-0.025em', color: INK }}>{title}</h2>
            {sub && <p style={{ margin: '6px 0 0', fontSize: 13.5, lineHeight: 1.55, letterSpacing: '-0.01em', color: SUB }}>{sub}</p>}
          </div>
          <button type="button" className="ddgb-x" onClick={close} aria-label="닫기"
            style={{ flex: 'none', width: 36, height: 36, margin: '-8px -10px 0 0', border: 'none', background: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', WebkitTapHighlightColor: 'transparent' }}>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden><path d="M4 4l10 10M14 4L4 14" stroke={SUB} strokeWidth="1.5" strokeLinecap="round" /></svg>
          </button>
        </div>

        {step === 'password' && (
          <>
            {/* 숫자 4칸 — 실제 입력칸은 위에 투명하게 덮어 둠 (휴대폰 숫자 자판) */}
            <label key={shake} style={{ position: 'relative', display: 'flex', justifyContent: 'center', gap: 16, margin: '30px 0 0', animation: shake ? 'ddgb-shake 360ms ease' : undefined }}>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} style={{ width: 44, height: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', borderBottom: `1.5px solid ${err ? DANGER : i === password.length ? theme.accent : password[i] ? INK : LINE}`, transition: 'border-color 160ms ease' }}>
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: INK, transform: password[i] ? 'scale(1)' : 'scale(0)', transition: `transform 180ms ${EASE}` }} />
                </span>
              ))}
              <input ref={pwRef} type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={password} autoFocus aria-label="비밀번호 숫자 4자리"
                onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 4); setPassword(v); if (err) setErr(''); if (v.length === 4) checkPassword(v) }}
                onKeyDown={(e) => { if (e.key === 'Enter') checkPassword() }}
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, border: 'none', fontSize: 16, color: 'transparent', caretColor: 'transparent', background: 'transparent' }} />
            </label>
            <div style={{ minHeight: 44, marginBottom: 8 }}>
              {busy ? <p aria-live="polite" style={{ margin: '12px 0 0', fontSize: 13, lineHeight: 1.5, color: SUB, textAlign: 'center' }}>확인 중</p> : errLine}
            </div>
          </>
        )}

        {step === 'edit' && (
          <>
            <textarea className="ddgb-area" value={text} onChange={(e) => { setText(e.target.value); if (err) setErr('') }} maxLength={500} rows={5}
              onFocus={() => setAreaFocus(true)} onBlur={() => setAreaFocus(false)} aria-label="메시지"
              style={{ display: 'block', width: '100%', marginTop: 20, boxSizing: 'border-box', border: 'none', borderRadius: 8, background: FILL, padding: '14px 16px', fontFamily: SANS, fontSize: 15, lineHeight: 1.65, letterSpacing: '-0.01em', color: INK, resize: 'none', outline: 'none', boxShadow: areaFocus ? `inset 0 0 0 1px ${LINE}` : 'none', transition: 'box-shadow 160ms ease' }} />
            {errLine}
            <button type="button" className="ddgb-primary" onClick={save} disabled={busy}
              style={{ ...primary(theme.accent, theme.onAccent), marginTop: 20 }}>{busy ? '저장 중' : '저장'}</button>
            <button type="button" className="ddgb-text" onClick={() => { setErr(''); setAskDelete(true) }} style={textBtn(SUB)}>메시지 삭제</button>
          </>
        )}

        {step === 'delete' && (
          <>
            {errLine}
            <button type="button" className="ddgb-primary" onClick={remove} disabled={busy}
              style={{ ...primary(DANGER, '#FFFFFF'), marginTop: 28 }}>{busy ? '삭제 중' : '삭제'}</button>
            <button type="button" className="ddgb-text" onClick={() => { setErr(''); setAskDelete(false) }} style={textBtn(SUB)}>취소</button>
          </>
        )}
      </div>
    </div>,
    document.body,
  )
}

/** 글쓰기 칸 아래 '비밀번호 (선택)' — 숫자만 · 템플릿 입력칸 모양은 className/style 로 */
export function GuestbookPasswordField({ value, onChange, className, style, placeholder = '비밀번호 (선택 · 숫자 4자리)', noteStyle, hideNote = false }: { value: string; onChange: (v: string) => void; className?: string; style?: React.CSSProperties; placeholder?: string; noteStyle?: React.CSSProperties; hideNote?: boolean }) {
  // 1~3자리만 넣었으면 보내기 전에 알려 줌 (그대로 보내면 서버가 거절)
  const short = value.length > 0 && value.length < 4
  const inputRef = useRef<HTMLInputElement>(null)
  const noteRef = useRef<HTMLSpanElement>(null)
  // 안내는 비밀번호 칸에 붙이고(4px), 다음 칸과는 그 템플릿의 칸 간격만큼 띄움 — 템플릿마다 gap · margin 방식이 달라 그려진 뒤 재서 맞춤
  useLayoutEffect(() => {
    const input = inputRef.current, note = noteRef.current
    if (!input || !note) return
    const prev = input.previousElementSibling as HTMLElement | null
    const fieldGap = prev && prev.getBoundingClientRect().height > 0 ? input.getBoundingClientRect().top - prev.getBoundingClientRect().bottom : 10
    const gap = Math.max(8, Math.min(24, Math.round(fieldGap)))
    for (let i = 0; i < 2; i++) {
      const cs = getComputedStyle(note)
      const above = note.getBoundingClientRect().top - input.getBoundingClientRect().bottom
      note.style.marginTop = `${parseFloat(cs.marginTop) - (above - 4)}px`
      const next = note.nextElementSibling as HTMLElement | null
      if (next) {
        const below = next.getBoundingClientRect().top - note.getBoundingClientRect().bottom
        note.style.marginBottom = `${parseFloat(getComputedStyle(note).marginBottom) + (gap - below)}px`
      }
    }
  }, [])
  return (
    <>
      <input
        ref={inputRef}
        type="password"
        inputMode="numeric"
        autoComplete="new-password"
        maxLength={4}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
        placeholder={placeholder}
        className={className}
        style={style}
      />
      {/* 왜 쓰는지 — 같은 기기는 비밀번호 없이도 고칠 수 있음. 1~3자리만 넣었으면 그 자리에 안내 */}
      {!hideNote && <span ref={noteRef} style={{ display: 'block', width: '100%', fontSize: 11, lineHeight: 1.45, letterSpacing: '-0.01em', color: short ? '#C0392B' : 'inherit', opacity: short ? 1 : 0.55, margin: '4px 0 0', padding: '0 2px', textAlign: 'left', boxSizing: 'border-box', ...noteStyle }}>
        {short ? '숫자 4자리로 입력해 주세요' : '메시지 수정 및 삭제 시 사용됩니다.'}
      </span>}
    </>
  )
}
