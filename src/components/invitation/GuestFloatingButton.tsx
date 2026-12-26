'use client'
import { kakaoShareButtons } from '@/lib/kakaoShareButtons'

import { useState, useEffect, useRef, useCallback } from 'react'
import { getButtonBgLightColor } from '@/lib/colorUtils'
import { parseDateOnly } from '@/lib/dateOnly'

type ModalType = 'none' | 'contact' | 'rsvp' | 'location' | 'account' | 'share'
type DirectionsTab = 'car' | 'publicTransport' | 'bus' | 'subway' | 'train' | 'expressBus' | 'extraInfo' | `extraInfo-${number}`

interface BankAccount {
  bank: string
  account: string
  holder: string
  enabled: boolean
}

interface DirectionsInfo {
  car: string
  publicTransport?: string
  bus?: string
  subway?: string
  train?: string
  expressBus?: string
  extraInfoEnabled?: boolean
  extraInfoText?: string
  extraInfoTitle?: string
  extraItems?: { id: string; emoji?: string; title: string; text: string; enabled: boolean }[]
}

interface ContactInfo {
  name: string
  phone: string
  role: string
  side: 'groom' | 'bride'
}

interface AccountInfo {
  name: string
  bank: BankAccount
  role: string
  side: 'groom' | 'bride'
}

type NavStyle = 'hamburger' | 'bottom-nav' | 'bottom-mini'

interface GuestFloatingButtonProps {
  themeColors: {
    primary: string
    sectionBg: string
    cardBg: string
    text: string
    gray: string
    background: string
  }
  fonts: { displayKr: string }
  openModal?: ModalType
  onModalClose?: () => void
  showTooltip?: boolean
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>
  navStyle?: NavStyle
  navHidden?: boolean
  language?: 'ko' | 'en'
  showShare?: boolean // false면 네비/햄버거의 공유 항목 숨김 (푸터 공유 토글과 연동)
  showLocation?: boolean // false면 '오시는 길' 항목 숨김 (장소 표시 토글과 연동, 노웨딩)
  showDate?: boolean // false면 공유 문구에서 날짜·시간 생략 (날짜 표시 토글과 연동, 노웨딩)
  invitation: {
    venue_name?: string
    venue_address?: string
    contacts: ContactInfo[]
    accounts: AccountInfo[]
    directions?: DirectionsInfo
    rsvpEnabled?: boolean
    rsvpAllowGuestCount?: boolean
    rsvpMealOption?: boolean
    rsvpShuttleOption?: boolean
    rsvpAfterPartyOption?: boolean
    rsvpOptionTitles?: { meal?: string; shuttle?: string; afterParty?: string }
    rsvpPhoneOption?: boolean
    rsvpSideDetail?: boolean
    rsvpSideDetailOptions?: {
      groomSelf?: boolean
      groomFather?: boolean
      groomMother?: boolean
      brideSelf?: boolean
      brideFather?: boolean
      brideMother?: boolean
    }
    rsvpNotice?: string
    rsvpMessagePlaceholder?: string
    accountNotice?: string
    invitationId?: string
    groomName?: string
    brideName?: string
    weddingDate?: string
    weddingTime?: string
    thumbnailUrl?: string
    shareTitle?: string
    shareDescription?: string
    kakaoThumbnailRatio?: '3:4' | '1:1' | '3:2'
  }
}

export default function GuestFloatingButton({ themeColors, fonts, invitation, openModal: externalOpenModal, onModalClose, showTooltip = false, scrollContainerRef, navStyle = 'hamburger', navHidden = false, language, showShare = true, showLocation = true, showDate = true }: GuestFloatingButtonProps) {
  const isEn = language === 'en'
  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false)
  const [activeModal, setActiveModal] = useState<ModalType>('none')
  const [directionsTab, setDirectionsTab] = useState<DirectionsTab>('car')
  const [rsvpForm, setRsvpForm] = useState({ name: '', phone: '', side: '' as '' | 'groom' | 'bride', sideDetail: '' as '' | 'self' | 'father' | 'mother', attendance: '', mealAttendance: '' as '' | 'yes' | 'no', shuttleBus: '' as '' | 'yes' | 'no', afterParty: '' as '' | 'yes' | 'no', guestCount: 1, message: '' })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const scrollPositionRef = useRef(0)
  const modalContentRef = useRef<HTMLDivElement>(null)
  const modalContainerRef = useRef<HTMLDivElement>(null)
  const navVisible = !navHidden

  // 모바일 키보드 열릴 때: 모달 높이 조절 + 포커스된 필드로 자동 스크롤
  useEffect(() => {
    if (activeModal === 'none') return

    const scrollFocusedIntoView = () => {
      const contentEl = modalContentRef.current
      if (!contentEl) return
      const focused = document.activeElement as HTMLElement
      if (focused && (focused.tagName === 'INPUT' || focused.tagName === 'TEXTAREA') && contentEl.contains(focused)) {
        setTimeout(() => {
          focused.scrollIntoView({ block: 'center', behavior: 'smooth' })
        }, 100)
      }
    }

    // 방법 1: visualViewport API (지원하는 브라우저)
    const vv = window.visualViewport
    const handleViewportChange = () => {
      if (!vv) return
      const container = modalContainerRef.current
      const contentEl = modalContentRef.current
      if (!container || !contentEl) return

      const keyboardHeight = window.innerHeight - vv.height - vv.offsetTop
      if (keyboardHeight > 50) {
        // 모달 자체를 보이는 영역에 맞춤
        container.style.top = `${vv.offsetTop + 16}px`
        container.style.bottom = 'auto'
        container.style.maxHeight = `${vv.height - 32}px`
        contentEl.style.paddingBottom = '16px'
        scrollFocusedIntoView()
      } else {
        container.style.top = ''
        container.style.bottom = ''
        container.style.maxHeight = ''
        contentEl.style.paddingBottom = ''
      }
    }

    if (vv) {
      vv.addEventListener('resize', handleViewportChange)
      vv.addEventListener('scroll', handleViewportChange)
    }

    // 방법 2: focus/blur fallback (삼성 인터넷 등 visualViewport 이벤트 불안정 대응)
    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        // 키보드 올라오는 시간 대기 후 스크롤
        setTimeout(scrollFocusedIntoView, 300)
        setTimeout(scrollFocusedIntoView, 600)
      }
    }

    document.addEventListener('focusin', handleFocusIn)

    return () => {
      if (vv) {
        vv.removeEventListener('resize', handleViewportChange)
        vv.removeEventListener('scroll', handleViewportChange)
      }
      document.removeEventListener('focusin', handleFocusIn)
      if (modalContainerRef.current) {
        modalContainerRef.current.style.top = ''
        modalContainerRef.current.style.bottom = ''
        modalContainerRef.current.style.maxHeight = ''
      }
      if (modalContentRef.current) modalContentRef.current.style.paddingBottom = ''
    }
  }, [activeModal])

  // 외부에서 모달 열기
  useEffect(() => {
    if (externalOpenModal && externalOpenModal !== 'none') {
      setActiveModal(externalOpenModal)
    }
  }, [externalOpenModal])

  // 스크롤 위치 저장 함수
  const saveScrollPosition = useCallback(() => {
    const container = scrollContainerRef?.current
    scrollPositionRef.current = container ? container.scrollTop : window.scrollY
  }, [scrollContainerRef])

  // 스크롤 위치 복원 함수
  const restoreScrollPosition = useCallback(() => {
    const container = scrollContainerRef?.current
    if (container) {
      container.scrollTop = scrollPositionRef.current
    } else {
      window.scrollTo(0, scrollPositionRef.current)
    }
  }, [scrollContainerRef])

  // 하단 네비바(bottom-nav/mini)가 콘텐츠(푸터)를 가리지 않도록 실제 스크롤 요소에 하단 여백 확보
  // 바깥 .mobile-frame-content + 그 안의 실제 스크롤러(.overflow-y-auto) 모두에 적용 (템플릿별 중첩 구조 대응)
  useEffect(() => {
    const root = scrollContainerRef?.current || document.querySelector<HTMLElement>('.mobile-frame-content')
    if (!root) return
    const needPad = (navStyle === 'bottom-nav' || navStyle === 'bottom-mini') && !navHidden
    const pad = needPad ? 'calc(104px + env(safe-area-inset-bottom))' : ''
    const targets = [root, ...Array.from(root.querySelectorAll<HTMLElement>('.overflow-y-auto'))]
    targets.forEach((el) => { el.style.paddingBottom = pad })
    return () => { targets.forEach((el) => { el.style.paddingBottom = '' }) }
  }, [scrollContainerRef, navStyle, navHidden])

  // 바텀시트 열기 (스크롤 위치 먼저 저장)
  const handleOpenBottomSheet = useCallback(() => {
    saveScrollPosition()
    setIsBottomSheetOpen(true)
    // 렌더링 후 스크롤 복원
    requestAnimationFrame(restoreScrollPosition)
    setTimeout(restoreScrollPosition, 50)
    setTimeout(restoreScrollPosition, 100)
  }, [saveScrollPosition, restoreScrollPosition])

  // 바텀시트 닫기 (스크롤 위치 복원)
  const handleCloseBottomSheet = useCallback(() => {
    setIsBottomSheetOpen(false)
    // 닫힌 후 스크롤 복원
    requestAnimationFrame(restoreScrollPosition)
    setTimeout(restoreScrollPosition, 50)
  }, [restoreScrollPosition])

  const openModal = (modal: ModalType) => {
    // 스크롤 위치 다시 저장 (바텀시트 열린 동안 스크롤이 변경되었을 수 있음)
    saveScrollPosition()
    setIsBottomSheetOpen(false)
    setTimeout(() => {
      setActiveModal(modal)
      // 모달 열린 후 스크롤 복원
      requestAnimationFrame(restoreScrollPosition)
      setTimeout(restoreScrollPosition, 50)
    }, 200)
  }

  const closeModal = () => {
    setActiveModal('none')
    onModalClose?.()
    // 모달 닫힌 후 스크롤 복원
    requestAnimationFrame(restoreScrollPosition)
    setTimeout(restoreScrollPosition, 50)
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    alert(isEn ? 'Copied' : '복사되었습니다')
  }

  const handleRsvpSubmit = async () => {
    if (!rsvpForm.name || !rsvpForm.attendance) {
      alert(isEn ? 'Please enter your name and response.' : '이름과 참석 여부를 입력해주세요.')
      return
    }
    if (invitation.rsvpPhoneOption && rsvpForm.phone.length > 0 && rsvpForm.phone.length < 4) {
      alert(isEn ? 'Please enter the last 4 digits of your phone number.' : '연락처 뒷자리 4자리를 입력해 주세요.')
      return
    }
    if (invitation.rsvpSideDetail && rsvpForm.side && !rsvpForm.sideDetail) {
      alert('초대 경로를 선택해 주세요.')
      return
    }
    setIsSubmitting(true)
    try {
      const attendanceMap: Record<string, string> = { yes: 'attending', no: 'not_attending', maybe: 'pending' }
      const res = await fetch('/api/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invitationId: invitation.invitationId,
          guestName: rsvpForm.name,
          guestPhone: rsvpForm.phone || undefined,
          attendance: attendanceMap[rsvpForm.attendance] || rsvpForm.attendance,
          guestCount: rsvpForm.attendance === 'yes' ? rsvpForm.guestCount : 0,
          message: rsvpForm.message,
          side: rsvpForm.side || undefined,
          sideDetail: rsvpForm.sideDetail || undefined,
          mealAttendance: rsvpForm.attendance === 'yes' && rsvpForm.mealAttendance ? rsvpForm.mealAttendance : undefined,
          shuttleBus: rsvpForm.attendance === 'yes' && rsvpForm.shuttleBus ? rsvpForm.shuttleBus : undefined,
          afterParty: rsvpForm.attendance === 'yes' && rsvpForm.afterParty ? rsvpForm.afterParty : undefined,
        }),
      })
      if (res.ok) {
        alert(isEn ? 'Your response has been submitted. Thank you!' : '참석 여부가 전달되었습니다. 감사합니다!')
        closeModal()
        setRsvpForm({ name: '', phone: '', side: '', sideDetail: '', attendance: '', mealAttendance: '', shuttleBus: '', afterParty: '', guestCount: 1, message: '' })
      } else {
        const data = (await res.json().catch(() => ({}))) as { error?: string }
        alert(data.error || (isEn ? 'Submission failed. Please try again.' : '전송에 실패했습니다. 다시 시도해주세요.'))
      }
    } catch {
      alert(isEn ? 'Submission failed. Please try again.' : '전송에 실패했습니다. 다시 시도해주세요.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const hasContacts = invitation.contacts.length > 0
  const hasRsvp = !!invitation.rsvpEnabled
  const hasAccounts = invitation.accounts.some(a => a.bank.enabled)

  const handleKakaoShare = () => {
    const kakaoWindow = window as typeof window & {
      Kakao?: {
        isInitialized?: () => boolean
        Share?: { sendDefault: (config: object) => void }
      }
    }

    const invitationUrl = typeof window !== 'undefined' ? window.location.href : ''
    const groomName = invitation.groomName || '신랑'
    const brideName = invitation.brideName || '신부'

    if (typeof window !== 'undefined' && kakaoWindow.Kakao?.Share && kakaoWindow.Kakao.isInitialized?.()) {
      console.log('Kakao Share 호출:', { invitationUrl, groomName, brideName, thumbnailUrl: invitation.thumbnailUrl })

      // 날짜 포맷팅
      const formattedDate = invitation.weddingDate
        ? parseDateOnly(invitation.weddingDate).toLocaleDateString('ko-KR', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            weekday: 'long'
          })
        : '날짜 미정'

      // 시간 포맷팅
      const formattedTime = invitation.weddingTime || '시간 미정'

      // 장소 포맷팅
      const venueDisplay = invitation.venue_name || '장소 미정'
      const venueDetail = invitation.venue_address ? `\n${invitation.venue_address}` : ''

      // 기본 이미지
      const defaultImage = 'https://developers.kakao.com/assets/img/about/logos/kakaolink/kakaolink_btn_medium.png'
      // 카카오 공유에 사용할 이미지 URL 결정
      let imageUrl = defaultImage

      if (invitation.thumbnailUrl) {
        if (invitation.thumbnailUrl.startsWith('https://')) {
          // 이미 https URL인 경우 그대로 사용
          imageUrl = invitation.thumbnailUrl
        } else if (invitation.thumbnailUrl.startsWith('/uploads/') || invitation.thumbnailUrl.startsWith('/api/r2/')) {
          // 업로드된 이미지 (상대 경로)를 절대 URL로 변환
          // localhost에서는 외부 접근 불가하므로 production URL 사용
          const productionUrl = 'https://dear-drawer.pages.dev'
          imageUrl = `${productionUrl}${invitation.thumbnailUrl}`
        }
        // /demo/ 경로 이미지는 기본 이미지 사용 (외부 접근 불가)
      }

      // 공유 제목
      const displayTitle = invitation.shareTitle || `${groomName} ❤️ ${brideName}의 결혼식`

      // 공유 설명 (노웨딩: 날짜는 showDate, 장소는 showLocation으로 생략)
      const dateTimeLine = (showDate !== false && invitation.weddingDate) ? `${formattedDate} ${formattedTime}` : ''
      const venueLine = (showLocation !== false && invitation.venue_name) ? `${venueDisplay}${venueDetail}` : ''
      const displayDescription = invitation.shareDescription ||
        [dateTimeLine, venueLine].filter(Boolean).join('\n') ||
        `${groomName} ❤️ ${brideName}`

      // 피드형 템플릿 (objectType: 'feed')
      const kakaoRatioSizes: Record<string, { w: number; h: number }> = { '3:4': { w: 900, h: 1200 }, '1:1': { w: 800, h: 800 }, '3:2': { w: 1200, h: 800 } }
      const kakaoImgSize = kakaoRatioSizes[invitation.kakaoThumbnailRatio || '1:1']

      kakaoWindow.Kakao.Share.sendDefault({
        objectType: 'feed',
        content: {
          title: displayTitle,
          description: displayDescription,
          imageUrl,
          imageWidth: kakaoImgSize.w,
          imageHeight: kakaoImgSize.h,
          link: {
            mobileWebUrl: invitationUrl,
            webUrl: invitationUrl,
          },
        },
        // 청첩장 보기 + 위치보기 (예식장 주소가 있을 때)
        buttons: kakaoShareButtons(invitationUrl, invitation.invitationId, { viewTitle: '모바일 청첩장 보기', hasVenue: showLocation !== false && !!(invitation.venue_address || invitation.venue_name) }),
      })
      closeModal()
    } else {
      // 카카오 SDK 미초기화 시 링크 복사로 대체
      navigator.clipboard.writeText(invitationUrl)
      alert(isEn ? 'KakaoTalk share is unavailable, so the link was copied instead.' : '카카오톡 공유를 사용할 수 없어 링크가 복사되었습니다.\n카카오톡에서 직접 붙여넣기 해주세요.')
    }
  }

  const handleCopyLink = () => {
    const invitationUrl = typeof window !== 'undefined' ? window.location.href : ''
    navigator.clipboard.writeText(invitationUrl)
    alert(isEn ? 'Link copied!' : '링크가 복사되었습니다!')
  }

  const menuItems = [
    hasContacts && { key: 'contact', label: isEn ? 'Contact' : '축하 전하기', icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" /></svg> },
    hasRsvp && { key: 'rsvp', label: isEn ? 'RSVP' : '참석 여부', icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg> },
    (showLocation !== false) && { key: 'location', label: isEn ? 'Directions' : '오시는 길', icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" /></svg> },
    hasAccounts && { key: 'account', label: isEn ? 'Gift' : '마음 전하기', icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z" /></svg> },
    (showShare !== false) && { key: 'share', label: isEn ? 'Share' : '공유하기', icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186l9.566-5.314m-9.566 7.5l9.566 5.314m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-12.814a2.25 2.25 0 103.933-2.185 2.25 2.25 0 00-3.933 2.185z" /></svg> },
  ].filter(Boolean) as { key: string; label: string; icon: React.ReactElement }[]

  const groomContacts = invitation.contacts.filter(c => c.side === 'groom')
  const brideContacts = invitation.contacts.filter(c => c.side === 'bride')
  const groomAccounts = invitation.accounts.filter(a => a.side === 'groom' && a.bank.enabled)
  const brideAccounts = invitation.accounts.filter(a => a.side === 'bride' && a.bank.enabled)

  // 아이콘만 추출 (bottom-nav, bottom-mini용)
  const navMenuIcons = menuItems.map((item) => ({
    ...item,
    shortLabel: isEn
      ? (item.key === 'contact' ? 'Contact' : item.key === 'rsvp' ? 'RSVP' : item.key === 'location' ? 'Directions' : item.key === 'account' ? 'Gift' : 'Share')
      : (item.key === 'contact' ? '연락하기' : item.key === 'rsvp' ? '참석여부' : item.key === 'location' ? '오시는길' : item.key === 'account' ? '마음전하기' : '공유하기'),
  }))

  // 모달 버튼 배경색 (메인컬러 기반)
  const buttonBg = themeColors.primary
  const buttonBgLight = getButtonBgLightColor(themeColors.primary)
  // 선택(활성) 버튼: 커스텀 버튼 색상/글자색 우선
  const selBg = (themeColors as any).buttonBg || buttonBg
  const selText = (themeColors as any).buttonOnText || '#fff'

  return (
    <>
      {/* === 햄버거 모드 === */}
      {navStyle === 'hamburger' && (
        <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-2" style={{ pointerEvents: 'none' }}>
          {/* 감싸는 영역은 말풍선 폭만큼 넓어서, 터치는 통과시키고 메뉴 버튼만 받는다 (바로 옆 본문 버튼이 안 눌리던 문제)
              · 템플릿의 .mobile-frame-fixed-ui > * { pointer-events: auto } 를 이기도록 인라인으로 */}
          {/* Speech Bubble Tooltip */}
          <div
            className="transition-all duration-300"
            style={{
              opacity: showTooltip ? 1 : 0,
              visibility: showTooltip ? 'visible' : 'hidden',
              transform: showTooltip ? 'translateY(0)' : 'translateY(10px)'
            }}
          >
            <div
              className="relative px-4 py-2.5 rounded-2xl text-xs text-gray-700 whitespace-nowrap"
              style={{
                background: '#fff',
                boxShadow: '0 2px 12px rgba(0,0,0,0.15)',
                fontFamily: "'Noto Sans KR', sans-serif",
              }}
            >
              {isEn ? 'View Wedding Info' : '결혼식 정보 확인하기'}
              {/* Speech bubble tail */}
              <div
                className="absolute"
                style={{
                  bottom: '-8px',
                  right: '16px',
                  width: '0',
                  height: '0',
                  borderLeft: '8px solid transparent',
                  borderRight: '8px solid transparent',
                  borderTop: '10px solid #fff',
                  filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.1))'
                }}
              />
            </div>
          </div>

          {/* 햄버거 메뉴 버튼 */}
          <button
            onClick={handleOpenBottomSheet}
            className="w-12 h-12 rounded-full flex items-center justify-center shadow-lg transition-all hover:scale-105 active:scale-95"
            style={{ background: '#FFFFFF', boxShadow: '0 4px 12px rgba(0,0,0,0.12)', pointerEvents: 'auto' }}
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="#777" strokeWidth={2}>
              <line x1="4" y1="6" x2="20" y2="6" strokeLinecap="round" />
              <line x1="4" y1="12" x2="20" y2="12" strokeLinecap="round" />
              <line x1="4" y1="18" x2="14" y2="18" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      )}

      {/* === 하단 네비바 (아이콘+텍스트) === */}
      {navStyle === 'bottom-nav' && (
        <div
          className="fixed bottom-0 left-0 right-0 z-[60] transition-all duration-500 ease-out border-t"
          style={{
            transform: (navVisible && activeModal === 'none') ? 'translateY(0)' : 'translateY(100%)',
            opacity: (navVisible && activeModal === 'none') ? 1 : 0,
            background: themeColors.cardBg,
            borderColor: `${themeColors.gray}20`,
          }}
        >
          <div className="flex items-center justify-around py-2 px-1">
            {navMenuIcons.map((item) => {
              const isActive = activeModal === item.key
              return (
                <button
                  key={item.key}
                  onClick={() => {
                    saveScrollPosition()
                    setActiveModal(isActive ? 'none' : item.key as ModalType)
                    requestAnimationFrame(restoreScrollPosition)
                    setTimeout(restoreScrollPosition, 50)
                  }}
                  className="flex flex-col items-center gap-1 py-1 px-1 transition-all active:scale-95"
                  style={{ minWidth: 0, color: isActive ? '#333' : '#777' }}
                >
                  <div className="w-6 h-6 flex items-center justify-center">
                    {item.icon}
                  </div>
                  <span className="text-[10px] leading-tight font-medium transition-colors" style={{ color: isActive ? '#333' : '#777' }}>{item.shortLabel}</span>
                </button>
              )
            })}
          </div>
          <div className="h-[env(safe-area-inset-bottom)]" style={{ background: themeColors.cardBg }} />
        </div>
      )}

      {/* === 하단 미니바 (아이콘만, 반투명 blur, 풀너비) === */}
      {navStyle === 'bottom-mini' && (
        <div
          className="fixed bottom-0 left-0 right-0 z-[60] transition-all duration-500 ease-out"
          style={{
            transform: (navVisible && activeModal === 'none') ? 'translateY(0)' : 'translateY(100%)',
            opacity: (navVisible && activeModal === 'none') ? 1 : 0,
            background: `${themeColors.cardBg}ee`,
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            borderTop: `1px solid ${themeColors.gray}20`,
          }}
        >
          <div className="flex items-center justify-around py-1.5 px-2">
            {navMenuIcons.map((item) => {
              const isActive = activeModal === item.key
              return (
                <button
                  key={item.key}
                  onClick={() => {
                    saveScrollPosition()
                    setActiveModal(isActive ? 'none' : item.key as ModalType)
                    requestAnimationFrame(restoreScrollPosition)
                    setTimeout(restoreScrollPosition, 50)
                  }}
                  className="flex flex-col items-center gap-0.5 p-1.5 rounded-xl transition-all active:scale-90"
                  style={{ color: isActive ? '#333' : '#777' }}
                >
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center transition-colors"
                    style={{ background: isActive ? themeColors.sectionBg : 'transparent' }}
                  >
                    {item.icon}
                  </div>
                  {isActive ? (
                    <span className="w-1 h-1 rounded-full" style={{ background: '#999' }} />
                  ) : (
                    <span className="w-1 h-1" />
                  )}
                </button>
              )
            })}
          </div>
          <div className="h-[env(safe-area-inset-bottom)]" style={{ background: `${themeColors.cardBg}ee` }} />
        </div>
      )}

      {/* Bottom Sheet (햄버거 모드 전용) */}
      {navStyle === 'hamburger' && isBottomSheetOpen && (
        <>
          <div className="fixed inset-0 bg-black/50 z-50" onClick={handleCloseBottomSheet} />
          <div className="fixed bottom-0 left-0 right-0 bg-white rounded-t-3xl z-50 p-6 pb-8" style={{ maxHeight: '70%' }}>
            <div className="w-10 h-1 bg-gray-300 rounded-full mx-auto mb-6" />
            <h3 className="text-center text-sm mb-6" style={{ fontFamily: fonts.displayKr, color: '#333', fontWeight: 500 }}>{isEn ? 'Wedding Info' : '결혼식 정보'}</h3>
            <div className={`grid gap-3 ${menuItems.length <= 2 ? 'grid-cols-' + menuItems.length : 'grid-cols-2'}`}>
              {menuItems.map((item) => (
                <button key={item.key} className="flex flex-col items-center justify-center p-5 rounded-2xl" style={{ background: '#fafafa', color: '#888' }} onClick={() => openModal(item.key as ModalType)}>
                  <div className="w-10 h-10 rounded-full flex items-center justify-center mb-3" style={{ background: '#ffffff' }}>{item.icon}</div>
                  <span className="text-[11px]" style={{ color: '#333' }}>{item.label}</span>
                </button>
              ))}
            </div>
            <button onClick={handleCloseBottomSheet} className="w-full mt-6 py-3 rounded-lg text-xs" style={{ background: (themeColors as any).buttonBg || buttonBgLight, color: (themeColors as any).buttonOnText || '#333' }}>{isEn ? 'Close' : '닫기'}</button>
          </div>
        </>
      )}

      {/* Unified Modal - Bottom Sheet Style */}
      {activeModal !== 'none' && (
        <>
          <div className="fixed inset-0 bg-black/50 z-[62]" onClick={closeModal} />
          <div
            ref={modalContainerRef}
            className="fixed inset-4 z-[65] bg-white rounded-2xl max-h-[80vh] m-auto overflow-hidden flex flex-col"
            style={{
              animation: 'centerModalOpen 0.25s ease-out',
              transition: 'top 0.2s ease, max-height 0.2s ease',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag handle */}
            <div className="w-10 h-1 bg-gray-300 rounded-full mx-auto mt-3 mb-1 flex-shrink-0" />

            {/* Tab Navigation */}
            <div className="flex border-b border-gray-100 flex-shrink-0 px-1">
              {menuItems.map((item) => (
                <button
                  key={item.key}
                  onClick={() => setActiveModal(item.key as ModalType)}
                  className="flex-1 py-3 text-[11px] font-medium transition-all relative"
                  style={{
                    color: activeModal === item.key ? '#333' : '#777',
                  }}
                >
                  {item.label}
                  {activeModal === item.key && (
                    <span
                      className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full"
                      style={{ background: '#999' }}
                    />
                  )}
                </button>
              ))}
            </div>

            {/* Modal Content */}
            <div ref={modalContentRef} className="p-6 overflow-y-auto flex-1" style={{ wordBreak: 'keep-all' }}>
              {/* Contact Content */}
              {activeModal === 'contact' && (
                <>
            {groomContacts.length > 0 && (
              <div className="mb-4">
                <div className="flex items-center gap-2 mb-2"><span className="w-1.5 h-1.5 rounded-full bg-blue-500" /><p className="text-xs font-medium text-blue-700">{isEn ? "Groom's Side" : '신랑측'}</p></div>
                <div className="space-y-2">
                  {groomContacts.map((c, i) => (
                    <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-blue-50 border border-blue-100">
                      <div><span className="text-xs font-medium text-blue-900">{c.role}</span><p className="text-[11px] text-blue-700">{c.name}</p></div>
                      <div className="flex gap-1.5">
                        <a href={`sms:${c.phone}`} className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center"><svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg></a>
                        <a href={`tel:${c.phone}`} className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center"><svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg></a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {brideContacts.length > 0 && (
              <div className="mb-4">
                <div className="flex items-center gap-2 mb-2"><span className="w-1.5 h-1.5 rounded-full bg-pink-500" /><p className="text-xs font-medium text-pink-700">{isEn ? "Bride's Side" : '신부측'}</p></div>
                <div className="space-y-2">
                  {brideContacts.map((c, i) => (
                    <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-pink-50 border border-pink-100">
                      <div><span className="text-xs font-medium text-pink-900">{c.role}</span><p className="text-[11px] text-pink-700">{c.name}</p></div>
                      <div className="flex gap-1.5">
                        <a href={`sms:${c.phone}`} className="w-8 h-8 rounded-full bg-pink-100 flex items-center justify-center"><svg className="w-4 h-4 text-pink-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg></a>
                        <a href={`tel:${c.phone}`} className="w-8 h-8 rounded-full bg-pink-100 flex items-center justify-center"><svg className="w-4 h-4 text-pink-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg></a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
                </>
              )}

              {/* RSVP Content */}
              {activeModal === 'rsvp' && (
                <>
                  {invitation.rsvpNotice && (
                    <p className="text-xs text-center mb-4 whitespace-pre-line leading-relaxed" style={{ color: themeColors.gray }}>{invitation.rsvpNotice}</p>
                  )}
                  <input type="text" placeholder={isEn ? 'Your Name' : '이름'} value={rsvpForm.name} onChange={(e) => setRsvpForm({ ...rsvpForm, name: e.target.value })} className="w-full p-3 rounded-lg mb-4 text-sm outline-none" style={{ background: '#fafafa', color: '#333' }} />
                  {invitation.rsvpPhoneOption && (
                    <input type="text" inputMode="numeric" maxLength={4} placeholder={isEn ? 'Last 4 Digits of Phone Number' : '연락처 뒷자리 4자리'} value={rsvpForm.phone} onChange={(e) => setRsvpForm({ ...rsvpForm, phone: e.target.value.replace(/\D/g, '').slice(0, 4) })} className="w-full p-3 rounded-lg mb-4 text-sm outline-none" style={{ background: '#fafafa', color: '#333' }} />
                  )}
                  <p className="text-xs font-medium mb-2" style={{ color: '#333' }}>{isEn ? 'Guest of' : '하객 구분'}</p>
                  <div className="grid grid-cols-2 gap-2 mb-4">
                    <button onClick={() => setRsvpForm({ ...rsvpForm, side: rsvpForm.side === 'groom' ? '' : 'groom', sideDetail: '' })} className="py-3 rounded-lg text-sm transition-all" style={{ background: rsvpForm.side === 'groom' ? '#E0F0FF' : '#fafafa', color: '#333' }}>{isEn ? 'Groom' : '신랑측'}</button>
                    <button onClick={() => setRsvpForm({ ...rsvpForm, side: rsvpForm.side === 'bride' ? '' : 'bride', sideDetail: '' })} className="py-3 rounded-lg text-sm transition-all" style={{ background: rsvpForm.side === 'bride' ? '#FFE4EC' : '#fafafa', color: '#333' }}>{isEn ? 'Bride' : '신부측'}</button>
                  </div>
                  {invitation.rsvpSideDetail && rsvpForm.side && (
                    <div className="mb-4">
                      <p className="text-xs font-medium mb-2" style={{ color: '#333' }}>{isEn ? 'Attending as' : '초대 경로'}</p>
                      <div className="flex gap-2 flex-wrap" style={{ wordBreak: 'keep-all' }}>
                        {((rsvpForm.side === 'groom' && (invitation.rsvpSideDetailOptions?.groomSelf ?? true)) || (rsvpForm.side === 'bride' && (invitation.rsvpSideDetailOptions?.brideSelf ?? true))) && (
                          <button onClick={() => setRsvpForm({ ...rsvpForm, sideDetail: 'self' })} className="flex-1 min-w-0 py-2 px-1 rounded-lg text-xs text-center transition-all" style={{ background: rsvpForm.sideDetail === 'self' ? selBg : '#fafafa', color: rsvpForm.sideDetail === 'self' ? selText : '#333' }}>{isEn ? (rsvpForm.side === 'groom' ? 'Groom' : 'Bride') : (rsvpForm.side === 'groom' ? '신랑' : '신부')}</button>
                        )}
                        {((rsvpForm.side === 'groom' && (invitation.rsvpSideDetailOptions?.groomFather ?? true)) || (rsvpForm.side === 'bride' && (invitation.rsvpSideDetailOptions?.brideFather ?? true))) && (
                          <button onClick={() => setRsvpForm({ ...rsvpForm, sideDetail: 'father' })} className="flex-1 min-w-0 py-2 px-1 rounded-lg text-xs text-center transition-all" style={{ background: rsvpForm.sideDetail === 'father' ? selBg : '#fafafa', color: rsvpForm.sideDetail === 'father' ? selText : '#333' }}>{isEn ? (rsvpForm.side === 'groom' ? "Groom's Father" : "Bride's Father") : ((rsvpForm.side === 'groom' ? '신랑' : '신부') + ' 아버지')}</button>
                        )}
                        {((rsvpForm.side === 'groom' && (invitation.rsvpSideDetailOptions?.groomMother ?? true)) || (rsvpForm.side === 'bride' && (invitation.rsvpSideDetailOptions?.brideMother ?? true))) && (
                          <button onClick={() => setRsvpForm({ ...rsvpForm, sideDetail: 'mother' })} className="flex-1 min-w-0 py-2 px-1 rounded-lg text-xs text-center transition-all" style={{ background: rsvpForm.sideDetail === 'mother' ? selBg : '#fafafa', color: rsvpForm.sideDetail === 'mother' ? selText : '#333' }}>{isEn ? (rsvpForm.side === 'groom' ? "Groom's Mother" : "Bride's Mother") : ((rsvpForm.side === 'groom' ? '신랑' : '신부') + ' 어머니')}</button>
                        )}
                      </div>
                    </div>
                  )}
                  <div className="flex gap-2 mb-4">
                    <button onClick={() => setRsvpForm({ ...rsvpForm, attendance: 'yes' })} className="flex-1 py-3 rounded-lg text-sm transition-all" style={{ background: rsvpForm.attendance === 'yes' ? selBg : '#fafafa', color: rsvpForm.attendance === 'yes' ? selText : '#333' }}>{isEn ? 'Yes' : '참석'}</button>
                    <button onClick={() => setRsvpForm({ ...rsvpForm, attendance: 'maybe' })} className="flex-1 py-3 rounded-lg text-sm transition-all" style={{ background: rsvpForm.attendance === 'maybe' ? selBg : '#fafafa', color: rsvpForm.attendance === 'maybe' ? selText : '#333' }}>{isEn ? 'Pending' : '미정'}</button>
                    <button onClick={() => setRsvpForm({ ...rsvpForm, attendance: 'no' })} className="flex-1 py-3 rounded-lg text-sm transition-all" style={{ background: rsvpForm.attendance === 'no' ? selBg : '#fafafa', color: rsvpForm.attendance === 'no' ? selText : '#333' }}>{isEn ? 'No' : '불참'}</button>
                  </div>
                  {invitation.rsvpAllowGuestCount !== false && rsvpForm.attendance === 'yes' && (
                    <div className="flex items-center gap-2 mb-4">
                      <span className="text-xs font-medium" style={{ color: '#333' }}>{isEn ? 'Number of Guests' : '참석 인원'}</span>
                      <div className="flex items-center gap-2 ml-auto">
                        <button onClick={() => setRsvpForm({ ...rsvpForm, guestCount: Math.max(1, rsvpForm.guestCount - 1) })} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: '#fafafa' }}>-</button>
                        <span className="w-8 text-center text-sm font-medium" style={{ color: '#333' }}>{rsvpForm.guestCount}</span>
                        <button onClick={() => setRsvpForm({ ...rsvpForm, guestCount: rsvpForm.guestCount + 1 })} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: '#fafafa' }}>+</button>
                      </div>
                    </div>
                  )}
                  {invitation.rsvpMealOption && rsvpForm.attendance === 'yes' && invitation.rsvpOptionTitles?.meal?.trim() && (
                    <p className="text-xs font-medium mb-2" style={{ color: '#333' }}>{invitation.rsvpOptionTitles.meal.trim()}</p>
                  )}
                  {invitation.rsvpMealOption && rsvpForm.attendance === 'yes' && (
                    <div className="flex gap-2 mb-4">
                      <button onClick={() => setRsvpForm({ ...rsvpForm, mealAttendance: 'yes' })} className="flex-1 py-3 rounded-lg text-sm transition-all" style={{ background: rsvpForm.mealAttendance === 'yes' ? selBg : '#fafafa', color: rsvpForm.mealAttendance === 'yes' ? selText : '#333' }}>{isEn ? 'Yes' : '식사 예정'}</button>
                      <button onClick={() => setRsvpForm({ ...rsvpForm, mealAttendance: 'no' })} className="flex-1 py-3 rounded-lg text-sm transition-all" style={{ background: rsvpForm.mealAttendance === 'no' ? selBg : '#fafafa', color: rsvpForm.mealAttendance === 'no' ? selText : '#333' }}>{isEn ? 'No' : '식사 안 함'}</button>
                    </div>
                  )}
                  {invitation.rsvpShuttleOption && rsvpForm.attendance === 'yes' && (
                    <div className="mb-4">
                      <p className="text-xs font-medium mb-2" style={{ color: '#333' }}>{invitation.rsvpOptionTitles?.shuttle?.trim() || (isEn ? 'Shuttle Bus' : '대절버스 이용 여부')}</p>
                      <div className="flex gap-2">
                        <button onClick={() => setRsvpForm({ ...rsvpForm, shuttleBus: 'yes' })} className="flex-1 py-3 rounded-lg text-sm transition-all" style={{ background: rsvpForm.shuttleBus === 'yes' ? selBg : '#fafafa', color: rsvpForm.shuttleBus === 'yes' ? selText : '#333' }}>{isEn ? 'Yes' : '이용 예정'}</button>
                        <button onClick={() => setRsvpForm({ ...rsvpForm, shuttleBus: 'no' })} className="flex-1 py-3 rounded-lg text-sm transition-all" style={{ background: rsvpForm.shuttleBus === 'no' ? selBg : '#fafafa', color: rsvpForm.shuttleBus === 'no' ? selText : '#333' }}>{isEn ? 'No' : '이용 안 함'}</button>
                      </div>
                    </div>
                  )}
                  {invitation.rsvpAfterPartyOption && rsvpForm.attendance === 'yes' && (
                    <div className="mb-4">
                      <p className="text-xs font-medium mb-2" style={{ color: '#333' }}>{invitation.rsvpOptionTitles?.afterParty?.trim() || (isEn ? 'After-party' : '애프터파티 참석 여부')}</p>
                      <div className="flex gap-2">
                        <button onClick={() => setRsvpForm({ ...rsvpForm, afterParty: 'yes' })} className="flex-1 py-3 rounded-lg text-sm transition-all" style={{ background: rsvpForm.afterParty === 'yes' ? selBg : '#fafafa', color: rsvpForm.afterParty === 'yes' ? selText : '#333' }}>{isEn ? 'Yes' : '참석'}</button>
                        <button onClick={() => setRsvpForm({ ...rsvpForm, afterParty: 'no' })} className="flex-1 py-3 rounded-lg text-sm transition-all" style={{ background: rsvpForm.afterParty === 'no' ? selBg : '#fafafa', color: rsvpForm.afterParty === 'no' ? selText : '#333' }}>{isEn ? 'No' : '불참'}</button>
                      </div>
                    </div>
                  )}
                  <textarea placeholder={invitation.rsvpMessagePlaceholder || (isEn ? 'Leave a Message (Optional)' : '축하 메시지 (선택)')} value={rsvpForm.message} onChange={(e) => setRsvpForm({ ...rsvpForm, message: e.target.value })} className="w-full p-3 rounded-lg mb-4 text-sm outline-none resize-none h-20" style={{ background: '#fafafa', color: '#333' }} />
                  <button onClick={handleRsvpSubmit} disabled={isSubmitting || !rsvpForm.name.trim() || !rsvpForm.attendance || (invitation.rsvpPhoneOption && rsvpForm.phone.length > 0 && rsvpForm.phone.length < 4) || (invitation.rsvpSideDetail && !!rsvpForm.side && !rsvpForm.sideDetail)} className="w-full py-3 rounded-lg text-sm transition-opacity" style={{ background: (themeColors as any).buttonBg || buttonBg, color: (themeColors as any).buttonOnText || '#fff', opacity: (!rsvpForm.name.trim() || !rsvpForm.attendance || (invitation.rsvpSideDetail && !!rsvpForm.side && !rsvpForm.sideDetail)) ? 0.4 : 1 }}>{isSubmitting ? (isEn ? 'Sending...' : '전송중...') : (isEn ? 'Confirm' : '전송하기')}</button>
                </>
              )}

              {/* Location Content */}
              {activeModal === 'location' && (
                <>
                  <div className="text-center mb-2">
                    <p className="text-sm font-medium mb-1" style={{ color: '#333' }}>{invitation.venue_name || (isEn ? 'Venue' : '예식장')}</p>
                    <p className="text-xs" style={{ color: '#aaa' }}>{invitation.venue_address || (isEn ? 'No address' : '주소를 입력해주세요')}</p>
                  </div>
                  <button onClick={() => copyToClipboard(invitation.venue_address || '')} className="w-full mb-4 py-2 rounded-lg text-xs" style={{ background: selBg + '66', color: '#333' }}>{isEn ? 'Copy Address' : '주소 복사'}</button>
                  {isEn ? (
                    <div className="grid grid-cols-1 gap-2 mb-4">
                      <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(invitation.venue_address || invitation.venue_name || '')}`} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center p-3 rounded-lg" style={{ background: '#fafafa' }}>
                        <div className="w-8 h-8 rounded-full flex items-center justify-center mb-1" style={{ background: '#4285F4' }}><span className="text-white text-xs font-bold">G</span></div>
                        <span className="text-[10px]" style={{ color: '#333' }}>Google Maps</span>
                      </a>
                    </div>
                  ) : (
                  <div className="grid grid-cols-3 gap-2 mb-4">
                    <a href={`https://map.naver.com/v5/search/${encodeURIComponent(invitation.venue_address || '')}`} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center p-3 rounded-lg" style={{ background: '#fafafa' }}>
                      <div className="w-8 h-8 rounded-full flex items-center justify-center mb-1" style={{ background: '#03C75A' }}><span className="text-white text-xs font-bold">N</span></div>
                      <span className="text-[10px]" style={{ color: '#333' }}>네이버지도</span>
                    </a>
                    <a href={`https://map.kakao.com/link/search/${encodeURIComponent(invitation.venue_address || '')}`} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center p-3 rounded-lg" style={{ background: '#fafafa' }}>
                      <div className="w-8 h-8 rounded-full flex items-center justify-center mb-1" style={{ background: '#FEE500' }}><span className="text-black text-xs font-bold">K</span></div>
                      <span className="text-[10px]" style={{ color: '#333' }}>카카오맵</span>
                    </a>
                    <a href={`tmap://search?name=${encodeURIComponent(invitation.venue_name || '')}`} className="flex flex-col items-center p-3 rounded-lg" style={{ background: '#fafafa' }}>
                      <div className="w-8 h-8 rounded-full flex items-center justify-center mb-1" style={{ background: '#4285F4' }}><span className="text-white text-xs font-bold">T</span></div>
                      <span className="text-[10px]" style={{ color: '#333' }}>티맵</span>
                    </a>
                  </div>
                  )}

                  {/* Transportation Tabs */}
                  {(() => {
                    const d = invitation.directions
                    const hasBusSeparate = !!(d?.bus || d?.subway)
                    const enabledExtraItems = (d?.extraItems || []).filter(item => item.enabled && item.text)
                    const hasLegacyExtra = !!(d?.extraInfoEnabled && d?.extraInfoText) && enabledExtraItems.length === 0
                    const tabs: { key: DirectionsTab; label: string; show: boolean }[] = [
                      { key: 'car' as DirectionsTab, label: isEn ? 'Car' : '자가용', show: !!d?.car },
                      ...(hasBusSeparate ? [
                        { key: 'bus' as DirectionsTab, label: isEn ? 'Bus' : '버스', show: !!d?.bus },
                        { key: 'subway' as DirectionsTab, label: isEn ? 'Subway' : '지하철', show: !!d?.subway },
                      ] : [
                        { key: 'publicTransport' as DirectionsTab, label: isEn ? 'Bus/Subway' : '버스/지하철', show: !!d?.publicTransport },
                      ]),
                      { key: 'train' as DirectionsTab, label: isEn ? 'Train' : '기차', show: !!d?.train },
                      { key: 'expressBus' as DirectionsTab, label: isEn ? 'Express Bus' : '고속버스', show: !!d?.expressBus },
                      // Legacy single extra info
                      ...(hasLegacyExtra ? [{ key: 'extraInfo' as DirectionsTab, label: d?.extraInfoTitle || (isEn ? 'More Info' : '추가 안내'), show: true }] : []),
                      // New multi extra items
                      ...enabledExtraItems.map((item, i) => ({
                        key: `extraInfo-${i}` as DirectionsTab,
                        label: item.title || (isEn ? 'More Info' : '추가 안내'),
                        show: true,
                      })),
                    ].filter(t => t.show)

                    return tabs.length > 1 ? (
                      <div className="flex rounded-lg overflow-hidden mb-3" style={{ background: '#fafafa' }}>
                        {tabs.map(tab => (
                          <button key={tab.key} onClick={() => setDirectionsTab(tab.key)} className="flex-1 py-2.5 text-[10px] transition-all" style={{ background: directionsTab === tab.key ? selBg : 'transparent', color: directionsTab === tab.key ? selText : '#777' }}>{tab.label}</button>
                        ))}
                      </div>
                    ) : null
                  })()}

                  <div className="rounded-lg p-4 mb-3" style={{ background: '#fafafa', minHeight: '80px' }}>
                    {directionsTab === 'car' && (
                      invitation.directions?.car ? (
                        <p className="text-xs leading-relaxed whitespace-pre-line" style={{ color: '#333' }}>{invitation.directions.car}</p>
                      ) : <p className="text-xs text-center py-4" style={{ color: themeColors.gray }}>자가용 정보가 없습니다</p>
                    )}
                    {directionsTab === 'publicTransport' && invitation.directions?.publicTransport && (
                      <p className="text-xs leading-relaxed whitespace-pre-line" style={{ color: '#333' }}>{invitation.directions.publicTransport}</p>
                    )}
                    {directionsTab === 'bus' && invitation.directions?.bus && (
                      <p className="text-xs leading-relaxed whitespace-pre-line" style={{ color: '#333' }}>{invitation.directions.bus}</p>
                    )}
                    {directionsTab === 'subway' && invitation.directions?.subway && (
                      <p className="text-xs leading-relaxed whitespace-pre-line" style={{ color: '#333' }}>{invitation.directions.subway}</p>
                    )}
                    {directionsTab === 'train' && invitation.directions?.train && (
                      <p className="text-xs leading-relaxed whitespace-pre-line" style={{ color: '#333' }}>{invitation.directions.train}</p>
                    )}
                    {directionsTab === 'expressBus' && invitation.directions?.expressBus && (
                      <p className="text-xs leading-relaxed whitespace-pre-line" style={{ color: '#333' }}>{invitation.directions.expressBus}</p>
                    )}
                    {directionsTab === 'extraInfo' && invitation.directions?.extraInfoText && (
                      <p className="text-xs leading-relaxed whitespace-pre-line" style={{ color: '#333' }}>{invitation.directions.extraInfoText}</p>
                    )}
                    {/* Multi extra items */}
                    {(() => {
                      const match = directionsTab.match(/^extraInfo-(\d+)$/)
                      if (!match) return null
                      const idx = parseInt(match[1], 10)
                      const enabledItems = (invitation.directions?.extraItems || []).filter(item => item.enabled && item.text)
                      const item = enabledItems[idx]
                      if (!item) return null
                      return <p className="text-xs leading-relaxed whitespace-pre-line" style={{ color: '#333' }}>{item.text}</p>
                    })()}
                  </div>
                </>
              )}

              {/* Account Content */}
              {activeModal === 'account' && (
                <>
                  {invitation.accountNotice && (
                    <p className="text-xs text-center mb-3 whitespace-pre-line leading-relaxed" style={{ color: themeColors.gray }}>{invitation.accountNotice}</p>
                  )}
                  {groomAccounts.length > 0 && (
                    <div className="mb-4">
                      <div className="flex items-center gap-2 mb-2"><span className="w-1.5 h-1.5 rounded-full bg-blue-500" /><p className="text-xs font-medium text-blue-700">{isEn ? "Groom's Side" : '신랑측'}</p></div>
                      <div className="space-y-2">
                        {groomAccounts.map((a, i) => (
                          <div key={i} className="p-3 rounded-xl bg-blue-50 border border-blue-100">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-medium text-blue-900">{a.role} {a.name}</span>
                              <button onClick={() => copyToClipboard(a.bank.account.replace(/[^0-9]/g, ''))} className="text-[10px] px-2.5 py-1 rounded-full bg-blue-100 text-blue-700">{isEn ? 'Copy' : '복사'}</button>
                            </div>
                            <p className="text-[10px] text-blue-600">{a.bank.holder}</p>
                            <p className="text-xs text-blue-800">{a.bank.bank} {a.bank.account}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {brideAccounts.length > 0 && (
                    <div className="mb-4">
                      <div className="flex items-center gap-2 mb-2"><span className="w-1.5 h-1.5 rounded-full bg-pink-500" /><p className="text-xs font-medium text-pink-700">{isEn ? "Bride's Side" : '신부측'}</p></div>
                      <div className="space-y-2">
                        {brideAccounts.map((a, i) => (
                          <div key={i} className="p-3 rounded-xl bg-pink-50 border border-pink-100">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-medium text-pink-900">{a.role} {a.name}</span>
                              <button onClick={() => copyToClipboard(a.bank.account.replace(/[^0-9]/g, ''))} className="text-[10px] px-2.5 py-1 rounded-full bg-pink-100 text-pink-700">{isEn ? 'Copy' : '복사'}</button>
                            </div>
                            <p className="text-[10px] text-pink-600">{a.bank.holder}</p>
                            <p className="text-xs text-pink-800">{a.bank.bank} {a.bank.account}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Share Content */}
              {activeModal === 'share' && (
                <>
                  <p className="text-center text-sm mb-4" style={{ color: '#333' }}>
                    {isEn ? 'Share this invitation' : '청첩장을 공유해보세요'}
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={handleKakaoShare}
                      className="flex flex-col items-center justify-center p-4 rounded-xl transition-all hover:scale-[1.02] active:scale-[0.98]"
                      style={{ background: '#FEE500' }}
                    >
                      <svg className="w-8 h-8 mb-2" viewBox="0 0 24 24" fill="#3C1E1E">
                        <path d="M12 3C6.477 3 2 6.463 2 10.691c0 2.643 1.765 4.966 4.412 6.286l-.893 3.27a.3.3 0 00.455.334l3.862-2.552c.67.097 1.357.148 2.055.148 5.523 0 10-3.463 10-7.777C22 6.463 17.523 3 12 3z" />
                      </svg>
                      <span className="text-xs font-medium" style={{ color: '#3C1E1E' }}>{isEn ? 'KakaoTalk' : '카카오톡 공유'}</span>
                    </button>

                    <button
                      onClick={handleCopyLink}
                      className="flex flex-col items-center justify-center p-4 rounded-lg transition-all hover:scale-[1.02] active:scale-[0.98]"
                      style={{ background: '#fafafa' }}
                    >
                      <svg className="w-8 h-8 mb-2" fill="none" stroke="#999" strokeWidth={1.5} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244" />
                      </svg>
                      <span className="text-xs font-medium" style={{ color: '#333' }}>{isEn ? 'Copy Link' : '링크 복사'}</span>
                    </button>
                  </div>

                  <div className="mt-4 p-3 rounded-lg" style={{ background: '#fafafa' }}>
                    <p className="text-[10px] text-center" style={{ color: '#777' }}>
                      {isEn ? <>Share via KakaoTalk<br />or copy the link to paste anywhere</> : <>카카오톡으로 친구들에게 청첩장을 공유하거나<br />링크를 복사하여 원하는 곳에 붙여넣기 하세요</>}
                    </p>
                  </div>
                </>
              )}
            </div>

            {/* Close Button */}
            <div className="p-4 pt-2 pb-6 flex-shrink-0">
              <button onClick={closeModal} className="w-full py-3 rounded-lg text-sm" style={{ background: (themeColors as any).buttonBg || buttonBgLight, color: (themeColors as any).buttonOnText || '#333' }}>{isEn ? 'Close' : '닫기'}</button>
            </div>
          </div>

          {/* Modal animation */}
          <style>{`
            @keyframes centerModalOpen {
              from { opacity: 0; }
              to { opacity: 1; }
            }
          `}</style>
        </>
      )}
    </>
  )
}
