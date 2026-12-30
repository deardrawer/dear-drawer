'use client'
import { useState, useMemo, useEffect } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import GeunnalCard from './Card'
import type { GeunnalEvent } from '@/types/geunnal'

interface MonthCalendarProps {
  events: GeunnalEvent[]
  onDateClick?: (dateStr: string) => void
  weddingDate?: string | null
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']
// 신랑측 · 신부측 · 공동 색 점 (Our Drawer 색)
const SIDE_DOT: Record<string, string> = { groom: '#B9DFF4', bride: '#EAC3F5', both: '#C5C4F5' }

function toDateStr(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function getTodayStr(): string {
  const d = new Date()
  return toDateStr(d.getFullYear(), d.getMonth(), d.getDate())
}

function getInitialMonth(events: GeunnalEvent[]): { year: number; month: number } {
  if (typeof window !== 'undefined') {
    const saved = sessionStorage.getItem('geunnal-calendar-month')
    if (saved) {
      try {
        const { year, month } = JSON.parse(saved) as { year: number; month: number }
        if (typeof year === 'number' && typeof month === 'number') return { year, month }
      } catch { /* ignore */ }
    }
  }
  const today = new Date()
  const todayStr = getTodayStr()
  const futureEvents = events
    .filter(e => e.date !== 'TBD' && e.date >= todayStr)
    .sort((a, b) => a.date.localeCompare(b.date))
  if (futureEvents.length > 0) {
    const d = new Date(futureEvents[0].date)
    return { year: d.getFullYear(), month: d.getMonth() }
  }
  return { year: today.getFullYear(), month: today.getMonth() }
}

export default function MonthCalendar({ events, onDateClick, weddingDate }: MonthCalendarProps) {
  const initial = useMemo(() => getInitialMonth(events), [events])
  const [year, setYear] = useState(initial.year)
  const [month, setMonth] = useState(initial.month)
  const todayStr = getTodayStr()
  const weddingDateStr = weddingDate?.split('T')[0] || null

  useEffect(() => {
    sessionStorage.setItem('geunnal-calendar-month', JSON.stringify({ year, month }))
  }, [year, month])

  const eventMap = useMemo(() => {
    const map: Record<string, GeunnalEvent[]> = {}
    for (const evt of events) {
      if (evt.date === 'TBD') continue
      const dateKey = evt.date.split('T')[0]
      if (!map[dateKey]) map[dateKey] = []
      map[dateKey].push(evt)
    }
    return map
  }, [events])

  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const cells: (number | null)[] = []
  for (let i = 0; i < firstDay; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(d)
  while (cells.length % 7 !== 0) cells.push(null)

  function prevMonth() {
    if (month === 0) { setYear(y => y - 1); setMonth(11) }
    else setMonth(m => m - 1)
  }

  function nextMonth() {
    if (month === 11) { setYear(y => y + 1); setMonth(0) }
    else setMonth(m => m + 1)
  }

  return (
    <GeunnalCard className="p-3">
      {/* Month navigation */}
      <div className="flex items-center justify-between mb-3">
        <button
          onClick={prevMonth}
          className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[#F3F3F4]/40 transition-colors"
        >
          <ChevronLeft size={18} strokeWidth={1.5} className="text-[#3D3D40]" />
        </button>
        <span className="text-[15px] font-semibold text-[#111111]">
          {year}년 {month + 1}월
        </span>
        <button
          onClick={nextMonth}
          className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[#F3F3F4]/40 transition-colors"
        >
          <ChevronRight size={18} strokeWidth={1.5} className="text-[#3D3D40]" />
        </button>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 mb-1">
        {WEEKDAYS.map((wd) => (
          <div
            key={wd}
            className="text-center text-[11px] font-medium py-1 text-[#8A8A90]"
          >
            {wd}
          </div>
        ))}
      </div>

      {/* Date grid */}
      <div className="grid grid-cols-7">
        {cells.map((day, idx) => {
          if (day === null) {
            return <div key={`empty-${idx}`} className="min-h-[66px]" />
          }

          const dateStr = toDateStr(year, month, day)
          const isToday = dateStr === todayStr
          const isWeddingDay = dateStr === weddingDateStr
          const dayEvents = eventMap[dateStr] || []

          return (
            <button
              key={dateStr}
              onClick={() => onDateClick?.(dateStr)}
              className={`
              min-h-[66px] flex flex-col items-start p-0.5
              transition-colors relative text-left
              ${isWeddingDay ? 'bg-[#F3F3F4]' : isToday ? 'bg-[#F3F3F4]' : 'hover:bg-[#FAFAFA]'}
              `}
            >
              {/* Day number + side icons */}
              <div className="flex items-center gap-0.5 ml-0.5 mb-0.5">
                {/* 주말도 평일과 같은 색 */}
                <span className={`text-[12px] leading-none text-[#111111] ${isWeddingDay || isToday ? 'font-semibold' : ''}`}>
                  {day}
                </span>
                {/* 모임 날: 신랑 · 신부 · 공동 색 점 */}
                {dayEvents.length > 0 && (
                  <div className="flex gap-[2px] flex-wrap">
                    {dayEvents.slice(0, 3).map(evt => (
                      <span key={evt.id} className="inline-block w-[7px] h-[7px] rounded-full" style={{ background: SIDE_DOT[evt.side] || SIDE_DOT.both }} />
                    ))}
                  </div>
                )}
              </div>

              {/* Wedding day label */}
              {isWeddingDay && (
                <span className="text-[8px] leading-[1.2] font-bold text-[#6A6A70] ml-0.5">OUR W DAY</span>
              )}

              {/* 모임 이름 (자르지 않고 줄바꿈) — 점심 · 지역 줄은 뺌 */}
              <div className="flex flex-col gap-[2px] w-full overflow-hidden mt-[3px] pl-[2px]">
                {dayEvents.slice(0, 2).map(evt => (
                  <span key={evt.id} className="text-[10px] leading-[1.25] font-medium tracking-[-0.01em] text-[#111111] break-keep">
                    {evt.name}
                  </span>
                ))}
                {dayEvents.length > 2 && (
                  <span className="text-[8px] text-[#8A8A90]">+{dayEvents.length - 2}</span>
                )}
              </div>
            </button>
          )
        })}
      </div>
    </GeunnalCard>
  )
}
