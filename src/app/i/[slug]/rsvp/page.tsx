import { getInvitationBySlug, getInvitationById, getInvitationByAlias } from '@/lib/db'
import { notFound, redirect } from 'next/navigation'
import type { Viewport } from 'next'
import RsvpLanding from './RsvpLanding'
import { normalizeRsvpSettings } from '@/lib/rsvpSettings'
import { resolveKoreanFontFamily } from '@/app/editor/the-simple/fontOptions'

// 청첩장 본문과 동일하게 확대 방지
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

interface PageProps {
  params: Promise<{ slug: string }>
}

// 상대경로 이미지를 절대 URL로 변환
function toAbsoluteImageUrl(imageUrl: string, baseUrl: string): string {
  if (!imageUrl) return ''
  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) return imageUrl
  if (imageUrl.startsWith('/')) return `${baseUrl}${imageUrl}`
  return `${baseUrl}/${imageUrl}`
}

/**
 * 별도 RSVP 링크의 카카오톡/OG 공유 메타데이터.
 * 제목·설명·썸네일은 에디터에서 커스텀 가능(rsvp.shareTitle/shareDescription/shareImage).
 * 제목·설명 미설정 시 기본 문구 사용, 썸네일은 커스텀 설정 시에만 표시(미설정 시 이미지 없음).
 */
export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params
  const baseUrl = 'https://invite.deardrawer.com'

  let invitation = await getInvitationBySlug(slug)
  if (!invitation) invitation = await getInvitationById(slug)
  if (!invitation) {
    const byAlias = await getInvitationByAlias(slug)
    if (byAlias) invitation = byAlias
  }
  if (!invitation) return { title: 'RSVP' }

  let content: unknown = null
  if (invitation.content) {
    try { content = JSON.parse(invitation.content) } catch { content = null }
  }
  const rsvp = normalizeRsvpSettings(invitation.template_id, content)

  const title = rsvp.shareTitle || '참석 여부 안내'
  const description = rsvp.shareDescription || '예식 준비를 위해 참석 여부를 미리 알려주시면 감사하겠습니다.'

  // 썸네일: RSVP 전용 커스텀 썸네일만 사용 (미설정 시 이미지 없음 — 카카오 버튼과 통일)
  const thumb = rsvp.shareImage ? toAbsoluteImageUrl(rsvp.shareImage, baseUrl) : ''

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website' as const,
      url: `${baseUrl}/i/${slug}/rsvp`,
      siteName: 'dear drawer - 모바일 청첩장',
      locale: 'ko_KR',
      ...(thumb && { images: [{ url: thumb, width: 800, height: 400, alt: title }] }),
    },
    twitter: {
      card: 'summary_large_image' as const,
      title,
      description,
      ...(thumb && { images: [thumb] }),
    },
  }
}

/**
 * 별도 RSVP 링크 페이지 — /i/[slug]/rsvp
 * 청첩장 전체를 렌더하지 않고, 해당 청첩장의 RSVP 설정을 그대로 읽어 폼만 보여준다.
 * 제출은 기존 /api/rsvp 로 동일 invitationId에 저장 → 기존 응답 목록·대시보드에 통합.
 * 'sharedRsvpEnabled'가 켜진 경우에만 접근 가능(꺼져 있으면 notFound).
 */
export default async function SharedRsvpPage({ params }: PageProps) {
  const { slug } = await params

  // 기존 청첩장 로더 재사용 (slug → id → alias)
  let invitation = await getInvitationBySlug(slug)
  if (!invitation) invitation = await getInvitationById(slug)
  if (!invitation) {
    const byAlias = await getInvitationByAlias(slug)
    if (byAlias) redirect(`/i/${byAlias.slug || byAlias.id}/rsvp`)
  }
  if (!invitation) notFound()

  let content: unknown = null
  if (invitation.content) {
    try {
      content = JSON.parse(invitation.content)
    } catch {
      content = null
    }
  }

  const rsvp = normalizeRsvpSettings(invitation.template_id, content)

  // 별도 RSVP 링크는 이 토글만으로 독립 동작한다.
  // (본문에 RSVP 섹션을 넣지 않아도/숨겨도, sharedRsvpEnabled만 켜면 RSVP 폼 링크가 열림)
  if (!rsvp.sharedEnabled) notFound()

  const groomName = invitation.groom_name || '신랑'
  const brideName = invitation.bride_name || '신부'

  // 예식 정보 (top-level 컬럼 — 템플릿 무관)
  const venueName = invitation.venue_name || ''
  // 예식홀: content(wedding.venue.hall)에 저장됨 (top-level 컬럼 미매핑) → 기본 표시
  const venueDetail =
    (content as { wedding?: { venue?: { hall?: string } } } | null)?.wedding?.venue?.hall ||
    invitation.venue_detail ||
    ''
  const inviteUrl = `/i/${invitation.slug || invitation.id}`

  // D-Day (KST 기준) + 예식 종료 여부
  let dDayText = ''
  let isPast = false
  const weddingDateOnly = invitation.wedding_date ? invitation.wedding_date.slice(0, 10) : ''
  if (weddingDateOnly) {
    const toNum = (s: string) => {
      const [y, m, d] = s.split('-').map(Number)
      return Date.UTC(y, (m || 1) - 1, d || 1) / 86400000
    }
    const todayKst = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10)
    const diff = toNum(weddingDateOnly) - toNum(todayKst)
    if (diff > 0) dDayText = `D-${diff}`
    else if (diff === 0) dDayText = 'D-DAY'
    else isPast = true
  }

  // 옵션 사진: 에디터에서 RSVP 링크 전용 상단 사진을 올린 경우에만 표시
  const topPhoto = rsvp.pagePhoto || ''

  // 예식 시각 (24시간)
  const weddingTime24 = (content as { wedding?: { time?: string } } | null)?.wedding?.time || ''

  // 캘린더 — 구글 캘린더 일정 추가 (예식 2시간)
  let gcalUrl = ''
  if (weddingDateOnly) {
    const dateCompact = weddingDateOnly.replace(/-/g, '')
    const [hhRaw, mmRaw] = (weddingTime24 || '12:00').split(':')
    const hh = String(hhRaw || '12').padStart(2, '0')
    const mm = String(mmRaw || '00').padStart(2, '0')
    const endHh = String((Number(hh) + 2) % 24).padStart(2, '0')
    const text = `${groomName} ♥ ${brideName} 결혼식`
    const loc = [venueName, venueDetail, invitation.venue_address].filter(Boolean).join(' ')
    gcalUrl =
      `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(text)}` +
      `&dates=${dateCompact}T${hh}${mm}00/${dateCompact}T${endHh}${mm}00&ctz=Asia/Seoul` +
      (loc ? `&location=${encodeURIComponent(loc)}` : '')
  }

  // 오시는 길 — 네이버 지도 검색 (주소, 없으면 예식장 이름)
  const mapAddress = invitation.venue_address || venueName
  const naverMapUrl = mapAddress ? `https://map.naver.com/p/search/${encodeURIComponent(mapAddress)}` : ''

  // 청첩장이 설정한 한글 폰트를 상단 영역에 적용 (classic은 classicBodyFont, 그 외는 fontStyle)
  const fontId =
    invitation.template_id === 'narrative-classic'
      ? (content as { content?: { classicBodyFont?: string } } | null)?.content?.classicBodyFont
      : (content as { fontStyle?: string } | null)?.fontStyle
  const rsvpFontFamily = resolveKoreanFontFamily(fontId)

  // 예식 정보 — 날짜 · 시간 / 장소 (청첩장처럼 두 줄)
  const WD_SHORT = ['일', '월', '화', '수', '목', '금', '토']
  let dateText = ''
  let timeText = ''
  if (weddingDateOnly) {
    const [y, m, d] = weddingDateOnly.split('-').map(Number)
    const day = new Date(Date.UTC(y, (m || 1) - 1, d || 1)).getUTCDay()
    dateText = `${y}년 ${m}월 ${d}일 ${WD_SHORT[day]}요일`
    const t = /^(\d{1,2}):(\d{2})/.exec(weddingTime24 || invitation.wedding_time || '')
    if (t) {
      const hh = Number(t[1]), mm = Number(t[2])
      timeText = `${hh < 12 ? '오전' : '오후'} ${hh % 12 || 12}시${mm ? ` ${mm}분` : ''}`
    } else if (invitation.wedding_time) timeText = invitation.wedding_time
  }
  const venueText = [venueName, venueDetail].filter(Boolean).join(' ')

  // 첫 화면 사진 — RSVP 전용 사진, 없으면 청첩장 대표 사진 (배경화면 · 커버 · 첫 갤러리 사진)
  const imgUrl = (img: unknown): string =>
    typeof img === 'string' ? img : img && typeof img === 'object' && 'url' in img ? String((img as { url?: string }).url || '') : ''
  const cc = (content || {}) as Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
  let simpleFirst = ''
  if (cc.galleries && typeof cc.galleries === 'object') {
    for (const imgs of Object.values(cc.galleries) as { webUrl?: string; url?: string }[][]) {
      if (Array.isArray(imgs) && imgs[0]) { simpleFirst = imgs[0].webUrl || imgs[0].url || ''; if (simpleFirst) break }
    }
  }
  const photo =
    topPhoto ||
    imgUrl(cc.phone?.wallpaper) ||
    imgUrl(cc.media?.coverImage) ||
    imgUrl(cc.heroImage) ||
    imgUrl(cc.mainImage) ||
    imgUrl(cc.sections?.intro?.photo) ||
    imgUrl(cc.gallery?.images?.[0]) ||
    simpleFirst ||
    ''

  return (
    <>
      <style>{RSVP_PAGE_CSS}</style>
      <RsvpLanding
        photo={photo}
        // 위치 조정은 RSVP 전용 사진에 맞춘 값일 때만 (대표 사진으로 대신 쓸 땐 없음)
        photoCrop={topPhoto && rsvp.pagePhotoCrop?.for === topPhoto ? rsvp.pagePhotoCrop : undefined}
        groomName={groomName}
        brideName={brideName}
        dateText={dateText}
        timeText={timeText}
        venueText={venueText}
        dDayText={dDayText}
        isPast={isPast}
        fontFamily={rsvpFontFamily}
        primaryColor={rsvp.primaryColor}
        gcalUrl={gcalUrl}
        mapUrl={naverMapUrl}
        inviteUrl={inviteUrl}
        form={{
          invitationId: invitation.id,
          primaryColor: rsvp.primaryColor,
          allowGuestCount: rsvp.allowGuestCount,
          showMealOption: rsvp.showMealOption,
          showShuttleOption: rsvp.showShuttleOption,
          showAfterPartyOption: rsvp.showAfterPartyOption,
          optionTitles: rsvp.optionTitles,
          showPhoneOption: rsvp.showPhoneOption,
          showSideDetail: rsvp.showSideDetail,
          sideDetailOptions: rsvp.sideDetailOptions,
          notice: rsvp.notice,
          messagePlaceholder: rsvp.messagePlaceholder,
          inviteUrl,
        }}
      />
    </>
  )
}

/** 별도 RSVP 링크 페이지 전용 입력 양식 모양 — RsvpForm variant="page" (청첩장 본문 RSVP 는 그대로) */
const RSVP_PAGE_CSS = `
/* SUIT — 굵기별 파일 (이 페이지에서만 · 굵은 글씨를 흉내 내지 않고 또렷하게) */
@font-face{font-family:'SUIT RSVP';src:url('https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_suit@1.0/SUIT-Regular.woff2') format('woff2');font-weight:400;font-display:swap}
@font-face{font-family:'SUIT RSVP';src:url('https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_suit@1.0/SUIT-Medium.woff2') format('woff2');font-weight:500;font-display:swap}
@font-face{font-family:'SUIT RSVP';src:url('https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_suit@1.0/SUIT-SemiBold.woff2') format('woff2');font-weight:600;font-display:swap}
@font-face{font-family:'SUIT RSVP';src:url('https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_suit@1.0/SUIT-Bold.woff2') format('woff2');font-weight:700;font-display:swap}
.rsvp-page{--line:#EBEBEA;--soft:#F7F7F6}
.rsvp-page label{font-size:13.5px;font-weight:600;color:#3A3530}
.rsvp-page label .text-red-500{color:var(--rp)}
.rsvp-page input,.rsvp-page textarea{height:50px;border:0;border-radius:var(--rr,6px);background:var(--soft);font-size:15px;padding:0 15px;box-shadow:none}
.rsvp-page textarea{height:auto;min-height:96px;padding:13px 15px;line-height:1.55}
.rsvp-page input::placeholder,.rsvp-page textarea::placeholder{color:#B9B2AA}
.rsvp-page input:focus-visible,.rsvp-page textarea:focus-visible{background:#fff;box-shadow:inset 0 0 0 1.5px var(--rp);outline:none;--tw-ring-shadow:0 0 #0000}
.rsvp-page [data-choice]{border-width:0!important;background:var(--soft)!important;color:#5A544E!important;border-radius:var(--rr,6px)!important;height:48px;padding-top:0!important;padding-bottom:0!important;font-weight:500!important}
.rsvp-page [data-choice][data-sel="true"]{background:var(--rp)!important;color:#fff!important;font-weight:600!important}
.rsvp-page [data-stepper]{gap:0;height:50px;border:0;border-radius:var(--rr,6px);background:var(--soft);overflow:hidden}
.rsvp-page [data-stepper] > button{order:0;width:52px;height:100%;border:0;border-radius:0;background:transparent;font-size:19px;font-weight:300;color:#6F6861}
.rsvp-page [data-stepper] > button:last-of-type{order:3}
.rsvp-page [data-stepper] > button:active{background:rgba(0,0,0,0.04)}
.rsvp-page [data-stepper] > span.text-xl{order:1;flex:1;width:auto;text-align:right;font-size:16px;font-weight:600;color:#2B2724}
.rsvp-page [data-stepper] > span.text-sm{order:2;flex:1;padding-left:3px;font-size:15px;color:#2B2724}
.rsvp-page .text-gray-500{color:#8A837B}
.rsvp-page .bg-red-50{background:transparent;color:#C2413A;padding:0;font-size:13.5px;text-align:center}
.rsvp-page > p.text-xs{font-size:13px;color:#8A837B}
.rsvp-page [data-submit],.rsvp-page [data-choice]{box-shadow:none!important}
.rsvp-page [data-submit]{height:54px;border-radius:var(--rr,6px);font-size:16px;font-weight:600;padding:0;margin-top:8px}
.rsvp-paper{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0.35  0 0 0 0 0.28  0 0 0 0 0.2  0 0 0 0.55 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");background-size:220px 220px;opacity:var(--grain,0.3);mix-blend-mode:multiply}
.rsvp-in{opacity:0;animation:rsvp-up .9s cubic-bezier(.2,.7,.2,1) var(--d,0s) forwards}
@keyframes rsvp-up{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.rsvp-photo-in{animation:rsvp-photo 1.6s cubic-bezier(.2,.7,.2,1) both}
@keyframes rsvp-photo{from{opacity:0;transform:scale(1.06)}to{opacity:1;transform:none}}
.rsvp-fade{animation:rsvp-fade .25s ease both}
@keyframes rsvp-fade{from{opacity:0}to{opacity:1}}
.rsvp-pop{animation:rsvp-pop .45s cubic-bezier(.2,.8,.2,1.15) both}
@keyframes rsvp-pop{from{opacity:0;transform:translateY(10px) scale(.96)}to{opacity:1;transform:none}}
.rsvp-spin{animation:rsvp-spin 12s linear infinite;transform-origin:50% 50%}
@keyframes rsvp-spin{to{transform:rotate(360deg)}}
.rsvp-page-done{padding:10px 0 4px;text-align:center}
.rsvp-page-done .rp-done-k{font-family:var(--font-instrument-serif),'Instrument Serif',serif;font-style:italic;font-size:32px;line-height:1;color:var(--rp)}
.rsvp-page-done h3{margin-top:8px;font-size:20px;font-weight:500}
.rsvp-page-done p:last-child{margin-top:8px;font-size:14px;color:#8A837B;line-height:1.6}
`
