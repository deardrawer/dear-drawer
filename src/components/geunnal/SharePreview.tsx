'use client'
// 모임 추가 · 수정 창의 하객 초대장 미리보기 — 저장 전 값(테마 컬러 · 인사말 · 모임명 · 날짜 · 장소)을 바로 보여줌
// 모양은 하객 초대장 첫 화면(share-invite.css)과 같고, 크기만 줄임(.si-mini)
import type { CardTheme } from '@/lib/geunnalShareTheme'
import '@/app/g/[slug]/share/[eventId]/share-invite.css'

const DOW = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']

function timeText(t: string) {
  const [h, m] = t.split(':').map(Number)
  if (Number.isNaN(h)) return ''
  const hour = h > 12 ? h - 12 : h === 0 ? 12 : h
  return `${h < 12 ? '오전' : '오후'} ${hour}시${m ? ` ${m}분` : ''}`
}

export default function SharePreview({ theme, groomName, brideName, greeting, eventName, date, time, place, address }: {
  theme: CardTheme
  groomName: string
  brideName: string
  greeting: string
  eventName: string
  date: string // 'YYYY-MM-DD' (미정이면 '')
  time: string
  place: string
  address: string
}) {
  const ymd = /^(\d{4})-(\d{2})-(\d{2})/.exec(date)
  const vars = {
    '--si-bg': theme.value, '--si-ink': theme.ink, '--si-ink-sm': theme.inkSmall,
    '--si-card': theme.card, '--si-card-ink': theme.cardInk, '--si-card-sub': theme.cardSub,
    '--si-accent': theme.accent, '--si-on': theme.onAccent, '--si-btn-ink': theme.btnInk,
  } as React.CSSProperties
  return (
    <div className="si si-mini" style={vars} aria-hidden="true">
      <section className="si-band">
        <header className="si-head">
          <p className="si-names">{groomName} & {brideName}</p>
          <p className="si-wed">결혼합니다</p>
          <p className="si-greet">{greeting}</p>
        </header>
        <div className="si-card">
          <p className="si-title">{eventName || '모임 이름'}</p>
          {ymd && (
            <div className="si-when">
              <span className="si-date si-serif">{`${ymd[2]}.${ymd[3]}`}</span>
              <span className="si-meta">
                <b>{`${ymd[1]} · ${DOW[new Date(Date.UTC(+ymd[1], +ymd[2] - 1, +ymd[3])).getUTCDay()]}`}</b>
                {time && timeText(time)}
              </span>
            </div>
          )}
          {place && (
            <div className="si-place">
              <p className="si-place-name">{place}</p>
              {address && <div className="si-addr"><p>{address}</p></div>}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
