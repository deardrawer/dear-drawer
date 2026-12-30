'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { Camera, ImagePlus, X, ChevronLeft, Download } from 'lucide-react'
import SubmissionAvatar from '@/components/geunnal/charm/SubmissionAvatar'
import CharmIcon from '@/components/geunnal/charm/CharmIcon'
import CharmBottle from '@/components/geunnal/charm/CharmBottle'
import { CHARM_INFO, CHARM_TYPES, charmId, charmOf, isCharmId } from '@/components/geunnal/charm/charms'
import './share-invite.css'
import type { GeunnalSubmission, EventSide } from '@/types/geunnal'
import { loadKakaoMapSDK } from '@/lib/geunnalKakaoMap'
import { cardTheme, DEFAULT_GREETING, type CardTheme } from '@/lib/geunnalShareTheme'

interface GuestEventClientProps {
  eventId: string
  eventName: string
  eventDate: string
  eventTime: string
  eventLocation: string | null
  eventSide: EventSide
  cardColor?: string | null
  greeting?: string | null
  eventArea: string
  eventRestaurant: string
  guests: string[]
  groomName: string
  brideName: string
  weddingDate: string | null
  slug: string
  venueName?: string
  venueAddress?: string
  venueLat?: number
  venueLng?: number
}

type Step = 'album' | 'name' | 'upload' | 'done'

function formatDate(dateStr: string): string {
  if (!dateStr) return '날짜 미정'
  const d = new Date(dateStr)
  const days = ['일', '월', '화', '수', '목', '금', '토']
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${days[d.getDay()]})`
}

function formatTime(timeStr: string): string {
  if (!timeStr) return ''
  const [h, m] = timeStr.split(':').map(Number)
  const period = h < 12 ? '오전' : '오후'
  const hour = h > 12 ? h - 12 : h === 0 ? 12 : h
  return m > 0 ? `${period} ${hour}시 ${m}분` : `${period} ${hour}시`
}

function formatRelativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return '방금 전'
  if (mins < 60) return `${mins}분 전`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}시간 전`
  const days = Math.floor(hours / 24)
  return `${days}일 전`
}

function isHostSubmission(guestName: string, groomName?: string, brideName?: string): boolean {
  if (!groomName || !brideName || !guestName) return false
  const name = guestName.toLowerCase().replace(/\s/g, '')
  const groom = groomName.toLowerCase().replace(/\s/g, '')
  const bride = brideName.toLowerCase().replace(/\s/g, '')
  return name.includes(groom) && name.includes(bride)
}

function isEventPast(dateStr: string, timeStr: string): boolean {
  if (!dateStr) return false
  const now = new Date()
  const eventDateTime = new Date(dateStr)
  if (timeStr) {
    const [h, m] = timeStr.split(':').map(Number)
    eventDateTime.setHours(h, m, 0, 0)
  } else {
    eventDateTime.setHours(0, 0, 0, 0)
  }
  return now.getTime() >= eventDateTime.getTime()
}

export default function GuestEventClient({
  eventId, eventName, eventDate, eventTime, eventLocation,
  eventSide, cardColor, greeting, eventArea, eventRestaurant, guests: guestNames,
  groomName, brideName, weddingDate, slug,
  venueName, venueAddress, venueLat, venueLng,
}: GuestEventClientProps) {
  const [step, setStep] = useState<Step>('album')
  const [guestName, setGuestName] = useState('')
  // 고른 참 — avatar_id 에 100 + 번호로 저장 (예전 하객의 얼굴 캐릭터 0~23 과 겹치지 않게)
  const [selectedAvatar, setSelectedAvatar] = useState<number>(charmId('heart'))
  const [newId, setNewId] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [photo, setPhoto] = useState<{ file: File; preview: string; cropped?: string } | null>(null)
  const [showCropModal, setShowCropModal] = useState(false)
  const [isCompressing, setIsCompressing] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submissions, setSubmissions] = useState<GeunnalSubmission[]>([])
  const [loading, setLoading] = useState(true)
  const [viewingSubmission, setViewingSubmission] = useState<GeunnalSubmission | null>(null)

  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)

  const locationText = [eventArea, eventRestaurant].filter(Boolean).join(' ')
  const past = isEventPast(eventDate, eventTime)

  // Fetch submissions (public endpoint)
  useEffect(() => {
    fetch(`/api/geunnal/submissions?eventId=${eventId}`)
      .then(res => res.json() as Promise<{ submissions?: GeunnalSubmission[] }>)
      .then(data => setSubmissions(data.submissions || []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [eventId])

  const handlePhotoSelect = useCallback(async (file: File) => {
    setIsCompressing(true)
    try {
      const { default: imageCompression } = await import('browser-image-compression')
      const compressed = await imageCompression(file, {
        maxSizeMB: 0.5,
        maxWidthOrHeight: 1200,
        useWebWorker: true,
      })
      const preview = URL.createObjectURL(compressed)
      setPhoto({ file: compressed, preview })
      setShowCropModal(true)
    } catch {
      const preview = URL.createObjectURL(file)
      setPhoto({ file, preview })
      setShowCropModal(true)
    } finally {
      setIsCompressing(false)
    }
  }, [])

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handlePhotoSelect(file)
    e.target.value = ''
  }, [handlePhotoSelect])

  const removePhoto = useCallback(() => {
    if (photo) {
      URL.revokeObjectURL(photo.preview)
      setPhoto(null)
    }
  }, [photo])

  const handleSubmit = useCallback(async () => {
    setIsSubmitting(true)
    try {
      let photoUrl: string | undefined

      if (photo) {
        const formData = new FormData()
        formData.append('file', photo.file)
        formData.append('pageId', slug)
        formData.append('eventId', eventId)

        const uploadRes = await fetch('/api/geunnal/upload', { method: 'POST', body: formData })
        if (uploadRes.ok) {
          const uploadData = (await uploadRes.json()) as { url: string }
          photoUrl = uploadData.url
        }
      }

      const res = await fetch('/api/geunnal/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event_id: eventId,
          guest_name: guestName,
          is_anonymous: 0,
          avatar_id: selectedAvatar,
          message: message.trim() || undefined,
          photo_url: photoUrl,
        }),
      })

      if (res.ok) {
        const data = (await res.json()) as { submission: GeunnalSubmission }
        setSubmissions(prev => [data.submission, ...prev])
        setNewId(data.submission.id)
        setStep('done')
      }
    } catch {
      // Silent fail
    } finally {
      setIsSubmitting(false)
    }
  }, [eventId, guestName, selectedAvatar, message, photo, slug])

  const resetForm = useCallback(() => {
    setGuestName('')
    setSelectedAvatar(charmId('heart'))
    setNewId(null)
    setMessage('')
    removePhoto()
    setStep('album')
  }, [removePhoto])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-dvh bg-[#FAFAFA]">
        <div className="w-8 h-8 border-2 border-[#111111] border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-[#FAFAFA]">
      <div className="max-w-[430px] mx-auto bg-white min-h-dvh relative flex flex-col">
        {step === 'album' && (
          <StepAlbum
            theme={cardTheme(cardColor, eventSide)}
            greeting={greeting || DEFAULT_GREETING}
            eventName={eventName} eventDate={eventDate} eventTime={eventTime}
            eventLocation={eventLocation} eventArea={eventArea} eventRestaurant={eventRestaurant}
            guestNames={guestNames} groomName={groomName} brideName={brideName}
            weddingDate={weddingDate} submissions={submissions}
            venueName={venueName} venueAddress={venueAddress}
            venueLat={venueLat} venueLng={venueLng}
            isPast={past}
            onNext={() => setStep('name')}
            onViewSubmission={setViewingSubmission}
          />
        )}
        {step === 'name' && (
          <StepName
            guestName={guestName} setGuestName={setGuestName}
            selectedAvatar={selectedAvatar} setSelectedAvatar={setSelectedAvatar}
            eventSide={eventSide}
            onBack={() => setStep('album')} onNext={() => setStep('upload')}
          />
        )}
        {step === 'upload' && (
          <StepUpload
            photo={photo} isCompressing={isCompressing} isSubmitting={isSubmitting}
            message={message} setMessage={setMessage}
            cameraRef={cameraRef} galleryRef={galleryRef}
            onFileChange={handleFileChange} onRemovePhoto={removePhoto}
            onBack={() => setStep('name')} onSubmit={handleSubmit}
            guestName={guestName} selectedAvatar={selectedAvatar}
            showCropModal={showCropModal} setShowCropModal={setShowCropModal}
            setPhoto={setPhoto}
          />
        )}
        {step === 'done' && (
          <StepDone submissions={submissions.filter(x => !isHostSubmission(x.guest_name, groomName, brideName))} newId={newId} onViewAlbum={resetForm} />
        )}
      </div>

      {/* Image Fullscreen Viewer */}
      {viewingSubmission && (
        <ImageViewer
          submission={viewingSubmission}
          onClose={() => setViewingSubmission(null)}
        />
      )}
    </div>
  )
}

/* ── Image Fullscreen Viewer ── */
function ImageViewer({ submission, onClose }: { submission: GeunnalSubmission; onClose: () => void }) {
  const handleDownload = () => {
    if (!submission.photo_url) return
    const a = document.createElement('a')
    a.href = submission.photo_url
    a.download = `photo-${submission.guest_name || 'guest'}.jpg`
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    a.click()
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex flex-col" onClick={onClose}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 shrink-0" onClick={e => e.stopPropagation()}>
        <button onClick={onClose} className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/10">
          <X size={22} strokeWidth={1.5} className="text-white" />
        </button>
        <div className="text-center">
          <p className="text-white text-[14px] font-medium">
            {submission.is_anonymous ? '익명' : submission.guest_name}
          </p>
        </div>
        {submission.photo_url ? (
          <button onClick={handleDownload} className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/10">
            <Download size={20} strokeWidth={1.5} className="text-white" />
          </button>
        ) : (
          <div className="w-10" />
        )}
      </div>

      {/* Image */}
      <div className="flex-1 flex items-center justify-center px-4 overflow-hidden" onClick={e => e.stopPropagation()}>
        {submission.photo_url && (
          <img
            src={submission.photo_url}
            alt=""
            className="max-w-full max-h-full object-contain"
          />
        )}
      </div>

      {/* Message */}
      {submission.message && (
        <div className="px-6 py-4 shrink-0" onClick={e => e.stopPropagation()}>
          <p className="text-white/90 text-[14px] text-center leading-[1.6]">{submission.message}</p>
        </div>
      )}
    </div>
  )
}

/* ── Step 1: Album (Invitation Card Style) ── */
function StepAlbum({
  theme, greeting, eventName, eventDate, eventTime, eventLocation,
  eventArea, eventRestaurant, guestNames,
  groomName, brideName, weddingDate, submissions,
  venueName, venueAddress, venueLat, venueLng,
  isPast, onNext, onViewSubmission,
}: {
  theme: CardTheme
  greeting: string
  eventName: string; eventDate: string; eventTime: string
  eventLocation: string | null; eventArea: string; eventRestaurant: string
  guestNames: string[]; groomName: string; brideName: string
  weddingDate: string | null; submissions: GeunnalSubmission[]
  venueName?: string; venueAddress?: string
  venueLat?: number; venueLng?: number
  isPast: boolean
  onNext: () => void
  onViewSubmission: (s: GeunnalSubmission) => void
}) {
  const locationDisplay = [eventArea, eventRestaurant].filter(Boolean).join(' ') || eventLocation || ''
  // 주소 한 줄 — 장소명과 다를 때만
  const addressLine = venueAddress || (eventLocation && eventLocation !== locationDisplay ? eventLocation : '')
  const [copied, setCopied] = useState(false)
  const [mapFailed, setMapFailed] = useState(false)
  const onMapFail = useCallback(() => setMapFailed(true), [])

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(addressLine)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch { /* 복사 미지원 */ }
  }

  const ymd = /^(\d{4})-(\d{2})-(\d{2})/.exec(eventDate || '') // 날짜 미정(TBD)이면 null

  // 캘린더 — 구글 캘린더 일정 추가 (모임 2시간, 시간 없으면 하루 일정). 날짜 미정이면 버튼 없음
  let gcalUrl = ''
  if (ymd) {
    const day = eventDate.slice(0, 10).replace(/-/g, '')
    let dates = ''
    if (eventTime) {
      const [hh, mm] = eventTime.split(':').map(v => String(Number(v) || 0).padStart(2, '0'))
      const endHh = String((Number(hh) + 2) % 24).padStart(2, '0')
      dates = `${day}T${hh}${mm}00/${day}T${endHh}${mm}00`
    } else {
      const next = new Date(`${eventDate.slice(0, 10)}T00:00:00`)
      next.setDate(next.getDate() + 1)
      const nd = `${next.getFullYear()}${String(next.getMonth() + 1).padStart(2, '0')}${String(next.getDate()).padStart(2, '0')}`
      dates = `${day}/${nd}`
    }
    const loc = [venueName || locationDisplay, addressLine].filter(Boolean).join(' ')
    gcalUrl =
      `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(eventName || `${groomName} & ${brideName}`)}` +
      `&dates=${dates}&ctz=Asia/Seoul` +
      (loc ? `&location=${encodeURIComponent(loc)}` : '')
  }

  const openKakaoMap = () => {
    if (venueAddress) {
      window.open(`https://map.kakao.com/link/search/${encodeURIComponent(venueAddress)}`, '_blank')
    } else if (venueLat && venueLng && venueName) {
      window.open(`https://map.kakao.com/link/map/${encodeURIComponent(venueName)},${venueLat},${venueLng}`, '_blank')
    } else if (locationDisplay) {
      window.open(`https://map.kakao.com/link/search/${encodeURIComponent(locationDisplay)}`, '_blank')
    }
  }

  // 날짜 — 'YYYY-MM-DD…' 앞부분만 읽어 서버 · 브라우저 어디서나 같은 값 (시간대 차이 없음)
  const DOW = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']
  const when = ymd ? {
    md: `${ymd[2]}.${ymd[3]}`,
    sub: `${ymd[1]} · ${DOW[new Date(Date.UTC(+ymd[1], +ymd[2] - 1, +ymd[3])).getUTCDay()]}`,
  } : null
  // D-day — 오늘 날짜는 브라우저에서만 (서버 화면과 어긋나지 않게)
  const [dday, setDday] = useState('')
  useEffect(() => {
    if (!ymd) return
    const t0 = new Date(); t0.setHours(0, 0, 0, 0)
    const n = Math.round((new Date(+ymd[1], +ymd[2] - 1, +ymd[3]).getTime() - t0.getTime()) / 864e5)
    setDday(n > 0 ? `D-${n}` : n === 0 ? 'D-DAY' : '')
  }, [eventDate]) // eslint-disable-line react-hooks/exhaustive-deps

  // 받은 마음 — 고른 참 종류별 개수
  const counts = CHARM_TYPES
    .map(t => ({ t, n: submissions.filter(s => isCharmId(s.avatar_id) && charmOf(s.avatar_id) === t).length }))
    .filter(c => c.n > 0)
    .sort((a, b) => b.n - a.n)
  const empty = submissions.length === 0

  const vars = {
    '--si-bg': theme.value, '--si-ink': theme.ink, '--si-ink-sm': theme.inkSmall,
    '--si-card': theme.card, '--si-card-ink': theme.cardInk, '--si-card-sub': theme.cardSub,
    '--si-accent': theme.accent, '--si-on': theme.onAccent, '--si-btn-ink': theme.btnInk,
  } as React.CSSProperties

  return (
    <div className="si" style={vars}>
      {/* 색 영역 — 초대 */}
      <section className="si-band">
        <header className="si-head">
          <h1 className="si-names">{groomName} & {brideName}</h1>
          <p className="si-wed">결혼합니다</p>
          <p className="si-greet">{greeting}</p>
        </header>

        {/* 일정 카드 */}
        <div className="si-card">
          <p className="si-title">{eventName}</p>
          {when && (
            <div className="si-when">
              <span className="si-date si-serif">{when.md}</span>
              <span className="si-meta"><b>{when.sub}</b>{eventTime && formatTime(eventTime)}</span>
              {dday && <span className="si-dday">{dday}</span>}
            </div>
          )}

          {locationDisplay && (
            <div className="si-place">
              <p className="si-place-name">{venueName || locationDisplay}</p>
              {addressLine && (
                <div className="si-addr">
                  <p>{addressLine}</p>
                  <button onClick={copyAddress} className="si-copy">{copied ? '복사됨' : '복사'}</button>
                </div>
              )}
            </div>
          )}

          {guestNames.length > 0 && (
            <div className="si-with">
              <p className="si-label">WITH US</p>
              <ul>{guestNames.map((name, i) => <li key={i}>{name}</li>)}</ul>
            </div>
          )}

          {((venueLat && venueLng) || venueAddress || locationDisplay) ? (
            <div className="si-map">
              {!mapFailed && (
                <KakaoMapEmbed lat={venueLat} lng={venueLng} name={venueName || locationDisplay} address={venueAddress || locationDisplay} onFail={onMapFail} />
              )}
              <button onClick={openKakaoMap} className="si-btn">카카오맵에서 보기</button>
            </div>
          ) : null}
        </div>
      </section>

      {empty ? (
        // 아직 남긴 마음이 없을 때 — 색 영역이 아래까지 이어짐
        <section className="si-pre">
          <p>{isPast ? '아직 올라온 사진이 없어요' : '모임 후 사진과 메시지를 남길 수 있어요'}</p>
          {isPast && <p>첫 번째로 남겨보세요!</p>}
        </section>
      ) : (
        <section className="si-msgs">
          <div className="si-count">
            <div className="si-count-n"><b className="si-serif">{submissions.length}</b><span>RECEIVED HEARTS</span></div>
            {counts.length > 0 && (
              <ul>{counts.map(c => <li key={c.t}><CharmIcon type={c.t} size={16} />{c.n}</li>)}</ul>
            )}
          </div>

          <div className="si-grid">
            {submissions.map(s => {
              const isHost = isHostSubmission(s.guest_name, groomName, brideName)
              const tint = isCharmId(s.avatar_id) ? CHARM_INFO[charmOf(s.avatar_id)].color : '#E4E4E7'
              return (
                <article key={s.id} className="si-msg" style={{ '--tint': tint } as React.CSSProperties}>
                  {s.photo_url && <img src={s.photo_url} alt="" onClick={() => onViewSubmission(s)} />}
                  <div className="si-msg-body">
                    {s.message && <p className="si-msg-text">{s.message}</p>}
                    <div className="si-from">
                      {isHost ? (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <circle cx="9" cy="12" r="5" stroke="#111111" strokeWidth="1.8" />
                          <circle cx="15" cy="12" r="5" stroke="#6A6A70" strokeWidth="1.8" />
                        </svg>
                      ) : (
                        <SubmissionAvatar id={s.avatar_id} size={18} />
                      )}
                      <small>FROM</small>
                      <span>{s.is_anonymous ? '익명' : s.guest_name}</span>
                    </div>
                    <p className="si-time">{formatRelativeTime(s.created_at)}</p>
                  </div>
                </article>
              )
            })}
          </div>

          <div className="si-thanks">
            <p>함께해 주신 소중한 마음 덕분에<br />오늘이 더욱 빛났습니다.<br />이 감동, 오래도록 간직하겠습니다.</p>
            <span className="si-sign si-serif">dear drawer</span>
          </div>
        </section>
      )}

      {/* 하단 버튼 — 모임 전: 캘린더에 추가 / 모임 후: 기록하기 (날짜 없으면 모임 전엔 없음) */}
      {(isPast || gcalUrl) && (
        <div className={`si-cta${empty ? ' is-pre' : ''}`}>
          {isPast ? (
            <button onClick={onNext}>오늘의 소중한 순간을 기록해주세요</button>
          ) : (
            <a href={gcalUrl} target="_blank" rel="noreferrer">캘린더에 추가</a>
          )}
        </div>
      )}
    </div>
  )
}

/* ── Kakao Map Embed ── */
function KakaoMapEmbed({ lat, lng, name, address, onFail }: { lat?: number; lng?: number; name: string; address?: string; onFail?: () => void }) {
  const mapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!mapRef.current) return
    let mounted = true
    let drawn = false
    const fail = () => { if (mounted && !drawn) onFail?.() }
    const timer = setTimeout(fail, 8000)

    loadKakaoMapSDK().then(() => {
      if (!mounted || !mapRef.current) return
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const kakao = (window as any).kakao

      const initMap = (position: { getLat: () => number; getLng: () => number }) => {
        if (!mounted || !mapRef.current) return
        drawn = true
        mapRef.current.style.display = 'block' // 그려질 때만 보임 (빈 회색 상자 X)
        const map = new kakao.maps.Map(mapRef.current, {
          center: position,
          level: 4,
          draggable: false,
          scrollwheel: false,
          disableDoubleClickZoom: true,
        })
        new kakao.maps.Marker({ map, position })
      }

      if (lat && lng) {
        initMap(new kakao.maps.LatLng(lat, lng))
      } else if (address && kakao.maps.services) {
        const geocoder = new kakao.maps.services.Geocoder()
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        geocoder.addressSearch(address, (result: any[], status: string) => {
          if (status === kakao.maps.services.Status.OK && result.length > 0) {
            initMap(new kakao.maps.LatLng(result[0].y, result[0].x))
          } else {
            // Fallback: keyword search
            const places = new kakao.maps.services.Places()
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            places.keywordSearch(address, (res: any[], s: string) => {
              if (s === kakao.maps.services.Status.OK && res.length > 0) {
                initMap(new kakao.maps.LatLng(res[0].y, res[0].x))
              } else fail()
            })
          }
        })
      } else fail()
    }).catch(fail)

    return () => { mounted = false; clearTimeout(timer) }
  }, [lat, lng, address, onFail])

  return (
    <div
      ref={mapRef}
      className="si-mapbox"
      style={{ height: 160, display: 'none' }}
    />
  )
}

/* ── Step 2: Name + Avatar ── */
function StepName({
  guestName, setGuestName,
  selectedAvatar, setSelectedAvatar, onBack, onNext,
}: {
  guestName: string; setGuestName: (v: string) => void
  selectedAvatar: number; setSelectedAvatar: (v: number) => void
  eventSide: EventSide
  onBack: () => void; onNext: () => void
}) {
  const canProceed = guestName.trim().length > 0

  return (
    <div className="flex flex-col min-h-dvh">
      <div className="flex items-center gap-2 px-3 pt-4 pb-2">
        <button onClick={onBack} className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-[#F3F3F4]/40 transition-colors">
          <ChevronLeft size={20} strokeWidth={1.5} className="text-[#111111]" />
        </button>
        <StepIndicator current={1} total={2} />
      </div>

      <div className="flex-1 px-5 pt-6 overflow-y-auto">
        <h2 className="text-xl font-semibold tracking-[-0.01em] text-[#111111] mb-1">마음 보내기</h2>
        <p className="text-[13px] text-[#8A8A90] mb-6">고른 마음은 신랑신부의 축하 한 병에 담겨요</p>

        <CharmPicker selectedAvatar={selectedAvatar} setSelectedAvatar={setSelectedAvatar} />

        <input
          placeholder="이름을 입력하세요"
          value={guestName}
          onChange={e => setGuestName(e.target.value)}
          className="w-full h-11 px-3.5 bg-white border border-[#E6E6E8] text-[15px] text-[#111111] placeholder:text-[#BEBEC4] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]/30 transition-colors"
        />
      </div>

      <div className="px-5 pb-6" style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}>
        <button
          disabled={!canProceed}
          onClick={onNext}
          className="w-full py-3.5 text-[15px] font-medium text-white disabled:bg-[#F3F3F4] disabled:text-[#8A8A90] disabled:opacity-100 bg-[#111111]"
        >
          다음
        </button>
      </div>
    </div>
  )
}

/* ── Step 3: Upload ── */
function StepUpload({
  photo, isCompressing, isSubmitting, message, setMessage,
  cameraRef, galleryRef, onFileChange, onRemovePhoto,
  onBack, onSubmit, guestName, selectedAvatar,
  showCropModal, setShowCropModal, setPhoto,
}: {
  photo: { file: File; preview: string; cropped?: string } | null
  isCompressing: boolean; isSubmitting: boolean
  message: string; setMessage: (v: string) => void
  cameraRef: React.RefObject<HTMLInputElement | null>
  galleryRef: React.RefObject<HTMLInputElement | null>
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  onRemovePhoto: () => void; onBack: () => void; onSubmit: () => void
  guestName: string; selectedAvatar: number
  showCropModal: boolean; setShowCropModal: (v: boolean) => void
  setPhoto: React.Dispatch<React.SetStateAction<{ file: File; preview: string; cropped?: string } | null>>
}) {
  const maxChars = 150
  const canSubmit = (message.trim().length > 0 || photo !== null) && !isCompressing && !isSubmitting
  const displayName = guestName

  return (
    <div className="flex flex-col min-h-dvh">
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={onFileChange} className="hidden" />
      <input ref={galleryRef} type="file" accept="image/*" onChange={onFileChange} className="hidden" />

      <div className="flex items-center gap-2 px-3 pt-4 pb-2">
        <button onClick={onBack} className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-[#F3F3F4]/40 transition-colors">
          <ChevronLeft size={20} strokeWidth={1.5} className="text-[#111111]" />
        </button>
        <StepIndicator current={2} total={2} />
      </div>

      <div className="flex-1 px-5 pt-6 overflow-y-auto">
        <div className="flex items-center gap-3 mb-6">
          <SubmissionAvatar id={selectedAvatar} size={44} />
          <div>
            <h2 className="text-xl font-medium text-[#111111]">{displayName}</h2>
            <p className="text-[13px] text-[#8A8A90]">사진과 메시지를 남겨주세요</p>
          </div>
        </div>

        {photo ? (
          <div className="relative mb-6">
            <img
              src={photo.cropped || photo.preview}
              alt="Preview"
              className="w-full cursor-pointer"
              onClick={() => setShowCropModal(true)}
            />
            <button onClick={onRemovePhoto} className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/50 flex items-center justify-center">
              <X size={16} strokeWidth={1.5} className="text-white" />
            </button>
            <p className="text-[11px] text-[#8A8A90] text-center mt-2">사진을 탭하면 위치/크기를 조정할 수 있어요</p>
          </div>
        ) : (
          <div className="mb-6">
            <div className="flex gap-3">
              <button onClick={() => cameraRef.current?.click()} disabled={isCompressing}
                className="flex-1 flex flex-col items-center justify-center gap-2 py-6 border border-dashed border-[#E6E6E8] hover:border-[#111111] hover:bg-[#F3F3F4]/20 transition-colors min-h-[44px]">
                <div className="w-12 h-12 rounded-full bg-[#F3F3F4] flex items-center justify-center">
                  <Camera size={20} strokeWidth={1.5} className="text-[#111111]" />
                </div>
                <span className="text-[13px] font-medium text-[#3D3D40]">카메라 촬영</span>
              </button>
              <button onClick={() => galleryRef.current?.click()} disabled={isCompressing}
                className="flex-1 flex flex-col items-center justify-center gap-2 py-6 border border-dashed border-[#E6E6E8] hover:border-[#111111] hover:bg-[#F3F3F4]/20 transition-colors min-h-[44px]">
                <div className="w-12 h-12 rounded-full bg-[#F3F3F4] flex items-center justify-center">
                  <ImagePlus size={20} strokeWidth={1.5} className="text-[#6A6A70]" />
                </div>
                <span className="text-[13px] font-medium text-[#3D3D40]">갤러리 선택</span>
              </button>
            </div>
            {isCompressing && <p className="text-[12px] text-[#111111] text-center mt-3 animate-pulse">사진을 처리하고 있어요...</p>}
            <p className="text-[11px] text-[#8A8A90] text-center mt-3">사진 없이 메시지만 남길 수도 있어요</p>
          </div>
        )}

        {/* Crop Modal */}
        {showCropModal && photo && (
          <CropModal
            imageSrc={photo.preview}
            onConfirm={(croppedDataUrl) => {
              setPhoto(prev => prev ? { ...prev, cropped: croppedDataUrl } : prev)
              setShowCropModal(false)
            }}
            onCancel={() => setShowCropModal(false)}
          />
        )}

        <div className="relative">
          <textarea
            placeholder="축하 메시지를 남겨주세요"
            value={message}
            onChange={e => { if (e.target.value.length <= maxChars) setMessage(e.target.value) }}
            className="w-full min-h-[120px] px-3.5 py-3 bg-white border border-[#E6E6E8] text-[15px] text-[#111111] placeholder:text-[#BEBEC4] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]/30 transition-colors resize-none"
          />
          <span className={`absolute bottom-3 right-3 text-[11px] ${message.length >= maxChars ? 'text-[#6A6A70]' : 'text-[#8A8A90]'}`}>
            {message.length}/{maxChars}
          </span>
        </div>
      </div>

      <div className="px-5 py-4" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
        <button
          disabled={!canSubmit}
          onClick={onSubmit}
          className="w-full py-3.5 text-[15px] font-medium text-white disabled:bg-[#F3F3F4] disabled:text-[#8A8A90] disabled:opacity-100 bg-[#111111]"
        >
          {isSubmitting ? '전송 중...' : '남기기'}
        </button>
      </div>
    </div>
  )
}

/* ── Done Screen — 축하 한 병에 내 참이 담기는 모습 ── */
function StepDone({ submissions, newId, onViewAlbum }: { submissions: GeunnalSubmission[]; newId: string | null; onViewAlbum: () => void }) {
  // 병은 열릴 때 한 번만 만듦 — 처음 담겨 있는 참 · 방금 담는 참
  const [{ charms, drop }] = useState(() => {
    const all = submissions.map(x => ({ id: x.id, type: charmOf(x.avatar_id) }))
    return { charms: all.filter(x => x.id !== newId).reverse(), drop: all.find(x => x.id === newId) ?? null }
  })
  return (
    <div className="flex flex-col min-h-dvh bg-white">
      <div className="px-5 pt-10 text-center">
        <h2 className="text-xl font-semibold tracking-[-0.01em] text-[#111111] mb-1.5">마음이 담겼어요</h2>
        <p className="text-[14px] text-[#8A8A90]">소중한 축하를 남겨주셔서 감사합니다</p>
      </div>
      <CharmBottle charms={charms} drop={drop} bg="transparent" padTop={20} padBottom={56} className="flex-1 min-h-[380px]" />
      <div className="px-5 pt-2 pb-6 flex flex-col items-center gap-3" style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}>
        <button
          onClick={onViewAlbum}
          className="w-full py-3.5 text-[15px] font-medium border bg-white/70 hover:bg-white transition-colors bg-white border-[#111111] text-[#111111]"
        >
          앨범 보러가기
        </button>
      </div>
    </div>
  )
}

/* ── Charm Picker — 별 · 하트 · 클로버 · 꽃 · 리본 ── */
function CharmPicker({ selectedAvatar, setSelectedAvatar }: { selectedAvatar: number; setSelectedAvatar: (v: number) => void }) {
  return (
    <div className="mb-6">
      <p className="text-[13px] font-medium text-[#111111] mb-3">마음 선택하기</p>
      <div className="grid grid-cols-5 gap-2">
        {CHARM_TYPES.map(t => {
          const on = selectedAvatar === charmId(t)
          return (
            <button key={t} type="button" onClick={() => setSelectedAvatar(charmId(t))} aria-pressed={on}
              className={`flex flex-col items-center gap-1.5 py-3 transition-all ${on ? 'bg-[#F3F3F4] ring-2 ring-[#111111]' : 'bg-[#FAFAFA] hover:bg-[#F3F3F4]/60'}`}>
              <span className={`transition-transform ${on ? 'scale-110' : ''}`}><CharmIcon type={t} size={36} /></span>
              <span className={`text-[12px] ${on ? 'text-[#111111] font-semibold' : 'text-[#3D3D40]'}`}>{CHARM_INFO[t].label}</span>
            </button>
          )
        })}
      </div>
      {/* 고른 마음의 뜻 */}
      {CHARM_TYPES.some(t => selectedAvatar === charmId(t)) && (() => {
        const t = CHARM_TYPES.find(x => selectedAvatar === charmId(x))!
        return (
          <div className="mt-3 flex items-center justify-center gap-1.5 py-2.5 bg-[#FAFAFA]">
            <CharmIcon type={t} size={18} />
            <p className="text-[13px] text-[#3D3D40]"><span className="font-semibold text-[#111111]">{CHARM_INFO[t].label}</span> · {CHARM_INFO[t].meaning}</p>
          </div>
        )
      })()}
    </div>
  )
}

/* ── Step Indicator ── */
function StepIndicator({ current, total }: { current: number; total: number }) {
  return (
    <div className="flex items-center gap-1.5">
      {Array.from({ length: total }, (_, i) => (
        <div key={i} className={`h-1 rounded-full transition-all duration-300 ${
          i + 1 <= current ? 'w-6' : 'w-2 bg-[#E6E6E8]'
          }`} style={i + 1 <= current ? { background: '#111111' } : {}} />
      ))}
    </div>
  )
}

/* ── Crop Modal ── */
function CropModal({
  imageSrc,
  onConfirm,
  onCancel,
}: {
  imageSrc: string
  onConfirm: (croppedDataUrl: string) => void
  onCancel: () => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const [scale, setScale] = useState(1)
  const [offsetX, setOffsetX] = useState(0)
  const [offsetY, setOffsetY] = useState(0)
  const dragState = useRef<{ startX: number; startY: number; ox: number; oy: number } | null>(null)
  const pinchState = useRef<{ dist: number; scale: number } | null>(null)

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX
      const dy = e.touches[0].clientY - e.touches[1].clientY
      pinchState.current = { dist: Math.hypot(dx, dy), scale }
      dragState.current = null
    } else if (e.touches.length === 1) {
      dragState.current = { startX: e.touches[0].clientX, startY: e.touches[0].clientY, ox: offsetX, oy: offsetY }
    }
  }, [scale, offsetX, offsetY])

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    e.preventDefault()
    if (e.touches.length === 2 && pinchState.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX
      const dy = e.touches[0].clientY - e.touches[1].clientY
      const dist = Math.hypot(dx, dy)
      const newScale = Math.max(0.5, Math.min(4, pinchState.current.scale * (dist / pinchState.current.dist)))
      setScale(newScale)
    } else if (e.touches.length === 1 && dragState.current) {
      setOffsetX(dragState.current.ox + (e.touches[0].clientX - dragState.current.startX))
      setOffsetY(dragState.current.oy + (e.touches[0].clientY - dragState.current.startY))
    }
  }, [])

  const handleTouchEnd = useCallback(() => {
    dragState.current = null
    pinchState.current = null
  }, [])

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    dragState.current = { startX: e.clientX, startY: e.clientY, ox: offsetX, oy: offsetY }
  }, [offsetX, offsetY])

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!dragState.current) return
    setOffsetX(dragState.current.ox + (e.clientX - dragState.current.startX))
    setOffsetY(dragState.current.oy + (e.clientY - dragState.current.startY))
  }, [])

  const handleMouseUp = useCallback(() => {
    dragState.current = null
  }, [])

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault()
    setScale(prev => Math.max(0.5, Math.min(4, prev - e.deltaY * 0.002)))
  }, [])

  const handleConfirm = useCallback(() => {
    if (!containerRef.current || !imgRef.current) return
    const container = containerRef.current.getBoundingClientRect()
    const canvas = document.createElement('canvas')
    const outputW = 1200
    const outputH = 900 // 4:3
    canvas.width = outputW
    canvas.height = outputH
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const img = imgRef.current
    const imgDisplayW = container.width * scale
    const imgDisplayH = (img.naturalHeight / img.naturalWidth) * imgDisplayW
    const imgLeft = (container.width - imgDisplayW) / 2 + offsetX
    const imgTop = (container.height - imgDisplayH) / 2 + offsetY

    const sx = (-imgLeft / imgDisplayW) * img.naturalWidth
    const sy = (-imgTop / imgDisplayH) * img.naturalHeight
    const sw = (container.width / imgDisplayW) * img.naturalWidth
    const sh = (container.height / imgDisplayH) * img.naturalHeight

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outputW, outputH)
    onConfirm(canvas.toDataURL('image/jpeg', 0.9))
  }, [scale, offsetX, offsetY, onConfirm])

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex flex-col">
      <div className="flex items-center justify-between px-4 py-3">
        <button onClick={onCancel} className="text-white text-[14px]">취소</button>
        <p className="text-white text-[14px] font-medium">사진 조정</p>
        <button onClick={handleConfirm} className="text-[#6A6A70] text-[14px] font-medium">완료</button>
      </div>

      <div className="flex-1 flex items-center justify-center px-4">
        <div
          ref={containerRef}
          className="relative w-full overflow-hidden touch-none select-none"
          style={{ aspectRatio: '4/3', cursor: 'grab' }}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
        >
          <img
            ref={imgRef}
            src={imageSrc}
            alt="Crop"
            className="absolute top-1/2 left-1/2 max-w-none pointer-events-none"
            style={{
              transform: `translate(-50%, -50%) translate(${offsetX}px, ${offsetY}px) scale(${scale})`,
              width: '100%',
            }}
            draggable={false}
          />
        </div>
      </div>

      <div className="flex items-center justify-center gap-3 px-8 py-4">
        <span className="text-white/60 text-[12px]">-</span>
        <input
          type="range"
          min="0.5"
          max="4"
          step="0.1"
          value={scale}
          onChange={e => setScale(parseFloat(e.target.value))}
          className="flex-1 h-1 accent-[#6A6A70]"
        />
        <span className="text-white/60 text-[12px]">+</span>
      </div>
    </div>
  )
}
