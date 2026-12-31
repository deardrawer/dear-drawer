'use client'
import { useState, useEffect, useCallback } from 'react'
import { ArrowLeft, Pencil, Trash2, Check, X, Download, Phone } from 'lucide-react'
import { GeunnalEvent, EventGuest, EventReservation, GeunnalSubmission, GeunnalVenue } from '@/types/geunnal'
import GeunnalCard from './Card'
import GeunnalBadge from './Badge'
import SubmissionAvatar from './charm/SubmissionAvatar'
import AddEventModal from './AddEventModal'
import { geunnalFetch, SessionExpiredError } from '@/lib/geunnalFetch'
import { cardTheme } from '@/lib/geunnalShareTheme'
import { SHARE_THUMB_W, SHARE_THUMB_H, SHARE_TITLE, SHARE_DESCRIPTION } from '@/lib/geunnalShareThumb'
import { drawShareThumb } from '@/lib/geunnalShareThumbDraw'

interface EventDetailProps {
  eventId: string
  pageId: string
  token: string
  onBack: () => void
  slug: string
  ogImage?: string
  onSessionExpired?: () => void
  groomName?: string
  brideName?: string
}

const isHostSubmission = (guestName: string, groomName?: string, brideName?: string): boolean => {
  if (!groomName || !brideName || !guestName) return false
  const name = guestName.toLowerCase().replace(/\s/g, '')
  const groom = groomName.toLowerCase().replace(/\s/g, '')
  const bride = brideName.toLowerCase().replace(/\s/g, '')
  return name.includes(groom) && name.includes(bride)
}

const formatDate = (dateStr: string) => {
  if (!dateStr || dateStr === 'TBD') return '날짜 미정'
  const date = new Date(dateStr)
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일`
}

const formatTime = (timeStr: string) => {
  if (!timeStr) return ''
  return timeStr.slice(0, 5)
}

const formatRelativeTime = (dateStr: string) => {
  const now = new Date()
  const date = new Date(dateStr)
  const diffMs = now.getTime() - date.getTime()
  const diffMin = Math.floor(diffMs / 60000)
  if (diffMin < 1) return '방금 전'
  if (diffMin < 60) return `${diffMin}분 전`
  const diffHour = Math.floor(diffMin / 60)
  if (diffHour < 24) return `${diffHour}시간 전`
  const diffDay = Math.floor(diffHour / 24)
  if (diffDay < 30) return `${diffDay}일 전`
  return `${Math.floor(diffDay / 30)}달 전`
}

export default function EventDetail({
  eventId,
  pageId,
  token,
  onBack,
  slug,
  ogImage,
  onSessionExpired,
  groomName,
  brideName,
}: EventDetailProps) {
  const [event, setEvent] = useState<GeunnalEvent | null>(null)
  const [guests, setGuests] = useState<EventGuest[]>([])
  const [submissions, setSubmissions] = useState<GeunnalSubmission[]>([])
  const [venue, setVenue] = useState<GeunnalVenue | null>(null)
  const [loading, setLoading] = useState(true)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [newGuestName, setNewGuestName] = useState('')
  const [editingCost, setEditingCost] = useState(false)
  const [costInput, setCostInput] = useState('')
  const [toastMsg, setToastMsg] = useState('')
  const [viewingPhoto, setViewingPhoto] = useState<GeunnalSubmission | null>(null)
  const shareUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/g/${slug}/share/${eventId}`

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(''), 2000)
  }, [])

  const fetchEventData = async () => {
    try {
      setLoading(true)
      const opts = { token, pageId }

      const [eventRes, guestsRes, submissionsRes] = await Promise.all([
        geunnalFetch(`/api/geunnal/events/${eventId}`, opts, onSessionExpired),
        geunnalFetch(`/api/geunnal/events/${eventId}/guests`, opts, onSessionExpired),
        geunnalFetch(`/api/geunnal/submissions?eventId=${eventId}`, opts, onSessionExpired),
      ])

      if (!eventRes.ok) throw new Error('모임 불러오기 실패')

      const eventData = (await eventRes.json()) as { event: GeunnalEvent }
      setEvent(eventData.event)

      if (guestsRes.ok) {
        const guestsData = (await guestsRes.json()) as { guests: EventGuest[] }
        setGuests(guestsData.guests)
      }

      if (submissionsRes.ok) {
        const subData = (await submissionsRes.json()) as { submissions: GeunnalSubmission[] }
        setSubmissions(subData.submissions)
      }

      // Fetch venue linked to this event
      try {
        const venuesRes = await geunnalFetch(`/api/geunnal/venues?pageId=${pageId}`, opts, onSessionExpired)
        if (venuesRes.ok) {
          const venuesData = (await venuesRes.json()) as { venues: GeunnalVenue[] }
          const linked = venuesData.venues.find(v => v.event_id === eventId)
          setVenue(linked || null)
        }
      } catch (err) {
        if (err instanceof SessionExpiredError) return
        /* ignore */
      }
    } catch (error) {
      if (error instanceof SessionExpiredError) return
      console.error('Fetch event data error:', error)
      alert('모임을 불러올 수 없습니다.')
      onBack()
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchEventData() }, [eventId, token])

  // --- 카카오톡 공유 썸네일 — 지금 이름 · 테마 · 날짜의 이미지가 없으면 여기서 그려 올림 (바뀌면 새로 그림)
  const [shareThumb, setShareThumb] = useState('')
  const thumbColor = event?.card_color ?? null
  const thumbSide = event?.side
  const thumbDate = event?.date ?? ''
  useEffect(() => {
    if (!thumbSide || !groomName || !brideName) return
    let off = false
    const opts = { token, pageId }
    ;(async () => {
      const res = await geunnalFetch(`/api/geunnal/share-thumb?eventId=${eventId}`, opts, onSessionExpired)
      if (!res.ok) return
      const { url } = (await res.json()) as { url: string | null }
      if (url) { if (!off) setShareThumb(url); return }
      const blob = await drawShareThumb({ groom: groomName, bride: brideName, theme: cardTheme(thumbColor, thumbSide), date: thumbDate })
      const form = new FormData()
      form.append('eventId', eventId)
      form.append('file', blob, 'share-thumb.png')
      const up = await geunnalFetch('/api/geunnal/share-thumb', { method: 'POST', body: form, ...opts }, onSessionExpired)
      if (up.ok && !off) setShareThumb(((await up.json()) as { url: string }).url)
    })().catch(() => { /* 썸네일이 없으면 청첩장 사진으로 공유 */ })
    return () => { off = true }
  }, [eventId, token, pageId, onSessionExpired, groomName, brideName, thumbColor, thumbSide, thumbDate])

  // --- Guest management ---
  const handleAddGuest = async () => {
    const trimmed = newGuestName.trim()
    if (!trimmed) return
    try {
      await geunnalFetch(`/api/geunnal/events/${eventId}/guests`, {
        method: 'POST',
        token, pageId,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed }),
      }, onSessionExpired)
      setNewGuestName('')
      fetchEventData()
      showToast(`${trimmed}님이 추가되었습니다`)
    } catch (err) {
      if (err instanceof SessionExpiredError) return
      showToast('게스트 추가에 실패했습니다')
    }
  }

  const handleRemoveGuest = async (guestId: string) => {
    try {
      await geunnalFetch(`/api/geunnal/events/${eventId}/guests/${guestId}`, {
        method: 'DELETE',
        token, pageId,
      }, onSessionExpired)
      fetchEventData()
    } catch (err) {
      if (err instanceof SessionExpiredError) return
      showToast('게스트 삭제에 실패했습니다')
    }
  }

  const handleToggleContacted = async (guest: EventGuest) => {
    try {
      await geunnalFetch(`/api/geunnal/events/${eventId}/guests/${guest.id}`, {
        method: 'PUT',
        token, pageId,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contacted: guest.contacted ? 0 : 1 }),
      }, onSessionExpired)
      fetchEventData()
    } catch (err) {
      if (err instanceof SessionExpiredError) return
      showToast('상태 변경에 실패했습니다')
    }
  }

  // --- Cost editing ---
  const startCostEdit = () => {
    setCostInput(event?.total_cost ? String(event.total_cost) : '')
    setEditingCost(true)
  }

  const saveCost = async () => {
    const val = parseInt(costInput.replace(/[^0-9]/g, ''), 10)
    try {
      await geunnalFetch(`/api/geunnal/events/${eventId}`, {
        method: 'PUT',
        token, pageId,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ total_cost: isNaN(val) || val === 0 ? null : val }),
      }, onSessionExpired)
      setEditingCost(false)
      fetchEventData()
      showToast('비용이 수정되었습니다')
    } catch (err) {
      if (err instanceof SessionExpiredError) return
      showToast('비용 수정에 실패했습니다')
    }
  }

  const resetCost = async () => {
    if (!confirm('비용을 초기화하시겠습니까?\n완료된 모임에서 미정 모임으로 이동합니다.')) return
    try {
      await geunnalFetch(`/api/geunnal/events/${eventId}`, {
        method: 'PUT',
        token, pageId,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ total_cost: null }),
      }, onSessionExpired)
      fetchEventData()
      showToast('비용이 초기화되었습니다')
    } catch (err) {
      if (err instanceof SessionExpiredError) return
      showToast('비용 초기화에 실패했습니다')
    }
  }

  // --- Delete ---
  const handleDelete = async () => {
    if (!confirm(`'${event?.name}' 모임을 삭제하시겠습니까?`)) return
    try {
      await geunnalFetch(`/api/geunnal/events/${eventId}`, {
        method: 'DELETE',
        token, pageId,
      }, onSessionExpired)
      showToast('모임이 삭제되었습니다')
      onBack()
    } catch (err) {
      if (err instanceof SessionExpiredError) return
      showToast('삭제에 실패했습니다')
    }
  }

  // --- Delete Submission ---
  const handleDeleteSubmission = async (submissionId: string) => {
    if (!confirm('이 사진/메시지를 삭제하시겠습니까?')) return
    try {
      const res = await geunnalFetch(`/api/geunnal/submissions/${submissionId}`, {
        method: 'DELETE',
        token, pageId,
      }, onSessionExpired)
      if (res.ok) {
        setSubmissions(prev => prev.filter(s => s.id !== submissionId))
        if (viewingPhoto?.id === submissionId) setViewingPhoto(null)
        showToast('삭제되었습니다')
      } else {
        showToast('삭제에 실패했습니다')
      }
    } catch (err) {
      if (err instanceof SessionExpiredError) return
      showToast('삭제에 실패했습니다')
    }
  }

  // --- Reservation toggle ---
  const handleReservationToggle = async (status: EventReservation) => {
    if (!event) return
    const newStatus = event.reservation_status === status ? 'none' : status
    try {
      await geunnalFetch(`/api/geunnal/events/${eventId}`, {
        method: 'PUT',
        token, pageId,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reservation_status: newStatus }),
      }, onSessionExpired)
      fetchEventData()
    } catch (err) {
      if (err instanceof SessionExpiredError) return
      showToast('상태 변경에 실패했습니다')
    }
  }

  // --- Share ---
  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      showToast('링크가 복사되었습니다')
    } catch { showToast('링크 복사에 실패했습니다') }
  }

  const handleKakaoShare = () => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const win = window as any
      if (!win.Kakao?.Share) {
        showToast('카카오톡 공유를 사용할 수 없습니다')
        return
      }
      const origin = window.location.origin
      const link = { mobileWebUrl: shareUrl, webUrl: shareUrl }
      // 지도 보기 — 카카오 카드 버튼은 등록된 우리 도메인만 걸 수 있어 우리 주소를 거쳐 카카오맵으로. 장소가 없으면 버튼 없음
      const hasPlace = !!(venue || event?.location || event?.area || event?.restaurant)
      const mapUrl = `${origin}/api/geunnal/map/${eventId}`
      win.Kakao.Share.sendDefault({
        objectType: 'feed',
        content: {
          title: SHARE_TITLE(groomName || '신랑', brideName || '신부'),
          description: SHARE_DESCRIPTION,
          imageUrl: shareThumb ? `${origin}${shareThumb}` : ogImage || 'https://invite.deardrawer.com/og-image.png',
          ...(shareThumb ? { imageWidth: SHARE_THUMB_W, imageHeight: SHARE_THUMB_H } : {}),
          link,
        },
        buttons: [
          { title: '초대장 보기', link },
          ...(hasPlace ? [{ title: '지도 보기', link: { mobileWebUrl: mapUrl, webUrl: mapUrl } }] : []),
        ],
      })
    } catch { showToast('카카오톡 공유에 실패했습니다') }
  }

  const openKakaoMap = () => {
    if (venue) {
      window.open(`https://map.kakao.com/link/map/${encodeURIComponent(venue.name)},${venue.lat},${venue.lng}`, '_blank')
    } else {
      const searchText = event?.location || event?.restaurant || event?.area || ''
      if (searchText) {
        window.open(`https://map.kakao.com/link/search/${encodeURIComponent(searchText)}`, '_blank')
      }
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-[#111111] border-t-transparent rounded-full animate-spin" />
          <p className="text-[14px] text-[#8A8A90]">로딩 중...</p>
        </div>
      </div>
    )
  }

  if (!event) return null

  const contactedCount = guests.filter(g => g.contacted).length
  const locationText = event.restaurant || event.area || ''
  const photos = submissions.filter(s => s.photo_url)
  const messages = submissions.filter(s => s.message)

  return (
    <div className="min-h-screen bg-[#FAFAFA] pb-20">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E6E6E8] px-5 py-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-[#FAFAFA] transition-colors shrink-0"
          >
            <ArrowLeft size={20} strokeWidth={1.5} className="text-[#3D3D40]" />
          </button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <GeunnalBadge
                variant={event.side === 'groom' ? 'groom' : event.side === 'bride' ? 'bride' : 'both'}
              >
                {event.side === 'groom' ? '신랑측' : event.side === 'bride' ? '신부측' : '공동'}
              </GeunnalBadge>
              {event.meal_type && (
                <GeunnalBadge variant="plain">
                  {event.meal_type === 'lunch' ? '점심' : event.meal_type === 'dinner' ? '저녁' : '기타'}
                </GeunnalBadge>
              )}
              {event.area && (
                <span className="text-[11px] font-medium px-2 py-0.5 bg-[#EDEDF0] text-[#7A7A8A]">
                  {event.area}
                </span>
              )}
            </div>
            <h1 className="text-xl font-bold text-[#111111] mt-1 truncate">{event.name}</h1>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => setEditModalOpen(true)}
              className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-[#FAFAFA] transition-colors"
            >
              <Pencil size={18} strokeWidth={1.5} className="text-[#8A8A90]" />
            </button>
            <button
              onClick={handleDelete}
              className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-red-50 transition-colors"
            >
              <Trash2 size={18} strokeWidth={1.5} className="text-red-400" />
            </button>
          </div>
        </div>
      </header>

      <div className="px-5 py-5 flex flex-col gap-7">
        {/* Event Info Card */}
        <GeunnalCard>
          <div className="flex flex-col gap-2.5">
            <p className="text-[19px] font-medium tracking-[-0.01em] text-[#111111] pb-2.5">
              {event.date ? `${formatDate(event.date)} ${formatTime(event.time)}` : '날짜 미정'}
            </p>
            <div className="flex items-baseline gap-1.5 py-[3px]">
              <span className="w-[50px] shrink-0 text-[12px] text-[#8A8A90]">장소</span>
              <div className="flex-1 min-w-0">
                <span className="text-[14px] text-[#111111]">{locationText || '장소 미정'}</span>
                {event.location && event.location !== locationText && (
                  <p className="text-[12px] text-[#8A8A90] mt-0.5 truncate">{event.location}</p>
                )}
              </div>
            </div>
            <div className="flex items-baseline gap-1.5 py-[3px]">
              <span className="w-[50px] shrink-0 text-[12px] text-[#8A8A90]">식사</span>
              <span className="text-[14px] text-[#111111]">
                {event.meal_type === 'lunch' ? '점심' : event.meal_type === 'dinner' ? '저녁' : '기타'}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5 py-[3px]">
              <span className="w-[50px] shrink-0 text-[12px] text-[#8A8A90]">인원</span>
              <span className="text-[14px] text-[#111111]">
                참석 예정 {event.expected_guests || guests.length}명 · 연락완료 {contactedCount}/{guests.length}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5 py-[3px]">
              <span className="w-[50px] shrink-0 text-[12px] text-[#8A8A90]">비용</span>
              {editingCost ? (
                <div className="flex items-center gap-2 flex-1">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={costInput}
                    onChange={e => setCostInput(e.target.value.replace(/[^0-9]/g, ''))}
                    onKeyDown={e => { if (e.key === 'Enter') saveCost() }}
                    placeholder="비용 입력"
                    className="flex-1 h-8 px-2.5 border border-[#E6E6E8] text-[14px] text-[#111111] focus:outline-none focus:border-[#111111]"
                    autoFocus
                  />
                  <span className="text-[13px] text-[#8A8A90] shrink-0">원</span>
                  <button onClick={saveCost} className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-[#F3F3F4]">
                    <Check size={14} className="text-[#111111]" />
                  </button>
                  <button onClick={() => setEditingCost(false)} className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-[#FAFAFA]">
                    <X size={14} className="text-[#8A8A90]" />
                  </button>
                </div>
              ) : (
                <>
                  <button
                    onClick={startCostEdit}
                    className="text-[14px] text-[#111111] transition-colors flex items-baseline gap-1"
                  >
                    {event.total_cost
                      ? <span><span className="dd-num font-medium">{event.total_cost.toLocaleString()}</span><span className="text-[11px] text-[#8A8A90] ml-0.5">원</span></span>
                      : '비용 입력'}
                    <Pencil size={12} className="text-[#8A8A90]" />
                  </button>
                  {event.total_cost && event.total_cost > 0 && (
                    <button
                      onClick={resetCost}
                      className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-red-50 transition-colors ml-1"
                      title="비용 초기화"
                    >
                      <X size={13} strokeWidth={1.5} className="text-red-400" />
                    </button>
                  )}
                </>
              )}
            </div>
            <div className="flex gap-2 mt-1">
              <GeunnalBadge variant="lavender">
                <span className="flex items-center gap-1">
                  사진 {photos.length}
                </span>
              </GeunnalBadge>
              <GeunnalBadge variant="blush">
                <span className="flex items-center gap-1">
                  메시지 {messages.length}
                </span>
              </GeunnalBadge>
            </div>
          </div>
        </GeunnalCard>

        {/* Location Map Card */}
        {(venue || locationText) && (
          <GeunnalCard noPadding>
            <div className="flex items-center gap-2 px-4 pt-4 pb-2">
              <p className="text-[15px] font-semibold text-[#111111]">장소</p>
            </div>
            {venue ? (
              <>
                <div className="px-4 py-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[14px] font-medium text-[#111111]">{venue.name}</p>
                    {venue.reservation_status === 'unavailable' ? (
                      <span className="px-2.5 py-1 text-[11px] font-medium bg-[#FFEBEE] text-[#EF5350]">
                        예약불가
                      </span>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleReservationToggle('reserved')}
                          className={`px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            event.reservation_status === 'reserved'
                            ? 'bg-[#E8F5E9] text-[#4CAF50]'
                            : 'bg-[#FAFAFA] text-[#8A8A90] hover:bg-[#F3F3F4]'
                            }`}
                        >
                          {event.reservation_status === 'reserved' ? '예약완료' : '미예약'}
                        </button>
                      </div>
                    )}
                  </div>
                  <p className="text-[12px] text-[#8A8A90] mt-0.5">{venue.address}</p>
                  {venue.phone && (
                    <a
                      href={`tel:${venue.phone}`}
                      className="flex items-center gap-1 text-[13px] text-[#111111] mt-1.5"
                    >
                      <Phone size={12} /> {venue.phone}
                    </a>
                  )}
                  {venue.menu_notes && (
                    <p className="text-[12px] text-[#8A8A90] mt-1.5 bg-[#FAFAFA] px-3 py-2">
                      {venue.menu_notes}
                    </p>
                  )}
                  <button
                    onClick={openKakaoMap}
                    className="w-full mt-3 h-9 border text-[13px] font-medium flex items-center justify-center gap-1.5 hover:bg-[#F3F3F4]/20 transition-colors bg-white border-[#111111] text-[#111111]"
                  >
                    카카오맵에서 보기
                  </button>
                </div>
              </>
            ) : (
              <div className="px-4 pb-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] text-[#3D3D40]">{locationText}</p>
                    {event.location && event.location !== locationText && (
                      <p className="text-[12px] text-[#8A8A90] mt-0.5 truncate">{event.location}</p>
                    )}
                  </div>
                  {event.restaurant && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleReservationToggle('reserved')}
                        className={`px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          event.reservation_status === 'reserved'
                          ? 'bg-[#E8F5E9] text-[#4CAF50]'
                          : 'bg-[#FAFAFA] text-[#8A8A90] hover:bg-[#F3F3F4]'
                          }`}
                      >
                        {event.reservation_status === 'reserved' ? '예약완료' : '미예약'}
                      </button>
                    </div>
                  )}
                </div>
                <button
                  onClick={openKakaoMap}
                  className="w-full mt-2 h-9 border text-[13px] font-medium flex items-center justify-center gap-1.5 hover:bg-[#F3F3F4]/20 transition-colors bg-white border-[#111111] text-[#111111]"
                >
                  카카오맵에서 검색
                </button>
              </div>
            )}
          </GeunnalCard>
        )}

        {/* Guest List */}
        <GeunnalCard>
          <div className="flex items-center justify-between mb-3">
            <p className="text-[15px] font-semibold tracking-[-0.01em] text-[#111111]">
              참석자<span className="dd-num ml-1.5 font-normal text-[#8A8A90]">{guests.length}</span>
            </p>
            {guests.length > 0 && (
              <GeunnalBadge variant="soft">
                연락 {contactedCount}/{guests.length}
              </GeunnalBadge>
            )}
          </div>

          {/* Add guest input */}
          <div className="flex gap-2 mb-3">
            <input
              value={newGuestName}
              onChange={e => setNewGuestName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddGuest() } }}
              placeholder="참석자 이름 입력"
              className="flex-1 h-10 px-3 border border-[#E6E6E8] text-[13px] text-[#111111] placeholder:text-[#BEBEC4] focus:outline-none focus:border-[#111111] transition-colors"
            />
            <button
              onClick={handleAddGuest}
              className="h-10 px-3 border border-[#E6E6E8] text-[13px] font-medium text-[#3D3D40] hover:bg-[#F3F3F4]/40 transition-colors flex items-center gap-1"
            >
              추가
            </button>
          </div>

          {guests.length > 0 && (
            <div className="flex flex-col gap-1">
              {guests.map(guest => (
                <div
                  key={guest.id}
                  className={`flex items-center gap-3 px-3 py-2.5 transition-colors ${
                    guest.contacted ? 'bg-[#E8F5E9]/30' : 'hover:bg-[#FAFAFA]'
                    }`}
                >
                  <button
                    onClick={() => handleToggleContacted(guest)}
                    className="flex items-center gap-3 flex-1 min-w-0 text-left"
                  >
                    <span className={`flex-1 text-[14px] truncate ${guest.contacted ? 'text-[#111111] font-medium' : 'text-[#3D3D40]'}`}>
                      {guest.name}
                    </span>
                    {guest.contacted ? (
                      <Phone size={16} className="text-[#66BB6A] shrink-0" />
                    ) : (
                      <Phone size={16} className="text-[#BEBEC4] shrink-0" />
                    )}
                  </button>
                  <button
                    onClick={() => handleRemoveGuest(guest.id)}
                    className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-red-50 transition-colors shrink-0"
                  >
                    <X size={14} strokeWidth={1.5} className="text-red-400" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </GeunnalCard>

        {/* Guest Page Preview */}
        <button
          onClick={() => window.open(shareUrl, '_blank')}
          className="w-full flex items-center justify-center gap-2 py-3.5 border text-[14px] font-medium hover:bg-[#F3F3F4]/40 active:scale-[0.98] transition-all bg-white border-[#111111] text-[#111111]"
        >
          하객 공유 페이지 미리보기
        </button>

        {/* Share */}
        <GeunnalCard>
          <div className="flex items-center gap-2 mb-3">
            <p className="text-[15px] font-semibold text-[#111111]">공유하기</p>
          </div>
          <div className="flex flex-col gap-2.5">
            <button
              onClick={handleCopyLink}
              className="w-full h-10 border text-[13px] font-medium flex items-center justify-center gap-1.5 hover:bg-[#FAFAFA] transition-colors bg-white border-[#111111] text-[#111111]"
            >
              링크 복사
            </button>
            <button
              onClick={handleKakaoShare}
              className="w-full h-11 font-semibold text-[15px] inline-flex items-center justify-center gap-2 bg-[#FEE500] text-[#191919] active:bg-[#FDD835] transition-colors"
            >
              카카오톡 공유
            </button>
          </div>
        </GeunnalCard>

        {/* Photos Section */}
        {photos.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-3">
              <p className="text-[15px] font-semibold tracking-[-0.01em] text-[#111111]">사진<span className="dd-num ml-1.5 font-normal text-[#8A8A90]">{photos.length}</span></p>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {photos.map(s => {
                const isHost = isHostSubmission(s.guest_name, groomName, brideName)
                return (
                  <div
                    key={s.id}
                    className={`relative aspect-square overflow-hidden cursor-pointer active:scale-[0.97] transition-transform ${isHost ? 'ring-2 ring-[#BEBEC4]' : ''}`}
                    onClick={() => setViewingPhoto(s)}
                  >
                    <img src={s.photo_url!} alt="" className="w-full h-full object-cover" />
                    {isHost && (
                      <div className="absolute top-1.5 left-1.5 w-5 h-5 rounded-full bg-white flex items-center justify-center">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <circle cx="9" cy="12" r="5" stroke="#111111" strokeWidth="2" fill="none" />
                          <circle cx="15" cy="12" r="5" stroke="#6A6A70" strokeWidth="2" fill="none" />
                        </svg>
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/50 to-transparent p-2 pt-6">
                      <p className="text-white text-[10px] font-medium truncate">
                        {s.is_anonymous ? '익명' : s.guest_name}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {/* Messages Section */}
        {messages.length > 0 && (
          <section>
            <p className="text-[15px] font-semibold tracking-[-0.01em] text-[#111111] mb-3">메시지<span className="dd-num ml-1.5 font-normal text-[#8A8A90]">{messages.length}</span></p>
            <div className="flex flex-col gap-2">
              {messages.map(msg => {
                const isHost = isHostSubmission(msg.guest_name, groomName, brideName)
                return (
                  <GeunnalCard
                    key={msg.id}
                    className={isHost ? 'bg-gradient-to-br from-[#F3F3F4]/40 via-white to-[#F3F3F4]/40 !border-[#BEBEC4]' : ''}
                  >
                    <div className="flex gap-3">
                      {isHost ? (
                        <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center shrink-0">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <circle cx="9" cy="12" r="5" stroke="#111111" strokeWidth="1.8" fill="none" />
                            <circle cx="15" cy="12" r="5" stroke="#6A6A70" strokeWidth="1.8" fill="none" />
                            <circle cx="9" cy="12" r="1.2" fill="#111111" />
                            <circle cx="15" cy="12" r="1.2" fill="#6A6A70" />
                          </svg>
                        </div>
                      ) : (
                        <SubmissionAvatar id={msg.avatar_id} size={36} />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <p className={`text-[13px] font-medium text-[#111111] truncate ${isHost ? 'font-semibold' : ''}`}>
                              {msg.is_anonymous ? '익명' : msg.guest_name}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <span className="text-[11px] text-[#8A8A90]">
                              {formatRelativeTime(msg.created_at)}
                            </span>
                            <button
                              onClick={() => handleDeleteSubmission(msg.id)}
                              className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-red-50 transition-colors"
                            >
                              <Trash2 size={12} strokeWidth={1.5} className="text-red-300 hover:text-red-400" />
                            </button>
                          </div>
                        </div>
                        <p className="text-[14px] text-[#3D3D40] mt-1">{msg.message}</p>
                        {msg.photo_url && (
                          <img
                            src={msg.photo_url} alt=""
                            className={`mt-2 object-cover cursor-pointer active:scale-[0.97] transition-transform ${isHost ? 'w-28 h-28' : 'w-20 h-20'}`}
                            onClick={() => setViewingPhoto(msg)}
                          />
                        )}
                      </div>
                    </div>
                  </GeunnalCard>
                )
              })}
            </div>
          </section>
        )}
      </div>

      {/* Photo Viewer */}
      {viewingPhoto?.photo_url && (
        <div className="fixed inset-0 z-50 bg-black/90 flex flex-col" onClick={() => setViewingPhoto(null)}>
          <div className="flex items-center justify-between px-4 py-3 shrink-0" onClick={e => e.stopPropagation()}>
            <button onClick={() => setViewingPhoto(null)} className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/10">
              <X size={22} strokeWidth={1.5} className="text-white" />
            </button>
            <p className="text-white text-[14px] font-medium">
              {viewingPhoto.is_anonymous ? '익명' : viewingPhoto.guest_name}
            </p>
            <div className="flex items-center gap-1">
              <button
                onClick={() => handleDeleteSubmission(viewingPhoto.id)}
                className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/10"
              >
                <Trash2 size={18} strokeWidth={1.5} className="text-red-400" />
              </button>
              <button
                onClick={() => {
                  const a = document.createElement('a')
                  a.href = viewingPhoto.photo_url!
                  a.download = `photo-${viewingPhoto.guest_name || 'guest'}.jpg`
                  a.target = '_blank'
                  a.rel = 'noopener noreferrer'
                  a.click()
                }}
                className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/10"
              >
                <Download size={20} strokeWidth={1.5} className="text-white" />
              </button>
            </div>
          </div>
          <div className="flex-1 flex items-center justify-center px-4 overflow-hidden" onClick={e => e.stopPropagation()}>
            <img src={viewingPhoto.photo_url!} alt="" className="max-w-full max-h-full object-contain" />
          </div>
          {viewingPhoto.message && (
            <div className="px-6 py-4 shrink-0" onClick={e => e.stopPropagation()}>
              <p className="text-white/90 text-[14px] text-center leading-[1.6]">{viewingPhoto.message}</p>
            </div>
          )}
        </div>
      )}

      {/* Edit Modal */}
      <AddEventModal
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        onSave={() => { fetchEventData(); setEditModalOpen(false) }}
        pageId={pageId}
        token={token}
        editEvent={event}
        guests={guests}
        onSessionExpired={onSessionExpired}
        groomName={groomName}
        brideName={brideName}
      />

      {/* Toast */}
      {toastMsg && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 bg-[#111111] text-white text-[13px] animate-fade-in">
          {toastMsg}
        </div>
      )}
    </div>
  )
}
