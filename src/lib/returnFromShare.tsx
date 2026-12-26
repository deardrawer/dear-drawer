'use client'

import { useEffect, type CSSProperties, type ReactNode } from 'react'

/**
 * 청첩장 → 사진 공유 화면 → '청첩장 보기' 로 돌아올 때 보던 자리로 (2026-12-26)
 * - 청첩장에서 사진 공유 링크(/photo/… · /i/…/share)를 누르면 보던 위치를 기억 (이 탭에서만 · sessionStorage)
 * - 사진 공유 화면의 '청첩장 보기'는 청첩장에서 왔으면 뒤로가기 → 브라우저가 보던 화면 그대로 보여 줌
 * - 혹시 새로 불러오게 되면 인트로(잠금화면)를 건너뛰고 보던 위치로 내려감
 */
const KEY = 'dd-return-from-share'
const FRESH_MS = 2 * 60 * 60 * 1000

type Mark = { id: string; y: number; at: number }

export const isShareHref = (href: string) => {
  try {
    const u = new URL(href, location.href)
    return u.origin === location.origin && (/^\/photo\//.test(u.pathname) || /^\/i\/[^/]+\/share/.test(u.pathname))
  } catch { return false }
}

/** 서버에서도 쓸 수 있는 판별 — 우리 사진 공유 화면 주소인지 (같은 창에서 열 링크) */
export const isOwnShareUrl = (url?: string | null) =>
  !!url && /^(https?:\/\/(invite\.)?deardrawer\.com)?\/(photo\/|i\/[^/?#]+\/share)/.test(url.trim())

function read(): Mark | null {
  try {
    const m = JSON.parse(sessionStorage.getItem(KEY) || 'null') as Mark | null
    return m && Date.now() - m.at < FRESH_MS ? m : null
  } catch { return null }
}

/** 지금 사진 공유 화면에서 돌아오는 중인지 (지우지 않고 보기만) — 화면 조각이 제자리를 맞출 때. 부모 훅보다 먼저 돎 */
export const isReturningFromShare = () => typeof window !== 'undefined' && !!read()

/** 청첩장 쪽 — 사진 공유 링크를 누를 때 위치 기억 + 돌아왔을 때(새로 불러온 경우) 인트로 건너뛰고 그 자리로 */
export function useRememberShareReturn(invitationId: string | null | undefined, onReturn?: () => void, getY?: () => number, setY?: (y: number) => void) {
  useEffect(() => {
    if (!invitationId) return
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a || !isShareHref(a.href)) return
      try { sessionStorage.setItem(KEY, JSON.stringify({ id: invitationId, y: getY ? getY() : window.scrollY, at: Date.now() } satisfies Mark)) } catch { /* 무시 */ }
    }
    document.addEventListener('click', onClick, true)
    // 뒤로가기로 보던 화면 그대로 돌아온 경우(브라우저가 화면을 살려 둠) — 기억은 지움 (나중에 새로고침 때 인트로가 빠지지 않게)
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) { try { sessionStorage.removeItem(KEY) } catch { /* 무시 */ } } }
    window.addEventListener('pageshow', onShow)
    // 새로 불러온 경우 — 기억해 둔 자리가 이 청첩장이면 인트로를 건너뛰고 그 자리로
    const m = read()
    if (m && m.id === invitationId) {
      try { sessionStorage.removeItem(KEY) } catch { /* 무시 */ }
      onReturn?.()
      let tries = 0
      const go = () => {
        tries++
        if (setY) setY(m.y); else window.scrollTo(0, m.y)
        const cur = getY ? getY() : window.scrollY
        if (Math.abs(cur - m.y) > 4 && tries < 20) setTimeout(go, 150)   // 내용이 다 그려질 때까지 몇 번 더
      }
      setTimeout(go, 120)
    }
    return () => { document.removeEventListener('click', onClick, true); window.removeEventListener('pageshow', onShow) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invitationId])
}

/** 사진 공유 화면 쪽 — '청첩장 보기'를 누를 때 청첩장에서 왔으면 뒤로가기 */
export function backToInvitationIfPossible(e: { preventDefault: () => void }) {
  try {
    const cameFrom = document.referrer && new URL(document.referrer).origin === location.origin
    if (read() && cameFrom && history.length > 1) { e.preventDefault(); history.back() }
  } catch { /* 링크대로 이동 */ }
}

/** 사진 공유 화면의 '청첩장 보기' 링크 — 청첩장에서 왔으면 뒤로가기, 아니면 링크대로 */
export function BackToInvitationLink({ href, style, children }: { href: string; style?: CSSProperties; children: ReactNode }) {
  return <a href={href} style={style} onClick={backToInvitationIfPossible}>{children}</a>
}
