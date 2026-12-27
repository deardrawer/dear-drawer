// 실제로 나가는 공유 이미지 — 카카오톡 · URL 링크 미리보기(og:image) 따로
// 채널마다 디자인 템플릿을 쓸지 정함: 템플릿 = 디자인별 구도에 사진(위치 · 사진 바꾸기 가능) / 사진만 = 고른 사진을 고른 비율로 자름
import type { PhotoSlot, ThankYouDoc, ThankYouMeta } from '@/lib/thank-you/schema'
import { photoUrl } from '@/lib/thank-you/schema'
import { getDesignSpec } from '@/components/thank-you/designs/registry'

export type ShareChannel = 'kakao' | 'link'
export type KakaoRatio = '3:4' | '1:1' | '3:2'
export interface ShareSetting {
  mode: 'template' | 'photo'
  tplSlot?: PhotoSlot        // 템플릿 안 사진 (없으면 디자인의 대표 사진)
  photoSlot?: PhotoSlot      // 사진만 쓸 때
  ratio?: KakaoRatio         // 카카오 · 사진만 쓸 때
}

export const KAKAO_SIZE: Record<KakaoRatio, { w: number; h: number }> = { '3:4': { w: 900, h: 1200 }, '1:1': { w: 800, h: 800 }, '3:2': { w: 1200, h: 800 } }
export const LINK_SIZE = { w: 1200, h: 630 }

/** 디자인별 공유 이미지 속 사진 칸 — 어떤 사진 칸을 쓰는지 · 칸 비율(세로형 · 가로형) */
export const SHARE_MAIN_SLOT: Record<string, string> = { album: 'hero', letter: 'card', heart: 'heart', sleeve: 'window' }
export const SHARE_PHOTO_ASPECT: Record<string, { tall: number; wide: number }> = {
  album: { tall: 900 / 528, wide: 1200 / 378 },
  letter: { tall: 1.2, wide: 1.2 },
  heart: { tall: 900 / 802.2, wide: 1200 / 441 },
  sleeve: { tall: .8, wide: 1.5 },
}

export const shareSetting = (m: ThankYouMeta, ch: ShareChannel): ShareSetting => ((m[ch === 'kakao' ? 'shareKakao' : 'shareLink'] as ShareSetting) || { mode: 'template' })
export const kakaoRatio = (m: ThankYouMeta): KakaoRatio => { const s = shareSetting(m, 'kakao'); return s.mode === 'photo' ? (s.ratio || '3:4') : '3:4' }
export const kindOf = (ch: ShareChannel) => (ch === 'kakao' ? 'tall' : 'wide') as 'tall' | 'wide'

/** 템플릿 안 사진 — 따로 정하지 않았으면 디자인의 대표 사진 칸 그대로 */
export function templateSlot(d: ThankYouDoc, ch: ShareChannel): PhotoSlot | undefined {
  const s = shareSetting(d.meta, ch)
  if (s.tplSlot?.photoId) return s.tplSlot
  const spec = getDesignSpec(d.design)
  const st = { ...spec.defaults(d.common), ...(d.designs[d.design] || {}) } as Record<string, unknown>
  return st[SHARE_MAIN_SLOT[d.design]] as PhotoSlot | undefined
}

export const hashKey = (v: unknown) => String([...JSON.stringify(v)].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7))

/** 이 채널 이미지에 들어가는 내용 — 바뀔 때만 다시 만듦 */
export function channelKey(d: ThankYouDoc, ch: ShareChannel) {
  const s = shareSetting(d.meta, ch)
  if (s.mode === 'photo') return hashKey({ ch, u: photoUrl(d.common, s.photoSlot), c: s.photoSlot?.crop || null, r: kakaoRatio(d.meta) })
  const spec = getDesignSpec(d.design)
  const st = { ...spec.defaults(d.common), ...(d.designs[d.design] || {}) }
  return hashKey({ ch, design: d.design, st, slot: templateSlot(d, ch), photos: d.common.photos, date: d.common.weddingDate })
}

/** 저장 때 만들어 올린 이미지 */
export const kakaoImage = (m: ThankYouMeta) => (m.kakaoImage as string) || ''
export const linkImage = (m: ThankYouMeta) => (m.linkImage as string) || ''
