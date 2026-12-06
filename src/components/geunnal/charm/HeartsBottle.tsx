'use client'
import { useMemo, useRef, useState } from 'react'
import CharmBottle from './CharmBottle'
import CharmIcon from './CharmIcon'
import type { CharmType } from './charms'

export interface HeartItem {
  id: string
  type: CharmType
  /** 보낸 사람 (익명이면 '익명') */
  name: string
  message: string | null
  photoUrl?: string | null
}

// 오로라빛 파스텔 바탕 — 가운데는 맑게, 가장자리에 분홍 · 라벤더 · 하늘 · 살구 (하객 '마음이 담겼어요' 화면도 같이 씀)
export const AURORA = [
  'radial-gradient(55% 40% at 12% 18%, rgba(255,205,230,0.95) 0%, rgba(255,205,230,0) 70%)',
  'radial-gradient(50% 38% at 92% 12%, rgba(205,222,255,0.95) 0%, rgba(205,222,255,0) 70%)',
  'radial-gradient(60% 42% at 88% 88%, rgba(255,222,205,0.9) 0%, rgba(255,222,205,0) 70%)',
  'radial-gradient(60% 48% at 8% 92%, rgba(224,210,255,0.95) 0%, rgba(224,210,255,0) 70%)',
  'radial-gradient(45% 35% at 50% 52%, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0) 70%)',
  '#FBFAFE',
].join(',')
const IRIS_TEXT = 'linear-gradient(120deg, #F06BAA, #8B75D0 55%, #4E9BF0)'
// 메시지 손글씨 — 푸어스토리
const HAND = "'Poor Story', cursive"
// 긴 메시지는 글자를 조금 줄여 한 화면에 (하객 입력은 최대 150자 · 그래도 넘치면 카드 안에서 스크롤)
const handSize = (msg: string) => {
  const n = msg.length + msg.split('\n').length * 12 - 12
  return n > 110 ? { fontSize: 15, lineHeight: 1.6 } : n > 60 ? { fontSize: 16.5, lineHeight: 1.6 } : { fontSize: 18, lineHeight: 1.6 }
}

/**
 * 축하 한 병 — 전체 화면. 병을 쏟으면 위에서 내려다보며 받은 순서대로 줄 서고,
 * 참을 누르면 그 마음부터 카드로 넘겨 읽음.
 */
export default function HeartsBottle({ items, onClose }: { items: HeartItem[]; onClose: () => void }) {
  const indexOf = useMemo(() => new Map(items.map((x, i) => [x.id, i])), [items])
  const charms = useMemo(() => items.map(({ id, type }) => ({ id, type })), [items])
  const [round, setRound] = useState(0)
  const [pour, setPour] = useState(false)
  const [ready, setReady] = useState(false)
  const [openAt, setOpenAt] = useState<number | null>(null)
  const [cur, setCur] = useState(0)
  const deckRef = useRef<HTMLDivElement>(null)
  const go = (i: number) => {
    const el = deckRef.current, card = el?.children[i] as HTMLElement | undefined
    if (el && card) el.scrollTo({ left: card.offsetLeft - (el.clientWidth - card.clientWidth) / 2, behavior: 'smooth' })
  }

  return (
    <div className="fixed inset-0 z-[70] flex justify-center" style={{ background: AURORA }}>
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poor+Story&display=swap" />
      <div className="w-full max-w-[430px] h-dvh flex flex-col relative overflow-hidden">
        <div className="px-5 pt-12 text-center relative z-10">
          <button type="button" onClick={onClose} aria-label="닫기"
            className="absolute right-3 top-3 w-10 h-10 rounded-full flex items-center justify-center text-[22px] text-[#5A5270]"
            style={{ background: 'rgba(255,255,255,0.6)' }}>×</button>
          <p className="text-[13px] tracking-[0.18em] text-[#9B8CC4]">A BOTTLE OF HEARTS</p>
          <h2 className="mt-2 text-[24px] text-[#2A2240] leading-snug" style={{ fontFamily: 'Isamanru, sans-serif' }}>
            <span style={{ background: IRIS_TEXT, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>{items.length}개</span>의 마음이 담겼어요
          </h2>
        </div>

        <CharmBottle
          key={round}
          charms={charms}
          bg="transparent"
          padTop={16}
          padBottom={12}
          showTilt={false}
          pour={pour}
          arrange
          onArranged={() => setReady(true)}
          onPick={id => { if (ready && indexOf.has(id)) { const i = indexOf.get(id)!; setOpenAt(i); setCur(i) } }}
          className="flex-1 min-h-0"
        />

        <div className="px-6 pt-2 relative z-10" style={{ paddingBottom: 'max(2rem, env(safe-area-inset-bottom))' }}>
          {!pour ? (
            <button type="button" onClick={() => setPour(true)}
              className="w-full h-14 rounded-2xl text-[16px] font-semibold text-white"
              style={{ background: 'linear-gradient(135deg, #8B75D0, #B87AAB, #D4899A)', boxShadow: '0 10px 24px rgba(139,117,208,0.25)' }}>
              마음 쏟아 보기
            </button>
          ) : ready ? (
            <button type="button" onClick={() => { setOpenAt(null); setReady(false); setPour(false); setRound(r => r + 1) }}
              className="w-full h-14 rounded-2xl text-[16px] font-semibold"
              style={{ background: 'rgba(255,255,255,0.75)', color: '#2A2240', border: '1px solid rgba(255,255,255,0.9)', backdropFilter: 'blur(8px)' }}>
              다시 병에 담기
            </button>
          ) : (
            <div className="h-14" />
          )}
        </div>

        {/* 마음 카드 — 여러 장을 옆으로 넘겨 읽음 (누른 참의 카드부터) */}
        {openAt !== null && (
          <div className="absolute inset-0 z-20 flex flex-col justify-center" style={{ background: 'rgba(42,34,64,0.28)', backdropFilter: 'blur(6px)' }} onClick={() => setOpenAt(null)}>
            <div
              ref={el => {
                deckRef.current = el
                // 처음 열 때 누른 카드로 바로 이동
                if (el && el.dataset.at !== String(openAt)) {
                  el.dataset.at = String(openAt)
                  const card = el.children[openAt] as HTMLElement | undefined
                  if (card) el.scrollLeft = card.offsetLeft - (el.clientWidth - card.clientWidth) / 2
                }
              }}
              onScroll={e => {
                const el = e.currentTarget
                const mid = el.scrollLeft + el.clientWidth / 2
                let best = 0, d = Infinity
                Array.from(el.children).forEach((c, i) => { const h = c as HTMLElement; const m = Math.abs(h.offsetLeft + h.clientWidth / 2 - mid); if (m < d) { d = m; best = i } })
                if (best !== cur) setCur(best)
              }}
              className="flex gap-3 overflow-x-auto snap-x snap-mandatory py-6"
              style={{ scrollbarWidth: 'none', paddingInline: '11%' }}
              onClick={e => e.stopPropagation()}
            >
              {items.map((m, i) => (
                <div key={m.id} className="snap-center shrink-0 w-[78%] rounded-[24px] transition-transform duration-300"
                  style={{ background: '#FFFFFF', boxShadow: '0 18px 40px rgba(42,34,64,0.16)', transform: i === cur ? 'scale(1)' : 'scale(0.92)', opacity: i === cur ? 1 : 0.7 }}>
                  <div className="h-full min-h-[380px] max-h-[62dvh] px-6 pt-7 pb-6 flex flex-col">
                    <div className="w-16 h-16 shrink-0 rounded-[22px] flex items-center justify-center self-center" style={{ background: 'linear-gradient(140deg, #FFF1F7, #F1ECFF 50%, #EAF4FF)' }}>
                      <CharmIcon type={m.type} size={40} />
                    </div>
                    <div className="mt-5 flex-1 min-h-0 overflow-y-auto flex flex-col items-center">
                      {m.photoUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={m.photoUrl} alt="" className="mb-4 w-28 h-28 rounded-2xl object-cover" />
                      )}
                      {m.message
                        ? <p className="my-auto text-[#3A3350] whitespace-pre-line break-keep text-center" style={{ fontFamily: HAND, ...handSize(m.message) }}>{m.message}</p>
                        : <p className="my-auto text-[15px] text-[#B7AED0]">사진만 남겼어요</p>}
                    </div>
                    <div className="mt-5 pt-4 text-center shrink-0" style={{ borderTop: '1px solid #F0ECF6' }}>
                      <p className="text-[12px] tracking-[0.14em] text-[#B7AED0]">FROM</p>
                      <p className="mt-1 text-[15px] font-medium text-[#5A5270]">{m.name}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-center gap-5" onClick={e => e.stopPropagation()}>
              <button type="button" aria-label="이전 마음" disabled={cur === 0} onClick={() => go(cur - 1)}
                className="w-11 h-11 rounded-full flex items-center justify-center text-white text-[22px] disabled:opacity-30">‹</button>
              <span className="min-w-[64px] text-center text-[15px] font-medium text-white tabular-nums">{cur + 1} / {items.length}</span>
              <button type="button" aria-label="다음 마음" disabled={cur === items.length - 1} onClick={() => go(cur + 1)}
                className="w-11 h-11 rounded-full flex items-center justify-center text-white text-[22px] disabled:opacity-30">›</button>
            </div>
            <button type="button" onClick={() => setOpenAt(null)} className="mt-5 self-center h-11 px-6 rounded-full text-[15px] font-medium text-white" style={{ background: 'rgba(255,255,255,0.18)', border: '1px solid rgba(255,255,255,0.35)' }}>
              닫기
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
