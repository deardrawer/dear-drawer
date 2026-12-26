'use client'

import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useSectionHighlight } from './SectionHighlightContext'
import { C_BG, C_INK, C_KSERIF, C_SANS, C_SUB, cCaption, cDim, cPill, cStagger, cTitle, onPointColor, C_WHITE_ISLAND, DEFAULT_RSVP_CAPTION, DEFAULT_RSVP_TITLE } from './cStyle'
import { useTheme } from './ThemeContext'

const C_BORDER = 'rgba(31,29,26,0.16)'

interface RsvpModalProps {
  onSubmit?: (data: {
    name: string
    attendance: 'yes' | 'no' | 'maybe'
    guestCount: number
    message: string
  }) => void
  isPreview?: boolean
  invitationId?: string  // RSVP 저장을 위한 청첩장 ID
  rsvpMealOption?: boolean
  rsvpShuttleOption?: boolean
  rsvpAfterPartyOption?: boolean
  rsvpNotice?: string
  rsvpPhoneOption?: boolean
  rsvpSideDetail?: boolean
  // 참석 여부 안내 방식 — bottom: 하단 팝업형(기본) · date: 예식 일정부터 화면 아래 버튼 고정 · venue: 예식 장소 다음 버튼
  guide?: 'bottom' | 'date' | 'venue'
  inline?: boolean  // venue 방식의 '오시는 길 다음' 자리 — 문구 + 버튼만 (누르면 그 자리에서 창)
  rsvpSideDetailOptions?: { groomSelf?: boolean; groomFather?: boolean; groomMother?: boolean; brideSelf?: boolean; brideFather?: boolean; brideMother?: boolean }
  rsvpMessagePlaceholder?: string
  senderSide?: 'groom' | 'bride'
  rsvpCaption?: string  // 창 위 작은 문구 — undefined 면 기본, '' 면 숨김
  rsvpTitle?: string  // 창 제목 — 같은 규칙
  rsvpOptionTitles?: { meal?: string; shuttle?: string; afterParty?: string }  // 식사 · 대절버스 · 애프터파티 제목 — 비우면 기본
}

export default function RsvpModal({ onSubmit, isPreview = false, invitationId, rsvpMealOption = false, rsvpShuttleOption = false, rsvpAfterPartyOption = false, rsvpNotice, rsvpPhoneOption = false, rsvpSideDetail = false, rsvpSideDetailOptions, rsvpMessagePlaceholder, senderSide, rsvpOptionTitles, rsvpCaption, rsvpTitle, guide = 'bottom', inline = false }: RsvpModalProps) {
  const floatingButton = guide === 'date' && !inline
  // 오시는 길 다음 자리(inline)도 다른 섹션처럼 — 화면 가운데 오면 또렷해지고, 처음 보일 때 차례로 떠오름
  const inlineHL = useSectionHighlight('rsvp')
  const captionText = rsvpCaption === undefined ? DEFAULT_RSVP_CAPTION : rsvpCaption.trim()
  const titleText = rsvpTitle === undefined ? DEFAULT_RSVP_TITLE : rsvpTitle.trim()
  const ref = useRef<HTMLDivElement>(null)
  // 포인트 색 (고객이 고르지 않았으면 먹색)
  const P = useTheme().point || C_INK
  const PT = `color-mix(in srgb, ${P} 8%, #FFFFFF)`
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    side: (senderSide || null) as 'groom' | 'bride' | null,
    sideDetail: '' as '' | 'self' | 'father' | 'mother',
    attendance: null as 'yes' | 'no' | 'maybe' | null,
    mealAttendance: null as 'yes' | 'no' | null,
    shuttleBus: null as 'yes' | 'no' | null,
    afterParty: null as 'yes' | 'no' | null,
    guestCount: 1,
    message: '',
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const formRef = useRef<HTMLDivElement>(null)
  const [isVisible, setIsVisible] = useState(false)
  // 떠 있는 버튼을 누르면 — 그 자리에서 아래에서 올라오는 창 (X 로 닫기). 스크롤 위치는 그대로
  const [popupOpen, setPopupOpen] = useState(false)
  const closePopup = () => {
    setPopupOpen(false)
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }
  useEffect(() => {
    if (!popupOpen || isPreview) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [popupOpen, isPreview])
  // 떠 있는 버튼으로 연 창에서 이미 답했으면 — 맨 끝에서 창이 다시 올라오지 않음
  const [answeredInPopup, setAnsweredInPopup] = useState(false)
  // 답한 하객이 링크를 다시 열어도 — 이 휴대폰(브라우저)에 '답함'을 기억해 두고 버튼 · 창을 다시 띄우지 않음
  const answeredKey = invitationId ? `parents-rsvp-answered:${invitationId}` : null
  useEffect(() => {
    if (isPreview || !answeredKey) return
    let done = false
    try { done = localStorage.getItem(answeredKey) === '1' } catch {}
    if (done) { setIsSubmitted(true); setAnsweredInPopup(true) }
  }, [isPreview, answeredKey])
  // 같은 청첩장의 다른 참석 여부 자리(오시는 길 다음 버튼 · 맨 끝 창)와 답한 상태를 맞춤
  useEffect(() => {
    const done = (e: Event) => {
      setIsSubmitted(true)
      if ((e as CustomEvent<{ popup: boolean }>).detail?.popup) setAnsweredInPopup(true)
    }
    window.addEventListener('parents-rsvp-answered', done)
    return () => window.removeEventListener('parents-rsvp-answered', done)
  }, [])
  // 에디터 미리보기의 떠 있는 버튼은 미리보기 상자에서 따로 그려서 이벤트로 엶
  useEffect(() => {
    if (!isPreview) return
    const open = () => setPopupOpen(true)
    window.addEventListener('parents-rsvp-open', open)
    return () => window.removeEventListener('parents-rsvp-open', open)
  }, [isPreview])

  // 청첩장 맨 끝에 닿으면 참석 여부 시트가 아래에서 올라옴
  // 맨 끝 빈 공간을 시트 높이만큼 두고, 그 공간이 반 이상 보일 때 다 올라옴 → 다 올라와도 위 내용(마음 전하실 곳 · 맺음말)을 가리지 않음 (2026-12-20)
  const [sheetH, setSheetH] = useState(0)
  useEffect(() => {
    const el = formRef.current
    if (!el || isPreview) return
    const measure = () => setSheetH(Math.min(el.offsetHeight, window.innerHeight))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    window.addEventListener('resize', measure)
    return () => { ro.disconnect(); window.removeEventListener('resize', measure) }
  }, [isPreview])
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(isPreview ? entry.isIntersecting : entry.intersectionRatio >= 0.5)
      },
      { threshold: isPreview ? 0.1 : [0, 0.5, 1] }
    )

    if (ref.current) observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])

  // 아래 떠 있는 '참석 여부 남기기' 버튼 — 맨 끝까지 안 내려도 알 수 있게 (하객 화면만)
  // 예식 일정(달력) 또는 예식 장소가 또렷해질 때 나타나고, 맨 끝에서 원래 창이 올라오거나 이미 답했으면 사라짐
  const [pastIntro, setPastIntro] = useState(false)
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    if (isPreview || !floatingButton) return
    setMounted(true)
    const onScroll = () => {
      // 기준 섹션(달력 · 장소)이 화면 가운데로 들어와 또렷해질 때부터
      const d = document.querySelector('#preview-wedding > section') || document.getElementById('preview-wedding')
      setPastIntro(d ? d.getBoundingClientRect().top < window.innerHeight * 0.4 : window.scrollY > window.innerHeight * 1.2)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [isPreview, floatingButton])

  // 살짝 보이기 — '마음 전하실 곳'(없으면 공유)이 화면에 들어오면 창 윗부분(손잡이 + 제목)만 올라옴
  // 누르거나 위로 쓸어 올리면 활짝 열림, 맨 끝에서는 기존처럼 다 올라옴 (사용자 2안 · 2026-12-20)
  const [peek, setPeek] = useState(false)
  const [peekH, setPeekH] = useState(120)
  const headRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // 떠 있는 버튼 방식에선 살짝 보이기 없음 (버튼이 그 역할) — 맨 끝에서만 올라옴
    if (isPreview || guide !== 'bottom') return
    const onScroll = () => {
      const t = document.getElementById('preview-accounts') || document.getElementById('preview-share')
      setPeek(!!t && t.getBoundingClientRect().top < window.innerHeight * 0.8)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll) }
  }, [isPreview, guide])
  useEffect(() => {
    const h = headRef.current
    if (h) setPeekH(Math.round(h.offsetTop + h.offsetHeight + 20))
  }, [captionText, titleText])
  const peekTouchY = useRef<number | null>(null)

  // 풀스크린 모드 진입/해제
  const enterFullscreen = () => {
    setIsFullscreen(true)
    document.body.style.overflow = 'hidden'
  }

  const exitFullscreen = () => {
    setIsFullscreen(false)
    document.body.style.overflow = ''
    // 모든 input blur 처리
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
  }

  // cleanup on unmount
  useEffect(() => {
    return () => {
      document.body.style.overflow = ''
    }
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitError(null)

    // 이름 필수 체크
    if (!formData.name.trim()) {
      setSubmitError('이름을 입력해 주세요.')
      return
    }

    // 참석 여부 필수 체크
    if (!formData.attendance) {
      setSubmitError('참석 여부를 선택해 주세요.')
      return
    }

    // 커스텀 onSubmit이 있으면 사용
    if (onSubmit) {
      onSubmit({ ...formData, attendance: formData.attendance! })
      exitFullscreen()
      return
    }

    // invitationId가 없으면 미리보기 모드
    if (!invitationId) {
      alert('참석 의사가 전달되었습니다. 감사합니다!')
      exitFullscreen()
      return
    }

    // API 호출
    setIsSubmitting(true)
    try {
      // attendance 값 변환 (yes -> attending, no -> not_attending, maybe -> pending)
      const attendanceMap = {
        yes: 'attending',
        no: 'not_attending',
        maybe: 'pending',
      } as const

      const response = await fetch('/api/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invitationId,
          guestName: formData.name.trim(),
          guestPhone: formData.phone.trim() || undefined,
          attendance: attendanceMap[formData.attendance!],
          guestCount: formData.attendance === 'yes' ? formData.guestCount : 0,
          message: formData.message.trim() || undefined,
          side: formData.side || undefined,
          sideDetail: formData.sideDetail || undefined,
          mealAttendance: formData.attendance === 'yes' ? formData.mealAttendance : undefined,
          shuttleBus: formData.attendance === 'yes' ? formData.shuttleBus : undefined,
          afterParty: formData.attendance === 'yes' ? formData.afterParty : undefined,
        }),
      })

      if (!response.ok) {
        const data: { error?: string } = await response.json()
        throw new Error(data.error || '제출에 실패했습니다.')
      }

      setIsSubmitted(true)
      if (popupOpen) setAnsweredInPopup(true)
      if (answeredKey) { try { localStorage.setItem(answeredKey, '1') } catch {} }
      window.dispatchEvent(new CustomEvent('parents-rsvp-answered', { detail: { popup: popupOpen } }))
      exitFullscreen()
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : '제출에 실패했습니다.')
    } finally {
      setIsSubmitting(false)
    }
  }

  // 성공 메시지 컨텐츠
  const successContent = (
    <div className="text-center py-8">
      <div
        className="w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center"
        style={{ backgroundColor: `color-mix(in srgb, ${P} 12%, #FFFFFF)` }}
      >
        <svg
          className="w-8 h-8"
          style={{ color: P }}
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
      <h3 className="mb-2" style={{ color: C_INK, fontFamily: C_KSERIF, fontSize: 20, fontWeight: 400 }}>감사합니다</h3>
      <p className="text-sm" style={{ color: C_SUB }}>
        참석 여부가 잘 전달되었습니다.
      </p>
      {formData.attendance === 'yes' && (
        <p className="text-sm mt-1" style={{ color: C_SUB }}>
          결혼식에서 뵙겠습니다.
        </p>
      )}
    </div>
  )

  // 폼 컨텐츠 (JSX 변수로 정의 - 함수 컴포넌트로 만들면 리렌더링 시 unmount됨)
  const formContent = isSubmitted ? successContent : (
    <form onSubmit={handleSubmit} className="space-y-5">
      {rsvpNotice && (
        <p className="text-xs text-center whitespace-pre-line leading-relaxed" style={{ color: C_SUB }}>
          {rsvpNotice}
        </p>
      )}
      {submitError && (
        <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm">
          {submitError}
        </div>
      )}
      <div>
        <label className="block text-[13px] mb-2 font-medium" style={{ color: C_INK }}>
          성함 <span className="text-red-500">*</span>
        </label>
        <input
          type="text"
          value={formData.name}
          onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
          placeholder="성함을 입력해주세요"
          className="w-full px-4 py-3 rounded-lg border text-[15px] outline-none transition-all"
          style={{ borderColor: C_BORDER, color: C_INK }}
          onFocus={(e) => {
            e.currentTarget.style.borderColor = P
            if (!isFullscreen && !popupOpen) enterFullscreen()
            const el = e.currentTarget
            setTimeout(() => {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }, 350)
          }}
          onBlur={(e) => { e.currentTarget.style.borderColor = C_BORDER }}
        />
      </div>

      {rsvpPhoneOption && (
      <div>
        <label className="block text-[13px] mb-2 font-medium" style={{ color: C_INK }}>
          연락처 뒷자리
        </label>
        <input
          type="text"
          inputMode="numeric"
          maxLength={4}
          value={formData.phone}
          onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value.replace(/\D/g, '').slice(0, 4) }))}
          placeholder="뒷자리 4자리"
          className="w-full px-4 py-3 rounded-lg border text-[15px] outline-none transition-all"
          style={{ borderColor: C_BORDER, color: C_INK }}
          onFocus={(e) => {
            e.currentTarget.style.borderColor = P
            if (!isFullscreen && !popupOpen) enterFullscreen()
            const el = e.currentTarget
            setTimeout(() => {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }, 350)
          }}
          onBlur={(e) => { e.currentTarget.style.borderColor = C_BORDER }}
        />
      </div>
      )}

      {!senderSide && (
      <div>
        <label className="block text-[13px] mb-2 font-medium" style={{ color: C_INK }}>
          소속
        </label>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setFormData(prev => ({ ...prev, side: prev.side === 'groom' ? null : 'groom', sideDetail: '' }))}
            className="py-3 rounded-full border text-[15px] transition-all"
            style={{
              borderColor: formData.side === 'groom' ? P : C_BORDER,
              backgroundColor: formData.side === 'groom' ? PT : '#FFFFFF',
              color: formData.side === 'groom' ? P : '#666',
            }}
          >
            신랑측
          </button>
          <button
            type="button"
            onClick={() => setFormData(prev => ({ ...prev, side: prev.side === 'bride' ? null : 'bride', sideDetail: '' }))}
            className="py-3 rounded-full border text-[15px] transition-all"
            style={{
              borderColor: formData.side === 'bride' ? P : C_BORDER,
              backgroundColor: formData.side === 'bride' ? PT : '#FFFFFF',
              color: formData.side === 'bride' ? P : '#666',
            }}
          >
            신부측
          </button>
        </div>
      </div>
      )}

      {rsvpSideDetail && formData.side && (
      <div>
        <label className="block text-[13px] mb-2 font-medium" style={{ color: C_INK }}>
          초대 경로
        </label>
        <div className="flex gap-2 flex-wrap" style={{ wordBreak: 'keep-all' as const }}>
          {((formData.side === 'groom' && (rsvpSideDetailOptions?.groomSelf ?? true)) || (formData.side === 'bride' && (rsvpSideDetailOptions?.brideSelf ?? true))) && (
          <button
            type="button"
            onClick={() => setFormData(prev => ({ ...prev, sideDetail: 'self' }))}
            className="flex-1 py-3 rounded-full border text-[15px] transition-all"
            style={{
              borderColor: formData.sideDetail === 'self' ? P : C_BORDER,
              backgroundColor: formData.sideDetail === 'self' ? PT : '#FFFFFF',
              color: formData.sideDetail === 'self' ? P : '#666',
            }}
          >
            {formData.side === 'groom' ? '신랑' : '신부'}
          </button>
          )}
          {((formData.side === 'groom' && (rsvpSideDetailOptions?.groomFather ?? true)) || (formData.side === 'bride' && (rsvpSideDetailOptions?.brideFather ?? true))) && (
          <button
            type="button"
            onClick={() => setFormData(prev => ({ ...prev, sideDetail: 'father' }))}
            className="flex-1 py-3 rounded-full border text-[15px] transition-all"
            style={{
              borderColor: formData.sideDetail === 'father' ? P : C_BORDER,
              backgroundColor: formData.sideDetail === 'father' ? PT : '#FFFFFF',
              color: formData.sideDetail === 'father' ? P : '#666',
            }}
          >
            {formData.side === 'groom' ? '신랑' : '신부'} 아버지
          </button>
          )}
          {((formData.side === 'groom' && (rsvpSideDetailOptions?.groomMother ?? true)) || (formData.side === 'bride' && (rsvpSideDetailOptions?.brideMother ?? true))) && (
          <button
            type="button"
            onClick={() => setFormData(prev => ({ ...prev, sideDetail: 'mother' }))}
            className="flex-1 py-3 rounded-full border text-[15px] transition-all"
            style={{
              borderColor: formData.sideDetail === 'mother' ? P : C_BORDER,
              backgroundColor: formData.sideDetail === 'mother' ? PT : '#FFFFFF',
              color: formData.sideDetail === 'mother' ? P : '#666',
            }}
          >
            {formData.side === 'groom' ? '신랑' : '신부'} 어머니
          </button>
          )}
        </div>
      </div>
      )}

      <div>
        <label className="block text-[13px] mb-2 font-medium" style={{ color: C_INK }}>
          참석 여부
        </label>
        <div className="flex gap-2">
          {[
            { value: 'yes', label: '참석' },
            { value: 'no', label: '불참' },
            { value: 'maybe', label: '미정' },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setFormData(prev => ({ ...prev, attendance: option.value as 'yes' | 'no' | 'maybe' }))}
              className="flex-1 py-3 rounded-full border text-[15px] transition-all"
              style={{
                borderColor: formData.attendance === option.value ? P : C_BORDER,
                backgroundColor: formData.attendance === option.value ? PT : '#FFFFFF',
                color: formData.attendance === option.value ? P : '#666',
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {formData.attendance === 'yes' && (
        <div>
          <label className="block text-[13px] mb-2 font-medium" style={{ color: C_INK }}>
            참석 인원 (본인 포함)
          </label>
          {/* 인원 — 성함 칸과 같은 상자 안에 − 숫자 + (선 아이콘) */}
          <div
            className="w-full flex items-center justify-between rounded-lg border"
            style={{ height: 48, borderColor: C_BORDER, backgroundColor: '#FFFFFF' }}
          >
            <button
              type="button"
              aria-label="인원 줄이기"
              disabled={formData.guestCount <= 1}
              onClick={() => setFormData(prev => ({ ...prev, guestCount: Math.max(1, prev.guestCount - 1) }))}
              className="flex items-center justify-center"
              style={{ width: 52, height: 48, color: C_INK, opacity: formData.guestCount <= 1 ? 0.28 : 1, transition: 'opacity 0.2s ease' }}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            </button>
            <span style={{ textAlign: 'center', color: C_INK, fontFamily: C_SANS, fontSize: 15, fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>
              {formData.guestCount}명
            </span>
            <button
              type="button"
              aria-label="인원 늘리기"
              onClick={() => setFormData(prev => ({ ...prev, guestCount: prev.guestCount + 1 }))}
              className="flex items-center justify-center"
              style={{ width: 52, height: 48, color: C_INK }}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M8 3v10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            </button>
          </div>
        </div>
      )}

      {rsvpMealOption && formData.attendance === 'yes' && (
        <div>
          <label className="block text-[13px] mb-2 font-medium" style={{ color: C_INK }}>
            {rsvpOptionTitles?.meal?.trim() || '식사 여부'}
          </label>
          <div className="flex gap-2">
            {[
              { value: 'yes', label: '식사 예정' },
              { value: 'no', label: '식사 안 함' },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, mealAttendance: option.value as 'yes' | 'no' }))}
                className="flex-1 py-3 rounded-full border text-[15px] transition-all"
                style={{
                  borderColor: formData.mealAttendance === option.value ? P : C_BORDER,
                  backgroundColor: formData.mealAttendance === option.value ? PT : '#FFFFFF',
                  color: formData.mealAttendance === option.value ? P : '#666',
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {rsvpShuttleOption && formData.attendance === 'yes' && (
        <div>
          <label className="block text-[13px] mb-2 font-medium" style={{ color: C_INK }}>
            {rsvpOptionTitles?.shuttle?.trim() || '대절버스 이용 여부'}
          </label>
          <div className="flex gap-2">
            {[
              { value: 'yes', label: '이용 예정' },
              { value: 'no', label: '이용 안 함' },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, shuttleBus: option.value as 'yes' | 'no' }))}
                className="flex-1 py-3 rounded-full border text-[15px] transition-all"
                style={{
                  borderColor: formData.shuttleBus === option.value ? P : C_BORDER,
                  backgroundColor: formData.shuttleBus === option.value ? PT : '#FFFFFF',
                  color: formData.shuttleBus === option.value ? P : '#666',
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {rsvpAfterPartyOption && formData.attendance === 'yes' && (
        <div>
          <label className="block text-[13px] mb-2 font-medium" style={{ color: C_INK }}>
            {rsvpOptionTitles?.afterParty?.trim() || '애프터파티 참석 여부'}
          </label>
          <div className="flex gap-2">
            {[
              { value: 'yes', label: '참석' },
              { value: 'no', label: '불참' },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, afterParty: option.value as 'yes' | 'no' }))}
                className="flex-1 py-3 rounded-full border text-[15px] transition-all"
                style={{
                  borderColor: formData.afterParty === option.value ? P : C_BORDER,
                  backgroundColor: formData.afterParty === option.value ? PT : '#FFFFFF',
                  color: formData.afterParty === option.value ? P : '#666',
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <label className="block text-[13px] mb-2 font-medium" style={{ color: C_INK }}>
          축하 메시지 (선택)
        </label>
        <textarea
          value={formData.message}
          onChange={(e) => setFormData(prev => ({ ...prev, message: e.target.value }))}
          placeholder={rsvpMessagePlaceholder || "신랑신부에게 전할 메시지를 남겨주세요"}
          rows={3}
          className="w-full px-4 py-3 rounded-lg border text-[15px] outline-none transition-all resize-none"
          style={{ borderColor: C_BORDER, color: C_INK }}
          onFocus={(e) => {
            e.currentTarget.style.borderColor = P
            if (!isFullscreen && !popupOpen) enterFullscreen()
            // 키보드가 textarea 를 가리지 않도록 스크롤
            const el = e.currentTarget
            setTimeout(() => {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }, 350)
          }}
          onBlur={(e) => { e.currentTarget.style.borderColor = C_BORDER }}
        />
      </div>

      <button
        type="submit"
        disabled={isSubmitting || !formData.name.trim() || !formData.attendance}
        className="w-full transition-all disabled:opacity-50"
        style={{ ...cPill(true), flex: 'none' }}
      >
        {isSubmitting ? (
          <span className="flex items-center justify-center gap-2">
            <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
            전송 중...
          </span>
        ) : (
          '전달하기'
        )}
      </button>

    </form>
  )

  // 풀스크린 모달 컨텐츠
  const fullscreenModal = isFullscreen && typeof document !== 'undefined' ? createPortal(
    <div
      className="fixed left-0 right-0 top-0 z-[10000] flex flex-col"
      style={{
        backgroundColor: '#FFFFFF',
        // 본문 밖(body)에 그려지므로 포인트 색을 직접 지정
        ['--parents-point' as string]: P,
        ['--parents-on-point' as string]: onPointColor(P),
        height: '100dvh',
        maxHeight: '100dvh',
      }}
    >
      {/* 헤더 */}
      <div
        className="flex items-center justify-between px-4 py-3 border-b flex-shrink-0"
        style={{ borderColor: C_BORDER }}
      >
        <button
          type="button"
          onClick={exitFullscreen}
          className="text-sm px-3 py-1"
          style={{ color: C_INK }}
        >
          취소
        </button>
        <h3 style={{ fontFamily: C_KSERIF, fontSize: 17, fontWeight: 400, color: C_INK, margin: 0 }}>
          참석 여부 남기기
        </h3>
        <button
          type="button"
          onClick={handleSubmit}
          className="text-sm px-3 py-1 font-medium"
          style={{ color: C_INK }}
        >
          완료
        </button>
      </div>

      {/* 폼 - 키보드가 올라와도 스크롤 가능하도록 여유 패딩 추가 */}
      <div
        className="flex-1 overflow-y-auto overflow-x-hidden px-6 py-6"
        style={{
          paddingBottom: 'calc(env(safe-area-inset-bottom) + 280px)',
          WebkitOverflowScrolling: 'touch',
          scrollPaddingBottom: '320px',
        }}
      >
        {formContent}
      </div>
    </div>,
    document.body
  ) : null

  return (
    <>
      {/* 풀스크린 모달 (Portal로 body에 렌더링) */}
      {fullscreenModal}

      {/* 아래 떠 있는 버튼 — 반투명 흰 알약 (뒤 내용이 살짝 비침) */}
      {/* 본문(main)에 움직임 효과가 걸려 있어 fixed 가 본문 기준이 되므로 body 로 꺼냄 */}
      {!isPreview && floatingButton && mounted && (() => {
        const show = pastIntro && !isVisible && !peek && !isFullscreen && !isSubmitted
        return createPortal(
          <div style={{ position: 'fixed', left: 0, right: 0, bottom: 'calc(18px + env(safe-area-inset-bottom))', display: 'flex', justifyContent: 'center', zIndex: 90, pointerEvents: 'none' }}>
            <RsvpFloatingPill show={show && !popupOpen} onClick={() => setPopupOpen(true)} point={P} />
          </div>,
          document.body,
        )
      })()}

      {/* 떠 있는 버튼으로 연 창 — 어두운 배경 + 아래에서 올라오는 시트, 오른쪽 위 X */}
      {popupOpen && (() => {
        const target = isPreview ? document.getElementById('parents-preview-overlay') : document.body
        if (!target) return null
        return createPortal(
          <div style={{ position: isPreview ? 'absolute' : 'fixed', inset: 0, zIndex: 10001, pointerEvents: 'auto', ['--parents-point' as string]: P, ['--parents-on-point' as string]: onPointColor(P) }}>
            <style>{`@keyframes rsvpPopFade { from { opacity: 0 } to { opacity: 1 } } @keyframes rsvpPopUp { from { transform: translateY(100%) } to { transform: none } }`}</style>
            <div onClick={closePopup} style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(20,18,16,0.38)', animation: 'rsvpPopFade .25s ease both' }} />
            <div
              role="dialog"
              aria-modal="true"
              aria-label="참석 여부"
              style={{
                ...C_WHITE_ISLAND,
                position: 'absolute', left: 0, right: 0, bottom: 0, maxWidth: 390, margin: '0 auto',
                maxHeight: isPreview ? '88%' : '88dvh', overflowY: 'auto', overscrollBehavior: 'contain',
                backgroundColor: C_BG, borderRadius: '24px 24px 0 0',
                padding: '14px 28px calc(32px + env(safe-area-inset-bottom))', fontFamily: C_SANS,
                boxShadow: '0 -10px 30px rgba(31,29,26,0.10)',
                animation: 'rsvpPopUp .42s cubic-bezier(0.22, 1, 0.36, 1) both',
              }}
            >
              <div style={{ width: 40, height: 4, borderRadius: 999, backgroundColor: 'rgba(31,29,26,0.14)', margin: '0 auto 26px' }} />
              <button
                type="button"
                aria-label="닫기"
                onClick={closePopup}
                style={{ position: 'absolute', top: 12, right: 14, width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', color: C_INK, cursor: 'pointer' }}
              >
                <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
              </button>
              {!isSubmitted && (captionText || titleText) && (
                <div style={{ textAlign: 'center', marginBottom: 26 }}>
                  {captionText && <p style={cCaption}>{captionText}</p>}
                  {titleText && <h3 style={{ ...cTitle(21, 10), whiteSpace: 'pre-line' }}>{titleText}</h3>}
                </div>
              )}
              {formContent}
            </div>
          </div>,
          target,
        )
      })()}

      {/* 예식 장소 다음 버튼 (venue 방식) — 문구 + 버튼, 누르면 그 자리에서 창이 올라옴 */}
      {inline ? (
        <section
          ref={inlineHL.ref as React.RefObject<HTMLElement>}
          style={{ textAlign: 'center', padding: '72px 28px 80px', fontFamily: C_SANS, ...cDim(inlineHL.isActive) }}
        >
          {captionText && <p style={{ ...cCaption, ...cStagger(inlineHL.hasAppeared, 0) }}>{captionText}</p>}
          {titleText && <h3 style={{ ...cTitle(21, 10), whiteSpace: 'pre-line', ...cStagger(inlineHL.hasAppeared, 0.15) }}>{titleText}</h3>}
          {isSubmitted ? (
            // 답한 뒤엔 버튼 없이 감사 문구만 (다시 눌러 답이 두 번 저장되지 않게)
            <p style={{ marginTop: 28, marginBottom: 0, fontSize: 15, lineHeight: 1.6, color: C_SUB, ...cStagger(inlineHL.hasAppeared, 0.3) }}>참석 여부를 남겨 주셔서 감사합니다.</p>
          ) : (
            <div style={{ display: 'flex', marginTop: 28, ...cStagger(inlineHL.hasAppeared, 0.3) }}>
              <button type="button" onClick={() => setPopupOpen(true)} style={cPill(true)}>
                참석 여부 남기기
              </button>
            </div>
          )}
        </section>
      ) : (<>
      {/* 기본 바텀시트 — 맨 끝에서 올라옴 */}
      {/* 이미 떠 있는 버튼 · 장소 다음 버튼으로 답했으면 창이 안 올라오므로 빈 공간도 두지 않음 */}
      <div ref={ref} className="min-h-[50vh]" style={{ backgroundColor: 'transparent', minHeight: answeredInPopup ? 0 : !isPreview && sheetH ? sheetH : undefined }}>
        <div
          ref={formRef}
          className={`${isPreview ? 'absolute' : 'fixed'} left-0 right-0 bottom-0 transition-all duration-500 ease-out`}
          style={{
            transform: isFullscreen ? 'translateY(100%)'
              : isVisible && !answeredInPopup ? 'translateY(0)'
              : peek && !isSubmitted ? `translateY(calc(100% - ${peekH}px - env(safe-area-inset-bottom)))`
              : 'translateY(100%)',
            maxWidth: '390px',
            margin: '0 auto',
            zIndex: 100,
          }}
        >
          <div
            style={{
              ...C_WHITE_ISLAND,
              position: 'relative',
              backgroundColor: C_BG,
              borderRadius: '24px 24px 0 0',
              padding: '14px 28px 40px',
              boxShadow: '0 -1px 0 rgba(31,29,26,0.08), 0 -10px 30px rgba(31,29,26,0.06)',
              fontFamily: C_SANS,
            }}
          >
            <div style={{ width: 40, height: 4, borderRadius: 999, backgroundColor: 'rgba(31,29,26,0.14)', margin: '0 auto 26px' }} />
            {/* 살짝 보이는 동안: 보이는 윗부분 전체가 '활짝 열기' 버튼 (누르기 · 위로 쓸어 올리기) */}
            {peek && !isVisible && !isFullscreen && !isSubmitted && (
              <button
                type="button"
                aria-label="참석 여부 남기기"
                onClick={enterFullscreen}
                onTouchStart={(e) => { peekTouchY.current = e.touches[0].clientY }}
                onTouchMove={(e) => {
                  if (peekTouchY.current != null && peekTouchY.current - e.touches[0].clientY > 24) { peekTouchY.current = null; enterFullscreen() }
                }}
                onTouchEnd={() => { peekTouchY.current = null }}
                style={{ position: 'absolute', left: 0, right: 0, top: 0, height: peekH, background: 'transparent', border: 'none', padding: 0, cursor: 'pointer', zIndex: 2 }}
              />
            )}
            {!isSubmitted && (captionText || titleText) && (
              <div ref={headRef} style={{ textAlign: 'center', marginBottom: 26 }}>
                {captionText && <p style={cCaption}>{captionText}</p>}
                {titleText && <h3 style={{ ...cTitle(21, 10), whiteSpace: 'pre-line' }}>{titleText}</h3>}
              </div>
            )}
            {formContent}
          </div>
        </div>
      </div>
      </>)}
    </>
  )
}

/** 아래 떠 있는 '참석 여부 남기기' 알약 — 하객 화면 · 에디터 미리보기 같이 씀 */
export function RsvpFloatingPill({ show, onClick, point }: { show: boolean; onClick: () => void; point: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      tabIndex={show ? 0 : -1}
      aria-hidden={!show}
      style={{
        pointerEvents: show ? 'auto' : 'none',
        display: 'inline-flex', alignItems: 'center', gap: 8, height: 46, padding: '0 20px 0 16px', borderRadius: 999,
        background: 'rgba(255,255,255,0.84)', backdropFilter: 'blur(16px) saturate(160%)', WebkitBackdropFilter: 'blur(16px) saturate(160%)',
        border: '1px solid rgba(31,29,26,0.08)', boxShadow: '0 1px 2px rgba(31,29,26,0.06), 0 8px 24px rgba(31,29,26,0.12)',
        fontFamily: C_SANS, fontSize: 14.5, fontWeight: 600, letterSpacing: '-0.01em', color: C_INK,
        opacity: show ? 1 : 0, transform: show ? 'translateY(0)' : 'translateY(14px)',
        transition: 'opacity 0.35s ease, transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke={point} strokeWidth="1.8" /><path d="M8 12.2l2.7 2.7L16.2 9.4" fill="none" stroke={point} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg>
      참석 여부 남기기
    </button>
  )
}
