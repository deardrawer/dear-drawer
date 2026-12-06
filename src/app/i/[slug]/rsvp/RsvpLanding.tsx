'use client'

import { useEffect, useRef, useState, type ComponentProps } from 'react'
import RsvpForm from '@/components/invitation/RsvpForm'
import CroppedImageDiv from '@/components/ui/CroppedImageDiv'

type FormProps = Omit<ComponentProps<typeof RsvpForm>, 'variant'>

/**
 * 별도 RSVP 링크 — 첫 화면은 웨딩 사진 + 초대 문구 + 예식 정보,
 * '참석 여부 전하기'를 누르면 흰 창이 아래에서 올라오며 설문이 보인다.
 */
export default function RsvpLanding({
  photo, photoCrop, groomName, brideName, dateText, timeText, venueText, dDayText, isPast, fontFamily, primaryColor,
  gcalUrl, mapUrl, inviteUrl, form,
}: {
  photo: string
  /** 에디터에서 맞춘 사진 위치 */
  photoCrop?: { scale?: number; positionX?: number; positionY?: number; cropX?: number; cropY?: number; cropWidth?: number; cropHeight?: number }
  groomName: string
  brideName: string
  dateText: string
  timeText: string
  venueText: string
  dDayText: string
  isPast: boolean
  fontFamily: string
  primaryColor: string
  gcalUrl: string
  mapUrl: string
  inviteUrl: string
  form: FormProps
}) {
  const [open, setOpen] = useState(false)
  // 보낸 뒤 — 고른 참석 여부 (완료 화면 아래 버튼을 다르게)
  const [sent, setSent] = useState<{ a: 'attending' | 'not_attending' | 'pending'; name: string } | null>(null)
  // 보낸 뒤 팝업 · 다시 보낼 때 양식을 새로 (key)
  const [doneOpen, setDoneOpen] = useState(false)
  const [formKey, setFormKey] = useState(0)
  // 색 · 글꼴은 청첩장 설정을 따르지 않고 고정 — 차콜 글자 · 회색빛 미색 바탕 · SUIT (THE PHONE 잠금화면 느낌)
  void primaryColor; void fontFamily
  const P = '#2A2826'
  const BODY = "'SUIT RSVP', 'Suit', 'Pretendard Variable', 'Pretendard', -apple-system, sans-serif"
  const SCRIPT = "var(--font-instrument-serif), 'Instrument Serif', serif"

  // [로컬 확인용] 종이 질감 세기 비교 — ?grain=0 · 1(아주 옅게) · 2(조금 더). 개발 서버에서만
  const paperRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || !paperRef.current) return
    const g = new URLSearchParams(window.location.search).get('grain')
    if (g) paperRef.current.style.opacity = ({ '0': '0', '1': '0.22', '2': '0.45' } as Record<string, string>)[g] ?? g
  }, [])

  // 창이 열려 있는 동안 뒤 화면은 스크롤되지 않게
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [open])

  // 예식 정보 — 아이콘 없이 청첩장처럼 두 줄 (날짜 · 시간 / 장소)
  const whenLine = [dateText, timeText].filter(Boolean).join(' ')
  const GRAY = '#6B645D'

  return (
    <main
      className="min-h-[100dvh] w-full flex justify-center"
      // 사진이 없으면 포인트 컬러를 옅게 깔아 허전하지 않게
      style={{ WebkitTextSizeAdjust: '100%', ['--rp' as string]: P, ['--rr' as string]: '6px', ['--rs' as string]: '16px', background: photo ? '#FFFFFF' : '#F1EFEB' }}
    >
      {/* 사진이 없을 때 — 옅은 종이 질감 (코드로 만든 결 · 사진 파일 없음) */}
      {!photo && <div aria-hidden="true" ref={paperRef} className="rsvp-paper pointer-events-none fixed inset-0" />}
      <div className="relative w-full max-w-[440px] text-[#2B2724]" style={{ fontFamily: BODY }}>
        {/* 웨딩 사진 — 아래로 갈수록 바탕색으로 스며듦 */}
        {photo ? (
          <div className="relative h-[52dvh] min-h-[360px] max-h-[520px] overflow-hidden">
            {photoCrop
              ? <CroppedImageDiv src={photo} crop={photoCrop} className="rsvp-photo-in absolute inset-0 w-full h-full" />
              // eslint-disable-next-line @next/next/no-img-element
              : <img src={photo} alt="" className="rsvp-photo-in absolute inset-0 w-full h-full object-cover" style={{ objectPosition: 'center 30%' }} />}
            <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0) 45%, rgba(255,255,255,0.75) 78%, #FFFFFF 100%)' }} />
          </div>
        ) : null}

        {/* 간격은 세 가지만 — 묶음 안 8 · 16px, 묶음 사이 40px */}
        <section className={`relative px-7 pb-12 text-center ${photo ? '-mt-8' : 'min-h-[100dvh] flex flex-col justify-center py-16'}`}>
          {/* 사진이 없을 때 — 위쪽 꽃으로 화면을 붙잡아 줌 */}
          {!photo && <div className="rsvp-in" style={{ ['--d' as string]: '0.1s' }}><Ornament color={P} className="mx-auto mb-8 w-[22px] h-[22px]" /></div>}

          {/* 처음 열 때 — 위에서부터 차례로 살짝 떠오름 (사진 → 문구 → 예식 정보 → 버튼) */}
          {/* 문구 */}
          <p style={{ fontFamily: SCRIPT, color: P, ['--d' as string]: photo ? '0.35s' : '0.3s' }} className={`rsvp-in rsvp-script ${photo ? 'text-[40px]' : 'text-[50px]'} leading-none italic tracking-[-0.01em]`}>
            {isPast ? 'Thank you' : 'Will you join us?'}
          </p>
          <p className="rsvp-in mt-5 text-[15px] leading-[1.7] text-[#4A443F] break-keep" style={{ ['--d' as string]: photo ? '0.5s' : '0.45s' }}>
            {isPast
              ? <>함께해 주셔서 감사합니다.<br />참석 여부 접수는 마감되었어요.</>
              : <>두 사람이 함께하는 첫날,<br />소중한 걸음을 기다립니다.</>}
          </p>

          {/* 문구와 예식 정보 사이 여백 — 아래 선과 버튼 사이(40px)와 같게 */}
          <div className="h-[34px]" />

          {/* 예식 정보 — 위아래 가는 선 사이에 */}
          <div className="rsvp-in border-y pt-7 pb-[26px]" style={{ borderColor: `color-mix(in srgb, ${P} 30%, #E3DDD6)`, ['--d' as string]: photo ? '0.68s' : '0.62s' }}>
            <h1 className="text-[18.5px] leading-[1.25] font-semibold break-keep">
              {groomName}
              <span className="rsvp-script mx-1.5 italic font-normal" style={{ fontFamily: SCRIPT, color: P }}>&amp;</span>
              {brideName}
            </h1>
            {(whenLine || venueText) && (
              <div className="mt-2 text-[14px] leading-[1.65] break-keep" style={{ color: GRAY }}>
                {whenLine && <p>{whenLine}</p>}
                {venueText && <p>{venueText}</p>}
              </div>
            )}
            {/* D-day — 예식 정보 맨 아래 */}
            {dDayText && !isPast && (
              <p className="mt-2.5 text-[13px] leading-none font-semibold tracking-[0.08em]" style={{ color: P }}>
                {dDayText === 'D-DAY' ? 'D-DAY' : `D − ${dDayText.slice(2)}`}
              </p>
            )}
          </div>

          {/* 회신 — 버튼 · 링크 */}
          <div className="rsvp-in mt-10" style={{ ['--d' as string]: photo ? '0.86s' : '0.8s' }}>
            {!isPast && (
              <button
                type="button"
                onClick={() => { if (sent) setFormKey(k => k + 1); setOpen(true) }}
                className={`w-full h-[50px] rounded-[var(--rr)] text-white text-[15.5px] font-semibold`}
                style={{ backgroundColor: P }}
              >
                {sent ? '회신 완료 · 다시 보내기' : '참석 여부 전하기'}
              </button>
            )}
            {/* 하단 메뉴 — 얇은 세로 구분선 */}
            <nav className="mt-4 flex justify-center items-center text-[13.5px]" style={{ color: GRAY }}>
              {[
                gcalUrl && <a key="cal" href={gcalUrl} target="_blank" rel="noreferrer" className="hover:text-[#2B2724]">캘린더</a>,
                mapUrl && <a key="map" href={mapUrl} target="_blank" rel="noreferrer" className="hover:text-[#2B2724]">오시는 길</a>,
                <a key="inv" href={inviteUrl} className="hover:text-[#2B2724]">청첩장 보기</a>,
              ].filter(Boolean).map((el, i) => (
                <span key={i} className="flex items-center">
                  {i > 0 && <span aria-hidden="true" className="mx-3.5 h-3 w-px bg-[#D9D3CC]" />}
                  {el}
                </span>
              ))}
            </nav>
          </div>
          <p className="mt-10 text-[11px] tracking-[0.08em] text-[#C4BDB5]">dear drawer</p>
        </section>

        {/* 설문 — 흰 창이 아래에서 올라옴 */}
        <div
          className={`fixed inset-0 z-40 transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
          style={{ background: 'rgba(30,24,20,0.32)', backdropFilter: 'blur(2px)' }}
          onClick={() => setOpen(false)}
          aria-hidden={!open}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="참석 여부 전하기"
          className="fixed left-1/2 bottom-0 z-50 w-full max-w-[440px] bg-white rounded-t-[var(--rs)] transition-transform duration-[380ms] ease-[cubic-bezier(0.2,0.8,0.2,1)]"
          style={{ transform: `translate(-50%, ${open ? '0' : '105%'})`, maxHeight: '92dvh', visibility: open ? 'visible' : 'hidden', transitionProperty: 'transform, visibility', fontFamily: BODY }}
        >
          <div className="relative pt-3 pb-1">
            <div className="mx-auto h-1 w-10 rounded-full bg-[#E3DED8]" />
            <button type="button" onClick={() => setOpen(false)} aria-label="닫기" className="absolute right-4 top-3 w-8 h-8 rounded-full flex items-center justify-center text-[#8A837B] hover:bg-[#F4F1ED]">
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
          <div className="overflow-y-auto px-6 pt-5 pb-[calc(28px+env(safe-area-inset-bottom))]" style={{ maxHeight: 'calc(92dvh - 24px)' }}>
            <div className="text-center mb-7">
              <h2 className="text-[20px] font-medium">함께해 주실 수 있나요?</h2>
              {/* 신랑신부가 쓴 안내 문구가 있으면 그것 (양식 안에서 한 번 더 보이지 않게 아래 양식엔 넘기지 않음) */}
              <p className="mt-1.5 text-[13.5px] leading-[1.6] text-[#6B645D] break-keep whitespace-pre-line">{form.notice?.trim() || '참석 여부를 알려주시면 예식 준비에 큰 도움이 됩니다.'}</p>
            </div>
            {/* 보내면 — 창을 내리고 가운데 팝업으로 */}
            <RsvpForm key={formKey} variant="page" {...form} notice={undefined} primaryColor={P} onSuccess={(a, name) => { setSent({ a, name }); setOpen(false); setDoneOpen(true) }} />
          </div>
        </div>

        {/* 보낸 뒤 팝업 — 꽃 · 한마디 · 버튼 (참석이면 캘린더에 담기) */}
        {doneOpen && sent && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center px-7 rsvp-fade" style={{ background: 'rgba(30,24,20,0.4)' }} onClick={() => setDoneOpen(false)}>
            <div role="dialog" aria-modal="true" aria-label="회신 완료" className="rsvp-pop relative w-full max-w-[340px] bg-white rounded-[var(--rs)] px-6 pt-9 pb-6 text-center" style={{ fontFamily: BODY }} onClick={e => e.stopPropagation()}>
              <button type="button" onClick={() => setDoneOpen(false)} aria-label="닫기" className="absolute right-3 top-3 w-8 h-8 rounded-full flex items-center justify-center text-[#8A837B] hover:bg-[#F4F1ED]">
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
              <Ornament color={P} className="mx-auto w-[22px] h-[22px]" />
              <p className="mt-5 text-[34px] leading-none italic" style={{ fontFamily: SCRIPT, color: P }}>{sent.a === 'attending' ? 'See you there' : 'Thank you'}</p>
              <h3 className="mt-4 text-[18px] font-semibold break-keep">
                {sent.a === 'attending' ? '결혼식에서 뵐게요' : sent.a === 'not_attending' ? '마음으로 함께해 주세요' : '정해지시면 다시 알려 주세요'}
              </h3>
              <p className="mt-2 text-[14px] leading-[1.6] break-keep" style={{ color: GRAY }}>{sent.name ? `${sent.name}님의 ` : ''}답이 두 사람에게 전해졌어요.</p>
              <div className="mt-7 space-y-2">
                {sent.a === 'attending' && gcalUrl && (
                  <a href={gcalUrl} target="_blank" rel="noreferrer" className="flex w-full h-[48px] items-center justify-center rounded-[var(--rr)] text-white text-[15px] font-semibold" style={{ backgroundColor: P }}>
                    캘린더에 추가
                  </a>
                )}
                <a href={inviteUrl} className="flex w-full h-[48px] items-center justify-center rounded-[var(--rr)] text-[15px] font-medium" style={sent.a === 'attending' && gcalUrl ? { background: '#F7F7F6', color: '#4A443F' } : { backgroundColor: P, color: '#fff' }}>
                  청첩장 보기
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}

/** 장식 꽃 — 십자 모양 네 잎 (잎은 위아래 · 양옆, 가운데 작은 점) · 천천히 한 바퀴씩 돎 */
function Ornament({ color, className }: { color: string; className: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`rsvp-spin ${className}`} style={{ color, opacity: 0.8 }}>
      <g fill="currentColor">
        {[0, 90, 180, 270].map(r => (
          <path key={r} d="M12 9.6C10.4 8.4 9.7 6.5 10.2 4.6 10.6 3.2 11.3 2.4 12 2.4s1.4.8 1.8 2.2c.5 1.9-.2 3.8-1.8 5Z" transform={`rotate(${r} 12 12)`} />
        ))}
        <circle cx="12" cy="12" r="1.3" />
      </g>
    </svg>
  )
}
