'use client'
// ① 디자인 — 디자인 선택 → 컬러 → 폰트 (그 디자인에 있는 것만). 언제든 돌아와 바꿀 수 있고, 디자인마다 작업한 내용은 그대로 남음
import { DESIGN_SPECS, getDesignSpec } from '@/components/thank-you/designs/registry'
import { DESIGN_PANELS } from '@/components/thank-you/designs'
import { useThankYouDocStore } from '@/store/thankYou/docStore'
import { Divider, Section } from '../ui'
import DesignDiagram from '../DesignDiagram'

const STYLE_SECTIONS = [{ key: 'palette', title: '컬러' }, { key: 'font', title: '폰트' }] as const

export default function StepDesign({ invitationId }: { invitationId: string | null }) {
  const { doc, setDesign, updateDesign } = useThankYouDocStore()
  const spec = getDesignSpec(doc.design)
  const Panel = DESIGN_PANELS[doc.design]
  const state = { ...spec.defaults(doc.common), ...(doc.designs[doc.design] || {}) } as Record<string, unknown>
  return (
    <div className="p-6 space-y-7">
      <div>
        <div className="grid grid-cols-4 gap-2 max-w-[360px]">
          {DESIGN_SPECS.map(d => {
            const selected = doc.design === d.id
            const made = !!doc.designs[d.id]
            return (
              <button
                key={d.id}
                type="button"
                disabled={!d.ready}
                onClick={() => setDesign(d.id)}
                aria-pressed={selected}
                aria-label={`${d.no} ${d.name}`}
                className={`text-left rounded-xl border-2 overflow-hidden transition-colors ${selected ? 'border-[#A37E69]' : 'border-transparent'} ${d.ready ? 'hover:border-[#A37E69]/40' : 'opacity-50 cursor-not-allowed'}`}
              >
                <div className="aspect-[3/4] bg-[#EFEBE5] relative p-2">
                  <DesignDiagram id={d.id} />
                  {!d.ready && <span className="absolute bottom-1 left-0 right-0 text-center text-[9px] tracking-[.15em] text-gray-400">준비 중</span>}
                  {made && !selected && d.ready && <span className="absolute top-1 left-1 w-1.5 h-1.5 rounded-full bg-[#A37E69]" aria-label="작업 중" />}
                </div>
                <p className="px-1.5 py-1.5 bg-white text-[10.5px] font-semibold tracking-wide text-[#2C2824] whitespace-nowrap"><span className="text-gray-400 font-normal mr-0.5">{d.no}</span>{d.name}</p>
              </button>
            )
          })}
        </div>
        <p className="mt-2.5 text-xs text-gray-500">{spec.summary}</p>
      </div>
      {Panel && STYLE_SECTIONS.filter(x => spec.sections.includes(x.key)).map(x => (
        <div key={x.key} className="space-y-7">
          <Divider />
          <Section title={x.title}>
            <Panel section={x.key} invitationId={invitationId} common={doc.common} state={state} update={(patch) => updateDesign(patch)} />
          </Section>
        </div>
      ))}
    </div>
  )
}
