/**
 * 계좌번호 공개 시점 (2026-12-22)
 * 청첩장을 돌릴 때 계좌가 보이면 기분 나쁘다는 의견 → 신랑신부가 정한 시간 전에는 '마음 전하실 곳'을 통째로 숨김.
 * 화면에서만 가리면 페이지 데이터에 계좌번호가 남으므로, 서버가 하객에게 보내기 전에 계좌를 지움 (stripAccounts).
 *
 * 저장: content.accountReveal = { mode: 'now' } (기본 · 없으면 바로 공개)
 *                            | { mode: 'before', days: 7 | 3 | 1 | 0, hour: 0~23 }  — 예식일 기준 며칠 전 몇 시 (한국 시간)
 *                            | { mode: 'custom', at: 'YYYY-MM-DDTHH:mm' }          — 직접 고른 한국 시간
 */
export type AccountReveal =
  | { mode: 'now' }
  | { mode: 'before'; days: number; hour: number }
  | { mode: 'custom'; at: string }

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v)

/** 한국 시간(UTC+9) 날짜 · 시각 → UTC 밀리초 */
function kstToUtc(y: number, m: number, d: number, h: number, min = 0) {
  return Date.UTC(y, m - 1, d, h - 9, min)
}

/** 예식일 'YYYY-MM-DD' (내용 → 표의 날짜 순) */
function weddingDateOf(content: Obj | null | undefined, fallback?: string | null): string {
  const w = isObj(content?.wedding) ? (content!.wedding as Obj) : null
  const d = (typeof w?.date === 'string' && w.date) || (fallback ? String(fallback) : '')
  return /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : ''
}

/** 공개 시각 (UTC ms). 바로 공개 · 설정 없음 · 날짜를 못 구하면 null */
export function accountRevealTime(content: Obj | null | undefined, weddingDateFallback?: string | null): number | null {
  const r = isObj(content?.accountReveal) ? (content!.accountReveal as Obj) : null
  if (!r || r.mode === 'now') return null
  if (r.mode === 'custom' && typeof r.at === 'string') {
    const m = r.at.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/)
    return m ? kstToUtc(+m[1], +m[2], +m[3], +m[4], +m[5]) : null
  }
  if (r.mode === 'before') {
    const date = weddingDateOf(content, weddingDateFallback)
    if (!date) return null
    const [y, mo, d] = date.split('-').map(Number)
    const days = Math.max(0, Math.min(60, Number(r.days) || 0))
    const hour = Math.max(0, Math.min(23, Number(r.hour) || 0))
    return kstToUtc(y, mo, d - days, hour)
  }
  return null
}

/** 지금 계좌를 숨겨야 하는지 */
export function accountsHiddenNow(content: Obj | null | undefined, weddingDateFallback?: string | null, now = Date.now()): boolean {
  const t = accountRevealTime(content, weddingDateFallback)
  return t != null && now < t
}

const EMPTY_BANK = { bank: '', account: '', holder: '', enabled: false }

/**
 * 하객에게 보내기 전에 계좌 정보를 지운 복사본 (모든 템플릿)
 * - 공통(OUR · FAMILY · FILM · MAGAZINE · RECORD · FEED · ESSAY · CLASSIC): groom/bride(.father/.mother).bank
 * - THE PHONE: groom/bride.accounts[]  · 선물 앱 숨김
 * - THE SIMPLE: sections.account.*  · 계좌 섹션 숨김
 * - PARENTS: accounts.list  · accounts.enabled = false
 * 섹션 표시 토글도 함께 꺼서 '마음 전하실 곳'이 통째로 안 보이게 함
 */
export function stripAccounts<T>(content: T): T {
  if (!isObj(content)) return content
  const c = JSON.parse(JSON.stringify(content)) as Obj

  for (const side of ['groom', 'bride']) {
    const p = c[side]
    if (!isObj(p)) continue
    if ('bank' in p) p.bank = { ...EMPTY_BANK }
    for (const parent of ['father', 'mother']) {
      const pp = p[parent]
      if (isObj(pp) && 'bank' in pp) pp.bank = { ...EMPTY_BANK }
    }
    if (Array.isArray(p.accounts)) p.accounts = []            // THE PHONE
  }
  // 섹션 표시 토글 — 공통
  if (isObj(c.sectionVisibility)) c.sectionVisibility.bankAccounts = false
  else c.sectionVisibility = { bankAccounts: false }
  if (isObj(c.magazineLayout)) c.magazineLayout.bankAccountsInMain = false
  // CLASSIC
  if (isObj(c.content)) {
    const cc = c.content as Obj
    const hidden = Array.isArray(cc.classicHiddenSections) ? (cc.classicHiddenSections as unknown[]) : []
    if (!hidden.includes('accounts')) cc.classicHiddenSections = [...hidden, 'accounts']
    if (isObj(cc.bankEssay)) cc.bankEssay = {}                 // ESSAY 모던 북
  }
  // THE PHONE — 선물 앱 숨김
  if (isObj(c.phone)) {
    const ph = c.phone as Obj
    const apps = Array.isArray(ph.hiddenApps) ? (ph.hiddenApps as unknown[]) : []
    if (!apps.includes('gift')) ph.hiddenApps = [...apps, 'gift']
  }
  // THE SIMPLE — 계좌 칸 비우고 계좌 섹션 숨김
  if (isObj(c.sections) && isObj((c.sections as Obj).account)) {
    const a = (c.sections as Obj).account as Obj
    for (const k of ['groom', 'bride', 'groomFather', 'groomMother', 'brideFather', 'brideMother']) if (k in a) a[k] = []
    const order = Array.isArray(c.sectionOrder) ? (c.sectionOrder as unknown[]).filter((x): x is string => typeof x === 'string') : []
    const accIds = order.filter((id) => id === 'account' || id.startsWith('account'))
    const hidden = Array.isArray(c.hiddenSections) ? (c.hiddenSections as unknown[]) : []
    c.hiddenSections = [...new Set([...hidden, ...accIds, 'account'])]
  }
  // PARENTS
  if (isObj(c.accounts)) {
    const a = c.accounts as Obj
    a.list = []
    a.enabled = false
  }
  c.__accountsHidden = true
  return c as T
}

/** 내용 + 표의 날짜로 판단해 필요할 때만 지운 내용 */
export function guestSafeContent<T>(content: T, weddingDateFallback?: string | null): T {
  if (!isObj(content)) return content
  return accountsHiddenNow(content as Obj, weddingDateFallback) ? stripAccounts(content) : content
}

/** DB 행(invitation)의 content 문자열까지 같이 정리 — SELECT * 로 행 전체가 하객에게 가는 경로용 */
export function guestSafeRow<R extends { content?: string | null; wedding_date?: string | null }>(row: R): R {
  if (!row?.content) return row
  try {
    const parsed = JSON.parse(row.content) as Obj
    if (!accountsHiddenNow(parsed, row.wedding_date)) return row
    return { ...row, content: JSON.stringify(stripAccounts(parsed)) }
  } catch {
    return row
  }
}
