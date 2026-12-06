/**
 * 축하 한 병 — 하객이 고르는 참(별 · 하트 · 클로버 · 꽃 · 리본)
 * 3D 병(CharmBottle)과 아이콘(CharmIcon)이 같은 윤곽을 씀. three 없이 점 목록만 다룸 (아이콘 화면이 가볍게).
 *
 * 저장: geunnal_submissions.avatar_id 에 100 + 번호. 예전 하객(0~23)은 얼굴 캐릭터 그대로.
 */
export type CharmType = 'heart' | 'star' | 'clover' | 'flower' | 'ribbon'
export const CHARM_TYPES: CharmType[] = ['heart', 'star', 'clover', 'flower', 'ribbon']
export const CHARM_BASE = 100

/** meaning — 하객이 마음을 고를 때 보는 뜻 */
export const CHARM_INFO: Record<CharmType, { label: string; color: string; accent: string; meaning: string }> = {
  heart: { label: '하트', color: '#FF7FA8', accent: '#FF7FA8', meaning: '오래도록 서로를 사랑하길' },
  star: { label: '별', color: '#FFCE3D', accent: '#FFCE3D', meaning: '함께할 모든 날이 빛나길' },
  clover: { label: '클로버', color: '#4FCB90', accent: '#2FAE72', meaning: '작은 행운이 매일 함께하길' },
  flower: { label: '꽃', color: '#A985FF', accent: '#FFFDF8', meaning: '두 사람의 계절이 늘 아름답길' },
  ribbon: { label: '리본', color: '#5FAEFF', accent: '#3E92F0', meaning: '함께하는 일상이 선물 같기를' },
}

export const charmId = (t: CharmType) => CHARM_BASE + CHARM_TYPES.indexOf(t)
export const isCharmId = (id: number | null | undefined): id is number =>
  typeof id === 'number' && id >= CHARM_BASE && id < CHARM_BASE + CHARM_TYPES.length
/** 병에 담을 참 — 예전 얼굴 캐릭터를 고른 하객도 참 하나로 (번호에 따라 고르게) */
export const charmOf = (id: number | null | undefined): CharmType =>
  isCharmId(id) ? CHARM_TYPES[id - CHARM_BASE] : CHARM_TYPES[Math.abs(id || 0) % CHARM_TYPES.length]

/* ───────── 윤곽 (점 목록) ───────── */
export type Pt = [number, number]

function cubic(p0: Pt, p1: Pt, p2: Pt, p3: Pt, n: number, out: Pt[]) {
  for (let i = 1; i <= n; i++) {
    const t = i / n, u = 1 - t
    out.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ])
  }
}
/** 꼭짓점을 둥글린 다각형 */
function roundedPoly(pts: Pt[], r = 0.35, n = 8): Pt[] {
  const out: Pt[] = []
  const mid = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  pts.forEach((cur, i) => {
    const prev = pts[(i - 1 + pts.length) % pts.length], next = pts[(i + 1) % pts.length]
    const a = mid(cur, prev, r * 0.5), b = mid(cur, next, r * 0.5)
    for (let k = 0; k <= n; k++) {
      const t = k / n, u = 1 - t
      out.push([u * u * a[0] + 2 * u * t * cur[0] + t * t * b[0], u * u * a[1] + 2 * u * t * cur[1] + t * t * b[1]])
    }
  })
  return out
}
const circle = (r: number, n = 40): Pt[] => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r] as Pt)
const heart = (): Pt[] => {
  const o: Pt[] = [[0, -0.95]]
  cubic([0, -0.95], [-0.35, -0.6], [-1.05, -0.2], [-1.0, 0.3], 14, o)
  cubic([-1.0, 0.3], [-0.95, 0.85], [-0.3, 1.0], [0, 0.55], 14, o)
  cubic([0, 0.55], [0.3, 1.0], [0.95, 0.85], [1.0, 0.3], 14, o)
  cubic([1.0, 0.3], [1.05, -0.2], [0.35, -0.6], [0, -0.95], 14, o)
  o.pop()
  return o
}
const star = (): Pt[] => roundedPoly(Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.5 : 1; return [Math.cos(a) * r, Math.sin(a) * r] as Pt }), 0.55)
// 리본 고리 — 가운데에서 바깥으로 부푼 물방울
const loop = (): Pt[] => { const o: Pt[] = [[0, 0]]; cubic([0, 0], [-0.15, 0.55], [-0.95, 0.78], [-1.02, 0.28], 18, o); cubic([-1.02, 0.28], [-1.08, -0.18], [-0.55, -0.45], [0, 0], 18, o); o.pop(); return o }
const tail = (): Pt[] => roundedPoly([[-0.08, -0.05], [-0.58, -0.92], [-0.44, -0.86], [-0.34, -1.02], [0.06, -0.14]], 0.4)
const knot = (): Pt[] => roundedPoly([[-0.24, -0.27], [0.24, -0.27], [0.24, 0.27], [-0.24, 0.27]], 0.9)
const stem = (): Pt[] => roundedPoly([[0.02, -0.05], [0.12, -0.05], [0.42, -1.0], [0.3, -1.04]], 0.5)

/** 조각 — 점, 위치 · 회전 · 크기(음수면 좌우 뒤집음), 두께, 앞으로 튀어나옴, 재질(0 바탕 · 1 포인트) */
export interface CharmPart { pts: Pt[]; x: number; y: number; rot: number; s: number; depth: number; z: number; mat: 0 | 1 }
const P = (pts: Pt[], o: Partial<CharmPart> = {}): CharmPart => ({ pts, x: 0, y: 0, rot: 0, s: 1, depth: 0.26, z: 0, mat: 0, ...o })

export function charmParts(t: CharmType): CharmPart[] {
  switch (t) {
    case 'star': return [P(star(), { depth: 0.3 })]
    case 'heart': return [P(heart(), { depth: 0.3 })]
    case 'clover': return [
      ...[0, 1, 2, 3].map(k => { const a = Math.PI / 4 + (k * Math.PI) / 2; return P(heart(), { s: 0.44, rot: a - Math.PI / 2, x: Math.cos(a) * 0.5, y: Math.sin(a) * 0.5 }) }),
      P(stem(), { depth: 0.16, mat: 1, s: 0.75, x: 0.02, y: -0.12, z: -0.03 }),
    ]
    case 'flower': return [
      ...[0, 1, 2, 3, 4].map(k => P(circle(0.4), { x: Math.cos(Math.PI / 2 + (k * Math.PI * 2) / 5) * 0.55, y: Math.sin(Math.PI / 2 + (k * Math.PI * 2) / 5) * 0.55 })),
      P(circle(0.33), { mat: 1, depth: 0.3, z: 0.1 }),
    ]
    case 'ribbon': return [
      P(loop(), { depth: 0.24 }),
      P(loop(), { depth: 0.24, s: -1 }),
      P(tail(), { depth: 0.18, z: -0.04 }),
      P(tail(), { depth: 0.18, z: -0.04, s: -1 }),
      P(knot(), { mat: 1, depth: 0.34, z: 0.08 }),
    ]
  }
}

/** 조각 윤곽을 위치 · 회전 · 크기까지 적용한 점 (좌우 뒤집으면 감기는 방향도 되돌림) */
export function partOutline(p: CharmPart): Pt[] {
  const k = Math.abs(p.s), c = Math.cos(p.rot), sn = Math.sin(p.rot)
  let pts = p.pts.map(([x, y]) => [x * k * (p.s < 0 ? -1 : 1), y * k] as Pt)
  if (p.s < 0) pts = pts.reverse()
  return pts.map(([x, y]) => [x * c - y * sn + p.x, x * sn + y * c + p.y] as Pt)
}
