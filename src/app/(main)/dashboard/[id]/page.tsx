'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

type RSVPData = {
  id: string
  guest_name: string
  guest_phone: string | null
  attendance: 'attending' | 'not_attending' | 'pending'
  guest_count: number
  message: string | null
  side: 'groom' | 'bride' | null
  side_detail: 'self' | 'father' | 'mother' | null
  meal_attendance: 'yes' | 'no' | null
  shuttle_bus: 'yes' | 'no' | null
  after_party: 'yes' | 'no' | null
  created_at: string
}

type Summary = {
  total: number
  attending: number
  notAttending: number
  pending: number
  totalGuests: number
  groomSide: number
  brideSide: number
  groomSideGuests: number
  brideSideGuests: number
  mealYes: number
  mealNo: number
  shuttleYes: number
  shuttleNo: number
  afterPartyYes: number
  afterPartyNo: number
}

type GuestbookMessage = {
  id: string
  guest_name: string
  message: string
  question: string | null
  created_at: string
}

const COLORS = ['#1F1C19', '#B9AFA9', '#E4DDD8']
// 내 청첩장 · 관리 창과 같은 톤
const D = { ink: '#1F1C19', ink2: '#5E5751', ink3: '#9A908C', line: 'rgba(31,28,25,.11)' }
// 신랑 · 신부 색 — 신랑 Serenity(PANTONE 15-3919) · 신부 Rose Quartz(PANTONE 13-1520)
const SIDE = { groom: '#92A8D1', bride: '#F7CAC9' } as const
const D_FONT = "'Inter', 'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif"

export default function DashboardPage() {
  const params = useParams()
  const invitationId = params.id as string

  const [responses, setResponses] = useState<RSVPData[]>([])
  const [summary, setSummary] = useState<Summary>({
    total: 0,
    attending: 0,
    notAttending: 0,
    pending: 0,
    totalGuests: 0,
    groomSide: 0,
    brideSide: 0,
    groomSideGuests: 0,
    brideSideGuests: 0,
    mealYes: 0,
    mealNo: 0,
    shuttleYes: 0,
    shuttleNo: 0,
    afterPartyYes: 0,
    afterPartyNo: 0,
  })
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [filterStatus, setFilterStatus] = useState<string | null>(null)
  const [filterSides, setFilterSides] = useState<Set<string>>(new Set())
  const [filterMeal, setFilterMeal] = useState<string | null>(null)
  const [filterShuttle, setFilterShuttle] = useState<string | null>(null)
  const [filterAfterParty, setFilterAfterParty] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [deletingRsvpId, setDeletingRsvpId] = useState<string | null>(null)
  const [editingRsvp, setEditingRsvp] = useState<RSVPData | null>(null)
  const [editForm, setEditForm] = useState({
    guestName: '',
    guestPhone: '',
    side: '' as '' | 'groom' | 'bride',
    sideDetail: '' as '' | 'self' | 'father' | 'mother',
    attendance: '' as '' | 'attending' | 'not_attending' | 'pending',
    mealAttendance: '' as '' | 'yes' | 'no',
    shuttleBus: '' as '' | 'yes' | 'no',
    afterParty: '' as '' | 'yes' | 'no',
    guestCount: 1,
    message: '',
  })
  const [isEditSaving, setIsEditSaving] = useState(false)
  const [editToast, setEditToast] = useState(false)
  const itemsPerPage = 10

  // 방명록 상태
  const [guestbookMessages, setGuestbookMessages] = useState<GuestbookMessage[]>([])
  const [guestbookSearchQuery, setGuestbookSearchQuery] = useState('')
  const [guestbookPage, setGuestbookPage] = useState(1)
  const [deletingMessageId, setDeletingMessageId] = useState<string | null>(null)
  const [templateId, setTemplateId] = useState<string | null>(null)
  const [visitors, setVisitors] = useState<{ total: number; today: number } | null>(null)

  useEffect(() => {
    fetchRSVPData()
    fetchGuestbookData()
    fetchTemplateId()
    // 방문자 수 — 같은 사람은 하루 한 번만 셈
    fetch(`/api/invitations/${invitationId}/visitors`, { cache: 'no-store' })
      .then((r) => (r.ok ? (r.json() as Promise<{ total?: number; today?: number }>) : null))
      .then((d) => { if (d) setVisitors({ total: d.total || 0, today: d.today || 0 }) })
      .catch(() => {})
  }, [invitationId])

  const fetchTemplateId = async () => {
    try {
      const response = await fetch(`/api/invitations/${invitationId}`)
      const result = await response.json() as Record<string, unknown>
      const data = (result.invitation || result) as Record<string, unknown>
      if (data?.template_id) {
        setTemplateId(data.template_id as string)
      }
    } catch { /* ignore */ }
  }

  const fetchRSVPData = async () => {
    try {
      const response = await fetch(`/api/rsvp?invitationId=${invitationId}`)
      const data: { data?: RSVPData[]; summary?: Summary } = await response.json()
      setResponses(data.data || [])
      setSummary(data.summary || {
        total: 0,
        attending: 0,
        notAttending: 0,
        pending: 0,
        totalGuests: 0,
        groomSide: 0,
        brideSide: 0,
        groomSideGuests: 0,
        brideSideGuests: 0,
        mealYes: 0,
        mealNo: 0,
        shuttleYes: 0,
        shuttleNo: 0,
        afterPartyYes: 0,
        afterPartyNo: 0,
      })
    } catch (error) {
      console.error('Failed to fetch RSVP data:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const chartData = [
    { name: '참석', value: summary.attending, color: COLORS[0] },
    { name: '불참', value: summary.notAttending, color: COLORS[1] },
    { name: '미정', value: summary.pending, color: COLORS[2] },
  ].filter(item => item.value > 0)

  // Filter helpers
  const hasActiveFilters = filterStatus !== null || filterSides.size > 0 || filterMeal !== null || filterShuttle !== null || filterAfterParty !== null
  const resetFilters = () => {
    setFilterStatus(null)
    setFilterSides(new Set())
    setFilterMeal(null)
    setFilterShuttle(null)
    setFilterAfterParty(null)
    setCurrentPage(1)
  }
  const toggleSideFilter = (value: string) => {
    setFilterSides(prev => {
      const next = new Set(prev)
      if (next.has(value)) next.delete(value)
      else next.add(value)
      return next
    })
    setCurrentPage(1)
  }

  const getSideFilterKey = (side: string | null, sideDetail: string | null): string => {
    if (!side) return 'none'
    if (sideDetail) return `${side}_${sideDetail}`
    return side
  }

  const getSideFilterLabel = (key: string): string => {
    switch (key) {
      case 'groom': return '신랑측'
      case 'bride': return '신부측'
      case 'groom_self': return '신랑'
      case 'groom_father': return '신랑 아버지'
      case 'groom_mother': return '신랑 어머니'
      case 'bride_self': return '신부'
      case 'bride_father': return '신부 아버지'
      case 'bride_mother': return '신부 어머니'
      case 'none': return '미지정'
      default: return key
    }
  }

  // 소속 칩도 색 구분 없이 같은 톤 (선택 표시는 .dd-chip[data-active])
  const getSideFilterColor = (): string => 'dd-chip-on'

  // Counts for chip badges
  const counts = {
    attending: summary.attending,
    not_attending: summary.notAttending,
    pending: summary.pending,
    groom: summary.groomSide,
    bride: summary.brideSide,
    noSide: summary.total - summary.groomSide - summary.brideSide,
    mealYes: summary.mealYes,
    mealNo: summary.mealNo,
    shuttleYes: summary.shuttleYes,
    shuttleNo: summary.shuttleNo,
    afterPartyYes: summary.afterPartyYes,
    afterPartyNo: summary.afterPartyNo,
  }

  // Side filter counts (computed from responses for side_detail support)
  const sideFilterCounts: Record<string, number> = {}
  responses.forEach(r => {
    const key = getSideFilterKey(r.side, r.side_detail)
    sideFilterCounts[key] = (sideFilterCounts[key] || 0) + 1
  })
  const sideFilterOrder = ['groom', 'groom_self', 'groom_father', 'groom_mother', 'bride', 'bride_self', 'bride_father', 'bride_mother', 'none']

  const filteredResponses = responses.filter((r) => {
    if (filterStatus !== null && r.attendance !== filterStatus) return false
    if (filterSides.size > 0) {
      const sideKey = getSideFilterKey(r.side, r.side_detail)
      if (!filterSides.has(sideKey)) return false
    }
    if (filterMeal !== null && r.meal_attendance !== filterMeal) return false
    if (filterShuttle !== null && r.shuttle_bus !== filterShuttle) return false
    if (filterAfterParty !== null && r.after_party !== filterAfterParty) return false
    if (searchQuery && !r.guest_name.toLowerCase().includes(searchQuery.toLowerCase())) return false
    return true
  })

  const totalPages = Math.ceil(filteredResponses.length / itemsPerPage)
  const paginatedResponses = filteredResponses.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  )

  const fetchGuestbookData = async () => {
    try {
      const response = await fetch(`/api/guestbook?invitationId=${invitationId}`)
      const data: { data?: GuestbookMessage[] } = await response.json()
      setGuestbookMessages(data.data || [])
    } catch (error) {
      console.error('Failed to fetch guestbook data:', error)
    }
  }

  const handleExportCSV = () => {
    window.open(`/api/rsvp/export?invitationId=${invitationId}`, '_blank')
  }

  const handleDeleteRsvp = async (rsvpId: string) => {
    setDeletingRsvpId(null)
    try {
      const response = await fetch(`/api/rsvp?id=${rsvpId}&invitationId=${invitationId}`, {
        method: 'DELETE',
      })
      if (response.ok) {
        fetchRSVPData()
      } else {
        alert('삭제에 실패했습니다.')
      }
    } catch (error) {
      console.error('Failed to delete RSVP:', error)
      alert('삭제에 실패했습니다.')
    }
  }

  const handleEditClick = (r: RSVPData) => {
    setEditingRsvp(r)
    setEditForm({
      guestName: r.guest_name,
      guestPhone: r.guest_phone || '',
      side: r.side || '',
      sideDetail: r.side_detail || '',
      attendance: r.attendance,
      mealAttendance: r.meal_attendance || '',
      shuttleBus: r.shuttle_bus || '',
      afterParty: r.after_party || '',
      guestCount: r.guest_count,
      message: r.message || '',
    })
  }

  const handleEditSave = async () => {
    if (!editingRsvp || !editForm.guestName.trim() || !editForm.attendance) return
    setIsEditSaving(true)
    try {
      const res = await fetch('/api/rsvp', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingRsvp.id,
          invitationId,
          guestName: editForm.guestName.trim(),
          guestPhone: editForm.guestPhone || undefined,
          attendance: editForm.attendance,
          guestCount: editForm.guestCount,
          message: editForm.message || undefined,
          side: editForm.side || undefined,
          sideDetail: editForm.sideDetail || undefined,
          mealAttendance: editForm.attendance === 'attending' ? (editForm.mealAttendance || undefined) : undefined,
          shuttleBus: editForm.attendance === 'attending' ? (editForm.shuttleBus || undefined) : undefined,
          afterParty: editForm.attendance === 'attending' ? (editForm.afterParty || undefined) : undefined,
        }),
      })
      if (res.ok) {
        setEditingRsvp(null)
        setEditToast(true)
        setTimeout(() => setEditToast(false), 2500)
        fetchRSVPData()
      } else {
        const data: { error?: string } = await res.json()
        alert(data.error || '수정에 실패했습니다.')
      }
    } catch {
      alert('수정에 실패했습니다.')
    } finally {
      setIsEditSaving(false)
    }
  }

  const handleEditSideChange = (newSide: '' | 'groom' | 'bride') => {
    setEditForm(prev => ({
      ...prev,
      side: prev.side === newSide ? '' : newSide,
      sideDetail: prev.side === newSide ? prev.sideDetail : '',
    }))
  }

  const handleExportGuestbookCSV = () => {
    window.open(`/api/guestbook/export?invitationId=${invitationId}`, '_blank')
  }

  const handleDeleteGuestbookMessage = async (messageId: string) => {
    if (!confirm('이 방명록 메시지를 삭제하시겠습니까?')) return

    setDeletingMessageId(messageId)
    try {
      const response = await fetch(`/api/guestbook?messageId=${messageId}&invitationId=${invitationId}`, {
        method: 'DELETE',
      })

      if (response.ok) {
        setGuestbookMessages((prev) => prev.filter((msg) => msg.id !== messageId))
      } else {
        alert('삭제에 실패했습니다.')
      }
    } catch (error) {
      console.error('Failed to delete guestbook message:', error)
      alert('삭제에 실패했습니다.')
    } finally {
      setDeletingMessageId(null)
    }
  }

  // 방명록 필터링 및 페이지네이션
  const filteredGuestbookMessages = guestbookMessages.filter((msg) =>
    guestbookSearchQuery ? msg.guest_name.toLowerCase().includes(guestbookSearchQuery.toLowerCase()) : true
  )
  const guestbookTotalPages = Math.ceil(filteredGuestbookMessages.length / itemsPerPage)
  const paginatedGuestbookMessages = filteredGuestbookMessages.slice(
    (guestbookPage - 1) * itemsPerPage,
    guestbookPage * itemsPerPage
  )

  const getAttendanceLabel = (attendance: string) => {
    switch (attendance) {
      case 'attending': return '참석'
      case 'not_attending': return '불참'
      case 'pending': return '미정'
      default: return attendance
    }
  }

  const getSideDetailLabel = (sideDetail: string | null) => {
    switch (sideDetail) {
      case 'self': return ''
      case 'father': return '아버지'
      case 'mother': return '어머니'
      default: return ''
    }
  }

  const getSideWithDetail = (side: string | null, sideDetail: string | null) => {
    const sideLabel = side === 'groom' ? '신랑측' : side === 'bride' ? '신부측' : ''
    const detailLabel = getSideDetailLabel(sideDetail)
    if (sideLabel && detailLabel) return `${sideLabel} (${detailLabel})`
    return sideLabel
  }

  const getAttendanceColor = (attendance: string) => {
    switch (attendance) {
      case 'attending': return 'dd-tag dd-tag-ink'
      case 'not_attending': return 'dd-tag'
      case 'pending': return 'dd-tag dd-tag-dash'
      default: return 'dd-tag'
    }
  }

  // FilterChip inline component
  const FilterChip = ({ label, count, isActive, activeClass, onClick }: {
    label: string; count: number; isActive: boolean; activeClass: string; onClick: () => void
  }) => (
    <button
      type="button"
      onClick={onClick}
      data-active={isActive ? '' : undefined}
      data-tone={activeClass ? 'on' : undefined}
      className="dd-chip inline-flex items-center gap-1 px-0.5 py-1 text-[12.5px] transition-colors"
    >
      {label}
      <span className="tabular-nums">{count}</span>
    </button>
  )

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-12 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-rose-200 border-t-rose-600" />
      </div>
    )
  }

  return (
    <div className="container mx-auto px-4 py-6 md:py-8 max-w-5xl" style={{ fontFamily: D_FONT, letterSpacing: '-0.015em', lineHeight: 1.4 }}>
      <style>{`
        .dd-card { border: 0; border-top: 1px solid ${D.line}; border-radius: 0; box-shadow: none; background: transparent; }
        .dd-flat { border-top: 0; }
        .dd-card > div:first-child { padding-left: 0; padding-right: 0; }
        .dd-card [data-slot=card-content], .dd-card > div:last-child { padding-left: 0; padding-right: 0; }
        .dd-chip { color: ${D.ink3}; border-bottom: 1.5px solid transparent; }
        .dd-chip[data-active] { color: ${D.ink}; font-weight: 600; border-bottom-color: ${D.ink}; }
        .dd-tag { display: inline-flex; align-items: center; padding: 1px 7px; border-radius: 999px; font-size: 11px; color: ${D.ink2}; border: 1px solid ${D.line}; background: transparent; }
        .dd-tag-ink { color: #FFF9F8; background: ${D.ink}; border-color: ${D.ink}; }
        .dd-tag-dash { border-style: dashed; color: ${D.ink3}; }
        .dd-groom { background: ${SIDE.groom}40; border-color: transparent; color: ${D.ink}; }
        .dd-bride { background: ${SIDE.bride}99; border-color: transparent; color: ${D.ink}; }
      `}</style>
      {/* 머리 */}
      <div className="mb-7 md:mb-9" style={{ fontFamily: D_FONT }}>
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-medium tracking-[.14em] mb-1.5" style={{ color: D.ink3 }}>방문 통계 · 참석 여부 · 방명록</p>
            <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-[-.025em]" style={{ color: D.ink }}>청첩장 현황</h1>
          </div>
          <div className="flex items-center gap-4 text-[12.5px] shrink-0">
            <Link href={
              templateId === 'narrative-parents' || templateId === 'parents'
                ? `/editor/parents?id=${invitationId}`
                : templateId === 'narrative-exhibit' || templateId === 'exhibit'
                ? `/editor/feed?id=${invitationId}`
                : templateId === 'narrative-thankyou'
                ? `/editor/thank-you?id=${invitationId}`
                : templateId === 'narrative-the-simple'
                ? `/editor/the-simple?id=${invitationId}`
                : templateId === 'narrative-phone'
                ? `/editor/phone?id=${invitationId}`
                : templateId === 'narrative-essay'
                ? `/editor/essay?id=${invitationId}`
                : templateId === 'narrative-magazine' || templateId === 'narrative-film' || templateId === 'narrative-record'
                ? `/editor/feed?id=${invitationId}`
                : `/editor?id=${invitationId}`
            } className="underline underline-offset-2" style={{ color: D.ink2 }}>에디터로</Link>
            <button type="button" onClick={handleExportCSV} className="underline underline-offset-2" style={{ color: D.ink2 }}>CSV 받기</button>
          </div>
        </div>
      </div>

      {/* 숫자 */}
      <section className="mb-7 md:mb-9" style={{ fontFamily: D_FONT }}>
        <div className="flex items-baseline gap-2 pb-4" style={{ borderBottom: `1px solid ${D.line}` }}>
          <span className="text-[12.5px]" style={{ color: D.ink2 }}>조회수</span>
          <span className="text-[28px] font-semibold tabular-nums tracking-[-.03em] leading-none ml-auto" style={{ color: D.ink }}>{visitors ? visitors.total : '–'}</span>
          <span className="text-[12.5px]" style={{ color: D.ink2 }}>회</span>
          <span className="text-[12px] tabular-nums pl-2.5 ml-0.5" style={{ color: D.ink3, borderLeft: `1px solid ${D.line}` }}>오늘 {visitors ? visitors.today : '–'}</span>
        </div>
        <div className="grid grid-cols-4 py-4" style={{ borderBottom: `1px solid ${D.line}` }}>
          {([
            ['참석', summary.attending, '건'],
            ['불참', summary.notAttending, '건'],
            ['미정', summary.pending, '건'],
            ['예상 인원', summary.totalGuests, '명'],
          ] as const).map(([label, n, unit], i) => (
            <div key={label} style={{ paddingLeft: i ? 14 : 0, borderLeft: i ? `1px solid ${D.line}` : 'none' }}>
              <p className="text-[11.5px] mb-1" style={{ color: D.ink3 }}>{label}</p>
              <p className="text-[22px] sm:text-[26px] font-semibold tabular-nums tracking-[-.03em] leading-none" style={{ color: D.ink }}>
                {n}<span className="text-[12px] font-normal ml-0.5" style={{ color: D.ink2 }}>{unit}</span>
              </p>
            </div>
          ))}
        </div>
        {/* 신랑측 · 신부측 — 숫자 + 짧은 막대 */}
        <div className="grid grid-cols-2 gap-6 py-4" style={{ borderBottom: `1px solid ${D.line}` }}>
          {([
            ['신랑측', summary.groomSideGuests, summary.groomSide, SIDE.groom],
            ['신부측', summary.brideSideGuests, summary.brideSide, SIDE.bride],
          ] as const).map(([label, guests, count, color]) => {
            const max = Math.max(1, summary.groomSideGuests, summary.brideSideGuests)
            return (
              <div key={label}>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[12.5px]" style={{ color: D.ink2 }}>{label}</span>
                  <span className="text-[17px] font-semibold tabular-nums ml-auto" style={{ color: D.ink }}>{guests}<span className="text-[11.5px] font-normal ml-0.5" style={{ color: D.ink2 }}>명</span></span>
                  <span className="text-[11.5px] tabular-nums" style={{ color: D.ink3 }}>· 응답 {count}</span>
                </div>
                <div className="h-[6px] mt-2 rounded-full" style={{ background: 'rgba(31,28,25,.06)' }}>
                  <div className="h-full rounded-full" style={{ width: `${(guests / max) * 100}%`, background: color }} />
                </div>
              </div>
            )
          })}
        </div>
        {/* 식사 · 버스 · 애프터파티 — 응답이 있을 때만 */}
        {(summary.mealYes + summary.mealNo + summary.shuttleYes + summary.shuttleNo + summary.afterPartyYes + summary.afterPartyNo) > 0 && (
          <div className="flex flex-wrap gap-x-6 gap-y-2 py-3.5 text-[12.5px]" style={{ borderBottom: `1px solid ${D.line}`, color: D.ink2 }}>
            {(summary.mealYes + summary.mealNo) > 0 && <span>식사 <b className="font-semibold tabular-nums" style={{ color: D.ink }}>{summary.mealYes}</b>명 <span style={{ color: D.ink3 }}>· 안 함 {summary.mealNo}</span></span>}
            {(summary.shuttleYes + summary.shuttleNo) > 0 && <span>버스 <b className="font-semibold tabular-nums" style={{ color: D.ink }}>{summary.shuttleYes}</b>명 <span style={{ color: D.ink3 }}>· 미이용 {summary.shuttleNo}</span></span>}
            {(summary.afterPartyYes + summary.afterPartyNo) > 0 && <span>애프터파티 <b className="font-semibold tabular-nums" style={{ color: D.ink }}>{summary.afterPartyYes}</b>명 <span style={{ color: D.ink3 }}>· 불참 {summary.afterPartyNo}</span></span>}
          </div>
        )}
      </section>

      {/* Filter Bar */}
      <Card className="dd-card dd-flat mb-7 md:mb-9">
        <CardContent className="p-0">
          {/* Search + Reset row */}
          <div className="flex items-center gap-2 sm:gap-3 mb-3">
            <div className="relative flex-1">
              <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <Input
                placeholder="이름 검색..."
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1) }}
                className="pl-8 h-9 text-[12.5px] rounded-lg shadow-none"
                style={{ borderColor: D.line }}
              />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs text-gray-500 hover:text-gray-700 underline underline-offset-2"
                >
                  초기화
                </button>
              )}
              <span className="text-xs text-gray-400 tabular-nums">{filteredResponses.length}건</span>
            </div>
          </div>

          {/* Filter chip rows */}
          <div className="space-y-1.5 sm:space-y-2">
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <span className="w-12 sm:w-14 text-[11.5px] shrink-0" style={{ color: D.ink3 }}>참석</span>
              <FilterChip label="참석" count={counts.attending} isActive={filterStatus === 'attending'} activeClass="bg-green-100 text-green-700 border-green-300" onClick={() => { setFilterStatus(prev => prev === 'attending' ? null : 'attending'); setCurrentPage(1) }} />
              <FilterChip label="불참" count={counts.not_attending} isActive={filterStatus === 'not_attending'} activeClass="bg-red-100 text-red-700 border-red-300" onClick={() => { setFilterStatus(prev => prev === 'not_attending' ? null : 'not_attending'); setCurrentPage(1) }} />
              <FilterChip label="미정" count={counts.pending} isActive={filterStatus === 'pending'} activeClass="bg-yellow-100 text-yellow-700 border-yellow-300" onClick={() => { setFilterStatus(prev => prev === 'pending' ? null : 'pending'); setCurrentPage(1) }} />
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <span className="w-12 sm:w-14 text-[11.5px] shrink-0" style={{ color: D.ink3 }}>소속</span>
              {sideFilterOrder
                .filter(key => (sideFilterCounts[key] || 0) > 0)
                .map(key => (
                  <FilterChip
                    key={key}
                    label={getSideFilterLabel(key)}
                    count={sideFilterCounts[key]}
                    isActive={filterSides.has(key)}
                    activeClass={getSideFilterColor()}
                    onClick={() => toggleSideFilter(key)}
                  />
                ))
              }
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <span className="w-12 sm:w-14 text-[11.5px] shrink-0" style={{ color: D.ink3 }}>식사</span>
              <FilterChip label="식사" count={counts.mealYes} isActive={filterMeal === 'yes'} activeClass="bg-orange-100 text-orange-700 border-orange-300" onClick={() => { setFilterMeal(prev => prev === 'yes' ? null : 'yes'); setCurrentPage(1) }} />
              <FilterChip label="안함" count={counts.mealNo} isActive={filterMeal === 'no'} activeClass="bg-orange-50 text-orange-600 border-orange-200" onClick={() => { setFilterMeal(prev => prev === 'no' ? null : 'no'); setCurrentPage(1) }} />
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <span className="w-12 sm:w-14 text-[11.5px] shrink-0" style={{ color: D.ink3 }}>버스</span>
              <FilterChip label="이용" count={counts.shuttleYes} isActive={filterShuttle === 'yes'} activeClass="bg-purple-100 text-purple-700 border-purple-300" onClick={() => { setFilterShuttle(prev => prev === 'yes' ? null : 'yes'); setCurrentPage(1) }} />
              <FilterChip label="미이용" count={counts.shuttleNo} isActive={filterShuttle === 'no'} activeClass="bg-purple-50 text-purple-600 border-purple-200" onClick={() => { setFilterShuttle(prev => prev === 'no' ? null : 'no'); setCurrentPage(1) }} />
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <span className="w-12 sm:w-14 text-[11.5px] shrink-0" style={{ color: D.ink3 }}>애프터</span>
              <FilterChip label="참석" count={counts.afterPartyYes} isActive={filterAfterParty === 'yes'} activeClass="bg-teal-100 text-teal-700 border-teal-300" onClick={() => { setFilterAfterParty(prev => prev === 'yes' ? null : 'yes'); setCurrentPage(1) }} />
              <FilterChip label="불참" count={counts.afterPartyNo} isActive={filterAfterParty === 'no'} activeClass="bg-teal-50 text-teal-600 border-teal-200" onClick={() => { setFilterAfterParty(prev => prev === 'no' ? null : 'no'); setCurrentPage(1) }} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Chart and Table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
        {/* Pie Chart */}
        <Card className="dd-card lg:col-span-1">
          <CardHeader className="pb-2 sm:pb-4">
            <CardTitle className="text-[15px] font-semibold tracking-[-.02em]" style={{ color: D.ink }}>참석 현황</CardTitle>
          </CardHeader>
          <CardContent>
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-6 text-[13px]" style={{ color: D.ink3 }}>아직 참석 여부를 보낸 하객이 없어요</p>
            )}
          </CardContent>
        </Card>

        {/* Response List */}
        <Card className="dd-card lg:col-span-2">
          <CardHeader className="pb-2 sm:pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-[15px] font-semibold tracking-[-.02em]" style={{ color: D.ink }}>응답 목록</CardTitle>
              {hasActiveFilters && (
                <span className="text-xs sm:text-sm text-gray-500">필터 적용: {filteredResponses.length}건</span>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {paginatedResponses.length > 0 ? (
              <>
                {/* Mobile: Card layout */}
                <div className="md:hidden">
                  {paginatedResponses.map((r) => (
                    <div key={r.id} className="py-3" style={{ borderBottom: `1px solid ${D.line}` }}>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm">{r.guest_name}</span>
                          {r.side === 'groom' ? (
                            <span className="dd-tag dd-groom">{r.side_detail ? getSideWithDetail(r.side, r.side_detail).replace('신랑측 ', '') : '신랑'}</span>
                          ) : r.side === 'bride' ? (
                            <span className="dd-tag dd-bride">{r.side_detail ? getSideWithDetail(r.side, r.side_detail).replace('신부측 ', '') : '신부'}</span>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={getAttendanceColor(r.attendance)}>
                            {getAttendanceLabel(r.attendance)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleEditClick(r)}
                            className="p-1 text-gray-300 hover:text-blue-500 transition-colors"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                              <path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingRsvpId(r.id)}
                            className="p-1 text-gray-300 hover:text-red-500 transition-colors"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                            </svg>
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        {r.attendance === 'attending' && (
                          <span className="text-gray-600">{r.guest_count}명</span>
                        )}
                        {r.attendance === 'attending' && r.meal_attendance && (
                          <span className={`${r.meal_attendance === 'yes' ? 'dd-tag' : 'dd-tag dd-tag-dash'}`}>
                            {r.meal_attendance === 'yes' ? '식사' : '식사안함'}
                          </span>
                        )}
                        {r.attendance === 'attending' && r.shuttle_bus && (
                          <span className={`${r.shuttle_bus === 'yes' ? 'dd-tag' : 'dd-tag dd-tag-dash'}`}>
                            {r.shuttle_bus === 'yes' ? '버스이용' : '버스미이용'}
                          </span>
                        )}
                        {r.attendance === 'attending' && r.after_party && (
                          <span className={`${r.after_party === 'yes' ? 'dd-tag' : 'dd-tag dd-tag-dash'}`}>
                            {r.after_party === 'yes' ? '애프터참석' : '애프터불참'}
                          </span>
                        )}
                        <span className="text-gray-400 ml-auto">{new Date(r.created_at).toLocaleDateString('ko-KR')}</span>
                      </div>
                      {r.message && (
                        <p className="text-xs text-gray-500 mt-2 line-clamp-2">{r.message}</p>
                      )}
                    </div>
                  ))}
                </div>

                {/* Desktop: Table layout */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-3 px-2 font-medium">이름</th>
                        <th className="text-left py-3 px-2 font-medium">연락처</th>
                        <th className="text-left py-3 px-2 font-medium">소속</th>
                        <th className="text-left py-3 px-2 font-medium">참석</th>
                        <th className="text-left py-3 px-2 font-medium">식사</th>
                        <th className="text-left py-3 px-2 font-medium">대절버스</th>
                        <th className="text-left py-3 px-2 font-medium">애프터파티</th>
                        <th className="text-left py-3 px-2 font-medium">인원</th>
                        <th className="text-left py-3 px-2 font-medium">메시지</th>
                        <th className="text-left py-3 px-2 font-medium">응답일</th>
                        <th className="text-left py-3 px-2 font-medium">관리</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedResponses.map((r) => (
                        <tr key={r.id} className="border-b hover:bg-gray-50">
                          <td className="py-3 px-2 font-medium">{r.guest_name}</td>
                          <td className="py-3 px-2 text-gray-500">{r.guest_phone || '-'}</td>
                          <td className="py-3 px-2">
                            {r.side === 'groom' ? (
                              <span className="px-2 py-1 rounded-full text-xs bg-blue-100 text-blue-700">{getSideWithDetail(r.side, r.side_detail)}</span>
                            ) : r.side === 'bride' ? (
                              <span className="px-2 py-1 rounded-full text-xs bg-pink-100 text-pink-700">{getSideWithDetail(r.side, r.side_detail)}</span>
                            ) : (
                              <span className="text-gray-400">-</span>
                            )}
                          </td>
                          <td className="py-3 px-2">
                            <span className={`px-2 py-1 rounded-full text-xs ${getAttendanceColor(r.attendance)}`}>
                              {getAttendanceLabel(r.attendance)}
                            </span>
                          </td>
                          <td className="py-3 px-2">
                            {r.attendance === 'attending' ? (
                              r.meal_attendance === 'yes' ? (
                                <span className="px-2 py-1 rounded-full text-xs bg-orange-100 text-orange-700">식사</span>
                              ) : r.meal_attendance === 'no' ? (
                                <span className="px-2 py-1 rounded-full text-xs bg-gray-100 text-gray-600">식사안함</span>
                              ) : (
                                <span className="text-gray-400">-</span>
                              )
                            ) : (
                              <span className="text-gray-400">-</span>
                            )}
                          </td>
                          <td className="py-3 px-2">
                            {r.attendance === 'attending' ? (
                              r.shuttle_bus === 'yes' ? (
                                <span className="px-2 py-1 rounded-full text-xs bg-purple-100 text-purple-700">이용</span>
                              ) : r.shuttle_bus === 'no' ? (
                                <span className="px-2 py-1 rounded-full text-xs bg-gray-100 text-gray-600">미이용</span>
                              ) : (
                                <span className="text-gray-400">-</span>
                              )
                            ) : (
                              <span className="text-gray-400">-</span>
                            )}
                          </td>
                          <td className="py-3 px-2">
                            {r.attendance === 'attending' ? (
                              r.after_party === 'yes' ? (
                                <span className="px-2 py-1 rounded-full text-xs bg-teal-100 text-teal-700">참석</span>
                              ) : r.after_party === 'no' ? (
                                <span className="px-2 py-1 rounded-full text-xs bg-gray-100 text-gray-600">불참</span>
                              ) : (
                                <span className="text-gray-400">-</span>
                              )
                            ) : (
                              <span className="text-gray-400">-</span>
                            )}
                          </td>
                          <td className="py-3 px-2">{r.attendance === 'attending' ? r.guest_count : '-'}</td>
                          <td className="py-3 px-2 text-gray-500 max-w-[200px] truncate">
                            {r.message || '-'}
                          </td>
                          <td className="py-3 px-2 text-gray-500">
                            {new Date(r.created_at).toLocaleDateString('ko-KR')}
                          </td>
                          <td className="py-3 px-2">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleEditClick(r)}
                                className="p-1 text-gray-300 hover:text-blue-500 transition-colors"
                                title="수정"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                                  <path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingRsvpId(r.id)}
                                className="p-1 text-gray-300 hover:text-red-500 transition-colors"
                                title="삭제"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                                  <polyline points="3 6 5 6 21 6" />
                                  <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                                </svg>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between mt-4">
                    <p className="text-xs sm:text-sm text-gray-500">
                      {filteredResponses.length}개 중 {(currentPage - 1) * itemsPerPage + 1}-
                      {Math.min(currentPage * itemsPerPage, filteredResponses.length)}
                    </p>
                    <div className="flex gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                      >
                        이전
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                      >
                        다음
                      </Button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="py-12 text-center text-gray-400 text-sm">
                {searchQuery || hasActiveFilters
                  ? '검색 결과가 없습니다'
                  : '아직 참석 여부를 보낸 하객이 없어요'}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Guestbook Section */}
      <div className="mt-6 md:mt-8">
        <Card className="dd-card">
          <CardHeader className="pb-2 sm:pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="text-[15px] font-semibold tracking-[-.02em]" style={{ color: D.ink }}>방명록 관리</CardTitle>
                <p className="text-xs sm:text-sm text-gray-500 mt-0.5">총 {guestbookMessages.length}개의 메시지</p>
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder="이름 검색..."
                  value={guestbookSearchQuery}
                  onChange={(e) => {
                    setGuestbookSearchQuery(e.target.value)
                    setGuestbookPage(1)
                  }}
                  className="flex-1 sm:w-48 h-9 text-[12.5px] rounded-lg shadow-none"
                  style={{ borderColor: D.line }}
                />
                <button type="button" onClick={handleExportGuestbookCSV} className="shrink-0 text-[12.5px] underline underline-offset-2 px-1" style={{ color: D.ink2 }}>
                  CSV 받기
                </button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {paginatedGuestbookMessages.length > 0 ? (
              <>
                {/* Mobile: Card layout */}
                <div className="md:hidden">
                  {paginatedGuestbookMessages.map((msg) => (
                    <div key={msg.id} className="py-3" style={{ borderBottom: `1px solid ${D.line}` }}>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-medium text-sm">{msg.guest_name}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-gray-400">{new Date(msg.created_at).toLocaleDateString('ko-KR')}</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteGuestbookMessage(msg.id)}
                            disabled={deletingMessageId === msg.id}
                            className="text-xs text-gray-300 hover:text-red-500 transition-colors"
                          >
                            {deletingMessageId === msg.id ? '...' : '삭제'}
                          </button>
                        </div>
                      </div>
                      {msg.question && (
                        <p className="text-[11px] text-gray-400 mb-1">Q. {msg.question}</p>
                      )}
                      <p className="text-xs text-gray-700 leading-relaxed">{msg.message}</p>
                    </div>
                  ))}
                </div>

                {/* Desktop: Table layout */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-3 px-2 font-medium">이름</th>
                        <th className="text-left py-3 px-2 font-medium">질문</th>
                        <th className="text-left py-3 px-2 font-medium">메시지</th>
                        <th className="text-left py-3 px-2 font-medium">등록일</th>
                        <th className="text-left py-3 px-2 font-medium">관리</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedGuestbookMessages.map((msg) => (
                        <tr key={msg.id} className="border-b hover:bg-gray-50">
                          <td className="py-3 px-2 font-medium">{msg.guest_name}</td>
                          <td className="py-3 px-2 text-gray-500 max-w-[150px] truncate">
                            {msg.question || '-'}
                          </td>
                          <td className="py-3 px-2 text-gray-700 max-w-[250px]">
                            {msg.message}
                          </td>
                          <td className="py-3 px-2 text-gray-500">
                            {new Date(msg.created_at).toLocaleDateString('ko-KR')}
                          </td>
                          <td className="py-3 px-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteGuestbookMessage(msg.id)}
                              disabled={deletingMessageId === msg.id}
                              className="text-red-500 hover:text-red-600 hover:bg-red-50"
                            >
                              {deletingMessageId === msg.id ? '...' : '삭제'}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {guestbookTotalPages > 1 && (
                  <div className="flex items-center justify-between mt-4">
                    <p className="text-xs sm:text-sm text-gray-500">
                      {filteredGuestbookMessages.length}개 중 {(guestbookPage - 1) * itemsPerPage + 1}-
                      {Math.min(guestbookPage * itemsPerPage, filteredGuestbookMessages.length)}
                    </p>
                    <div className="flex gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setGuestbookPage(p => Math.max(1, p - 1))}
                        disabled={guestbookPage === 1}
                      >
                        이전
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setGuestbookPage(p => Math.min(guestbookTotalPages, p + 1))}
                        disabled={guestbookPage === guestbookTotalPages}
                      >
                        다음
                      </Button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="py-12 text-center text-gray-400 text-sm">
                {guestbookSearchQuery
                  ? '검색 결과가 없습니다'
                  : '아직 방명록 메시지가 없어요'}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 하객 사진 공유는 '내 청첩장'의 각 카드로 이동(결제완료 전용). 대시보드에서는 제거. */}

      {/* RSVP 수정 Dialog */}
      <Dialog open={!!editingRsvp} onOpenChange={() => setEditingRsvp(null)}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>RSVP 응답 수정</DialogTitle>
            <DialogDescription>하객 정보를 수정합니다.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1">이름</label>
              <Input value={editForm.guestName} onChange={(e) => setEditForm(prev => ({ ...prev, guestName: e.target.value }))} />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1">연락처</label>
              <Input value={editForm.guestPhone} onChange={(e) => setEditForm(prev => ({ ...prev, guestPhone: e.target.value }))} placeholder="뒷자리 4자리 또는 전체번호" />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1">소속</label>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => handleEditSideChange('groom')} className={cn('py-2 rounded-lg text-sm font-medium border transition-colors', editForm.side === 'groom' ? 'bg-blue-100 text-blue-700 border-blue-300' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50')}>신랑측</button>
                <button type="button" onClick={() => handleEditSideChange('bride')} className={cn('py-2 rounded-lg text-sm font-medium border transition-colors', editForm.side === 'bride' ? 'bg-pink-100 text-pink-700 border-pink-300' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50')}>신부측</button>
              </div>
            </div>
            {editForm.side && (
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1">초대 경로</label>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setEditForm(prev => ({ ...prev, sideDetail: 'self' }))} className={cn('flex-1 py-2 rounded-lg text-sm font-medium border transition-colors', editForm.sideDetail === 'self' ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50')}>{editForm.side === 'groom' ? '신랑' : '신부'}</button>
                  <button type="button" onClick={() => setEditForm(prev => ({ ...prev, sideDetail: 'father' }))} className={cn('flex-1 py-2 rounded-lg text-sm font-medium border transition-colors', editForm.sideDetail === 'father' ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50')}>{editForm.side === 'groom' ? '신랑' : '신부'} 아버지</button>
                  <button type="button" onClick={() => setEditForm(prev => ({ ...prev, sideDetail: 'mother' }))} className={cn('flex-1 py-2 rounded-lg text-sm font-medium border transition-colors', editForm.sideDetail === 'mother' ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50')}>{editForm.side === 'groom' ? '신랑' : '신부'} 어머니</button>
                </div>
              </div>
            )}
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1">참석 여부</label>
              <div className="grid grid-cols-3 gap-2">
                <button type="button" onClick={() => setEditForm(prev => ({ ...prev, attendance: 'attending' }))} className={cn('py-2 rounded-lg text-sm font-medium border transition-colors', editForm.attendance === 'attending' ? 'bg-green-100 text-green-700 border-green-300' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50')}>참석</button>
                <button type="button" onClick={() => setEditForm(prev => ({ ...prev, attendance: 'pending' }))} className={cn('py-2 rounded-lg text-sm font-medium border transition-colors', editForm.attendance === 'pending' ? 'bg-yellow-100 text-yellow-700 border-yellow-300' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50')}>미정</button>
                <button type="button" onClick={() => setEditForm(prev => ({ ...prev, attendance: 'not_attending' }))} className={cn('py-2 rounded-lg text-sm font-medium border transition-colors', editForm.attendance === 'not_attending' ? 'bg-red-100 text-red-700 border-red-300' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50')}>불참</button>
              </div>
            </div>
            {editForm.attendance === 'attending' && (
              <>
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1">식사 여부</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setEditForm(prev => ({ ...prev, mealAttendance: 'yes' }))} className={cn('py-2 rounded-lg text-sm font-medium border transition-colors', editForm.mealAttendance === 'yes' ? 'bg-orange-100 text-orange-700 border-orange-300' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50')}>식사</button>
                    <button type="button" onClick={() => setEditForm(prev => ({ ...prev, mealAttendance: 'no' }))} className={cn('py-2 rounded-lg text-sm font-medium border transition-colors', editForm.mealAttendance === 'no' ? 'bg-gray-200 text-gray-700 border-gray-400' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50')}>안 함</button>
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1">대절버스</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setEditForm(prev => ({ ...prev, shuttleBus: 'yes' }))} className={cn('py-2 rounded-lg text-sm font-medium border transition-colors', editForm.shuttleBus === 'yes' ? 'bg-purple-100 text-purple-700 border-purple-300' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50')}>이용</button>
                    <button type="button" onClick={() => setEditForm(prev => ({ ...prev, shuttleBus: 'no' }))} className={cn('py-2 rounded-lg text-sm font-medium border transition-colors', editForm.shuttleBus === 'no' ? 'bg-gray-200 text-gray-700 border-gray-400' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50')}>미이용</button>
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1">애프터파티</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setEditForm(prev => ({ ...prev, afterParty: 'yes' }))} className={cn('py-2 rounded-lg text-sm font-medium border transition-colors', editForm.afterParty === 'yes' ? 'bg-teal-100 text-teal-700 border-teal-300' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50')}>참석</button>
                    <button type="button" onClick={() => setEditForm(prev => ({ ...prev, afterParty: 'no' }))} className={cn('py-2 rounded-lg text-sm font-medium border transition-colors', editForm.afterParty === 'no' ? 'bg-gray-200 text-gray-700 border-gray-400' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50')}>불참</button>
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1">참석 인원</label>
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={() => setEditForm(prev => ({ ...prev, guestCount: Math.max(1, prev.guestCount - 1) }))} className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-600 hover:bg-gray-50">-</button>
                    <span className="text-lg font-semibold w-8 text-center">{editForm.guestCount}</span>
                    <button type="button" onClick={() => setEditForm(prev => ({ ...prev, guestCount: Math.min(100, prev.guestCount + 1) }))} className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-600 hover:bg-gray-50">+</button>
                  </div>
                </div>
              </>
            )}
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1">메시지</label>
              <textarea value={editForm.message} onChange={(e) => setEditForm(prev => ({ ...prev, message: e.target.value }))} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-rose-200" rows={3} maxLength={500} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingRsvp(null)}>취소</Button>
            <Button onClick={handleEditSave} disabled={isEditSaving || !editForm.guestName.trim() || !editForm.attendance}>
              {isEditSaving ? '저장 중...' : '저장'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* RSVP 삭제 확인 Dialog */}
      <Dialog open={!!deletingRsvpId} onOpenChange={() => setDeletingRsvpId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>RSVP 응답 삭제</DialogTitle>
            <DialogDescription>
              이 RSVP 응답을 삭제하시겠습니까?<br />삭제된 응답은 복구할 수 없습니다.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingRsvpId(null)}>취소</Button>
            <Button variant="destructive" onClick={() => deletingRsvpId && handleDeleteRsvp(deletingRsvpId)}>삭제</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit success toast */}
      {editToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-gray-900 text-white px-4 py-2.5 rounded-lg shadow-lg text-sm">
          응답이 수정되었습니다.
        </div>
      )}
    </div>
  )
}
