/* eslint-disable @next/next/no-img-element -- 업로드한 사진 · 하객 사진(외부 URL)을 그대로 보여 줌 */
'use client'

// Our Drawer — 개인 서랍 새 화면 (OUR DAYS 와 같은 디자인 언어).
// 저장 · 업로드 · 설정은 기존 MineClient 와 같은 API 를 그대로 씀. 예전 화면은 /post-drawer/mine?ui=old
import './ourdrawer.css'
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import Link from 'next/link'
import { Instrument_Serif, Geist } from 'next/font/google'
import { canvasToCompressedBlob } from '@/lib/imageUpload'

const serif = Instrument_Serif({ weight: '400', style: ['normal', 'italic'], subsets: ['latin'], variable: '--od-serif', display: 'swap' })
const sans = Geist({ weight: ['300', '400', '500'], subsets: ['latin'], variable: '--od-sans', display: 'swap' })

/** 선택 이미지를 webp Blob으로 변환(최대 변 1200px). — MineClient 와 같음 */
async function fileToWebp(file: File, maxDim = 1200): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
  const w = Math.max(1, Math.round(bitmap.width * scale))
  const h = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w; canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas 미지원')
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close?.()
  const blob = await canvasToCompressedBlob(canvas, 0.9)
  if (!blob) throw new Error('변환 실패')
  return blob
}

interface Capsule { key: string; label: string; dateIso: string | null; dday: number; unlocked: boolean; recorded: boolean; photo: string | null; message: string | null }
interface InvOverview {
  invitationId: string; archiveSlug: string; label: string; typeLabel: string; weddingDate: string | null; templateId: string
  locked: boolean; hidden: boolean
  share: { shareSlug: string | null; enabled: boolean; hasPassword: boolean; canManage: boolean }
  counts: { messages: number; photos: number } | null
  driveFolderUrl: string | null; publicHidden: boolean; canTogglePublic: boolean; fab: boolean; cover?: string | null; customLabel?: string
}
interface AggMessage { id: string; guestName: string; message: string; source: string | null; createdAt: string; photoUrl?: string | null; images?: number; videos?: number; invitationId: string; invLabel: string }
interface Overview { header: { name: string; weddingDate: string | null; daysMarried: number | null }; capsules: Capsule[]; invitations: InvOverview[]; messages: AggMessage[] }
interface ShareStatus { slug: string | null; enabled: boolean; title: string | null; description: string | null; connected: boolean; accountEmail: string | null; primaryInvitationId: string | null; selectedInvitationId: string | null }

type Src = 'book' | 'rsvp' | 'meet' | 'snap'
const SRC: Record<Src, string> = { book: '청첩장', rsvp: 'RSVP', meet: '모임', snap: '사진' }
const srcOf = (s: string | null): Src => (s === 'rsvp' ? 'rsvp' : s === 'geunnal' ? 'meet' : s === 'photo_share' ? 'snap' : 'book')
const pad = (n: number) => String(n).padStart(2, '0')
const pad3 = (n: number) => String(n).padStart(3, '0')
const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const dstr = (d: Date) => `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`
const fromIso = (s: string) => { const m = s.slice(0, 10).split('-').map(Number); return new Date(m[0], m[1] - 1, m[2]) }
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
const diffDays = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 864e5)
const CAP_TITLE = (key: string): [string, string] => {
  if (key === 'wedding') return ['The', 'wedding']
  if (key === 'd100') return ['100', 'days']
  const n = Number(key.slice(1)); const ord = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth']
  return [ord[n] || `${n}th`, 'year']
}

interface Pt { k: string; date: Date; x: number; y: number }
interface Geo { w: number; c: number; pts: Pt[]; labels: { t: string; strong?: boolean; d: string }[]; fs: number; r0: number; r1: number; hole: [number, number] }

/** 나선: 첫날(가운데) → 끝날(바깥), 점은 길을 따라 같은 간격. 길 위 글자 자리는 비움 (OUR DAYS 와 같은 방식) */
function buildSpiral(w: number, start: Date, until: Date, marks: Map<string, { t: string; strong?: boolean }>): Geo {
  const c = w / 2, narrow = w < 460, r0 = w * .16, r1 = w * .45
  const days: Date[] = []; for (let d = new Date(start); d <= until; d = addDays(d, 1)) days.push(d)
  const N = days.length, fs = narrow ? 11 : 14
  const A = Math.PI * (r1 * r1 - r0 * r0), sp = Math.sqrt(A / (2 * (N + marks.size * 5)))
  const turns = Math.max(1.5, (r1 - r0) / (2 * sp)), T = turns * Math.PI * 2
  const P = (th: number): [number, number] => { const rr = r0 + (r1 - r0) * th / T, a = th - Math.PI / 2; return [c + rr * Math.cos(a), c + rr * Math.sin(a)] }
  const SN = 6000, L = [0], SS: [number, number][] = [P(0)]
  for (let i = 1; i <= SN; i++) { const q = P(T * i / SN); L.push(L[i - 1] + Math.hypot(q[0] - SS[i - 1][0], q[1] - SS[i - 1][1])); SS.push(q) }
  const at = (len: number): [number, number] => { let lo = 0, hi = SN; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (L[mid] < len) lo = mid; else hi = mid } const t = (len - L[lo]) / Math.max(1e-6, L[hi] - L[lo]); return [SS[lo][0] + (SS[hi][0] - SS[lo][0]) * t, SS[lo][1] + (SS[hi][1] - SS[lo][1]) * t] }
  const gl = (t: string) => fs * (t.length * .52 + 1.4)
  let gaps = 0, gapN = 0; days.forEach(d => { const m = marks.get(keyOf(d)); if (m) { gaps += gl(m.t); gapN++ } })
  const step = (L[SN] - gaps) / Math.max(1, N - 1 + gapN)
  let pos = 0; const pts: Pt[] = [], labels: Geo['labels'] = []
  days.forEach((d, i) => {
    const mk = marks.get(keyOf(d))
    if (mk) { const a0 = pos + (i ? step * .5 : 0), a1 = a0 + gl(mk.t); const seg: [number, number][] = []; for (let k = 0; k <= 24; k++) seg.push(at(a0 + (a1 - a0) * k / 24)); if (seg[12][1] > c) seg.reverse()
      labels.push({ ...mk, d: 'M' + seg.map(v => v[0].toFixed(1) + ',' + v[1].toFixed(1)).join(' L') }); pos = a1 + step * .5 }
    else if (i) pos += step
    const [x, y] = at(pos); pts.push({ k: keyOf(d), date: d, x, y })
  })
  // 안쪽 빈자리의 가운데 — 나선이 한쪽으로 감기므로 그림 가운데(c)와 조금 다름. 가운데 글자는 여기에
  const inner = pts.filter(p => Math.hypot(p.x - c, p.y - c) < r0 + (r1 - r0) / turns * .9)
  const hole: [number, number] = inner.length ? [(Math.min(...inner.map(p => p.x)) + Math.max(...inner.map(p => p.x))) / 2, (Math.min(...inner.map(p => p.y)) + Math.max(...inner.map(p => p.y))) / 2] : [c, c]
  return { w, c, pts, labels, fs, hole, r0: narrow ? 1.25 : 1.6, r1: narrow ? 3.6 : 4.8 }
}

export default function OurDrawer({ initialView = 'home' }: { initialView?: 'home' | 'invitations' | 'share' }) {
  const [state, setState] = useState<'loading' | 'auth' | 'empty' | 'ok' | 'error'>('loading')
  const [data, setData] = useState<Overview | null>(null)
  const [caps, setCaps] = useState<Capsule[]>([])
  const [toast, setToast] = useState('')
  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2200) }

  const load = async () => {
    try {
      const res = await fetch('/api/post-drawer/overview', { cache: 'no-store' })
      if (res.status === 401) return setState('auth')
      if (!res.ok) return setState('error')
      const d = (await res.json()) as Overview
      if (!d.invitations || d.invitations.length === 0) return setState('empty')
      setData(d); setCaps(d.capsules || []); setState('ok')
    } catch { setState('error') }
  }
  // eslint-disable-next-line react-hooks/set-state-in-effect -- 처음 한 번 서랍을 불러옴 (MineClient 와 같음)
  useEffect(() => { void load() }, [])

  const cls = `od ${serif.variable} ${sans.variable}`
  if (state !== 'ok' || !data) {
    return (
      <div className={cls}><div className="wrap">
        <div className="top"><Link href="/my-invitations">← 내 청첩장</Link><span>Our Drawer</span></div>
        <div className="state">
          {state === 'loading' ? <p>불러오는 중…</p>
            : state === 'auth' ? <><h1>Our <i>Drawer.</i></h1><p>로그인하면 두 사람의 서랍을 열 수 있어요.</p><Link href="/login" className="tl strong">로그인</Link></>
            : state === 'empty' ? <><h1>Our <i>Drawer.</i></h1><p>청첩장을 결제하면 방명록 · 하객 사진 · 받은 마음을 담는 서랍이 열려요.</p><Link href="/templates" className="tl strong">청첩장 만들기</Link></>
            : <><h1>Our <i>Drawer.</i></h1><p>불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p><button className="tl strong" onClick={() => { setState('loading'); void load() }}>다시 불러오기</button></>}
        </div>
      </div></div>
    )
  }
  return <Drawer cls={cls} data={data} setData={setData} caps={caps} setCaps={setCaps} flash={flash} toast={toast} initialView={initialView} />
}

function Drawer({ cls, data, setData, caps, setCaps, flash, toast, initialView }: {
  cls: string; data: Overview; setData: React.Dispatch<React.SetStateAction<Overview | null>>; caps: Capsule[]; setCaps: (c: Capsule[]) => void
  flash: (m: string) => void; toast: string; initialView: 'home' | 'invitations' | 'share'
}) {
  const { header, invitations, messages } = data
  const today = useMemo(() => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()) }, [])
  const wed = header.weddingDate ? fromIso(header.weddingDate) : null
  const d100 = wed ? addDays(wed, 99) : null
  const msgs = useMemo(() => messages.map(m => ({ ...m, src: srcOf(m.source), date: (() => { const t = new Date(m.createdAt); return new Date(t.getFullYear(), t.getMonth(), t.getDate()) })() })), [messages])
  const byDay = useMemo(() => { const mp = new Map<string, typeof msgs>(); for (const m of msgs) { const k = keyOf(m.date); const a = mp.get(k) || []; a.push(m); mp.set(k, a) } return mp }, [msgs])

  // 필터 (분류 · 청첩장 · 이름)
  const [filter, setFilter] = useState<'all' | Src>('all')
  const [invF, setInvF] = useState('all')
  const [q, setQ] = useState('')
  const ok = useCallback((m: (typeof msgs)[number]) => (filter === 'all' || m.src === filter) && (invF === 'all' || m.invitationId === invF) && (!q || (m.guestName || '').includes(q)), [filter, invF, q])

  // 나선 범위: 첫 마음(또는 예식 30일 전) → 100일(또는 오늘)
  const start = useMemo(() => { const first = msgs.length ? msgs.reduce((a, m) => (m.date < a ? m.date : a), msgs[0].date) : today; const base = wed ? addDays(wed, -30) : addDays(today, -60); return first < base ? first : base }, [msgs, wed, today])
  const until = useMemo(() => { const e = d100 || today; return e > today ? e : today }, [d100, today])
  const marks = useMemo(() => { const mp = new Map<string, { t: string; strong?: boolean }>(); mp.set(keyOf(start), { t: 'Invitations' }); if (wed && wed > start) mp.set(keyOf(wed), { t: 'Wedding' }); const tmr = addDays(today, 1); if (tmr <= until) mp.set(keyOf(tmr), { t: 'Today', strong: true }); if (d100 && d100 <= until && !mp.has(keyOf(d100))) mp.set(keyOf(d100), { t: '100 days' }); return mp }, [start, wed, today, until, d100])

  const artRef = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  useEffect(() => { const el = artRef.current; if (!el) return; const ro = new ResizeObserver(() => setW(Math.max(240, el.clientWidth - parseFloat(getComputedStyle(el).paddingLeft) * 2))); ro.observe(el); return () => ro.disconnect() }, [])
  const geo = useMemo(() => (w ? buildSpiral(w, start, until, marks) : null), [w, start, until, marks])

  // 처음 화면에 들어오면 받은 날의 점이 시간 순서대로 (한 번만)
  const [played, setPlayed] = useState(false)
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    if (played || !artRef.current) return
    const go = () => { setPlayed(true); setTimeout(() => setSettled(true), 2000) }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { go(); return }
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); requestAnimationFrame(() => requestAnimationFrame(go)) } }, { threshold: .3 })
    io.observe(artRef.current); const t = setTimeout(go, 2600)
    return () => { io.disconnect(); clearTimeout(t) }
  }, [played])

  // 선택 · 고리 · 가운데
  const [sel, setSel] = useState<string | null>(null)
  const [hov, setHov] = useState<string | null>(null)
  const [di, setDi] = useState(0)
  const [all, setAll] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [flipped, setFlipped] = useState(false)
  const pool = useMemo(() => (sel ? (byDay.get(sel) || []) : msgs).filter(ok), [sel, byDay, msgs, ok])
  const idx = pool.length ? ((di % pool.length) + pool.length) % pool.length : 0
  const top = pool[idx]
  const [pinnedFlat, setPinnedFlat] = useState<string | null>(null)
  const pinned = all ? pinnedFlat : (top ? keyOf(top.date) : null)
  const showDay = hov || sel || (flipped ? pinned : null)
  const flip = (n: number) => { setFlipped(true); if (n < 0) { setDi(i => i + n); return } setLeaving(true); setTimeout(() => { setLeaving(false); setDi(i => i + n) }, 260) }
  const select = (k: string | null) => { setSel(k); setDi(0); setAll(false) }

  const nearest = (ev: React.PointerEvent | React.MouseEvent, touch = false) => {
    const svg = (ev.currentTarget as SVGSVGElement); if (!geo) return null
    const r = svg.getBoundingClientRect(), sc = geo.w / r.width, x = (ev.clientX - r.left) * sc, y = (ev.clientY - r.top) * sc
    let best: Pt | null = null, bd = 1e9; for (const p of geo.pts) { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = p } }
    const lim = (touch ? 20 : 13) * sc; return bd <= lim * lim ? best : null
  }


  const dPlus = wed ? diffDays(wed, today) : null
  const centerBig = showDay && wed ? (() => { const n = diffDays(wed, fromIso(showDay)); return n === 0 ? 'D-day' : n > 0 ? `D+${n}` : `D${n}` })() : dPlus == null ? '' : dPlus === 0 ? 'D-day' : dPlus > 0 ? `D+${dPlus}` : `D${dPlus}`

  // 처음 들어올 때 ?view=share / invitations → 그 섹션으로
  //   나선이 그려진 뒤(높이가 정해진 뒤)에 한 번만
  const jumped = useRef(false)
  useEffect(() => { if (initialView === 'home' || jumped.current || !geo) return; jumped.current = true; requestAnimationFrame(() => document.getElementById(initialView === 'share' ? 'od-guest' : 'od-invs')?.scrollIntoView({ block: 'start' })) }, [initialView, geo])

  // ── 청첩장별 설정 (MineClient 와 같은 API)
  const [busy, setBusy] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [pwDraft, setPwDraft] = useState<Record<string, string>>({})
  const [editingId, setEditingId] = useState<string | null>(null)
  const [labelDraft, setLabelDraft] = useState('')
  const patchInv = (id: string, patch: Partial<InvOverview>) => setData(d => (d ? { ...d, invitations: d.invitations.map(x => (x.invitationId === id ? { ...x, ...patch, share: { ...x.share, ...(patch.share || {}) } } : x)) } : d))
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://invite.deardrawer.com'
  const copy = async (text: string, k: string) => { try { await navigator.clipboard.writeText(text); setCopied(k); setTimeout(() => setCopied(null), 1600) } catch { flash('복사에 실패했어요') } }
  const settings = async (inv: InvOverview, body: Record<string, unknown>, okMsg: string, patch: Partial<InvOverview>) => {
    setBusy(inv.invitationId)
    try {
      const res = await fetch(`/api/post-drawer/${inv.archiveSlug}/settings`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const j = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) { flash(j.error || '저장 실패'); return }
      patchInv(inv.invitationId, patch); flash(okMsg)
    } catch { flash('저장 실패') } finally { setBusy(null) }
  }
  const savePassword = (inv: InvOverview) => { const pw = (pwDraft[inv.invitationId] || '').trim(); if (pw.length < 4) { flash('비밀번호는 4자 이상이어야 해요'); return } void settings(inv, { sharePassword: pw }, '비밀번호를 설정했어요', { share: { ...inv.share, hasPassword: true } }).then(() => setPwDraft(m => ({ ...m, [inv.invitationId]: '' }))) }
  const saveLabel = async (inv: InvOverview) => {
    setBusy(inv.invitationId)
    try {
      const res = await fetch('/api/post-drawer/label', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ invitationId: inv.invitationId, label: labelDraft }) })
      const j = (await res.json().catch(() => ({}))) as { label?: string; error?: string }
      if (!res.ok) { flash(j.error || '저장 실패'); return }
      const custom = (j.label || '').trim()
      patchInv(inv.invitationId, { label: custom || header.name || inv.typeLabel, customLabel: custom }); setEditingId(null)
    } catch { flash('저장 실패') } finally { setBusy(null) }
  }
  const fabTargets = invitations.filter(i => !i.locked && !i.hidden)
  const toggleFab = async (inv: InvOverview) => {
    setBusy(inv.invitationId)
    try {
      const next = !inv.fab
      const res = await fetch('/api/guest-share/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ invitationId: inv.invitationId, fab: next }) })
      if (!res.ok) { const j = (await res.json().catch(() => ({}))) as { error?: string }; flash(j.error || '변경 실패'); return }
      patchInv(inv.invitationId, { fab: next }); flash(next ? '사진 공유 팝업을 표시해요' : '사진 공유 팝업을 숨겼어요')
    } catch { flash('변경 실패') } finally { setBusy(null) }
  }

  // ── 기념일 (우표) — MineClient 와 같은 API
  const [capKey, setCapKey] = useState<string | null>(null)
  const [capMsg, setCapMsg] = useState('')
  const [capErr, setCapErr] = useState('')
  const [capUploading, setCapUploading] = useState(false)
  const [capSaving, setCapSaving] = useState(false)
  const [capAdding, setCapAdding] = useState(false)
  const capFileRef = useRef<HTMLInputElement>(null)
  const currentCap = capKey ? caps.find(c => c.key === capKey) || null : null
  const capPatch = async (body: Record<string, unknown>) => {
    const res = await fetch('/api/post-drawer/mine/capsule', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const j = (await res.json().catch(() => ({}))) as { capsules?: Capsule[]; error?: string }
    if (!res.ok) { setCapErr(j.error || '저장에 실패했어요.'); return false }
    if (j.capsules) setCaps(j.capsules); return true
  }
  const onCapPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = ''
    if (!file || !capKey) return
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { setCapErr('JPG · PNG · WebP 이미지만 가능해요.'); return }
    const uploadInvId = invitations[0]?.invitationId; if (!uploadInvId) { setCapErr('업로드할 수 없어요.'); return }
    setCapUploading(true); setCapErr('')
    try {
      const blob = await fileToWebp(file)
      const fd = new FormData()
      fd.append('web', new File([blob], 'capsule.webp', { type: blob.type || 'image/webp' }))
      fd.append('invitationId', uploadInvId)
      fd.append('imageId', capKey === 'wedding' ? 'drawer-stamp' : `capsule-${capKey}`)
      const up = await fetch('/api/upload', { method: 'POST', body: fd })
      const ud = (await up.json().catch(() => ({}))) as { webUrl?: string; error?: string }
      if (!up.ok || !ud.webUrl) { setCapErr(ud.error || '업로드에 실패했어요.'); return }
      await capPatch({ milestone: capKey, photo: `${ud.webUrl}${ud.webUrl.includes('?') ? '&' : '?'}t=${Date.now()}` })
    } catch { setCapErr('업로드에 실패했어요.') } finally { setCapUploading(false) }
  }
  const yearCaps = caps.filter(c => /^y\d+$/.test(c.key))
  const canAddYear = yearCaps.length < 30 && (yearCaps.length === 0 || yearCaps[yearCaps.length - 1].recorded)

  // ── 하객 사진 공유 (CoupleGuestShareCard 와 같은 API)
  const [gs, setGs] = useState<ShareStatus | null>(null)
  const [gsTitle, setGsTitle] = useState('')
  const [gsDesc, setGsDesc] = useState('')
  const [gsBusy, setGsBusy] = useState(false)
  const [gsEditing, setGsEditing] = useState(false)
  const loadGs = useCallback(async () => { try { const r = await fetch('/api/post-drawer/mine/guest-share', { cache: 'no-store' }); if (!r.ok) return; const d = (await r.json()) as ShareStatus; setGs(d); setGsTitle(d.title || ''); setGsDesc(d.description || '') } catch { /* ignore */ } }, [])
  useEffect(() => { void loadGs() }, [loadGs])
  const gsSave = async (body: Record<string, unknown>): Promise<boolean> => { setGsBusy(true); try { const r = await fetch('/api/post-drawer/mine/guest-share', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); await loadGs(); return r.ok } catch { return false } finally { setGsBusy(false) } }
  const gsUrl = gs?.slug ? `${origin}/photo/${gs.slug}` : ''
  const connectUrl = gs?.primaryInvitationId ? `/api/cloud/google/connect?invitationId=${gs.primaryInvitationId}&returnTo=${encodeURIComponent('/post-drawer/mine?view=share')}` : null

  const total = msgs.length, okCount = msgs.filter(ok).length
  const tag = (k: string) => (wed && k === keyOf(wed) ? '우리의 결혼식' : d100 && k === keyOf(d100) ? '100일' : k === keyOf(today) ? '오늘' : '')
  const card = (m: (typeof msgs)[number], extra: Record<string, unknown>, className = '') => (
    <article key={m.id} className={`card ${m.src} ${className}`} {...extra}>
      <div className="card-top"><b>{SRC[m.src]}</b><span>{dstr(m.date)}</span></div>
      {m.message ? <p className="card-msg">{m.message}</p> : m.photoUrl ? <img className="card-ph" src={m.photoUrl} alt="" referrerPolicy="no-referrer" /> : <p className="card-msg">{m.images ? `사진 ${m.images}장` : ''}{m.videos ? ` · 영상 ${m.videos}개` : ''}</p>}
      <div className="card-from"><span>From <b>{m.guestName || '익명'}</b></span><span>{m.invLabel}</span></div>
    </article>
  )
  const vis = pool.length ? [0, 1, 2].slice(0, Math.min(3, pool.length)).map(o => pool[(idx + o) % pool.length]) : []

  return (
    <div className={cls}><div className="wrap">
      <div className="top"><Link href="/my-invitations">← 내 청첩장</Link><span>Dear Drawer · Our Drawer</span></div>
      <header className="band g12">
        <h1 className="ttl">Our <i>Drawer.</i></h1>
        <div className="meta m1"><span className="k">Couple</span><p className={`v ${/[가-힣]/.test(header.name || '') ? 'ko' : 'serif'}`}>{header.name || '우리의 서랍'}</p></div>
        <div className="meta m2"><span className="k">Wedding</span><p className="v">{wed ? dstr(wed) : '—'}</p>{dPlus != null && <p className="s">{dPlus < 0 ? `예식까지 D-${-dPlus}` : dPlus === 0 ? '오늘 결혼' : `결혼 ${dPlus}일째`}</p>}</div>
      </header>

      <div className="main g12">
        <div className="mod-time">
          <div className="mod-h"><span>Timeline</span><span>{dstr(start)} — {dstr(until)}</span></div>
          <div className="art" ref={artRef}>
            {/* 원 그림과 같은 크기의 틀 — 가운데 글자는 이 틀의 정중앙(재지 않고 CSS로 고정) */}
            <div className="art-in">
            {geo && (
              <svg viewBox={`0 0 ${geo.w} ${geo.w}`} className={`${played ? 'played' : ''} ${settled ? 'settled' : ''}`} aria-label="청첩장을 보낸 날부터의 기록"
                onPointerMove={e => { if (e.pointerType !== 'mouse') return; const p = nearest(e); setHov(p ? p.k : null) }}
                onPointerLeave={() => setHov(null)}
                onClick={e => { const p = nearest(e, true); select(p ? p.k : null) }}>
                {geo.labels.map((l, j) => (<g key={j}><path id={`odp${j}`} d={l.d} fill="none" /><text className={`lbl${l.strong ? ' k2' : ''}`} fontSize={l.strong ? geo.fs * .9 : geo.fs} dominantBaseline="central"><textPath href={`#odp${j}`} startOffset="50%" textAnchor="middle">{l.t}</textPath></text></g>))}
                {(() => { let gi = 0; const nGot = geo.pts.filter(p => byDay.has(p.k)).length; return geo.pts.map(p => {
                  const got = byDay.get(p.k), isWed = wed && p.k === keyOf(wed), isAnn = d100 && p.k === keyOf(d100)
                  const c = [ 'd', p.date > today ? 'fut' : '', hov === p.k ? 'hov' : '', sel === p.k ? 'sel' : '' ]
                  if (isWed) return <circle key={p.k} className={[...c, 'wed'].join(' ')} cx={p.x} cy={p.y} r={geo.r1 * 1.2} />
                  if (isAnn) return <circle key={p.k} className={[...c, 'ann'].join(' ')} cx={p.x} cy={p.y} r={geo.r1} />
                  if (got) { const cnt: Record<string, number> = {}; for (const m of got) cnt[m.src] = (cnt[m.src] || 0) + 1; const dom = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0]
                    return <circle key={p.k} className={[...c, 'got', dom, got.some(ok) ? '' : 'nomatch'].join(' ')} cx={p.x} cy={p.y} r={geo.r1} style={{ ['--s0' as string]: (geo.r0 / geo.r1).toFixed(3), ['--dl' as string]: `${Math.round(gi++ / Math.max(1, nGot) * 1300)}ms` }} /> }
                  return <circle key={p.k} className={c.join(' ')} cx={p.x} cy={p.y} r={geo.r0} />
                }) })()}
                {(() => { const t = geo.pts.find(p => p.k === keyOf(today)); return t ? <circle className="ring" cx={t.x} cy={t.y} r={geo.r1} /> : null })()}
                {(() => { const pp = pinned && geo.pts.find(p => p.k === pinned); return pp ? <circle className="pin" cx={pp.x} cy={pp.y} r={geo.r1 * 2.3} /> : null })()}
              </svg>
            )}
            <div className="center" style={geo ? { left: `${(geo.hole[0] / geo.w) * 100}%`, top: `${(geo.hole[1] / geo.w) * 100}%` } : undefined}>
              <div className="c-big">{centerBig}</div>
              <div className="c-slot">{showDay ? <p className="c-date">{dstr(fromIso(showDay))}</p> : <span className="c-sub">Our Drawer</span>}</div>
            </div>
            </div>
          </div>
        </div>

        <div className="mod-hearts">
          <div className="mod-h"><span>Received hearts</span><span className="n">{okCount === total ? total : `${okCount} / ${total}`}</span></div>
          <div className="hf">
            <label className="sr" htmlFor="od-inv">청첩장</label>
            <select id="od-inv" value={invF} onChange={e => { setInvF(e.target.value); setDi(0) }}><option value="all">모든 청첩장</option>{invitations.map(i => <option key={i.invitationId} value={i.invitationId}>{i.label}</option>)}</select>
            <label className="sr" htmlFor="od-q">이름 찾기</label>
            <input id="od-q" type="search" placeholder="이름 찾기" autoComplete="off" value={q} onChange={e => { setQ(e.target.value.trim()); setDi(0) }} />
          </div>
          <div className="day"
            onPointerDown={e => { (e.currentTarget as HTMLElement).dataset.sx = String(e.clientX) }}
            onPointerUp={e => { const sx = Number((e.currentTarget as HTMLElement).dataset.sx); delete (e.currentTarget as HTMLElement).dataset.sx; if (!all && Number.isFinite(sx) && Math.abs(e.clientX - sx) > 40) flip(e.clientX < sx ? 1 : -1) }}>
            <p className="day-h">{sel ? <>{dstr(fromIso(sel))}{tag(sel) && <> · <em>{tag(sel)}</em></>}{pool.length > 0 && <> · <em>{pool.length}</em></>}</> : '최근 받은 마음'}</p>
            {!pool.length ? <p className="day-h empty">{q || invF !== 'all' || filter !== 'all' ? '찾는 마음이 없어요' : sel ? '이날 받은 마음은 없어요' : '아직 받은 마음이 없어요'}</p>
              : all ? <div className="allc">{pool.map(m => card(m, { onClick: () => { setPinnedFlat(keyOf(m.date)); setFlipped(true) } }, `flat${pinnedFlat === keyOf(m.date) ? ' on' : ''}`))}</div>
              : <div className="stack">{vis.map((m, i) => card(m, { 'data-pos': i, onClick: i === 0 ? () => flip(1) : undefined }, i === 0 && leaving ? 'leave' : '')).reverse()}</div>}
            {!all && pool.length > 1 && <div className="stack-nav"><span>{pad3(idx + 1)} / {pad3(pool.length)}</span><button aria-label="이전" onClick={() => flip(-1)}>←</button><button aria-label="다음" onClick={() => flip(1)}>→</button></div>}
            <div className={`keys${filter !== 'all' ? ' filtering' : ''}`}>
              {(Object.keys(SRC) as Src[]).map(s => <button key={s} className={filter === s ? 'on' : ''} data-f={s} onClick={() => { setFilter(f => (f === s ? 'all' : s)); setDi(0) }}><i style={{ background: `var(--c-${s})` }} />{SRC[s]}</button>)}
              <button className="all" onClick={() => { setAll(a => !a); setSel(null); setPinnedFlat(null) }}>{all ? '한 장씩 보기' : `전체보기 ${pool.length}`}</button>
            </div>
          </div>
        </div>
      </div>

      <section className="sec g12">
        <div className="sec-l"><h2><i>Anniversaries.</i></h2><p>결혼식부터 100일 · 1년 · 2년, 해마다 그날의 사진과 한마디를 남겨요</p></div>
        <div className="sec-r">
          <div className="anns">
            {caps.map(c => { const d = c.dateIso ? fromIso(c.dateIso) : null, [a, b] = CAP_TITLE(c.key)
              return <button key={c.key} className="an" disabled={!c.unlocked} onClick={() => { setCapKey(c.key); setCapMsg(c.message || ''); setCapErr('') }}>
                <div className="ph">{c.photo ? <img src={c.photo} alt="" /> : c.unlocked ? <span className="plus">+</span> : <span className="o" />}</div>
                <h3>{a} <i>{b}</i></h3>
                <p><b>{d ? dstr(d) : ''}</b>{c.recorded ? (c.message ? `“${c.message}”` : '기록됨') : c.unlocked ? '기록 가능' : `D-${c.dday}`}</p>
              </button> })}
            {canAddYear && <button className="an" disabled={capAdding} onClick={async () => { setCapAdding(true); await capPatch({ addYear: true }); setCapAdding(false) }}><div className="ph"><span className="plus">+</span></div><h3><i>Add</i></h3><p><b>해마다</b>{capAdding ? '추가 중…' : '다음 해 기록'}</p></button>}
          </div>
          {currentCap && (
            <div className="cap-ed">
              <div className="ce-h"><span>{CAP_TITLE(currentCap.key).join(' ')} · {currentCap.dateIso ? dstr(fromIso(currentCap.dateIso)) : ''}</span><button className="tl" onClick={() => { if (!capSaving && !capUploading) setCapKey(null) }}>닫기</button></div>
              <div className="ce-b">
                <div className="ce-ph">{currentCap.photo ? <img src={currentCap.photo} alt="" /> : <span>사진 없이<br />남긴 기록</span>}</div>
                <div className="ce-r">
                  <div className="ce-act">
                    <button className="tl" disabled={capUploading || capSaving} onClick={() => capFileRef.current?.click()}>{capUploading ? '업로드 중…' : currentCap.photo ? '사진 변경' : '사진 추가'}</button>
                    {currentCap.photo && <button className="tl" disabled={capUploading || capSaving} onClick={() => void capPatch({ milestone: currentCap.key, removePhoto: true })}>사진 삭제</button>}
                    <input ref={capFileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={onCapPhoto} />
                  </div>
                  <label className="sr" htmlFor="od-cap">한마디</label>
                  <textarea id="od-cap" maxLength={80} rows={3} value={capMsg} placeholder="그날의 마음을 한마디로 남겨보세요." onChange={e => setCapMsg(e.target.value)} />
                  <div className="ce-foot"><span>{capMsg.length} / 80</span><button className="tl strong" disabled={capSaving || capMsg === (currentCap.message ?? '')} onClick={async () => { setCapSaving(true); setCapErr(''); const okk = await capPatch({ milestone: currentCap.key, message: capMsg }); setCapSaving(false); if (okk) setCapKey(null) }}>{capSaving ? '저장 중…' : '한마디 저장'}</button></div>
                  {capErr && <p className="err">{capErr}</p>}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="sec g12" id="od-invs">
        <div className="sec-l"><h2>Our <i>invitations.</i></h2><p>청첩장별 시크릿 링크 · 비밀번호 · 공개 여부</p></div>
        <div className="sec-r"><div className="ivr">
          {invitations.map(inv => {
            const wd = inv.weddingDate ? fromIso(inv.weddingDate) : null, pwOpen = wd ? today > wd : false
            return (
              <div className="iv" key={inv.invitationId}>
                <div className="iv-th">{inv.cover ? <img src={inv.cover} alt="" loading="lazy" referrerPolicy="no-referrer" /> : inv.typeLabel}</div>
                <div>
                  <div className="iv-t">
                    {editingId === inv.invitationId ? <>
                      <input className="ln" autoFocus value={labelDraft} maxLength={40} placeholder={header.name || inv.typeLabel} aria-label="청첩장 이름" onChange={e => setLabelDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') void saveLabel(inv); if (e.key === 'Escape') setEditingId(null) }} />
                      <button className="tl strong" disabled={busy === inv.invitationId} onClick={() => void saveLabel(inv)}>저장</button><button className="tl" onClick={() => setEditingId(null)}>취소</button>
                    </> : <>
                      <b>{inv.label}</b><span className="tag">{inv.typeLabel}</span>
                      {inv.locked && <span className="tag warn">만료 잠김</span>}{inv.hidden && <span className="tag warn">관리자 잠금</span>}
                      <button className="tl mute" onClick={() => { setEditingId(inv.invitationId); setLabelDraft(inv.customLabel || '') }}>이름 변경</button>
                    </>}
                  </div>
                  <p className="iv-m">{wd ? `${dstr(wd)} · ` : ''}{inv.counts ? `받은 마음 ${inv.counts.messages} · 사진 ${inv.counts.photos}장` : inv.locked ? '보관 기간 종료' : inv.hidden ? '열람 불가' : ''}</p>
                  {inv.locked ? <p className="note" style={{ marginTop: 10 }}>예식 후 30일이 지나 잠겼어요. 소장 서비스를 신청하면 다시 열려요.</p> : inv.hidden ? null : <>
                    {inv.share.shareSlug && <div className="iv-r"><span className="kk">시크릿 청첩장 링크</span><span className="url">{origin.replace(/^https?:\/\//, '')}/s/{inv.share.shareSlug}</span><span className="acts"><button className="tl" onClick={() => void copy(`${origin}/s/${inv.share.shareSlug}`, inv.invitationId)}>{copied === inv.invitationId ? '복사됨' : '복사'}</button><a className="tl" href={`/s/${inv.share.shareSlug}`} target="_blank" rel="noopener noreferrer">열기</a></span></div>}
                    {inv.share.canManage && <div className="iv-r"><span className="kk">비밀번호<span className={`st${inv.share.hasPassword ? ' on' : ''}`}>{inv.share.hasPassword ? '설정됨' : '없음'}</span></span>
                      {pwOpen ? <><input className="ln" type="password" aria-label="비밀번호" value={pwDraft[inv.invitationId] || ''} placeholder={inv.share.hasPassword ? '새 비밀번호(4자 이상)' : '비밀번호(4자 이상)'} onChange={e => setPwDraft(m => ({ ...m, [inv.invitationId]: e.target.value }))} /><span className="acts"><button className="tl strong" disabled={busy === inv.invitationId} onClick={() => savePassword(inv)}>설정</button>{inv.share.hasPassword && <button className="tl" disabled={busy === inv.invitationId} onClick={() => void settings(inv, { removePassword: true }, '비밀번호를 해제했어요', { share: { ...inv.share, hasPassword: false } })}>해제</button>}</span></>
                        : <span className="note">비밀번호는 예식 다음날부터 설정할 수 있어요.</span>}</div>}
                    {inv.canTogglePublic && <div className="iv-r"><span className="kk">기존 청첩장 공개<span className={`st${inv.publicHidden ? '' : ' on'}`}>{inv.publicHidden ? '비공개' : '공개 중'}</span></span><span className="note">하객에게 공유한 청첩장 링크 열기 · 닫기</span><span className="acts"><button className="tl" disabled={busy === inv.invitationId} onClick={() => void settings(inv, { publicHidden: !inv.publicHidden }, !inv.publicHidden ? '비공개로 전환했어요' : '다시 공개했어요', { publicHidden: !inv.publicHidden })}>{inv.publicHidden ? '다시 공개' : '비공개로'}</button></span></div>}
                  </>}
                </div>
              </div>
            )
          })}
        </div></div>
      </section>

      <section className="sec g12" id="od-guest">
        <div className="sec-l"><h2>Guest <i>photos.</i></h2><p>링크 하나로 하객에게 사진을 받아요. 받은 사진은 연결한 Google Drive 폴더에 모여요</p></div>
        <div className="sec-r">{!gs ? <p className="note">불러오는 중…</p> : <div className="rows2">
          {/* 하객 사진 받기 — 켜져 있을 때만 링크 · 복사 · 미리보기 */}
          <div className="r2"><span className="kk">하객 사진 받기<span className={`st${gs.enabled ? ' on' : ''}`}>{gs.enabled ? '켜짐' : '꺼짐'}</span></span>
            {gs.enabled && gsUrl && <span className="url">{gsUrl.replace(/^https?:\/\//, '')}</span>}
            <span className="acts">
              {gs.enabled && gsUrl && <button className="tl" onClick={() => void copy(gsUrl, 'gs')}>{copied === 'gs' ? '복사됨' : '복사'}</button>}
              {gsUrl && <a className="tl" href={`${gsUrl}?preview=1`} target="_blank" rel="noopener noreferrer">미리보기</a>}
              <button className={`sw${gs.enabled ? ' on' : ''}`} role="switch" aria-checked={gs.enabled} aria-label="하객 사진 받기" disabled={gsBusy} onClick={() => void gsSave({ enabled: !gs.enabled })} />
            </span></div>
          <div className="r2"><span className="kk">Google Drive<span className={`st${gs.connected ? ' on' : ''}`}>{gs.connected ? '연결됨' : '연결 안 됨'}</span></span>
            {gs.connected && gs.accountEmail && <span className="note">{gs.accountEmail}</span>}
            {!gs.connected && <span className="acts">{connectUrl ? <a className="tl strong" href={connectUrl}>연결</a> : <span className="note">결제 청첩장 필요</span>}</span>}</div>
          {/* 문구 — 평소엔 지금 문구만, '바꾸기'를 누르면 입력칸 */}
          {gs.enabled && <div className="r2"><span className="kk">사진 받기 페이지 문구</span>
            {gsEditing
              ? <span className="ins"><label className="gs-f"><span>제목</span><input className="ln" maxLength={40} value={gsTitle} placeholder="저희 결혼식에서 찍은 사진과 영상을 보내 주세요" onChange={e => setGsTitle(e.target.value)} /></label><label className="gs-f"><span>설명</span><input className="ln" maxLength={120} value={gsDesc} placeholder="보내 주신 사진과 영상은 저희 둘만 볼 수 있어요." onChange={e => setGsDesc(e.target.value)} /></label></span>
              : <span className="note gs-txt"><span className="gs-f"><span>제목</span>{gs.title || '저희 결혼식에서 찍은 사진과 영상을 보내 주세요'}</span><span className="gs-f"><span>설명</span>{gs.description || '보내 주신 사진과 영상은 저희 둘만 볼 수 있어요.'}</span></span>}
            <span className="acts">{gsEditing
              ? <><button className="tl" disabled={gsBusy} onClick={() => { setGsTitle(gs.title || ''); setGsDesc(gs.description || ''); setGsEditing(false) }}>취소</button><button className="tl strong" disabled={gsBusy} onClick={async () => { if (await gsSave({ title: gsTitle, description: gsDesc })) { setGsEditing(false); flash('문구를 저장했어요') } else flash('저장하지 못했어요') }}>저장</button></>
              : <button className="tl" onClick={() => setGsEditing(true)}>바꾸기</button>}</span></div>}
          {/* 청첩장에 사진 공유 팝업 — 청첩장마다 스위치 */}
          {fabTargets.length > 0 && <div className="r2"><span className="kk">청첩장에 사진 공유 팝업</span>
            <span className="fabs">{fabTargets.map(i => <span key={i.invitationId} className="fab-i"><span>{i.label}{i.label !== i.typeLabel && <span className="tag">{i.typeLabel}</span>}{(() => {
              // 같은 이름이 둘 이상이면 옆에 작게 — 예식일이 다르면 날짜, 같으면 위 청첩장 목록 순서대로 1, 2…
              const same = fabTargets.filter(o => o.label === i.label && o.typeLabel === i.typeLabel)
              if (same.length < 2) return null
              const d = (i.weddingDate || '').slice(0, 10)
              const byDate = d && same.filter(o => (o.weddingDate || '').slice(0, 10) === d).length === 1
              return <span className="note"> {byDate ? d.replace(/-/g, '.') : same.indexOf(i) + 1}</span>
            })()}</span><button className={`sw${i.fab ? ' on' : ''}`} role="switch" aria-checked={!!i.fab} aria-label={`${i.label} 사진 공유 팝업`} disabled={busy === i.invitationId} onClick={() => void toggleFab(i)} /></span>)}</span></div>}
        </div>}</div>
      </section>

      <div className="foot"><p>이 서랍은 두 사람만 볼 수 있어요.</p><span className="mark">dear drawer</span></div>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div></div>
  )
}
