'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'

type Attendance = 'attending' | 'not_attending' | 'pending'

interface RsvpFormProps {
  invitationId: string
  primaryColor: string
  /** 보낸 뒤 — 고른 참석 여부를 함께 넘김 */
  onSuccess?: (attendance: Attendance, guestName: string) => void
  allowGuestCount?: boolean
  showMealOption?: boolean
  showShuttleOption?: boolean
  showAfterPartyOption?: boolean
  /** 추가 질문 제목 커스텀 (비면 기본 제목) */
  optionTitles?: { meal?: string; shuttle?: string; afterParty?: string }
  showPhoneOption?: boolean
  showSideDetail?: boolean
  sideDetailOptions?: {
    groomSelf?: boolean
    groomFather?: boolean
    groomMother?: boolean
    brideSelf?: boolean
    brideFather?: boolean
    brideMother?: boolean
  }
  notice?: string
  messagePlaceholder?: string
  /** 제출 완료 화면에 표시할 '청첩장 보러가기' 링크 (별도 RSVP 링크 페이지용) */
  inviteUrl?: string
  /** 앞 화면에서 이미 고른 참석 여부 (THE PHONE 캘린더 · 투표) */
  initialAttendance?: Attendance
  /** 샘플 청첩장 — 눌러 볼 수 있지만 실제로 보내지 않음 (완료 화면만) */
  demo?: boolean
  /** 'page' — 별도 RSVP 링크 페이지 전용 모양 (모양은 그 페이지의 .rsvp-page 스타일이 정함 · 청첩장 본문은 그대로) */
  variant?: 'default' | 'page'
}

export default function RsvpForm({
  invitationId,
  primaryColor,
  onSuccess,
  inviteUrl,
  allowGuestCount = true,
  showMealOption = false,
  showShuttleOption = false,
  showAfterPartyOption = false,
  optionTitles,
  showPhoneOption = false,
  showSideDetail = false,
  sideDetailOptions,
  notice,
  messagePlaceholder,
  initialAttendance,
  demo = false,
  variant = 'default',
}: RsvpFormProps) {
  const isPage = variant === 'page'
  const [guestName, setGuestName] = useState('')
  const [guestPhone, setGuestPhone] = useState('')
  const [side, setSide] = useState<'groom' | 'bride' | null>(null)
  const [sideDetail, setSideDetail] = useState<'self' | 'father' | 'mother' | ''>('')
  const [attendance, setAttendance] = useState<Attendance | null>(initialAttendance ?? null)
  // 앞 화면에서 고른 값이 바뀌면 따라간다
  useEffect(() => { if (initialAttendance) setAttendance(initialAttendance) }, [initialAttendance])
  const [mealAttendance, setMealAttendance] = useState<'yes' | 'no' | null>(null)
  const [shuttleBus, setShuttleBus] = useState<'yes' | 'no' | null>(null)
  const [afterParty, setAfterParty] = useState<'yes' | 'no' | null>(null)
  const [guestCount, setGuestCount] = useState(1)
  const [message, setMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!guestName.trim()) {
      setError('이름을 입력해 주세요.')
      return
    }

    if (!attendance) {
      setError('참석 여부를 선택해 주세요.')
      return
    }

    if (showPhoneOption && guestPhone.length > 0 && guestPhone.length < 4) {
      setError('연락처 뒷자리 4자리를 입력해 주세요.')
      return
    }

    if (showSideDetail && side && !sideDetail) {
      setError('초대 경로를 선택해 주세요.')
      return
    }

    if (demo) { setIsSubmitted(true); onSuccess?.(attendance, guestName.trim()); return }

    setIsSubmitting(true)

    try {
      const response = await fetch('/api/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invitationId,
          guestName: guestName.trim(),
          guestPhone: guestPhone.trim() || undefined,
          attendance,
          guestCount: attendance === 'attending' ? guestCount : 0,
          message: message.trim() || undefined,
          side: side || undefined,
          sideDetail: sideDetail || undefined,
          mealAttendance: attendance === 'attending' ? mealAttendance : undefined,
          shuttleBus: attendance === 'attending' ? shuttleBus : undefined,
          afterParty: attendance === 'attending' ? afterParty : undefined,
        }),
      })

      if (!response.ok) {
        const data: { error?: string } = await response.json()
        throw new Error(data.error || '제출에 실패했습니다.')
      }

      setIsSubmitted(true)
      onSuccess?.(attendance, guestName.trim())
    } catch (err) {
      setError(err instanceof Error ? err.message : '제출에 실패했습니다.')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isSubmitted && isPage) {
    return (
      <div className="rsvp-page-done">
        <p className="rp-done-k">{attendance === 'attending' ? 'See you there' : attendance === 'not_attending' ? 'Thank you' : 'Thank you'}</p>
        <h3>{attendance === 'attending' ? '결혼식에서 뵐게요' : attendance === 'not_attending' ? '마음으로 함께해 주세요' : '정해지시면 다시 알려 주세요'}</h3>
        <p>{guestName.trim()}님의 답이 두 사람에게 전해졌어요.</p>
      </div>
    )
  }

  if (isSubmitted) {
    return (
      <div className="text-center py-8">
        <div
          className="w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center"
          style={{ backgroundColor: `${primaryColor}20` }}
        >
          <svg
            className="w-8 h-8"
            style={{ color: primaryColor }}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M5 13l4 4L19 7"
            />
          </svg>
        </div>
        <h3 className="text-lg font-medium mb-2">감사합니다!</h3>
        <p className="text-sm text-gray-500">
          참석 여부가 성공적으로 전달되었습니다.
        </p>
        {attendance === 'attending' && (
          <p className="text-sm text-gray-500 mt-1">
            결혼식에서 뵙겠습니다.
          </p>
        )}
        {inviteUrl && (
          <a
            href={inviteUrl}
            className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-xl border px-5 py-2.5 text-sm transition-colors"
            style={{ borderColor: `${primaryColor}55`, color: primaryColor }}
          >
            청첩장 보러가기
            <span aria-hidden>→</span>
          </a>
        )}
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className={isPage ? 'rsvp-page space-y-6' : 'space-y-6'} noValidate={isPage}>
      {/* 안내 문구 */}
      {notice && (
        <p className="text-xs text-gray-500 text-center whitespace-pre-line leading-relaxed">
          {notice}
        </p>
      )}

      {error && (
        <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {/* 이름 */}
      <div className="space-y-2">
        <Label htmlFor="guestName">
          이름 <span className="text-red-500">*</span>
        </Label>
        <Input
          id="guestName"
          value={guestName}
          onChange={(e) => setGuestName(e.target.value)}
          placeholder="홍길동"
          required
          onFocus={(e) => setTimeout(() => e.target.scrollIntoView({ behavior: 'smooth', block: 'center' }), 350)}
        />
      </div>

      {/* 연락처 뒷자리 4자리 (showPhoneOption일 때만) */}
      {showPhoneOption && (
        <div className="space-y-2">
          <Label htmlFor="guestPhone">연락처 뒷자리 4자리</Label>
          <Input
            id="guestPhone"
            inputMode="numeric"
            maxLength={4}
            value={guestPhone}
            onChange={(e) => setGuestPhone(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="1234"
            onFocus={(e) => setTimeout(() => e.target.scrollIntoView({ behavior: 'smooth', block: 'center' }), 350)}
          />
        </div>
      )}

      {/* 소속 (신랑측/신부측) */}
      <div className="space-y-2">
        <Label>{isPage ? '하객 구분' : '소속'}</Label>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => { setSide(side === 'groom' ? null : 'groom'); setSideDetail('') }}
            data-choice
            data-sel={side === 'groom'}
            className={`py-3 px-4 rounded-lg border-2 text-sm font-medium transition-all ${
              side === 'groom'
                ? 'bg-blue-500 text-white border-blue-500'
                : 'border-gray-200 text-gray-700 hover:border-gray-300'
            }`}
          >
            신랑측
          </button>
          <button
            type="button"
            onClick={() => { setSide(side === 'bride' ? null : 'bride'); setSideDetail('') }}
            data-choice
            data-sel={side === 'bride'}
            className={`py-3 px-4 rounded-lg border-2 text-sm font-medium transition-all ${
              side === 'bride'
                ? 'bg-pink-500 text-white border-pink-500'
                : 'border-gray-200 text-gray-700 hover:border-gray-300'
            }`}
          >
            신부측
          </button>
        </div>
      </div>

      {/* 초대 경로 (showSideDetail && side 선택 시) */}
      {showSideDetail && side && (
        <div className="space-y-2">
          <Label>초대 경로</Label>
          <div className="flex gap-2">
            {((side === 'groom' && (sideDetailOptions?.groomSelf ?? true)) ||
              (side === 'bride' && (sideDetailOptions?.brideSelf ?? true))) && (
              <button
                type="button"
                onClick={() => setSideDetail('self')}
                data-choice
                data-sel={sideDetail === 'self'}
                className={`flex-1 min-w-0 py-2 px-1 rounded-lg border-2 text-sm font-medium transition-all text-center ${
                  sideDetail === 'self'
                    ? 'text-white'
                    : 'border-gray-200 text-gray-700 hover:border-gray-300'
                }`}
                style={sideDetail === 'self' ? { backgroundColor: primaryColor, borderColor: primaryColor } : {}}
              >
                {side === 'groom' ? '신랑' : '신부'}
              </button>
            )}
            {((side === 'groom' && (sideDetailOptions?.groomFather ?? true)) ||
              (side === 'bride' && (sideDetailOptions?.brideFather ?? true))) && (
              <button
                type="button"
                onClick={() => setSideDetail('father')}
                data-choice
                data-sel={sideDetail === 'father'}
                className={`flex-1 min-w-0 py-2 px-1 rounded-lg border-2 text-sm font-medium transition-all text-center ${
                  sideDetail === 'father'
                    ? 'text-white'
                    : 'border-gray-200 text-gray-700 hover:border-gray-300'
                }`}
                style={sideDetail === 'father' ? { backgroundColor: primaryColor, borderColor: primaryColor } : {}}
              >
                {side === 'groom' ? '신랑' : '신부'} 아버지
              </button>
            )}
            {((side === 'groom' && (sideDetailOptions?.groomMother ?? true)) ||
              (side === 'bride' && (sideDetailOptions?.brideMother ?? true))) && (
              <button
                type="button"
                onClick={() => setSideDetail('mother')}
                data-choice
                data-sel={sideDetail === 'mother'}
                className={`flex-1 min-w-0 py-2 px-1 rounded-lg border-2 text-sm font-medium transition-all text-center ${
                  sideDetail === 'mother'
                    ? 'text-white'
                    : 'border-gray-200 text-gray-700 hover:border-gray-300'
                }`}
                style={sideDetail === 'mother' ? { backgroundColor: primaryColor, borderColor: primaryColor } : {}}
              >
                {side === 'groom' ? '신랑' : '신부'} 어머니
              </button>
            )}
          </div>
        </div>
      )}

      {/* 참석 여부 */}
      <div className="space-y-2">
        <Label>
          참석 여부 <span className="text-red-500">*</span>
        </Label>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setAttendance('attending')}
            data-choice
            data-sel={attendance === 'attending'}
            className={`py-3 px-4 rounded-lg border-2 text-sm font-medium transition-all ${
              attendance === 'attending'
                ? 'text-white'
                : 'border-gray-200 text-gray-700 hover:border-gray-300'
            }`}
            style={
              attendance === 'attending'
                ? { backgroundColor: primaryColor, borderColor: primaryColor }
                : {}
            }
          >
            참석
          </button>
          <button
            type="button"
            onClick={() => setAttendance('not_attending')}
            data-choice
            data-sel={attendance === 'not_attending'}
            className={`py-3 px-4 rounded-lg border-2 text-sm font-medium transition-all ${
              attendance === 'not_attending'
                ? 'bg-gray-700 text-white border-gray-700'
                : 'border-gray-200 text-gray-700 hover:border-gray-300'
            }`}
          >
            불참
          </button>
          <button
            type="button"
            onClick={() => setAttendance('pending')}
            data-choice
            data-sel={attendance === 'pending'}
            className={`py-3 px-4 rounded-lg border-2 text-sm font-medium transition-all ${
              attendance === 'pending'
                ? 'bg-gray-500 text-white border-gray-500'
                : 'border-gray-200 text-gray-700 hover:border-gray-300'
            }`}
          >
            미정
          </button>
        </div>
      </div>

      {/* 동반 인원 (참석 시만, allowGuestCount가 true일 때만) */}
      {allowGuestCount && attendance === 'attending' && (
        <div className="space-y-2">
          <Label htmlFor="guestCount">{isPage ? '참석 인원 (본인 포함)' : '동반 인원 (본인 포함)'}</Label>
          <div className="flex items-center gap-3" data-stepper>
            <button
              type="button"
              aria-label="한 명 빼기"
              onClick={() => setGuestCount(Math.max(1, guestCount - 1))}
              className="w-10 h-10 rounded-full border-2 border-gray-200 flex items-center justify-center text-gray-600 hover:border-gray-300"
            >
              -
            </button>
            <span className="text-xl font-medium w-8 text-center">{guestCount}</span>
            <button
              type="button"
              aria-label="한 명 더하기"
              onClick={() => setGuestCount(Math.min(10, guestCount + 1))}
              className="w-10 h-10 rounded-full border-2 border-gray-200 flex items-center justify-center text-gray-600 hover:border-gray-300"
            >
              +
            </button>
            <span className="text-sm text-gray-500">명</span>
          </div>
        </div>
      )}

      {/* 식사 여부 (참석 + 옵션 ON 시만) */}
      {showMealOption && attendance === 'attending' && (
        <div className="space-y-2">
          <Label>{optionTitles?.meal?.trim() || '식사 여부'}</Label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMealAttendance('yes')}
              data-choice
              data-sel={mealAttendance === 'yes'}
              className={`py-3 px-4 rounded-lg border-2 text-sm font-medium transition-all ${
                mealAttendance === 'yes'
                  ? 'text-white'
                  : 'border-gray-200 text-gray-700 hover:border-gray-300'
              }`}
              style={
                mealAttendance === 'yes'
                  ? { backgroundColor: primaryColor, borderColor: primaryColor }
                  : {}
              }
            >
              식사 예정
            </button>
            <button
              type="button"
              onClick={() => setMealAttendance('no')}
              data-choice
              data-sel={mealAttendance === 'no'}
              className={`py-3 px-4 rounded-lg border-2 text-sm font-medium transition-all ${
                mealAttendance === 'no'
                  ? 'bg-gray-700 text-white border-gray-700'
                  : 'border-gray-200 text-gray-700 hover:border-gray-300'
              }`}
            >
              식사 안 함
            </button>
          </div>
        </div>
      )}

      {/* 대절버스 (참석 + 옵션 ON 시만) */}
      {showShuttleOption && attendance === 'attending' && (
        <div className="space-y-2">
          <Label>{optionTitles?.shuttle?.trim() || '대절버스 이용 여부'}</Label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setShuttleBus('yes')}
              data-choice
              data-sel={shuttleBus === 'yes'}
              className={`py-3 px-4 rounded-lg border-2 text-sm font-medium transition-all ${
                shuttleBus === 'yes'
                  ? 'text-white'
                  : 'border-gray-200 text-gray-700 hover:border-gray-300'
              }`}
              style={
                shuttleBus === 'yes'
                  ? { backgroundColor: primaryColor, borderColor: primaryColor }
                  : {}
              }
            >
              이용 예정
            </button>
            <button
              type="button"
              onClick={() => setShuttleBus('no')}
              data-choice
              data-sel={shuttleBus === 'no'}
              className={`py-3 px-4 rounded-lg border-2 text-sm font-medium transition-all ${
                shuttleBus === 'no'
                  ? 'bg-gray-700 text-white border-gray-700'
                  : 'border-gray-200 text-gray-700 hover:border-gray-300'
              }`}
            >
              이용 안 함
            </button>
          </div>
        </div>
      )}

      {/* 애프터파티 (참석 + 옵션 ON 시만) */}
      {showAfterPartyOption && attendance === 'attending' && (
        <div className="space-y-2">
          <Label>{optionTitles?.afterParty?.trim() || '애프터파티 참석 여부'}</Label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setAfterParty('yes')}
              data-choice
              data-sel={afterParty === 'yes'}
              className={`py-3 px-4 rounded-lg border-2 text-sm font-medium transition-all ${
                afterParty === 'yes'
                  ? 'text-white'
                  : 'border-gray-200 text-gray-700 hover:border-gray-300'
              }`}
              style={
                afterParty === 'yes'
                  ? { backgroundColor: primaryColor, borderColor: primaryColor }
                  : {}
              }
            >
              참석
            </button>
            <button
              type="button"
              onClick={() => setAfterParty('no')}
              data-choice
              data-sel={afterParty === 'no'}
              className={`py-3 px-4 rounded-lg border-2 text-sm font-medium transition-all ${
                afterParty === 'no'
                  ? 'bg-gray-700 text-white border-gray-700'
                  : 'border-gray-200 text-gray-700 hover:border-gray-300'
              }`}
            >
              불참
            </button>
          </div>
        </div>
      )}

      {/* 축하 메시지 */}
      <div className="space-y-2">
        <Label htmlFor="message">축하 메시지</Label>
        <Textarea
          id="message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={messagePlaceholder || "신랑 신부에게 전할 축하 메시지를 남겨주세요"}
          rows={3}
          className="resize-none"
          onFocus={(e) => setTimeout(() => e.target.scrollIntoView({ behavior: 'smooth', block: 'center' }), 350)}
        />
      </div>

      {/* 제출 버튼 */}
      <Button
        type="submit"
        className="w-full py-6 text-base"
        disabled={isSubmitting || (!isPage && (!guestName.trim() || !attendance || (showPhoneOption && guestPhone.length > 0 && guestPhone.length < 4) || (showSideDetail && !!side && !sideDetail)))}
        data-submit
        style={{ backgroundColor: primaryColor }}
      >
        {isSubmitting ? (
          <span className="flex items-center gap-2">
            <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
            전송 중...
          </span>
        ) : (
          isPage ? '참석 여부 보내기' : '참석 여부 전송하기'
        )}
      </Button>
    </form>
  )
}
