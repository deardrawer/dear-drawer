// 디자인 고르기 카드의 구조 그림 — 4종이 같은 그림체(가는 선 · 종이 색)로 구성만 보여 줌
import type { ThankYouDesignId } from '@/lib/thank-you/schema'

const LINE = '#9A918A'
const PAPER = '#FBF9F6'
const SHADE = '#E4DED6'

function Album() {
  // 폴라로이드가 차근차근 겹쳐 쌓임
  const card = (x: number, y: number, r: number) => (
    <g transform={`rotate(${r} ${x + 17} ${y + 21})`}>
      <rect x={x} y={y} width="34" height="42" rx="1.2" fill={PAPER} stroke={LINE} strokeWidth="1" />
      <rect x={x + 3} y={y + 3} width="28" height="29" fill={SHADE} />
    </g>
  )
  return <>{card(10, 8, -6)}{card(16, 20, 5)}{card(11, 32, -3)}</>
}

function Letter() {
  // 봉투에서 카드를 꺼냄
  return (
    <>
      <rect x="15" y="12" width="30" height="40" rx="1" fill={PAPER} stroke={LINE} strokeWidth="1" />
      <line x1="20" y1="20" x2="40" y2="20" stroke={SHADE} strokeWidth="2" />
      <line x1="20" y1="25" x2="34" y2="25" stroke={SHADE} strokeWidth="2" />
      <path d="M8 40 H52 V70 H8 Z" fill={SHADE} stroke={LINE} strokeWidth="1" />
      <path d="M8 40 L30 56 L52 40" fill="none" stroke={LINE} strokeWidth="1" />
      <path d="M30 7 V3 M27 6 L30 3 L33 6" fill="none" stroke={LINE} strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
    </>
  )
}

function Heart() {
  // 접힌 봉투가 펼쳐지며 하트가 됨 (접힌 선은 점선)
  return (
    <>
      <path d="M30 66 C22 58 8 48 8 33 C8 24 14 18 21 18 C25.5 18 28.5 20.5 30 24 C31.5 20.5 34.5 18 39 18 C46 18 52 24 52 33 C52 48 38 58 30 66 Z" fill={PAPER} stroke={LINE} strokeWidth="1" />
      <path d="M30 24 V66 M12 30 L30 46 L48 30" fill="none" stroke={LINE} strokeWidth=".8" strokeDasharray="2 1.6" />
    </>
  )
}

function Sleeve() {
  // 창이 뚫린 슬리브 아래로 편지지를 뽑음
  return (
    <>
      <rect x="14" y="30" width="32" height="44" rx="1" fill={PAPER} stroke={LINE} strokeWidth="1" />
      <line x1="20" y1="62" x2="40" y2="62" stroke={SHADE} strokeWidth="2" />
      <line x1="23" y1="67" x2="37" y2="67" stroke={SHADE} strokeWidth="2" />
      <rect x="10" y="6" width="40" height="50" rx="1" fill={SHADE} stroke={LINE} strokeWidth="1" />
      <rect x="22" y="15" width="16" height="20" fill={PAPER} stroke={LINE} strokeWidth=".8" />
      <line x1="21" y1="42" x2="39" y2="42" stroke={LINE} strokeWidth=".8" opacity=".6" />
    </>
  )
}

export default function DesignDiagram({ id }: { id: ThankYouDesignId }) {
  return (
    <svg viewBox="0 0 60 80" className="w-full h-full" aria-hidden="true">
      {id === 'album' && <Album />}
      {id === 'letter' && <Letter />}
      {id === 'heart' && <Heart />}
      {id === 'sleeve' && <Sleeve />}
    </svg>
  )
}
