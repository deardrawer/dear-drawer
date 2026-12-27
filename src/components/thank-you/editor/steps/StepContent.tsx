'use client'
// ③ 사진 · 문구 · 꾸미기 — 고른 디자인에 필요한 항목만 (spec.sections 순서대로)
import { useThankYouDocStore } from '@/store/thankYou/docStore'
import { getDesignSpec, type DesignPhotoSlot, type DesignTextSlot, type FlowItem } from '@/components/thank-you/designs/registry'
import { DESIGN_PANELS } from '@/components/thank-you/designs'
import { useEffect, type ReactNode } from 'react'
import { defaultSignature, fillPlaceholders, presetsFor, resolveOverride, TONE_LABEL, TEXT_PRESETS } from '@/lib/thank-you/text'
import { LETTER_PRESETS, letterPresetsFor } from '@/lib/thank-you/presets'
import type { PhotoSlot, TextOverride, ThankYouCommon } from '@/lib/thank-you/schema'
import PhotoSlotField from '../PhotoSlotField'
import LimitTextField from '../LimitTextField'
import { Divider, inputCls, Label, Section } from '../ui'

// 컬러 · 폰트는 ① 디자인 단계에서 고름 — 여기는 사진 · 구성 · 문구 · 배경음악
// 짧은 인사 / 긴 편지(mode)는 문구 칸 맨 위에서 고름
const SECTION_TITLE: Record<string, string> = { photos: '사진', text: '문구', bgm: '배경음악' }

export default function StepContent({ invitationId }: { invitationId: string | null }) {
  const { doc, updateCommon, updateDesign, setOverride, addPhotos, removePhoto } = useThankYouDocStore()
  const spec = getDesignSpec(doc.design)
  const c = doc.common
  const state = { ...spec.defaults(c), ...(doc.designs[doc.design] || {}) } as Record<string, unknown>
  const Panel = DESIGN_PANELS[doc.design]
  const mode = (state.mode as 'short' | 'long' | undefined) || 'short'
  const overrides = (state.overrides || {}) as Record<string, TextOverride | undefined>

  const commonValue = (slot: DesignTextSlot, cc: ThankYouCommon): string =>
    slot.source === 'names' || slot.source === 'design' ? (spec.textDefault?.(slot.key, cc) ?? '') : cc.text[slot.source]

  const textSlots = spec.textSlots.filter(t => !t.modes || t.modes.includes(mode))
  // 예시 문구의 {예식일} · {자녀} 같은 자리표시자는 입력칸에 그대로 보이지 않게 실제 이름 · 날짜로 바꿔 넣음
  const filled = (t: string) => fillPlaceholders(t, c)
  const isLong = spec.sections.includes('mode') && mode === 'long'
  const currentPreset = TEXT_PRESETS.find(p => p.sender === c.sender.type && filled(p.greeting) === c.text.greeting)
  const currentLetter = LETTER_PRESETS.find(p => p.sender === c.sender.type && filled(p.letter) === c.text.letter)
  useEffect(() => {
    if (!/\{(신랑|신부|자녀|예식일)\}/.test(c.text.greeting + c.text.letter)) return
    updateCommon(x => ({ ...x, text: { ...x.text, greeting: fillPlaceholders(x.text.greeting, x), letter: fillPlaceholders(x.text.letter, x) } }))
  }, [c.text.greeting, c.text.letter, updateCommon])

  // 짧은 인사 예시는 짧은 인사만, 긴 편지 예시는 긴 편지만 바꿈. 직접 고친 문구를 덮을 때만 확인
  const applyPreset = (id: string) => {
    const p = TEXT_PRESETS.find(x => x.id === id)
    if (!p) return
    const untouched = !c.text.greeting || TEXT_PRESETS.some(x => filled(x.greeting) === c.text.greeting)
    if (!untouched && !window.confirm('지금 쓴 인사를 예시 문구로 바꿀까요?')) return
    updateCommon(x => ({ ...x, text: { ...x.text, presetId: p.id, greeting: fillPlaceholders(p.greeting, x) } }))
  }
  const applyLetter = (id: string) => {
    const p = LETTER_PRESETS.find(x => x.id === id)
    if (!p) return
    const untouched = !c.text.letter || LETTER_PRESETS.some(x => filled(x.letter) === c.text.letter)
    if (!untouched && !window.confirm('지금 쓴 편지를 예시 문구로 바꿀까요?')) return
    updateCommon(x => ({ ...x, text: { ...x.text, letter: fillPlaceholders(p.letter, x) } }))
  }
  const chip = (active: boolean) => `px-3 py-1.5 rounded-full border text-xs transition-colors ${active ? 'border-[#A37E69] bg-[#A37E69]/10 text-[#2C2824]' : 'border-gray-200 text-gray-500 hover:bg-gray-50'}`

  const renderMode = () => (spec.sections.includes('mode') && Panel
    ? <Panel section="mode" invitationId={invitationId} common={c} state={state} update={(patch) => updateDesign(patch)} />
    : null)

  const renderPresets = () => (
      <div>
        <Label>예시 문구</Label>
        <div className="flex flex-wrap gap-1.5">
          {isLong
            ? letterPresetsFor(c.sender.type).map(p => (
              <button key={p.id} type="button" onClick={() => applyLetter(p.id)} aria-pressed={currentLetter?.id === p.id} className={chip(currentLetter?.id === p.id)}>
                <span className="text-gray-400 mr-1">{p.no}</span>{TONE_LABEL[p.tone]}
              </button>
            ))
            : presetsFor(c.sender.type).map(p => (
              <button key={p.id} type="button" onClick={() => applyPreset(p.id)} aria-pressed={currentPreset?.id === p.id} className={chip(currentPreset?.id === p.id)}>
                <span className="text-gray-400 mr-1">{p.no}</span>{TONE_LABEL[p.tone]}
              </button>
            ))}
        </div>
      </div>
  )

  const renderTextSlot = (slot: DesignTextSlot) => {
    const base = commonValue(slot, c)
    const r = resolveOverride(overrides[slot.key], base)
    const isCommon = slot.source === 'greeting' || slot.source === 'letter'
    const onChange = (v: string) => {
      if (r.overridden) setOverride(slot.key, v, overrides[slot.key]!.base)
      else if (slot.source === 'names' || slot.source === 'design') setOverride(slot.key, v, base)
      else updateCommon(x => ({ ...x, text: { ...x.text, [slot.source]: v } }))
    }
    return (
      <LimitTextField
        key={slot.key}
        label={slot.label}
        value={r.value}
        onChange={onChange}
        limit={slot.limit}
        rows={slot.rows ?? (slot.source === 'letter' ? 10 : !slot.limit ? 5 : slot.limit.max <= 16 ? 1 : slot.limit.max <= 30 ? 2 : slot.limit.max <= 60 ? 3 : 5)}
        designName={spec.name}
        overridden={r.overridden && isCommon}
        stale={r.stale && isCommon}
        canOverride={isCommon}
        onOverride={() => setOverride(slot.key, r.value, base)}
        onRevert={() => setOverride(slot.key, null)}
        onReset={!isCommon && r.overridden && r.value !== base ? () => setOverride(slot.key, null) : undefined}
      />
    )
  }

  const renderSignature = () => (
    <div key="signature">
      <Label>서명</Label>
      <textarea
        rows={c.sender.type === 'hosts' && c.sender.hostSide === 'both' ? 2 : 1}
        className={`${inputCls} resize-none`}
        value={c.text.signature ?? defaultSignature(c)}
        onChange={(e) => updateCommon(x => ({ ...x, text: { ...x.text, signature: e.target.value } }))}
      />
      {c.text.signature !== undefined && c.text.signature !== defaultSignature(c) && (
        <button type="button" onClick={() => updateCommon(x => ({ ...x, text: { ...x.text, signature: undefined } }))} className="mt-1.5 text-xs text-gray-500 underline underline-offset-2">기본 서명으로 되돌리기</button>
      )}
    </div>
  )

  const renderPhotoSlot = (slot: DesignPhotoSlot) => {
    const cur = state[slot.key] as PhotoSlot | undefined
    return (
      <PhotoSlotField
        key={slot.key}
        label={slot.label}
        aspect={slot.aspect}
        slot={cur}
        photos={c.photos}
        invitationId={invitationId}
        onPick={(photoId) => updateDesign({ [slot.key]: { photoId } })}
        onCrop={(crop) => updateDesign({ [slot.key]: { ...(cur || {}), crop } })}
        onUploaded={(url) => { const [id] = addPhotos([url]); updateDesign({ [slot.key]: { photoId: id } }) }}
        onClear={slot.optional ? () => updateDesign({ [slot.key]: {} }) : undefined}
        onRemove={removePhoto}
      />
    )
  }

  const renderText = () => (
    <div className="space-y-5">
      {renderMode()}
      {renderPresets()}
      {textSlots.map(renderTextSlot)}
      {renderSignature()}
    </div>
  )
  const renderPhotos = () => <div className="space-y-6">{spec.photoSlots.map(renderPhotoSlot)}</div>

  // 디자인이 화면 흐름 순서(flow)를 정해 두면 사진 · 문구를 그 순서로 섞어 배치
  const renderFlowItem = (it: FlowItem, i: number) => {
    if (it === 'presets') return <div key={`p${i}`}>{renderPresets()}</div>
    if (it === 'letterPresets') return isLong ? <div key={`lp${i}`}>{renderPresets()}</div> : null
    if (it === 'signature') return renderSignature()
    if (it === 'mode') return <div key={`m${i}`}>{renderMode()}</div>
    if ('photo' in it) { const slot = spec.photoSlots.find(x => x.key === it.photo); return slot ? renderPhotoSlot(slot) : null }
    const slot = textSlots.find(x => x.key === it.text)
    return slot ? renderTextSlot(slot) : null
  }

  const blocks: { key: string; title: string; body: ReactNode }[] = spec.flow
    ? [
      // 지금 모드에서 보일 칸이 하나도 없는 묶음(예: 짧은 인사일 때 '긴 편지')은 숨김
      ...spec.flow.map(g => ({ g, nodes: g.items.map(renderFlowItem).filter(Boolean) })).filter(x => x.nodes.length > 0)
        .map(({ g, nodes }) => ({ key: g.title, title: g.title, body: <div className="space-y-5">{nodes}</div> })),
      ...spec.sections.filter(sec => sec === 'bgm').map(sec => ({ key: sec, title: SECTION_TITLE[sec], body: Panel ? <Panel section={sec} invitationId={invitationId} common={c} state={state} update={(patch) => updateDesign(patch)} /> : null })),
    ]
    : spec.sections.filter(sec => sec in SECTION_TITLE).map(sec => ({
      key: sec,
      title: SECTION_TITLE[sec],
      body: sec === 'photos' ? renderPhotos() : sec === 'text' ? renderText() : Panel ? <Panel section={sec as 'bgm'} invitationId={invitationId} common={c} state={state} update={(patch) => updateDesign(patch)} /> : null,
    }))

  return (
    <div className="p-6 space-y-7">
      {blocks.map((bk, i) => (
        <div key={bk.key} className="space-y-7">
          {i > 0 && <Divider />}
          <Section title={bk.title}>{bk.body}</Section>
        </div>
      ))}
    </div>
  )
}
