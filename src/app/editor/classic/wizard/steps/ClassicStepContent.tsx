'use client'
import AccountRevealField from '@/components/editor/AccountRevealField'

import { ChevronUp, ChevronDown } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import ColorField from '@/components/editor/ColorField'
import ClassicPhotoField from '../../ClassicPhotoField'
import ClassicGuideEditor from '../../ClassicGuideEditor'
import SharedRsvpLinkField from '@/components/editor/SharedRsvpLinkField'
import type { ClassicInvitationData, ClassicBank } from '../../page'
import { INTER_MAX, INTER_SEQ, PHOTO_INTER_KEYS, TEXT_INTER_KEYS, interAnchor, interLabel } from '@/lib/classicInterKeys'

interface Props {
  data: ClassicInvitationData
  updateData: (updates: Partial<ClassicInvitationData>) => void
  updateNestedData: (path: string, value: unknown) => void
  invitationId: string | null
}

const formatAccount = (value: string) => value.replace(/[^\d-]/g, '')

const CONTENT_SECTIONS: { key: string; label: string }[] = [
  { key: 'letter', label: '인사말' },
  { key: 'intro', label: '신랑 · 신부 소개' },
  { key: 'interstitials', label: '사진 간지' }, // 간지는 개수만큼 '사진 간지 1·2·3' / '글 간지 1·2·3'으로 따로 표시 (interLabel)
  { key: 'gallery', label: '갤러리' },
  { key: 'date', label: '예식 일정' },
  { key: 'directions', label: '오시는 길' },
  { key: 'guide', label: '결혼식 안내' },
  { key: 'accounts', label: '마음 전하실 곳' },
  { key: 'links', label: '공유' },
  { key: 'rsvp', label: '참석 여부 (RSVP)' },
]

export default function ClassicStepContent({ data, updateNestedData, invitationId }: Props) {
  const infoOp = Math.round((data.content.classicInfoSectionOverlayOpacity ?? 0) * 100)

  const DEFAULT_ORDER = CONTENT_SECTIONS.map((s) => s.key)
  // 지금 있는 간지만 순서에 둔다: 사진 간지는 비어 있어도 기본 1개가 표시되므로 최소 1, 글 간지는 만든 개수만큼 (각 최대 3)
  const photoInterCount = Math.min(INTER_MAX, Math.max(1, (data.content.classicInterstitials || []).length))
  const textInterCount = Math.min(INTER_MAX, (data.content.classicTextInterstitials || []).length)
  const activeInter: string[] = [...PHOTO_INTER_KEYS.slice(0, photoInterCount), ...TEXT_INTER_KEYS.slice(0, textInterCount)]
  const savedRaw = (data.content.classicContentOrder || []).filter((k) => DEFAULT_ORDER.includes(k) || activeInter.includes(k))
  // 모든 기본 섹션을 포함한 완전한 순서만 사용 (레거시 부분 순서는 폐기)
  const orderComplete = DEFAULT_ORDER.every((k) => savedRaw.includes(k))
  const sectionOrder = (() => {
    const list = orderComplete ? [...savedRaw] : [...DEFAULT_ORDER]
    // 순서에 아직 없는 간지는 바로 앞 간지 뒤에 (청첩장 화면과 같은 규칙 — interAnchor)
    for (const k of INTER_SEQ) {
      if (!activeInter.includes(k) || list.includes(k)) continue
      const anchor = interAnchor(k, (x) => list.includes(x))
      list.splice(list.indexOf(anchor) + 1, 0, k)
    }
    return list
  })()
  const labelOf = (k: string) => interLabel(k) || CONTENT_SECTIONS.find((s) => s.key === k)?.label || k

  const hiddenSections = data.content.classicHiddenSections || []
  const isHidden = (k: string) => hiddenSections.includes(k)
  const toggleSection = (k: string) => {
    const next = isHidden(k) ? hiddenSections.filter((x) => x !== k) : [...hiddenSections, k]
    updateNestedData('content.classicHiddenSections', next)
  }

  // 기본↔틴티드 배경 전환 가능 섹션 (인사말 제외)
  const TINTABLE = new Set(['intro', 'gallery', 'directions', 'guide', 'accounts', 'links', 'date', 'rsvp', ...PHOTO_INTER_KEYS])
  const sectionBgMap = data.content.classicSectionBgMap || {}
  const isTintedMode = (k: string) => sectionBgMap[k] === 'tinted'
  const setBgMode = (k: string, tinted: boolean) => {
    const next: Record<string, 'tinted'> = { ...sectionBgMap }
    if (tinted) next[k] = 'tinted'
    else delete next[k]
    updateNestedData('content.classicSectionBgMap', next)
  }

  const moveSection = (from: number, to: number) => {
    if (from === to || to < 0 || to >= sectionOrder.length) return
    const next = [...sectionOrder]
    const [m] = next.splice(from, 1)
    next.splice(to, 0, m)
    updateNestedData('content.classicContentOrder', next)
  }

  const renderBankFields = (person: ClassicBank, path: string, label: string, name?: string) => (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Switch checked={person.enabled} onCheckedChange={(v) => updateNestedData(`${path}.enabled`, v)} />
        <span className="text-sm font-medium text-gray-700">{label}{name ? ` (${name})` : ''}</span>
      </div>
      {person.enabled && (
        <div className="grid grid-cols-3 gap-2">
          <Input value={person.bank} onChange={(e) => updateNestedData(`${path}.bank`, e.target.value)} placeholder="은행" />
          <Input value={person.account} onChange={(e) => updateNestedData(`${path}.account`, formatAccount(e.target.value))} placeholder="계좌번호" />
          <Input value={person.holder} onChange={(e) => updateNestedData(`${path}.holder`, e.target.value)} placeholder="예금주" />
        </div>
      )}
    </div>
  )

  return (
    <div className="p-6 space-y-8">
      {/* 안내 배너 */}
      <div className="p-4 rounded-lg border" style={{ backgroundColor: 'var(--ed-surface-2)', borderColor: 'var(--ed-border)' }}>
        <p className="text-base font-medium mb-1" style={{ color: 'var(--ed-text)' }}>추가 정보</p>
        <p className="text-sm" style={{ color: 'var(--ed-text-muted)' }}>
          계좌, 결혼식 안내, 공유, 참석 여부(RSVP) 정보를 입력하세요.
        </p>
      </div>

      {/* 마음 전하실 곳 (계좌) */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-gray-900">마음 전하실 곳</h3>
        <AccountRevealField value={data.accountReveal} weddingDate={data.wedding?.date} onChange={(v) => updateNestedData('accountReveal', v)} />

        <div className="space-y-1.5">
          <Label className="text-sm font-medium">안내 문구 (선택)</Label>
          <Textarea
            value={data.content.classicAccountMessage ?? ''}
            onChange={(e) => updateNestedData('content.classicAccountMessage', e.target.value)}
            rows={2}
            placeholder={'참석이 어려우신 분들을 위해\n마음 전하실 곳을 안내드립니다.'}
            className="text-sm resize-none"
          />
        </div>

        <div className="space-y-3 p-4 rounded-lg border" style={{ backgroundColor: 'var(--ed-surface-2)', borderColor: 'var(--ed-border)' }}>
          <p className="font-semibold" style={{ color: 'var(--ed-text)' }}>신랑측</p>
          {renderBankFields(data.groom.bank, 'groom.bank', '신랑 계좌', data.groom.name)}
          {renderBankFields(data.groom.father.bank, 'groom.father.bank', '아버지 계좌', data.groom.father.name)}
          {renderBankFields(data.groom.mother.bank, 'groom.mother.bank', '어머니 계좌', data.groom.mother.name)}
        </div>

        <div className="space-y-3 p-4 rounded-lg border" style={{ backgroundColor: 'var(--ed-surface-2)', borderColor: 'var(--ed-border)' }}>
          <p className="font-semibold" style={{ color: 'var(--ed-text)' }}>신부측</p>
          {renderBankFields(data.bride.bank, 'bride.bank', '신부 계좌', data.bride.name)}
          {renderBankFields(data.bride.father.bank, 'bride.father.bank', '아버지 계좌', data.bride.father.name)}
          {renderBankFields(data.bride.mother.bank, 'bride.mother.bank', '어머니 계좌', data.bride.mother.name)}
        </div>
      </section>

      {/* 결혼식 안내 (Information) */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-gray-900">결혼식 안내</h3>

        <ClassicGuideEditor
          sectionEnabled={data.content.classicGuideEnabled ?? false}
          items={data.content.classicGuide}
          onSectionToggle={(v) => updateNestedData('content.classicGuideEnabled', v)}
          onChange={(items) => updateNestedData('content.classicGuide', items)}
          invitationId={invitationId || undefined}
        />

        {/* 섹션 배경 · 오버레이 */}
        <div className="space-y-3 rounded-lg border border-gray-200 p-4 bg-gray-50/50">
          <div>
            <p className="text-sm font-medium text-gray-700">안내 섹션 배경 (선택)</p>
          </div>
          <ClassicPhotoField
            value={data.content.classicInfoSectionBg}
            onChange={(p) => updateNestedData('content.classicInfoSectionBg', p)}
            invitationId={invitationId || undefined}
            aspectRatio={16 / 10}
            containerWidth={200}
          />
          <div className="flex items-center gap-3">
            <ColorField
              label="오버레이 색상"
              value={data.content.classicInfoSectionOverlayColor || '#1C100D'}
              onChange={(hex) => updateNestedData('content.classicInfoSectionOverlayColor', hex)}
            />
            <div className="flex-1">
              <div className="flex justify-between text-[11px] text-gray-500 mb-1"><span>오버레이 투명도</span><span>{infoOp}%</span></div>
              <input type="range" min={0} max={100} value={infoOp} onChange={(e) => updateNestedData('content.classicInfoSectionOverlayOpacity', Number(e.target.value) / 100)} className="w-full accent-[color:var(--ed-accent)]" />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ColorField label="이미지 배경 텍스트" value={data.content.classicInfoImgTextColor || '#FFFFFF'} onChange={(hex) => updateNestedData('content.classicInfoImgTextColor', hex)} />
            <div className="flex flex-col">
              <span className="text-sm text-gray-700">이미지 배경 텍스트</span>
            </div>
          </div>
        </div>
      </section>

      {/* RSVP */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-gray-900">참석 여부 (RSVP)</h3>

        <div className="space-y-3 rounded-lg border border-gray-200 p-4 bg-gray-50/50">
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">상단 안내문구</Label>
            <Textarea
              value={data.content.classicRsvpNotice || ''}
              onChange={(e) => updateNestedData('content.classicRsvpNotice', e.target.value)}
              placeholder={'참석 여부를 미리 알려주시면\n준비에 큰 도움이 됩니다.'}
              rows={2}
              className="resize-none"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">축하 메시지 칸 제목</Label>
            <Input
              value={data.content.classicRsvpMessageLabel || ''}
              onChange={(e) => updateNestedData('content.classicRsvpMessageLabel', e.target.value)}
              placeholder={data.content.classicLanguage === 'en' ? 'Wishes for the Couple (Optional)' : '축하 메시지 (선택)'}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">축하 메시지 안내문구 (placeholder)</Label>
            <Input
              value={data.content.classicRsvpMessagePlaceholder || ''}
              onChange={(e) => updateNestedData('content.classicRsvpMessagePlaceholder', e.target.value)}
              placeholder="축하의 마음을 전해주세요."
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">제목</Label>
              <Input
                value={data.content.classicRsvpInviteText || ''}
                onChange={(e) => updateNestedData('content.classicRsvpInviteText', e.target.value)}
                placeholder="초대합니다"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">참석 버튼</Label>
              <Input
                value={data.content.classicRsvpAttendText || ''}
                onChange={(e) => updateNestedData('content.classicRsvpAttendText', e.target.value)}
                placeholder="참석합니다"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">불참 버튼</Label>
              <Input
                value={data.content.classicRsvpDeclineText || ''}
                onChange={(e) => updateNestedData('content.classicRsvpDeclineText', e.target.value)}
                placeholder="참석 어렵습니다"
              />
            </div>
          </div>
          {([
            { key: 'classicRsvpMeal', label: '식사 여부 입력 받기' },
            { key: 'classicRsvpShuttle', label: '대절버스 이용 여부 입력 받기' },
            { key: 'classicRsvpAfterParty', label: '애프터파티 참석 여부 입력 받기' },
            { key: 'classicRsvpPhone', label: '연락처 뒷자리(4자리) 입력 받기' },
            { key: 'classicRsvpSideDetail', label: '본인 / 아버지 / 어머니 구분 받기' },
            { key: 'sharedRsvpEnabled', label: '별도 RSVP 링크 (RSVP 폼만 공유)' },
          ] as const).map((opt) => (
            <div key={opt.key} className="space-y-1.5">
              <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                <input type="checkbox" checked={!!data.content[opt.key]} onChange={(e) => updateNestedData(`content.${opt.key}`, e.target.checked)} />
                {opt.label}
              </label>
              {(opt.key === 'classicRsvpMeal' || opt.key === 'classicRsvpShuttle' || opt.key === 'classicRsvpAfterParty') && data.content[opt.key] && (() => {
                const tk = opt.key === 'classicRsvpMeal' ? 'meal' : opt.key === 'classicRsvpShuttle' ? 'shuttle' : 'afterParty'
                const ph = opt.key === 'classicRsvpMeal' ? '식사 여부' : opt.key === 'classicRsvpShuttle' ? '대절버스 이용 여부' : '애프터파티 참석 여부'
                return (
                  <Input
                    value={data.content.rsvpOptionTitles?.[tk] ?? ''}
                    onChange={(e) => updateNestedData('content.rsvpOptionTitles', { ...data.content.rsvpOptionTitles, [tk]: e.target.value })}
                    placeholder={ph}
                    aria-label={`${ph} 제목`}
                    className="text-sm bg-white ml-6 w-[calc(100%-1.5rem)]"
                  />
                )
              })()}
            </div>
          ))}
          <SharedRsvpLinkField
            enabled={data.content.sharedRsvpEnabled ?? false}
            invitationId={invitationId || undefined}
            shareTitle={data.content.sharedRsvpShareTitle}
            shareDesc={data.content.sharedRsvpShareDesc}
            shareImage={data.content.sharedRsvpShareImage}
            pagePhoto={data.content.sharedRsvpPhoto}
            pagePhotoCrop={data.content.sharedRsvpPhotoCrop}
            onShareChange={(p) => {
              if ('shareTitle' in p) updateNestedData('content.sharedRsvpShareTitle', p.shareTitle ?? '')
              else if ('shareDesc' in p) updateNestedData('content.sharedRsvpShareDesc', p.shareDesc ?? '')
              else if ('shareImage' in p) updateNestedData('content.sharedRsvpShareImage', p.shareImage ?? '')
              else if ('pagePhoto' in p) updateNestedData('content.sharedRsvpPhoto', p.pagePhoto ?? '')
              else if ('pagePhotoCrop' in p) updateNestedData('content.sharedRsvpPhotoCrop', p.pagePhotoCrop)
            }}
          />
          {data.content.classicRsvpSideDetail && (
            <div className="pl-6 space-y-1.5 border-l-2 border-gray-200">
              <p className="text-sm font-medium text-gray-700">표시할 항목 선택</p>
              {([
                { key: 'groomSelf', label: '신랑' },
                { key: 'groomFather', label: '신랑 아버지' },
                { key: 'groomMother', label: '신랑 어머니' },
                { key: 'brideSelf', label: '신부' },
                { key: 'brideFather', label: '신부 아버지' },
                { key: 'brideMother', label: '신부 어머니' },
              ] as const).map((item) => (
                <label key={item.key} className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={data.content.classicRsvpSideDetailOptions?.[item.key] ?? true}
                    onChange={(e) => updateNestedData('content.classicRsvpSideDetailOptions', { ...data.content.classicRsvpSideDetailOptions, [item.key]: e.target.checked })}
                    className="w-3.5 h-3.5"
                  />
                  {item.label}
                </label>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 섹션 순서 (가장 마지막) */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-gray-900">섹션 순서</h3>
        <div className="space-y-2">
          {sectionOrder.map((key, i) => (
            <div
              key={key}
              className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-3 select-none"
            >
              <div className="flex flex-col shrink-0">
                <button
                  type="button"
                  onClick={() => moveSection(i, i - 1)}
                  disabled={i === 0}
                  aria-label="위로 이동"
                  className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-25 disabled:cursor-not-allowed"
                >
                  <ChevronUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => moveSection(i, i + 1)}
                  disabled={i === sectionOrder.length - 1}
                  aria-label="아래로 이동"
                  className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-25 disabled:cursor-not-allowed"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>
              <span className="w-5 text-center text-xs font-medium text-gray-400">{i + 1}</span>
              <span className={`flex-1 text-sm break-keep ${isHidden(key) ? 'text-gray-400 line-through' : 'text-gray-800'}`}>{labelOf(key)}</span>
              {TINTABLE.has(key) && !isHidden(key) && (
                <div className="flex rounded-md border border-gray-200 overflow-hidden text-[11px] shrink-0">
                  <button type="button" onClick={() => setBgMode(key, false)} className={`px-2 py-1 transition-colors ${!isTintedMode(key) ? 'bg-[color:var(--ed-accent)] text-white' : 'bg-white text-gray-500'}`}>기본</button>
                  <button type="button" onClick={() => setBgMode(key, true)} className={`px-2 py-1 transition-colors ${isTintedMode(key) ? 'bg-[color:var(--ed-accent)] text-white' : 'bg-white text-gray-500'}`}>틴티드</button>
                </div>
              )}
              <button
                type="button"
                onClick={() => toggleSection(key)}
                aria-label={isHidden(key) ? '표시' : '숨김'}
                className={`relative w-9 h-5 rounded-full transition-colors shrink-0 ${isHidden(key) ? 'bg-gray-300' : 'bg-[color:var(--ed-accent)]'}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform shadow-sm ${isHidden(key) ? '' : 'translate-x-4'}`} />
              </button>
            </div>
          ))}
        </div>
      </section>

    </div>
  )
}
