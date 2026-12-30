'use client'
import { useState, useEffect } from 'react'
import { DollarSign } from 'lucide-react'
import BottomSheet from './BottomSheet'
import { GeunnalEvent } from '@/types/geunnal'
import { geunnalFetch, SessionExpiredError } from '@/lib/geunnalFetch'

interface CostEditModalProps {
  open: boolean
  onClose: () => void
  event: GeunnalEvent | null
  guestCount: number
  token: string
  pageId: string
  onSave: () => void
  onSessionExpired?: () => void
}

export default function CostEditModal({
  open,
  onClose,
  event,
  guestCount,
  token,
  pageId,
  onSave,
  onSessionExpired,
}: CostEditModalProps) {
  const [totalCost, setTotalCost] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (event) {
      setTotalCost(event.total_cost ? String(event.total_cost) : '')
    }
  }, [event])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!event) return

    const costValue = totalCost.trim() === '' ? null : parseInt(totalCost.replace(/,/g, ''))

    if (costValue !== null && (isNaN(costValue) || costValue < 0)) {
      alert('올바른 금액을 입력해주세요.')
      return
    }

    setLoading(true)

    try {
      const response = await geunnalFetch(`/api/geunnal/events/${event.id}`, {
        method: 'PUT',
        token, pageId,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          total_cost: costValue,
        }),
      }, onSessionExpired)

      if (!response.ok) {
        throw new Error('비용 저장에 실패했습니다.')
      }

      onSave()
      onClose()
    } catch (error) {
      if (error instanceof SessionExpiredError) return
      console.error('Cost save error:', error)
      alert(error instanceof Error ? error.message : '비용 저장 중 오류가 발생했습니다.')
    } finally {
      setLoading(false)
    }
  }

  const formatCurrency = (value: string) => {
    const number = parseInt(value.replace(/,/g, ''))
    if (isNaN(number)) return ''
    return number.toLocaleString('ko-KR')
  }

  const handleCostChange = (value: string) => {
    const cleaned = value.replace(/[^\d]/g, '')
    setTotalCost(cleaned)
  }

  const perPersonCost = totalCost.trim() === '' || guestCount === 0
    ? 0
    : Math.round(parseInt(totalCost.replace(/,/g, '')) / guestCount)

  return (
    <BottomSheet open={open} onClose={onClose} title="비용 입력">
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Event Info */}
        {event && (
          <div className="p-4 bg-[#FAFAFA] border border-[#E6E6E8]">
            <h4 className="font-semibold text-[#111111] mb-1">{event.name}</h4>
            <p className="text-sm text-[#3D3D40]">
              예상 인원: {guestCount}명
            </p>
          </div>
        )}

        {/* Total Cost Input */}
        <div>
          <label className="block text-sm font-medium text-[#111111] mb-2">
            총 비용
          </label>
          <div className="relative">
            <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#8A8A90]" />
            <input
              type="text"
              value={formatCurrency(totalCost)}
              onChange={(e) => handleCostChange(e.target.value)}
              placeholder="0"
              className="w-full pl-10 pr-12 py-3 bg-white border border-[#E6E6E8] text-[#111111] placeholder:text-[#BEBEC4] focus:outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#111111]/20 text-right"
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[#3D3D40] text-sm">
              원
            </span>
          </div>
        </div>

        {/* Per Person Calculation */}
        {totalCost.trim() !== '' && guestCount > 0 && (
          <div className="p-4 bg-[#F3F3F4] border border-[#111111]/20">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#3D3D40]">1인당 비용</span>
              <span className="text-lg font-semibold text-[#111111]">
                {perPersonCost.toLocaleString('ko-KR')}원
              </span>
            </div>
          </div>
        )}

        {/* Note */}
        <div className="space-y-1.5">
          <p className="text-xs text-[#8A8A90]">
            비용을 입력하면 모임 상태가 완료로 변경됩니다.
          </p>
          <p className="text-xs text-[#8A8A90]">
            비용을 비워두면 미입력 상태로 저장됩니다.
          </p>
        </div>

        {/* Buttons */}
        <div className="flex gap-3 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-3 bg-[#FAFAFA] text-[#3D3D40] font-medium hover:bg-[#F3F3F4] transition-colors"
          >
            취소
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex-1 px-4 py-3 bg-[#111111] text-white font-medium hover:bg-[#111111] transition-colors disabled:opacity-50"
          >
            {loading ? '저장 중...' : '저장'}
          </button>
        </div>
      </form>
    </BottomSheet>
  )
}
