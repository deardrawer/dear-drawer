'use client'
import AccountRevealField from '@/components/editor/AccountRevealField'

import SharedRsvpLinkField from '@/components/editor/SharedRsvpLinkField'
import type { FeedInvitationData } from '../../page'
import { parseDateOnly } from '@/lib/dateOnly'

interface StepProps {
  data: FeedInvitationData
  updateData: (updates: Partial<FeedInvitationData>) => void
  updateNestedData: (path: string, value: unknown) => void
  invitationId: string | null
}

const inputClass =
  'w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-[var(--ed-accent,#7A5A44)] focus:border-[var(--ed-accent,#7A5A44)]'
const labelClass = 'block text-xs font-medium text-gray-600 mb-1.5'

function ToggleSwitch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`relative w-10 h-5 rounded-full transition-colors ${checked ? 'bg-[var(--ed-accent,#7A5A44)]' : 'bg-gray-300'}`}
      aria-pressed={checked}
    >
      <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform ${checked ? 'translate-x-5' : ''}`} />
    </button>
  )
}

// 계좌번호 포맷팅
const formatAccount = (value: string) => {
  return value.replace(/[^\d-]/g, '')
}

export default function FeedStep5Details({
  data,
  updateData,
  updateNestedData,
  invitationId,
}: StepProps) {
  // RSVP 마감일 기본값 (결혼식 7일 전)
  const getDefaultRsvpDeadline = () => {
    if (data.wedding.date) {
      const weddingDate = parseDateOnly(data.wedding.date)
      weddingDate.setDate(weddingDate.getDate() - 7)
      return `${weddingDate.getFullYear()}-${String(weddingDate.getMonth() + 1).padStart(2, '0')}-${String(weddingDate.getDate()).padStart(2, '0')}`
    }
    return ''
  }


  return (
    <div className="p-6 space-y-8">
      {/* 안내 (휴대폰 에디터에선 숨김 — ?look=classic 이면 보임) */}
      <div className="ed-guide-box p-4 rounded-lg" style={{ background: 'var(--ed-surface-2)', border: '1px solid var(--ed-border)' }}>
        <p className="text-base font-medium" style={{ color: 'var(--ed-text)' }}>추가 기능 설정</p>
      </div>

      {/* 부모님 성함 */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-gray-900">
          부모님 성함
        </h3>
        <p className="text-sm" style={{ color: 'var(--ed-text-muted)' }}>선택사항 · 입력된 성함만 표시됩니다.</p>

        <div className="space-y-4">
          {/* 신랑측 */}
          <div className="p-4 rounded-lg space-y-3" style={{ background: 'var(--ed-surface-2)' }}>
            <p className="text-sm font-semibold" style={{ color: 'var(--ed-text)' }}>신랑측</p>
            <div className="space-y-1.5">
              <label className={labelClass}>아버지 성함</label>
              <input
                className={inputClass}
                value={data.groom.father.name}
                onChange={(e) => updateNestedData('groom.father.name', e.target.value)}
                placeholder="홍OO"
              />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass}>어머니 성함</label>
              <input
                className={inputClass}
                value={data.groom.mother.name}
                onChange={(e) => updateNestedData('groom.mother.name', e.target.value)}
                placeholder="OOO"
              />
            </div>
          </div>

          {/* 신부측 */}
          <div className="p-4 rounded-lg space-y-3" style={{ background: 'var(--ed-surface-2)' }}>
            <p className="text-sm font-semibold" style={{ color: 'var(--ed-text)' }}>신부측</p>
            <div className="space-y-1.5">
              <label className={labelClass}>아버지 성함</label>
              <input
                className={inputClass}
                value={data.bride.father.name}
                onChange={(e) => updateNestedData('bride.father.name', e.target.value)}
                placeholder="김OO"
              />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass}>어머니 성함</label>
              <input
                className={inputClass}
                value={data.bride.mother.name}
                onChange={(e) => updateNestedData('bride.mother.name', e.target.value)}
                placeholder="OOO"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 마음 전하실 곳 */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-gray-900">
          마음 전하실 곳
        </h3>
        <AccountRevealField value={data.accountReveal} weddingDate={data.wedding?.date} onChange={(v) => updateData({ accountReveal: v })} />

        <div className="space-y-4">
          {/* 신랑측 계좌 */}
          <div className="p-4 rounded-lg space-y-4" style={{ background: 'var(--ed-surface-2)' }}>
            <p className="font-semibold" style={{ color: 'var(--ed-text)' }}>신랑측</p>

            {/* 신랑 본인 */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <ToggleSwitch
                  checked={data.groom.bank.enabled}
                  onChange={(checked) => updateNestedData('groom.bank.enabled', checked)}
                />
                <span className="text-sm font-medium text-gray-700">신랑</span>
              </div>
              {data.groom.bank.enabled && (
                <div className="grid grid-cols-3 gap-2">
                  <input className={inputClass} value={data.groom.bank.bank} onChange={(e) => updateNestedData('groom.bank.bank', e.target.value)} placeholder="은행" />
                  <input className={inputClass} value={data.groom.bank.account} onChange={(e) => updateNestedData('groom.bank.account', formatAccount(e.target.value))} placeholder="계좌번호" />
                  <input className={inputClass} value={data.groom.bank.holder} onChange={(e) => updateNestedData('groom.bank.holder', e.target.value)} placeholder="예금주" />
                </div>
              )}
            </div>

            {/* 신랑 아버지 */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <ToggleSwitch
                  checked={data.groom.father.bank?.enabled ?? false}
                  onChange={(checked) => updateNestedData('groom.father.bank.enabled', checked)}
                />
                <span className="text-sm font-medium text-gray-700">아버지{data.groom.father.name ? ` (${data.groom.father.name})` : ''}</span>
              </div>
              {data.groom.father.bank?.enabled && (
                <div className="grid grid-cols-3 gap-2">
                  <input className={inputClass} value={data.groom.father.bank.bank} onChange={(e) => updateNestedData('groom.father.bank.bank', e.target.value)} placeholder="은행" />
                  <input className={inputClass} value={data.groom.father.bank.account} onChange={(e) => updateNestedData('groom.father.bank.account', formatAccount(e.target.value))} placeholder="계좌번호" />
                  <input className={inputClass} value={data.groom.father.bank.holder} onChange={(e) => updateNestedData('groom.father.bank.holder', e.target.value)} placeholder="예금주" />
                </div>
              )}
            </div>

            {/* 신랑 어머니 */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <ToggleSwitch
                  checked={data.groom.mother.bank?.enabled ?? false}
                  onChange={(checked) => updateNestedData('groom.mother.bank.enabled', checked)}
                />
                <span className="text-sm font-medium text-gray-700">어머니{data.groom.mother.name ? ` (${data.groom.mother.name})` : ''}</span>
              </div>
              {data.groom.mother.bank?.enabled && (
                <div className="grid grid-cols-3 gap-2">
                  <input className={inputClass} value={data.groom.mother.bank.bank} onChange={(e) => updateNestedData('groom.mother.bank.bank', e.target.value)} placeholder="은행" />
                  <input className={inputClass} value={data.groom.mother.bank.account} onChange={(e) => updateNestedData('groom.mother.bank.account', formatAccount(e.target.value))} placeholder="계좌번호" />
                  <input className={inputClass} value={data.groom.mother.bank.holder} onChange={(e) => updateNestedData('groom.mother.bank.holder', e.target.value)} placeholder="예금주" />
                </div>
              )}
            </div>
          </div>

          {/* 신부측 계좌 */}
          <div className="p-4 rounded-lg space-y-4" style={{ background: 'var(--ed-surface-2)' }}>
            <p className="font-semibold" style={{ color: 'var(--ed-text)' }}>신부측</p>

            {/* 신부 본인 */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <ToggleSwitch
                  checked={data.bride.bank.enabled}
                  onChange={(checked) => updateNestedData('bride.bank.enabled', checked)}
                />
                <span className="text-sm font-medium text-gray-700">신부</span>
              </div>
              {data.bride.bank.enabled && (
                <div className="grid grid-cols-3 gap-2">
                  <input className={inputClass} value={data.bride.bank.bank} onChange={(e) => updateNestedData('bride.bank.bank', e.target.value)} placeholder="은행" />
                  <input className={inputClass} value={data.bride.bank.account} onChange={(e) => updateNestedData('bride.bank.account', formatAccount(e.target.value))} placeholder="계좌번호" />
                  <input className={inputClass} value={data.bride.bank.holder} onChange={(e) => updateNestedData('bride.bank.holder', e.target.value)} placeholder="예금주" />
                </div>
              )}
            </div>

            {/* 신부 아버지 */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <ToggleSwitch
                  checked={data.bride.father.bank?.enabled ?? false}
                  onChange={(checked) => updateNestedData('bride.father.bank.enabled', checked)}
                />
                <span className="text-sm font-medium text-gray-700">아버지{data.bride.father.name ? ` (${data.bride.father.name})` : ''}</span>
              </div>
              {data.bride.father.bank?.enabled && (
                <div className="grid grid-cols-3 gap-2">
                  <input className={inputClass} value={data.bride.father.bank.bank} onChange={(e) => updateNestedData('bride.father.bank.bank', e.target.value)} placeholder="은행" />
                  <input className={inputClass} value={data.bride.father.bank.account} onChange={(e) => updateNestedData('bride.father.bank.account', formatAccount(e.target.value))} placeholder="계좌번호" />
                  <input className={inputClass} value={data.bride.father.bank.holder} onChange={(e) => updateNestedData('bride.father.bank.holder', e.target.value)} placeholder="예금주" />
                </div>
              )}
            </div>

            {/* 신부 어머니 */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <ToggleSwitch
                  checked={data.bride.mother.bank?.enabled ?? false}
                  onChange={(checked) => updateNestedData('bride.mother.bank.enabled', checked)}
                />
                <span className="text-sm font-medium text-gray-700">어머니{data.bride.mother.name ? ` (${data.bride.mother.name})` : ''}</span>
              </div>
              {data.bride.mother.bank?.enabled && (
                <div className="grid grid-cols-3 gap-2">
                  <input className={inputClass} value={data.bride.mother.bank.bank} onChange={(e) => updateNestedData('bride.mother.bank.bank', e.target.value)} placeholder="은행" />
                  <input className={inputClass} value={data.bride.mother.bank.account} onChange={(e) => updateNestedData('bride.mother.bank.account', formatAccount(e.target.value))} placeholder="계좌번호" />
                  <input className={inputClass} value={data.bride.mother.bank.holder} onChange={(e) => updateNestedData('bride.mother.bank.holder', e.target.value)} placeholder="예금주" />
                </div>
              )}
            </div>
          </div>

          {/* 마음전하실곳 포스트 캡션 */}
          <div className="space-y-1.5 pt-3 border-t border-gray-200">
            <label className={labelClass}>포스트 캡션</label>
            <input
              className={inputClass}
              value={data.postCaptions?.account ?? '전해주시는 축하와 응원, 오래도록 기억하겠습니다. 💛'}
              onChange={(e) => updateNestedData('postCaptions.account', e.target.value)}
              placeholder="전해주시는 축하와 응원, 오래도록 기억하겠습니다. 💛"
            />
          </div>
        </div>
      </section>

      {/* RSVP 설정 */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-gray-900">
            RSVP (참석 여부)
          </h3>
          <ToggleSwitch
            checked={data.rsvpEnabled}
            onChange={(checked) => updateData({ rsvpEnabled: checked })}
          />
        </div>

        <div className="flex items-center gap-3">
          <ToggleSwitch
            checked={data.sharedRsvpEnabled ?? false}
            onChange={(checked) => updateData({ sharedRsvpEnabled: checked })}
          />
          <span className="text-sm text-gray-700">별도 RSVP 링크 (RSVP 폼만 공유)</span>
        </div>
        <SharedRsvpLinkField
          enabled={data.sharedRsvpEnabled ?? false}
          invitationId={invitationId || undefined}
          shareTitle={data.sharedRsvpShareTitle}
          shareDesc={data.sharedRsvpShareDesc}
          shareImage={data.sharedRsvpShareImage}
          pagePhoto={data.sharedRsvpPhoto}
          pagePhotoCrop={data.sharedRsvpPhotoCrop}
          onShareChange={(p) => updateData(
            'shareTitle' in p ? { sharedRsvpShareTitle: p.shareTitle }
              : 'shareDesc' in p ? { sharedRsvpShareDesc: p.shareDesc }
              : 'shareImage' in p ? { sharedRsvpShareImage: p.shareImage }
              : 'pagePhoto' in p ? { sharedRsvpPhoto: p.pagePhoto }
            : { sharedRsvpPhotoCrop: p.pagePhotoCrop }
          )}
        />

        {data.rsvpEnabled && (
          <div className="space-y-4 p-4 bg-gray-50 rounded-lg">
            <div className="space-y-1.5">
              <label className={labelClass}>마감일</label>
              <input
                type="date"
                className={inputClass}
                value={data.rsvpDeadline || getDefaultRsvpDeadline()}
                onChange={(e) => updateData({ rsvpDeadline: e.target.value })}
              />
              <p className="text-xs text-gray-500">마감일이 지나면 참석 여부 응답이 불가합니다.</p>
            </div>

            <div className="flex items-center gap-3">
              <ToggleSwitch
                checked={data.rsvpAllowGuestCount}
                onChange={(checked) => updateData({ rsvpAllowGuestCount: checked })}
              />
              <span className="text-sm text-gray-700">동반 인원 입력 허용</span>
            </div>

            <div className="flex items-center gap-3">
              <ToggleSwitch
                checked={data.rsvpMealOption ?? false}
                onChange={(checked) => updateData({ rsvpMealOption: checked })}
              />
              <span className="text-sm text-gray-700">식사 여부 입력 허용</span>
            </div>
            {data.rsvpMealOption && (
              <input
                className={inputClass + ' ml-12 !w-[calc(100%-3rem)]'}
                value={data.rsvpOptionTitles?.meal ?? ''}
                onChange={(e) => updateData({ rsvpOptionTitles: { ...data.rsvpOptionTitles, meal: e.target.value } })}
                placeholder="식사 여부"
                aria-label="식사 여부 제목"
              />
            )}

            <div className="flex items-center gap-3">
              <ToggleSwitch
                checked={data.rsvpShuttleOption ?? false}
                onChange={(checked) => updateData({ rsvpShuttleOption: checked })}
              />
              <span className="text-sm text-gray-700">대절버스 이용 여부 입력 허용</span>
            </div>
            {data.rsvpShuttleOption && (
              <input
                className={inputClass + ' ml-12 !w-[calc(100%-3rem)]'}
                value={data.rsvpOptionTitles?.shuttle ?? ''}
                onChange={(e) => updateData({ rsvpOptionTitles: { ...data.rsvpOptionTitles, shuttle: e.target.value } })}
                placeholder="대절버스 이용 여부"
                aria-label="대절버스 이용 여부 제목"
              />
            )}

            <div className="flex items-center gap-3">
              <ToggleSwitch
                checked={data.rsvpAfterPartyOption ?? false}
                onChange={(checked) => updateData({ rsvpAfterPartyOption: checked })}
              />
              <span className="text-sm text-gray-700">애프터파티 참석 여부 입력 허용</span>
            </div>
            {data.rsvpAfterPartyOption && (
              <input
                className={inputClass + ' ml-12 !w-[calc(100%-3rem)]'}
                value={data.rsvpOptionTitles?.afterParty ?? ''}
                onChange={(e) => updateData({ rsvpOptionTitles: { ...data.rsvpOptionTitles, afterParty: e.target.value } })}
                placeholder="애프터파티 참석 여부"
                aria-label="애프터파티 참석 여부 제목"
              />
            )}

            <div className="flex items-center gap-3">
              <ToggleSwitch
                checked={data.rsvpPhoneOption ?? false}
                onChange={(checked) => updateData({ rsvpPhoneOption: checked })}
              />
              <span className="text-sm text-gray-700">연락처 뒷자리 4자리 입력</span>
            </div>

            <div className="flex items-center gap-3">
              <ToggleSwitch
                checked={data.rsvpSideDetail ?? false}
                onChange={(checked) => updateData({ rsvpSideDetail: checked })}
              />
              <span className="text-sm text-gray-700">부모님 하객 구분 (아버지/어머니)</span>
            </div>

            {data.rsvpSideDetail && (
              <div className="pl-4 space-y-2 border-l-2 border-gray-200">
                <p className="text-xs text-gray-500">표시할 항목 선택</p>
                {[
                  { key: 'groomSelf' as const, label: '신랑' },
                  { key: 'groomFather' as const, label: '신랑 아버지' },
                  { key: 'groomMother' as const, label: '신랑 어머니' },
                  { key: 'brideSelf' as const, label: '신부' },
                  { key: 'brideFather' as const, label: '신부 아버지' },
                  { key: 'brideMother' as const, label: '신부 어머니' },
                ].map(item => (
                  <label key={item.key} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={data.rsvpSideDetailOptions?.[item.key] ?? true}
                      onChange={(e) => updateData({ rsvpSideDetailOptions: { ...data.rsvpSideDetailOptions, [item.key]: e.target.checked } })}
                      className="w-3.5 h-3.5 rounded border-gray-300"
                    />
                    <span className="text-xs text-gray-600">{item.label}</span>
                  </label>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <label className={labelClass}>축하 메시지 안내 문구</label>
              <input
                className={inputClass}
                value={data.rsvpMessagePlaceholder ?? ''}
                onChange={(e) => updateData({ rsvpMessagePlaceholder: e.target.value })}
                placeholder="기본: 축하 메시지를 남겨주세요..."
              />
            </div>

            <div className="space-y-1.5">
              <label className={labelClass}>안내 문구</label>
              <textarea
                className={`${inputClass} resize-none`}
                value={data.rsvpNotice ?? ''}
                onChange={(e) => updateData({ rsvpNotice: e.target.value })}
                placeholder="예) 소규모로 진행되는 예식입니다.&#10;참석 여부를 미리 알려주시면 감사하겠습니다."
                rows={2}
              />
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
