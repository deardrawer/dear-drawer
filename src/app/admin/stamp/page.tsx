'use client'

import { useCallback, useState } from 'react'
import Link from 'next/link'

interface StampItem {
  id: string
  groomName: string | null
  brideName: string | null
  weddingDate: string | null
  photo: string | null
  hasCustomPhoto: boolean
  kakaoThumbnail: string | null
  message: string | null
  hidden: boolean
  public: boolean
  longTerm: boolean
}

interface OurDay {
  id: string
  weddingDate: string
  coupleName: string | null
  hidden: boolean
}

function fmtDate(s: string | null): string {
  if (!s) return '날짜 미정'
  const d = s.slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d.replace(/-/g, '.') : d
}

export default function AdminStampPage() {
  const [password, setPassword] = useState('')
  const [authed, setAuthed] = useState(false)
  const [items, setItems] = useState<StampItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [toast, setToast] = useState('')
  // 영구 삭제 인라인 확인
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [deleteText, setDeleteText] = useState('')
  // OUR DAYS 날짜 직접 추가
  const [days, setDays] = useState<OurDay[]>([])
  const [dayCouple, setDayCouple] = useState('')
  const [dayDate, setDayDate] = useState('')
  const [dayBusy, setDayBusy] = useState(false)

  const load = useCallback(async (pw: string) => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/admin/stamp', { cache: 'no-store', headers: { 'x-admin-password': pw } })
      if (res.status === 401) {
        setError('비밀번호가 올바르지 않습니다.')
        setAuthed(false)
        return
      }
      if (!res.ok) {
        setError('불러오지 못했습니다.')
        return
      }
      const d = (await res.json()) as { items: StampItem[] }
      setItems(d.items)
      // OUR DAYS 직접 추가한 날짜
      const dr = await fetch('/api/admin/our-days', { cache: 'no-store', headers: { 'x-admin-password': pw } })
      if (dr.ok) setDays(((await dr.json()) as { items: OurDay[] }).items)
      setAuthed(true)
    } catch {
      setError('불러오지 못했습니다.')
    } finally {
      setLoading(false)
    }
  }, [])

  const flashMsg = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2000) }

  // ── OUR DAYS 날짜 직접 추가 · 숨김 · 삭제 ──
  const addOurDay = async () => {
    if (!dayDate) { flashMsg('예식일을 골라 주세요'); return }
    setDayBusy(true)
    try {
      const res = await fetch('/api/admin/our-days', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-password': password },
        body: JSON.stringify({ weddingDate: dayDate, coupleName: dayCouple }),
      })
      const d = (await res.json().catch(() => ({}))) as { item?: OurDay; error?: string }
      if (!res.ok || !d.item) { flashMsg(d.error || '추가 실패'); return }
      setDays((prev) => [d.item!, ...prev].sort((a, b) => b.weddingDate.localeCompare(a.weddingDate)))
      setDayCouple(''); setDayDate('')
      flashMsg('OUR DAYS에 추가됨')
    } catch {
      flashMsg('추가 실패')
    } finally {
      setDayBusy(false)
    }
  }

  const toggleOurDay = async (it: OurDay) => {
    setDayBusy(true)
    try {
      const res = await fetch('/api/admin/our-days', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-admin-password': password },
        body: JSON.stringify({ id: it.id, hidden: !it.hidden }),
      })
      if (!res.ok) { flashMsg('저장 실패'); return }
      setDays((prev) => prev.map((x) => (x.id === it.id ? { ...x, hidden: !it.hidden } : x)))
      flashMsg(it.hidden ? 'OUR DAYS에 다시 표시됨' : 'OUR DAYS에서 숨김')
    } catch {
      flashMsg('저장 실패')
    } finally {
      setDayBusy(false)
    }
  }

  const removeOurDay = async (it: OurDay) => {
    if (!window.confirm(`${fmtDate(it.weddingDate)} ${it.coupleName || ''} 날짜를 삭제할까요?`)) return
    setDayBusy(true)
    try {
      const res = await fetch(`/api/admin/our-days?id=${encodeURIComponent(it.id)}`, { method: 'DELETE', headers: { 'x-admin-password': password } })
      if (!res.ok) { flashMsg('삭제 실패'); return }
      setDays((prev) => prev.filter((x) => x.id !== it.id))
      flashMsg('삭제됨')
    } catch {
      flashMsg('삭제 실패')
    } finally {
      setDayBusy(false)
    }
  }

  const applyItem = (it: StampItem) => {
    setItems((prev) => prev.map((x) => (x.id === it.id ? it : x)))
  }

  const patch = async (id: string, body: Record<string, unknown>, okMsg: string) => {
    setBusy(id)
    try {
      const res = await fetch('/api/admin/stamp', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-admin-password': password },
        body: JSON.stringify({ invitationId: id, ...body }),
      })
      const d = (await res.json()) as { item?: StampItem; error?: string }
      if (!res.ok || !d.item) {
        setToast(d.error || '저장 실패')
        return
      }
      applyItem(d.item)
      setToast(okMsg)
      setTimeout(() => setToast(''), 2000)
    } catch {
      setToast('저장 실패')
    } finally {
      setBusy(null)
    }
  }

  const coupleLabel = (it: StampItem) => [it.groomName, it.brideName].filter(Boolean).join(' · ')

  // 현재 만료 잠김 상태(예식+30일 경과 & 장기보관 미신청) — 서버 isPostDrawerLockedByExpiry와 동일 기준(KST)
  const isExpiredLocked = (it: StampItem): boolean => {
    if (it.longTerm || !it.weddingDate) return false
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(it.weddingDate)
    if (!m) return false
    const wd = Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000)
    const today = Math.floor((Date.now() + 9 * 3600 * 1000) / 86400000)
    return today - wd > 30
  }

  const permanentDelete = async (it: StampItem) => {
    const label = coupleLabel(it)
    if (!label || deleteText.trim() !== label) return
    setBusy(it.id)
    try {
      const res = await fetch(`/api/admin/stamp?invitationId=${encodeURIComponent(it.id)}&confirm=${encodeURIComponent(deleteText.trim())}`, {
        method: 'DELETE',
        headers: { 'x-admin-password': password },
      })
      const d = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string }
      if (!res.ok || !d.success) {
        setToast(d.error || '삭제 실패')
        return
      }
      setItems((prev) => prev.filter((x) => x.id !== it.id))
      setDeleteTarget(null)
      setDeleteText('')
      setToast('영구 삭제되었습니다')
      setTimeout(() => setToast(''), 2500)
    } catch {
      setToast('삭제 실패')
    } finally {
      setBusy(null)
    }
  }

  if (!authed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
        <div className="w-full max-w-sm bg-white rounded-2xl shadow-sm p-8">
          <h1 className="text-lg font-bold text-gray-900">서랍 관리 (관리자)</h1>
          <p className="text-sm text-gray-500 mt-1">서랍 잠금 · 장기보관 · OUR DAYS 날짜를 관리합니다.</p>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load(password)}
            placeholder="관리자 비밀번호"
            className="mt-5 w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-gray-900"
          />
          {error && <p className="text-sm text-red-500 mt-2">{error}</p>}
          <button
            type="button"
            onClick={() => load(password)}
            disabled={loading || !password}
            className="mt-4 w-full rounded-lg bg-gray-900 text-white py-2.5 text-sm font-semibold disabled:opacity-50"
          >
            {loading ? '확인 중…' : '입장'}
          </button>
          <Link href="/admin" className="block text-center text-xs text-gray-400 mt-4 hover:text-gray-600">관리자 홈</Link>
        </div>
      </div>
    )
  }

  const filtered = items.filter((it) => {
    const q = search.trim()
    if (!q) return true
    return `${it.groomName || ''} ${it.brideName || ''}`.includes(q)
  })

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-xl font-bold text-gray-900">서랍 관리</h1>
            <p className="text-sm text-gray-500">발행 청첩장 {items.length}개</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => load(password)} className="text-sm rounded-lg border border-gray-300 bg-white px-3 py-1.5 hover:bg-gray-50">새로고침</button>
            <Link href="/admin" className="text-sm text-gray-500 hover:text-gray-800">관리자 홈</Link>
          </div>
        </div>

        {/* OUR DAYS 날짜 직접 추가 */}
        <div className="bg-white rounded-xl border border-gray-100 p-4 mb-6">
          <h2 className="text-sm font-bold text-gray-900">OUR DAYS 날짜 직접 추가 <span className="text-gray-400 font-normal">{days.length}</span></h2>
          <p className="text-xs text-gray-500 mt-0.5 mb-3">결제 청첩장이 없는 고객의 예식일을 OUR DAYS에 넣습니다. 공개 화면에는 날짜만 나가고, 이름은 여기서만 보입니다.</p>
          <div className="flex flex-wrap items-center gap-2">
            <input value={dayCouple} onChange={(e) => setDayCouple(e.target.value)} placeholder="신랑 & 신부 이름" maxLength={40} className="w-48 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs focus:outline-none focus:border-gray-900" />
            <input type="date" value={dayDate} onChange={(e) => setDayDate(e.target.value)} className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs text-gray-600 focus:outline-none focus:border-gray-900" />
            <button type="button" disabled={dayBusy || !dayDate} onClick={addOurDay} className="text-xs rounded-lg bg-gray-900 text-white px-3 py-1.5 disabled:opacity-40 ml-auto">
              날짜 추가
            </button>
          </div>
          {days.length > 0 && (
            <ul className="mt-4 divide-y divide-gray-100">
              {days.map((it) => (
                <li key={it.id} className={`flex items-center gap-3 py-2 text-sm ${it.hidden ? 'opacity-50' : ''}`}>
                  <span className="w-24 shrink-0 tabular-nums text-gray-900">{fmtDate(it.weddingDate)}</span>
                  <span className="flex-1 min-w-0 truncate text-gray-600">{it.coupleName || '이름 없음'}</span>
                  {it.hidden && <span className="text-[11px] text-red-500">숨김</span>}
                  <button type="button" disabled={dayBusy} onClick={() => toggleOurDay(it)} className="text-xs text-gray-600 px-2 py-1 rounded hover:bg-gray-50">{it.hidden ? '표시' : '숨김'}</button>
                  <button type="button" disabled={dayBusy} onClick={() => removeOurDay(it)} className="text-xs text-red-500 px-2 py-1 rounded hover:bg-red-50">삭제</button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="신랑 · 신부 이름으로 검색"
          className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm mb-4 focus:outline-none focus:border-gray-900"
        />

        <div className="space-y-3">
          {filtered.map((it) => (
            <div key={it.id} className={`bg-white rounded-xl border ${it.hidden ? 'border-red-200' : 'border-gray-100'} px-4 py-3`}>
              <div className="flex gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-gray-900">{[it.groomName, it.brideName].filter(Boolean).join(' · ') || '이름 미정'}</span>
                    <span className="text-xs text-gray-400">{fmtDate(it.weddingDate)}</span>
                    {it.hidden && <span className="text-[11px] font-semibold text-red-600 bg-red-50 rounded px-1.5 py-0.5">서랍 잠금</span>}
                    {it.longTerm && <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 rounded px-1.5 py-0.5">장기보관</span>}
                    {isExpiredLocked(it) && <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 rounded px-1.5 py-0.5">만료 잠김</span>}
                    <button
                      type="button"
                      disabled={busy === it.id}
                      onClick={() => patch(it.id, { stampHidden: !it.hidden }, it.hidden ? '서랍 잠금 해제됨' : '서랍 잠금됨')}
                      className={`text-xs rounded-lg px-3 py-1.5 ml-auto ${it.hidden ? 'bg-gray-700 text-white' : 'border border-red-300 text-red-600'}`}
                    >
                      {it.hidden ? '잠금 해제' : '서랍 잠금'}
                    </button>
                    <button
                      type="button"
                      disabled={busy === it.id}
                      onClick={() => patch(it.id, { longTerm: !it.longTerm }, it.longTerm ? '장기보관 해제됨' : '장기보관 신청 처리됨')}
                      className={`text-xs rounded-lg px-3 py-1.5 ${it.longTerm ? 'bg-blue-600 text-white' : 'border border-blue-300 text-blue-600'}`}
                      title="예식+30일 후 내 서랍·시크릿 청첩장 접근 허용(장기보관)"
                    >
                      {it.longTerm ? '장기보관 해제' : '장기보관 신청'}
                    </button>
                    {deleteTarget !== it.id && (
                      <button type="button" onClick={() => { setDeleteTarget(it.id); setDeleteText('') }} className="text-[11px] text-red-500 hover:text-red-700 underline">영구 삭제</button>
                    )}
                  </div>

                  {/* 영구 삭제 (되돌릴 수 없음) — 신랑·신부 이름 정확 입력 시에만 실행 */}
                  {deleteTarget === it.id && (
                    <div className="mt-3 p-3 rounded-lg border border-red-200 bg-red-50">
                      <p className="text-xs text-red-700 leading-relaxed">
                        되돌릴 수 없는 <b>영구 삭제</b>입니다. 방명록 · 하객사진 · RSVP · 서랍 등 모든 데이터가 삭제됩니다. (결제 기록은 보존)
                        <br />확인하려면 아래에 <b>{coupleLabel(it) || '이름 없음'}</b> 을(를) 정확히 입력하세요.
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        <input
                          value={deleteText}
                          onChange={(e) => setDeleteText(e.target.value)}
                          placeholder="신랑 · 신부 이름"
                          className="flex-1 min-w-0 rounded-lg border border-red-300 px-3 py-1.5 text-sm focus:outline-none focus:border-red-500"
                        />
                        <button
                          type="button"
                          disabled={busy === it.id || !coupleLabel(it) || deleteText.trim() !== coupleLabel(it)}
                          onClick={() => permanentDelete(it)}
                          className="shrink-0 text-xs rounded-lg bg-red-600 text-white px-3 py-1.5 disabled:opacity-40"
                        >
                          삭제 실행
                        </button>
                        <button type="button" onClick={() => { setDeleteTarget(null); setDeleteText('') }} className="shrink-0 text-xs rounded-lg border border-gray-300 px-3 py-1.5">취소</button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
          {filtered.length === 0 && <p className="text-sm text-gray-400 text-center py-10">해당 청첩장이 없습니다.</p>}
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-sm rounded-full px-4 py-2 shadow-lg">{toast}</div>
      )}
    </div>
  )
}
