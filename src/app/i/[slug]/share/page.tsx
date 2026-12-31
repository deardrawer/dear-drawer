import { getInvitationBySlug, getInvitationById, getInvitationByAlias } from '@/lib/db'
import { notFound, redirect } from 'next/navigation'
import { getCoupleGuestShareByUser } from '@/lib/postDrawer'
import type { Viewport } from 'next'
import GuestShareClient from './GuestShareClient'
import { GsStatusScreen } from './GuestShareView'
import { buildShareLook, GUEST_SHARE_OPEN_DAYS } from '@/lib/guestShareLook'
import { daysSinceWeddingKST } from '@/lib/weddingLifecycle'

// 모바일 우선 — 핀치 줌 비활성화(기존 청첩장 페이지와 동일)
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

interface PageProps {
  params: Promise<{ slug: string }>
}

export default async function GuestSharePage({ params }: PageProps) {
  const { slug } = await params

  // slug → id → alias (세션 API와 동일한 조회 순서)
  let invitation = await getInvitationBySlug(slug)
  if (!invitation) invitation = await getInvitationById(slug)
  if (!invitation) {
    const byAlias = await getInvitationByAlias(slug)
    if (byAlias) invitation = byAlias
  }
  if (!invitation) notFound()

  // 예전 청첩장별 링크 → 계정(커플) 사진 받기가 켜져 있으면 그 링크로 (어느 청첩장 · 에디터에서 바꿔도 같은 설정 하나)
  // 계정 쪽이 꺼져 있으면 예전 화면 그대로 — 예전 링크로 받고 있던 하객이 끊기지 않게
  if (invitation.user_id) {
    const couple = await getCoupleGuestShareByUser(invitation.user_id).catch(() => null)
    if (couple?.enabled && couple.slug) redirect(`/photo/${couple.slug}`)
  }

  // 게이트: 사진 공유 켜짐 + 결제완료(워터마크 제거 가능) 청첩장만. (발행 여부와 무관)
  const enabled = (invitation.guest_share_enabled ?? 0) === 1 && (invitation.is_paid ?? 0) === 1
  const coupleName = [invitation.groom_name, invitation.bride_name].filter(Boolean).join(' · ') || '우리'
  const title = invitation.guest_share_title || ''
  const description = invitation.guest_share_description || ''
  const look = buildShareLook(invitation)
  const invitationHref = `/invitation/${invitation.id}`

  if (!enabled) return <GsStatusScreen look={look} kind="off" invitationHref={invitationHref} />

  // 업로드 창: 예식 당일(Day 0) ~ 예식+10일. 그 전엔 대기, 이후엔 마감 안내.
  //  (wedding_date 없으면 계산 불가 → 바로 업로드 허용)
  const since = daysSinceWeddingKST(invitation.wedding_date)
  if (since !== null && since < 0) return <GsStatusScreen look={look} kind="before" invitationHref={invitationHref} />
  if (since !== null && since > GUEST_SHARE_OPEN_DAYS) return <GsStatusScreen look={look} kind="closed" invitationHref={invitationHref} />

  return (
    <GuestShareClient slug={slug} coupleName={coupleName} title={title} description={description} look={look} invitationHref={invitationHref} />
  )
}
