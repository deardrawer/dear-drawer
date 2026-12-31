'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'

interface InvSummary {
  id: string
  name: string
  typeLabel: string // 청첩장 유형(템플릿) 라벨
  weddingDate: string | null
  title?: string | null
  attending: number
  notAttending: number
  pending: number
  guests: number
  total: number
}
interface Breakdown {
  mealYes: number; mealNo: number
  shuttleYes: number; shuttleNo: number
  afterYes: number; afterNo: number
  groomSide: number; brideSide: number
  // 부모님 세부(하객 구분 옵션). 구버전 응답 호환 위해 optional.
  groomFather?: number; groomMother?: number; brideFather?: number; brideMother?: number
}
interface Overview {
  invitations: InvSummary[]
  totals: { attending: number; notAttending: number; pending: number; guests: number; total: number; invitations: number } & Breakdown
}
interface RespItem {
  id: string
  invitationId: string
  invitationName: string
  guestName: string
  guestPhone: string | null
  attendance: 'attending' | 'not_attending' | 'pending'
  guestCount: number
  message: string | null
  createdAt: string
  side: 'groom' | 'bride' | null
  sideDetail: 'self' | 'father' | 'mother' | null
  meal: 'yes' | 'no' | null
  shuttle: 'yes' | 'no' | null
  afterParty: 'yes' | 'no' | null
}

// 통합 RSVP 페이지는 무조건 프리텐다드 (fonts.css의 Pretendard Variable → globals.css의 Pretendard 순)
const PRETENDARD = "'Pretendard Variable', 'Pretendard', -apple-system, BlinkMacSystemFont, sans-serif"

// 신랑측·신부측 구분색 — 파랑 / 분홍 (기존 blue-500 / rose-400)
// 신랑 Serenity(PANTONE 15-3919) · 신부 Rose Quartz(PANTONE 13-1520) — 하객 응답(대시보드)과 같은 색
const SIDE_COLOR = { groom: '#92A8D1', bride: '#F0B4B3' } as const

const ATTEND = {
  attending: { label: '참석', dot: 'bg-slate-600', soft: 'bg-slate-100 text-slate-700' },
  pending: { label: '미정', dot: 'bg-amber-500', soft: 'bg-amber-50 text-amber-700' },
  not_attending: { label: '불참', dot: 'bg-gray-300 ring-1 ring-inset ring-gray-300', soft: 'bg-gray-100 text-gray-500' },
} as const

function sideLabel(side: string | null, detail: string | null): string | null {
  if (!side) return null
  const base = side === 'groom' ? '신랑측' : '신부측'
  const det = detail === 'father' ? ' 아버지' : detail === 'mother' ? ' 어머니' : ''
  return base + det
}
/** 헤더 부제 — 예식일이 하나로 모이면 "10월 10일 토요일 · D-28". 날짜가 없거나 여러 개면 null */
function weddingLine(invs: InvSummary[]): string | null {
  const dates = [...new Set(invs.map((i) => (i.weddingDate || '').slice(0, 10)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))]
  if (dates.length !== 1) return null
  const [y, m, d] = dates[0].split('-').map(Number)
  const wedding = new Date(y, m - 1, d)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diff = Math.round((wedding.getTime() - today.getTime()) / 86400000)
  const dday = diff === 0 ? 'D-DAY' : diff > 0 ? `D-${diff}` : `D+${-diff}`
  const dow = ['일', '월', '화', '수', '목', '금', '토'][wedding.getDay()]
  return `${m}월 ${d}일 ${dow}요일 · ${dday}`
}
function fmtDateTime(s: string): string {
  const d = s.slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d.replace(/-/g, '.') : s
}

// ── 데모 목업 데이터 (?demo=1) — 화면/디자인 확인용. 실제 DB와 무관, 로그인 불필요. ──
const DEMO_ITEMS: RespItem[] = [
  { id: 'd1', invitationId: 'a', invitationName: '테오 · 엘리스', guestName: '김민서', guestPhone: '010-1234-5678', attendance: 'attending', guestCount: 2, message: '결혼 진심으로 축하해! 그날 꼭 갈게 🤍', createdAt: '2026-09-14T10:20:00Z', side: 'groom', sideDetail: 'self', meal: 'yes', shuttle: 'no', afterParty: 'yes' },
  { id: 'd2', invitationId: 'a', invitationName: '테오 · 엘리스', guestName: '이서연', guestPhone: '010-2345-6789', attendance: 'pending', guestCount: 0, message: '일정 확인하고 다시 알려줄게!', createdAt: '2026-09-14T09:05:00Z', side: 'bride', sideDetail: 'self', meal: null, shuttle: null, afterParty: null },
  { id: 'd3', invitationId: 'a', invitationName: '테오 · 엘리스', guestName: '박지후', guestPhone: '010-3456-7890', attendance: 'attending', guestCount: 4, message: '가족 모두 함께 참석합니다. 축하드려요!', createdAt: '2026-09-13T21:40:00Z', side: 'bride', sideDetail: 'father', meal: 'yes', shuttle: 'yes', afterParty: 'no' },
  { id: 'd4', invitationId: 'a', invitationName: '테오 · 엘리스', guestName: '최윤호', guestPhone: null, attendance: 'not_attending', guestCount: 0, message: '그날 출장이라 참석은 못하지만 마음으로 축복할게 🙏', createdAt: '2026-09-13T18:12:00Z', side: 'groom', sideDetail: 'self', meal: null, shuttle: null, afterParty: null },
  { id: 'd5', invitationId: 'a', invitationName: '테오 · 엘리스', guestName: '정하은', guestPhone: '010-5678-9012', attendance: 'attending', guestCount: 1, message: null, createdAt: '2026-09-13T15:30:00Z', side: 'bride', sideDetail: 'self', meal: 'yes', shuttle: 'no', afterParty: 'no' },
  { id: 'd6', invitationId: 'a', invitationName: '테오 · 엘리스', guestName: '강도현', guestPhone: '010-6789-0123', attendance: 'attending', guestCount: 3, message: '두 사람 너무 잘 어울려요. 행복하세요 💕', createdAt: '2026-09-13T12:00:00Z', side: 'groom', sideDetail: 'mother', meal: 'yes', shuttle: 'yes', afterParty: 'yes' },
  { id: 'd7', invitationId: 'a', invitationName: '테오 · 엘리스', guestName: '윤채원', guestPhone: '010-7890-1234', attendance: 'pending', guestCount: 0, message: null, createdAt: '2026-09-12T20:15:00Z', side: 'bride', sideDetail: 'self', meal: null, shuttle: null, afterParty: null },
  { id: 'd8', invitationId: 'a', invitationName: '테오 · 엘리스', guestName: '임준혁', guestPhone: '010-8901-2345', attendance: 'attending', guestCount: 2, message: '오랜만에 얼굴 보겠네! 기대할게 😊', createdAt: '2026-09-12T14:48:00Z', side: 'groom', sideDetail: 'self', meal: 'no', shuttle: 'no', afterParty: 'yes' },
  { id: 'd9', invitationId: 'a', invitationName: '테오 · 엘리스', guestName: '한소희', guestPhone: '010-9012-3456', attendance: 'attending', guestCount: 1, message: '축하해요! 예쁜 신부 보러 갈게요 ✨', createdAt: '2026-09-12T11:22:00Z', side: 'bride', sideDetail: 'mother', meal: 'yes', shuttle: 'no', afterParty: 'no' },
  { id: 'd10', invitationId: 'a', invitationName: '테오 · 엘리스', guestName: '오세훈', guestPhone: null, attendance: 'not_attending', guestCount: 0, message: null, createdAt: '2026-09-11T22:03:00Z', side: 'groom', sideDetail: 'self', meal: null, shuttle: null, afterParty: null },
  { id: 'd11', invitationId: 'a', invitationName: '테오 · 엘리스', guestName: '서지민', guestPhone: '010-1122-3344', attendance: 'attending', guestCount: 2, message: '초대해줘서 고마워! 그날 봐요 🥂', createdAt: '2026-09-11T16:37:00Z', side: 'bride', sideDetail: 'self', meal: 'yes', shuttle: 'yes', afterParty: 'yes' },
  { id: 'd12', invitationId: 'a', invitationName: '테오 · 엘리스', guestName: '배현우', guestPhone: '010-2233-4455', attendance: 'attending', guestCount: 5, message: '온 가족이 함께 축하하러 갑니다 🎉', createdAt: '2026-09-10T19:50:00Z', side: 'groom', sideDetail: 'father', meal: 'yes', shuttle: 'no', afterParty: 'no' },
]
function buildDemoOverview(): Overview {
  let attending = 0, notAttending = 0, pending = 0, guests = 0
  let mealYes = 0, mealNo = 0, shuttleYes = 0, shuttleNo = 0, afterYes = 0, afterNo = 0, groomSide = 0, brideSide = 0
  for (const r of DEMO_ITEMS) {
    if (r.attendance === 'attending') { attending++; guests += r.guestCount || 1 }
    else if (r.attendance === 'not_attending') notAttending++
    else pending++
    if (r.side === 'groom') groomSide++; else if (r.side === 'bride') brideSide++
    if (r.meal === 'yes') mealYes++; else if (r.meal === 'no') mealNo++
    if (r.shuttle === 'yes') shuttleYes++; else if (r.shuttle === 'no') shuttleNo++
    if (r.afterParty === 'yes') afterYes++; else if (r.afterParty === 'no') afterNo++
  }
  const total = DEMO_ITEMS.length
  return {
    invitations: [{ id: 'a', name: '테오 · 엘리스', typeLabel: 'THE CLASSIC', weddingDate: '2026-10-10', attending, notAttending, pending, guests, total }],
    totals: { attending, notAttending, pending, guests, total, invitations: 1, mealYes, mealNo, shuttleYes, shuttleNo, afterYes, afterNo, groomSide, brideSide },
  }
}

export default function RsvpBoard({ shareSlug }: { shareSlug?: string }) {
  const isShared = !!shareSlug
  const q = (p: Record<string, string>) => new URLSearchParams(shareSlug ? { ...p, share: shareSlug } : p).toString()

  const isDemo = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('demo') === '1'
  const [state, setState] = useState<'loading' | 'ok' | 'auth' | 'password' | 'error'>('loading')
  const [overview, setOverview] = useState<Overview | null>(null)
  const [items, setItems] = useState<RespItem[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [invFilter, setInvFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sideFilter, setSideFilter] = useState('all')
  const [mealFilter, setMealFilter] = useState('all')
  const [shuttleFilter, setShuttleFilter] = useState('all')
  const [afterFilter, setAfterFilter] = useState('all')
  const [optOpen, setOptOpen] = useState(false) // RSVP 옵션 필터 펼침
  const [search, setSearch] = useState('')
  const [listLoading, setListLoading] = useState(false)

  // 공유(오너) / 비번(공유 대상)
  const [pw, setPw] = useState('')
  const [pwErr, setPwErr] = useState('')
  const [pwBusy, setPwBusy] = useState(false)

  const loadOverview = useCallback(async () => {
    const res = await fetch(`/api/rsvp/overview?${q({})}`)
    if (res.status === 401) {
      const j = (await res.json().catch(() => ({}))) as { error?: string }
      setState(isShared || j.error === 'password_required' ? 'password' : 'auth')
      return false
    }
    if (!res.ok) {
      setState('error')
      return false
    }
    setOverview((await res.json()) as Overview)
    return true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shareSlug])

  const loadResponses = useCallback(
    async (opts: { page: number; invitation: string; status: string; side: string; meal: string; shuttle: string; afterParty: string; q: string; append: boolean }) => {
      setListLoading(true)
      try {
        const params: Record<string, string> = { invitation: opts.invitation, status: opts.status, side: opts.side, q: opts.q, page: String(opts.page), pageSize: '30' }
        if (opts.meal !== 'all') params.meal = opts.meal
        if (opts.shuttle !== 'all') params.shuttle = opts.shuttle
        if (opts.afterParty !== 'all') params.afterParty = opts.afterParty
        const res = await fetch(`/api/rsvp/responses?${q(params)}`)
        if (!res.ok) return
        const d = (await res.json()) as { items: RespItem[]; total: number; page: number }
        setItems((prev) => (opts.append ? [...prev, ...d.items] : d.items))
        setTotal(d.total)
        setPage(d.page)
      } finally {
        setListLoading(false)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shareSlug],
  )

  const boot = useCallback(async () => {
    setState('loading')
    // 데모 목업(?demo=1): 서버 호출 없이 예시 데이터로 렌더 (화면/디자인 확인용)
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('demo') === '1') {
      setOverview(buildDemoOverview())
      setItems(DEMO_ITEMS)
      setTotal(DEMO_ITEMS.length)
      setPage(1)
      setState('ok')
      return
    }
    const ok = await loadOverview()
    if (ok) {
      await loadResponses({ page: 1, invitation: 'all', status: 'all', side: 'all', meal: 'all', shuttle: 'all', afterParty: 'all', q: '', append: false })
      setState('ok')
    }
  }, [loadOverview, loadResponses])

  useEffect(() => {
    boot()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shareSlug])

  // 필터 변경 시 목록 재조회(현재 상태와 병합)
  const reload = (next: Partial<{ inv: string; status: string; side: string; meal: string; shuttle: string; afterParty: string; q: string }>) => {
    const inv = next.inv ?? invFilter
    const status = next.status ?? statusFilter
    const side = next.side ?? sideFilter
    const meal = next.meal ?? mealFilter
    const shuttle = next.shuttle ?? shuttleFilter
    const afterParty = next.afterParty ?? afterFilter
    const qStr = next.q ?? search
    setInvFilter(inv)
    setStatusFilter(status)
    setSideFilter(side)
    setMealFilter(meal)
    setShuttleFilter(shuttle)
    setAfterFilter(afterParty)
    // 데모 목업: 서버 호출 없이 클라이언트에서 필터링
    if (isDemo) {
      const ql = qStr.trim().toLowerCase()
      const filtered = DEMO_ITEMS.filter((r) =>
        (status === 'all' || r.attendance === status) &&
        (side === 'all' || r.side === side) &&
        (meal === 'all' || r.meal === meal) &&
        (shuttle === 'all' || r.shuttle === shuttle) &&
        (afterParty === 'all' || r.afterParty === afterParty) &&
        (!ql || r.guestName.toLowerCase().includes(ql) || (r.message || '').toLowerCase().includes(ql)),
      )
      setItems(filtered)
      setTotal(filtered.length)
      setPage(1)
      return
    }
    loadResponses({ page: 1, invitation: inv, status, side, meal, shuttle, afterParty, q: qStr, append: false })
  }

  const submitPassword = async () => {
    if (!shareSlug || pw.length < 1) return
    setPwBusy(true)
    setPwErr('')
    try {
      const res = await fetch(`/api/rsvp/s/${shareSlug}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pw }),
      })
      const d = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string }
      if (!res.ok || !d.ok) {
        setPwErr(d.error || '비밀번호가 올바르지 않습니다.')
        return
      }
      setPw('')
      boot()
    } catch {
      setPwErr('확인에 실패했습니다.')
    } finally {
      setPwBusy(false)
    }
  }

  // ── 화면 ──
  // 로딩·로그인·비밀번호·오류 화면 — 본 화면과 같은 흰 바탕 · 자간
  const shell = { fontFamily: PRETENDARD, letterSpacing: '-0.02em' }
  if (state === 'loading') {
    return <div style={shell} className="min-h-screen flex items-center justify-center bg-white text-sm text-gray-400">불러오는 중…</div>
  }
  if (state === 'auth') {
    return (
      <div style={shell} className="min-h-screen flex items-center justify-center bg-white px-5">
        <div className="w-full max-w-sm">
          <h1 className="text-[22px] font-bold text-gray-900">로그인이 필요합니다</h1>
          <p className="text-sm text-gray-500 mt-1.5">내 청첩장들의 참석 현황을 한곳에서 관리하세요.</p>
          <Link href="/login" className="mt-6 block w-full rounded-xl bg-gray-900 text-white py-3 text-center text-sm font-semibold hover:bg-black">로그인</Link>
        </div>
      </div>
    )
  }
  if (state === 'password') {
    return (
      <div style={shell} className="min-h-screen flex items-center justify-center bg-white px-5">
        <div className="w-full max-w-sm">
          <h1 className="text-[22px] font-bold text-gray-900">참석 현황</h1>
          <p className="text-sm text-gray-500 mt-1.5">비밀번호를 입력하면 참석 현황을 볼 수 있어요.</p>
          <input
            type="password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submitPassword()}
            placeholder="비밀번호"
            className="mt-6 w-full rounded-xl bg-gray-100 px-3.5 py-3 text-sm placeholder:text-gray-400 focus:outline-none focus:bg-gray-50 focus:ring-1 focus:ring-gray-300"
          />
          {pwErr && <p className="text-[13px] text-red-500 mt-2">{pwErr}</p>}
          <button type="button" onClick={submitPassword} disabled={pwBusy || !pw} className="mt-3 w-full rounded-xl bg-gray-900 text-white py-3 text-sm font-semibold hover:bg-black disabled:opacity-40">
            {pwBusy ? '확인 중…' : '입장'}
          </button>
        </div>
      </div>
    )
  }
  if (state === 'error' || !overview) {
    return <div style={shell} className="min-h-screen flex items-center justify-center bg-white text-sm text-gray-400">불러오지 못했습니다.</div>
  }

  const t = overview.totals
  const hasMore = items.length < total
  const hasSide = t.groomSide + t.brideSide > 0
  // 측 필터 옵션 — 부모님 세부(하객 구분)는 해당 데이터가 있을 때만 추가 노출
  const gF = t.groomFather ?? 0, gM = t.groomMother ?? 0, bF = t.brideFather ?? 0, bM = t.brideMother ?? 0
  const sideOptions: [string, string][] = [['all', '전체'], ['groom', '신랑측']]
  if (gF > 0) sideOptions.push(['groom_father', '신랑 아버지'])
  if (gM > 0) sideOptions.push(['groom_mother', '신랑 어머니'])
  sideOptions.push(['bride', '신부측'])
  if (bF > 0) sideOptions.push(['bride_father', '신부 아버지'])
  if (bM > 0) sideOptions.push(['bride_mother', '신부 어머니'])
  const hasSub = hasSide || t.mealYes + t.mealNo > 0 || t.shuttleYes + t.shuttleNo > 0 || t.afterYes + t.afterNo > 0

  return (
    <div style={{ fontFamily: PRETENDARD, letterSpacing: '-0.02em' }} className="min-h-screen bg-white pb-16">
      <div className="max-w-md mx-auto px-5 pt-5">
        {/* 헤더 */}
        <div className="flex items-end justify-between">
          <h1 className="rb-serif text-[34px] leading-none text-gray-900" aria-label="참석 현황">Guest <i>list.</i></h1>
          {!isShared && !isDemo && <ShareButton />}
        </div>
        <p className="text-[13px] text-gray-500 mt-1.5 tabular-nums">참석 현황 · {weddingLine(overview.invitations) ?? `청첩장 ${t.invitations}개`}</p>

        {/* 요약 (간결) */}
        <div className="mt-4 border-y border-gray-200 py-4">
          <div className="flex items-baseline justify-between">
            <span className="text-xs text-gray-500 font-medium">예상 참석 인원</span>
            {!isShared && !isDemo && total > 0 && (
              <a href="/api/rsvp/export?scope=all" className="text-[13px] font-semibold text-gray-500 underline underline-offset-2 decoration-gray-300">CSV 내보내기</a>
            )}
          </div>
          <div className="rb-serif text-[64px] leading-[0.9] text-gray-900 tabular-nums mt-1.5" style={{ letterSpacing: '-0.03em' }}>
            {t.guests}
            <span className="text-base font-medium text-gray-500 ml-1" style={{ letterSpacing: '-0.02em' }}>명</span>
          </div>

          {/* 참석 / 미정 / 불참 — 응답 비율 막대 */}
          {(() => {
            const parts = [
              { label: '참석', n: t.attending, color: '#111827' },
              { label: '미정', n: t.pending, color: '#9CA3AF' },
              { label: '불참', n: t.notAttending, color: '#E5E7EB' },
            ]
            return (
              <>
                <div className="flex h-1.5 mt-3.5 rounded-full overflow-hidden bg-gray-100 gap-[2px]">
                  {t.total > 0 && parts.filter((p) => p.n > 0).map((p) => (
                    <div key={p.label} style={{ flexGrow: p.n, background: p.color }} />
                  ))}
                </div>
                <div className="flex gap-4 mt-2 text-[13px] text-gray-500">
                  {parts.map((p) => (
                    <span key={p.label} className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-[2px]" style={{ background: p.color }} />
                      {p.label} <b className="font-bold text-gray-900 tabular-nums">{p.n}</b>
                    </span>
                  ))}
                </div>
              </>
            )
          })()}

        {/* 세부 통계 (보조) — 1줄: 신랑측 · 신부측(부모님 손님은 옆에 작게) / 2줄: 식사 · 셔틀버스 · 애프터파티 */}
        {hasSub && (
          <div className="flex flex-col gap-1.5 mt-3.5 pt-3.5 border-t border-gray-100 text-[13px] text-gray-500 leading-5">
            {hasSide && (
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                <span className="flex items-center gap-1.5"><Heart color={SIDE_COLOR.groom} size={10} />신랑측 <b className="font-bold text-gray-900 tabular-nums">{t.groomSide}</b>
                  {gF > 0 && <span className="text-gray-400">아버지 {gF}</span>}{gM > 0 && <span className="text-gray-400">어머니 {gM}</span>}</span>
                <span className="flex items-center gap-1.5"><Heart color={SIDE_COLOR.bride} size={10} />신부측 <b className="font-bold text-gray-900 tabular-nums">{t.brideSide}</b>
                  {bF > 0 && <span className="text-gray-400">아버지 {bF}</span>}{bM > 0 && <span className="text-gray-400">어머니 {bM}</span>}</span>
              </div>
            )}
            {t.mealYes + t.mealNo + t.shuttleYes + t.shuttleNo + t.afterYes + t.afterNo > 0 && (
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {t.mealYes + t.mealNo > 0 && <span>식사 <b className="font-bold text-gray-900 tabular-nums">{t.mealYes}</b></span>}
                {t.shuttleYes + t.shuttleNo > 0 && <span>셔틀버스 <b className="font-bold text-gray-900 tabular-nums">{t.shuttleYes}</b></span>}
                {t.afterYes + t.afterNo > 0 && <span>애프터파티 <b className="font-bold text-gray-900 tabular-nums">{t.afterYes}</b></span>}
              </div>
            )}
          </div>
        )}
        </div>

        {/* 청첩장 필터 (언더라인 탭) */}
        {overview.invitations.length > 1 && (
          <div className="flex mt-4 border-b border-gray-100 overflow-x-auto -mx-5 px-5">
            <Tab on={invFilter === 'all'} onClick={() => reload({ inv: 'all' })}>전체</Tab>
            {overview.invitations.map((inv) => {
              // 청첩장 이름(내 청첩장 목록에서 정한 것)이 있으면 이름 + 옆에 작게 템플릿
              if (inv.title) {
                return (
                  <Tab key={inv.id} on={invFilter === inv.id} onClick={() => reload({ inv: inv.id })}>
                    {/* 긴 이름은 탭이 너무 넓어지지 않게 말줄임 */}
                    <span className="inline-block max-w-[150px] truncate align-bottom">{inv.title}</span>
                    <span className="ml-1 text-[11px] font-medium">{inv.typeLabel}</span>
                  </Tab>
                )
              }
              // 이름이 없고 같은 종류가 둘 이상이면 옆에 작게 순번(1, 2…) — 이름을 정하면 그 이름이 대신 나옴
              const same = overview.invitations.filter((o) => !o.title && o.typeLabel === inv.typeLabel)
              const tag = same.length > 1 ? String(same.indexOf(inv) + 1) : ''
              return (
                <Tab key={inv.id} on={invFilter === inv.id} onClick={() => reload({ inv: inv.id })}>
                  {inv.typeLabel}
                  {tag && <span className="ml-1 text-[11.5px] font-medium tabular-nums">{tag}</span>}
                </Tab>
              )
            })}
          </div>
        )}

        {/* 참석여부 (세그먼트) */}
        <div className={overview.invitations.length > 1 ? 'mt-3' : 'mt-5'}>
          <Segment
            options={[['all', '전체'], ['attending', '참석'], ['pending', '미정'], ['not_attending', '불참']]}
            value={statusFilter}
            onChange={(v) => reload({ status: v })}
            full
          />
        </div>
        {/* 신랑/신부측 + 부모님 세부 (측 데이터 있을 때만) — 세부 옵션이 붙어 길어지면 가로 스크롤 */}
        {hasSide && (
          <div className="mt-2 overflow-x-auto -mx-5 px-5">
            <Segment
              options={sideOptions}
              value={sideFilter}
              onChange={(v) => reload({ side: v })}
              full={sideOptions.length <= 4}
            />
          </div>
        )}

        {/* 검색 + RSVP 옵션 필터 버튼(식사·셔틀·애프터 — 데이터 있을 때만) 한 줄 */}
        {(() => {
          const hasOpt = t.mealYes + t.mealNo > 0 || t.shuttleYes + t.shuttleNo > 0 || t.afterYes + t.afterNo > 0
          const optActive = [mealFilter, shuttleFilter, afterFilter].filter((v) => v !== 'all').length
          return (
            <>
              <div className="flex gap-2 mt-2">
                <div className="relative flex-1 min-w-0">
                  <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <circle cx="11" cy="11" r="7" />
                    <path d="M21 21l-4-4" />
                  </svg>
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && reload({ q: search })}
                    onBlur={() => reload({ q: search })}
                    placeholder="이름 · 메시지 검색"
                    className="w-full h-9 rounded-xl bg-gray-100 pl-9 pr-3.5 text-sm placeholder:text-gray-400 focus:outline-none focus:bg-gray-50 focus:ring-1 focus:ring-gray-300"
                  />
                </div>
                {hasOpt && (
                  <button
                    type="button"
                    onClick={() => setOptOpen((o) => !o)}
                    aria-expanded={optOpen}
                    className={`relative shrink-0 h-9 px-3 rounded-xl flex items-center gap-1 text-[13px] font-semibold whitespace-nowrap transition-colors ${optOpen ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:text-gray-900'}`}
                  >
                    옵션 필터
                    <svg className={`transition-transform ${optOpen ? 'rotate-180' : ''}`} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
                    {optActive > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-gray-900 text-white text-[10px] font-bold leading-4 text-center tabular-nums ring-2 ring-white">{optActive}</span>
                    )}
                  </button>
                )}
              </div>
              {hasOpt && optOpen && (
                <div className="mt-2 flex flex-col gap-2 rounded-xl bg-gray-50 p-3">
                  {t.mealYes + t.mealNo > 0 && (
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[13px] font-medium text-gray-600">식사</span>
                      <Segment options={[['all', '전체'], ['yes', '신청'], ['no', '미신청']]} value={mealFilter} onChange={(v) => reload({ meal: v })} />
                    </div>
                  )}
                  {t.shuttleYes + t.shuttleNo > 0 && (
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[13px] font-medium text-gray-600">셔틀버스</span>
                      <Segment options={[['all', '전체'], ['yes', '신청'], ['no', '미신청']]} value={shuttleFilter} onChange={(v) => reload({ shuttle: v })} />
                    </div>
                  )}
                  {t.afterYes + t.afterNo > 0 && (
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[13px] font-medium text-gray-600">애프터파티</span>
                      <Segment options={[['all', '전체'], ['yes', '신청'], ['no', '미신청']]} value={afterFilter} onChange={(v) => reload({ afterParty: v })} />
                    </div>
                  )}
                </div>
              )}
            </>
          )
        })()}

        {/* 목록 제목 */}
        <div className="flex items-baseline gap-1.5 mt-6 pb-1.5 border-b border-gray-900">
          <span className="text-[13px] font-semibold text-gray-900">응답</span>
          <span className="text-[13px] font-semibold text-gray-400 tabular-nums">{total}</span>
        </div>

        {/* 응답 원장(ledger) */}
        <div>
          {items.length === 0 && !listLoading && <p className="text-center text-sm text-gray-400 py-10">응답이 없습니다.</p>}
          {items.map((r) => {
            const sd = sideLabel(r.side, r.sideDetail)
            // 신랑측 · 식사 · 셔틀 — 태그 대신 한 줄 회색 글자
            const meta = [sd, r.meal === 'yes' && '식사', r.shuttle === 'yes' && '셔틀', r.afterParty === 'yes' && '애프터'].filter(Boolean).join(' · ')
            const dim = r.attendance === 'not_attending'
            return (
              <div key={r.id} className="grid grid-cols-[1fr_auto] gap-x-3 py-[13px] border-b border-gray-100">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap leading-[22px]">
                    {/* 측 구분 하트 — 여백 안, 이름 바로 앞 */}
                    <span className="flex items-center gap-1.5">
                      <Heart color={r.side ? SIDE_COLOR[r.side] : '#D1D5DB'} size={10} />
                      <span className={`text-[15px] font-semibold ${dim ? 'text-gray-400' : 'text-gray-900'}`}>{r.guestName}</span>
                    </span>
                    {r.attendance !== 'attending' && (
                      <span className={`text-[12px] font-medium ${r.attendance === 'pending' ? 'text-gray-600' : 'text-gray-400'}`}>{ATTEND[r.attendance].label}</span>
                    )}
                  </div>
                  {/* 연락처 · 날짜 · (여러 청첩장일 때) 청첩장 이름 — 한 줄 */}
                  <div className="text-[12px] text-gray-400 tabular-nums leading-[18px] truncate mt-1">
                    {[r.guestPhone, `${fmtDateTime(r.createdAt).slice(5, 10)} 응답`, overview.invitations.length > 1 ? r.invitationName : null].filter(Boolean).join(' · ')}
                  </div>
                  {/* 하객 메시지 — Galmuri14(픽셀 글꼴, 14px 격자 그대로). 기본 자간이 넓어 1px 좁힘 */}
                  {r.message && <div className="text-[14px] text-gray-700 mt-1.5 whitespace-pre-wrap leading-[1.6] break-keep" style={{ fontFamily: "'Galmuri14', " + PRETENDARD, letterSpacing: '-1px' }}>{r.message}</div>}
                  {meta && <div className={`text-[12px] text-gray-400 leading-[18px] ${r.message ? 'mt-1.5' : 'mt-0.5'}`}>{meta}</div>}
                </div>
                {/* 인원 — 이름 줄 높이에 맞춤 */}
                <div className="text-right leading-[22px]">
                  {r.attendance === 'attending' && r.guestCount > 0 && (
                    <span className="text-[16px] font-bold text-gray-900 tabular-nums">
                      {r.guestCount}
                      <span className="text-[12px] font-medium text-gray-400 ml-0.5">명</span>
                    </span>
                  )}
                </div>
              </div>
            )
          })}
          {listLoading && <p className="text-center text-sm text-gray-400 py-4">불러오는 중…</p>}
        </div>

        {/* 더 보기 */}
        {hasMore && !listLoading && (
          <button
            type="button"
            onClick={() => loadResponses({ page: page + 1, invitation: invFilter, status: statusFilter, side: sideFilter, meal: mealFilter, shuttle: shuttleFilter, afterParty: afterFilter, q: search, append: true })}
            className="w-full mt-4 rounded-xl border border-gray-300 bg-white py-3 text-sm font-semibold text-gray-700 hover:border-gray-400"
          >
            더 보기 ({items.length}/{total})
          </button>
        )}
      </div>
    </div>
  )
}

/** 신랑측·신부측 구분 하트 */
function Heart({ color, size, className = '' }: { color: string; size: number; className?: string }) {
  return (
    <svg className={`shrink-0 ${className}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path fill={color} d="M12 21.6l-1.4-1.3C5.4 15.6 2 12.5 2 8.6 2 5.5 4.4 3 7.5 3c1.7 0 3.4.8 4.5 2.1C13.1 3.8 14.8 3 16.5 3 19.6 3 22 5.5 22 8.6c0 3.9-3.4 7-8.6 11.7L12 21.6z" />
    </svg>
  )
}

/** 언더라인 탭 — 청첩장 유형 필터 */
function Tab({ children, on, onClick }: { children: React.ReactNode; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 text-[13.5px] font-semibold whitespace-nowrap px-1 py-2 mr-5 border-b-2 -mb-px transition-colors ${on ? 'text-gray-900 border-gray-900' : 'text-gray-400 border-transparent hover:text-gray-600'}`}
    >
      {children}
    </button>
  )
}

/** 세그먼트 컨트롤 — 참석여부 / 신랑·신부측 필터 */
function Segment({ options, value, onChange, full = false }: { options: readonly (readonly [string, string])[]; value: string; onChange: (v: string) => void; full?: boolean }) {
  return (
    <div className={`${full ? 'flex w-full' : 'inline-flex'} h-9 bg-gray-100 rounded-xl p-0.5 gap-0.5`}>
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          className={`${full ? 'flex-1' : ''} whitespace-nowrap text-xs font-semibold px-3.5 rounded-lg transition-colors ${value === v ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

/** 오너 전용 — 공유 링크/비밀번호 설정 모달 */
function ShareButton() {
  const [open, setOpen] = useState(false)
  const [slug, setSlug] = useState<string | null>(null)
  const [hasPassword, setHasPassword] = useState(false)
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [copied, setCopied] = useState(false)

  const load = async () => {
    const res = await fetch('/api/rsvp/share')
    if (res.ok) {
      const d = (await res.json()) as { shareSlug: string | null; hasPassword: boolean }
      setSlug(d.shareSlug)
      setHasPassword(d.hasPassword)
    }
  }
  const openModal = async () => {
    setOpen(true)
    await load()
  }
  const patch = async (body: Record<string, unknown>, okMsg: string) => {
    setBusy(true)
    setMsg('')
    try {
      const res = await fetch('/api/rsvp/share', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const d = (await res.json()) as { shareSlug: string | null; hasPassword: boolean; error?: string }
      if (!res.ok) {
        setMsg(d.error || '저장 실패')
        return
      }
      setSlug(d.shareSlug)
      setHasPassword(d.hasPassword)
      setPw('')
      setMsg(okMsg)
      setTimeout(() => setMsg(''), 2000)
    } finally {
      setBusy(false)
    }
  }

  const shareUrl = slug ? `${typeof window !== 'undefined' ? window.location.origin : ''}/rsvp/s/${slug}` : ''

  return (
    <>
      <button type="button" onClick={openModal} className="inline-flex items-center gap-1.5 text-[13px] font-semibold rounded-full bg-gray-100 px-3.5 py-1.5 text-gray-700 hover:bg-gray-200">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" /></svg>
        공유
      </button>
      {open && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-sm bg-white rounded-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-bold text-gray-900">참석 현황 공유</h2>
              <button type="button" onClick={() => setOpen(false)} aria-label="닫기" className="w-8 h-8 -mr-2 flex items-center justify-center text-gray-400 hover:text-gray-700">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>
            <p className="text-[13px] text-gray-500 mt-1">이 링크로 다른 사람도 참석 현황을 볼 수 있어요.</p>

            {!slug ? (
              <button type="button" onClick={() => patch({ enable: true }, '링크를 만들었어요')} disabled={busy} className="mt-5 w-full rounded-xl bg-gray-900 text-white py-3 text-sm font-semibold hover:bg-black disabled:opacity-40">
                공유 링크 만들기
              </button>
            ) : (
              <>
                <div className="mt-5">
                  <label className="text-[13px] font-semibold text-gray-900">공유 링크</label>
                  <div className="flex gap-2 mt-1.5">
                    <input readOnly value={shareUrl} onFocus={(e) => e.currentTarget.select()} className="flex-1 min-w-0 rounded-xl bg-gray-100 px-3.5 py-2.5 text-[13px] text-gray-600 focus:outline-none" />
                    <button type="button" onClick={() => { navigator.clipboard.writeText(shareUrl); setCopied(true); setTimeout(() => setCopied(false), 1500) }} className="text-[13px] font-semibold rounded-xl bg-gray-900 text-white px-4 shrink-0 hover:bg-black">
                      {copied ? '복사됨' : '복사'}
                    </button>
                  </div>
                </div>
                <div className="mt-5">
                  <label className="text-[13px] font-semibold text-gray-900">
                    비밀번호 <span className="font-normal text-gray-400">{hasPassword ? '설정됨' : '없음 · 링크만 알면 열람'}</span>
                  </label>
                  <div className="flex gap-2 mt-1.5">
                    <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder={hasPassword ? '새 비밀번호(변경 시)' : '비밀번호(4자 이상)'} className="flex-1 min-w-0 rounded-xl bg-gray-100 px-3.5 py-2.5 text-sm placeholder:text-gray-400 focus:outline-none focus:bg-gray-50 focus:ring-1 focus:ring-gray-300" />
                    <button type="button" onClick={() => patch({ password: pw }, hasPassword ? '변경했어요' : '설정했어요')} disabled={busy || pw.length < 4} className="text-[13px] font-semibold rounded-xl bg-gray-900 text-white px-4 shrink-0 hover:bg-black disabled:opacity-40">
                      {hasPassword ? '변경' : '설정'}
                    </button>
                  </div>
                  {hasPassword && (
                    <button type="button" onClick={() => patch({ removePassword: true }, '비밀번호를 해제했어요')} disabled={busy} className="text-[13px] text-gray-400 underline underline-offset-2 decoration-gray-300 mt-2.5 hover:text-gray-600">
                      비밀번호 해제
                    </button>
                  )}
                </div>
              </>
            )}
            {msg && <p className="text-[13px] text-gray-600 mt-3">{msg}</p>}
          </div>
        </div>
      )}
    </>
  )
}
