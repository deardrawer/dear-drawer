'use client'

import { useState } from 'react'

interface Guest {
  id: string
  name: string
  relation: string | null
  honorific: string
  intro_greeting: string | null
  greeting_template_id: string | null
  custom_message: string | null
  opened_count: number
  last_opened_at: string | null
  /** 카톡으로 보낸 시각 — 서버에 저장 (양가 부모님 화면에 같이) */
  sent_at?: string | null
  personalLink: string
  templateName: string | null
}

interface GuestListProps {
  guests: Guest[]
  inviteId: string
  onEdit: (guest: Guest) => void
  onDelete: (guestId: string) => void
  onAdd: () => void
  /** 카톡으로 보냈을 때 서버에 기록 */
  onMarkSent?: (guestId: string) => void
  onShowToast: (message: string) => void
  kakaoThumbnail?: string
  kakaoThumbnailRatio?: '3:4' | '1:1' | '3:2'
  groomName?: string
  brideName?: string
}

export default function GuestList({
  guests,
  inviteId,
  onEdit,
  onDelete,
  onAdd,
  onMarkSent,
  onShowToast,
  kakaoThumbnail,
  kakaoThumbnailRatio,
  groomName,
  brideName,
}: GuestListProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null)
  // 카톡으로 보낸 하객 — 서버(sent_at)가 기준, 이 기기 기록은 저장이 늦거나 실패할 때 대비
  const sentKey = `admin_sent_${inviteId}`
  // 목록은 데이터를 받은 뒤 브라우저에서만 그려지므로 처음 값으로 바로 읽음
  const [sent, setSent] = useState<Record<string, number>>(() => {
    try { return JSON.parse(localStorage.getItem(sentKey) || '{}') } catch { return {} }
  })
  const markSent = (id: string) => {
    setSent((prev) => {
      const next = { ...prev, [id]: Date.now() }
      try { localStorage.setItem(sentKey, JSON.stringify(next)) } catch { /* 무시 */ }
      return next
    })
    onMarkSent?.(id)
  }
  // 하객이 많을 때 — 이름 · 관계 검색, 읽음 여부로 거르기
  const [query, setQuery] = useState('')
  // 보낸 하객 — 처음엔 접어 둠
  const [showSent, setShowSent] = useState(false)
  const [readFilter, setReadFilter] = useState<'all' | 'unsent' | 'unread' | 'read'>('all')
  const q = query.trim().replace(/\s+/g, '')
  const statusOf = (g: Guest): 'unsent' | 'unread' | 'read' =>
    (g.opened_count || 0) > 0 ? 'read' : g.sent_at || sent[g.id] ? 'unread' : 'unsent'
  const shown = guests.filter((g) => {
    if (readFilter !== 'all' && statusOf(g) !== readFilter) return false
    return !q || `${g.name}${g.relation || ''}`.replace(/\s+/g, '').includes(q)
  })
  const countOf = (k: 'unsent' | 'unread' | 'read') => guests.filter((g) => statusOf(g) === k).length

  const getBaseUrl = () => {
    if (typeof window !== 'undefined') {
      // 프로덕션 환경에서는 invite.deardrawer.com 사용
      if (window.location.hostname === 'localhost') {
        return window.location.origin
      }
      return 'https://invite.deardrawer.com'
    }
    return 'https://invite.deardrawer.com'
  }

  const getGuestLink = (guestId: string) => {
    const baseUrl = getBaseUrl()
    return `${baseUrl}/invite/${inviteId}?guest=${guestId}`
  }

  // 단일 링크 복사
  const handleCopyLink = async (guest: Guest) => {
    const link = getGuestLink(guest.id)

    try {
      await navigator.clipboard.writeText(link)
      setCopiedId(guest.id)
      setTimeout(() => setCopiedId(null), 2000)
      onShowToast('링크가 복사되었습니다')
    } catch {
      onShowToast('복사에 실패했습니다')
    }
  }

  // 전체 링크 일괄 복사
  const handleCopyAllLinks = async () => {
    if (guests.length === 0) {
      onShowToast('복사할 하객이 없습니다')
      return
    }

    const links = guests.map((guest) => {
      const displayName = guestLabel(guest)
      const link = getGuestLink(guest.id)
      return `${displayName}\n${link}`
    })

    const allLinks = links.join('\n\n')

    try {
      await navigator.clipboard.writeText(allLinks)
      onShowToast(`${guests.length}명의 링크가 복사되었습니다`)
    } catch {
      onShowToast('복사에 실패했습니다')
    }
  }

  // 카카오톡 공유 (SDK 방식)
  const handleKakaoShare = (guest: Guest) => {
    const link = getGuestLink(guest.id)
    const displayName = guestLabel(guest)

    const kakaoWindow = window as typeof window & {
      Kakao?: {
        isInitialized?: () => boolean
        init?: (key: string) => void
        Share?: { sendDefault: (config: object) => void }
      }
    }

    if (typeof window !== 'undefined' && kakaoWindow.Kakao) {
      try {
        // SDK 초기화 확인 및 초기화
        if (!kakaoWindow.Kakao.isInitialized?.()) {
          const kakaoKey = process.env.NEXT_PUBLIC_KAKAO_JS_KEY || '0890847927f3189d845391481ead8ecc'
          kakaoWindow.Kakao.init?.(kakaoKey)
        }

        // Share 기능 사용 가능 여부 확인
        if (kakaoWindow.Kakao.Share?.sendDefault) {
          const coupleNames = groomName && brideName ? `${groomName} ♥ ${brideName}` : ''
          const shareTitle = coupleNames ? `${coupleNames} 결혼합니다` : '청첩장이 도착했습니다'

          // 이미지 URL 유효성 검사 - 빈 문자열, undefined, null 모두 체크
          const defaultImage = 'https://invite.deardrawer.com/og-image.png'
          const validImageUrl = (kakaoThumbnail && kakaoThumbnail.trim() !== '' && kakaoThumbnail.startsWith('http'))
            ? kakaoThumbnail
            : defaultImage

          const kakaoRatioSizes: Record<string, { w: number; h: number }> = { '3:4': { w: 900, h: 1200 }, '1:1': { w: 800, h: 800 }, '3:2': { w: 1200, h: 800 } }
          const kakaoImgSize = kakaoRatioSizes[kakaoThumbnailRatio || '1:1']

          kakaoWindow.Kakao.Share.sendDefault({
            objectType: 'feed',
            content: {
              title: shareTitle,
              description: /(께|에게)$/.test(displayName)
                ? `${displayName} 전하는 청첩장입니다 💌`
                : /(께|에게)/.test(guest.honorific || '')
                  ? `${displayName} 💌`
                  : `${displayName}께 전하는 청첩장입니다 💌`,
              imageUrl: validImageUrl,
              imageWidth: kakaoImgSize.w,
              imageHeight: kakaoImgSize.h,
              link: {
                mobileWebUrl: link,
                webUrl: link,
              },
            },
            buttons: [
              {
                title: '청첩장 보기',
                link: {
                  mobileWebUrl: link,
                  webUrl: link,
                },
              },
            ],
          })
        } else {
          // SDK가 아직 로딩 중 - 링크 복사로 대체
          navigator.clipboard.writeText(link)
          onShowToast('카카오톡 공유 준비 중입니다. 링크가 복사되었습니다.')
        }
      } catch (error) {
        console.error('Kakao share error:', error)
        navigator.clipboard.writeText(link)
        onShowToast('카카오톡 공유에 실패했습니다. 링크가 복사되었습니다.')
      }
    } else {
      // SDK 로드 안됨 - 링크 복사로 대체
      navigator.clipboard.writeText(link)
      onShowToast('카카오톡 공유를 사용할 수 없어 링크가 복사되었습니다')
    }
  }

  // 삭제 확인
  const handleDelete = (guestId: string) => {
    if (confirm('정말 삭제하시겠습니까?')) {
      onDelete(guestId)
    }
  }

  // 인사말 타입 표시
  const getGreetingType = (guest: Guest) => {
    if (guest.templateName) {
      return guest.templateName
    }
    if (guest.custom_message) {
      return '맞춤형 인사말'
    }
    return '기본 인사말'
  }

  return (
    <div className="space-y-3">
      {/* 게스트 목록 */}
      {guests.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-[15px] font-medium" style={{ color: '#888' }}>
            등록된 하객이 없습니다
          </p>
          <div className="mt-4 space-y-2.5">
            <button
              onClick={onAdd}
              className="w-full h-12 rounded-xl text-[16px] font-semibold"
              style={{ backgroundColor: '#857568', color: '#FFF' }}
            >
              첫 하객 추가하기
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* 검색 · 거르기 — 이름 · 관계로 찾기 */}
          {guests.length > 0 && (
            <div className="space-y-2 pb-1">
              <div className="relative">
                <svg className="absolute left-3.5 top-1/2 -translate-y-1/2" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#AAA" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="이름 · 관계 검색"
                  className="w-full h-12 pl-10 pr-3 rounded-xl text-[16px] outline-none"
                  style={{ backgroundColor: '#F6F4F0', color: '#1A1A1A' }}
                />
              </div>
              <div className="flex gap-1.5 overflow-x-auto">
                {([['all', `전체 ${guests.length}`], ['unsent', `보내기 전 ${countOf('unsent')}`], ['unread', `읽지 않음 ${countOf('unread')}`], ['read', `읽음 ${countOf('read')}`]] as const).map(([k, l]) => (
                  <button key={k} type="button" onClick={() => setReadFilter(k)}
                    className="shrink-0 px-3.5 h-9 rounded-full text-[14px] font-medium"
                    style={{ backgroundColor: readFilter === k ? '#857568' : '#F6F4F0', color: readFilter === k ? '#FFF' : '#8A8378' }}>{l}</button>
                ))}
              </div>
            </div>
          )}
          {shown.length === 0 && (
            <p className="py-6 text-center text-[15px]" style={{ color: '#AAA' }}>찾는 하객이 없어요</p>
          )}
          {(() => {
          const renderCard = (guest: Guest) => {
            const status = statusOf(guest)
            const read = status === 'read'
            // 읽었으면 보낸 것 — 다른 기기에서 보낸 경우도
            const wasSent = status !== 'unsent'
            return (
            <div
              key={guest.id}
              className="p-4 rounded-2xl"
              style={{ backgroundColor: '#F6F4F0' }}
            >
              {/* 받는 분 · 읽음 */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[17px] font-semibold leading-snug break-keep" style={{ color: '#1A1A1A' }}>
                    {guestLabel(guest)}
                  </div>
                  <div className="mt-1 text-[14px]" style={{ color: '#8A8378' }}>
                    {getGreetingType(guest)}
                  </div>
                </div>
                <span
                  className="shrink-0 text-[13px] font-semibold px-2.5 py-1 rounded-full"
                  style={
                    read ? { backgroundColor: '#857568', color: '#FFF' } :
                    wasSent ? { backgroundColor: '#FFF', color: '#6B655C', border: '1px solid #D9D3CA' } :
                    { backgroundColor: '#ECE9E3', color: '#8A8378' }
                  }
                >
                  {read ? '읽음' : wasSent ? '읽지 않음' : '보내기 전'}
                </span>
              </div>

              {/* 카톡으로 보내기 — 가장 크게 */}
              <button
                onClick={() => { handleKakaoShare(guest); markSent(guest.id) }}
                className="mt-3.5 w-full h-12 flex items-center justify-center gap-2 rounded-xl text-[16px] font-semibold"
                style={wasSent ? { backgroundColor: '#FFF', color: '#6B655C', border: '1px solid #E5E1DA' } : { backgroundColor: '#FEE500', color: '#191919' }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 3C6.48 3 2 6.58 2 11c0 2.8 1.86 5.25 4.64 6.64-.15.54-.97 3.48-1 3.62 0 .08.03.16.09.21.05.04.12.06.19.06.1 0 .21-.04.32-.12 1.16-.82 4.26-3.02 4.9-3.5.61.06 1.23.09 1.86.09 5.52 0 10-3.58 10-8S17.52 3 12 3z" />
                </svg>
                {wasSent ? '카톡으로 다시 보내기' : '카톡으로 보내기'}
              </button>

              {/* 그 밖 — 작은 글자 버튼 */}
              <div className="mt-2 grid grid-cols-4">
                {[
                  { label: copiedId === guest.id ? '복사됨' : '링크 복사', onClick: () => handleCopyLink(guest) },
                  { label: '미리보기', href: getGuestLink(guest.id) },
                  { label: '수정', onClick: () => onEdit(guest) },
                  { label: '삭제', onClick: () => handleDelete(guest.id), danger: true },
                ].map((x) => x.href ? (
                  <a key={x.label} href={x.href} target="_blank" rel="noopener noreferrer" className="h-10 flex items-center justify-center text-[14px] font-medium" style={{ color: '#5B554D' }}>{x.label}</a>
                ) : (
                  <button key={x.label} type="button" onClick={x.onClick} className="h-10 flex items-center justify-center text-[14px] font-medium" style={{ color: x.danger ? '#C2413A' : '#5B554D' }}>{x.label}</button>
                ))}
              </div>
            </div>
          )}
          // 검색 · 거르기 중이면 그대로, 아니면 보내기 전(추가한 순서)이 위 · 보낸 하객은 접어 둠
          if (q || readFilter !== 'all') return shown.map(renderCard)
          const todo = shown.filter((g) => statusOf(g) === 'unsent')
          const done = shown.filter((g) => statusOf(g) !== 'unsent')
          return (
            <>
              {todo.map(renderCard)}
              {todo.length === 0 && done.length > 0 && (
                <p className="py-3 text-center text-[15px]" style={{ color: '#8A8378' }}>모든 하객에게 보냈어요</p>
              )}
              {done.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowSent((v) => !v)}
                  className="w-full h-12 px-4 flex items-center justify-between rounded-xl text-[15px] font-medium"
                  style={{ backgroundColor: '#FFF', color: '#5B554D', border: '1px solid #ECE9E3' }}
                >
                  <span>보낸 하객 <b className="font-semibold" style={{ color: '#857568' }}>{done.length}</b>명</span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#B0A99C" strokeWidth="2" strokeLinecap="round" style={{ transform: showSent ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} aria-hidden="true">
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>
              )}
              {showSent && done.map(renderCard)}
            </>
          )
          })()}

          {/* 하단 버튼들 */}
          <div className="pt-3 space-y-2.5">
            <button
              onClick={onAdd}
              className="w-full h-12 rounded-xl text-[16px] font-semibold flex items-center justify-center gap-2"
              style={{ backgroundColor: '#857568', color: '#FFF' }}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              하객 추가
            </button>
            <button
              onClick={handleCopyAllLinks}
              className="w-full h-11 rounded-xl text-[14px] font-medium"
              style={{ color: '#8A8378' }}
            >
              전체 링크 한꺼번에 복사 ({guests.length}명)
            </button>
          </div>
        </>
      )}
    </div>
  )
}

/** 받는 분 표기 — 관계가 있으면 호칭을 관계에 붙여(박서훈 이모님께), 이름만이면 띄어(박서훈 님께) · 께 · 에게는 붙여 씀 */
function guestLabel(g: { name: string; relation: string | null; honorific: string }) {
  const h = g.honorific || ''
  if (g.relation) return `${g.name} ${g.relation}${h}`
  if (!h) return g.name
  return /^(께|에게)$/.test(h) ? `${g.name}${h}` : `${g.name} ${h}`
}
