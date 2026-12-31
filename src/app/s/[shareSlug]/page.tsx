import type { Metadata, Viewport } from 'next'
import { guestSafeContent, guestSafeRow } from "@/lib/accountReveal";
import { cookies } from 'next/headers'
import { getPostDrawerByShareSlug, shareCookieToken, isPostDrawerLockedByExpiry } from '@/lib/postDrawer'
import { getInvitationById } from '@/lib/db'
import { isPostDrawerActiveKST } from '@/lib/weddingLifecycle'
import { verifyToken, getAuthCookieName } from '@/lib/auth'
import { InvitationBody } from '@/app/i/[slug]/renderInvitation'
import SharePasswordForm from './SharePasswordForm'

export const metadata: Metadata = { robots: { index: false, follow: false } }
export const viewport: Viewport = { width: 'device-width', initialScale: 1 }
// share_slug/쿠키 기반 — 요청 시 렌더
export const dynamic = 'force-dynamic'

// 안내 화면 — 데이드로어 톤: 흰 바탕 · 검정 글자 · 영문 세리프 한 줄(세움 + 기울임) · 한글 설명, 장식 없음
function Screen({ en, it, title, desc }: { en: string; it: string; title: string; desc: string }) {
  const serif = 'var(--font-instrument-serif), "Instrument Serif", serif'
  return (
    <main style={{ position: 'relative', minHeight: '100dvh', display: 'flex', flexDirection: 'column', justifyContent: 'center', background: '#FFFFFF', color: '#111111', padding: '0 40px' }}>
      <div style={{ maxWidth: 360 }}>
        <p style={{ fontFamily: serif, fontSize: 48, lineHeight: 1, letterSpacing: '-0.025em', margin: '0 0 24px' }}>
          {en}{en && it ? ' ' : ''}<i>{it}</i>
        </p>
        <h1 style={{ fontSize: 16, fontWeight: 600, letterSpacing: '-0.01em', margin: '0 0 8px' }}>{title}</h1>
        <p style={{ fontSize: 14, lineHeight: 1.8, color: '#6A6A70', margin: 0, wordBreak: 'keep-all' }}>{desc}</p>
      </div>
      <p style={{ position: 'absolute', bottom: 40, fontFamily: serif, fontStyle: 'italic', fontSize: 18, margin: 0 }}>dear drawer</p>
    </main>
  )
}

/**
 * [공개, 비밀번호] 결혼 후 비공개 청첩장. /i 접근제어와 완전 분리.
 * - 공유 비활성/미설정 → 안내. 예식 전(Day<=0) → 준비중. 인증 쿠키 불일치 → 비밀번호 폼.
 * - 인증되면 렌더 코어(InvitationBody)로 청첩장 표시(공개 cutoff 미적용 → Day 31 이후에도 유지).
 */
export default async function SharePage({ params }: { params: Promise<{ shareSlug: string }> }) {
  const { shareSlug } = await params

  const row = await getPostDrawerByShareSlug(shareSlug)
  if (!row) {
    return <Screen en="Not" it="found." title="비공개 청첩장" desc="존재하지 않는 링크입니다." />
  }

  const inv = await getInvitationById(row.invitation_id)
  if (!inv || !isPostDrawerActiveKST(inv.wedding_date)) {
    return <Screen en="Not" it="yet." title="아직 이용할 수 없어요" desc="결혼 후 비공개 청첩장은 예식 다음날부터 열람할 수 있습니다." />
  }

  // 장기보관 미신청 + 예식+30일 경과 → 자동 잠금(owner·하객 모두). 장기보관 신청 시 계속 열람.
  if (isPostDrawerLockedByExpiry(inv.content, inv.wedding_date)) {
    return <Screen en="Closed" it="for now." title="보관 기간이 종료되었어요" desc="예식 후 30일까지 무료로 보관돼요. 장기보관을 신청하시면 이후에도 계속 열람할 수 있어요." />
  }

  const cookieStore = await cookies()

  // 신랑신부(owner)는 비밀번호 없이 자기 비밀 청첩장을 연다. 하객 접근제어와는 별개(라우트 분리 유지).
  let isOwner = false
  try {
    const token = cookieStore.get(getAuthCookieName())?.value
    if (token) {
      const payload = await verifyToken(token)
      const uid = (payload as { user?: { id?: string } } | null)?.user?.id
      isOwner = !!uid && uid === inv.user_id
    }
  } catch {
    isOwner = false
  }

  // 비밀번호가 설정된 경우에만 하객 인증 필요. 비번 미설정이면 링크만으로 열람(항상 활성).
  if (!isOwner && row.share_password_hash) {
    // 인증 쿠키 = sha256(shareSlug:password_hash). 비밀번호 변경/해제 시 불일치 → 재인증.
    const cookie = cookieStore.get(`pds_${shareSlug}`)?.value
    const expected = await shareCookieToken(shareSlug, row.share_password_hash)
    if (cookie !== expected) {
      const coupleName = [inv.groom_name, inv.bride_name].filter(Boolean).join(' · ')
      return <SharePasswordForm shareSlug={shareSlug} coupleName={coupleName} />
    }
  }

  let content: unknown = null
  try {
    content = inv.content ? JSON.parse(inv.content) : null
  } catch {
    content = null
  }
  // 계좌 공개 시점 전이면 계좌를 지움
  return <InvitationBody invitation={guestSafeRow(inv)} content={guestSafeContent(content, inv.wedding_date)} isPaid={inv.is_paid === 1} />
}
