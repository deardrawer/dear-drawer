// 예전 감사장(ALBUM 에디터가 저장하던 모양) → 새 감사장 문서(thankyou/1 · ALBUM)
// 새 에디터로 열 때만 옮김 — 원래 내용(사진 · 문구 · 컬러 · 배경음악)을 잃지 않게. 저장하기 전까지 DB 는 그대로
import { emptyCommon, emptyMeta, newPhotoId, THANKYOU_SCHEMA, type PhotoSlot, type ThankYouDoc } from './schema'
import { THANKYOU_FONTS } from './fonts'

type Legacy = Record<string, unknown>
type Crop = PhotoSlot['crop']

/** 예전 형식인지 — 새 형식 표시(schema)가 없고 예전 칸이 있음 */
export function isLegacyThankYou(content: unknown): content is Legacy {
  if (!content || typeof content !== 'object' || (content as Legacy).schema) return false
  const c = content as Legacy
  return 'coupleNames' in c || 'closingLines' in c || 'polaroids' in c || 'heroImage' in c
}

const str = (v: unknown) => (typeof v === 'string' ? v : '')
// 예전 컬러 이름 → 포인트 컬러 (하객 화면 LegacyThankYou 와 같은 표)
const LEGACY_COLORS: Record<string, string> = { burgundy: '#B89878', navy: '#8898A8', sage: '#98907E', dustyRose: '#A898A8', emerald: '#B8B0A5', slateBlue: '#B5A590' }

export function migrateLegacyThankYou(c: Legacy, weddingDate?: string | null): ThankYouDoc {
  const common = emptyCommon()
  // 이름 — '지훈 & 서연' · '지훈 ♥ 서연'
  const [g = '', b = ''] = str(c.coupleNames).split(/\s*[&♥·]\s*/)
  common.groom.name = g.trim(); common.bride.name = b.trim()
  // 날짜 — 저장된 예식일 우선, 없으면 '2026. 12. 26'
  const m = /(\d{4})\D+(\d{1,2})\D+(\d{1,2})/.exec(String(weddingDate || str(c.date)))
  if (m) common.weddingDate = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
  // 사진 — 첫 화면 · 카드 2 · 카드 3 · 배경
  const add = (url: string): string | undefined => { if (!url) return undefined; const id = newPhotoId(); common.photos.push({ id, url }); return id }
  const pol = Array.isArray(c.polaroids) ? (c.polaroids as Legacy[]) : []
  const slot = (url: string, crop?: unknown): PhotoSlot => ({ photoId: add(url), ...(crop ? { crop: crop as Crop } : {}) })
  const hero = slot(str(c.heroImage) || str(pol[0]?.image), c.heroCrop || pol[0]?.crop)
  const p1 = slot(str(pol[1]?.image), pol[1]?.crop)
  const p2 = slot(str(pol[2]?.image), pol[2]?.crop)
  const background = slot(str(c.backgroundImage))
  // 문구 — 제목 · 감사 인사(본문 세 칸을 문단으로) · 서명
  const lines = Array.isArray(c.closingLines) ? (c.closingLines as unknown[]).map(str) : []
  common.text.greeting = lines.slice(1, -1).filter(Boolean).join('\n\n')
  if (lines.length > 1 && lines[lines.length - 1]) common.text.signature = lines[lines.length - 1]
  const ov = (value: string) => ({ value, base: '' })
  const overrides: Record<string, { value: string; base: string }> = {}
  if (str(c.heroMessage)) overrides.heroMessage = ov(str(c.heroMessage))
  if (lines[0]) overrides.title = ov(lines[0])
  pol.slice(0, 3).forEach((p, i) => { if (str(p?.caption)) overrides[`cap${i}`] = ov(str(p.caption)) })
  // 컬러 · 글꼴 · 배경음악
  const accentColor = str(c.accentColor) || LEGACY_COLORS[str(c.colorTheme)] || '#8898A8'
  const font = str(c.fontStyle)
  const fontStyle = THANKYOU_FONTS.some(f => f.id === font) ? font : 'classic'
  const bgm = (c.bgm && typeof c.bgm === 'object') ? { enabled: !!(c.bgm as Legacy).enabled, url: str((c.bgm as Legacy).url), autoplay: !!(c.bgm as Legacy).autoplay } : { enabled: false, url: '', autoplay: false }
  const meta = { ...emptyMeta(), ...((c.meta && typeof c.meta === 'object') ? { title: str((c.meta as Legacy).title), description: str((c.meta as Legacy).description) } : {}) }
  return {
    schema: THANKYOU_SCHEMA,
    design: 'album',
    common,
    designs: { album: { fontStyle, accentColor, hero, p1, p2, background, bgm, overrides } },
    meta,
  }
}
