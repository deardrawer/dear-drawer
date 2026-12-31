'use client'

// OUR DAYS — 공개 페이지 (시안 our-days 를 그대로 옮김). 점 = 디어드로어와 함께한 · 함께할 예식일(날짜만, 개인 정보 없음)
// 나선: 디어드로어 시작일(가운데) → 오늘 → 예약된 예식이 있는 해 끝(바깥). 옆의 점은 언제나 전날 · 다음 날
import './ourdays.css'
import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { Instrument_Serif, Geist } from 'next/font/google'

const serif = Instrument_Serif({ weight: '400', style: ['normal', 'italic'], subsets: ['latin'], variable: '--od-serif', display: 'swap' })
const sans = Geist({ weight: ['300', '400', '500'], subsets: ['latin'], variable: '--od-sans', display: 'swap' })

interface Props {
  dates: string[]
  start: string
  own: { date: string; slug: string | null } | null
}
interface P { y: number; m: number; d: number; k: string; s: number; x: number; yy: number }
interface Label { t: string; year?: boolean; today?: boolean; s?: number; d: string; mx: number; my: number; ang: number }
interface Geo { w: number; c: number; pts: P[]; labels: Label[]; fs: number; r0d: number; r1d: number }

const DOW = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']
const SEA = ['', 'Spring', 'Summer', 'Autumn', 'Winter']
const SEASON = (m: number) => (m >= 2 && m <= 4 ? 1 : m >= 5 && m <= 7 ? 2 : m >= 8 && m <= 10 ? 3 : 4)
const pad = (n: number) => String(n).padStart(2, '0')
const key = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`
const dim = (y: number, m: number) => new Date(y, m + 1, 0).getDate()
const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }

export default function OurDays({ dates, start, own }: Props) {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const dv = rootRef.current?.querySelector<HTMLDivElement>('.dv'); if (!dv) return
    const q = <T extends Element = HTMLElement>(s: string) => dv.querySelector<T>(s)
    const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const from = parse(start)
    const set = new Set(dates)
    // 잘못 입력된 먼 연도(예: 2099)로 길이 끝없이 늘어나지 않게 올해+2년까지만
    const lastYear = Math.min(today.getFullYear() + 2, dates.length ? Math.max(...dates.map((d) => +d.slice(0, 4))) : today.getFullYear())
    const until = new Date(Math.max(today.getFullYear() + 1, lastYear), 11, 31)
    const OWN = own?.date || ''
    const logged = !!own
    const S = { played: false, sel: null as string | null }
    let geo: Geo | null = null, nodes: SVGCircleElement[] = []

    function geometry(w: number): Geo {
      const c = w / 2, narrow = w < 460, r0 = w * .15, r1 = w * .45
      const days: { y: number; m: number; d: number }[] = []
      for (let dt = new Date(from); dt <= until; dt.setDate(dt.getDate() + 1)) days.push({ y: dt.getFullYear(), m: dt.getMonth(), d: dt.getDate() })
      const N = days.length
      const marks = new Map<number, { t: string; year?: boolean; today?: boolean; s?: number }>()
      const thisYear = today.getFullYear()
      days.forEach((p, i) => { if ((i === 0 && p.y !== thisYear) || (i > 0 && p.m === 0 && p.d === 1)) marks.set(i, { t: String(p.y), year: true }) })
      const tIdx = days.findIndex((p) => p.y === today.getFullYear() && p.m === today.getMonth() && p.d === today.getDate())
      for (const [m, sea] of [[2, 1], [5, 2], [8, 3], [11, 4]]) { let last = -1; days.forEach((p, i) => { if (p.m === m && p.d === 1 && i <= tIdx) last = i }); if (last > 0 && !marks.has(last)) marks.set(last, { t: SEA[sea], s: sea }) }
      if (tIdx >= 0 && tIdx + 1 < days.length && !marks.has(tIdx + 1)) marks.set(tIdx + 1, { t: 'Today', today: true })
      const A = Math.PI * (r1 * r1 - r0 * r0)
      const sp = Math.sqrt(A / (2 * (N + marks.size * 4)))
      const fs = Math.max(9, Math.min(narrow ? 11 : 14, sp * .62))
      const turns = (r1 - r0) / (2 * sp), T = turns * Math.PI * 2
      const Pt = (th: number): [number, number] => { const r = r0 + (r1 - r0) * th / T, a = th - Math.PI / 2; return [c + r * Math.cos(a), c + r * Math.sin(a)] }
      const SN = Math.max(6000, Math.round(turns * 900)), L = [0], SS: [number, number][] = [Pt(0)]
      for (let i = 1; i <= SN; i++) { const v = Pt(T * i / SN); L.push(L[i - 1] + Math.hypot(v[0] - SS[i - 1][0], v[1] - SS[i - 1][1])); SS.push(v) }
      const total = L[SN]
      const at = (len: number): [number, number] => { let lo = 0, hi = SN; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (L[mid] < len) lo = mid; else hi = mid } const t = (len - L[lo]) / Math.max(1e-6, L[hi] - L[lo]); return [SS[lo][0] + (SS[hi][0] - SS[lo][0]) * t, SS[lo][1] + (SS[hi][1] - SS[lo][1]) * t] }
      const gapLen = (t: string) => fs * (t.length * .56 + 1.4)
      const gaps = [...marks.values()].reduce((a, m) => a + gapLen(m.t), 0)
      const step = (total - gaps) / (N - 1 + marks.size)
      let pos = 0
      const pts: P[] = [], labels: Label[] = []
      days.forEach((p, i) => {
        const mk = marks.get(i)
        if (mk) {
          const g = gapLen(mk.t), a0 = pos + (i ? step * .5 : 0), a1 = a0 + g
          const seg: [number, number][] = []; for (let k = 0; k <= 24; k++) seg.push(at(a0 + (a1 - a0) * k / 24))
          const midP = seg[12]; if (midP[1] > c) seg.reverse()
          labels.push({ ...mk, d: 'M' + seg.map((v) => v[0].toFixed(1) + ',' + v[1].toFixed(1)).join(' L'), mx: midP[0], my: midP[1], ang: Math.atan2(seg[24][1] - seg[0][1], seg[24][0] - seg[0][0]) })
          pos = a1 + step * .5
        } else if (i) pos += step
        const [x, yy] = at(pos)
        pts.push({ y: p.y, m: p.m, d: p.d, k: key(p.y, p.m, p.d), s: SEASON(p.m), x, yy })
      })
      const k = Math.min(1, step / 12)
      return { w, c, pts, labels, fs, r0d: Math.max(.8, (narrow ? 1.2 : 1.55) * Math.sqrt(k)), r1d: Math.max(1.9, (narrow ? 3.3 : 4.6) * Math.sqrt(k)) }
    }
    const isFuture = (p: { y: number; m: number; d: number }) => new Date(p.y, p.m, p.d) > today
    const kind = (p: P) => (set.has(p.k) ? (isFuture(p) ? 'up' : 'rec') : isFuture(p) ? 'fut' : '')

    function drawArt() {
      const box = q('#od-art-in'); if (!box) return
      const w = Math.max(240, box.clientWidth)
      const g = geometry(w); geo = g
      const recs = g.pts.filter((p) => kind(p) === 'rec').length
      let i = 0, dots = ''
      for (const p of g.pts) {
        const k = kind(p), mine = logged && p.k === OWN, cx = p.x.toFixed(1), cy = p.yy.toFixed(1)
        if (k === 'rec' || k === 'up') dots += `<circle class="d rec${k === 'up' ? ' up' : ''} s${p.s}${mine ? ' own' : ''}" data-k="${p.k}" cx="${cx}" cy="${cy}" r="${g.r1d}" style="--s0:${(g.r0d / g.r1d).toFixed(3)};--dl:${Math.round(i++ / Math.max(1, recs) * 1300)}ms"/>`
        else dots += `<circle class="d s${p.s}${k ? ' ' + k : ''}" data-k="${p.k}" cx="${cx}" cy="${cy}" r="${g.r0d}"/>`
      }
      const sea = g.labels.map((l, j) => `<path id="odsp${j}" d="${l.d}" fill="none"/><text class="${l.year ? 'yr-mark' : l.today ? 'today-mark' : 'season'}"${l.s ? ` data-s="${l.s}"` : ''} font-size="${l.year || l.today ? g.fs * .92 : g.fs}" dominant-baseline="central"><textPath href="#odsp${j}" startOffset="50%" text-anchor="middle">${l.t}</textPath></text>`).join('')
      box.querySelector('svg')?.remove()
      box.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 ${w} ${w}" class="${S.played ? 'played settled' : ''}" aria-label="디어드로어가 함께한 날들">${sea}${dots}</svg>`)
      nodes = [...box.querySelectorAll<SVGCircleElement>('circle.d')]
      if (S.sel) mark(S.sel, false)
      observe()
    }

    let io: IntersectionObserver | null = null
    const timers: number[] = []
    function observe() {
      const svg = q('#od-art-in svg'); if (!svg || S.played) return
      io?.disconnect()
      const play = () => { if (S.played) return; S.played = true; q('#od-art-in svg')?.classList.add('played'); timers.push(window.setTimeout(() => q('#od-art-in svg')?.classList.add('settled'), 2000)); io?.disconnect() }
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) { play(); return }
      io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting && e.intersectionRatio > .3)) requestAnimationFrame(() => requestAnimationFrame(play)) }, { threshold: [0, .3, .6] })
      io.observe(svg); timers.push(window.setTimeout(play, 2600))
    }

    function nearest(ev: PointerEvent | MouseEvent) {
      const svg = q('#od-art-in svg'); if (!svg || !geo) return null
      const r = svg.getBoundingClientRect(), sc = geo.w / r.width, x = (ev.clientX - r.left) * sc, y = (ev.clientY - r.top) * sc
      let best: P | null = null, bd = 1e9
      for (const p of geo.pts) { const d = (p.x - x) ** 2 + (p.yy - y) ** 2; if (d < bd) { bd = d; best = p } }
      const lim = ((ev as PointerEvent).pointerType === 'touch' ? 20 : 13) * sc
      return bd <= lim * lim ? best : null
    }
    const nodeOf = (k: string) => q<SVGCircleElement>(`#od-art-in circle[data-k="${k}"]`)
    function describe(k: string) {
      if (parse(k) > today) { if (logged && k === OWN) return '우리의 결혼식 · 디어드로어와 함께할 날'; return set.has(k) ? '디어드로어와 함께할 날' : '' }
      if (logged && k === OWN) return '우리의 결혼식 · 디어드로어가 함께한 날'
      return set.has(k) ? '디어드로어가 함께한 날' : ''
    }
    let hov: string | null = null, raf = 0, mouse: { x: number; y: number } | null = null, curM = -1
    function hover(p: P | null) {
      if (hov && (!p || hov !== p.k)) { nodeOf(hov)?.classList.remove('hov'); hov = null }
      const svg = q('#od-art-in svg')
      if (!p) { svg?.classList.remove('live'); curM = -1; if (S.sel) showRead(S.sel); else clearRead(); return }
      hov = p.k; nodeOf(p.k)?.classList.add('hov'); svg?.classList.add('live'); showRead(p.k)
      if (curM !== p.m && geo) { curM = p.m; const g = geo; nodes.forEach((n, i) => n.classList.toggle('cur', g.pts[i].m === p.m)) }
      tick()
    }
    function tick() {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        if (!geo || !mouse || !q('#od-art-in svg')?.classList.contains('settled')) return
        const R = geo.w * .12
        for (let i = 0; i < nodes.length; i++) {
          const p = geo.pts[i], d = Math.hypot(p.x - mouse.x, p.yy - mouse.y), f = d < R ? (1 - d / R) ** 2 : 0
          const v = (1 + f * (nodes[i].classList.contains('rec') ? .55 : 1.5)).toFixed(3)
          const n = nodes[i] as SVGCircleElement & { _ls?: string }
          if (n._ls !== v) { n._ls = v; n.style.setProperty('--ls', v) }
        }
      })
    }
    function lensAt(ev: PointerEvent) { const svg = q('#od-art-in svg'); if (!svg || !geo) return; const r = svg.getBoundingClientRect(), sc = geo.w / r.width; mouse = { x: (ev.clientX - r.left) * sc, y: (ev.clientY - r.top) * sc }; tick() }
    function lensOff() { mouse = null; nodes.forEach((n) => { const m = n as SVGCircleElement & { _ls?: string }; if (m._ls !== '1') { m._ls = '1'; m.style.setProperty('--ls', '1') } }) }
    const CAP0 = '<span class="lg"><i></i>디어드로어가 함께한 날</span><span class="lg"><i class="o"></i>디어드로어와 함께할 날</span>'
    function clearRead() { const rd = q('#od-ro-date'), rm = q('#od-ro-meta'), yn = q('#od-yr'), od = q('#od-ro-od'); if (rd) rd.textContent = ''; if (od) od.style.display = ''; if (rm) rm.innerHTML = CAP0; if (yn) yn.textContent = String(today.getFullYear()) }
    function showRead(k: string) {
      const [y, m, d] = k.split('-').map(Number), rd = q('#od-ro-date'), rm = q('#od-ro-meta'), od = q('#od-ro-od'); if (!rd || !rm) return
      rd.textContent = `${pad(m)}.${pad(d)}`; if (od) od.style.display = 'none'
      const msg = describe(k), dow = DOW[new Date(y, m - 1, d).getDay()]
      rm.innerHTML = `<span class="m">${dow}</span>${msg ? ' · <em>' + msg + '</em>' : ''}`
      const yn = q('#od-yr'); if (yn) yn.textContent = String(y)
    }
    function mark(k: string, focus = true) {
      dv?.querySelectorAll('#od-art-in .d.sel').forEach((n) => n.classList.remove('sel'))
      const n = nodeOf(k); if (!n) return
      n.classList.add('sel'); S.sel = k; showRead(k)
      if (!focus || !geo) return
      const svg = q('#od-art-in svg') as (SVGSVGElement & { _t?: number }) | null; if (!svg) return
      svg.classList.add('focusing'); clearTimeout(svg._t); svg._t = window.setTimeout(() => svg.classList.remove('focusing'), 2200)
      if (logged && k === OWN) for (const c of ['ring', 'ring r2']) { const r = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); r.setAttribute('class', c); r.setAttribute('cx', n.getAttribute('cx') || '0'); r.setAttribute('cy', n.getAttribute('cy') || '0'); r.setAttribute('r', String(geo.r1d * 1.3)); svg.appendChild(r); timers.push(window.setTimeout(() => r.remove(), 2500)) }
    }
    function season(s: string | null) {
      const svg = q('#od-art-in svg'); if (!svg) return
      svg.classList.remove('sea', 'sea-1', 'sea-2', 'sea-3', 'sea-4'); svg.querySelectorAll('.season').forEach((t) => t.classList.remove('on'))
      if (!s) return
      svg.classList.add('sea', 'sea-' + s); svg.querySelectorAll(`.season[data-s="${s}"]`).forEach((t) => t.classList.add('on'))
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const t = e.target as Element
      if (!t.closest('#od-art-in')) { if (mouse) { lensOff(); hover(null) } return }
      lensAt(e)
      const sl = t.closest('.season') as HTMLElement | null; if (sl) { hover(null); season(sl.dataset.s || null); return }
      season(null); hover(nearest(e))
    }
    const onLeave = () => { hover(null); season(null); lensOff() }
    let seaT = 0
    const onClick = (e: MouseEvent) => {
      const t = e.target as Element
      const sl = t.closest('.season') as HTMLElement | null; if (sl) { season(sl.dataset.s || null); clearTimeout(seaT); seaT = window.setTimeout(() => season(null), 2600); return }
      if (t.closest('#od-art-in svg')) { const p = nearest(e); if (p) { S.played = true; mark(p.k) } return }
    }
    function find(k: string) {
      const dt = parse(k), msg = q('#od-find-msg'); if (!msg) return
      if (dt < from) { msg.textContent = '디어드로어가 함께하기 전의 날이에요.'; return }
      if (dt > until) { msg.textContent = '그날의 기록은 아직 없어요.'; return }
      msg.textContent = ''; S.played = true; q('#od-art-in svg')?.classList.add('played', 'settled'); mark(k)
      nodeOf(k)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
    function submitFind() {
      const fy = q<HTMLInputElement>('#od-fy'), fm = q<HTMLInputElement>('#od-fm'), fd = q<HTMLInputElement>('#od-fd'), msg = q('#od-find-msg'); if (!fy || !fm || !fd || !msg) return
      const y = +(fy.value || today.getFullYear()), m = +fm.value, d = +fd.value
      if (!m || !d || m > 12 || d > dim(y, m - 1)) { msg.textContent = '날짜를 다시 확인해 주세요.'; return }
      find(`${y}-${pad(m)}-${pad(d)}`)
    }
    const onInput = (e: Event) => {
      const t = e.target as HTMLInputElement; if (!t.closest('#od-find')) return
      t.value = t.value.replace(/\D/g, '')
      if (t.value.length >= t.maxLength) { const nx = t.id === 'od-fy' ? q<HTMLInputElement>('#od-fm') : t.id === 'od-fm' ? q<HTMLInputElement>('#od-fd') : null; if (nx) nx.focus(); else submitFind() }
    }
    const onSubmit = (e: Event) => { if ((e.target as HTMLElement).id === 'od-find') { e.preventDefault(); submitFind() } }

    dv.addEventListener('pointermove', onMove); dv.addEventListener('pointerleave', onLeave); dv.addEventListener('click', onClick)
    dv.addEventListener('input', onInput); dv.addEventListener('submit', onSubmit)
    clearRead(); drawArt()
    if (OWN && new URLSearchParams(window.location.search).get('mine') === '1') timers.push(window.setTimeout(() => find(OWN), 500))
    let rt = 0
    const ro = new ResizeObserver(() => { clearTimeout(rt); rt = window.setTimeout(drawArt, 120) })
    ro.observe(rootRef.current as Element)
    void document.fonts.ready.then(() => drawArt())
    return () => {
      dv.removeEventListener('pointermove', onMove); dv.removeEventListener('pointerleave', onLeave); dv.removeEventListener('click', onClick)
      dv.removeEventListener('input', onInput); dv.removeEventListener('submit', onSubmit)
      ro.disconnect(); io?.disconnect(); timers.forEach(clearTimeout); clearTimeout(rt); clearTimeout(seaT); if (raf) cancelAnimationFrame(raf)
    }
  }, [dates, start, own])

  const ownLabel = own ? own.date.replace(/-/g, '. ').replace(/\. 0/g, '. ') : ''
  return (
    <div ref={rootRef} className={`odays ${serif.variable} ${sans.variable}`}>
      <div className={`dv${own ? ' logged' : ''}`}>
        <div className="eye"><p className="eyebrow"><Link href="/">Dear Drawer</Link> <span>Our Days</span></p></div>
        <div className="title">
          <h1 className="t"><span className="our">Our</span><span className="days">Days.</span></h1>
          <p className="ko">우리가 함께한 날들.</p>
          <p className="intro">누군가의 가장 특별한 하루에<br />디어드로어가 함께했습니다.</p>
        </div>
        <div className="art">
          <div className="art-in" id="od-art-in">
            <div className="center">
              <div className="yr"><span className="yr-n" id="od-yr" /></div>
              <div className="ro"><span className="ro-od" id="od-ro-od">Our Days</span><p className="ro-date" id="od-ro-date" /></div>
            </div>
          </div>
          <p className="cap" id="od-ro-meta" />
        </div>
        <form className="find" id="od-find" autoComplete="off">
          <div className="find-l"><b>Find your day</b><span>우리의 결혼식 찾기</span></div>
          <div className="find-row">
            <input className="y" id="od-fy" inputMode="numeric" maxLength={4} placeholder="YYYY" aria-label="연도" /><span className="sep">.</span>
            <input className="md" id="od-fm" inputMode="numeric" maxLength={2} placeholder="MM" aria-label="월" /><span className="sep">.</span>
            <input className="md" id="od-fd" inputMode="numeric" maxLength={2} placeholder="DD" aria-label="일" />
            <button type="submit" aria-label="찾기">→</button>
          </div>
          <p className="find-msg" id="od-find-msg" />
        </form>
        {own && (
          <div className="mine">
            <span>우리의 결혼식 · {ownLabel}</span>
            <span className="mine-acts">
              <Link href="/post-drawer/mine" className="btn">Our <i>Drawer.</i><span className="arw" aria-hidden="true">→</span></Link>
              {own.slug && <a href={`/i/${own.slug}`} className="btn ghost">청첩장 다시 보기</a>}
            </span>
          </div>
        )}
        <div className="foot"><p>작은 점 하나에, 소중한 하루 하나.</p><span className="mark">dear drawer</span></div>
      </div>
    </div>
  )
}
