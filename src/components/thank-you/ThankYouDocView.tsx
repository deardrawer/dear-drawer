'use client'
// 감사장 문서(schema 'thankyou/1') → 고른 디자인의 화면. 하객 화면 · 에디터 미리보기 공용
import type { RefObject } from 'react'
import type { ThankYouDoc } from '@/lib/thank-you/schema'
import { getDesignSpec } from './designs/registry'
import { DESIGN_VIEWS } from './designs'
import { withSample } from '@/lib/thank-you/sampleDoc'

export default function ThankYouDocView({ doc: raw, scrollRoot, zoomable, sample, shareHref }: {
  doc: ThankYouDoc
  scrollRoot?: RefObject<HTMLElement | null>
  zoomable?: boolean
  sample?: boolean
  shareHref?: string
}) {
  // 에디터 미리보기 — 비어 있는 이름 · 날짜 · 사진은 샘플 감사장으로
  const doc = sample ? withSample(raw) : raw
  const View = DESIGN_VIEWS[doc.design]
  if (!View) return null
  const spec = getDesignSpec(doc.design)
  const state = { ...spec.defaults(doc.common), ...(doc.designs[doc.design] || {}) }
  return <View common={doc.common} state={state} scrollRoot={scrollRoot} zoomable={zoomable} sample={sample} shareHref={shareHref} />
}
