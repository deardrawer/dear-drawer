'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { LockScreen, PasscodeScreen, AppScreen, PhotoShareCtx, LockIntroCtx, LOCK_INTRO_CSS, MusicCtx } from './PhoneScreens'
import { normalizePhoneData, krPhoneFamily, PHONE_W, type PhoneImageSettings, type PhoneNumberFont } from './phoneTypes'
import { PHONE_FONT_VARS } from './phoneFonts'

/** FEED 등 다른 템플릿이 쓰는 'THE PHONE 잠금화면 인트로' 설정 (content.phoneIntro) */
export interface PhoneIntroSettings {
  enabled: boolean
  /** 사진형 · 포스터형 (THE PHONE 잠금화면과 같음) */
  lockStyle?: 'photo' | 'poster'
  /** 잠금화면 사진 — 비우면 커버 사진 */
  wallpaper?: string
  /** 사진 자르기 (THE PHONE wallpaperCrop 과 같음) */
  wallpaperCrop?: PhoneImageSettings
  /** 시계 숫자 글꼴 · 색 · 크기 (0.6~1.3) */
  clockFont?: PhoneNumberFont
  clockColor?: string
  clockSize?: number
  /** 밀어서 여는 글 (비우면 '밀어서 청첩장 열기') */
  slideText?: string
  /** 포스터형 · 사진 없을 때 바탕색 */
  lockBg?: string
  /** 포인트 색 — 알림 버튼 · 태그 · 비밀번호 화면 등 (비우면 THE PHONE 기본) */
  accent?: string
  /** 사진형 — 위쪽 어둡게 0~60 (%) · 비우면 28 */
  topShade?: number
  /** 문구 색 — 이름 · 날짜 · 시계 위 문구 (비우면 디자인 기본) */
  textColor?: string
  /** 이름 아래 날짜 · 시간 · 예식장 줄 — false 면 숨김 (비우면 보임) · 직접 쓴 문구 (비우면 자동) */
  infoShow?: boolean
  infoText?: string
  /** 시계 위 작은 문구 (비우면 THE PHONE 기본 'our wedding day') */
  lockCaption?: string
  /** 비밀번호 — 예식 날짜 네 자리 (THE PHONE 과 같음) */
  usePasscode?: boolean
  /** 알림 카드 (THE PHONE 잠금화면 알림과 같음) */
  noticeShow?: boolean
  /** 알림 문구 — 비우면 '저희 결혼식에 초대합니다.' */
  notice?: string
  /** 알림 디자인 — 알림 카드 · 메시지 · 라이브 활동 · 캘린더 초대 · 사진 추억 (THE PHONE 과 같음) */
  noticeStyle?: 'card' | 'dm' | 'message' | 'live' | 'calendar' | 'memory'
  /** 알림에 예식장 정보 + '바로 보기' (비우면 넣음) */
  noticeVenue?: boolean
  /** 알림 위아래 이동(px) */
  noticeY?: number
  /** 알림 사진 (사진 추억 · 알림 카드 썸네일) + 자르기 — 비우면 잠금화면 사진 */
  noticePhoto?: string
  noticePhotoCrop?: PhoneImageSettings
}

type Names = { groom: string; bride: string }
type Wedding = { date?: string; time?: string; timeDisplay?: string; venue?: { name?: string; hall?: string; address?: string } }

/**
 * THE PHONE 잠금화면(+ 비밀번호)을 다른 청첩장의 첫 화면으로 — 밀어서 열면 사라지고 onDone.
 * 설계 폭 390 화면을 담는 상자(fixed · absolute) 폭에 맞춰 확대/축소 (최대 430).
 * onUnlock: 잠금을 푸는 순간(손가락 동작) — 배경음악을 여기서 켜면 자동재생 막힘이 없음
 */
export default function PhoneLockIntro({ settings, names, wedding, coverImage, handle, avatar, cameraHref = null, bodyFont, music = null, onUnlock, onDone, position = 'fixed', screenFixed = false }: {
  settings: PhoneIntroSettings
  names: Names
  wedding: Wedding
  coverImage?: string
  /** 하객 사진 공유 주소 — 잠금화면 오른쪽 아래 카메라 버튼 (없으면 숨김, THE PHONE 과 같음) */
  cameraHref?: string | null
  /** DM 알림의 보낸 사람 아이디 — FEED 아이디 (비우면 두 사람 이름) */
  handle?: string
  /** 프로필 아바타 — 알림 왼쪽 작은 사진 (사진 추억은 따로 올린 알림 사진) */
  avatar?: { src?: string; crop?: PhoneImageSettings | null }
  /** 한글 글꼴 — 청첩장 디자인의 폰트 스타일 id (KOREAN_FONTS · THE PHONE 본문 글꼴과 같은 목록) */
  bodyFont?: string
  /** 배경음악 — 있으면 잠금화면 왼쪽 아래 음악 버튼 (없으면 숨김) */
  music?: { playing: boolean; toggle: () => void } | null
  onUnlock?: () => void
  onDone: () => void
  position?: 'fixed' | 'absolute'
  /** 모바일 에디터 미리보기 — 피드 미리보기처럼 화면 높이(100vh)에 고정. 아래 편집 칸이 올라오면 덮일 뿐 다시 배치하지 않음 */
  screenFixed?: boolean
}) {
  // 넘겨받은 값이 실제로 바뀔 때만 새로 (부모가 다시 그려질 때마다 새 객체가 와도 같은 내용이면 그대로)
  const inputKey = JSON.stringify([settings, names.groom, names.bride, wedding, coverImage, bodyFont, avatar?.src, avatar?.crop, handle])
  const data = useMemo(() => normalizePhoneData({
    groom: { name: names.groom },
    bride: { name: names.bride },
    wedding: {
      date: wedding.date || '',
      time: wedding.time || '14:00',
      timeDisplay: wedding.timeDisplay || '',
      venue: { name: wedding.venue?.name || '', hall: wedding.venue?.hall || '', address: wedding.venue?.address || '' },
    },
    phone: {
      wallpaper: settings.wallpaper || coverImage || '',
      ...(settings.wallpaperCrop ? { wallpaperCrop: settings.wallpaperCrop } : null),
      lockStyle: settings.lockStyle === 'poster' ? 'poster' : 'photo',
      // 시계 숫자 글꼴 · 한글 글꼴 (청첩장 폰트 스타일을 따라감)
      fonts: { title: 'instrument', number: settings.clockFont || 'sans', ...(settings.clockFont ? { lockNumber: settings.clockFont } : null), ...(bodyFont ? { body: bodyFont } : null) },
      ...(settings.clockColor ? { lockClockColor: settings.clockColor } : null),
      ...(settings.clockSize ? { lockClock: { size: settings.clockSize } } : null),
      ...(settings.slideText?.trim() ? { lockSlideText: settings.slideText.trim() } : null),
      ...(settings.lockBg ? { lockBg: settings.lockBg } : null),
      ...(settings.accent ? { accent: settings.accent } : null),
      ...(settings.infoShow === false ? { lockInfoHide: true } : settings.infoText?.trim() ? { lockInfoText: settings.infoText.trim() } : null),
      ...(settings.topShade != null ? { lockTopShade: settings.topShade } : null),
      ...(settings.textColor ? { lockTextColor: settings.textColor } : null),
      ...(settings.noticeStyle ? { lockNoticeStyle: settings.noticeStyle } : null),
      lockVenue: settings.noticeVenue !== false,
      // 예식장 정보 — 날짜 · 시간 · 예식장 · 홀 + 카카오맵 · 네이버 지도 (주소는 지도에서)
      lockVenueMaps: true,
      lockVenueDate: true,
      lockVenueAddress: false,
      // 메시지 알림 — 말풍선을 늘 꽉 차게 (THE PHONE 샘플처럼 보이게)
      lockNoticeFull: true,
      // 시계 위 문구 · 이름 아래 줄 — 위아래 글자 크기 균형 (THE PHONE 기본 20 · 13 → 17 · 14)
      lockCaptionSize: 17,
      lockInfoSize: 14,
      ...(handle?.trim() ? { lockNoticeHandle: handle.trim() } : null),
      // 알림은 늘 시계 문구 아래 (위로는 못 올림)
      ...(settings.noticeY && settings.noticeY > 0 ? { lockNoticeY: settings.noticeY } : null),
      // 알림 사진 — 사진 추억은 따로 올린 사진, 나머지(알림 카드 · 메시지 등 왼쪽 작은 동그라미)는 프로필 아바타
      ...(settings.noticeStyle === 'memory'
        ? (settings.noticePhoto ? { lockNoticePhoto: settings.noticePhoto, ...(settings.noticePhotoCrop ? { lockNoticePhotoCrop: settings.noticePhotoCrop } : null) } : null)
        : (avatar?.src ? { lockNoticePhoto: avatar.src, ...(avatar.crop ? { lockNoticePhotoCrop: avatar.crop } : null) } : null)),
      ...(settings.lockCaption?.trim() ? { lockCaption: settings.lockCaption.trim() } : null),
      // 알림 카드 (선택) · 검색창은 쓰지 않음
      lockNoticeShow: !!settings.noticeShow,
      lockNotice: settings.notice?.trim() || '저희 결혼식에 초대합니다.',
      usePasscode: !!settings.usePasscode,
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 내용 기준(inputKey)으로만 새로
  }), [inputKey])

  const bodyFontFamily = krPhoneFamily(bodyFont) || undefined
  const usePass = !!settings.usePasscode && !!data.wedding.date
  // camera — 잠금화면 카메라를 누르면 THE PHONE 카메라 앱(PHOTO BOX) · 셔터를 누르면 사진 공유 페이지
  const [screen, setScreen] = useState<'lock' | 'code' | 'camera'>('lock')
  // 처음 등장 연출(화면 켜짐 · 시계 · 알림이 차례로)은 한 번만 — 다 끝났거나 설정을 바꾸면(에디터 미리보기) 끄고 바로 보이게
  // (안 그러면 알림 위치를 끄는 동안 알림이 연출 때문에 사라졌다 나타남)
  const [introOn, setIntroOn] = useState(true)
  const [seenKey, setSeenKey] = useState(inputKey)
  if (seenKey !== inputKey) { setSeenKey(inputKey); if (introOn) setIntroOn(false) }
  useEffect(() => { const id = setTimeout(() => setIntroOn(false), 7500); return () => clearTimeout(id) }, [])
  const [leaving, setLeaving] = useState<'up' | 'fade' | null>(null)
  // 연출이 끝나면 한 번만 onDone — 연출 끝 신호(animationend)가 안 와도(백그라운드 탭 등) 2.6초 뒤엔 넘어감
  const doneRef = useRef(false)
  const finish = () => { if (doneRef.current) return; doneRef.current = true; onDone() }
  const finishRef = useRef(finish)
  useEffect(() => { finishRef.current = finish })
  useEffect(() => {
    if (!leaving) return
    const id = setTimeout(() => finishRef.current(), 2600)
    return () => clearTimeout(id)
  }, [leaving])

  // 카메라 화면 — THE PHONE 처럼 브라우저 기록에 한 칸 (안드로이드 뒤로 · 아이폰 왼쪽 끝 밀기 · 브라우저 뒤로 = 잠금화면으로, 청첩장을 나가지 않음)
  const camHist = useRef(false)
  useEffect(() => {
    if (position !== 'fixed') return
    if (screen === 'camera' && !camHist.current) { camHist.current = true; window.history.pushState({ ...(window.history.state || {}), plCamera: 1 }, '') }
    else if (screen !== 'camera' && camHist.current) { camHist.current = false; window.history.back() }
  }, [screen, position])
  useEffect(() => {
    if (position !== 'fixed') return
    const onPop = () => { if (camHist.current) { camHist.current = false; setScreen('lock') } }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [position])

  // THE PHONE 하객 화면과 같은 맞춤 — 폭(최대 430)에 맞춰 390 화면을 키우거나 줄이고, 높이는 실제로 보이는 높이
  // (주소창 · 카톡 위아래 막대가 있을 때 · 노치 · 아래 홈 막대 자리를 뺀 높이) → 짧은 폰은 잠금화면이 스스로 배치를 맞춤
  const boxRef = useRef<HTMLDivElement>(null)
  const areaRef = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState<{ k: number; h: number } | null>(null)
  useEffect(() => {
    const box = boxRef.current, area = areaRef.current
    if (!box || !area) return
    let last: { w: number; h: number } | null = null
    const openedAt = performance.now()
    const measure = () => {
      if (position === 'absolute') {
        const w = area.clientWidth
        if (!w) return
        const k = Math.min(w, 430) / PHONE_W
        // 모바일 에디터 — 피드 미리보기 커버(100vh · 최소 600)와 같은 높이로 고정, 폭이 바뀔 때만 다시
        if (screenFixed) {
          if (last && last.w === w) return
          const probe = document.createElement('div')
          probe.style.cssText = 'position:fixed;top:0;height:100vh;width:0;visibility:hidden;pointer-events:none'
          document.body.appendChild(probe)
          const vh = probe.offsetHeight || window.innerHeight
          probe.remove()
          last = { w, h: vh }
          setFit({ k, h: Math.max(vh, 600) / k })
          return
        }
        // 데스크톱 미리보기 — 액자 높이에 맞추되, 자리 잡은 뒤(0.8초)엔 작은 높이 변화에는 다시 배치하지 않음
        const h = area.clientHeight
        if (!h) return
        const settled = performance.now() - openedAt > 800
        if (settled && last && last.w === w && Math.abs(h - last.h) / last.h < 0.15) return
        last = { w, h }
        setFit({ k, h: h / k })
        return
      }
      const w = Math.min(area.clientWidth, 430)
      const k = w / PHONE_W
      let h = area.clientHeight
      if (position === 'fixed') {
        // 브라우저마다 알려 주는 값이 달라 가장 작은 값 (보이는 곳보다 크게 잡히면 아래 '밀어서 열기'가 가려짐)
        const inset = box.clientHeight - area.clientHeight
        const hs = [window.innerHeight, document.documentElement.clientHeight, window.visualViewport?.height].filter((v): v is number => !!v && v > 0)
        if (hs.length) h = Math.min(h, Math.min(...hs) - inset)
      }
      setFit({ k, h: h / k })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(box)
    window.visualViewport?.addEventListener('resize', measure)
    window.addEventListener('resize', measure)
    return () => { ro.disconnect(); window.visualViewport?.removeEventListener('resize', measure); window.removeEventListener('resize', measure) }
  }, [position, screenFixed])

  // 열려 있는 동안 뒤 화면이 스크롤되지 않게 (하객 화면)
  useEffect(() => {
    if (position !== 'fixed') return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [position])

  const open = () => {
    onUnlock?.()
    if (usePass) setScreen('code')
    else setLeaving('up')
  }

  const onClickCapture = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest('a[href]') as HTMLAnchorElement | null
    if (!a) return
    if (a.getAttribute('aria-label') === '사진 공유') { e.preventDefault(); e.stopPropagation(); setScreen('camera'); return }
    if (position === 'absolute') { e.preventDefault(); e.stopPropagation(); window.open(a.href, '_blank', 'noopener') }
  }

  return (
    <div ref={boxRef} className={PHONE_FONT_VARS} onClickCapture={onClickCapture}
      style={{ position, inset: 0, zIndex: 9000, display: 'flex', justifyContent: 'center', overflow: 'hidden', pointerEvents: leaving ? 'none' : undefined, background: leaving ? 'transparent' : '#000' }}>
      <style>{`
@keyframes plAppIn { from { transform: scale(0.86); opacity: 0; border-radius: 44px; } to { transform: scale(1); opacity: 1; border-radius: 0; } }
.pl-app-in { animation: plAppIn 0.42s cubic-bezier(0.32, 0.72, 0, 1) both; overflow: hidden; }
@keyframes plUp { from { transform: translateY(0); } to { transform: translateY(-100%); } }
@keyframes plFade { from { opacity: 1; transform: scale(1); } to { opacity: 0; transform: scale(1.04); } }
@keyframes plHeartIn { 0% { opacity: 0; transform: scale(0.4); } 30% { opacity: 1; transform: scale(1); } 78% { opacity: 1; transform: scale(1); } 100% { opacity: 0; transform: scale(1.06); } }
@keyframes plBeat { 0% { transform: scale(1); } 35% { transform: scale(1.18); } 60% { transform: scale(0.96); } 100% { transform: scale(1); } }
.pl-veil { animation: plVeil 1.75s ease both; }
/* 처음부터 진하게 — 잠금화면이 올라가며 드러나는 뒤 화면이 또렷하게 비쳤다가 흐려지는 깜빡임 없게 */
@keyframes plVeil { 0%, 80% { opacity: 1; } 100% { opacity: 0; } }
.pl-heart { animation: plPopIn 0.5s cubic-bezier(0.32, 1.4, 0.5, 1) 0.15s both, plBeat 0.9s ease 0.6s both; }
@keyframes plPopIn { from { opacity: 0; transform: scale(0.4); } to { opacity: 1; transform: scale(1); } }
.pl-veil-text { animation: plRise 0.45s ease 0.4s both; }
.pl-heart-stay { animation: plBeat 0.9s ease 0.2s both; }
@keyframes plRise { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
.pl-up { animation: plUp 0.5s cubic-bezier(0.32, 0.72, 0, 1) forwards; }
.pl-fade { animation: plFade 0.45s ease forwards; }
${LOCK_INTRO_CSS}`}</style>
      {/* 노치 · 아래 홈 막대를 뺀 자리 (THE PHONE 과 같음) */}
      <div ref={areaRef} aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: position === 'fixed' ? 'env(safe-area-inset-top, 0px)' : 0, bottom: position === 'fixed' ? 'env(safe-area-inset-bottom, 0px)' : 0, pointerEvents: 'none' }} />
      {fit && (
        <div className={leaving === 'up' ? 'pl-up' : leaving === 'fade' ? 'pl-fade' : undefined}
          style={{ position: 'relative', width: PHONE_W * fit.k, height: fit.h * fit.k, marginTop: position === 'fixed' ? 'env(safe-area-inset-top, 0px)' : 0, flexShrink: 0 }}>
          <div style={{ position: 'absolute', left: 0, top: 0, width: PHONE_W, height: fit.h, transform: `scale(${fit.k})`, transformOrigin: '0 0', overflow: 'hidden', background: '#000' }}>
            {screen !== 'code' ? (
              <div className={introOn ? 'pf-intro' : undefined} style={{ position: 'absolute', inset: 0 }}>
                <LockIntroCtx.Provider value={introOn}>
                  {/* 음악 버튼 — 배경음악이 있을 때만 (has) */}
                  <MusicCtx.Provider value={music ? { ...music, has: true } : { playing: false, toggle: () => {}, has: false }}>
                    <LockScreen data={data} cameraHref={cameraHref} onOpen={open} onOpenVenue={open} />
                  </MusicCtx.Provider>
                </LockIntroCtx.Provider>
              </div>
            ) : (
              <div style={{ position: 'absolute', inset: 0 }}>
                <PasscodeScreen data={data} onDone={() => setLeaving('fade')} onCancel={() => setScreen('lock')} />
              </div>
            )}
            {/* 카메라(PHOTO BOX) — 잠금화면 위로 열림, 뒤로 가면 잠금화면 */}
            {screen === 'camera' && (
              <div className="pl-app-in" style={{ position: 'absolute', inset: 0, zIndex: 20 }}>
                <PhotoShareCtx.Provider value={cameraHref || null}>
                  <AppScreen app="camera" data={data} onBack={() => setScreen('lock')} />
                </PhotoShareCtx.Provider>
              </div>
            )}
          </div>
        </div>
      )}
      {/* 비밀번호 없이 밀어서 열 때 — THE PHONE 비밀번호가 풀릴 때처럼 하트 하나가 톡 (비밀번호 화면은 자체 하트) */}
      {(leaving === 'up' || leaving === 'fade') && (
        // 잠금화면이 밀려 올라간 뒤 — 뒤 화면을 반투명하게 흐리고, 하트 + '두 사람의 스토리로 이동 중' → 함께 사라지며 피드 커버 스토리 시작
        <div aria-hidden className="pl-veil" onAnimationEnd={e => { if (e.target === e.currentTarget) finish() }}
          style={{ position: 'absolute', inset: 0, zIndex: 2, pointerEvents: 'none', background: 'rgba(24,20,18,0.38)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)' }}>
          {/* 비밀번호로 열었으면 비밀번호 화면의 하트가 그 자리에 이미 있음 — 다시 튀지 않고 두근만 */}
          <span className={leaving === 'fade' ? 'pl-heart-stay' : 'pl-heart'} style={{ position: 'absolute', left: '50%', top: '50%', marginLeft: -32, marginTop: -32, width: 64, height: 64, borderRadius: '50%', background: 'rgba(255,255,255,0.18)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" fill="#FFFFFF" /></svg>
          </span>
          <span className="pl-veil-text" style={{ position: 'absolute', left: 0, right: 0, top: 'calc(50% + 46px)', textAlign: 'center', fontSize: 13.5, fontWeight: 500, color: 'rgba(255,255,255,0.92)', letterSpacing: '-0.01em', fontFamily: bodyFontFamily }}>
            {[names.groom, names.bride].filter(Boolean).join(' · ') || '두 사람'}의 스토리로 이동 중
          </span>
        </div>
      )}
    </div>
  )
}
