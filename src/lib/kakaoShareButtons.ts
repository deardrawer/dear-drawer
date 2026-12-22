/**
 * 카카오톡 공유 카드 버튼 — '청첩장 보기' + (예식장 주소가 있으면) '위치보기'
 * 위치보기는 우리 주소(/api/map/:id)를 거쳐 카카오맵으로 (카카오 카드 버튼은 등록된 도메인만 가능)
 */
export function kakaoShareButtons(invitationUrl: string, invitationId: string | null | undefined, opts: { viewTitle?: string; hasVenue?: boolean } = {}) {
  const link = { mobileWebUrl: invitationUrl, webUrl: invitationUrl }
  const buttons: { title: string; link: { mobileWebUrl: string; webUrl: string } }[] = [{ title: opts.viewTitle || '청첩장 보기', link }]
  if (invitationId && opts.hasVenue !== false) {
    const mapUrl = `https://invite.deardrawer.com/api/map/${encodeURIComponent(invitationId)}`
    buttons.push({ title: '위치보기', link: { mobileWebUrl: mapUrl, webUrl: mapUrl } })
  }
  return buttons
}
