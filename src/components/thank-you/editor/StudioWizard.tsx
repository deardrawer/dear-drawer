'use client'
// 감사장 에디터 4단계 — 디자인 → 정보 → 사진 · 문구 · 꾸미기 → 공유 · 발행
import { useCallback } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useThankYouDocStore, type StudioStep } from '@/store/thankYou/docStore'
import { getDesignSpec } from '@/components/thank-you/designs/registry'
import StepDesign from './steps/StepDesign'
import StepInfo from './steps/StepInfo'
import StepContent from './steps/StepContent'
import StepPublish from './steps/StepPublish'

const STEPS: { step: StudioStep; tab: string; title: string }[] = [
  { step: 1, tab: '디자인', title: '디자인' },
  { step: 2, tab: '정보', title: '정보' },
  { step: 3, tab: '사진 · 문구', title: '사진 · 문구 · 꾸미기' },
  { step: 4, tab: '발행', title: '공유 · 발행' },
]

export default function StudioWizard({ invitationId, slug, onSave, onSlugChange }: {
  invitationId: string | null
  slug: string | null
  onSave: () => Promise<void>
  onSlugChange: (s: string) => Promise<void>
}) {
  const { step, setStep, doc } = useThankYouDocStore()
  const spec = getDesignSpec(doc.design)

  const go = useCallback((s: StudioStep) => {
    setStep(s)
    requestAnimationFrame(() => { const el = document.getElementById('thankyou-wizard-scroll-area'); if (el) el.scrollTop = 0 })
  }, [setStep])

  return (
    <div className="flex flex-col h-full wizard-content">
      <div className="shrink-0 wizard-sticky-header">
        <div className="h-1 neu-progress-bar mx-6 mt-2 rounded-full">
          <div className="h-full neu-progress-fill rounded-full transition-all duration-300 ease-out" style={{ width: `${(step / 4) * 100}%` }} />
        </div>
        <div className="px-4 sm:px-8 py-3 flex items-center gap-3 sm:gap-5">
          {STEPS.map(s => (
            <button key={s.step} onClick={() => go(s.step)} className={`pb-1 text-[11px] sm:text-xs tracking-wider whitespace-nowrap ${s.step === step ? 'neu-tab-active' : 'neu-tab'}`}>
              {s.tab}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto" id="thankyou-wizard-scroll-area">
        <div className="px-8 pt-6 pb-0">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[22px] font-semibold tracking-tight text-[#2C2824]">{STEPS[step - 1].title}</h2>
            {step > 1 && (
              <button type="button" onClick={() => go(1)} className="shrink-0 text-xs text-gray-500 px-3 py-1.5 rounded-full border border-gray-200 hover:border-[#A37E69]">
                {spec.name} · 디자인 바꾸기
              </button>
            )}
          </div>
          <div className="mt-5" style={{ height: 1, background: 'var(--ed-border)' }} />
        </div>
        {step === 1 && <StepDesign invitationId={invitationId} />}
        {step === 2 && <StepInfo />}
        {step === 3 && <StepContent invitationId={invitationId} />}
        {step === 4 && <StepPublish invitationId={invitationId} slug={slug} onSave={onSave} onSlugChange={onSlugChange} />}
      </div>

      <div className="shrink-0 wizard-sticky-footer">
        <div className="px-6 py-4 flex items-center justify-between gap-4">
          <button onClick={() => step > 1 && go((step - 1) as StudioStep)} disabled={step === 1} className={`flex-1 neu-btn h-11 text-sm flex items-center justify-center ${step === 1 ? 'opacity-40 cursor-not-allowed' : ''}`}>
            <ChevronLeft className="w-5 h-5 mr-1" />이전
          </button>
          {step < 4 && (
            <button onClick={() => go((step + 1) as StudioStep)} className="flex-[2] neu-btn-primary h-11 text-sm flex items-center justify-center rounded-xl">
              다음 단계<ChevronRight className="w-5 h-5 ml-1" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
