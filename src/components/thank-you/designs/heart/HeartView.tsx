'use client'
// HEART 하객 화면 · 미리보기 — 시안 프레임에 공통 정보 + HEART 설정을 넘겨줌
import type { RefObject } from 'react'
import { photoUrl, type ThankYouCommon } from '@/lib/thank-you/schema'
import { autoSignature, dateEn, fillPlaceholders, paragraphs, resolveOverride } from '@/lib/thank-you/text'
import { DEFAULT_LETTER_PRESET_ID, LETTER_PRESETS } from '@/lib/thank-you/presets'
import { thankYouFont } from '@/lib/thank-you/fonts'
import FrameView from '../FrameView'
import { HEART_FRAME_HTML } from './frame'
import { HEART_PALETTES, heartSpec, type HeartState } from './spec'

export default function HeartView({ common, state, scrollRoot, sample }: {
  common: ThankYouCommon
  state: HeartState
  scrollRoot?: RefObject<HTMLElement | null>
  zoomable?: boolean
  sample?: boolean
}) {
  const palette = HEART_PALETTES.find(p => p.id === state.palette) || HEART_PALETTES[0]
  const t = (key: 'names' | 'heartGreeting' | 'heartLine' | 'letter') => {
    const base = key === 'letter' ? common.text.letter : (heartSpec.textDefault?.(key, common) ?? '')
    return fillPlaceholders(resolveOverride(state.overrides?.[key], base).value, common)
  }
  const sampleLetter = LETTER_PRESETS.find(p => p.id === DEFAULT_LETTER_PRESET_ID)?.letter || ''
  const signature = autoSignature(common, sample ? '한지훈 · 윤서연 드림' : '')

  const data = {
    palette: palette.id,
    fontFamily: thankYouFont(state.font).fontFamily,
    mode: state.mode,
    names: t('names') || (sample ? 'Jihun & Seoyeon' : ''),
    dateEn: dateEn(common.weddingDate) || (sample ? '26 December 2026' : ''),
    greeting: paragraphs(t('heartGreeting')).map(p => p.split('\n')),
    signatureLines: signature ? signature.split('\n') : [],   // 서명을 지우면 빠짐
    heartLine: t('heartLine'),
    letter: paragraphs(t('letter') || (sample ? sampleLetter : '')).map(p => p.split('\n')),
    photo: { src: photoUrl(common, state.heart) || (sample ? '/thank-you/heart/sample.jpg' : ''), crop: state.heart?.crop },
  }

  return <FrameView html={HEART_FRAME_HTML} data={data} boxed={!!scrollRoot} background={palette.bg} title="감사장" />
}
