'use client'
import { useState, useEffect, useRef, useMemo } from 'react'
import { X, Calendar, Clock, MapPin, Users, Search, Pencil } from 'lucide-react'
import GeunnalBadge from './Badge'
import { GeunnalEvent, EventGuest, EventSide, MealType, GeunnalVenue } from '@/types/geunnal'
import { loadKakaoMapSDK, KakaoPlaceResult, KakaoPlaces, KakaoGeocoder } from '@/lib/geunnalKakaoMap'
import { geunnalFetch, SessionExpiredError } from '@/lib/geunnalFetch'
import { CARD_COLORS, SIDE_TONE, isCardColor, DEFAULT_GREETING, GREETING_MAX, cleanGreeting, cardTheme } from '@/lib/geunnalShareTheme'
import SharePreview from './SharePreview'

interface AddEventModalProps {
  open: boolean
  onClose: () => void
  onSave: () => void
  pageId: string
  token: string
  editEvent?: GeunnalEvent | null
  guests?: EventGuest[]
  initialDate?: string
  onSessionExpired?: () => void
  /** 하객 초대장 미리보기에 쓰는 이름 */
  groomName?: string
  brideName?: string
}

type RestaurantMode = 'none' | 'kakao' | 'venue' | 'manual' | 'selected'

export default function AddEventModal({
  open,
  onClose,
  onSave,
  pageId,
  token,
  editEvent,
  guests = [],
  initialDate,
  onSessionExpired,
  groomName = '',
  brideName = '',
}: AddEventModalProps) {
  const [loading, setLoading] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // Form state
  const [name, setName] = useState('')
  const [side, setSide] = useState<EventSide>('both')
  const [cardColor, setCardColor] = useState<string | null>(null) // 테마 컬러 (null = 구분 따라)
  const [greeting, setGreeting] = useState('') // 인사말 (비우면 기본 문구)
  const [mealType, setMealType] = useState<MealType>('lunch')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [dateTbd, setDateTbd] = useState(false)
  const [area, setArea] = useState('')
  const [areaTbd, setAreaTbd] = useState(false)
  const [restaurant, setRestaurant] = useState('')
  const [manualAddress, setManualAddress] = useState('')
  const [addressQuery, setAddressQuery] = useState('')
  const [addressResults, setAddressResults] = useState<KakaoPlaceResult[]>([])
  const [showAddressResults, setShowAddressResults] = useState(false)
  const [guestTags, setGuestTags] = useState<string[]>([])
  const [newGuestTag, setNewGuestTag] = useState('')

  // Restaurant selection
  const [restaurantMode, setRestaurantMode] = useState<RestaurantMode>('none')
  const [selectedInfo, setSelectedInfo] = useState<{ name: string; address: string } | null>(null)

  // Kakao search
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<KakaoPlaceResult[]>([])
  const [showResults, setShowResults] = useState(false)
  const placesRef = useRef<KakaoPlaces | null>(null)
  const geocoderRef = useRef<KakaoGeocoder | null>(null)

  // Venues data
  const [venues, setVenues] = useState<GeunnalVenue[]>([])
  const [venueFilter, setVenueFilter] = useState('')

  // Area auto-complete
  const [showAreaSuggestions, setShowAreaSuggestions] = useState(false)

  // Handle back button to close modal
  const closedByButton = useRef(false)
  useEffect(() => {
    if (!open) {
      closedByButton.current = false
      return
    }
    closedByButton.current = false
    window.history.pushState({ modal: 'add-event' }, '')
    const handlePopState = () => {
      if (!closedByButton.current) {
        onClose()
      }
    }
    window.addEventListener('popstate', handlePopState)
    return () => {
      window.removeEventListener('popstate', handlePopState)
      // If closed by button (not back), remove the pushed history entry
      if (closedByButton.current) {
        window.history.back()
      }
    }
  }, [open, onClose])

  // Initialize Kakao Places service
  useEffect(() => {
    if (!open) return
    loadKakaoMapSDK()
      .then(() => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const win = window as any
        if (win.kakao?.maps?.services?.Places) {
          placesRef.current = new win.kakao.maps.services.Places()
        }
        if (win.kakao?.maps?.services?.Geocoder) {
          geocoderRef.current = new win.kakao.maps.services.Geocoder()
        }
      })
      .catch(() => {})
  }, [open])

  // Fetch venues for the "모임장소" tab and area suggestions
  useEffect(() => {
    if (!open) return
    geunnalFetch(`/api/geunnal/venues?pageId=${pageId}`, { token, pageId }, onSessionExpired)
      .then(res => res.ok ? res.json() as Promise<{ venues: GeunnalVenue[] }> : Promise.reject())
      .then(data => setVenues(data.venues || []))
      .catch((err) => { if (!(err instanceof SessionExpiredError)) setVenues([]) })
  }, [open, pageId, token, onSessionExpired])

  // Initialize form when modal opens or editEvent changes
  useEffect(() => {
    if (!open) return
    if (editEvent) {
      setName(editEvent.name)
      setSide(editEvent.side)
      setCardColor(isCardColor(editEvent.card_color) ? editEvent.card_color.toUpperCase() : null)
      setGreeting(editEvent.greeting || '')
      setMealType(editEvent.meal_type)

      // Parse date
      if (editEvent.date === 'TBD' || editEvent.date === '') {
        setDateTbd(true)
        setDate('')
        setTime('')
      } else {
        setDateTbd(false)
        const dateObj = new Date(editEvent.date)
        setDate(dateObj.toISOString().split('T')[0])
        setTime(editEvent.time || '')
      }

      // Parse area
      if (!editEvent.area || editEvent.area === 'TBD') {
        setAreaTbd(true)
        setArea('')
      } else {
        setAreaTbd(false)
        setArea(editEvent.area)
      }

      setRestaurant(editEvent.restaurant || '')
      setManualAddress(editEvent.location || '')

      // Restaurant mode
      if (editEvent.restaurant) {
        setSelectedInfo({ name: editEvent.restaurant, address: editEvent.location || editEvent.area || '' })
        setRestaurantMode('selected')
      } else {
        setSelectedInfo(null)
        setRestaurantMode('none')
      }

      // Load guest names
      if (guests && guests.length > 0) {
        setGuestTags(guests.map(g => g.name))
      } else {
        setGuestTags([])
      }
    } else {
      // Reset form for new event
      setName('')
      setSide('both')
      setCardColor(null)
      setGreeting('')
      setMealType('lunch')
      setDate(initialDate || '')
      setTime('')
      setDateTbd(false)
      setArea('')
      setAreaTbd(false)
      setRestaurant('')
      setManualAddress('')
      setGuestTags([])
      setRestaurantMode('none')
      setSelectedInfo(null)
    }
    setSearchQuery('')
    setSearchResults([])
    setShowResults(false)
    setAddressQuery('')
    setAddressResults([])
    setShowAddressResults(false)
    setVenueFilter('')
    setShowAreaSuggestions(false)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editEvent])

  // Unique venue areas for auto-complete and filter
  const venueAreas = useMemo(() => {
    const areas = new Set(venues.map(v => v.area).filter(Boolean))
    return Array.from(areas)
  }, [venues])

  // Filtered area suggestions
  const areaSuggestions = useMemo(() => {
    if (!area.trim()) return venueAreas
    return venueAreas.filter(a => a.includes(area.trim()))
  }, [area, venueAreas])

  // Filtered venues for venue tab
  const filteredVenues = useMemo(() => {
    if (!venueFilter) return venues
    return venues.filter(v => v.area === venueFilter)
  }, [venues, venueFilter])

  // ── Kakao search ──
  const handleSearch = () => {
    const q = searchQuery.trim()
    if (!q || !placesRef.current) return
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const win = window as any
    placesRef.current.keywordSearch(q, (results: KakaoPlaceResult[], status: string) => {
      if (status === win.kakao.maps.services.Status.OK) {
        setSearchResults(results.slice(0, 5))
        setShowResults(true)
      } else {
        setSearchResults([])
        setShowResults(true)
      }
    })
  }

  const selectKakaoPlace = (place: KakaoPlaceResult) => {
    const placeName = place.place_name
    const placeAddr = place.road_address_name || place.address_name
    setRestaurant(placeName)
    setSelectedInfo({ name: placeName, address: placeAddr })
    // Auto-fill area if empty
    if (!area.trim()) {
      const autoArea = placeAddr.split(' ').slice(1, 3).join(' ')
      setArea(autoArea)
      setAreaTbd(false)
    }
    setRestaurantMode('selected')
    setSearchQuery('')
    setSearchResults([])
    setShowResults(false)
  }

  // ── Venue selection ──
  const selectVenue = (venue: GeunnalVenue) => {
    setRestaurant(venue.name)
    setArea(venue.area)
    setAreaTbd(false)
    setSelectedInfo({ name: venue.name, address: venue.address })
    setRestaurantMode('selected')
  }

  // ── Address search (for manual input) ──
  const handleAddressSearch = () => {
    const q = addressQuery.trim()
    if (!q) return
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const win = window as any

    // Try keyword search first (place names)
    if (placesRef.current) {
      placesRef.current.keywordSearch(q, (results: KakaoPlaceResult[], status: string) => {
        if (status === win.kakao.maps.services.Status.OK && results.length > 0) {
          setAddressResults(results.slice(0, 5))
          setShowAddressResults(true)
        } else {
          // Fallback: try geocoder for raw address strings
          if (geocoderRef.current) {
            geocoderRef.current.addressSearch(q, (geoResults, geoStatus) => {
              if (geoStatus === win.kakao.maps.services.Status.OK && geoResults.length > 0) {
                const converted: KakaoPlaceResult[] = geoResults.map((r, i) => ({
                  id: `geo-${i}`,
                  place_name: r.road_address?.building_name || r.address_name,
                  address_name: r.address_name,
                  road_address_name: r.road_address?.address_name || '',
                  phone: '',
                  x: r.x,
                  y: r.y,
                  category_name: '',
                }))
                setAddressResults(converted)
                setShowAddressResults(true)
              } else {
                setAddressResults([])
                setShowAddressResults(true)
              }
            })
          } else {
            setAddressResults([])
            setShowAddressResults(true)
          }
        }
      })
    } else if (geocoderRef.current) {
      // Places not available, try geocoder directly
      geocoderRef.current.addressSearch(q, (geoResults, geoStatus) => {
        if (geoStatus === win.kakao.maps.services.Status.OK && geoResults.length > 0) {
          const converted: KakaoPlaceResult[] = geoResults.map((r, i) => ({
            id: `geo-${i}`,
            place_name: r.road_address?.building_name || r.address_name,
            address_name: r.address_name,
            road_address_name: r.road_address?.address_name || '',
            phone: '',
            x: r.x,
            y: r.y,
            category_name: '',
          }))
          setAddressResults(converted)
          setShowAddressResults(true)
        } else {
          setAddressResults([])
          setShowAddressResults(true)
        }
      })
    }
  }

  const selectAddress = (place: KakaoPlaceResult) => {
    const addr = place.road_address_name || place.address_name
    setManualAddress(addr)
    if (!restaurant.trim() && place.place_name && !place.place_name.startsWith('geo-')) {
      setRestaurant(place.place_name)
    }
    setAddressQuery('')
    setAddressResults([])
    setShowAddressResults(false)
  }

  // ── Guests ──
  const handleAddGuestTag = () => {
    const trimmed = newGuestTag.trim()
    if (trimmed && !guestTags.includes(trimmed)) {
      setGuestTags([...guestTags, trimmed])
      setNewGuestTag('')
    }
  }

  const handleRemoveGuestTag = (tag: string) => {
    setGuestTags(guestTags.filter(t => t !== tag))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!name.trim()) {
      alert('모임명을 입력해주세요.')
      return
    }

    if (!dateTbd && !date) {
      alert('날짜를 선택하거나 미정을 체크해주세요.')
      return
    }

    setLoading(true)

    try {
      const savedColor = editEvent && isCardColor(editEvent.card_color) ? editEvent.card_color.toUpperCase() : null
      const eventData = {
        page_id: pageId,
        name: name.trim(),
        side,
        meal_type: mealType,
        date: dateTbd ? 'TBD' : new Date(date).toISOString(),
        time: dateTbd ? '' : time,
        area: areaTbd ? '' : area.trim(),
        restaurant: areaTbd ? '' : restaurant.trim(),
        location: restaurantMode === 'manual' ? manualAddress.trim() : (selectedInfo?.address || ''),
        expected_guests: guestTags.length,
        // 테마 컬러 · 인사말 — 바꾼 경우에만 보냄
        ...(cardColor !== savedColor ? { card_color: cardColor } : {}),
        ...(cleanGreeting(greeting) !== cleanGreeting(editEvent?.greeting) ? { greeting: cleanGreeting(greeting) } : {}),
      }

      let eventId = editEvent?.id

      if (editEvent) {
        // Update existing event
        const response = await geunnalFetch(`/api/geunnal/events/${editEvent.id}`, {
          method: 'PUT',
          token, pageId,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(eventData),
        }, onSessionExpired)

        if (!response.ok) {
          throw new Error('모임 수정에 실패했습니다.')
        }
      } else {
        // Create new event
        const response = await geunnalFetch('/api/geunnal/events', {
          method: 'POST',
          token, pageId,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(eventData),
        }, onSessionExpired)

        if (!response.ok) {
          throw new Error('모임 생성에 실패했습니다.')
        }

        const result = (await response.json()) as { event: { id: string } }
        eventId = result.event.id
      }

      // Add new guests
      if (eventId) {
        // Get existing guest names
        const existingGuestNames = guests.map(g => g.name)
        const newGuestNames = guestTags.filter(tag => !existingGuestNames.includes(tag))

        // Add new guests
        for (const guestName of newGuestNames) {
          await geunnalFetch(`/api/geunnal/events/${eventId}/guests`, {
            method: 'POST',
            token, pageId,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: guestName }),
          }, onSessionExpired)
        }

        // Remove guests that were deleted
        const removedGuestNames = existingGuestNames.filter(n => !guestTags.includes(n))
        for (const guestName of removedGuestNames) {
          const guestToRemove = guests.find(g => g.name === guestName)
          if (guestToRemove) {
            await geunnalFetch(`/api/geunnal/events/${eventId}/guests/${guestToRemove.id}`, {
              method: 'DELETE',
              token, pageId,
            }, onSessionExpired)
          }
        }
      }

      onSave()
      closedByButton.current = true
      onClose()
    } catch (error) {
      if (error instanceof SessionExpiredError) return
      console.error('Event save error:', error)
      alert(error instanceof Error ? error.message : '모임 저장 중 오류가 발생했습니다.')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!editEvent) return

    if (!confirm('모임을 삭제하시겠습니까? 모든 게스트와 제출물도 함께 삭제됩니다.')) {
      return
    }

    setDeleting(true)

    try {
      const response = await geunnalFetch(`/api/geunnal/events/${editEvent.id}`, {
        method: 'DELETE',
        token, pageId,
      }, onSessionExpired)

      if (!response.ok) {
        throw new Error('모임 삭제에 실패했습니다.')
      }

      onSave()
      closedByButton.current = true
      onClose()
    } catch (error) {
      if (error instanceof SessionExpiredError) return
      console.error('Event delete error:', error)
      alert(error instanceof Error ? error.message : '모임 삭제 중 오류가 발생했습니다.')
    } finally {
      setDeleting(false)
    }
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 bg-white overflow-y-auto">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-[#E6E6E8]">
        <h2 className="text-[17px] font-semibold text-[#111111]">{editEvent ? '모임 수정' : '새 모임 추가'}</h2>
        <button type="button" onClick={() => { closedByButton.current = true; onClose() }} className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-[#FAFAFA] transition-colors">
          <X size={20} strokeWidth={1.5} className="text-[#3D3D40]" />
        </button>
      </div>

      {/* Form */}
      <div className="px-5 pt-5 pb-28">
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Event Name */}
        <div>
          <label className="block text-sm font-medium text-[#111111] mb-2">
            모임명 <span className="text-[#6A6A70]">*</span>
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="예: 신부 친구들 저녁"
            className="w-full px-4 py-3 bg-white border border-[#E6E6E8] text-[#111111] placeholder:text-[#BEBEC4] focus:outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#111111]/20"
            required
          />
        </div>

        {/* Side Selection */}
        <div>
          <label className="block text-sm font-medium text-[#111111] mb-2">
            구분 <span className="text-[#6A6A70]">*</span>
          </label>
          <div className="flex gap-2">
            {[
              { value: 'groom', label: '신랑' },
              { value: 'bride', label: '신부' },
              { value: 'both', label: '공동' },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setSide(option.value as EventSide)}
                className={`flex-1 py-2.5 text-sm font-medium transition-colors ${
                  side === option.value
                  ? 'bg-[#111111] text-white'
                  : 'bg-[#FAFAFA] text-[#3D3D40] border border-[#E6E6E8]'
                  }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {/* 테마 컬러 — 하객 안내장 색 */}
        <div>
          <label className="block text-sm font-medium text-[#111111] mb-2">테마 컬러</label>
          <div className="flex gap-2">
            {CARD_COLORS.map((c) => {
              const on = (cardColor ?? SIDE_TONE[side]) === c.value
              return (
                <button
                  key={c.value}
                  type="button"
                  aria-label={c.label}
                  aria-pressed={on}
                  onClick={() => setCardColor(c.value)}
                  className="flex-1 h-10 overflow-hidden flex"
                  style={{ outline: on ? '2px solid #111111' : 'none', outlineOffset: 2 }}
                >
                  {/* 감사장 컬러처럼 두 색을 반씩 */}
                  <span className="flex-1" style={{ backgroundColor: c.value }} />
                  <span className="flex-1" style={{ backgroundColor: c.card }} />
                </button>
              )
            })}
          </div>
        </div>

        {/* 인사말 — 하객 안내장 */}
        <div>
          <label className="block text-sm font-medium text-[#111111] mb-2">인사말</label>
          <textarea
            value={greeting}
            onChange={(e) => setGreeting(e.target.value)}
            placeholder={DEFAULT_GREETING}
            maxLength={GREETING_MAX}
            rows={3}
            className="w-full px-4 py-3 border border-[#E6E6E8] text-sm text-[#111111] leading-[1.7] placeholder:text-[#BEBEC4] focus:outline-none focus:border-[#111111] resize-none"
          />
        </div>

        {/* 하객 초대장 미리보기 — 저장 전 값 그대로 */}
        <div>
          <label className="block text-sm font-medium text-[#111111] mb-2">미리보기</label>
          <SharePreview
            theme={cardTheme(cardColor, side)}
            groomName={groomName}
            brideName={brideName}
            greeting={cleanGreeting(greeting) || DEFAULT_GREETING}
            eventName={name.trim()}
            date={dateTbd ? '' : date}
            time={dateTbd ? '' : time}
            place={areaTbd ? '' : ([area.trim(), restaurant.trim()].filter(Boolean).join(' ') || selectedInfo?.name || '')}  // 하객 초대장과 같게: 지역 + 식당
            address={restaurantMode === 'manual' ? manualAddress.trim() : (selectedInfo?.address || '')}
          />
        </div>

        {/* Meal Type Selection */}
        <div>
          <label className="block text-sm font-medium text-[#111111] mb-2">
            식사 종류 <span className="text-[#6A6A70]">*</span>
          </label>
          <div className="flex gap-2">
            {[
              { value: 'lunch', label: '점심' },
              { value: 'dinner', label: '저녁' },
              { value: 'other', label: '기타' },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setMealType(option.value as MealType)}
                className={`flex-1 py-2.5 text-sm font-medium transition-colors ${
                  mealType === option.value
                  ? 'bg-[#111111] text-white'
                  : 'bg-[#FAFAFA] text-[#3D3D40] border border-[#E6E6E8]'
                  }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {/* Date & Time */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-[#111111]">
              날짜 및 시간
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={dateTbd}
                onChange={(e) => setDateTbd(e.target.checked)}
                className="w-4 h-4 rounded border-[#E6E6E8] text-[#111111] focus:ring-[#111111]"
              />
              <span className="text-sm text-[#3D3D40]">미정</span>
            </label>
          </div>

          {!dateTbd ? (
            <div className="grid grid-cols-[3fr_2fr] gap-2">
              <div className="relative">
                <Calendar className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A8A90]" />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full pl-8 pr-2 py-3 bg-white border border-[#E6E6E8] text-[14px] text-[#111111] focus:outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#111111]/20"
                />
              </div>
              <div className="relative">
                <Clock className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A8A90]" />
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full pl-8 pr-2 py-3 bg-white border border-[#E6E6E8] text-[14px] text-[#111111] focus:outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#111111]/20"
                />
              </div>
            </div>
          ) : (
            <p className="text-[13px] text-[#8A8A90] bg-[#FAFAFA] px-3 py-2.5 border border-[#E6E6E8]">
              날짜가 정해지지 않은 모임입니다
            </p>
          )}
        </div>

        {/* Area */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-[#111111]">
              지역
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={areaTbd}
                onChange={(e) => {
                  setAreaTbd(e.target.checked)
                  if (e.target.checked) {
                    setArea('')
                    setRestaurant('')
                    setRestaurantMode('none')
                    setSelectedInfo(null)
                  }
                }}
                className="w-4 h-4 rounded border-[#E6E6E8] text-[#111111] focus:ring-[#111111]"
              />
              <span className="text-sm text-[#3D3D40]">미정</span>
            </label>
          </div>

          {!areaTbd ? (
            <div className="relative">
              <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#8A8A90] z-10" />
              <input
                type="text"
                value={area}
                onChange={(e) => {
                  setArea(e.target.value)
                  setShowAreaSuggestions(true)
                }}
                onFocus={() => setShowAreaSuggestions(true)}
                onBlur={() => {
                  // Delay to allow click on suggestion
                  setTimeout(() => setShowAreaSuggestions(false), 200)
                }}
                placeholder="예: 강남구, 홍대"
                className="w-full pl-10 pr-4 py-3 bg-white border border-[#E6E6E8] text-[#111111] placeholder:text-[#BEBEC4] focus:outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#111111]/20"
              />
              {/* Area suggestions from venues */}
              {showAreaSuggestions && areaSuggestions.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-[#E6E6E8] z-20 max-h-[150px] overflow-y-auto">
                  {areaSuggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setArea(suggestion)
                        setShowAreaSuggestions(false)
                      }}
                      className="w-full text-left px-4 py-2.5 text-[14px] text-[#111111] hover:bg-[#FAFAFA] transition-colors border-b border-[#E6E6E8] last:border-b-0"
                    >
                      <MapPin className="inline w-3.5 h-3.5 text-[#8A8A90] mr-1.5" />
                      {suggestion}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="text-[13px] text-[#8A8A90] bg-[#FAFAFA] px-3 py-2.5 border border-[#E6E6E8]">
              지역이 정해지지 않은 모임입니다
            </p>
          )}
        </div>

        {/* Restaurant Selection */}
        {!areaTbd && (
          <div>
            <label className="block text-sm font-medium text-[#111111] mb-2">
              {mealType === 'other' ? '장소 선택' : '식당 선택'}
            </label>

            {/* Selected state */}
            {restaurantMode === 'selected' && selectedInfo && (
              <div className="flex items-center gap-2 p-3 bg-[#F3F3F4]/50 border border-[#111111]/30">
                <div className="flex-1 min-w-0">
                  <p className="text-[14px] font-medium text-[#111111] truncate">{selectedInfo.name}</p>
                  <p className="text-[12px] text-[#8A8A90] truncate">{selectedInfo.address}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRestaurantMode('none')
                    setRestaurant('')
                    setSelectedInfo(null)
                  }}
                  className="shrink-0 px-2.5 py-1 text-[11px] font-medium text-[#111111] border border-[#111111]/40 hover:bg-[#F3F3F4] transition-colors"
                >
                  변경
                </button>
              </div>
            )}

            {/* Mode selector (when not selected) */}
            {restaurantMode !== 'selected' && (
              <>
                {/* Tab buttons */}
                <div className="flex gap-1.5 mb-2">
                  <button
                    type="button"
                    onClick={() => setRestaurantMode(m => m === 'kakao' ? 'none' : 'kakao')}
                    className={`flex items-center gap-1 px-3 py-1.5 text-[12px] font-medium transition-colors border ${
                      restaurantMode === 'kakao'
                      ? 'border-[#111111] bg-[#F3F3F4] text-[#111111]'
                      : 'border-[#E6E6E8] bg-white text-[#8A8A90]'
                      }`}
                  >
                    식당검색
                  </button>
                  <button
                    type="button"
                    onClick={() => setRestaurantMode(m => m === 'venue' ? 'none' : 'venue')}
                    className={`flex items-center gap-1 px-3 py-1.5 text-[12px] font-medium transition-colors border ${
                      restaurantMode === 'venue'
                      ? 'border-[#111111] bg-[#F3F3F4] text-[#111111]'
                      : 'border-[#E6E6E8] bg-white text-[#8A8A90]'
                      }`}
                  >
                    모임장소
                  </button>
                  <button
                    type="button"
                    onClick={() => setRestaurantMode(m => m === 'manual' ? 'none' : 'manual')}
                    className={`flex items-center gap-1 px-3 py-1.5 text-[12px] font-medium transition-colors border ${
                      restaurantMode === 'manual'
                      ? 'border-[#111111] bg-[#F3F3F4] text-[#111111]'
                      : 'border-[#E6E6E8] bg-white text-[#8A8A90]'
                      }`}
                  >
                    <Pencil size={12} strokeWidth={1.5} />
                    직접 입력
                  </button>
                </div>

                {/* Kakao search panel */}
                {restaurantMode === 'kakao' && (
                  <div className="flex flex-col gap-1.5">
                    <div className="relative">
                      <input
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            handleSearch()
                          }
                        }}
                        placeholder="식당이름 또는 주소 검색"
                        className="w-full px-4 pr-10 py-3 bg-white border border-[#E6E6E8] text-[#111111] placeholder:text-[#BEBEC4] focus:outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#111111]/20"
                      />
                      <button
                        type="button"
                        onClick={handleSearch}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#8A8A90] hover:text-[#111111] transition-colors"
                      >
                        <Search size={18} strokeWidth={1.5} />
                      </button>
                    </div>

                    {showResults && (
                      <div className="border border-[#E6E6E8] bg-white overflow-hidden max-h-[200px] overflow-y-auto">
                        {searchResults.length === 0 ? (
                          <div className="px-4 py-3 text-[13px] text-[#8A8A90]">검색 결과가 없습니다</div>
                        ) : (
                          searchResults.map(place => (
                            <button
                              key={place.id}
                              type="button"
                              onClick={() => selectKakaoPlace(place)}
                              className="w-full text-left px-4 py-2.5 hover:bg-[#FAFAFA] transition-colors border-b border-[#E6E6E8] last:border-b-0"
                            >
                              <div className="text-[14px] font-medium text-[#111111]">{place.place_name}</div>
                              <div className="text-[12px] text-[#8A8A90] mt-0.5">{place.road_address_name || place.address_name}</div>
                              {place.phone && (
                                <div className="text-[11px] text-[#BEBEC4] mt-0.5">{place.phone}</div>
                              )}
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Venue selection panel */}
                {restaurantMode === 'venue' && (
                  <div className="flex flex-col gap-1.5">
                    {/* Location filter pills */}
                    {venueAreas.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        <button
                          type="button"
                          onClick={() => setVenueFilter('')}
                          className={`px-2.5 py-1 text-[11px] font-medium transition-colors border ${
                            venueFilter === ''
                            ? 'border-[#111111] bg-[#F3F3F4] text-[#111111]'
                            : 'border-[#E6E6E8] bg-white text-[#8A8A90]'
                            }`}
                        >
                          전체
                        </button>
                        {venueAreas.map(areaTab => (
                          <button
                            key={areaTab}
                            type="button"
                            onClick={() => setVenueFilter(areaTab)}
                            className={`px-2.5 py-1 text-[11px] font-medium transition-colors border ${
                              venueFilter === areaTab
                              ? 'border-[#111111] bg-[#F3F3F4] text-[#111111]'
                              : 'border-[#E6E6E8] bg-white text-[#8A8A90]'
                              }`}
                          >
                            {areaTab}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Venue list */}
                    <div className="border border-[#E6E6E8] bg-white overflow-hidden max-h-[200px] overflow-y-auto">
                      {filteredVenues.length === 0 ? (
                        <div className="px-4 py-3 text-[13px] text-[#8A8A90]">등록된 장소가 없습니다</div>
                      ) : (
                        filteredVenues.map(venue => (
                          <button
                            key={venue.id}
                            type="button"
                            onClick={() => selectVenue(venue)}
                            className="w-full text-left px-4 py-2.5 hover:bg-[#FAFAFA] transition-colors border-b border-[#E6E6E8] last:border-b-0"
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-medium px-1.5 py-0.5 bg-[#F3F3F4] text-[#111111] shrink-0">
                                {venue.area}
                              </span>
                              <span className="text-[14px] font-medium text-[#111111] truncate">{venue.name}</span>
                            </div>
                            <div className="text-[12px] text-[#8A8A90] mt-0.5 truncate">{venue.address}</div>
                            {venue.price_range && (
                              <div className="text-[11px] text-[#BEBEC4] mt-0.5">{venue.price_range}</div>
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* Manual input */}
                {restaurantMode === 'manual' && (
                  <div className="flex flex-col gap-2">
                    <input
                      type="text"
                      value={restaurant}
                      onChange={(e) => setRestaurant(e.target.value)}
                      placeholder={mealType === 'other' ? '예: OO카페, OO공원' : '예: 모던한정식'}
                      className="w-full px-4 py-3 bg-white border border-[#E6E6E8] text-[#111111] placeholder:text-[#BEBEC4] focus:outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#111111]/20"
                    />
                    {/* Address search via Kakao */}
                    <div className="flex flex-col gap-1.5">
                      <div className="relative">
                        <input
                          value={addressQuery}
                          onChange={e => setAddressQuery(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              handleAddressSearch()
                            }
                          }}
                          placeholder="주소 검색 (장소명 또는 주소)"
                          className="w-full px-4 pr-10 py-3 bg-white border border-[#E6E6E8] text-[#111111] placeholder:text-[#BEBEC4] focus:outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#111111]/20"
                        />
                        <button
                          type="button"
                          onClick={handleAddressSearch}
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#8A8A90] hover:text-[#111111] transition-colors"
                        >
                          <Search size={18} strokeWidth={1.5} />
                        </button>
                      </div>
                      {showAddressResults && (
                        <div className="border border-[#E6E6E8] bg-white overflow-hidden max-h-[200px] overflow-y-auto">
                          {addressResults.length === 0 ? (
                            <div className="px-4 py-3 text-[13px] text-[#8A8A90]">검색 결과가 없습니다</div>
                          ) : (
                            addressResults.map(place => (
                              <button
                                key={place.id}
                                type="button"
                                onClick={() => selectAddress(place)}
                                className="w-full text-left px-4 py-2.5 hover:bg-[#FAFAFA] transition-colors border-b border-[#E6E6E8] last:border-b-0"
                              >
                                <div className="text-[14px] font-medium text-[#111111]">{place.place_name}</div>
                                <div className="text-[12px] text-[#8A8A90] mt-0.5">{place.road_address_name || place.address_name}</div>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                      {manualAddress && (
                        <div className="flex items-center gap-2 px-3 py-2 bg-[#F3F3F4]/50">
                          <MapPin size={14} className="text-[#111111] shrink-0" />
                          <span className="text-[13px] text-[#111111] flex-1 truncate">{manualAddress}</span>
                          <button type="button" onClick={() => setManualAddress('')} className="text-[#8A8A90] hover:text-[#6A6A70]">
                            <X size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Guest Tags */}
        <div>
          <label className="block text-sm font-medium text-[#111111] mb-2">
            초대 게스트
          </label>
          <div className="flex gap-2 mb-2">
            <div className="relative flex-1">
              <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#8A8A90]" />
              <input
                type="text"
                value={newGuestTag}
                onChange={(e) => setNewGuestTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAddGuestTag()
                  }
                }}
                placeholder="게스트 이름"
                className="w-full pl-10 pr-4 py-3 bg-white border border-[#E6E6E8] text-[#111111] placeholder:text-[#BEBEC4] focus:outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#111111]/20"
              />
            </div>
            <button
              type="button"
              onClick={handleAddGuestTag}
              className="px-4 py-3 bg-[#111111] text-white font-medium hover:bg-[#111111] transition-colors"
            >
              추가
            </button>
          </div>

          {guestTags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {guestTags.map((tag) => (
                <GeunnalBadge key={tag} variant="lavender" className="flex items-center gap-1">
                  {tag}
                  <button
                    type="button"
                    onClick={() => handleRemoveGuestTag(tag)}
                    className="ml-1 hover:text-[#111111]"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </GeunnalBadge>
              ))}
            </div>
          )}
          <p className="text-xs text-[#8A8A90] mt-2">
            총 {guestTags.length}명
          </p>
        </div>

        {/* Buttons */}
        <div className="flex gap-3 pt-4">
          {editEvent && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="px-4 py-3 bg-[#F3F3F4] text-[#6A6A70] font-medium hover:bg-[#EBEBED] transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              {deleting ? '삭제 중...' : '삭제'}
            </button>
          )}
          <button
            type="button"
            onClick={() => { closedByButton.current = true; onClose() }}
            className="flex-1 px-4 py-3 bg-[#FAFAFA] text-[#3D3D40] font-medium hover:bg-[#F3F3F4] transition-colors"
          >
            취소
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex-1 px-4 py-3 bg-[#111111] text-white font-medium hover:bg-[#111111] transition-colors disabled:opacity-50"
          >
            {loading ? '저장 중...' : editEvent ? '수정' : '생성'}
          </button>
        </div>
      </form>
      </div>
    </div>
  )
}
