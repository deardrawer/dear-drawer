// 카카오톡 공유 썸네일 그리기 (브라우저 전용) — 종이 초대장 · 타이포그래피 포스터, 가로형 2:1
// 테마 컬러 바탕 + 같은 세트의 글자색, 장식 없이 크기 · 굵기 · 여백만으로 위계
//   왼쪽: YOU'RE INVITED (작게, 자간 넓게) / Save · the Date. (세리프, 크게) / 신랑 & 신부
//   오른쪽: 모임 날짜 앞뒤 사흘 달력 — 모임 날만 글자색으로 채우고 숫자는 바탕색 (날짜가 없으면 달력 없음)
import type { CardTheme } from './geunnalShareTheme'
import { SHARE_THUMB_W, SHARE_THUMB_H, thumbDay } from './geunnalShareThumb'

// Save the Date — 하객 화면 날짜(11.28)와 같은 Instrument Serif
const SERIF = "'Instrument Serif', 'Times New Roman', serif"
const SERIF_CSS = 'https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&display=swap'
const FONT = "'Pretendard Variable', Pretendard, -apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif"
const S = SHARE_THUMB_W / 800 // 800×400 기준으로 설계 → 실제 크기 배율
const M = 48 * S // 바깥 여백 (8의 배수)

/** 자간을 넣어 한 줄 쓰기 (canvas letterSpacing 미지원 브라우저도 같게) */
function drawTracked(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, tracking: number) {
  let cx = x
  for (const ch of text) {
    ctx.fillText(ch, cx, y)
    cx += ctx.measureText(ch).width + tracking
  }
}

function trackedWidth(ctx: CanvasRenderingContext2D, text: string, tracking: number) {
  let w = 0
  for (const ch of text) w += ctx.measureText(ch).width + tracking
  return w - tracking
}

/** 폭에 맞게 글자 크기 줄이기 */
function fitSize(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, max: number, trackEm = 0) {
  let s = size
  for (; s > 12; s -= 2) {
    ctx.font = `${weight} ${s}px ${FONT}`
    if (trackedWidth(ctx, text, s * trackEm) <= max) break
  }
  return s
}

const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER']
const DOWS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

export async function drawShareThumb({ groom, bride, theme, date }: { groom: string; bride: string; theme: CardTheme; date: string }): Promise<Blob> {
  const names = `${groom.trim()} & ${bride.trim()}`
  if (!document.querySelector(`link[href="${SERIF_CSS}"]`)) {
    const l = document.createElement('link')
    l.rel = 'stylesheet'
    l.href = SERIF_CSS
    document.head.appendChild(l)
    await new Promise((r) => { l.onload = r; l.onerror = r; setTimeout(r, 3000) })
  }
  const fonts = document.fonts
  if (fonts?.load) {
    await Promise.all([
      fonts.load(`400 ${96 * S}px ${SERIF}`, 'Save'),
      fonts.load(`italic 400 ${96 * S}px ${SERIF}`, 'the Date.'),
      fonts.load(`500 ${26 * S}px ${FONT}`, names),
      fonts.load(`500 ${16 * S}px ${FONT}`, "YOU'RE INVITED"),
    ]).catch(() => {})
    // 글꼴이 덜 불러와진 채로 그리면 대체 글꼴 이미지가 저장소에 남음 → 이번엔 그리지 않고 다음에 다시
    if (!fonts.check(`400 ${96 * S}px ${SERIF}`, 'Save') || !fonts.check(`500 ${26 * S}px ${FONT}`, names)) throw new Error('fonts')
  }

  const canvas = document.createElement('canvas')
  canvas.width = SHARE_THUMB_W
  canvas.height = SHARE_THUMB_H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas')
  const max = SHARE_THUMB_W - M * 2

  ctx.fillStyle = theme.value
  ctx.fillRect(0, 0, SHARE_THUMB_W, SHARE_THUMB_H)
  ctx.fillStyle = theme.ink
  ctx.textBaseline = 'alphabetic'

  // 왼쪽 위 — 영문 소제목
  ctx.font = `500 ${16 * S}px ${FONT}`
  drawTracked(ctx, "YOU'RE INVITED", M, M + 16 * S, 16 * S * 0.24)

  // 달력 칸 (800×400 기준 좌표) — 오른쪽 끝까지 이어지는 표
  const day = thumbDay(date)
  const CX = 424 * S, COL = 112 * S, TOP = 88 * S, HEAD = 136 * S, BOT = 352 * S
  const leftMax = day ? CX - M - 24 * S : max

  // 가운데 — Save / the Date. (가장 크게, 작은 카톡 썸네일에서도 읽히게)
  const big = day ? 88 * S : 100 * S
  ctx.font = `400 ${big}px ${SERIF}`
  drawTracked(ctx, 'Save', M - 3 * S, (day ? 176 : 184) * S, big * -0.01)
  ctx.font = `italic 400 ${big}px ${SERIF}`
  drawTracked(ctx, 'the Date.', M - 2 * S, (day ? 256 : 272) * S, big * -0.01)

  if (day) {
    const [y, m, d] = day.split('-').map(Number)
    const line = Math.max(1, Math.round(1.5 * S))
    // 달 이름 — YOU'RE INVITED 와 같은 줄
    ctx.font = `500 ${16 * S}px ${FONT}`
    drawTracked(ctx, MONTHS[m - 1], CX + 16 * S, M + 16 * S, 16 * S * 0.24)
    // 표 선 — 가로 세 줄은 오른쪽 끝까지, 세로는 칸 경계 (마지막 칸은 끝까지 열어 둠)
    ctx.fillRect(CX, TOP, SHARE_THUMB_W - CX, line)
    ctx.fillRect(CX, HEAD, SHARE_THUMB_W - CX, line)
    ctx.fillRect(CX, BOT, SHARE_THUMB_W - CX, line)
    for (let k = 0; k <= 2; k++) ctx.fillRect(CX + COL * k, TOP, line, BOT - TOP)
    for (let k = 0; k < 3; k++) {
      const dt = new Date(Date.UTC(y, m - 1, d + k - 1))
      const x = CX + COL * k + 16 * S
      ctx.fillStyle = theme.ink
      ctx.font = `500 ${15 * S}px ${FONT}`
      drawTracked(ctx, DOWS[dt.getUTCDay()], x, HEAD - 17 * S, 15 * S * 0.12)
      if (k === 1) {
        // 모임 날 — 칸을 글자색으로 채우고 숫자는 바탕색
        ctx.fillRect(CX + COL, HEAD, COL + line, BOT - HEAD + line)
        ctx.fillStyle = theme.value
      }
      ctx.font = `400 ${48 * S}px ${SERIF}`
      ctx.fillText(String(dt.getUTCDate()), x, HEAD + 56 * S)
    }
    ctx.fillStyle = theme.ink
  }

  // 왼쪽 아래 — 신랑 & 신부
  const ns = fitSize(ctx, names, 500, 26 * S, leftMax, -0.01)
  ctx.font = `500 ${ns}px ${FONT}`
  drawTracked(ctx, names, M, SHARE_THUMB_H - M, ns * -0.01)

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png'))
}
