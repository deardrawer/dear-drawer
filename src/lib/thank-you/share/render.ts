// 공유 이미지 만들기 — 카카오톡 · URL 링크 미리보기 각각 (디자인 템플릿 또는 사진만)
import type { CropBox, PhotoSlot, ThankYouDoc } from '@/lib/thank-you/schema'
import { photoUrl } from '@/lib/thank-you/schema'
import { getDesignSpec } from '@/components/thank-you/designs/registry'
import { SHARE_DRAWERS } from './designs'
import { drawPhoto, loadImg } from './draw'
import { kakaoRatio, KAKAO_SIZE, kindOf, LINK_SIZE, SHARE_MAIN_SLOT, shareSetting, templateSlot, type ShareChannel } from './final'

export const SHARE_SIZES = { tall: { w: 900, h: 1200 }, wide: { w: 1200, h: 630 } } as const

/** 디자인 템플릿 — slot 을 주면 그 사진 · 위치로 */
export async function renderShareCanvas(doc: ThankYouDoc, kind: keyof typeof SHARE_SIZES, slot?: PhotoSlot): Promise<HTMLCanvasElement | null> {
  const draw = SHARE_DRAWERS[doc.design]
  if (!draw) return null
  const { w, h } = SHARE_SIZES[kind]
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const spec = getDesignSpec(doc.design)
  const state = { ...spec.defaults(doc.common), ...(doc.designs[doc.design] || {}) } as Record<string, unknown>
  if (slot?.photoId) state[SHARE_MAIN_SLOT[doc.design]] = slot
  await draw(ctx, w, h, doc.common, state)
  return canvas
}

/** 사진만 — 고른 비율 · 위치로 자름 */
export async function renderCroppedCanvas(url: string | undefined, crop: CropBox | undefined, w: number, h: number): Promise<HTMLCanvasElement | null> {
  const img = await loadImg(url)
  if (!img) return null
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  drawPhoto(ctx, img, crop, 0, 0, w, h)
  return canvas
}

/** 채널 설정대로 그림 */
export function renderChannel(doc: ThankYouDoc, ch: ShareChannel) {
  const s = shareSetting(doc.meta, ch)
  if (s.mode === 'photo') {
    const size = ch === 'kakao' ? KAKAO_SIZE[kakaoRatio(doc.meta)] : LINK_SIZE
    return renderCroppedCanvas(photoUrl(doc.common, s.photoSlot), s.photoSlot?.crop, size.w, size.h)
  }
  return renderShareCanvas(doc, kindOf(ch), templateSlot(doc, ch))
}

export async function canvasBlob(c: HTMLCanvasElement | null): Promise<Blob | null> {
  if (!c) return null
  try { return await new Promise<Blob | null>(res => c.toBlob(res, 'image/jpeg', .9)) } catch { return null }   // 다른 주소의 사진이라 캔버스가 막힌 경우
}
