// LETTER — 봉투에서 카드를 꺼내 앞뒤로 읽는 감사장 (시안 dear drawer No.01 그대로, 프레임으로 표시)
import type { PhotoSlot, TextOverride, ThankYouCommon } from '@/lib/thank-you/schema'
import type { ThankYouFontId } from '@/lib/thank-you/fonts'
import type { DesignSpec } from '../registry'

export type LetterPalette = 'ivory' | 'olive' | 'rose' | 'cacao' | 'noir'

export interface LetterState {
  palette: LetterPalette
  font?: ThankYouFontId       // 한글 글꼴 (영문 제목 · 이름은 Libre Baskerville 그대로)
  card: PhotoSlot
  overrides: Partial<Record<'names' | 'frontLine' | 'place' | 'greeting', TextOverride>>
}

/** 확정 컬러 5종 — 테이블(바탕) · 봉투 · 카드 */
export const LETTER_PALETTES: { id: LetterPalette; name: string; table: string; envelope: string; card: string }[] = [
  { id: 'ivory', name: 'IVORY', table: '#E7E4DE', envelope: '#D3CABC', card: '#FCFAF5' },
  { id: 'olive', name: 'OLIVE', table: '#919675', envelope: '#D5D8C2', card: '#F5F2E9' },
  { id: 'rose', name: 'ROSE', table: '#191719', envelope: '#E5C6D0', card: '#F4E2E8' },
  { id: 'cacao', name: 'CACAO', table: '#F6F3E6', envelope: '#72534B', card: '#DFE8EC' },
  { id: 'noir', name: 'NOIR', table: '#302829', envelope: '#B9B6AE', card: '#FAF9F5' },
]

const en = (p: ThankYouCommon['groom']) => p.nameEn?.trim() || p.name

const TEXT_DEFAULTS: Record<string, (c: ThankYouCommon) => string> = {
  names: (c) => [en(c.groom), c.bride.name || c.bride.nameEn ? `& ${en(c.bride)}` : ''].filter(Boolean).join('\n'),
  frontLine: () => '저희의 시작을 함께해 주셔서\n진심으로 고맙습니다.',
  place: (c) => c.venueName || '',
}

export const letterSpec: DesignSpec<LetterState> = {
  id: 'letter',
  name: 'LETTER',
  no: '02',
  summary: '깔끔하고 정갈한 감사장을 원하시는 분께',
  ready: true,
  photoSlots: [{ key: 'card', label: '사진', aspect: 6 / 5, pick: 0 }],
  textSlots: [
    { key: 'names', label: '신랑신부 이름', source: 'names', limit: { recommend: 16, max: 20 }, rows: 2 },
    { key: 'frontLine', label: '짧은 감사 인사', source: 'design', limit: { recommend: 24, max: 30 }, rows: 2 },
    { key: 'place', label: '예식 장소', source: 'design', limit: { recommend: 12, max: 20 }, rows: 1 },
    { key: 'greeting', label: '감사 문구', source: 'greeting', limit: { recommend: 120, max: 250 } },
  ],
  sections: ['palette', 'font', 'photos', 'text'],
  flow: [
    { title: '카드 앞면', items: [{ photo: 'card' }, { text: 'names' }, { text: 'frontLine' }, { text: 'place' }] },
    { title: '카드 뒷면', items: ['presets', { text: 'greeting' }, 'signature'] },
  ],
  textDefault: (key, c) => TEXT_DEFAULTS[key]?.(c) ?? '',
  defaults: (c) => ({ palette: 'noir', font: 'dandi', card: { photoId: c.photos[0]?.id }, overrides: {} }),
}
