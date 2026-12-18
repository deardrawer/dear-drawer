'use client'

import { useState } from 'react'
import WeddingDateNote from '@/components/editor/WeddingDateNote'
import { X, Plus, AlertTriangle } from 'lucide-react'
import ImageUploader, { MultiImageUploader } from '@/components/editor/ImageUploader'
import InlineCropEditor from '@/components/editor/InlineCropEditor'
import type { ImageSettings } from '@/store/editorStore'
import { uploadImage } from '@/lib/imageUpload'
import type { FeedInvitationData } from '../../page'
import DdayPopupEditor from '@/components/dday/DdayPopupEditor'
import { DEFAULT_DDAY_POPUP } from '@/lib/ddayPopupTypes'
import { NUMBER_FONTS, LOCK_BG_OPTIONS, ACCENT_OPTIONS, isDark, PHONE_W, PHONE_H, POSTER_PHOTO_H, type PhoneNumberFont } from '@/components/invitation/phone/phoneTypes'
import { PHONE_FONT_VARS } from '@/components/invitation/phone/phoneFonts'
import CoverFocusPicker, { focusPos, type CoverFocus } from '../CoverFocusPicker'

interface StepProps {
  data: FeedInvitationData
  updateData: (updates: Partial<FeedInvitationData>) => void
  updateNestedData: (path: string, value: unknown) => void
  invitationId: string | null
  onDdayPreview?: () => void
  onPhoneIntroPreview?: () => void
}

function formatTimeDisplay(time: string): string {
  if (!time) return ''
  const [h, m] = time.split(':').map(Number)
  const period = h < 12 ? '오전' : '오후'
  const hour12 = h === 0 ? 12 : h > 12 ? h - 12 : h
  return m === 0 ? `${period} ${hour12}시` : `${period} ${hour12}시 ${m}분`
}

const inputClass =
  'w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-[var(--ed-accent,#7A5A44)] focus:border-[var(--ed-accent,#7A5A44)]'
const labelClass = 'block text-xs font-medium text-gray-600 mb-1.5'

/** 색 고르기 — 맨 앞 '기본'(빗금) · 색 · 직접 고르기 (THE PHONE 에디터와 같은 모양) */
function ColorDots({ value, options, onChange, fallback }: { value?: string; options: string[]; onChange: (c: string | undefined) => void; fallback: string }) {
  const ring = (on: boolean) => (on ? '0 0 0 2px #fff, 0 0 0 4px #7A5A44' : undefined)
  const custom = !!value && !options.map(o => o.toUpperCase()).includes(value.toUpperCase())
  return (
    <div className="flex gap-2 flex-wrap items-center">
      <button type="button" aria-label="기본" title="기본" onClick={() => onChange(undefined)} className="w-7 h-7 rounded-full border border-gray-300 bg-white"
        style={{ backgroundImage: 'linear-gradient(135deg, transparent 46%, #C9C1B8 46%, #C9C1B8 54%, transparent 54%)', boxShadow: ring(!value) }} />
      {options.map(c => (
        <button key={c} type="button" aria-label={c} onClick={() => onChange(c)} className="w-7 h-7 rounded-full border border-gray-200" style={{ background: c, boxShadow: ring(!!value && value.toUpperCase() === c.toUpperCase()) }} />
      ))}
      <label className="relative w-7 h-7 rounded-full border border-gray-300 cursor-pointer overflow-hidden" title="직접 고르기" aria-label="직접 고르기"
        style={{ background: custom ? value : 'conic-gradient(#E46A6A,#E4C66A,#7FC47F,#6AA9E4,#B37FE4,#E46A6A)', boxShadow: ring(custom) }}>
        <input type="color" className="absolute inset-0 opacity-0 cursor-pointer" value={/^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback} onChange={e => onChange(e.target.value)} />
      </label>
    </div>
  )
}

/** 알림 위치 아래 끝 — THE PHONE 에디터와 같은 계산 (화면 높이 - 아래 줄 - 여유 - 알림 높이) */
const NOTICE_Y_MAX = PHONE_H - 96 - 90 - 318

function ToggleSwitch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`relative w-10 h-5 rounded-full transition-colors shrink-0 ${checked ? 'bg-[var(--ed-accent,#7A5A44)]' : 'bg-gray-300'}`}
      aria-pressed={checked}
    >
      <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform ${checked ? 'translate-x-5' : ''}`} />
    </button>
  )
}

export default function FeedStep2CoverProfile({
  data,
  updateNestedData,
  invitationId,
  onDdayPreview,
  onPhoneIntroPreview,
}: StepProps) {
  const intro = data.phoneIntro
  const setIntro = (patch: Partial<NonNullable<FeedInvitationData['phoneIntro']>>) =>
    updateNestedData('phoneIntro', { enabled: false, ...(intro || {}), ...patch })
  const kakaoAspectMap: Record<string, string> = { '3:4': '3/4', '1:1': '1/1', '3:2': '3/2' }
  const [uploadingImages, setUploadingImages] = useState<Set<string>>(new Set())
  // 커버 사진 위치(중심점) 고르는 창 — 고른 사진 주소
  const [focusFor, setFocusFor] = useState<string | null>(null)
  const coverList = data.media.coverImages || (data.media.coverImage ? [data.media.coverImage] : [])
  const coverFocus = data.media.coverImageFocus || {}

  const handleImageUpload = async (file: File, key: string, onSuccess: (url: string) => void) => {
    setUploadingImages(prev => new Set(prev).add(key))
    try {
      const result = await uploadImage(file, { invitationId: invitationId || undefined })
      if (result.success && result.webUrl) {
        onSuccess(result.webUrl)
      } else {
        alert(result.error || '이미지 업로드에 실패했습니다.')
      }
    } catch {
      alert('이미지 업로드에 실패했습니다.')
    }
    setUploadingImages(prev => { const s = new Set(prev); s.delete(key); return s })
  }

  return (
    <div className="p-6 space-y-8">
      {/* 안내 (휴대폰 에디터에선 숨김 — ?look=classic 이면 보임) */}
      <div className="ed-guide-box p-4 rounded-lg" style={{ background: 'var(--ed-surface-2)', border: '1px solid var(--ed-border)' }}>
        <p className="text-base font-medium" style={{ color: 'var(--ed-text)' }}>기본 정보</p>
      </div>

      {/* THE PHONE 잠금화면 인트로 (선택) — 하객이 열면 커버보다 먼저 */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-gray-900">폰 잠금화면 인트로</h3>
          <ToggleSwitch checked={!!intro?.enabled} onChange={v => setIntro({ enabled: v })} />
        </div>
        {intro?.enabled && (
          <div className="space-y-4">
            <div>
              <label className={labelClass}>스타일</label>
              <div className="grid grid-cols-2 gap-2">
                {([['photo', '사진형'], ['poster', '포스터형']] as const).map(([k, l]) => {
                  const on = (intro.lockStyle || 'photo') === k
                  return (
                    <button key={k} type="button" onClick={() => setIntro({ lockStyle: k })}
                      className={`h-10 rounded-lg text-sm font-medium border transition-colors ${on ? 'bg-[var(--ed-accent,#7A5A44)] text-white border-[var(--ed-accent,#7A5A44)]' : 'bg-white text-gray-600 border-gray-200'}`}>
                      {l}
                    </button>
                  )
                })}
              </div>
            </div>
            <div>
              <label className={labelClass}>잠금화면 사진</label>
              <div className="w-32">
                <ImageUploader
                  value={intro.wallpaper || ''}
                  onChange={url => setIntro({ wallpaper: url, wallpaperCrop: undefined })}
                  onDelete={() => setIntro({ wallpaper: '', wallpaperCrop: undefined })}
                  invitationId={invitationId || undefined}
                  placeholder={data.media.coverImages?.[0] || data.media.coverImage ? '커버 사진' : '사진 추가'}
                  aspectRatio="aspect-[9/16]"
                />
              </div>
            </div>
            {onPhoneIntroPreview && (
              <button type="button" onClick={onPhoneIntroPreview}
                className="w-full h-11 rounded-lg text-sm font-semibold text-white bg-[var(--ed-accent,#7A5A44)] hover:bg-[#684B38] transition-colors">
                인트로 미리보기
              </button>
            )}
            {/* 사진 자르기 — 잠금화면에 보일 부분 (포스터형은 위쪽 사진 칸 비율) */}
            {(() => {
              const src = intro.wallpaper || data.media.coverImages?.[0] || data.media.coverImage
              if (!src) return null
              const aspect = (intro.lockStyle || 'photo') === 'poster' ? PHONE_W / POSTER_PHOTO_H : PHONE_W / PHONE_H
              return (
                <div>
                  <label className={labelClass}>사진 자르기</label>
                  <InlineCropEditor key={`${src}|${aspect}`} imageUrl={src} settings={intro.wallpaperCrop || {}} aspectRatio={aspect} containerWidth={220} clearEdges
                    onUpdate={c => setIntro({ wallpaperCrop: { ...(intro.wallpaperCrop || {}), ...c } })} />
                </div>
              )
            })()}
            {(intro.lockStyle || 'photo') === 'photo' && (
              <div>
                <label className={labelClass}>위쪽 어둡게</label>
                <div className="flex items-center gap-3">
                  <span className="text-[11px] text-gray-500">없음</span>
                  <input type="range" min={0} max={60} step={2} className="flex-1 accent-[var(--ed-accent,#7A5A44)]" value={intro.topShade ?? 28}
                    onChange={e => setIntro({ topShade: Number(e.target.value) })} />
                  <span className="text-[11px] text-gray-500">진하게</span>
                </div>
              </div>
            )}
            {(intro.lockStyle || 'photo') === 'poster' && (
              <div>
                <label className={labelClass}>바탕색</label>
                <ColorDots value={intro.lockBg} options={LOCK_BG_OPTIONS.filter(c => !isDark(c))} fallback="#FFFFFF" onChange={c => setIntro({ lockBg: c })} />
              </div>
            )}
            <div>
              <label className={labelClass}>시계 글꼴</label>
              <div className={`grid grid-cols-3 gap-1.5 ${PHONE_FONT_VARS}`}>
                {(Object.keys(NUMBER_FONTS) as PhoneNumberFont[]).map(id => {
                  const f = NUMBER_FONTS[id]
                  const on = (intro.clockFont || 'sans') === id
                  return (
                    <button key={id} type="button" onClick={() => setIntro({ clockFont: id })}
                      className={`p-2 rounded-lg border text-center transition-colors ${on ? 'border-[var(--ed-accent,#7A5A44)] bg-gray-50' : 'border-gray-200 bg-white'}`}>
                      <span className="block whitespace-nowrap" style={{ fontFamily: f.family, fontWeight: f.weight, letterSpacing: f.letterSpacing, fontVariantNumeric: 'lining-nums tabular-nums', fontSize: Math.round(17 / f.capRatio), lineHeight: 1.15 }}>{data.wedding.time || '14:00'}</span>
                      <span className="text-[10.5px] block mt-0.5 text-gray-500">{f.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>
            <div>
              <label className={labelClass}>시계 색</label>
              <ColorDots value={intro.clockColor} options={['#FFFFFF', '#F6EFE3', '#E8D5B5', '#F1D3CF', '#D6E0EA', '#1F1F1F']}
                fallback={(intro.lockStyle || 'photo') === 'poster' ? '#A0A0A0' : '#FFFFFF'} onChange={c => setIntro({ clockColor: c })} />
            </div>
            <div>
              <label className={labelClass}>문구 색</label>
              <ColorDots value={intro.textColor} options={['#FFFFFF', '#F6EFE3', '#8A8178', '#1F1F1F', intro.accent || ACCENT_OPTIONS[0]]}
                fallback={(intro.lockStyle || 'photo') === 'poster' ? '#3A3A3A' : '#FFFFFF'} onChange={c => setIntro({ textColor: c })} />
            </div>
            <div>
              <label className={labelClass}>시계 크기 ({Math.round((intro.clockSize || 1) * 100)}%)</label>
              <input type="range" min={0.6} max={1.3} step={0.02} className="w-full accent-[var(--ed-accent,#7A5A44)]" value={intro.clockSize || 1}
                onChange={e => setIntro({ clockSize: Number(e.target.value) })} />
            </div>
            {/* 이름 아래 날짜 · 시간 · 예식장 줄 — 끄거나 직접 쓰기 */}
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-700">날짜 · 예식장 줄</span>
              <ToggleSwitch checked={intro.infoShow !== false} onChange={v => setIntro({ infoShow: v })} />
            </div>
            {intro.infoShow !== false && (
              <input className={`${inputClass} -mt-2`} maxLength={40} value={intro.infoText || ''}
                placeholder={[data.wedding.date ? `${Number(data.wedding.date.slice(5, 7))}월 ${Number(data.wedding.date.slice(8, 10))}일` : '', data.wedding.timeDisplay, data.wedding.venue?.name].filter(Boolean).join(' · ') || '6월 20일 · 오후 12시 · 예식장'}
                onChange={e => setIntro({ infoText: e.target.value })} />
            )}
            <div>
              <label className={labelClass}>시계 위 문구</label>
              <input className={inputClass} maxLength={24} value={intro.lockCaption || ''} placeholder="our wedding day"
                onChange={e => setIntro({ lockCaption: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>밀어서 열기 문구</label>
              <input className={inputClass} maxLength={12} value={intro.slideText || ''} placeholder="밀어서 청첩장 열기"
                onChange={e => setIntro({ slideText: e.target.value })} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-700">알림 카드</span>
              <ToggleSwitch checked={!!intro.noticeShow} onChange={v => setIntro({ noticeShow: v })} />
            </div>
            {intro.noticeShow && (
              <div className="space-y-3 -mt-1">
                <div className="grid grid-cols-3 gap-1.5">
                  {([['card', '알림 카드'], ['dm', 'DM'], ['message', '메시지'], ['live', '라이브 활동'], ['calendar', '캘린더 초대'], ['memory', '사진 추억']] as const).map(([v, l]) => {
                    const on = (intro.noticeStyle || 'card') === v
                    return (
                      <button key={v} type="button" onClick={() => setIntro({ noticeStyle: v })}
                        className={`h-9 rounded-lg text-[12.5px] font-medium border transition-colors ${on ? 'bg-[var(--ed-accent,#7A5A44)] text-white border-[var(--ed-accent,#7A5A44)]' : 'bg-white text-gray-600 border-gray-200'}`}>{l}</button>
                    )
                  })}
                </div>
                {/* 예식장 정보를 안 넣으면 알림 카드에 자리가 남아 문구를 더 길게 (40 → 80자) */}
                <textarea rows={intro.noticeVenue !== false ? 2 : 3} className={`${inputClass} resize-none leading-relaxed`} maxLength={intro.noticeVenue !== false ? 40 : 80} value={intro.notice || ''} placeholder="저희 결혼식에 초대합니다."
                  onChange={e => setIntro({ notice: e.target.value })} />
                {/* 사진 추억 — 알림에 넣을 사진 (비우면 잠금화면 사진) */}
                {intro.noticeStyle === 'memory' && (
                  <div>
                    <label className={labelClass}>알림 사진</label>
                    <div className="flex gap-3 items-start">
                      <div className="w-24 shrink-0">
                        <ImageUploader
                          value={intro.noticePhoto || ''}
                          onChange={url => setIntro({ noticePhoto: url, noticePhotoCrop: undefined })}
                          onDelete={() => setIntro({ noticePhoto: '', noticePhotoCrop: undefined })}
                          invitationId={invitationId || undefined}
                          placeholder="사진 추가"
                          aspectRatio="aspect-square"
                        />
                      </div>
                      {intro.noticePhoto && (
                        <InlineCropEditor key={intro.noticePhoto} imageUrl={intro.noticePhoto} settings={intro.noticePhotoCrop || {}} aspectRatio={358 / 150} containerWidth={200} clearEdges
                          onUpdate={c => setIntro({ noticePhotoCrop: { ...(intro.noticePhotoCrop || {}), ...c } })} />
                      )}
                    </div>
                  </div>
                )}
                <div>
                  <label className={labelClass}>알림 위치 (+{Math.max(0, intro.noticeY || 0)})</label>
                  <input type="range" min={0} max={NOTICE_Y_MAX} step={2} className="w-full accent-[var(--ed-accent,#7A5A44)]" value={Math.max(0, intro.noticeY || 0)}
                    onChange={e => setIntro({ noticeY: Number(e.target.value) || undefined })} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-700">예식장 정보 넣기</span>
                  <ToggleSwitch checked={intro.noticeVenue !== false} onChange={v => setIntro({ noticeVenue: v })} />
                </div>
                {/* 포인트 색 — 예식장 정보의 지도 버튼 색 */}
                {intro.noticeVenue !== false && (
                  <div>
                    <label className={labelClass}>포인트 색</label>
                    <ColorDots value={intro.accent} options={ACCENT_OPTIONS} fallback={ACCENT_OPTIONS[0]} onChange={c => setIntro({ accent: c })} />
                  </div>
                )}
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-700">날짜 비밀번호로 잠그기</span>
              <ToggleSwitch checked={!!intro.usePasscode} onChange={v => setIntro({ usePasscode: v })} />
            </div>
            {intro.usePasscode && (
              <p className="text-[12px] -mt-2" style={{ color: 'var(--ed-text-muted)' }}>
                {data.wedding.date ? `비밀번호: ${data.wedding.date.slice(5, 7)}${data.wedding.date.slice(8, 10)} (예식 월일)` : '예식일을 입력해야 비밀번호가 생겨요'}
              </p>
            )}
          </div>
        )}
      </section>

      {/* 커버 이미지 */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-gray-900">
          커버 이미지
        </h3>
        <p className="text-sm" style={{ color: 'var(--ed-text-muted)' }}>최대 4장까지 추가 가능합니다.</p>

        <MultiImageUploader
          images={coverList}
          onChange={(newImages) => {
            updateNestedData('media.coverImages', newImages)
            updateNestedData('media.coverImage', newImages[0] || '')
            // 지운 사진의 위치 값은 정리 (사진 주소로 저장해서 순서를 바꿔도 그대로)
            const kept = Object.fromEntries(Object.entries(coverFocus).filter(([k]) => newImages.includes(k)))
            if (Object.keys(kept).length !== Object.keys(coverFocus).length) updateNestedData('media.coverImageFocus', kept)
          }}
          invitationId={invitationId || undefined}
          maxImages={4}
          placeholder="커버 이미지 추가"
          aspectRatio="aspect-[9/16]"
          sortable
        />
        {/* 사진 위치 — 사진별 중심점 */}
        {coverList.length > 0 && (
          <div>
            <label className={labelClass}>사진 위치</label>
            <div className="flex gap-2">
              {coverList.map((src) => (
                <button key={src} type="button" onClick={() => setFocusFor(src)}
                  className="relative w-14 aspect-[9/16] rounded-md overflow-hidden border border-gray-200 hover:border-[var(--ed-accent,#7A5A44)] shrink-0">
                  <img src={src} alt="" className="w-full h-full object-cover" style={{ objectPosition: focusPos(coverFocus[src]) }} />
                  {coverFocus[src] && <span className="absolute right-1 top-1 w-2 h-2 rounded-full bg-[var(--ed-accent,#7A5A44)] ring-2 ring-white" />}
                </button>
              ))}
            </div>
          </div>
        )}
        {focusFor && (
          <CoverFocusPicker src={focusFor} value={coverFocus[focusFor]} onClose={() => setFocusFor(null)}
            onChange={(f: CoverFocus | null) => {
              const next = { ...coverFocus }
              if (f) next[focusFor] = f
              else delete next[focusFor]
              updateNestedData('media.coverImageFocus', next)
            }} />
        )}
      </section>

      {/* 프로필 아바타 */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-gray-900">
          프로필 아바타
        </h3>

        <div className="flex items-start gap-4">
          {data.media.profileAvatar ? (
            <div className="relative flex-shrink-0">
              <div className="w-[72px] h-[72px] rounded-full overflow-hidden border-2 border-gray-200">
                <img src={data.media.profileAvatar} alt="프로필 아바타" className="w-full h-full object-cover" />
              </div>
              <button
                type="button"
                onClick={() => {
                  updateNestedData('media.profileAvatar', '')
                  updateNestedData('media.profileAvatarSettings', undefined)
                }}
                className="absolute -top-1 -right-1 w-5 h-5 bg-black/50 hover:bg-black/70 rounded-full flex items-center justify-center text-white"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <label className="flex-shrink-0 cursor-pointer">
              <div className="w-[72px] h-[72px] rounded-full border-2 border-dashed border-gray-300 flex items-center justify-center hover:border-gray-400 transition-colors">
                {uploadingImages.has('profile-avatar') ? (
                  <div className="animate-spin w-5 h-5 border-2 border-gray-400 border-t-transparent rounded-full" />
                ) : (
                  <Plus className="w-5 h-5 text-gray-400" />
                )}
              </div>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploadingImages.has('profile-avatar')}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) {
                    handleImageUpload(file, 'profile-avatar', (url) => {
                      updateNestedData('media.profileAvatar', url)
                    })
                    e.target.value = ''
                  }
                }}
              />
            </label>
          )}
          <div className="flex-1 text-xs text-gray-500 pt-2">
            <p>정사각형(1:1) 이미지를 권장합니다.</p>
          </div>
        </div>

        {data.media.profileAvatar && (
          <div className="p-3 bg-gray-50 rounded-lg space-y-2">
            <p className="text-[10px] font-medium text-gray-600">아바타 크롭 조정</p>
            <InlineCropEditor
              imageUrl={data.media.profileAvatar}
              settings={data.media.profileAvatarSettings || { scale: 1.0, positionX: 0, positionY: 0 }}
              onUpdate={(s: Partial<ImageSettings>) => {
                const current = data.media.profileAvatarSettings || { scale: 1.0, positionX: 0, positionY: 0 }
                updateNestedData('media.profileAvatarSettings', { ...current, ...s })
              }}
              aspectRatio={1}
              containerWidth={140}
            />
          </div>
        )}
      </section>

      {/* 신랑신부 이름 */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-gray-900">
          신랑신부 이름
        </h3>

        <div className="space-y-3 p-4 rounded-lg" style={{ background: 'var(--ed-surface-2)' }}>
          <p className="text-base font-semibold" style={{ color: 'var(--ed-text)' }}>신랑</p>
          <div className="space-y-1.5">
            <label className={labelClass}>이름 <span className="text-red-500">*</span></label>
            <input
              className={inputClass}
              value={data.groom.name}
              onChange={(e) => updateNestedData('groom.name', e.target.value)}
              placeholder="홍길동"
            />
          </div>
        </div>

        <div className="space-y-3 p-4 rounded-lg" style={{ background: 'var(--ed-surface-2)' }}>
          <p className="text-base font-semibold" style={{ color: 'var(--ed-text)' }}>신부</p>
          <div className="space-y-1.5">
            <label className={labelClass}>이름 <span className="text-red-500">*</span></label>
            <input
              className={inputClass}
              value={data.bride.name}
              onChange={(e) => updateNestedData('bride.name', e.target.value)}
              placeholder="김민지"
            />
          </div>
        </div>
      </section>

      {/* 결혼식 정보 */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-gray-900">
          결혼식 정보
        </h3>

        <div className="space-y-4 p-4 bg-gray-50 rounded-lg">
          {/* 날짜·시간 표시 토글 (노웨딩) */}
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-900">날짜 · 시간 표시</p>
            </div>
            <ToggleSwitch
              checked={data.wedding.showDate !== false}
              onChange={(c) => updateNestedData('wedding.showDate', c)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className={labelClass}>날짜 <span className="text-red-500">*</span></label>
              <input
                type="date"
                className={inputClass}
                value={data.wedding.date}
                onChange={(e) => updateNestedData('wedding.date', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass}>시간</label>
              <input
                type="time"
                className={inputClass}
                value={data.wedding.time}
                onChange={(e) => {
                  updateNestedData('wedding.time', e.target.value)
                  updateNestedData('wedding.timeDisplay', formatTimeDisplay(e.target.value))
                }}
              />
              {data.wedding.time && (
                <p className="text-xs text-gray-400 mt-1">
                  표시: {data.wedding.timeDisplay || formatTimeDisplay(data.wedding.time)}
                </p>
              )}
            </div>
          </div>
          <WeddingDateNote className="-mt-1" />

          {/* 장소·오시는길 표시 토글 (노웨딩) */}
          <div className="flex items-center justify-between pt-1">
            <div>
              <p className="text-sm font-medium text-gray-900">장소 · 오시는 길 표시</p>
            </div>
            <ToggleSwitch
              checked={data.wedding.showVenue !== false}
              onChange={(c) => updateNestedData('wedding.showVenue', c)}
            />
          </div>

          <div className="space-y-1.5">
            <label className={labelClass}>예식장 이름 <span className="text-red-500">*</span></label>
            <input
              className={inputClass}
              value={data.wedding.venue.name}
              onChange={(e) => updateNestedData('wedding.venue.name', e.target.value)}
              placeholder="더그랜드홀"
            />
          </div>

          <div className="space-y-1.5">
            <label className={labelClass}>예식 홀</label>
            <input
              className={inputClass}
              value={data.wedding.venue.hall}
              onChange={(e) => updateNestedData('wedding.venue.hall', e.target.value)}
              placeholder="그랜드홀 2층"
            />
          </div>

          <div className="space-y-1.5">
            <label className={labelClass}>주소 <span className="text-red-500">*</span></label>
            <input
              className={inputClass}
              value={data.wedding.venue.address}
              onChange={(e) => updateNestedData('wedding.venue.address', e.target.value)}
              placeholder="서울시 강남구 테헤란로 123"
            />
          </div>
        </div>
      </section>

      {/* 카카오톡 공유 설정 */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-gray-900">
          카카오톡 공유 설정
        </h3>

        {/* 경고 문구 */}
        <div className="p-3 rounded-lg" style={{ background: 'var(--ed-surface-2)', border: '1px solid var(--ed-border)' }}>
          <p className="text-xs mb-2 flex items-start gap-1.5" style={{ color: 'var(--ed-text-muted)' }}>
            <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span><strong>중요:</strong> 공유 후 변경하면 캐시로 인해 반영까지 시간이 오래 걸릴 수 있습니다.</span>
          </p>
          <details className="text-xs" style={{ color: 'var(--ed-text-muted)' }}>
            <summary className="cursor-pointer font-medium">이미지 변경하기 (펼쳐보기)</summary>
            <div className="mt-2 space-y-1 pl-2" style={{ borderLeft: '2px solid var(--ed-border)' }}>
              <p>이미지 변경을 위해 썸네일 캐시 초기화가 필요합니다.</p>
              <ol className="list-decimal list-inside space-y-0.5">
                <li>
                  <a
                    href="https://developers.kakao.com/tool/debugger/sharing"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                    style={{ color: 'var(--ed-text)' }}
                  >
                    카카오톡 디벨로퍼
                  </a>에 접속
                </li>
                <li>URL 부분에 카카오톡 공유링크를 입력</li>
                <li>캐시초기화 버튼 클릭</li>
                <li>다시 카카오톡 링크 공유</li>
              </ol>
            </div>
          </details>
        </div>

        <div className="space-y-4 p-4 bg-gray-50 rounded-lg">
          {/* 썸네일 */}
          <div className="space-y-2">
            <label className={labelClass}>공유 썸네일</label>

            {/* 비율 선택 */}
            <div className="space-y-1.5">
              <p className="text-xs text-gray-600">썸네일 비율</p>
              <div className="flex gap-2">
                {[
                  { value: '3:4', label: '세로형' },
                  { value: '1:1', label: '정사각형' },
                  { value: '3:2', label: '가로형' }
                ].map((option) => (
                  <label key={option.value} className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="kakaoRatio"
                      value={option.value}
                      checked={(data.meta.kakaoThumbnailRatio || '1:1') === option.value}
                      onChange={(e) => updateNestedData('meta.kakaoThumbnailRatio', e.target.value)}
                      className="w-4 h-4 text-[var(--ed-accent,#7A5A44)] focus:ring-[var(--ed-accent,#7A5A44)]"
                    />
                    <span className="text-sm text-gray-700">{option.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* 썸네일 미리보기 */}
            {data.meta.kakaoThumbnail ? (
              <div className="space-y-2">
                <div className="max-w-[200px] mx-auto rounded-lg border border-stone-200 bg-white shadow-sm overflow-hidden">
                  <div
                    className="w-full bg-stone-100"
                    style={{ aspectRatio: kakaoAspectMap[data.meta.kakaoThumbnailRatio || '1:1'] }}
                  >
                    <img
                      src={data.meta.kakaoThumbnail}
                      alt="카카오톡 썸네일"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="px-2 py-1 border-t border-stone-100">
                    <p className="text-[10px] font-medium text-stone-800 leading-tight truncate">{data.meta.title || `${data.groom.name} ❤ ${data.bride.name} 결혼합니다`}</p>
                    <p className="text-[9px] text-stone-500 leading-tight mt-0.5">{data.meta.description || (data.wedding.date ? (() => { const d = new Date(data.wedding.date + 'T00:00:00'); const wd = ['일','월','화','수','목','금','토']; return isNaN(d.getTime()) ? '' : `${String(d.getFullYear()).slice(2)}년 ${d.getMonth()+1}월 ${d.getDate()}일 ${wd[d.getDay()]}요일${data.wedding.timeDisplay ? ` ${data.wedding.timeDisplay}` : ''}` })() : '')}</p>
                  </div>
                  <div className="flex border-t border-stone-100">
                    <div className="flex-1 text-center py-1 text-[9px] text-stone-500 border-r border-stone-100">청첩장 보기</div>
                    <div className="flex-1 text-center py-1 text-[9px] text-stone-500">위치보기</div>
                  </div>
                  <div className="flex items-center justify-between px-2 py-1 border-t border-stone-100 bg-stone-50">
                    <span className="text-[9px] text-stone-400">dear drawer</span>
                    <span className="text-[9px] text-stone-300">&gt;</span>
                  </div>
                </div>

                <div className="flex gap-2 justify-center">
                  <label className="cursor-pointer">
                    <span className="inline-block px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors">
                      {uploadingImages.has('kakao-thumbnail') ? '업로드 중...' : '변경'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingImages.has('kakao-thumbnail')}
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) {
                          handleImageUpload(file, 'kakao-thumbnail', (url) => {
                            updateNestedData('meta.kakaoThumbnail', url)
                          })
                          e.target.value = ''
                        }
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      updateNestedData('meta.kakaoThumbnail', '')
                      updateNestedData('meta.kakaoThumbnailSettings', undefined)
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-red-600 bg-white border border-red-300 rounded-lg hover:bg-red-50 transition-colors"
                  >
                    삭제
                  </button>
                </div>
              </div>
            ) : (
              <div className="max-w-[200px] mx-auto">
                <label className="cursor-pointer block">
                  <div
                    className="relative bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center hover:border-gray-400 transition-colors"
                    style={{ aspectRatio: kakaoAspectMap[data.meta.kakaoThumbnailRatio || '1:1'] }}
                  >
                    {uploadingImages.has('kakao-thumbnail') ? (
                      <div className="animate-spin w-6 h-6 border-2 border-gray-400 border-t-transparent rounded-full" />
                    ) : (
                      <div className="text-center p-4">
                        <Plus className="w-6 h-6 text-gray-400 mx-auto mb-1" />
                        <p className="text-xs text-gray-500">썸네일 업로드</p>
                      </div>
                    )}
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingImages.has('kakao-thumbnail')}
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) {
                        handleImageUpload(file, 'kakao-thumbnail', (url) => {
                          updateNestedData('meta.kakaoThumbnail', url)
                        })
                        e.target.value = ''
                      }
                    }}
                  />
                </label>
              </div>
            )}
          </div>

          {/* 공유 제목 */}
          <div className="space-y-1.5">
            <label className={labelClass}>공유 제목</label>
            <input
              className={inputClass}
              value={data.meta.title}
              onChange={(e) => updateNestedData('meta.title', e.target.value)}
              placeholder={`${data.groom.name || '신랑'} ♥ ${data.bride.name || '신부'} 결혼합니다`}
            />
          </div>

          {/* 공유 설명 */}
          <div className="space-y-1.5">
            <label className={labelClass}>공유 설명</label>
            <textarea
              className={`${inputClass} resize-none`}
              rows={2}
              value={data.meta.description}
              onChange={(e) => updateNestedData('meta.description', e.target.value)}
              placeholder="소중한 분들을 초대합니다"
            />
          </div>
        </div>
      </section>

      {/* OG 이미지 설정 (문자, SNS 공유용) */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-gray-900">
          공유 미리보기 이미지 (OG 이미지)
        </h3>
        <div className="p-3 rounded-lg" style={{ background: 'var(--ed-surface-2)', border: '1px solid var(--ed-border)' }}>
          <p className="text-xs" style={{ color: 'var(--ed-text-muted)' }}>
            <strong>권장 크기:</strong> 1200 x 630 픽셀 (가로형)
          </p>
        </div>

        <div className="space-y-3">
          {/* OG 미리보기 카드 */}
          <div className="max-w-[220px] mx-auto rounded-lg border border-stone-200 bg-white shadow-sm overflow-hidden">
            {(data.meta.ogImage || data.meta.kakaoThumbnail) ? (
              <div className="relative w-full bg-stone-100" style={{ aspectRatio: '1.91/1' }}>
                <img src={data.meta.ogImage || data.meta.kakaoThumbnail} alt="OG 이미지" className="w-full h-full object-cover" />
                {!data.meta.ogImage && data.meta.kakaoThumbnail && (
                  <div className="absolute bottom-0 left-0 right-0 bg-amber-500/80 px-1 py-0.5">
                    <p className="text-[8px] text-white text-center font-medium">카카오 썸네일 사용 중</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="w-full bg-stone-100 flex items-center justify-center" style={{ aspectRatio: '1.91/1' }}>
                <span className="text-[10px] text-stone-400">이미지 미설정</span>
              </div>
            )}
            <div className="px-2 py-1.5 border-t border-stone-100">
              <p className="text-[9px] text-stone-400 leading-tight">invite.deardrawer.com</p>
              <p className="text-[10px] font-medium text-stone-800 leading-tight mt-0.5 truncate">
                {data.meta.title || `${data.groom.name || '신랑'} ♥ ${data.bride.name || '신부'} 결혼합니다`}
              </p>
            </div>
          </div>
          <p className="text-[10px] text-stone-400 text-center">1.91:1 비율로 자동 크롭</p>

          {data.meta.ogImage ? (
            <div className="flex gap-2 justify-center">
              <label className="cursor-pointer">
                <span className="inline-block px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors">
                  {uploadingImages.has('og-image') ? '업로드 중...' : '변경'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingImages.has('og-image')}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) {
                      handleImageUpload(file, 'og-image', (url) => {
                        updateNestedData('meta.ogImage', url)
                        updateNestedData('meta.ogImageSettings', undefined)
                      })
                      e.target.value = ''
                    }
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  updateNestedData('meta.ogImage', '')
                  updateNestedData('meta.ogImageSettings', undefined)
                }}
                className="px-3 py-1.5 text-xs font-medium text-red-600 bg-white border border-red-300 rounded-lg hover:bg-red-50 transition-colors"
              >
                삭제
              </button>
            </div>
          ) : data.meta.kakaoThumbnail ? (
            <label className="flex items-center justify-center w-full h-10 rounded-lg cursor-pointer transition-colors" style={{ border: '1px solid var(--ed-border)', background: 'var(--ed-surface-2)' }}>
              <span className="text-[11px] font-medium" style={{ color: 'var(--ed-text)' }}>
                {uploadingImages.has('og-image') ? '업로드 중...' : '별도 OG 이미지로 교체하기'}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploadingImages.has('og-image')}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) {
                    handleImageUpload(file, 'og-image', (url) => {
                      updateNestedData('meta.ogImage', url)
                      updateNestedData('meta.ogImageSettings', undefined)
                    })
                    e.target.value = ''
                  }
                }}
              />
            </label>
          ) : (
            <div className="max-w-[220px] mx-auto">
              <label className="cursor-pointer block">
                <div className="relative bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center hover:border-gray-400 transition-colors" style={{ aspectRatio: '1.91/1' }}>
                  {uploadingImages.has('og-image') ? (
                    <div className="animate-spin w-6 h-6 border-2 border-gray-400 border-t-transparent rounded-full" />
                  ) : (
                    <div className="text-center p-4">
                      <Plus className="w-6 h-6 text-gray-400 mx-auto mb-1" />
                      <p className="text-xs text-gray-500">OG 이미지 업로드</p>
                    </div>
                  )}
                </div>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingImages.has('og-image')}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) {
                      handleImageUpload(file, 'og-image', (url) => {
                        updateNestedData('meta.ogImage', url)
                        updateNestedData('meta.ogImageSettings', undefined)
                      })
                      e.target.value = ''
                    }
                  }}
                />
              </label>
            </div>
          )}
        </div>
      </section>

      {/* D-Day 팝업 설정 */}
      <section className="space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">D-Day 팝업</h3>
        </div>
        <DdayPopupEditor
          value={data.ddayPopup || DEFAULT_DDAY_POPUP}
          weddingDate={data.wedding.date}
          onChange={(patch) => {
            const current = data.ddayPopup || DEFAULT_DDAY_POPUP
            updateNestedData('ddayPopup', { ...current, ...patch })
          }}
          onPreview={onDdayPreview}
        />
      </section>
    </div>
  )
}
