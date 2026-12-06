import { CHARM_INFO, charmParts, partOutline, type CharmType } from './charms'

/** 참 아이콘 (SVG) — 3D 참과 같은 윤곽 */
export default function CharmIcon({ type, size = 32 }: { type: CharmType; size?: number }) {
  const info = CHARM_INFO[type]
  const parts = charmParts(type).map(p => ({ pts: partOutline(p), z: p.z, mat: p.mat }))
  let mnx = 9, mxx = -9, mny = 9, mxy = -9
  parts.forEach(({ pts }) => pts.forEach(([x, y]) => { mnx = Math.min(mnx, x); mxx = Math.max(mxx, x); mny = Math.min(mny, y); mxy = Math.max(mxy, y) }))
  const k = 22 / Math.max(mxx - mnx, mxy - mny), ox = 14 - ((mnx + mxx) / 2) * k, oy = 14 + ((mny + mxy) / 2) * k
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-label={info.label} role="img">
      {parts.sort((a, b) => a.z - b.z).map((p, i) => (
        <path key={i} d={p.pts.map(([x, y], j) => `${j ? 'L' : 'M'}${(x * k + ox).toFixed(1)} ${(-y * k + oy).toFixed(1)}`).join(' ') + 'Z'}
          fill={p.mat ? info.accent : info.color} stroke="rgba(42,34,64,0.12)" strokeWidth={0.6} strokeLinejoin="round" />
      ))}
    </svg>
  )
}
