// 카카오톡 · 링크 미리보기 이미지 그리기 도구 (Canvas 2D) — 디자인별 share.ts 가 씀
import type { CropBox } from '@/lib/thank-you/schema'

export type Ctx = CanvasRenderingContext2D

const cache = new Map<string, Promise<HTMLImageElement | null>>()
export function loadImg(url: string | undefined): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null)
  if (!cache.has(url)) {
    cache.set(url, new Promise(res => {
      const im = new Image()
      im.crossOrigin = 'anonymous'
      im.onload = () => res(im)
      im.onerror = () => res(null)
      im.src = url
    }))
  }
  return cache.get(url)!
}

/** 웹 글꼴이 캔버스에 쓰이도록 미리 받아 둠 */
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;1,9..144,400&family=Inter:wght@500;600&family=Libre+Baskerville&family=Newsreader:ital,opsz,wght@1,6..72,400&family=Montserrat:wght@400&display=swap'
export async function ensureFonts(specs: string[]) {
  if (typeof document === 'undefined') return
  if (!document.getElementById('ty-share-fonts')) {
    const l = document.createElement('link')
    l.id = 'ty-share-fonts'; l.rel = 'stylesheet'; l.href = FONT_CSS
    document.head.appendChild(l)
    await new Promise(r => { l.onload = r; l.onerror = r; setTimeout(r, 3000) })
  }
  await Promise.all(specs.map(s => document.fonts.load(s).catch(() => [])))
}

/** 사진을 칸에 채움 — 에디터 크롭 영역이 있으면 그 영역을 칸 가운데에 맞춰 덮음 */
export function drawPhoto(ctx: Ctx, img: HTMLImageElement | null, crop: CropBox | undefined, x: number, y: number, w: number, h: number, fallback = '#D9D4CC') {
  ctx.save()
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip()
  if (!img) { ctx.fillStyle = fallback; ctx.fillRect(x, y, w, h); ctx.restore(); return }
  const nw = img.naturalWidth, nh = img.naturalHeight
  const cx = crop?.cropX ?? 0, cy = crop?.cropY ?? 0, cw = crop?.cropWidth ?? 1, ch = crop?.cropHeight ?? 1
  const s = Math.max(w / (cw * nw), h / (ch * nh))
  const dw = nw * s, dh = nh * s
  const dx = Math.min(x, Math.max(x + w - dw, x + w / 2 - (cx + cw / 2) * dw))
  const dy = Math.min(y, Math.max(y + h - dh, y + h / 2 - (cy + ch / 2) * dh))
  ctx.drawImage(img, dx, dy, dw, dh)
  ctx.restore()
}

/** 종이 결 — 무늬를 곱하기(multiply) · 부드러운 빛(soft-light)으로 얹음 */
export function paper(ctx: Ctx, tex: HTMLImageElement | null, x: number, y: number, w: number, h: number, tile: number, mode: GlobalCompositeOperation = 'soft-light', alpha = 1) {
  if (!tex) return
  const c = document.createElement('canvas'); c.width = c.height = Math.max(8, Math.round(tile))
  c.getContext('2d')!.drawImage(tex, 0, 0, c.width, c.height)
  const pat = ctx.createPattern(c, 'repeat')
  if (!pat) return
  ctx.save()
  ctx.globalCompositeOperation = mode; ctx.globalAlpha = alpha
  ctx.fillStyle = pat; ctx.fillRect(x, y, w, h)
  ctx.restore()
}

/** 글자 간격(em)을 지원하는 한 줄 쓰기 — 가운데 정렬 기본 */
export function text(ctx: Ctx, s: string, x: number, y: number, opt: { font: string; color: string; spacing?: number; align?: 'center' | 'left' | 'right'; upper?: boolean; shadow?: { x: number; y: number; blur: number; color: string }[] }) {
  const str = opt.upper ? s.toUpperCase() : s
  ctx.save()
  ctx.font = opt.font; ctx.fillStyle = opt.color; ctx.textBaseline = 'alphabetic'
  const size = parseFloat(/(\d+(\.\d+)?)px/.exec(opt.font)?.[1] || '16')
  const sp = (opt.spacing || 0) * size
  const chars = [...str]
  const width = chars.reduce((n, c) => n + ctx.measureText(c).width, 0) + sp * Math.max(0, chars.length - 1)
  let cx = opt.align === 'left' ? x : opt.align === 'right' ? x - width : x - width / 2
  const draw = () => { let px = cx; for (const c of chars) { ctx.fillText(c, px, y); px += ctx.measureText(c).width + sp } }
  for (const sh of opt.shadow || []) { ctx.save(); ctx.fillStyle = sh.color; ctx.shadowColor = 'transparent'; const ox = cx; cx += sh.x; ctx.translate(0, sh.y); ctx.filter = sh.blur ? `blur(${sh.blur}px)` : 'none'; draw(); ctx.restore(); cx = ox }
  draw()
  ctx.restore()
  return width
}

/** 글이 칸 폭을 넘으면 글자 크기를 줄여 맞춤 */
export function fitFont(ctx: Ctx, s: string, family: string, weight: string, maxSize: number, maxWidth: number, spacing = 0) {
  let size = maxSize
  for (; size > 8; size -= 1) {
    ctx.font = `${weight} ${size}px ${family}`
    const w = [...s].reduce((n, c) => n + ctx.measureText(c).width, 0) + spacing * size * Math.max(0, [...s].length - 1)
    if (w <= maxWidth) break
  }
  return size
}

export function shadowRect(ctx: Ctx, x: number, y: number, w: number, h: number, blur: number, color: string, dy = 0) {
  ctx.save()
  ctx.shadowColor = color; ctx.shadowBlur = blur; ctx.shadowOffsetY = dy
  ctx.fillStyle = color; ctx.fillRect(x, y, w, h)
  ctx.restore()
}

export function mix(a: string, b: string, t: number) {
  const p = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
  const A = p(a), B = p(b)
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`
}
