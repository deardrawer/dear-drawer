'use client'

import { useState, Suspense } from 'react'
import { useAuth } from '@/components/providers/AuthProvider'
import { useRouter, useSearchParams } from 'next/navigation'

function PaymentForm() {
  const { user, status } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const invitationId = searchParams.get('invitationId')
  const templateId = searchParams.get('templateId') || ''

  // 감사장 템플릿
  const isThankYou = templateId === 'narrative-thankyou'

  // 결제는 스마트스토어 상품 하나 (링크 모음 /links 와 같은 주소)
  const SMARTSTORE_URL = 'https://mkt.shopping.naver.com/link/6ab51c57eeb8b60d4188f0e7'

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [form, setForm] = useState({
    orderNumber: '',
    buyerName: '',
    buyerPhone: '',
  })
  // 청약철회 제한 안내 동의 — 워터마크 제거(디지털 상품 제공 시작) 전에 환불 기준을 확인 (청첩장만, 감사장은 기존 주문으로 추가 결제 없음)
  const [refundAgreed, setRefundAgreed] = useState(false)

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-500">로딩중...</p>
      </div>
    )
  }

  if (status === 'unauthenticated' || !user) {
    router.push('/login')
    return null
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!form.orderNumber || !form.buyerName || !form.buyerPhone) {
      alert('모든 필드를 입력해주세요.')
      return
    }
    if (!isThankYou && !refundAgreed) {
      alert('환불 기준을 확인하고 동의해 주세요.')
      return
    }

    setIsSubmitting(true)

    try {
      const res = await fetch('/api/payment/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: form.orderNumber,
          buyerName: form.buyerName,
          buyerPhone: form.buyerPhone,
          invitationId: invitationId || undefined,
        }),
      })

      if (res.ok) {
        setIsSubmitted(true)
      } else {
        const data = await res.json() as { error?: string }
        alert(data.error || '제출에 실패했습니다.')
      }
    } catch {
      alert('제출에 실패했습니다.')
    } finally {
      setIsSubmitting(false)
    }
  }

  // 결제 후속 화면 — 웜 화이트 · 차콜 · 뉴트럴 그레이. 카드 · 그림자 · 색 포인트 없이 글자와 여백으로
  //   차콜 #2B2A28 · 본문 회색 #5F5C57 · 보조 회색 #8C8983 · 선 #E4E1DC · 바탕 #FBFAF8
  const serif = 'var(--font-instrument-serif), "Instrument Serif", serif'
  // 본문 = Pretendard ((main) 레이아웃과 같음) — 자간만 살짝
  const sans: React.CSSProperties = { fontFamily: "'Pretendard Variable', Pretendard, -apple-system, sans-serif", letterSpacing: '-0.01em' }
  const field = 'w-full h-12 px-3.5 rounded-lg border border-[#DCD8D2] bg-white text-[15px] text-[#2B2A28] placeholder:text-[#B3AFA8] outline-none focus:border-[#2B2A28] transition-colors'
  const label = 'block mb-2 text-[14px] font-semibold text-[#2B2A28]'
  const help = 'mt-2 text-[13px] leading-relaxed text-[#8C8983]'

  if (isSubmitted) {
    return (
      <div className="min-h-screen bg-[#FBFAF8]" style={sans}>
        <div className="max-w-[480px] mx-auto px-5 pt-16 pb-24">
          <h1 style={{ fontFamily: serif }} className="text-[44px] leading-none tracking-[-0.025em] text-[#2B2A28]">Thank <i>you.</i></h1>
          <p className="mt-6 text-[17px] font-semibold text-[#2B2A28]">접수 완료</p>
          <p className="mt-2 text-[15px] leading-relaxed text-[#5F5C57]">
            결제 확인 후 승인해드리겠습니다.<br />
            승인 완료 시 청첩장이 활성화됩니다.
          </p>
          <button type="button" onClick={() => router.push('/my-invitations')} className="mt-10 w-full h-[52px] rounded-lg bg-[#2B2A28] text-white text-[15px] font-semibold">
            내 청첩장으로 돌아가기
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#FBFAF8]" style={sans}>
      <div className="max-w-[480px] mx-auto px-5 pt-14 pb-24">
        <h1 style={{ fontFamily: serif }} className="text-[44px] leading-none tracking-[-0.025em] text-[#2B2A28]">Remove <i>watermark.</i></h1>
        <p className="mt-3 text-[15px] font-semibold text-[#2B2A28]">워터마크 제거 요청</p>

        {isThankYou ? (
          <div className="mt-8 pt-6 border-t border-[#E4E1DC]">
            <p className="text-[14px] font-semibold text-[#2B2A28]">감사장 무료 제작 안내</p>
            <p className="mt-1.5 text-[14px] leading-relaxed text-[#5F5C57]">
              모바일 청첩장을 구매하신 분들께는 <b className="font-semibold text-[#2B2A28]">최대 3장</b>까지 감사장을 무료로 제작하실 수 있습니다.
            </p>
            <p className="mt-3 text-[14px] text-[#5F5C57]">기존에 구매하신 주문번호를 입력해주세요.</p>
          </div>
        ) : (
          <div className="mt-8 pt-6 border-t border-[#E4E1DC]">
            <p className="text-[14px] leading-relaxed text-[#5F5C57]">스마트스토어에서 결제를 마친 뒤 주문번호를 입력해 주세요.</p>
            <a
              href={SMARTSTORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 flex items-center justify-center w-full h-12 rounded-lg border border-[#2B2A28] bg-transparent text-[15px] font-semibold text-[#2B2A28] hover:bg-[#2B2A28]/[0.04] transition-colors"
            >
              스마트스토어에서 결제하기
            </a>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-8 pt-8 border-t border-[#E4E1DC] space-y-6">
          <div>
            <label htmlFor="orderNumber" className={label}>주문번호</label>
            <input
              id="orderNumber"
              className={field}
              inputMode="numeric"
              value={form.orderNumber}
              onChange={(e) => setForm({ ...form, orderNumber: e.target.value })}
              placeholder="예: 2026112812345678"
              required
            />
            <p className={help}>
              {isThankYou
                ? '모바일 청첩장 구매 시 안내된 주문번호를 입력하세요.'
                : '네이버 주문 상세에 나오는 주문번호(16자리)를 입력하세요.'}
            </p>
          </div>

          <div>
            <label htmlFor="buyerName" className={label}>구매자명</label>
            <input
              id="buyerName"
              className={field}
              value={form.buyerName}
              onChange={(e) => setForm({ ...form, buyerName: e.target.value })}
              placeholder="홍길동"
              required
            />
          </div>

          <div>
            <label htmlFor="buyerPhone" className={label}>연락처</label>
            <input
              id="buyerPhone"
              className={field}
              type="tel"
              inputMode="tel"
              value={form.buyerPhone}
              onChange={(e) => setForm({ ...form, buyerPhone: e.target.value })}
              placeholder="010-1234-5678"
              required
            />
          </div>

          {!isThankYou && (
            /* 환불 기준 — 핵심 제한과 필수 동의는 늘 보이게, 나머지 문장은 펼침 (문구는 상세페이지 · FAQ 와 같음) */
            <div className="pt-6 border-t border-[#E4E1DC]">
              <p className="text-[14px] font-semibold text-[#2B2A28]">환불 기준</p>
              <div className="mt-2 space-y-1.5 text-[14px] leading-relaxed text-[#5F5C57]">
                <p>결제일로부터 7일 이내, 워터마크 제거 전이라면 환불이 가능합니다.</p>
                <p className="text-[#2B2A28] font-medium">워터마크 제거 후에는 디지털 상품의 특성상 단순 변심에 의한 환불이 불가합니다.</p>
              </div>
              <details className="mt-2 group">
                <summary className="cursor-pointer list-none text-[13px] text-[#8C8983] [&::-webkit-details-marker]:hidden">
                  <span className="group-open:hidden">자세히 보기</span><span className="hidden group-open:inline">접기</span>
                </summary>
                <div className="mt-2 space-y-1.5 text-[13px] leading-relaxed text-[#8C8983]">
                  <p>청첩장을 충분히 확인하신 후 워터마크 제거를 요청해 주세요.</p>
                  <p>단, 상품의 하자 등 관계 법령에 따른 환불 사유가 있는 경우에는 해당 법령을 따릅니다.</p>
                </div>
              </details>
              <label className="mt-5 flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={refundAgreed}
                  onChange={(e) => setRefundAgreed(e.target.checked)}
                  className="mt-[3px] h-[18px] w-[18px] shrink-0 rounded accent-[#2B2A28]"
                  required
                />
                <span className="text-[14px] leading-relaxed text-[#2B2A28]">청첩장을 충분히 확인했고, 워터마크 제거 후에는 단순 변심에 의한 환불이 불가함에 동의합니다. <span className="whitespace-nowrap text-[#8C8983]">(필수)</span></span>
              </label>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || (!isThankYou && !refundAgreed)}
            className="w-full h-[52px] rounded-lg bg-[#2B2A28] text-white text-[15px] font-semibold transition-colors disabled:bg-[#E6E3DE] disabled:text-[#A8A49D] disabled:cursor-not-allowed"
          >
            {isSubmitting ? '요청 중...' : '워터마크 제거 요청하기'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default function PaymentSubmitPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-500">로딩중...</p>
      </div>
    }>
      <PaymentForm />
    </Suspense>
  )
}
