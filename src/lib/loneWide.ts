/**
 * 갤러리 격자에서 마지막 사진이 한 장만 남을 때 — 전체 폭 가로 사진(3:2)으로
 *
 * 세로 칸용 자르기(cropX · cropY · cropWidth · cropHeight)는 그대로 두고, 가로용 자르기는 `wide` 에 따로 저장.
 * 사진을 더 넣어 짝수가 되면 원래 세로 자르기로 돌아감. `wide` 가 없으면 세로 자르기를 가로 칸에 맞춰
 * 가운데 기준으로 보여 줌 (CroppedImageDiv 가 자르기 영역을 칸에 꽉 채움)
 */
export const LONE_ASPECT = 3 / 2
export const LONE_ASPECT_CSS = '3 / 2'

export interface WideCrop {
  cropX: number
  cropY: number
  cropWidth: number
  cropHeight: number
}

/** cols 칸 격자에서 index 번째(0부터)가 마지막 줄에 혼자 남는지 */
export function isLoneLast(index: number, count: number, cols = 2): boolean {
  return count > 0 && count % cols === 1 && index === count - 1
}

/** 칸에 쓸 자르기 — 혼자 남은 사진이면 가로용(있을 때), 아니면 원래 자르기 */
export function cropOf<T extends { cropX?: number; cropY?: number; cropWidth?: number; cropHeight?: number; wide?: WideCrop }>(
  img: T,
  lone: boolean,
): WideCrop {
  const c = lone && img.wide ? img.wide : img
  return { cropX: c.cropX ?? 0, cropY: c.cropY ?? 0, cropWidth: c.cropWidth ?? 1, cropHeight: c.cropHeight ?? 1 }
}

/** 에디터 — 가로용 자르기 편집값 (없으면 처음 값 → 자르기 창이 가운데로 자동 맞춤) */
export function wideEditValue(img: { url: string; wide?: WideCrop }) {
  return { url: img.url, ...(img.wide || { cropX: 0, cropY: 0, cropWidth: 1, cropHeight: 1 }) }
}
