import { getDB } from './db'
import { adminUserIds } from './siteAdmin'

/** 디어드로어 시작일 — OUR DAYS 나선의 첫 점 */
export const OUR_DAYS_START = '2025-07-31'

/**
 * [공개] OUR DAYS — 디어드로어와 함께한(함께할) 예식일 목록.
 * 날짜(YYYY-MM-DD)만 돌려줌: 이름 · 건수 · 청첩장 정보 등 개인 데이터 없음.
 * 같은 날 청첩장이 여러 개(부부 · 혼주 계정)여도 점 하나.
 * 포함: 결제 완료(is_paid=1) 청첩장의 예식일 + 관리자가 직접 추가한 날짜(숨김 제외).
 * 제외: 미결제 · 결제 해제, 감사장, 샘플, 관리자 계정.
 */
export async function getOurDaysDates(): Promise<string[]> {
  const db = await getDB()
  const admins = adminUserIds()
  const notAdmin = admins.length ? ` AND user_id NOT IN (${admins.map(() => '?').join(',')})` : ''
  const rows =
    (
      await db
        .prepare(
          `SELECT DISTINCT substr(wedding_date, 1, 10) AS d FROM invitations
           WHERE is_paid = 1 AND wedding_date IS NOT NULL AND substr(wedding_date, 1, 10) >= ?
             AND IFNULL(template_id, '') <> 'narrative-thankyou'
             AND IFNULL(slug, '') NOT LIKE 'sample%'${notAdmin}
           ORDER BY d`,
        )
        .bind(OUR_DAYS_START, ...admins)
        .all<{ d: string }>()
    ).results || []
  const dates = rows.map((r) => r.d)
  // 관리자가 직접 추가한 날짜 (collection_stamps, 숨김 제외). 실패해도 결제 청첩장 날짜는 그대로 나오게
  try {
    const manual =
      (
        await db
          .prepare(`SELECT DISTINCT substr(wedding_date, 1, 10) AS d FROM collection_stamps WHERE IFNULL(hidden, 0) = 0 AND wedding_date IS NOT NULL AND substr(wedding_date, 1, 10) >= ?`)
          .bind(OUR_DAYS_START)
          .all<{ d: string }>()
      ).results || []
    dates.push(...manual.map((r) => r.d))
  } catch { /* 표 없음 */ }
  return [...new Set(dates)].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort()
}

// ── 관리자: OUR DAYS 날짜 직접 추가 — 기존 '직접 추가한 우표' 표(collection_stamps)를 고쳐 씀 ──
// photo · message 는 비워 둠 (예전 /post-drawer?ui=old 화면에선 빈 우표로 보임)

export interface OurDayManual {
  id: string
  weddingDate: string
  coupleName: string | null
  hidden: boolean
  createdAt: string
}

type ManualRow = { id: string; wedding_date: string | null; couple_name: string | null; hidden: number | null; created_at: string }
const toManual = (r: ManualRow): OurDayManual => ({
  id: r.id, weddingDate: (r.wedding_date || '').slice(0, 10), coupleName: r.couple_name, hidden: !!r.hidden, createdAt: r.created_at,
})

export async function listOurDaysManual(): Promise<OurDayManual[]> {
  const db = await getDB()
  const rows = (await db.prepare(`SELECT id, wedding_date, couple_name, hidden, created_at FROM collection_stamps ORDER BY wedding_date DESC, created_at DESC`).all<ManualRow>()).results || []
  return rows.map(toManual)
}

export async function createOurDayManual(input: { weddingDate: string; coupleName?: string | null }): Promise<OurDayManual> {
  const db = await getDB()
  const row: ManualRow = {
    id: crypto.randomUUID(),
    wedding_date: input.weddingDate,
    couple_name: input.coupleName?.trim().slice(0, 40) || null,
    hidden: 0,
    created_at: new Date().toISOString(),
  }
  await db
    .prepare(`INSERT INTO collection_stamps (id, photo, message, wedding_date, couple_name, hidden, created_at, updated_at) VALUES (?, NULL, NULL, ?, ?, ?, ?, ?)`)
    .bind(row.id, row.wedding_date, row.couple_name, row.hidden, row.created_at, row.created_at)
    .run()
  return toManual(row)
}

export async function setOurDayManualHidden(id: string, hidden: boolean): Promise<boolean> {
  const db = await getDB()
  const r = await db.prepare(`UPDATE collection_stamps SET hidden = ?, updated_at = ? WHERE id = ?`).bind(hidden ? 1 : 0, new Date().toISOString(), id).run()
  return r.meta.changes > 0
}

export async function deleteOurDayManual(id: string): Promise<void> {
  const db = await getDB()
  await db.prepare(`DELETE FROM collection_stamps WHERE id = ?`).bind(id).run()
}

/** 로그인 고객의 결혼식 하루 (결제 완료 청첩장 중 가장 최근 것) — 본인 화면에만 표시 */
export async function getOwnDay(userId: string): Promise<{ date: string; slug: string | null } | null> {
  const db = await getDB()
  const r = await db
    .prepare(
      `SELECT substr(wedding_date, 1, 10) AS d, slug FROM invitations
       WHERE user_id = ? AND is_paid = 1 AND wedding_date IS NOT NULL AND IFNULL(template_id, '') <> 'narrative-thankyou'
       ORDER BY updated_at DESC LIMIT 1`,
    )
    .bind(userId)
    .first<{ d: string; slug: string | null }>()
  if (!r || !/^\d{4}-\d{2}-\d{2}$/.test(r.d)) return null
  return { date: r.d, slug: r.slug }
}
