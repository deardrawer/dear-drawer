'use client'
// 하객 사진 공유 팝업 — 기존 감사장(ALBUM) 팝업 그대로, 모든 디자인 공용
// 하객 화면: 감사장을 끝까지 본 뒤 한 번 뜸 (닫으면 그 방문 동안은 다시 안 뜨고 오른쪽 아래 작은 버튼만)
// 에디터 미리보기: contained — 미리보기 휴대폰 화면 안에만 뜸
import { motion } from 'framer-motion'

export const PHOTO_SHARE_MESSAGE = '여러분의 눈에 담긴 저희의 결혼식도\n함께 추억하고 싶습니다.\n사진을 나누어 주시면 감사히 간직하겠습니다.'
/** 팝업 문구 글자 수 — 줄바꿈은 세지 않음 */
export const PHOTO_SHARE_LIMIT = { recommend: 60, max: 100 }
export const PHOTO_SHARE_BUTTON = '사진 공유하기'

const Icon = ({ color, size }: { color: string; size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
    <circle cx="12" cy="13" r="3.5" />
  </svg>
)

export default function PhotoSharePopup({ href, accent, fontFamily, message, onClose, contained = false }: {
  href: string
  message?: string   // 고객이 쓴 팝업 문구 (비면 기본 문구)
  accent: string
  fontFamily?: string
  onClose: () => void
  contained?: boolean
}) {
  return (
    <motion.div
      className={`${contained ? 'absolute' : 'fixed'} inset-0 flex items-center justify-center`}
      style={{ zIndex: contained ? 60 : 10001 }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
    >
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        className="relative mx-6 w-full max-w-[320px] bg-white rounded-2xl shadow-2xl overflow-hidden"
        initial={{ opacity: 0, y: 40, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, delay: 0.1, ease: 'easeOut' }}
      >
        <button onClick={onClose} aria-label="닫기" className="absolute top-3 right-3 w-7 h-7 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors z-10">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#666" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
        </button>
        <div className="pt-8 pb-4 flex justify-center">
          <Icon color={accent} size={30} />
        </div>
        <div className="px-6 pb-6 text-center">
          <p className="text-sm leading-relaxed whitespace-pre-line mb-6" style={{ color: '#4A4A4A', fontFamily, wordBreak: 'keep-all' }}>{message?.trim() || PHOTO_SHARE_MESSAGE}</p>
          <a href={href || undefined} onClick={(e) => { if (!href) e.preventDefault() }} className="block w-full py-3.5 rounded-xl text-white text-sm font-medium transition-opacity hover:opacity-90" style={{ background: accent }}>
            {PHOTO_SHARE_BUTTON}
          </a>
          <button onClick={onClose} className="mt-3 text-xs text-gray-400 hover:text-gray-500 transition-colors">닫기</button>
        </div>
      </motion.div>
    </motion.div>
  )
}

/** 오른쪽 아래 작은 버튼 — 처음부터 떠 있음 (기존 ALBUM '사진 공유하러 가기' 버튼과 같은 모양). contained = 에디터 미리보기 안 */
export function PhotoShareButton({ href, accent, contained = false }: { href: string; accent: string; contained?: boolean }) {
  return (
    <motion.a
      href={href || undefined}
      onClick={(e) => { if (!href) e.preventDefault() }}
      className={`${contained ? 'absolute' : 'fixed'} right-4 bottom-6 flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-medium text-white`}
      style={{ zIndex: contained ? 55 : 10000, background: accent, boxShadow: '0 2px 12px rgba(0,0,0,0.18)' }}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
    >
      <Icon color="currentColor" size={16} />
      사진 보내기
    </motion.a>
  )
}

/** 디자인마다 팝업 버튼 색 · 글꼴 — ALBUM 은 고른 포인트 컬러, 나머지는 디어드로어 기본색 */
export function photoShareLook(design: string, state: Record<string, unknown>) {
  const hex = String(state.accentColor)
  const ok = design === 'album' && /^#[0-9a-f]{6}$/i.test(hex)
  const bright = ok && [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).reduce((n, v, i) => n + v * [0.299, 0.587, 0.114][i], 0) > 200
  const accent = ok && !bright ? hex : '#3D3530'   // 화이트처럼 밝은 색은 흰 글자가 안 보여 차콜
  return { accent, fontId: (state.font || state.fontStyle) as string | undefined }
}
