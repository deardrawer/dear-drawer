'use client'

import { useEffect, useState, Suspense, useRef } from 'react'
import { animate, type AnimationPlaybackControls } from 'framer-motion'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/components/providers/AuthProvider'
import { Button } from '@/components/ui/button'
import FeedPreview from './FeedPreview'
import FeedWizardEditor from './wizard/FeedWizardEditor'
import ShareModal from '@/components/share/ShareModal'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import type { ImageSettings } from '@/store/editorStore'
import type { DdayPopupData } from '@/lib/ddayPopupTypes'
import DdayPopupOverlay from '@/components/dday/DdayPopupOverlay'
import { resolveKoreanFontFamily } from '@/app/editor/the-simple/fontOptions'
import '@/components/dday/dday-popup.css'
import dynamic from 'next/dynamic'
import type { PhoneIntroSettings } from '@/components/invitation/phone/PhoneLockIntro'

// THE PHONE 잠금화면 인트로 미리보기 — 누를 때만 불러옴
const PhoneLockIntro = dynamic(() => import('@/components/invitation/phone/PhoneLockIntro'), { ssr: false })

// Feed 에디터용 데이터 타입
export interface FeedInvitationData {
  id?: string

  // Display ID (e.g. "mj♥sy")
  displayId: string

  /** 프로필 아이디 아래 첫 줄 (비우면 '결혼합니다 💍') */
  profileHeadline?: string

  // Gallery preview count in All mode (3 or 6)
  galleryPreviewCount: 3 | 6

  // Gallery options (couple-controlled)
  gallery?: { zoomEnabled?: boolean }  // 라이트박스 사진 확대(줌) 허용 (기본 true)

  // Couple info
  groom: {
    name: string
    phone: string
    father: { name: string; phone: string; bank: { bank: string; account: string; holder: string; enabled: boolean } }
    mother: { name: string; phone: string; bank: { bank: string; account: string; holder: string; enabled: boolean } }
    bank: { bank: string; account: string; holder: string; enabled: boolean }
    profile: {
      image: string
      images?: string[]
      imageSettings?: ImageSettings
      imageSettingsArray?: ImageSettings[]
      intro: string
      subtitle: string
    }
  }
  bride: {
    name: string
    phone: string
    father: { name: string; phone: string; bank: { bank: string; account: string; holder: string; enabled: boolean } }
    mother: { name: string; phone: string; bank: { bank: string; account: string; holder: string; enabled: boolean } }
    bank: { bank: string; account: string; holder: string; enabled: boolean }
    profile: {
      image: string
      images?: string[]
      imageSettings?: ImageSettings
      imageSettingsArray?: ImageSettings[]
      intro: string
      subtitle: string
    }
  }

  // Wedding info
  wedding: {
    date: string
    time: string
    timeDisplay: string
    showDate?: boolean   // 날짜·시간 표시 (기본 true, 노웨딩 시 false)
    showVenue?: boolean  // 장소·오시는 길 표시 (기본 true)
    venue: {
      name: string
      hall: string
      address: string
    }
    directions: {
      car: string
      publicTransport: string
      train: string
      expressBus: string
      extraInfoEnabled?: boolean
      extraInfoTitle?: string
      extraInfoText?: string
      extraItems?: { id: string; emoji?: string; title: string; text: string; enabled: boolean }[]
    }
  }

  // Cover & profile
  media: {
    coverImage: string
    coverImages: string[]
    coverImageSettings?: ImageSettings
    coverImageSettingsArray?: ImageSettings[]
    /** 커버 사진별 중심점 (사진 주소 → 0~100%) — 하객 화면이 폰 비율과 상관없이 이 점을 기준으로 자름. 없으면 가운데 */
    coverImageFocus?: Record<string, { x: number; y: number }>
    profileAvatar?: string
    profileAvatarSettings?: ImageSettings
  }

  // Greeting (Bio)
  content: {
    greeting: string
    stories: {
      image: string                        // 레거시 (첫 번째 이미지)
      images?: string[]                    // 멀티 이미지 배열
      imageSettings?: ImageSettings        // 레거시 (첫 번째 이미지 설정)
      imageSettingsArray?: ImageSettings[]  // 멀티 이미지 설정
      caption: string
    }[]
    info: {
      dressCode: { title: string; content: string; enabled: boolean }
      photoShare: { title: string; content: string; buttonText: string; url: string; enabled: boolean }
      photoBooth: { title: string; content: string; enabled: boolean }
      flowerGift: { title: string; content: string; enabled: boolean }
      flowerChild: { title: string; content: string; enabled: boolean }
      wreath: { title: string; content: string; enabled: boolean }
      shuttle: { title: string; content: string; enabled: boolean }
      reception: { title: string; content: string; enabled: boolean }
      customItems: { id: string; emoji?: string; title: string; content: string; enabled: boolean }[]
      itemOrder?: string[]  // 안내사항 순서 (기본 키 + 커스텀 항목 id) — 없으면 기본 순서
    }
    thankYou: {
      title: string
      message: string
      caption: string
      sign: string
    }
    guestbookQuestions: string[]
  }

  // Photo rooms
  rooms: {
    title: string
    subtitle: string
    images: string[]
    imageSettings: ImageSettings[]
    galleryPreviewCount?: 3 | 6
  }[]

  // Accounts
  accounts: {
    groom: { bank: string; account: string; holder: string; enabled: boolean }[]
    bride: { bank: string; account: string; holder: string; enabled: boolean }[]
  }

  // Font style
  fontStyle: string

  // YouTube
  youtube: { enabled: boolean; title: string; url: string }

  // BGM
  bgm: { enabled: boolean; url: string; autoplay?: boolean }

  // RSVP
  rsvpEnabled: boolean
  rsvpDeadline: string
  rsvpAllowGuestCount: boolean
  rsvpMealOption?: boolean
  rsvpShuttleOption?: boolean
  rsvpAfterPartyOption?: boolean
  sharedRsvpEnabled?: boolean
  sharedRsvpShareTitle?: string
  sharedRsvpShareDesc?: string
  sharedRsvpShareImage?: string
  sharedRsvpPhoto?: string
  /** 별도 RSVP 링크 상단 사진 위치 조정 */
  sharedRsvpPhotoCrop?: { scale?: number; positionX?: number; positionY?: number; cropX?: number; cropY?: number; cropWidth?: number; cropHeight?: number; for?: string }
  rsvpPhoneOption?: boolean
  rsvpSideDetail?: boolean
  rsvpSideDetailOptions?: { groomSelf?: boolean; groomFather?: boolean; groomMother?: boolean; brideSelf?: boolean; brideFather?: boolean; brideMother?: boolean }
  rsvpMessagePlaceholder?: string
  rsvpNotice?: string

  // Post captions (인스타그램 포스트 하단 캡션)
  postCaptions?: {
    weddingInfo: string   // 오시는길 포스트
    guidance: string      // 안내사항 포스트
    account: string       // 마음전하실곳 포스트
  }

  // Section visibility
  sectionVisibility: {
    profile: boolean
    loveStory: boolean
    guestbook: boolean
    guidance: boolean
  }

  // D-Day 팝업
  ddayPopup?: DdayPopupData

  // THE PHONE 잠금화면 인트로 (선택) — 피드 커버 앞에 잠금화면(+ 비밀번호)
  phoneIntro?: PhoneIntroSettings

  // Share meta
  meta: {
    title: string
    description: string
    kakaoThumbnail: string
    kakaoThumbnailSettings?: { scale: number; positionX: number; positionY: number; cropX?: number; cropY?: number; cropWidth?: number; cropHeight?: number }
    kakaoThumbnailRatio?: '3:4' | '1:1' | '3:2'
    ogImage?: string
    ogImageSettings?: { scale: number; positionX: number; positionY: number; cropX?: number; cropY?: number; cropWidth?: number; cropHeight?: number }
  }

  // Slug
  slug?: string
}

const defaultData: FeedInvitationData = {
  displayId: '',
  galleryPreviewCount: 3,
  groom: {
    name: '신랑', phone: '',
    father: { name: '', phone: '', bank: { bank: '', account: '', holder: '', enabled: false } },
    mother: { name: '', phone: '', bank: { bank: '', account: '', holder: '', enabled: false } },
    bank: { bank: '', account: '', holder: '', enabled: false },
    profile: { image: '', intro: '', subtitle: '' },
  },
  bride: {
    name: '신부', phone: '',
    father: { name: '', phone: '', bank: { bank: '', account: '', holder: '', enabled: false } },
    mother: { name: '', phone: '', bank: { bank: '', account: '', holder: '', enabled: false } },
    bank: { bank: '', account: '', holder: '', enabled: false },
    profile: { image: '', intro: '', subtitle: '' },
  },
  wedding: {
    date: '2026-06-20', time: '12:00', timeDisplay: '오후 12시',
    showDate: true, showVenue: true,
    venue: { name: '더채플앳청담', hall: '그랜드볼룸', address: '' },
    directions: { car: '', publicTransport: '', train: '', expressBus: '' },
  },
  gallery: { zoomEnabled: false },
  media: { coverImage: '', coverImages: [] },
  content: {
    greeting: '소중한 분들을 초대합니다.\n\n서로 다른 두 사람이 만나\n하나의 길을 걸어가려 합니다.\n함께 축복해 주시면 감사하겠습니다.',
    stories: [],
    info: {
      dressCode: { title: '드레스코드 안내', content: '결혼식에 맞는 옷차림을 고민하지 않으셔도 괜찮아요.\n여러분이 가장 좋아하는 옷,\n가장 여러분다운 모습으로 오셔서\n함께 웃고 즐겨주신다면 그걸로 충분합니다.', enabled: false },
      photoShare: { title: '사진 공유', content: '결혼식에서 찍은 사진들을 공유해주세요!\n여러분의 시선으로 담긴 우리의 결혼식,\n소중한 추억으로 간직하겠습니다.', buttonText: '사진 공유하기', url: '', enabled: false },
      photoBooth: { title: '포토부스', content: '소중한 하루를 오래 기억할 수 있도록\n포토부스가 준비되어 있습니다.\n즐거운 추억을 사진으로 남겨주세요.', enabled: false },
      flowerGift: { title: '꽃 답례품 안내', content: '예식 후 하객분들께 감사의 마음을 전하기 위해\n계절의 꽃으로 만든 작은 꽃다발을 준비했습니다.\n소중한 발걸음에 대한 감사의 선물로 받아주세요.', enabled: false },
      flowerChild: { title: '화동 안내', content: '본 예식에는\n소중한 반려견 푸코가 화동으로 함께합니다.\n혹시 강아지를 무서워 하는 분이 계신다면\n너른 마음으로 양해부탁 드리겠습니다.', enabled: false },
      wreath: { title: '화환 안내', content: '마음만 감사히 받겠습니다.\n화환은 정중히 사양하오니\n너른 양해 부탁드립니다.', enabled: false },
      shuttle: { title: '셔틀버스 안내', content: '[출발 일시]\n0000년 0월 0일 (0요일) 오전 00시 00분 출발\n\n[탑승 장소]\n00시 00구 00역 0번 출구 앞\n\n[복귀 일시]\n예식 종료 후 오후 00시 00분 출발 예정', enabled: false },
      reception: { title: '피로연 안내', content: '먼 걸음이 어려우신 분들을 모시고자\n피로연 자리를 마련하였습니다.\n\n참석하시어 두 사람의 앞날을\n따뜻한 축복으로 함께해 주시면\n감사하겠습니다.', enabled: false },
      customItems: [],
    },
    thankYou: { title: 'THANK YOU', message: '소중한 자리에 함께해 주셔서\n진심으로 감사합니다.\n\n여러분의 축하와 응원이\n가장 큰 선물입니다.', caption: '축하해주셔서 감사합니다', sign: '' },
    guestbookQuestions: ['두 사람에게 축하 메시지를 남겨주세요'],
  },
  rooms: [
    { title: 'Studio', subtitle: '', images: [], imageSettings: [] as ImageSettings[], galleryPreviewCount: 3 as 3 | 6 },
    { title: 'Outdoor', subtitle: '', images: [], imageSettings: [] as ImageSettings[], galleryPreviewCount: 3 as 3 | 6 },
    { title: 'Traditional', subtitle: '', images: [], imageSettings: [] as ImageSettings[], galleryPreviewCount: 3 as 3 | 6 },
    { title: 'Casual', subtitle: '', images: [], imageSettings: [] as ImageSettings[], galleryPreviewCount: 3 as 3 | 6 },
  ],
  accounts: { groom: [], bride: [] },
  fontStyle: 'modern',
  youtube: { enabled: false, title: '', url: '' },
  bgm: { enabled: false, url: '', autoplay: true },
  rsvpEnabled: true,
  rsvpDeadline: '',
  rsvpAllowGuestCount: true,
  postCaptions: {
    weddingInfo: '우리의 특별한 날에 초대합니다 💌',
    guidance: '결혼식 안내사항을 알려드립니다 ✨',
    account: '전해주시는 축하와 응원, 오래도록 기억하겠습니다. 💛',
  },
  sectionVisibility: { profile: true, loveStory: true, guestbook: true, guidance: true },
  ddayPopup: { enabled: false, pages: [] },
  meta: { title: '', description: '', kakaoThumbnail: '' },
}

function FeedEditorContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { user, status } = useAuth()
  const editId = searchParams.get('id')
  const urlSlug = searchParams.get('slug') // 템플릿 시작 시 설정한 커스텀 URL
  const isAdminMode = searchParams.get('admin') === 'true'
  // 애플 디자인 시안 (시험) — 주소에 ?look=apple 붙였을 때만, 휴대폰 화면에서
  const appleLook = searchParams.get('look') === 'apple'

  // Admin 모드 헤더 구성
  const getAdminHeaders = (): Record<string, string> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (isAdminMode) {
      const adminPw = localStorage.getItem('admin_password')
      if (adminPw) headers['x-admin-password'] = adminPw
    }
    return headers
  }

  const [data, setData] = useState<FeedInvitationData>(defaultData)
  const [invitationId, setInvitationId] = useState<string | null>(editId)
  const [savedSlug, setSavedSlug] = useState<string | null>(urlSlug || null)
  const [isLoading, setIsLoading] = useState(!!editId)
  const [isSaving, setIsSaving] = useState(false)
  const [isDirty, setIsDirty] = useState(false)
  const [isPreviewOpen, setIsPreviewOpen] = useState(false)
  const [isShareModalOpen, setIsShareModalOpen] = useState(false)
  const [currentWizardStep, setCurrentWizardStep] = useState<number>(1)
  const wizardStepRef = useRef<number>(1) // 스텝 상태 보존용
  const [isMobile, setIsMobile] = useState(false)
  const [viewportW, setViewportW] = useState(1400) // 태블릿 미리보기 축소 계산용
  // 모바일 분할 뷰(미리보기+편집 동시): 상단 미리보기 비율 %
  const [splitRatio, setSplitRatio] = useState(45)
  const splitDragging = useRef(false)
  const splitStartY = useRef(0)
  const splitStartRatio = useRef(45)
  // 손잡이 탭 — 편집 칸을 완전히 내렸다(미리보기 꽉 차게) 다시 탭하면 원래 높이로. 끌면 그대로 높이 조절
  const splitMoved = useRef(false)
  const splitBefore = useRef(45)
  const [splitAnim, setSplitAnim] = useState(false)
  // ↓ 애플 디자인 시안(?look=apple)일 때만 — 누르는 순간 반응 · 스프링 · 관성 · 고무줄 · 도중에 잡기. 평소엔 기존 동작 그대로
  const appleLookRef = useRef(appleLook)
  appleLookRef.current = appleLook
  const [splitPressed, setSplitPressed] = useState(false)  // 손잡이를 누르는 순간 바로 반응
  const splitRatioRef = useRef(45)
  splitRatioRef.current = splitRatio
  const splitAnimRef = useRef<AnimationPlaybackControls | null>(null)
  const splitHistory = useRef<{ y: number; t: number }[]>([])
  const splitCaught = useRef(false)  // 움직이던 중에 잡았는지 — 그냥 놓으면 그 자리에 둠 (접기/펴기 아님)
  /** 스프링으로 목표 높이까지 — 지금 화면 값에서 출발, 손가락 속도(%/s)를 이어받음, 도중에 다시 잡을 수 있음 */
  const springSplitTo = (target: number, velocity = 0, bounce = 0) => {
    splitAnimRef.current?.stop()
    splitAnimRef.current = animate(splitRatioRef.current, target, {
      type: 'spring', bounce, duration: 0.35, velocity,
      onUpdate: (v) => setSplitRatio(v),
    })
  }
  useEffect(() => {
    // 끝(20% 위 · 100% 아래)을 넘으면 딱 멈추지 않고 점점 무겁게 따라옴 (고무줄)
    const rubber = (over: number) => (over * 100 * 0.55) / (100 + 0.55 * Math.abs(over))
    const onMove = (clientY: number) => {
      if (!splitDragging.current) return
      if (Math.abs(clientY - splitStartY.current) > 6) splitMoved.current = true
      if (!splitMoved.current) return
      if (!appleLookRef.current) {
        const delta = ((clientY - splitStartY.current) / window.innerHeight) * 100
        setSplitRatio(Math.min(100, Math.max(20, splitStartRatio.current + delta)))
        return
      }
      const now = performance.now()
      splitHistory.current.push({ y: clientY, t: now })
      while (splitHistory.current.length > 2 && now - splitHistory.current[0].t > 100) splitHistory.current.shift()
      const raw = splitStartRatio.current + ((clientY - splitStartY.current) / window.innerHeight) * 100
      const v = raw < 20 ? 20 - rubber(20 - raw) : raw > 100 ? 100 + rubber(raw - 100) : raw
      setSplitRatio(v)
    }
    const onEnd = () => {
      if (!splitDragging.current) return
      splitDragging.current = false
      setSplitPressed(false)
      if (!appleLookRef.current) {
        // 기존 동작 — 탭: 내리기 ↔ 올리기 (CSS 전환) / 끝 가까이(85% 넘게) 내리면 완전히 내려감
        if (!splitMoved.current) {
          setSplitAnim(true)
          setTimeout(() => setSplitAnim(false), 320)
          setSplitRatio(r => { if (r >= 100) return splitBefore.current; splitBefore.current = r; return 100 })
          return
        }
        setSplitRatio(r => { if (r > 85) { splitBefore.current = splitStartRatio.current >= 100 ? 45 : splitStartRatio.current; return 100 } return r })
        return
      }
      if (!splitMoved.current) {
        if (splitCaught.current) return
        // 탭 — 내리기 ↔ 올리기 (튀지 않는 스프링)
        const r = splitRatioRef.current
        if (r >= 99) springSplitTo(splitBefore.current)
        else { splitBefore.current = r; springSplitTo(100) }
        return
      }
      // 놓는 순간의 속도(%/s) → 멈출 곳을 미리 내다보고(관성) 가까운 자리로
      const h = splitHistory.current
      const a = h[0], b = h[h.length - 1]
      // 멈췄다가 놓으면(마지막 움직임이 80ms 넘게 전) 속도 0 — 그 자리에 그대로
      const vel = a && b && b.t > a.t && performance.now() - b.t < 80 ? (((b.y - a.y) / (b.t - a.t)) * 1000 / window.innerHeight) * 100 : 0
      const cur = splitRatioRef.current
      const projected = cur + (vel / 1000) * 0.995 / (1 - 0.995)
      // 놓은 뒤에도 던진 만큼 조금 더 미끄러져 멈춤 · 끝 가까이(85% 넘게) 가면 편집 칸이 완전히 내려감
      let target = Math.min(85, Math.max(20, projected))
      if (projected > 85) { splitBefore.current = splitStartRatio.current >= 100 ? 45 : splitStartRatio.current; target = 100 }
      // 휙 던졌을 때만 살짝 튕김
      springSplitTo(target, vel, Math.abs(vel) > 60 ? 0.15 : 0)
    }
    const tm = (e: TouchEvent) => { if (!splitDragging.current) return; e.preventDefault(); onMove(e.touches[0].clientY) }
    const mm = (e: MouseEvent) => onMove(e.clientY)
    document.addEventListener('touchmove', tm, { passive: false })
    document.addEventListener('touchend', onEnd)
    document.addEventListener('touchcancel', onEnd)
    document.addEventListener('mousemove', mm)
    document.addEventListener('mouseup', onEnd)
    return () => {
      document.removeEventListener('touchmove', tm)
      document.removeEventListener('touchend', onEnd)
      document.removeEventListener('touchcancel', onEnd)
      document.removeEventListener('mousemove', mm)
      document.removeEventListener('mouseup', onEnd)
    }
  }, [])
  // 휴대폰에서 탭하면 터치 뒤에 마우스 신호가 한 번 더 옴 — 그걸로 다시 접히지 않게 터치 직후의 마우스는 무시
  const splitLastTouch = useRef(0)
  const startSplitDrag = (clientY: number, touch = false) => {
    if (touch) splitLastTouch.current = Date.now()
    else if (Date.now() - splitLastTouch.current < 800) return
    // 움직이는 중에 다시 잡으면 그 자리에서 멈추고 손가락을 따라옴
    splitCaught.current = !!splitAnimRef.current && splitAnimRef.current.state === 'running'
    splitAnimRef.current?.stop()
    splitDragging.current = true
    splitMoved.current = false
    splitStartY.current = clientY
    splitStartRatio.current = splitRatioRef.current
    splitHistory.current = [{ y: clientY, t: performance.now() }]
    if (appleLookRef.current) setSplitPressed(true)
  }
  const [previewKey, setPreviewKey] = useState(0)
  const [isExitModalOpen, setIsExitModalOpen] = useState(false)
  const [pendingNavigation, setPendingNavigation] = useState<string | null>(null)
  const [ddayPreviewOpen, setDdayPreviewOpen] = useState(false)
  // 잠금화면 인트로 미리보기 — 누를 때마다 새로 (0 = 닫힘)
  const [phoneIntroPreview, setPhoneIntroPreview] = useState(0)
  // 하객 사진 공유 주소 — 켜 둔 커플이면 미리보기 잠금화면에도 카메라 버튼 (THE PHONE 에디터와 같음)
  const [photoShareHref, setPhotoShareHref] = useState<string | null>(null)
  useEffect(() => {
    if (!data.phoneIntro?.enabled || photoShareHref !== null) return
    let off = false
    fetch('/api/post-drawer/mine/guest-share').then(r => (r.ok ? r.json() as Promise<{ enabled?: boolean; slug?: string }> : null))
      .then(d => { if (!off) setPhotoShareHref(d?.enabled && d.slug ? `/photo/${d.slug}` : '') })
      .catch(() => { if (!off) setPhotoShareHref('') })
    return () => { off = true }
  }, [data.phoneIntro?.enabled, photoShareHref])

  // 나가기 방지 (미저장 변경사항이 있을 때)
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault()
        e.returnValue = '저장하지 않은 변경사항이 있습니다. 페이지를 떠나시겠습니까?'
        return e.returnValue
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isDirty])

  // 브라우저 뒤로가기 방지
  useEffect(() => {
    if (isDirty) {
      window.history.pushState(null, '', window.location.href)

      const handlePopState = () => {
        window.history.pushState(null, '', window.location.href)
        setIsExitModalOpen(true)
      }

      window.addEventListener('popstate', handlePopState)
      return () => window.removeEventListener('popstate', handlePopState)
    }
  }, [isDirty])

  // 모바일 감지
  useEffect(() => {
    const checkMobile = () => {
      const w = window.innerWidth
      setViewportW(w)
      setIsMobile(w < 640) // 640px 미만만 모바일. 태블릿은 데스크톱 2단
    }
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  // 태블릿(640~767px) 좌측 미리보기 자동 축소. 768px↑ 데스크톱은 1.0 → 동일.
  const previewScale = viewportW >= 768 ? 1 : Math.max(0.6, (viewportW - 340) / 440)
  const previewColW = Math.round(360 * previewScale + 80) // scale 1 → 440px

  // 기존 청첩장 불러오기
  useEffect(() => {
    if (status === 'loading') return

    if (editId) {
      setIsLoading(true)
      fetch(`/api/invitations/${editId}`, { headers: getAdminHeaders() })
        .then(async res => await res.json() as { invitation?: { content?: string; template_id?: string; slug?: string } })
        .then((result) => {
          if (result.invitation) {
            // 저장된 slug가 있으면 업데이트
            if (result.invitation.slug) {
              setSavedSlug(result.invitation.slug)
            }
            if (result.invitation.content) {
              try {
                const content = JSON.parse(result.invitation.content)
                setData({ ...defaultData, ...content })
              } catch (e) {
                console.error('Failed to parse content:', e)
              }
            }
          }
        })
        .catch(err => console.error('Failed to load:', err))
        .finally(() => setIsLoading(false))
    }
  }, [editId, status])

  // 데이터 업데이트
  const updateData = (updates: Partial<FeedInvitationData>) => {
    setData(prev => ({ ...prev, ...updates }))
    setIsDirty(true)
  }

  // 중첩 필드 업데이트
  const updateNestedData = (path: string, value: unknown) => {
    setData(prev => {
      const newData = { ...prev }
      const keys = path.split('.')
      let current: Record<string, unknown> = newData

      for (let i = 0; i < keys.length - 1; i++) {
        const child = current[keys[i]]
        // 배열은 배열로 복사, 객체는 객체로 복사
        current[keys[i]] = Array.isArray(child)
          ? [...child]
          : { ...(child as Record<string, unknown>) }
        current = current[keys[i]] as Record<string, unknown>
      }

      current[keys[keys.length - 1]] = value
      return newData
    })
    setIsDirty(true)
  }

  // 저장 (silent: true일 때 alert 표시하지 않고, 에러 시 throw)
  const handleSave = async (silent = false) => {
    if (!user && !isAdminMode) {
      // 게스트 모드: sessionStorage에 드래프트 저장 후 로그인 이동
      try {
        sessionStorage.setItem('editor_draft_feed', JSON.stringify(data))
      } catch { /* 무시 */ }
      const currentUrl = window.location.pathname + window.location.search
      router.push(`/login?redirect=${encodeURIComponent(currentUrl)}`)
      throw new Error('로그인이 필요합니다.')
    }

    // 신랑/신부 이름 필수 검증
    const groomName = data.groom.name.trim()
    const brideName = data.bride.name.trim()
    if (!groomName || !brideName) {
      const msg = '신랑/신부 이름을 모두 입력해주세요.'
      if (!silent) alert(msg)
      throw new Error(msg)
    }

    setIsSaving(true)

    try {
      const payload: Record<string, unknown> = {
        template_id: 'narrative-exhibit',
        groom_name: data.groom.name,
        bride_name: data.bride.name,
        wedding_date: data.wedding.date,
        wedding_time: data.wedding.timeDisplay,
        venue_name: data.wedding.venue.name,
        venue_address: data.wedding.venue.address,
        venue_hall: data.wedding.venue.hall,
        content: JSON.stringify(data),
      }

      // 새 청첩장 생성 시 slug 포함
      if (!invitationId && urlSlug) {
        payload.slug = urlSlug
      }

      let response
      if (invitationId) {
        response = await fetch(`/api/invitations/${invitationId}`, {
          method: 'PUT',
          headers: getAdminHeaders(),
          body: JSON.stringify(payload),
        })
      } else {
        response = await fetch('/api/invitations', {
          method: 'POST',
          headers: getAdminHeaders(),
          body: JSON.stringify(payload),
        })
      }

      const result = await response.json() as { error?: string; invitation?: { id: string } }

      if (!response.ok) {
        throw new Error(result.error || '저장에 실패했습니다.')
      }

      if (!invitationId && result.invitation?.id) {
        setInvitationId(result.invitation.id)
        // URL 업데이트
        const adminParam = isAdminMode ? '&admin=true' : ''
        window.history.replaceState({}, '', `/editor/feed?id=${result.invitation.id}${adminParam}`)
      }

      setIsDirty(false)

      // GTM 이벤트: 저장 성공
      if (typeof window !== 'undefined' && window.dataLayer) {
        window.dataLayer.push({
          event: 'invitation_save',
          template_id: 'narrative-exhibit',
          is_new: !invitationId,
        })
      }

      if (!silent) alert('저장되었습니다!')
    } catch (error) {
      console.error('Save error:', error)
      if (!silent) alert(error instanceof Error ? error.message : '저장에 실패했습니다.')
      throw error
    } finally {
      setIsSaving(false)
    }
  }

  // Open share modal
  const handleShare = () => {
    if (!invitationId) {
      alert('공유하려면 먼저 저장해주세요.')
      return
    }

    // GTM 이벤트: 공유 클릭
    if (typeof window !== 'undefined' && window.dataLayer) {
      window.dataLayer.push({
        event: 'share_click',
        template_id: 'narrative-exhibit',
      })
    }

    setIsShareModalOpen(true)
  }

  // Slug 변경 핸들러
  const handleSlugChange = async (newSlug: string) => {
    if (!invitationId) {
      throw new Error('저장 후 주소를 변경할 수 있습니다.')
    }

    const response = await fetch(`/api/invitations/${invitationId}/slug`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug: newSlug }),
    })

    if (!response.ok) {
      const result = await response.json() as { error?: string }
      throw new Error(result.error || '슬러그 변경에 실패했습니다.')
    }

    setSavedSlug(newSlug)
  }

  // 기존 청첩장 편집 시에만 로그인 필수 (새 청첩장은 게스트 모드 허용, admin 모드 제외)
  if (status === 'unauthenticated' && editId && !isAdminMode) {
    const currentUrl = window.location.pathname + window.location.search
    router.replace(`/login?redirect=${encodeURIComponent(currentUrl)}`)
    return null
  }

  if (status === 'loading' || (editId && isLoading)) {
    return (
      <div className="ed-ui h-screen flex items-center justify-center bg-white">
        <div className="animate-spin rounded-full h-6 w-6 border border-gray-300 border-t-gray-900" />
      </div>
    )
  }

  return (
    <div className={`ed-ui ed-feed h-screen flex flex-col theme-neu${appleLook && isMobile ? ' ed-apple' : ''}`}>
      {/* 애플 디자인 시안(?look=apple) — 평소 화면엔 영향 없음 */}
      {appleLook && <style>{`
        /* 누르는 순간 바로 살짝 눌림 (손을 뗄 때가 아니라) */
        .ed-apple button, .ed-apple a { -webkit-tap-highlight-color: transparent; }
        .ed-apple button:not(:disabled):not(.ed-preview *) { transition: transform 160ms cubic-bezier(.2,.8,.2,1), color .15s, background-color .15s, border-color .15s, opacity .15s, box-shadow .15s; }
        .ed-apple button:not(:disabled):not(.ed-preview *):active { transform: scale(0.97); transition-duration: 60ms; }
        /* 에디터 기본 스타일(globals.css)과 같은 층에 넣어야 덮어써짐 */
        @layer components {
          /* ── 애플 디자인 시안 (?look=apple) — 위: 옅은 바탕 위에 미리보기가 떠 있고, 아래: 편집 칸이 흰 시트로 올라옴 */
          .ed-apple { background: #F3F1EE; }
          .ed-apple.theme-neu .editor-header { background: rgba(243,241,238,.82) !important; border-bottom: none !important; }
          .ed-apple .ed-canvas { background: #F3F1EE; }
          .ed-apple .ed-canvas .ed-preview { border-color: transparent !important; box-shadow: 0 1px 2px rgba(44,40,36,.06), 0 10px 30px -6px rgba(44,40,36,.16) !important; }
          .ed-apple .ed-grabber { background: #fff !important; border: none !important; box-shadow: 0 -6px 20px -8px rgba(44,40,36,.14); position: relative; z-index: 2; }
          .ed-apple .ed-grabber > div { height: 5px !important; }
          .ed-apple .ed-sheet { background: #fff; position: relative; z-index: 1; }
          /* 탭 아래 딱딱한 선 대신 — 내용이 탭 밑으로 들어가는 자리만 살짝 흐려짐 */
          .ed-apple.theme-neu .wizard-sticky-header { border-bottom: none !important; position: relative; z-index: 3; background: #fff !important; }
          .ed-apple.theme-neu .wizard-sticky-header::after { content: ''; position: absolute; left: 0; right: 0; top: 100%; height: 14px; pointer-events: none; background: linear-gradient(#fff, rgba(255,255,255,0)); }
          /* 글자 — 작은 글자는 자간 0, 큰 제목은 조이고 행간 좁게 */
          .ed-apple.theme-neu .neu-tab { letter-spacing: 0 !important; font-size: 12.5px !important; }
          .ed-apple .ed-sheet h2 { letter-spacing: -0.03em !important; line-height: 1.2 !important; }
          .ed-apple .ed-sheet label { letter-spacing: -0.01em !important; }
          .ed-apple .ed-guide-box { display: none; }
        }
      `}</style>}
      {/* Header */}
      <header className="h-12 sm:h-14 editor-header flex items-center justify-between px-3 sm:px-6 shrink-0">
        <div className="flex items-center gap-2 sm:gap-4">
          <Link href="/">
            <img src="/logo.png" alt="Dear Drawer" className="h-5 sm:h-6 w-auto" />
          </Link>
          <div className="hidden sm:block h-4 w-px bg-gray-200" />
          <span className="hidden sm:inline text-sm text-gray-400 font-light tracking-wide">
            FEED 청첩장
            {isDirty && <span className="ml-2 text-gray-600">• 미저장</span>}
          </span>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          {/* 미리보기 버튼 */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsPreviewOpen(true)}
            className="neu-btn text-gray-600 text-xs tracking-wide"
          >
            <svg className="w-4 h-4 sm:mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            <span className="hidden sm:inline">미리보기</span>
          </Button>
          {/* 데스크탑: 공유 버튼 */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleShare}
            className="hidden sm:flex neu-btn text-gray-600 text-xs tracking-wide"
          >
            <svg
              className="w-4 h-4 mr-2"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
              />
            </svg>
            공유
          </Button>
          <Button
            size="sm"
            disabled={isSaving}
            onClick={() => handleSave()}
            className="neu-btn-primary rounded-xl text-xs tracking-wide"
          >
            {isSaving ? (
              <>
                <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full sm:mr-2" />
                <span className="hidden sm:inline">저장 중</span>
              </>
            ) : (
              <>
                <svg className="w-4 h-4 sm:mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                </svg>
                <span className="hidden sm:inline">저장</span>
              </>
            )}
          </Button>
        </div>
      </header>

      {/* Main Editor Area - 페이지 레벨 스크롤 */}
      <div id="feed-editor-scroll-container" className="flex-1 overflow-y-scroll editor-scroll-area">
        <div className="w-full max-w-[1400px] mx-auto">
          <div className={`flex ${isMobile ? 'flex-col' : ''}`} style={isMobile ? { height: 'calc(100dvh - 48px)' } : undefined}>
            {/* Preview - 왼쪽 sticky 고정, 카드형 디바이스 프리뷰 (데스크탑) */}
            {!isMobile && (
              <div className="sticky top-0 overflow-hidden editor-panel m-4 mr-0 flex justify-center items-center" style={{ width: `${previewColW}px`, minWidth: `${previewColW}px`, height: 'calc(100vh - 88px)' }}>
                <div className="ed-preview relative w-[360px] shadow-2xl bg-white overflow-hidden border border-gray-200" style={{ height: '710px', transform: `scale(${previewScale}) translateZ(0)`, transformOrigin: 'center top' }}>
                  <div className="h-full overflow-y-auto" style={{ WebkitOverflowScrolling: 'touch' }}>
                    <FeedPreview data={data} />
                  </div>
                  {phoneIntroPreview && data.phoneIntro?.enabled && (
                    <PhoneLockIntro
                      key={phoneIntroPreview}
                      position="absolute"
                      settings={data.phoneIntro}
                      names={{ groom: data.groom.name, bride: data.bride.name }}
                      wedding={data.wedding}
                      coverImage={data.media.coverImages?.[0] || data.media.coverImage}
                      cameraHref={photoShareHref || null}
                      bodyFont={data.fontStyle || 'modern'}
                      avatar={{ src: data.media.profileAvatar || undefined, crop: data.media.profileAvatarSettings || null }}
                      handle={data.displayId}
                      onDone={() => setPhoneIntroPreview(0)}
                    />
                  )}
                  {ddayPreviewOpen && data.ddayPopup?.enabled && (
                    <DdayPopupOverlay
                      data={data.ddayPopup}
                      weddingDate={data.wedding.date}
                      isPreview
                      onDismiss={() => setDdayPreviewOpen(false)}
                      style={{ position: 'absolute', inset: 0, zIndex: 60 }}
                      fontFamily={resolveKoreanFontFamily(data.fontStyle)}
                    />
                  )}
                </div>
              </div>
            )}

            {/* 모바일: 미리보기 모드 (항상 마운트, CSS로 숨김) */}
            {isMobile && (
              <div className="ed-canvas w-full flex flex-col items-center relative overflow-hidden" style={{ height: appleLook ? `calc(${Math.min(splitRatio, 100)}% - ${(Math.min(splitRatio, 100) / 100) * 20}px)` : splitRatio >= 100 ? 'calc(100% - 20px)' : `${splitRatio}%`, flexShrink: 0, transform: 'translateZ(0)', transition: !appleLook && splitAnim ? 'height 0.3s cubic-bezier(0.32, 0.72, 0, 1)' : undefined }}>
                <button
                  onClick={() => setPreviewKey(k => k + 1)}
                  className="absolute top-3 right-3 z-10 p-1.5 rounded-full bg-black/5 hover:bg-black/10 active:bg-black/15 transition-colors"
                  title="애니메이션 다시보기"
                >
                  <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </button>
                <div className="ed-preview relative w-[320px] shadow-2xl bg-white overflow-hidden border border-gray-200 flex-1" style={{ maxHeight: splitRatio >= 100 ? undefined : '630px', transform: 'translateZ(0)' }}>
                  <div className="h-full overflow-y-auto" style={{ WebkitOverflowScrolling: 'touch' }}>
                    <FeedPreview key={previewKey} data={data} />
                  </div>
                  {phoneIntroPreview && data.phoneIntro?.enabled && (
                    <PhoneLockIntro
                      key={phoneIntroPreview}
                      position="absolute"
                      // 편집 칸을 완전히 내렸을 때 미리보기 높이(화면 - 위 막대 48 - 손잡이 20)에 맞춰 고정 — 편집 칸이 올라오면 아래가 덮임
                      screenHeight={typeof window !== 'undefined' ? window.innerHeight - 68 : undefined}
                      settings={data.phoneIntro}
                      names={{ groom: data.groom.name, bride: data.bride.name }}
                      wedding={data.wedding}
                      coverImage={data.media.coverImages?.[0] || data.media.coverImage}
                      cameraHref={photoShareHref || null}
                      bodyFont={data.fontStyle || 'modern'}
                      avatar={{ src: data.media.profileAvatar || undefined, crop: data.media.profileAvatarSettings || null }}
                      handle={data.displayId}
                      onDone={() => setPhoneIntroPreview(0)}
                    />
                  )}
                  {ddayPreviewOpen && data.ddayPopup?.enabled && (
                    <DdayPopupOverlay
                      data={data.ddayPopup}
                      weddingDate={data.wedding.date}
                      isPreview
                      onDismiss={() => setDdayPreviewOpen(false)}
                      style={{ position: 'absolute', inset: 0, zIndex: 60 }}
                      fontFamily={resolveKoreanFontFamily(data.fontStyle)}
                    />
                  )}
                </div>
              </div>
            )}

                {/* 모바일: 분할 드래그 핸들 */}
                {isMobile && (
                  <div
                    className="ed-grabber w-full flex items-center justify-center bg-gray-100 border-y border-gray-200 cursor-row-resize touch-none select-none"
                    style={{ height: '20px', flexShrink: 0 }}
                    onTouchStart={(e) => startSplitDrag(e.touches[0].clientY, true)}
                    onMouseDown={(e) => startSplitDrag(e.clientY)}
                  >
                    {appleLook
                      ? <div className="h-1 rounded-full" style={{ width: splitPressed ? 52 : 40, background: splitPressed ? '#6B7280' : '#9CA3AF', transition: 'width 120ms ease-out, background-color 120ms ease-out' }} />
                      : <div className="w-10 h-1 rounded-full bg-gray-400" />}
                  </div>
                )}

            {/* Edit Panel - 오른쪽 (데스크탑) / 전체 (모바일 편집 모드) */}
            <div className={`${isMobile ? 'ed-sheet w-full' : 'flex-1 flex flex-col overflow-hidden editor-panel m-4 ml-3.5'}`} style={isMobile ? { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' as const, overflow: 'hidden' } : { height: 'calc(100vh - 88px)' }}>
                <FeedWizardEditor
                  data={data}
                  updateData={updateData}
                  updateNestedData={updateNestedData}
                  invitationId={invitationId}
                  slug={savedSlug || urlSlug || (invitationId ? invitationId : null)}
                  onSave={() => handleSave(true)}
                  onSlugChange={handleSlugChange}
                  initialStep={wizardStepRef.current as 1 | 2 | 3 | 4 | 5 | 6}
                  onStepChange={(step) => {
                    setCurrentWizardStep(step)
                    wizardStepRef.current = step
                  }}
                  onDdayPreview={() => setDdayPreviewOpen(true)}
                  onPhoneIntroPreview={() => setPhoneIntroPreview(n => n + 1)}
                  onShareStatus={d => setPhotoShareHref(d?.enabled && d.slug ? `/photo/${d.slug}` : '')}
                />
              </div>
          </div>
        </div>
      </div>

      {/* Full Preview Modal */}
      {isPreviewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <button
            onClick={() => setIsPreviewOpen(false)}
            className="absolute top-6 right-6 z-10 p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
          >
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          <div className="relative w-[390px] h-[844px] overflow-hidden bg-white rounded-lg shadow-2xl" style={{ transform: 'translateZ(0)' }}>
            <div className="h-full overflow-y-auto">
              <FeedPreview data={data} />
            </div>
          </div>
        </div>
      )}

      {/* Share Modal */}
      {invitationId && (
        <ShareModal
          open={isShareModalOpen}
          onOpenChange={setIsShareModalOpen}
          invitationId={invitationId}
          currentSlug={savedSlug || undefined}
          onSlugChange={setSavedSlug}
          groomName={data.groom.name}
          brideName={data.bride.name}
          weddingDate={data.wedding.date}
          weddingTime={data.wedding.timeDisplay}
          venueName={data.wedding.venue.name}
          venueAddress={data.wedding.venue.address}
          thumbnailUrl={data.meta.kakaoThumbnail || data.media.coverImage || ''}
          shareTitle={data.meta.title}
          shareDescription={data.meta.description}
          templateType="our"
          kakaoImageRatio={data.meta.kakaoThumbnailRatio}
          sharedRsvpEnabled={data.sharedRsvpEnabled}
        />
      )}

      {/* 모바일: 분할 뷰로 대체 (하단 탭바 제거) */}

      {/* 나가기 확인 모달 */}
      {isExitModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full mx-4 shadow-xl">
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 text-center">
                저장하지 않은 변경사항이 있어요
              </h3>
              <p className="text-sm text-gray-500 text-center mt-2">
                지금 나가면 작업한 내용이 사라집니다.
              </p>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setIsExitModalOpen(false)}
                className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
              >
                계속 편집
              </button>
              <button
                onClick={() => {
                  setIsDirty(false)
                  setIsExitModalOpen(false)
                  if (pendingNavigation) {
                    router.push(pendingNavigation)
                  } else {
                    router.back()
                  }
                }}
                className="flex-1 px-4 py-2.5 bg-[var(--ed-accent,#7A5A44)] text-white rounded-lg hover:bg-[#684B38] transition-colors font-medium"
              >
                저장 안 함
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function EditorErrorFallback({ resetError }: { resetError: () => void }) {
  return (
    <div className="ed-ui h-screen flex items-center justify-center bg-white">
      <div className="max-w-md w-full p-8 text-center">
        <div className="w-16 h-16 mx-auto mb-6 bg-rose-100 rounded-full flex items-center justify-center">
          <svg className="w-8 h-8 text-rose-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h2 className="text-xl font-medium text-gray-900 mb-2">에디터 오류</h2>
        <p className="text-gray-600 mb-6">에디터를 불러오는 중 문제가 발생했습니다.</p>
        <div className="flex gap-3 justify-center">
          <button onClick={resetError} className="px-5 py-2.5 bg-rose-500 text-white rounded-lg hover:bg-rose-600 transition-colors">
            다시 시도
          </button>
          <Link href="/">
            <button className="px-5 py-2.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors">
              홈으로
            </button>
          </Link>
        </div>
      </div>
    </div>
  )
}

export default function FeedEditorPage() {
  return (
    <ErrorBoundary fallback={<EditorErrorFallback resetError={() => window.location.reload()} />}>
      <Suspense fallback={
        <div className="ed-ui h-screen flex items-center justify-center bg-white">
          <div className="animate-spin rounded-full h-6 w-6 border border-gray-300 border-t-gray-900" />
        </div>
      }>
        <FeedEditorContent />
      </Suspense>
    </ErrorBoundary>
  )
}
