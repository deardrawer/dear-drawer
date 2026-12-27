// 디자인별 카카오톡 · 링크 미리보기 이미지 — "작은 편지가 도착한 느낌"
// 01 ALBUM 은 첫 화면 그대로, 02 LETTER · 03 HEART · 04 SLEEVE 는 바탕 없이 편지(봉투 · 카드 · 슬리브)를 화면 가득 확대
// 이름은 넣지 않음 (이미지 아래 제목에 이름이 들어감). 세로형(900×1200) · 가로형(1200×630) 모두 같은 함수
import { photoUrl, type ThankYouCommon, type PhotoSlot } from '@/lib/thank-you/schema'
import { dateEn, dateKo, fillPlaceholders, resolveOverride } from '@/lib/thank-you/text'
import { thankYouFont } from '@/lib/thank-you/fonts'
import { drawPhoto, ensureFonts, fitFont, loadImg, mix, paper, text, type Ctx } from './draw'
import { SLEEVE_PALETTES } from '@/components/thank-you/designs/sleeve/spec'

type State = Record<string, unknown>
/** 아주 밝은 색(화이트 등) — 글자색을 더 깊게 */
const light = (hex: string) => { const a = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); return a[0] * .299 + a[1] * .587 + a[2] * .114 > 200 }
const slot = (st: State, k: string) => st[k] as PhotoSlot | undefined
const wide = (W: number, H: number) => W > H


/* ── 01 ALBUM — 크림 종이를 가로지르는 사진 띠, 그 아래 가장자리에 걸친 큰 Thank you, 아래 오른쪽에 첫 화면 문구 · 날짜 ── */
async function album(ctx: Ctx, W: number, H: number, c: ThankYouCommon, st: State) {
  const [hero, grain] = await Promise.all([loadImg(photoUrl(c, slot(st, 'hero'))), loadImg('/thank-you/letter/grain.png')])
  const fam = thankYouFont((st.fontStyle as string) || 'classic', 'classic').fontFamily
  await ensureFonts([`400 30px ${fam}`, '400 20px Montserrat', 'italic 400 60px Fraunces', 'italic 400 20px Newsreader'])
  // 컬러는 ALBUM 에서 고른 포인트 컬러를 따름 — 종이는 그 색이 스민 크림, 글자는 그 색을 깊게
  const acc = /^#[0-9a-f]{6}$/i.test(String(st.accentColor)) ? String(st.accentColor) : '#B89878'
  const isW = wide(W, H), PAPER = mix('#F5F0E6', acc, .3), INK = mix(acc, '#2E2926', light(acc) ? .72 : .4)
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H)
  const k = isW ? H / 630 : W / 900
  paper(ctx, grain, 0, 0, W, H, 256 * k, 'multiply', .5)
  // 사진 띠
  const y0 = H * (isW ? .07 : .12), ph = H * (isW ? .6 : .44)
  drawPhoto(ctx, hero, slot(st, 'hero')?.crop, 0, y0, W, ph, '#C9C0B4')
  // 사진 아래쪽만 살짝 어둡게 — 밝은 사진(눈 · 흰 배경)에서도 Thank you 가 읽히게 (사진 전체는 그대로)
  const sh = ctx.createLinearGradient(0, y0 + ph * .4, 0, y0 + ph)
  sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.32)')
  ctx.fillStyle = sh; ctx.fillRect(0, y0 + ph * .4, W, ph * .6)
  // 큰 Thank you(이탤릭) — 사진 아래 가장자리에 걸침 (사진 밖으로 나간 부분은 종이 색에 스며듦)
  const fs = isW ? H * .34 : W * .25
  text(ctx, 'Thank you', -W * .015, y0 + ph + fs * .06, { font: `italic 400 ${fs}px Fraunces`, color: PAPER, align: 'left' })
  // 아래 오른쪽 — 첫 화면 문구 · 날짜
  const msgLines = fillPlaceholders(resolveOverride((st.overrides as Record<string, never>)?.heroMessage, '함께해 주셔서 감사합니다').value, c).split('\n').map(l => l.trim()).filter(Boolean)
  const rx = W * .92, by = isW ? H * .86 : H * .76
  // 줄마다 그리고, 가장 긴 줄이 폭 안에 들어가게 글자 크기를 맞춤 (글을 자르지 않음)
  const ms = Math.min(...msgLines.map(l => fitFont(ctx, l, fam, '400', (isW ? 30 : 34) * k, W * .84)), (isW ? 30 : 34) * k)
  msgLines.forEach((l, i) => text(ctx, l, rx, by - (msgLines.length - 1 - i) * ms * 1.45, { font: `400 ${ms}px ${fam}`, color: INK, align: 'right' }))
  text(ctx, dateKo(c.weddingDate) || '', rx, by + (isW ? 46 : 58) * k, { font: `400 ${(isW ? 20 : 24) * k}px Montserrat`, color: INK, spacing: .12, align: 'right' })
  // 아래 왼쪽 — dear drawer
  text(ctx, 'dear drawer', W * .07, H - (isW ? 34 : 70) * k, { font: `italic 400 ${(isW ? 22 : 28) * k}px Newsreader`, color: INK, align: 'left' })
}

/* ── 02 LETTER — 첫 화면: 봉투 입구로 카드 윗부분이 보임. 바탕 없이 봉투가 가득 ── */
const LETTER_C: Record<string, { env: string; envIn: string; card: string; ink: string; hi: string; lo: string; sh: string }> = {
  ivory: { env: '#D3CABC', envIn: '#C4BCAF', card: '#FCFAF5', ink: '#302D29', hi: 'rgba(238,235,230,.9)', lo: 'rgba(106,101,94,.58)', sh: 'rgba(29,27,25,.28)' },
  olive: { env: '#D5D8C2', envIn: '#C6C9B4', card: '#F5F2E9', ink: '#393B30', hi: 'rgba(239,240,232,.9)', lo: 'rgba(106,108,97,.58)', sh: 'rgba(34,35,29,.3)' },
  rose: { env: '#E5C6D0', envIn: '#D5B8C1', card: '#F4E2E8', ink: '#754653', hi: 'rgba(245,233,237,.9)', lo: 'rgba(114,99,104,.58)', sh: 'rgba(0,0,0,.4)' },
  cacao: { env: '#72534B', envIn: '#60463F', card: '#DFE8EC', ink: '#503B34', hi: 'rgba(201,190,187,.9)', lo: 'rgba(57,42,38,.42)', sh: 'rgba(48,35,31,.3)' },
  noir: { env: '#B9B6AE', envIn: '#ACA9A2', card: '#FAF9F5', ink: '#292627', hi: 'rgba(228,227,224,.9)', lo: 'rgba(92,91,87,.58)', sh: 'rgba(0,0,0,.4)' },
}
async function letter(ctx: Ctx, W: number, H: number, c: ThankYouCommon, st: State, o: { cardTop?: number; envTop?: number } = {}) {
  const C = LETTER_C[(st.palette as string) || 'ivory'] || LETTER_C.ivory
  const [photo, grain] = await Promise.all([loadImg(photoUrl(c, slot(st, 'card'))), loadImg('/thank-you/letter/grain.png')])
  await ensureFonts(['600 16px Inter', 'italic 400 20px Newsreader'])
  const isW = wide(W, H)
  const ew = isW ? W * .78 : W * 1.04, cw = ew / 1.055, cx = W / 2
  const k = cw / 500                                   // 카드 폭 500 기준 비율
  const envTop = H * (o.envTop ?? (isW ? .58 : .46)), cardTop = H * (o.cardTop ?? .1)
  // 봉투 안쪽 뒷판 (화면 가득) — 가로형은 양옆이 뒷판 색으로 이어짐
  ctx.fillStyle = C.envIn; ctx.fillRect(0, 0, W, H); paper(ctx, grain, 0, 0, W, H, 256 * k, 'multiply', .7)
  // 카드 — 입구 위로 윗부분만 (머리글 · 사진 윗부분)
  ctx.save(); ctx.shadowColor = C.sh; ctx.shadowBlur = 22 * k; ctx.shadowOffsetY = 4 * k
  ctx.fillStyle = C.card; ctx.fillRect(cx - cw / 2, cardTop, cw, H * 2); ctx.restore()
  paper(ctx, grain, cx - cw / 2, cardTop, cw, H * 2, 256 * k, 'multiply', .55)
  const m = cw * .075
  text(ctx, 'Thank you', cx - cw / 2 + m, cardTop + m * 1.5, { font: `600 ${14.5 * k}px Inter`, color: C.ink, spacing: .07, upper: true, align: 'left' })
  text(ctx, dateKo(c.weddingDate) || '', cx + cw / 2 - m, cardTop + m * 1.5, { font: `600 ${14.5 * k}px Inter`, color: C.ink, spacing: .07, align: 'right' })
  const ph = cw - 2 * m
  drawPhoto(ctx, photo, slot(st, 'card')?.crop, cx - cw / 2 + m, cardTop + m * 2.6, ph, ph / 1.2)
  // 봉투 앞판 — 가운데 반원 홈, 화면 아래까지 (가로형은 화면 폭 가득)
  const R = cw * .078, l = isW ? 0 : cx - ew / 2, r = isW ? W : cx + ew / 2
  ctx.save()
  ctx.beginPath(); ctx.moveTo(l, envTop); ctx.lineTo(cx - R, envTop); ctx.arc(cx, envTop, R, Math.PI, 0, true); ctx.lineTo(r, envTop); ctx.lineTo(r, H + 10); ctx.lineTo(l, H + 10); ctx.closePath()
  ctx.fillStyle = C.env; ctx.shadowColor = 'rgba(0,0,0,.14)'; ctx.shadowBlur = 8 * k; ctx.shadowOffsetY = -1.5 * k; ctx.fill()
  ctx.clip(); ctx.shadowColor = 'transparent'; paper(ctx, grain, 0, envTop - R, W, H, 256 * k, 'multiply', .7)
  ctx.restore()
  ctx.save(); ctx.strokeStyle = C.hi; ctx.lineWidth = 1.4 * k
  ctx.beginPath(); ctx.moveTo(l, envTop + .7 * k); ctx.lineTo(cx - R, envTop + .7 * k); ctx.arc(cx, envTop + .7 * k, R, Math.PI, 0, true); ctx.lineTo(r, envTop + .7 * k); ctx.stroke(); ctx.restore()
  text(ctx, 'dear drawer', cx, envTop + (H - envTop) * .7, { font: `italic 400 ${25 * k}px Newsreader`, color: C.env, spacing: .03, shadow: [{ x: 0, y: 1.3 * k, blur: 0, color: C.hi }, { x: 0, y: -1.3 * k, blur: 0, color: C.lo }] })
}

/* ── 04 SLEEVE — 첫 화면: 슬리브 가득(가로형은 위아래로 편지지 띠), 가운데 창 사진, 그 아래 THANK YOU ── */
async function sleeve(ctx: Ctx, W: number, H: number, c: ThankYouCommon, st: State) {
  const P = SLEEVE_PALETTES.find(p => p.id === st.palette) || SLEEVE_PALETTES[0]
  const v = P.vars
  const isW = wide(W, H)
  const [photo, stex, ltex] = await Promise.all([loadImg(photoUrl(c, slot(st, 'window'))), loadImg('/thank-you/sleeve/sleeve.png'), isW ? loadImg(P.id === 'peach' ? '/thank-you/sleeve/letter-dark.png' : '/thank-you/sleeve/letter.png') : Promise.resolve(null)])
  const k = Math.min(W, H * 1.2) / 900
  // 세로형은 슬리브만 화면 가득 (아래 편지지 끝은 말풍선 제목칸과 붙어 띠처럼 보여 뺌)
  // 가로형은 아래에만 편지지 띠 — 슬리브에서 편지지가 살짝 나온 느낌
  const band = isW ? H * .085 : 0, top = 0, sh = H - band
  if (isW) {
    ctx.fillStyle = P.letter; ctx.fillRect(0, 0, W, H); paper(ctx, ltex, 0, 0, W, H, 256 * k, 'soft-light')
    ctx.save(); ctx.shadowColor = v['--cast']; ctx.shadowBlur = 14 * k; ctx.fillStyle = P.front; ctx.fillRect(-20, -20, W + 40, sh + 20); ctx.restore()
  }
  ctx.fillStyle = P.front; ctx.fillRect(0, top, W, sh); paper(ctx, stex, 0, top, W, sh, 256 * k, 'soft-light')
  if (isW) { ctx.fillStyle = v['--edge']; ctx.fillRect(0, sh - 1.2 * k, W, 1.2 * k) }
  // 창 · THANK YOU 한 덩어리를 슬리브 가운데에 — 창은 두꺼운 종이를 뚫은 단면
  const fs = (isW ? 40 : 52) * k, gap = (isW ? 66 : 118) * k
  const wh = sh * (isW ? .6 : .58), ww = wh * (isW ? 1.5 : .8), wx = W / 2 - ww / 2, wy = top + (sh - (wh + gap + fs * .3)) / 2
  drawPhoto(ctx, photo, slot(st, 'window')?.crop, wx, wy, ww, wh)
  const gt = ctx.createLinearGradient(0, wy, 0, wy + 10 * k); gt.addColorStop(0, v['--cut-sh']); gt.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = gt; ctx.fillRect(wx, wy, ww, 10 * k)
  ctx.fillStyle = v['--cut-dk']; ctx.fillRect(wx, wy, ww, 1.8 * k); ctx.fillRect(wx, wy, 1.4 * k, wh)
  ctx.fillStyle = v['--cut-lit']; ctx.fillRect(wx, wy + wh - 1.8 * k, ww, 1.8 * k); ctx.fillRect(wx + ww - 1.4 * k, wy, 1.4 * k, wh)
  // 창 아래 THANK YOU — 슬리브 글자색(--fi)으로 또렷하게
  await ensureFonts(['600 20px Inter'])
  text(ctx, 'Thank you', W / 2, wy + wh + gap, { font: `600 ${fs}px Inter`, color: v['--fi'], spacing: .34, upper: true, shadow: [{ x: 0, y: 1.4 * k, blur: 1 * k, color: v['--cut-sh'] }] })
}

/* ── 02 LETTER (확정) — 카드를 봉투에서 거의 다 꺼낸 순간: 사진이 다 보이고 아래에 봉투 · 반원 홈 ── */
const letterPulled = (ctx: Ctx, W: number, H: number, c: ThankYouCommon, st: State) => letter(ctx, W, H, c, st, wide(W, H) ? { cardTop: .06, envTop: .8 } : { cardTop: .05, envTop: .76 })

/* ── 03 HEART (확정) — 화면 가득 사진, 그 아래를 큰 하트(위 둥근 두 봉우리만 보임)가 덮음 · 하트 위에 Thank you · 날짜 ── */
// HEART 디자인의 실제 하트 윤곽 (반쪽, 단위 = 반폭, 위 = 0): 오목점 → 오른쪽 둥근 부분 → 끝점
const HEART_HALF: [number, number][] = [[0.0,0.2368],[0.0067,0.2278],[0.0137,0.2187],[0.0209,0.2097],[0.0283,0.2007],[0.036,0.1918],[0.0439,0.183],[0.052,0.1743],[0.0604,0.1656],[0.069,0.1571],[0.0778,0.1486],[0.0869,0.1403],[0.0962,0.1322],[0.1057,0.1241],[0.1154,0.1163],[0.1254,0.1086],[0.1355,0.101],[0.1459,0.0937],[0.1565,0.0866],[0.1673,0.0796],[0.1784,0.0729],[0.1896,0.0664],[0.2011,0.0602],[0.2128,0.0542],[0.2246,0.0484],[0.2367,0.0429],[0.249,0.0377],[0.2615,0.0328],[0.2743,0.0282],[0.2872,0.0239],[0.3003,0.0199],[0.3136,0.0163],[0.3271,0.013],[0.3408,0.01],[0.3548,0.0074],[0.3689,0.0052],[0.3832,0.0034],[0.3977,0.0019],[0.4124,0.0009],[0.4272,0.0002],[0.4423,0.0],[0.464,0.0004],[0.4857,0.0017],[0.5071,0.0039],[0.5285,0.0069],[0.5496,0.0108],[0.5706,0.0155],[0.5913,0.021],[0.6118,0.0273],[0.632,0.0343],[0.6519,0.0422],[0.6716,0.0508],[0.6908,0.0602],[0.7097,0.0704],[0.7283,0.0812],[0.7464,0.0928],[0.7641,0.1051],[0.7813,0.1181],[0.798,0.1318],[0.8143,0.1462],[0.83,0.1612],[0.8452,0.1769],[0.8599,0.1932],[0.8739,0.2102],[0.8873,0.2277],[0.9001,0.2459],[0.9122,0.2647],[0.9237,0.2841],[0.9344,0.304],[0.9444,0.3245],[0.9537,0.3455],[0.9622,0.3671],[0.9699,0.3892],[0.9767,0.4119],[0.9828,0.435],[0.9879,0.4586],[0.9922,0.4827],[0.9956,0.5073],[0.998,0.5324],[0.9995,0.5578],[1.0,0.5838],[0.999,0.6224],[0.9961,0.6601],[0.9913,0.6969],[0.9847,0.7328],[0.9763,0.7679],[0.9662,0.8022],[0.9545,0.8358],[0.9411,0.8687],[0.9262,0.9009],[0.9098,0.9326],[0.892,0.9637],[0.8728,0.9943],[0.8523,1.0244],[0.8305,1.0542],[0.8075,1.0835],[0.7833,1.1126],[0.7581,1.1413],[0.7318,1.1698],[0.7045,1.1982],[0.6762,1.2264],[0.6471,1.2545],[0.6171,1.2825],[0.5864,1.3105],[0.555,1.3386],[0.5229,1.3668],[0.4902,1.3951],[0.457,1.4235],[0.4232,1.4522],[0.3891,1.4812],[0.3545,1.5104],[0.3196,1.54],[0.2844,1.57],[0.2491,1.6005],[0.2135,1.6315],[0.1779,1.6629],[0.1422,1.695],[0.1065,1.7277],[0.0709,1.7611],[0.0353,1.7952],[0.0135,1.8165],[0.0069,1.8224],[0.0025,1.8253],[0.0003,1.8254],[0,1.8244]]
const HEART_BG: Record<string, { bg: string; inner: string; ink: string; ink2: string }> = {
  ivory: { bg: '#393939', inner: '#FAF7F0', ink: '#292723', ink2: '#686560' },
  rouge: { bg: '#DCC0BE', inner: '#921F2B', ink: '#FFF3E4', ink2: '#DEB3AC' },
  cocoa: { bg: '#49372F', inner: '#B9D0D7', ink: '#40312B', ink2: '#5C5653' },
  olive: { bg: '#464B32', inner: '#F1E5B6', ink: '#383D29', ink2: '#68684D' },
  burgundy: { bg: '#392529', inner: '#E5BFC9', ink: '#672A3C', ink2: '#7C4354' },
}
function heartOutline(ctx: Ctx, cx: number, top: number, hw: number) {
  ctx.beginPath()
  HEART_HALF.forEach(([x, y], i) => (i ? ctx.lineTo(cx + x * hw, top + y * hw) : ctx.moveTo(cx + x * hw, top + y * hw)))
  for (let i = HEART_HALF.length - 2; i > 0; i--) ctx.lineTo(cx - HEART_HALF[i][0] * hw, top + HEART_HALF[i][1] * hw)
  ctx.closePath()
}
async function heartOpen(ctx: Ctx, W: number, H: number, c: ThankYouCommon, st: State) {
  const B = HEART_BG[(st.palette as string) || 'ivory'] || HEART_BG.ivory
  const main = slot(st, 'heart')
  const [tex, p1] = await Promise.all([loadImg('/thank-you/heart/paper.png'), loadImg(photoUrl(c, main))])
  await ensureFonts(['500 16px Inter', '400 60px Fraunces', 'italic 400 60px Fraunces'])
  const isW = wide(W, H), cx = W / 2
  // 큰 하트 — 위 두 봉우리가 화면 아래쪽을 가로지름 (양옆 · 아래는 잘림)
  // 하트를 화면보다 넓게 — 위 두 봉우리만 보이고 양옆 · 아래가 화면 끝까지 덮임
  // 세로형은 하트가 화면 폭을 넘게(양옆 · 아래 덮음), 가로형은 사진 위에 하트가 올라앉음(양옆으로 사진이 보임)
  const hw = isW ? W * .34 : W * .66, top = H * (isW ? .48 : .52), k = (isW ? H : W) / 900, notch = top + hw * .2368
  if (isW) {
    // 가로형 — 사진을 가로로 가득, 아래 띠(하트 안쪽 색)에 Thank you · 날짜
    const band = H * .3, ph = H - band
    drawPhoto(ctx, p1, main?.crop, 0, 0, W, ph, B.bg)
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 18 * k; ctx.shadowOffsetY = -4 * k; ctx.fillStyle = B.inner; ctx.fillRect(-20, ph, W + 40, band + 20); ctx.restore()
    paper(ctx, tex, 0, ph, W, band, 256 * k, 'multiply', .9)
    const fw = H * .1
    ctx.save(); ctx.font = `400 ${fw}px Fraunces`; const a1 = ctx.measureText('Thank ').width; ctx.font = `italic 400 ${fw}px Fraunces`; const a2 = ctx.measureText('you').width; ctx.restore()
    const bx = cx - (a1 + a2) / 2, by = ph + band * .56
    text(ctx, 'Thank ', bx, by, { font: `400 ${fw}px Fraunces`, color: B.ink, align: 'left' })
    text(ctx, 'you', bx + a1, by, { font: `italic 400 ${fw}px Fraunces`, color: B.ink, align: 'left' })
    text(ctx, dateEn(c.weddingDate) || '', cx, ph + band * .83, { font: `500 ${fw * .24}px Inter`, color: B.ink2, spacing: .3, upper: true })
    return
  }
  // 사진을 화면 가득 — 하트가 아래를 덮음
  drawPhoto(ctx, p1, main?.crop, 0, 0, W, isW ? H : top + hw * .3, B.bg)
  // 하트 (사진 앞) — 위로 옅은 그늘
  ctx.save(); heartOutline(ctx, cx, top, hw); ctx.shadowColor = 'rgba(0,0,0,.28)'; ctx.shadowBlur = 26 * k; ctx.shadowOffsetY = -5 * k; ctx.fillStyle = B.inner; ctx.fill(); ctx.restore()
  ctx.save(); heartOutline(ctx, cx, top, hw); ctx.clip(); paper(ctx, tex, 0, 0, W, H, 256 * k, 'multiply', .9); ctx.restore()
  // 하트 위 — Thank you · 날짜
  const fs = isW ? H * .14 : W * .168
  ctx.save(); ctx.font = `400 ${fs}px Fraunces`; const w1 = ctx.measureText('Thank ').width; ctx.font = `italic 400 ${fs}px Fraunces`; const w2 = ctx.measureText('you').width; ctx.restore()
  const tx = cx - (w1 + w2) / 2, ty = notch + fs * (isW ? 1 : 1.3)
  text(ctx, 'Thank ', tx, ty, { font: `400 ${fs}px Fraunces`, color: B.ink, align: 'left' })
  text(ctx, 'you', tx + w1, ty, { font: `italic 400 ${fs}px Fraunces`, color: B.ink, align: 'left' })
  text(ctx, dateEn(c.weddingDate) || '', cx, ty + fs * (isW ? .5 : .62), { font: `500 ${fs * .19}px Inter`, color: B.ink2, spacing: .3, upper: true })
}


export const SHARE_DRAWERS: Record<string, (ctx: Ctx, W: number, H: number, c: ThankYouCommon, st: State) => Promise<void>> = { album, letter: letterPulled, heart: heartOpen, sleeve }
