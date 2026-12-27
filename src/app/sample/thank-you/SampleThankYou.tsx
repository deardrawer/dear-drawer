'use client'
// 감사장 샘플 — 4종 디자인(?design=) · 컬러(?color=)를 바꿔 보는 하객 화면. 내용은 에디터 샘플과 같은 샘플 감사장
import { useSearchParams } from 'next/navigation'
import ThankYouDocView from '@/components/thank-you/ThankYouDocView'
import { DESIGN_SPECS, getDesignSpec } from '@/components/thank-you/designs/registry'
import { emptyCommon, emptyMeta, THANKYOU_SCHEMA, type ThankYouDesignId, type ThankYouDoc } from '@/lib/thank-you/schema'
import { DEFAULT_PRESET_ID, TEXT_PRESETS } from '@/lib/thank-you/text'
import { DEFAULT_LETTER_PRESET_ID, LETTER_PRESETS } from '@/lib/thank-you/presets'

/** 샘플에서 고를 수 있는 컬러 — 디자인마다 정해 둔 컬러 그대로 (ALBUM 은 포인트 컬러, 나머지는 팔레트) */
export const SAMPLE_COLOR_KEY: Record<string, 'accentColor' | 'palette'> = { album: 'accentColor', letter: 'palette', heart: 'palette', sleeve: 'palette' }

export default function SampleThankYou() {
  const q = useSearchParams()
  const want = q.get('design') as ThankYouDesignId | null
  const design = (want && DESIGN_SPECS.some(d => d.id === want && d.ready) ? want : 'album') as ThankYouDesignId
  const common = emptyCommon()
  common.text = {
    presetId: DEFAULT_PRESET_ID,
    greeting: TEXT_PRESETS.find(p => p.id === DEFAULT_PRESET_ID)!.greeting,
    letter: LETTER_PRESETS.find(p => p.id === DEFAULT_LETTER_PRESET_ID)!.letter,
  }
  const state = getDesignSpec(design).defaults(common) as unknown as Record<string, unknown>
  const color = q.get('color')
  if (color) state[SAMPLE_COLOR_KEY[design]] = color
  const doc: ThankYouDoc = { schema: THANKYOU_SCHEMA, design, common, designs: { [design]: state }, meta: emptyMeta() }
  // sample — 비어 있는 이름 · 날짜 · 사진을 샘플 감사장으로 채움 (ThankYouDocView 안에서)
  return <ThankYouDocView key={`${design}-${color}`} doc={doc} sample />
}
