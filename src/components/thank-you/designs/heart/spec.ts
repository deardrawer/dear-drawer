// HEART — 접힌 봉투가 접은 순서의 반대로 펼쳐지며 하트가 되는 감사장 (시안 dear drawer No.03 그대로, 프레임으로 표시)
import type { PhotoSlot, TextOverride, ThankYouCommon } from '@/lib/thank-you/schema'
import type { ThankYouFontId } from '@/lib/thank-you/fonts'
import type { DesignSpec } from '../registry'

export type HeartPalette = 'ivory' | 'rouge' | 'cocoa' | 'olive' | 'burgundy'

export interface HeartState {
  palette: HeartPalette
  font?: ThankYouFontId       // 한글 글꼴 (영문 Thank you · 이름 · 날짜는 Fraunces · Inter 그대로)
  mode: 'short' | 'long'
  heart: PhotoSlot            // 펼친 하트 옆 작은 하트 사진
  overrides: Partial<Record<'names' | 'heartGreeting' | 'heartLine' | 'letter', TextOverride>>
}

/** 확정 컬러 5종 — 바탕 · 봉투(바깥) · 하트(안쪽) */
export const HEART_PALETTES: { id: HeartPalette; no: string; name: string; bg: string; out: string; inner: string }[] = [
  { id: 'ivory', no: '01', name: 'Classic Ivory', bg: '#393939', out: '#E2DCD0', inner: '#FAF7F0' },
  { id: 'rouge', no: '02', name: 'Rouge & Blush', bg: '#DCC0BE', out: '#F2E7D7', inner: '#921F2B' },
  { id: 'cocoa', no: '03', name: 'Cocoa & Blue', bg: '#49372F', out: '#E9E2D3', inner: '#B9D0D7' },
  { id: 'olive', no: '04', name: 'Olive & Butter', bg: '#464B32', out: '#A4AA80', inner: '#F1E5B6' },
  { id: 'burgundy', no: '05', name: 'Burgundy & Rose', bg: '#392529', out: '#802D3D', inner: '#E5BFC9' },
]

const en = (p: ThankYouCommon['groom']) => p.nameEn?.trim() || p.name

const TEXT_DEFAULTS: Record<string, (c: ThankYouCommon) => string> = {
  names: (c) => [en(c.groom), en(c.bride)].filter(Boolean).join(' & '),
  // 하트 안은 하트 폭이 아래로 갈수록 좁아져 짧은 인사만 들어감 — 시안 문구가 기본
  heartGreeting: () => '저희의 시작을 함께해 주셔서\n진심으로 고맙습니다.\n\n받은 마음, 오래 간직하겠습니다.',
  heartLine: () => '함께해 주셔서 고맙습니다',
}

export const heartSpec: DesignSpec<HeartState> = {
  id: 'heart',
  name: 'HEART',
  no: '03',
  summary: '사랑스럽고 특별한 감사장을 전하고 싶은 분께',
  ready: true,
  photoSlots: [{ key: 'heart', label: '하트 사진', aspect: 2 / 1.8244, pick: 0 }],
  textSlots: [
    { key: 'names', label: '봉투 이름', source: 'names', limit: { recommend: 15, max: 20 } },
    { key: 'heartGreeting', label: '하트 안 인사', source: 'design', modes: ['short'], limit: { recommend: 40, max: 60 } },
    { key: 'heartLine', label: '하트 문구', source: 'design', modes: ['long'], limit: { recommend: 10, max: 14 } },
    { key: 'letter', label: '긴 편지', source: 'letter', modes: ['long'], limit: { recommend: 600, max: 1200 } },
  ],
  sections: ['palette', 'font', 'photos', 'mode', 'text'],
  // 하객 화면 순서: 봉투 → 펼친 하트 → 하트 사진 → (긴 편지)
  flow: [
    { title: '봉투', items: [{ text: 'names' }] },
    { title: '하트', items: ['mode', { text: 'heartGreeting' }, { text: 'heartLine' }, 'signature'] },
    { title: '사진', items: [{ photo: 'heart' }] },
    { title: '긴 편지', items: ['letterPresets', { text: 'letter' }] },
  ],
  textDefault: (key, c) => TEXT_DEFAULTS[key]?.(c) ?? '',
  defaults: (c) => ({ palette: 'cocoa', font: 'modern', mode: 'short', heart: { photoId: c.photos[0]?.id }, overrides: {} }),
}
