'use client'

import { useEffect, useState, Suspense, useRef } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/components/providers/AuthProvider'
import { Button } from '@/components/ui/button'
import ParentsPreview from './ParentsPreview'
import ParentsWizardEditor from './wizard/ParentsWizardEditor'
import ShareModal from '@/components/share/ShareModal'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { type ColorThemeId } from '@/components/parents/types'
import type { DdayPopupData } from '@/lib/ddayPopupTypes'
import DdayPopupOverlay from '@/components/dday/DdayPopupOverlay'
import { resolveKoreanFontFamily } from '@/app/editor/the-simple/fontOptions'
import '@/components/dday/dday-popup.css'

// 타임라인 아이템 타입
export interface TimelineItem {
  year: string
  description: string
  imageUrl: string  // 기존 호환성
  image?: {         // 크롭 데이터 포함
    url: string
    cropX: number
    cropY: number
    cropWidth: number
    cropHeight: number
  }
}

// 지하철 노선 정보
export interface SubwayLine {
  line: string
  station: string
  exit: string
}

// 셔틀버스 정보 타입
export interface ShuttleInfo {
  enabled: boolean
  departureDate: string
  departureTime: string
  departureLocation: string
  returnTime: string
  vehicleNumber: string
  notes: string[]
  image?: ImageCropData  // 안내 사진 (선택)
}

// 이미지 크롭 데이터 타입
export interface ImageCropData {
  url: string
  cropX: number      // 크롭 영역 X 시작점 (0~1)
  cropY: number      // 크롭 영역 Y 시작점 (0~1)
  cropWidth: number  // 크롭 영역 너비 (0~1)
  cropHeight: number // 크롭 영역 높이 (0~1)
}

// Parents 에디터용 스토어 타입
export interface ParentsInvitationData {
  // 기본 정보
  id?: string

  // 부모님 정보 (보내는 사람)
  sender: {
    side: 'groom' | 'bride'
    fatherName: string
    motherName: string
    fatherDeceased?: boolean
    motherDeceased?: boolean
    signature: string // "아버지 이○○ · 어머니 김○○ 올림"
  }

  // 신랑신부 정보
  groom: {
    lastName: string  // 성
    firstName: string // 이름
    nameEn?: string   // 영문 이름 (비우면 자동 로마자)
    fatherName: string
    motherName: string
    fatherDeceased?: boolean
    motherDeceased?: boolean
    parentsHidden?: boolean
  }
  bride: {
    lastName: string  // 성
    firstName: string // 이름
    nameEn?: string   // 영문 이름 (비우면 자동 로마자)
    fatherName: string
    motherName: string
    fatherDeceased?: boolean
    motherDeceased?: boolean
    parentsHidden?: boolean
  }

  // 고인 표시 스타일
  deceasedDisplayStyle?: 'hanja' | 'flower'

  // 결혼식 정보
  wedding: {
    date: string
    time: string
    timeDisplay: string
    showDate?: boolean   // 날짜·시간 표시 (기본 true)
    showVenue?: boolean  // 장소·오시는 길 표시 (기본 true)
    venue: {
      name: string
      hall: string
      address: string
    }
    directions: {
      bus: {
        enabled: boolean
        lines: string
        stop: string
      }
      subway: {
        enabled: boolean
        line: string
        station: string
        exit: string
        walk: string
        lines?: SubwayLine[]
      }
      expressBus: {
        enabled: boolean
        route: string
        stop: string
        note: string
        stops?: { stop: string; note: string }[]
      }
      train: {
        enabled: boolean
        line: string
        station: string
        note: string
        stations?: { station: string; note: string }[]
      }
      parking: {
        enabled: boolean
        capacity: string
        free: string
        note: string
      }
      shuttle: {
        enabled: boolean
        location: string
        departureTime: string
        returnTime: string
        note: string
      }
      extraInfoEnabled: boolean
      extraInfoText: string
    }
  }

  // 봉투 설정
  envelope: {
    message: string[] // 봉투 안 메시지
    defaultGreeting: string // 기본 인사말 (게스트 개인화 없을 때)
    backgroundImage?: string // 봉투 배경 이미지 URL
    backgroundImageSettings?: { // 배경 이미지 크롭 설정
      scale: number
      positionX: number
      positionY: number
      cropX?: number
      cropY?: number
      cropWidth?: number
      cropHeight?: number
    }
    hintTextColor?: string // 안내 문구 글자색
    textOnly?: boolean // 첫 화면 사진 없이 글자만 (기본: 사진 사용)
    letterBg?: string // 편지 화면 배경: white | gray | ink | point | #RRGGBB (기본 흰색)
    headline?: string // 첫 화면 자녀 문장 (비우면 자동 문구)
  }

  // 본문 인사말
  greeting: string
  greetingTitle?: string  // 인사말 제목 (비우면 기본 문구)

  // 타임라인
  timelineEnabled: boolean
  timelineTitle?: string  // 타임라인 제목 — 한 번도 안 건드리면(undefined) 기본 문구, 지우면('') 안 보임
  timelineCaption?: string  // 타임라인 제목 위 작은 문구 — 같은 규칙 (기본 '우리 가족의 시간')
  timelineStyle?: 'list' | 'frame'  // 가족 스토리 모양 — 기본(사진 + 글 목록) / 액자(스크롤하면 액자 안에서 한 장씩)
  timelineRibbon?: boolean  // 액자 아래 리본 (기본 켬)
  timeline: TimelineItem[]

  // 메인 이미지 (크롭 정보 포함)
  mainImage: ImageCropData
  mainImageFrame?: string  // 메인사진 프레임 옵션 (C안에서는 사용 안 함, 저장값만 유지)
  mainPhotoShape?: 'basic' | 'bleed' | 'arch' | 'mat'  // C안 사진 모양 (기본 basic)
  coupleHeadline?: string  // 커플 이름 위 커스텀 문구
  coupleShowLastName?: boolean
  coupleConnector?: 'and' | 'heart'

  // 갤러리 (크롭 정보 포함)
  gallery: {
    images: ImageCropData[]
    zoomEnabled?: boolean  // 라이트박스 사진 확대(줌) 허용 (기본 true)
  }

  // 결혼식 안내
  weddingInfo: {
    enabled: boolean
    // 꽃 답례품
    flowerGift: {
      enabled: boolean
      content: string
      image?: ImageCropData  // 안내 사진 (선택)
    }
    // 화환 안내
    wreath: {
      enabled: boolean
      content: string
      image?: ImageCropData  // 안내 사진 (선택)
    }
    // 화동 안내
    flowerChild: {
      enabled: boolean
      content: string
      image?: ImageCropData  // 안내 사진 (선택)
    }
    // 피로연 안내
    reception: {
      enabled: boolean
      content: string
      venue: string
      datetime: string
      image?: ImageCropData  // 안내 사진 (선택)
    }
    // 포토부스 안내
    photoBooth: {
      enabled: boolean
      content: string
      image?: ImageCropData  // 안내 사진 (선택)
    }
    // 셔틀버스
    shuttle: ShuttleInfo
    // 항목 순서
    itemOrder: string[]
    // 사용자 정의 안내 항목
    customItems?: { id?: string; enabled?: boolean; title?: string; content?: string; emoji?: string; image?: ImageCropData }[]
  }

  // 계좌 안내
  accounts: {
    enabled: boolean
    list: {
      name: string
      bank: string
      accountNumber: string
    }[]
  }

  // 유튜브 영상
  youtube?: {
    enabled: boolean
    title: string
    url: string
  }

  // 배경음악
  bgm: {
    enabled: boolean
    url: string
    autoplay: boolean
  }

  // D-Day 팝업
  ddayPopup?: DdayPopupData

  // 공유 메타 정보
  meta: {
    title: string
    description: string
    kakaoThumbnail: string | ImageCropData
    kakaoThumbnailRatio?: '3:4' | '1:1' | '3:2'
    ogImage: string
    ogImageSettings?: {
      scale: number
      positionX: number
      positionY: number
      cropX?: number
      cropY?: number
      cropWidth?: number
      cropHeight?: number
    }
  }

  // RSVP
  rsvpEnabled?: boolean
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
  rsvpSideOption?: boolean
  rsvpPhoneOption?: boolean
  rsvpSideDetail?: boolean
  rsvpSideDetailOptions?: { groomSelf?: boolean; groomFather?: boolean; groomMother?: boolean; brideSelf?: boolean; brideFather?: boolean; brideMother?: boolean }
  rsvpMessagePlaceholder?: string
  rsvpCaption?: string  // 참석 여부 창 작은 문구 — undefined 면 기본, '' 면 숨김
  rsvpTitle?: string  // 참석 여부 창 제목 — 같은 규칙 (줄바꿈 가능)
  rsvpNotice?: string

  // 디자인
  colorTheme: ColorThemeId
  fontStyle: 'elegant' | 'soft' | 'classic' | 'brush' | 'modern' | 'friendly' | 'ridibatang' | 'gangwon' | 'okticon'
  headingFont?: string  // 메인(제목) 서체 id (비우면 조선일보명조)
  captionColor?: string // 부제 색 (비우면 포인트 색 또는 보조 회색)
  titleColor?: string   // 제목 색 (비우면 먹색)
  sectionBaseColor?: string  // C안 기본 배경 (비우면 흰색)
  sectionTintColor?: string  // C안 틴티드 배경 (비우면 자동)
  tintedSections?: string[]  // 틴티드 배경 섹션 키 (기본 없음)
  customPrimaryColor?: string
  customAccentColor?: string
  customBackgroundColor?: string
  customTextColor?: string
  cardTextColor?: string
  tintedBg?: boolean
  tintedColor?: string
  tintedTextColor?: string
  tintOffSections?: string[]
  sealColor?: string
}

const defaultData: ParentsInvitationData = {
  sender: {
    side: 'groom',
    fatherName: '',
    motherName: '',
    signature: '',
  },
  groom: {
    lastName: '',
    firstName: '',
    fatherName: '',
    motherName: '',
    fatherDeceased: false,
    motherDeceased: false,
  },
  bride: {
    lastName: '',
    firstName: '',
    fatherName: '',
    motherName: '',
    fatherDeceased: false,
    motherDeceased: false,
  },
  deceasedDisplayStyle: 'flower',
  wedding: {
    date: '',
    time: '12:00',
    timeDisplay: '오후 12시',
    showDate: true,
    showVenue: true,
    venue: {
      name: '',
      hall: '',
      address: '',
    },
    directions: {
      bus: {
        enabled: false,
        lines: '',
        stop: '',
      },
      subway: {
        enabled: false,
        line: '',
        station: '',
        exit: '',
        walk: '',
      },
      expressBus: {
        enabled: false,
        route: '',
        stop: '',
        note: '',
      },
      train: {
        enabled: false,
        line: '',
        station: '',
        note: '',
      },
      parking: {
        enabled: false,
        capacity: '',
        free: '',
        note: '',
      },
      shuttle: {
        enabled: false,
        location: '',
        departureTime: '',
        returnTime: '',
        note: '',
      },
      extraInfoEnabled: false,
      extraInfoText: '',
    },
  },
  envelope: {
    message: [
      '항상 저희 가족',
      '챙겨주셔서 감사합니다',
      '',
      '좋은 사람 만나',
      '결혼하게 되었습니다',
      '',
      '꼭 오셔서',
      '축복해 주세요',
    ],
    defaultGreeting: '소중한 분께',
  },
  greeting: '서로 다른 길을 걸어온 두 사람이\n이제 같은 길을 함께 걸어가려 합니다.\n\n저희의 새로운 시작을\n축복해 주시면 감사하겠습니다.',
  timelineEnabled: true,
  timeline: [
    { year: '', description: '저희가 결혼하던 날', imageUrl: '' },
    { year: '', description: '아이 5살 생일에', imageUrl: '' },
    { year: '', description: '대학 졸업하던 날', imageUrl: '' },
    { year: '', description: '평생의 반쪽을 만나다', imageUrl: '' },
  ],
  mainImage: {
    url: '',
    cropX: 0,
    cropY: 0,
    cropWidth: 1,
    cropHeight: 1,
  },
  gallery: {
    images: [],
    zoomEnabled: false,
  },
  weddingInfo: {
    enabled: true,
    flowerGift: {
      enabled: true,
      content: '예식 후 하객분들께 감사의 마음을 전하기 위해\n계절의 꽃으로 만든 작은 꽃다발을 준비했습니다.\n소중한 발걸음에 대한 감사의 선물로 받아주세요.',
    },
    wreath: {
      enabled: true,
      content: '축하의 마음만으로도 충분히 감사하여\n화환은 정중히 사양하고자 합니다.\n따뜻한 마음으로 축복해주시면 감사하겠습니다.',
    },
    flowerChild: {
      enabled: false,
      content: '예식 중 사랑스러운 화동 입장이 예정되어 있습니다.\n아이들의 소중한 순간도 함께 따뜻하게 지켜봐 주세요.',
    },
    reception: {
      enabled: false,
      content: '피로연 자리를 마련하였습니다.\n\n참석하시어 두 사람의 앞날을\n따뜻한 축복으로 함께해 주시면\n감사하겠습니다.',
      venue: '',
      datetime: '',
    },
    photoBooth: {
      enabled: false,
      content: '소중한 하루를 오래 기억할 수 있도록\n포토부스가 준비되어 있습니다.\n즐거운 추억을 사진으로 남겨주세요.',
    },
    shuttle: {
      enabled: false,
      departureDate: '',
      departureTime: '',
      departureLocation: '',
      returnTime: '',
      vehicleNumber: '',
      notes: ['원활한 출발을 위해 출발 10분 전까지 도착 부탁드립니다.'],
    },
    itemOrder: ['flowerGift', 'wreath', 'flowerChild', 'reception', 'photoBooth', 'shuttle'],
    customItems: [],
  },
  accounts: {
    enabled: true,
    list: [
      { name: '', bank: '', accountNumber: '' },
    ],
  },
  bgm: {
    enabled: false,
    url: '',
    autoplay: false,
  },
  ddayPopup: { enabled: false, pages: [] },
  meta: {
    title: '',
    description: '',
    kakaoThumbnail: '',
    ogImage: '',
  },
  colorTheme: 'burgundy',
  fontStyle: 'elegant',
}

/** 휴대폰 미리보기 — 실제 폰 크기(360×760)로 그린 뒤 남은 칸에 맞춰 줄임 (칸이 낮아도 봉투 배치가 찌그러지지 않게) */
const PV_W = 360
const PV_H = 760
function ScaledPhoneBox({ children }: { children: React.ReactNode }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [sc, setSc] = useState(0.8)
  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const fit = () => { const r = el.getBoundingClientRect(); if (r.width > 0 && r.height > 0) setSc(Math.min(1, r.width / PV_W, r.height / PV_H)) }
    fit()
    const ro = new ResizeObserver(fit); ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={boxRef} className="flex-1 min-h-0 w-full flex justify-center items-start overflow-hidden">
      <div style={{ width: PV_W * sc, height: PV_H * sc, flexShrink: 0 }}>
        <div className="ed-preview relative shadow-2xl bg-white overflow-hidden border border-gray-200" style={{ width: PV_W, height: PV_H, transform: `scale(${sc})`, transformOrigin: '0 0' }}>
          {children}
        </div>
      </div>
    </div>
  )
}

function ParentsEditorContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { user, status } = useAuth()
  const editId = searchParams.get('id')
  const urlSlug = searchParams.get('slug') // 템플릿 시작 시 설정한 커스텀 URL
  const isAdminMode = searchParams.get('admin') === 'true'

  // Admin 모드 헤더 구성
  const getAdminHeaders = (): Record<string, string> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (isAdminMode) {
      const adminPw = localStorage.getItem('admin_password')
      if (adminPw) headers['x-admin-password'] = adminPw
    }
    return headers
  }

  const [data, setData] = useState<ParentsInvitationData>(defaultData)
  const [invitationId, setInvitationId] = useState<string | null>(editId)
  const [savedSlug, setSavedSlug] = useState<string | null>(urlSlug || null)
  const [isLoading, setIsLoading] = useState(!!editId)
  const [isSaving, setIsSaving] = useState(false)
  const [isDirty, setIsDirty] = useState(false)
  const [isPreviewOpen, setIsPreviewOpen] = useState(false)
    const [isShareModalOpen, setIsShareModalOpen] = useState(false)
  const [ddayPreviewOpen, setDdayPreviewOpen] = useState(false)
  const [previewTab, setPreviewTab] = useState<'intro' | 'main'>('intro')
  const [fullscreenTab, setFullscreenTab] = useState<'intro' | 'main'>('intro')
  const [currentWizardStep, setCurrentWizardStep] = useState<number>(1)
  const wizardStepRef = useRef<number>(1) // 스텝 상태 보존용
  const [selectedGuest, setSelectedGuest] = useState<{ name: string; honorific: string; relation?: string; custom_message?: string } | null>(null)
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
  // 휴대폰에서 탭하면 터치 뒤에 마우스 신호가 한 번 더 옴 — 그걸로 다시 접히지 않게 터치 직후의 마우스는 무시
  const splitLastTouch = useRef(0)
  useEffect(() => {
    const onMove = (clientY: number) => {
      if (!splitDragging.current) return
      if (Math.abs(clientY - splitStartY.current) > 6) splitMoved.current = true
      if (!splitMoved.current) return
      const delta = ((clientY - splitStartY.current) / window.innerHeight) * 100
      setSplitRatio(Math.min(100, Math.max(20, splitStartRatio.current + delta)))
    }
    // 끝 가까이(85% 넘게) 내리면 편집 칸이 완전히 내려감 — 손잡이는 맨 아래에 남아 다시 끌어 올림
    const onEnd = () => {
      if (!splitDragging.current) return
      splitDragging.current = false
      if (!splitMoved.current) {
        // 탭 — 내리기 ↔ 올리기 (부드럽게)
        setSplitAnim(true)
        setTimeout(() => setSplitAnim(false), 320)
        setSplitRatio(r => { if (r >= 100) return splitBefore.current; splitBefore.current = r; return 100 })
        return
      }
      setSplitRatio(r => { if (r > 85) { splitBefore.current = splitStartRatio.current >= 100 ? 45 : splitStartRatio.current; return 100 } return r })
    }
    const tm = (e: TouchEvent) => { if (!splitDragging.current) return; e.preventDefault(); onMove(e.touches[0].clientY) }
    const mm = (e: MouseEvent) => onMove(e.clientY)
    document.addEventListener('touchmove', tm, { passive: false })
    document.addEventListener('touchend', onEnd)
    document.addEventListener('mousemove', mm)
    document.addEventListener('mouseup', onEnd)
    return () => {
      document.removeEventListener('touchmove', tm)
      document.removeEventListener('touchend', onEnd)
      document.removeEventListener('mousemove', mm)
      document.removeEventListener('mouseup', onEnd)
    }
  }, [])
  const startSplitDrag = (clientY: number, touch = false) => {
    if (touch) splitLastTouch.current = Date.now()
    else if (Date.now() - splitLastTouch.current < 800) return
    splitDragging.current = true
    splitMoved.current = false
    splitStartY.current = clientY
    splitStartRatio.current = splitRatio
  }
  const [previewKey, setPreviewKey] = useState(0)
  const [activeSection, setActiveSection] = useState<string | null>(null)
  const [isExitModalOpen, setIsExitModalOpen] = useState(false)
  const [pendingNavigation, setPendingNavigation] = useState<string | null>(null)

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
      // 640px 미만만 모바일(세로 폰). 태블릿(iPad mini 744 등)은 데스크톱 2단 레이아웃
      setIsMobile(w < 640)
    }
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  // 태블릿(640~767px)에서 좌측 미리보기 자동 축소 → 우측 편집패널 공간 확보.
  // 768px 이상(기존 데스크톱)은 항상 1.0 → 동작 완전 동일.
  const previewScale = viewportW >= 768 ? 1 : Math.max(0.6, (viewportW - 340) / 440)
  const previewColW = Math.round(360 * previewScale + 80) // scale 1 → 440px (기존과 동일)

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
  const updateData = (updates: Partial<ParentsInvitationData>) => {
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
        sessionStorage.setItem('editor_draft_parents', JSON.stringify(data))
      } catch { /* 무시 */ }
      const currentUrl = window.location.pathname + window.location.search
      router.push(`/login?redirect=${encodeURIComponent(currentUrl)}`)
      throw new Error('로그인이 필요합니다.')
    }

    // 신랑/신부 이름 필수 검증
    const groomName = `${data.groom.lastName}${data.groom.firstName}`.trim()
    const brideName = `${data.bride.lastName}${data.bride.firstName}`.trim()
    if (!groomName || !brideName) {
      const msg = '신랑/신부 이름을 모두 입력해주세요.'
      if (!silent) alert(msg)
      throw new Error(msg)
    }

    // 카카오톡 공유 썸네일 필수 검증
    const kakaoThumb = data.meta?.kakaoThumbnail
    const kakaoThumbUrl = typeof kakaoThumb === 'string' ? kakaoThumb : kakaoThumb?.url
    if (!kakaoThumbUrl?.trim()) {
      const msg = '카카오톡 공유 썸네일을 추가해주세요.'
      if (!silent) alert(msg)
      throw new Error(msg)
    }

    setIsSaving(true)

    try {
      const payload: Record<string, unknown> = {
        template_id: 'narrative-parents',
        groom_name: `${data.groom.lastName}${data.groom.firstName}`,
        bride_name: `${data.bride.lastName}${data.bride.firstName}`,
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
        window.history.replaceState({}, '', `/editor/parents?id=${result.invitation.id}${adminParam}`)
      }

      setIsDirty(false)

      // GTM 이벤트: 저장 성공
      if (typeof window !== 'undefined' && window.dataLayer) {
        window.dataLayer.push({
          event: 'invitation_save',
          template_id: 'narrative-parents',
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
        template_id: 'narrative-parents',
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
      <div className="ed-ui h-screen flex items-center justify-center theme-neu">
        <div className="animate-spin rounded-full h-6 w-6 border border-[#A37E69]/30 border-t-[#A37E69]" />
      </div>
    )
  }

  return (
    <div className="ed-ui h-screen flex flex-col theme-neu">
      {/* Header */}
      <header className="h-12 sm:h-14 editor-header flex items-center justify-between px-3 sm:px-6 shrink-0">
        <div className="flex items-center gap-2 sm:gap-4">
          <Link href="/">
            <img src="/logo.png" alt="Dear Drawer" className="h-5 sm:h-6 w-auto" />
          </Link>
          <div className="hidden sm:block h-4 w-px bg-gray-200" />
          <span className="hidden sm:inline text-sm text-gray-400 font-light tracking-wide">
            혼주용 청첩장
            {isDirty && <span className="ml-2 text-gray-600">• 미저장</span>}
          </span>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          {/* 미리보기 버튼 */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => { setFullscreenTab('intro'); setIsPreviewOpen(true); }}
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
      <div id="parents-editor-scroll-container" className="flex-1 overflow-y-scroll editor-scroll-area">
        <div className="w-full max-w-[1400px] mx-auto">
          <div className={`flex ${isMobile ? 'flex-col' : ''}`} style={isMobile ? { height: 'calc(100dvh - 48px)' } : undefined}>
            {/* Preview - 왼쪽 sticky 고정, 카드형 디바이스 프리뷰 (데스크탑) */}
            {!isMobile && (
              <div className="sticky top-0 overflow-hidden editor-panel m-4 mr-0 flex flex-col justify-center items-center" style={{ width: `${previewColW}px`, minWidth: `${previewColW}px`, height: 'calc(100vh - 88px)' }}>
                {(() => {
                  const currentTheme = { primary: 'var(--ed-accent)' } // 미리보기 탭은 에디터 강조색 (C안: 파스텔 테마 미사용)
                  const showTabs = currentWizardStep !== 2 && currentWizardStep !== 3
                  return (
                    <>
                      {showTabs && (
                        <div className="flex mb-3 bg-white rounded-lg shadow-sm overflow-hidden shrink-0">
                          <button
                            onClick={() => setPreviewTab('intro')}
                            className="px-6 py-2.5 text-sm font-medium transition-colors"
                            style={{
                              backgroundColor: previewTab === 'intro' ? currentTheme.primary : 'transparent',
                              color: previewTab === 'intro' ? 'white' : '#4B5563',
                            }}
                          >
                            인트로 (봉투)
                          </button>
                          <button
                            onClick={() => setPreviewTab('main')}
                            className="px-6 py-2.5 text-sm font-medium transition-colors"
                            style={{
                              backgroundColor: previewTab === 'main' ? currentTheme.primary : 'transparent',
                              color: previewTab === 'main' ? 'white' : '#4B5563',
                            }}
                          >
                            본문
                          </button>
                        </div>
                      )}
                      <div className="ed-preview w-[360px] relative shadow-2xl bg-white overflow-hidden border border-gray-200" style={{ height: '710px', transform: `scale(${previewScale})`, transformOrigin: 'center top' }}>
                        <div className="h-full overflow-y-auto" style={{ WebkitOverflowScrolling: 'touch' }}>
                          <ParentsPreview data={data} activeTab={previewTab} onTabChange={setPreviewTab} selectedGuest={selectedGuest} activeSection={activeSection} />
                        </div>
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
                    </>
                  )
                })()}
              </div>
            )}

            {/* 모바일: 미리보기 모드 (항상 마운트, CSS로 숨김) */}
            {isMobile && (() => {
              const currentTheme = { primary: 'var(--ed-accent)' } // 미리보기 탭은 에디터 강조색 (C안: 파스텔 테마 미사용)
              return (
                <div className="w-full flex flex-col items-center relative overflow-hidden" style={{ height: splitRatio >= 100 ? 'calc(100% - 20px)' : `${splitRatio}%`, flexShrink: 0, transform: 'translateZ(0)', transition: splitAnim ? 'height 0.3s cubic-bezier(0.32, 0.72, 0, 1)' : undefined }}>
                  <button
                    onClick={() => setPreviewKey(k => k + 1)}
                    className="absolute top-3 right-3 z-10 p-1.5 rounded-full bg-black/5 hover:bg-black/10 active:bg-black/15 transition-colors"
                    title="애니메이션 다시보기"
                  >
                    <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  </button>
                  <div className="flex mb-3 bg-white rounded-lg shadow-sm overflow-hidden">
                    <button
                      onClick={() => setPreviewTab('intro')}
                      className="px-6 py-2.5 text-sm font-medium transition-colors"
                      style={{
                        backgroundColor: previewTab === 'intro' ? currentTheme.primary : 'transparent',
                        color: previewTab === 'intro' ? 'white' : '#4B5563',
                      }}
                    >
                      인트로 (봉투)
                    </button>
                    <button
                      onClick={() => setPreviewTab('main')}
                      className="px-6 py-2.5 text-sm font-medium transition-colors"
                      style={{
                        backgroundColor: previewTab === 'main' ? currentTheme.primary : 'transparent',
                        color: previewTab === 'main' ? 'white' : '#4B5563',
                      }}
                    >
                      본문
                    </button>
                  </div>
                  <ScaledPhoneBox>
                    <div className="h-full overflow-y-auto" style={{ WebkitOverflowScrolling: 'touch' }}>
                      <ParentsPreview key={previewKey} data={data} activeTab={previewTab} onTabChange={setPreviewTab} selectedGuest={selectedGuest} activeSection={activeSection} />
                    </div>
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
                  </ScaledPhoneBox>
                </div>
              )
            })()}

            {/* 모바일: 분할 드래그 핸들 */}
            {isMobile && (
              <div
                className="w-full flex items-center justify-center bg-gray-100 border-y border-gray-200 cursor-row-resize touch-none select-none"
                style={{ height: '20px', flexShrink: 0 }}
                onTouchStart={(e) => startSplitDrag(e.touches[0].clientY, true)}
                onMouseDown={(e) => startSplitDrag(e.clientY)}
              >
                <div className="w-10 h-1 rounded-full bg-gray-400" />
              </div>
            )}

            {/* Edit Panel - 오른쪽 (데스크탑) / 전체 (모바일 편집 모드) */}
            <div className={`${isMobile ? 'w-full' : 'flex-1 flex flex-col overflow-hidden editor-panel m-4'}`} style={isMobile ? { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' as const, overflow: 'hidden' } : { height: 'calc(100vh - 88px)' }}>
                <ParentsWizardEditor
                  data={data}
                  updateData={updateData}
                  updateNestedData={updateNestedData}
                  invitationId={invitationId}
                  selectedGuest={selectedGuest}
                  onSelectGuest={setSelectedGuest}
                  setActiveSection={setActiveSection}
                  slug={savedSlug || urlSlug || (invitationId ? invitationId : null)}
                  onSave={() => handleSave(true)}
                  onSlugChange={handleSlugChange}
                  onDdayPreview={() => setDdayPreviewOpen(true)}
                  initialStep={wizardStepRef.current as 1 | 2 | 3 | 4 | 5}
                  onStepChange={(step) => {
                    setCurrentWizardStep(step)
                    wizardStepRef.current = step // ref에도 저장하여 리마운트 시 복원
                    // 봉투(2) → 인트로, 본문(3) → 본문
                    if (step === 2) {
                      setPreviewTab('intro')
                    } else if (step === 3) {
                      setPreviewTab('main')
                    }
                  }}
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

          <div className="relative flex flex-col items-center">
            <div className="w-[375px] bg-gray-900 rounded-[50px] p-3 shadow-2xl border border-gray-700">
              <div className="rounded-[40px] overflow-hidden bg-white relative" style={{ height: '812px' }}>
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[120px] h-[35px] bg-black rounded-b-3xl z-10 pointer-events-none" />
                <ParentsPreview data={data} fullscreen activeTab={fullscreenTab} onTabChange={setFullscreenTab} selectedGuest={selectedGuest} activeSection={activeSection} />
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-32 h-1 bg-gray-300 rounded-full" />
              </div>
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
          groomName={`${data.groom.lastName}${data.groom.firstName}`}
          brideName={`${data.bride.lastName}${data.bride.firstName}`}
          weddingDate={data.wedding.date}
          weddingTime={data.wedding.timeDisplay}
          venueName={data.wedding.venue.name}
          venueAddress={data.wedding.venue.address}
          thumbnailUrl={
            (typeof data.meta.kakaoThumbnail === 'string' ? data.meta.kakaoThumbnail : data.meta.kakaoThumbnail?.url) ||
            data.mainImage?.url ||
            data.gallery.images?.[0]?.url ||
            ''
          }
          shareTitle={data.meta.title}
          shareDescription={data.meta.description}
          templateType="parents"
          kakaoImageRatio={data.meta?.kakaoThumbnailRatio}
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
                className="flex-1 px-4 py-2.5 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors font-medium"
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

export default function ParentsEditorPage() {
  return (
    <ErrorBoundary fallback={<EditorErrorFallback resetError={() => window.location.reload()} />}>
      <Suspense fallback={
        <div className="ed-ui h-screen flex items-center justify-center bg-white">
          <div className="animate-spin rounded-full h-6 w-6 border border-gray-300 border-t-gray-900" />
        </div>
      }>
        <ParentsEditorContent />
      </Suspense>
    </ErrorBoundary>
  )
}
