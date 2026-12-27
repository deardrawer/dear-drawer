'use client'
// LETTER 하객 화면 · 미리보기 — 시안 프레임에 공통 정보 + LETTER 설정을 넘겨줌
import type { RefObject } from 'react'
import { photoUrl, type ThankYouCommon } from '@/lib/thank-you/schema'
import { autoSignature, dateEn, dateKo, fillPlaceholders, paragraphs, parentsParts, parseYmd, resolveOverride, TEXT_PRESETS, DEFAULT_PRESET_ID } from '@/lib/thank-you/text'
import { thankYouFont } from '@/lib/thank-you/fonts'
import FrameView from '../FrameView'
import { LETTER_FRAME_HTML } from './frame'
import { LETTER_PALETTES, letterSpec, type LetterState } from './spec'

const MON = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'Jun.', 'Jul.', 'Aug.', 'Sep.', 'Oct.', 'Nov.', 'Dec.']
/** 감사장을 보내는 달 — 예식 다음 달 (시안: 26 December 2026 → Jan. 2027) */
function sendMonth(d: string): string {
  const p = parseYmd(d)
  if (!p) return ''
  const m = p.m % 12, y = p.m === 12 ? p.y + 1 : p.y
  return `${MON[m]} ${y}`
}

export default function LetterView({ common, state, scrollRoot, sample, shareHref }: {
  common: ThankYouCommon
  state: LetterState
  scrollRoot?: RefObject<HTMLElement | null>
  zoomable?: boolean
  sample?: boolean
  shareHref?: string
}) {
  const palette = LETTER_PALETTES.find(p => p.id === state.palette) || LETTER_PALETTES[0]
  const t = (key: 'names' | 'frontLine' | 'place' | 'greeting') => {
    const base = key === 'greeting' ? common.text.greeting : (letterSpec.textDefault?.(key, common) ?? '')
    return fillPlaceholders(resolveOverride(state.overrides?.[key], base).value, common)
  }
  const sampleGreeting = TEXT_PRESETS.find(p => p.id === DEFAULT_PRESET_ID)!.greeting
  const names = t('names') || (sample ? 'Jihun\n& Seoyeon' : '')
  const greeting = t('greeting') || (sample ? sampleGreeting : '')
  const en = (p: ThankYouCommon['groom']) => p.nameEn?.trim() || p.name
  const kin = (p: ThankYouCommon['groom']) => {
    const x = parentsParts(p)
    return { who: p.fullName || p.name, par: x ? `${x.parents}${p.relation?.trim() ? ' ' + p.relation.trim() : ''}` : '' }
  }
  const signature = autoSignature(common, sample ? '지훈 · 서연 드림' : '')

  const data = {
    palette: palette.id,
    fontFamily: thankYouFont(state.font).fontFamily,
    parents: common.showParents,
    dateKo: dateKo(common.weddingDate) || (sample ? '2026. 12. 26' : ''),
    dateEn: dateEn(common.weddingDate) || (sample ? '26 December 2026' : ''),
    sendMonth: sendMonth(common.weddingDate) || (sample ? 'Jan. 2027' : ''),
    namesLines: names.split('\n'),
    frontLines: t('frontLine').split('\n'),
    placeLines: t('place') ? t('place').split('\n') : [],
    paragraphs: paragraphs(greeting).map(p => p.split('\n')),
    share: shareHref !== undefined,   // 카드를 꺼낸 뒤 '확대 보기' 아래 '사진 보내기'
    signatureLines: signature ? signature.split('\n') : [],   // 서명을 지우면 빠짐
    from: [en(common.groom), en(common.bride)].filter(Boolean).join(' & ') || (sample ? 'Jihun & Seoyeon' : ''),
    groom: kin(common.groom),
    bride: kin(common.bride),
    photo: { src: photoUrl(common, state.card) || (sample ? '/thank-you/letter/sample.jpg' : ''), crop: state.card?.crop },
  }

  return <FrameView html={LETTER_FRAME_HTML} shareHref={shareHref} data={data} boxed={!!scrollRoot} background={palette.table} title="감사장" />
}
