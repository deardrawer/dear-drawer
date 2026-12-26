'use client'
import AccountRevealField from '@/components/editor/AccountRevealField'

import { Suspense, useEffect, useRef, useState } from 'react'
import WeddingDateNote from '@/components/editor/WeddingDateNote'
import HdReuploadButton from '@/components/editor/HdReuploadButton'
import { isHdImage } from '@/lib/hdImage'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/components/providers/AuthProvider'
import { Button } from '@/components/ui/button'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import ShareModal from '@/components/share/ShareModal'
import TheSimplePreview from './TheSimplePreview'
import SectionListPanel from './SectionListPanel'
import IntroEditor from './SectionEditors/IntroEditor'
import GreetingEditor from './SectionEditors/GreetingEditor'
import CoupleEditor from './SectionEditors/CoupleEditor'
import FamilyEditor from './SectionEditors/FamilyEditor'
import ThanksEditor from './SectionEditors/ThanksEditor'
import InterviewEditor from './SectionEditors/InterviewEditor'
import GuideEditor from './SectionEditors/GuideEditor'
import AccountEditor from './SectionEditors/AccountEditor'
import LoveStoryEditor from './SectionEditors/LoveStoryEditor'
import RsvpEditor from './SectionEditors/RsvpEditor'
import VideoEditor from './SectionEditors/VideoEditor'
import InfoEditor from './SectionEditors/InfoEditor'
import DirectionEditor from './SectionEditors/DirectionEditor'
import MetaEditor from './SectionEditors/MetaEditor'
import DdayPopupEditor from './SectionEditors/DdayPopupEditor'
import DdayPopupOverlay from './DdayPopupOverlay'
import TapToOpenCover, { COVER_VARIANTS } from './TapToOpenCover'
import ImageZoomEditor from '@/components/editor/ImageZoomEditor'
import ColorField from '@/components/editor/ColorField'
import { uploadImages, deleteImage, cropAndUploadImage, type UploadResult } from '@/lib/imageUpload'
import { bgmPresets, getBgmPresetByUrl } from '@/lib/bgmPresets'
import { loadKakaoMapSDK } from '@/lib/geunnalKakaoMap'
import { createSectionInstanceId, getSectionType } from './utils'
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  rectSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  DISPLAY_FONTS,
  KOREAN_FONTS,
  DEFAULT_DISPLAY_FONT_ID,
  DEFAULT_KOREAN_FONT_ID,
  resolveKoreanFontFamily,
} from './fontOptions'

/** 갤러리 V3~V5 기본 행 패턴 */
export const GALLERY_DEFAULT_PATTERNS: Record<number, number[]> = {
  3: [1, 2, 1],
  4: [1, 2, 1],
  5: [1, 3, 2, 1],
}

/**
 * 이미지 크롭/위치 설정 (OUR 템플릿과 동일 패턴)
 * InlineCropEditor가 내부적으로 cropX/Y/W/H를 사용하므로 함께 보관한다.
 */
export interface TheSimpleImageSettings {
  scale: number
  positionX: number
  positionY: number
  cropX?: number
  cropY?: number
  cropWidth?: number
  cropHeight?: number
}

/**
 * 신랑/신부 사진용 단일 이미지 + settings
 */
export interface ImageWithSettings {
  url: string
  settings: TheSimpleImageSettings
}

/**
 * 갤러리 이미지 아이템
 * - settings는 선택적(기존 데이터 호환). 미지정 시 기본값 사용.
 */
export interface GalleryImage {
  id: string
  webUrl: string
  thumbUrl: string
  width?: number
  height?: number
  settings?: TheSimpleImageSettings
}

/**
 * 섹션별 콘텐츠 스키마
 *
 * 각 섹션 타입은 자체 필드 구조를 가집니다. Variant(V1~V10)는
 * 이 데이터를 각기 다른 레이아웃으로 "표시"만 할 뿐, 스키마는 공유합니다.
 *
 * 새 섹션 에디터가 추가될 때마다 이 타입을 확장합니다.
 */
export interface SectionContents {
  intro: {
    eyebrow: string
    title: string
    body: string
    // 배경 이미지 (전체 variant 적용, 크롭 설정 포함)
    photo?: ImageWithSettings
    // 이름 표시 방식: korean(기본), english, custom
    showNames?: 'korean' | 'english' | 'custom'
    // 커스텀 이름 문구 (showNames === 'custom' 일 때 사용)
    customNames?: string
    // 텍스트 위치 (배경 이미지 위 텍스트 가독성 조절)
    textPosition?: 'top' | 'center' | 'bottom'
    // 표지 이름 폰트 (DISPLAY_FONTS id, 비우면 영문 디스플레이 폰트)
    nameFont?: string
    // 텍스트 위치 미세 조정 (화면 높이 %, -15 ~ 15, 위가 -)
    textOffset?: number
    // 사진 없을 때 배경색 (기본 #000000)
    bgColor?: string
    // 사진 위 오버레이 rgba (기본 rgba(0,0,0,0.4))
    overlayColor?: string
    // 글자 색상 (V10 크림 등 라이트 배경에서 사용, 기본 dark)
    textColor?: 'dark' | 'light'
  }
  greeting: { label: string; title: string; body: string; bodyScale?: number; showParents?: boolean }
  couple: {
    eyebrow: string
    order?: 'groom-first' | 'bride-first'
    groom: { role: string; bio: string; photo?: ImageWithSettings; photos?: ImageWithSettings[]; tags?: string[] }
    bride: { role: string; bio: string; photo?: ImageWithSettings; photos?: ImageWithSettings[]; tags?: string[] }
  }
  info: {
    eyebrow: string
    timeLabel: string
    placeLabel: string
    dateShape?: 'empty-circle' | 'filled-circle' | 'diamond' | 'heart'
    dateShapeColor?: string
    datePointColor?: string
    showVenue?: boolean
    showCountdown?: boolean
    countdownBeforeMsg?: string
    countdownTodayMsg?: string
    countdownAfterMsg?: string
  }
  direction: {
    eyebrow: string
    showMap?: boolean
    showNavButtons?: boolean
    transport?: {
      car?: string
      bus?: string
      subway?: string
      train?: string
      expressBus?: string
      custom?: string
      customLabel?: string
    }
  }
  interview: {
    eyebrow: string
    items: Array<{ question: string; answer: string }>
    toggle?: { enabled: boolean; label: string; style?: number }
  }
  guide: {
    eyebrow: string
    items: Array<{ label: string; title: string; body: string; link?: string }>
  }
  account: {
    eyebrow: string
    order?: 'groom-first' | 'bride-first'
    groomLabel?: string
    brideLabel?: string
    groomTitle?: string
    brideTitle?: string
    guide?: string
    groom: Array<{ bank: string; number: string; holder: string }>
    bride: Array<{ bank: string; number: string; holder: string }>
    groomFather: Array<{ bank: string; number: string; holder: string }>
    groomMother: Array<{ bank: string; number: string; holder: string }>
    brideFather: Array<{ bank: string; number: string; holder: string }>
    brideMother: Array<{ bank: string; number: string; holder: string }>
    groomFatherName?: string
    groomMotherName?: string
    brideFatherName?: string
    brideMotherName?: string
    toggle?: { enabled: boolean; label: string; style?: number }
    alwaysOpen?: boolean
  }
  lovestory: {
    eyebrow: string
    items: LoveStoryItem[]
    toggle?: { enabled: boolean; label: string; style?: number }
    bodyAlign?: 'left' | 'center' | 'right' // 본문 정렬 (기본 left)
  }
  video: {
    eyebrow: string
    url: string
    fileUrl?: string // 파일 업로드 동영상(mp4) URL. 있으면 유튜브(url) 대신 파일 재생
    posterUrl?: string // 파일 동영상 포스터(첫 프레임 자동 캡처) — 재생 전 썸네일
    portrait?: boolean // 세로형(숏폼) 9:16 표시 (기본 false = 가로 16:9)
  }
  rsvp: {
    title: string
    body: string
    showMealOption?: boolean
    showShuttleOption?: boolean
    showAfterPartyOption?: boolean
    optionTitles?: { meal?: string; shuttle?: string; afterParty?: string } // 추가 질문 제목 커스텀 (비면 기본 제목)
    sharedRsvpEnabled?: boolean
    sharedRsvpShareTitle?: string
    sharedRsvpShareDesc?: string
    sharedRsvpShareImage?: string
    sharedRsvpPhoto?: string
    sharedRsvpPhotoCrop?: { scale?: number; positionX?: number; positionY?: number; cropX?: number; cropY?: number; cropWidth?: number; cropHeight?: number; for?: string }
    showSideOption?: boolean
    showPhoneOption?: boolean
    showSideDetail?: boolean
    sideDetailOptions?: {
      groomFather?: boolean
      groomMother?: boolean
      brideFather?: boolean
      brideMother?: boolean
    }
    rsvpNotice?: string
    messagePlaceholder?: string
    buttonLabel?: string
    attendLabel?: string
    regretLabel?: string
  }
  guestbook?: {
    subtitle?: string
  }
  thanks: {
    mark: string
    title: string
    body: string
    names?: string
    nameScale?: number
  }
  family: {
    eyebrow: string
    order?: 'groom-first' | 'bride-first'
    groomRelation?: string
    brideRelation?: string
    photo?: ImageWithSettings
    deceasedStyle?: 'hanja' | 'flower'
    showContact?: boolean
    groomFather?: { name: string; phone?: string; deceased?: boolean }
    groomMother?: { name: string; phone?: string; deceased?: boolean }
    brideFather?: { name: string; phone?: string; deceased?: boolean }
    brideMother?: { name: string; phone?: string; deceased?: boolean }
    familyFontScale?: number  // 부모님 이름 영역 스케일 (0.85~1.2, 기본 1)
  }
}

/**
 * 러브스토리 개별 아이템
 */
export interface LoveStoryItem {
  title?: string
  body: string
  photo1?: ImageWithSettings
  photo2?: ImageWithSettings
}

/**
 * D-Day 팝업 타입 — 공유 모듈에서 re-export
 */
export type { DdayPopupLink, DdayPopupPage, DdayPopupData } from '@/lib/ddayPopupTypes'
import type { DdayPopupData } from '@/lib/ddayPopupTypes'

/**
 * THE SIMPLE 에디터 데이터 타입
 */
export interface TheSimpleInvitationData {
  accountReveal?: import('@/lib/accountReveal').AccountReveal  // 계좌 공개 시점 (없으면 바로 공개)
  id?: string
  slug?: string

  // 기본 커플 정보
  groom: {
    name: string
    phone: string
    nameEn?: string
  }
  bride: {
    name: string
    phone: string
    nameEn?: string
  }

  // 예식 정보
  wedding: {
    date: string
    time: string
    timeDisplay: string
    venue: {
      name: string
      hall: string
      address: string
    }
    // 하객에게 날짜·시간·D-Day(예식 정보 섹션) 표시 여부 (기본 ON, 미설정=표시)
    showDate?: boolean
    // 하객에게 장소·오시는 길(오시는 길 섹션) 표시 여부 (기본 ON, 미설정=표시)
    showVenue?: boolean
  }

  // 섹션별 콘텐츠 (인트로 · 인사말 · ...)
  sections: SectionContents

  // 섹션 순서 (드래그 앤 드롭 대상)
  sectionOrder: string[]

  // 각 섹션의 UI 대안 선택값 (variant 번호)
  sectionVariants: Record<string, number>

  // 숨김 처리된 섹션 id 목록 (optional 섹션만 대상)
  hiddenSections: string[]

  // 디바이더 숨김 처리된 섹션 id 목록 (해당 섹션 위의 디바이더를 숨김)
  hiddenDividers?: string[]

  // 섹션 인스턴스별 갤러리 이미지 (예: { gallery: [...], 'gallery-1734567890': [...] })
  galleries: Record<string, GalleryImage[]>

  // 구분선 스타일 (1~5)
  // 1=line, 2=dots, 3=dashed, 4=double, 5=ornament
  dividerVariant: number

  // 포인트 컬러 (디바이더, eyebrow, 달력 등에 적용)
  pointColor?: string
  // 카드/박스 배경색 (인터뷰, 안내, 감사인사 등 박스형 UI)
  cardBg?: string
  // 섹션 배경 모드 ('plain' = 전체 흰색, 'tinted' = 짝수 섹션에 틴트 배경)
  sectionBgMode?: 'plain' | 'tinted'
  // 원색 배경 색상 (비우면 흰색 — 틴티드일 때 나머지 섹션 색)
  plainBg?: string
  // 틴트 배경 색상 (sectionBgMode === 'tinted' 일 때 사용)
  tintedColor?: string
  // 섹션별 배경 오버라이드 (기본 규칙 대신 개별 설정)
  sectionBgMap?: Record<string, 'default' | 'tinted'>

  // 폰트 설정 (매거진 에디터와 동일 목록)
  displayFont?: string // 영문 디스플레이 폰트 id (fontOptions.DISPLAY_FONTS)
  fontStyle?: string // 한글 본문 폰트 id (fontOptions.KOREAN_FONTS)

  // 글자 크기 스케일 (0.85 ~ 1.2, 기본 1) — 인트로 제외 본문 전체
  fontScale?: number
  // 인트로 글자 크기 스케일 (0.85 ~ 1.2, 기본 1) — 본문 글자 크기와 분리
  introFontScale?: number
  // 상단문구(eyebrow) 크기 스케일 (0.85 ~ 1.2, 기본 1)
  eyebrowScale?: number
  // 섹션 상하 여백 스케일 (0.6 ~ 1.5, 기본 1)
  sectionSpacing?: number

  // 갤러리 행 패턴 (V3~V5 커스텀 레이아웃용)
  // key = gallery instanceId, value = 행별 이미지 수 배열
  galleryRowPatterns?: Record<string, number[]>

  // 갤러리 "사진 더보기" 접기 행 (V3~V5 커스텀 레이아웃용)
  // key = gallery instanceId, value = 몇 번째 행까지 보여줄지 (0=전체 표시, 1~N=해당 행 이후 접기)
  galleryShowMoreRow?: Record<string, number>

  // 갤러리 섹션 제목 (인스턴스별)
  // key = gallery instanceId, value = 표시 텍스트 (빈 문자열 → 제목 숨김)
  galleryEyebrows?: Record<string, string>

  // 라이트박스 스타일 (1~9)
  // 1=에디토리얼, 2=글라스, 4=룩북, 5=시네마, 6=미니멀, 7=매거진, 9=필름
  lightboxVariant?: number

  // 갤러리 라이트박스 사진 확대(핀치/더블탭 줌) 허용 (기본 ON, 미설정=허용)
  galleryZoomEnabled?: boolean

  // 커버 (Tap to Open) variant (0=없음, 1~10)
  coverVariant?: number

  // 청첩장 언어 (영어권 결혼식용). 기본 ko. en이면 요일/시간/RSVP/네비 영문 + 지도 구글
  language?: 'ko' | 'en'
  // 하단 푸터 공유 버튼 표시 (기본 true)
  showFooterShare?: boolean

  // 네비게이션 스타일
  navStyle?: 'hamburger' | 'bottom-nav' | 'bottom-mini'

  // 배경음악
  bgm?: {
    enabled: boolean
    url: string
    autoplay: boolean
    showNotification?: boolean
    notificationText?: string
  }

  // D-Day 팝업 (결혼식 근접일 당일 안내)
  ddayPopup?: DdayPopupData

  // 메타
  meta: {
    title: string
    description: string
    ogImage: string | ImageWithSettings
    kakaoThumbnail?: ImageWithSettings
    ogImageCropped?: string
    kakaoThumbnailCropped?: string
    kakaoThumbnailRatio?: '3:4' | '1:1' | '3:2'
  }
}

const DEFAULT_SECTION_ORDER = [
  'intro',
  'greeting',
  'couple',
  'family',
  'lovestory',
  'info',
  'direction',
  'interview',
  'gallery',
  'video',
  'guide',
  'account',
  'rsvp',
  'guestbook',
  'thanks',
]

const defaultData: TheSimpleInvitationData = {
  groom: { name: '', phone: '', nameEn: 'Jihun' },
  bride: { name: '', phone: '', nameEn: 'Seoyeon' },
  wedding: {
    date: '2026-05-16',
    time: '13:00',
    timeDisplay: '오후 1시',
    venue: { name: '', hall: '', address: '' },
    showDate: true,
    showVenue: true,
  },
  sections: {
    intro: {
      eyebrow: 'The Simple · Invitation',
      title: 'THE SIMPLE',
      body: '가장 평범한 단어로\n가장 특별한 하루를 전합니다.',
      showNames: 'english',
    },
    greeting: {
      label: 'Invitation',
      title: '초대합니다',
      body: '서로 다른 시간을 걸어온 두 사람이\n같은 길 위에서 만났습니다.\n귀한 걸음으로 축복해 주세요.',
      bodyScale: 1,
      showParents: false,
    },
    couple: {
      eyebrow: 'The Couple',
      groom: {
        role: 'Groom',
        bio: '따뜻한 미소가 매력적인 사람',
      },
      bride: {
        role: 'Bride',
        bio: '밝은 에너지로 주변을 환하게 하는 사람',
      },
    },
    info: {
      eyebrow: 'Wedding Date',
      timeLabel: 'Time',
      placeLabel: 'Place',
      showVenue: false,
      showCountdown: true,
      countdownBeforeMsg: '결혼식이 {d}일 남았습니다.',
      countdownTodayMsg: '오늘 결혼합니다.',
      countdownAfterMsg: '행복하고 따뜻하게 살겠습니다.',
    },
    direction: {
      eyebrow: 'Direction',
      showMap: true,
      showNavButtons: true,
      transport: {
        car: '내비게이션 "그랜드 하얏트 서울" 검색\n주차장 2시간 무료 (웨딩홀 도장 지참)',
        bus: '강남역 2번 출구 앞 472번, 741번\n그랜드 하얏트 정류장 하차 도보 3분',
        subway: '2호선 강남역 2번 출구 도보 10분\n분당선 한티역 3번 출구 도보 5분',
      },
    },
    interview: {
      eyebrow: 'Q&A',
      items: [
        { question: '서로의 첫인상은 어땠나요?', answer: '처음 본 순간, 이 사람이구나 싶었습니다.' },
        {
          question: '결혼을 결심한 이유는?',
          answer:
            '평범한 하루가 특별해지는 사람이라는 걸 알게 되었을 때, 망설일 이유가 없었습니다.',
        },
        { question: '앞으로의 다짐 한마디.', answer: '같은 방향을 바라보며 천천히, 오래 걸어가겠습니다.' },
      ],
    },
    guide: {
      eyebrow: 'Guide',
      items: [
        { label: 'Dress Code', title: '드레스코드', body: '블랙 & 화이트를 제외한\n여러분의 스타일로 함께해주세요.' },
        { label: 'Photo Booth', title: '포토부스 안내', body: '1F 로비 · 3F 테라스\n오픈 13:00' },
        { label: 'Flower', title: '꽃 답례품 안내', body: '감사의 마음을 담은\n작은 꽃다발을 준비했습니다.' },
        { label: 'Photo', title: '사진공유', body: '여러분의 시선으로 담긴\n우리의 순간을 나눠주세요.' },
      ],
    },
    lovestory: {
      eyebrow: 'Love Story',
      items: [
        {
          body: '어느 봄날, 같은 카페에서 눈이 마주쳤습니다.',
        },
        {
          body: '함께하는 시간이 늘어갈수록 서로에게 빠져들었습니다.',
        },
      ],
    },
    video: {
      eyebrow: 'Video',
      url: '',
    },
    rsvp: {
      title: 'R.S.V.P.',
      body: '본 예식은 동시 예식으로 진행되어\n소중한 하루를 더 잘 준비하고자\n참석 여부와 식사 여부를\n미리 여쭙고자 합니다.\n\n부담없이 편하신 마음으로 알려주시면\n감사한 마음으로 정성껏 준비하겠습니다.',
    },
    account: {
      eyebrow: 'Account',
      guide: '참석이 어려우신 분들을 위해 기재했습니다.\n너그러운 마음으로 양해 부탁드립니다.',
      groom: [],
      bride: [],
      groomFather: [],
      groomMother: [],
      brideFather: [],
      brideMother: [],
      alwaysOpen: false,
    },
    guestbook: {
      subtitle: '따뜻한 한 마디를 남겨주세요',
    },
    thanks: {
      mark: 'Thank You',
      title: '소중한 걸음에 감사드립니다',
      body: '귀한 시간 내어 축복해 주신 마음,\n오래도록 간직하겠습니다.',
      nameScale: 1,
    },
    family: {
      eyebrow: 'The Couple',
      photo: { url: '', settings: { scale: 1, positionX: 0, positionY: 0 } },
      deceasedStyle: 'flower',
      showContact: false,
      groomFather: { name: '김영호' },
      groomMother: { name: '박순영' },
      brideFather: { name: '이정수' },
      brideMother: { name: '최미선' },
    },
  },
  sectionOrder: DEFAULT_SECTION_ORDER,
  sectionVariants: Object.fromEntries(DEFAULT_SECTION_ORDER.map((id) => [id, 1])),
  hiddenSections: ['family'],
  hiddenDividers: [],
  galleries: {
    gallery: [],
  },
  galleryRowPatterns: {},
  galleryShowMoreRow: {},
  galleryEyebrows: {
    gallery: 'Gallery',
  },
  lightboxVariant: 1,
  galleryZoomEnabled: false,
  coverVariant: 0,
  dividerVariant: 1,
  pointColor: '#B8A88A',
  cardBg: '#f5f5f5',
  sectionBgMode: 'plain',
  tintedColor: '#FAF8F5',
  sectionBgMap: {},
  displayFont: DEFAULT_DISPLAY_FONT_ID,
  fontStyle: DEFAULT_KOREAN_FONT_ID,
  fontScale: 1,
  sectionSpacing: 1,
  navStyle: 'hamburger',
  bgm: {
    enabled: false,
    url: '',
    autoplay: true,
  },
  ddayPopup: {
    enabled: false,
    title: '결혼식 당일 안내',
    pages: [],
    buttonLabel: '확인했습니다',
    showDday: true,
  },
  meta: {
    title: '',
    description: '',
    ogImage: '',
  },
}

/**
 * 디바이더 variant 미리보기 (에디터 버튼용 · 44x10px)
 */
function DividerPreview({ variant }: { variant: number }) {
  const common = { width: 40, height: 10 } as const
  switch (variant) {
    case 0:
      return (
        <span style={{ fontSize: 9, color: '#999', fontFamily: 'sans-serif' }}>없음</span>
      )
    case 2:
      return (
        <svg viewBox="0 0 40 10" style={common}>
          <circle cx="14" cy="5" r="1.5" fill="#1a1a1a" />
          <circle cx="20" cy="5" r="1.5" fill="#1a1a1a" />
          <circle cx="26" cy="5" r="1.5" fill="#1a1a1a" />
        </svg>
      )
    case 3:
      return (
        <svg viewBox="0 0 40 10" style={common}>
          <line
            x1="4"
            y1="5"
            x2="36"
            y2="5"
            stroke="#1a1a1a"
            strokeWidth="1"
            strokeDasharray="4 3"
          />
        </svg>
      )
    case 4:
      return (
        <svg viewBox="0 0 40 10" style={common}>
          <line x1="4" y1="3" x2="36" y2="3" stroke="#1a1a1a" strokeWidth="1" />
          <line x1="4" y1="7" x2="36" y2="7" stroke="#1a1a1a" strokeWidth="1" />
        </svg>
      )
    case 5:
      return (
        <svg viewBox="0 0 40 10" style={common}>
          <line x1="2" y1="5" x2="16" y2="5" stroke="#1a1a1a" strokeWidth="1" />
          <line x1="24" y1="5" x2="38" y2="5" stroke="#1a1a1a" strokeWidth="1" />
          <rect x="17.5" y="2.5" width="5" height="5" transform="rotate(45 20 5)" fill="#1a1a1a" />
        </svg>
      )
    case 1:
    default:
      return (
        <svg viewBox="0 0 40 10" style={common}>
          <line x1="2" y1="5" x2="38" y2="5" stroke="#1a1a1a" strokeWidth="1" />
        </svg>
      )
  }
}

/** 에디터 패널용 카카오맵 미니 프리뷰 — 주소 변경 시 자동 업데이트 */
function EditorMapPreview({ address, venueName }: { address: string; venueName?: string }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<unknown>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (mapRef.current) {
      mapRef.current = null
      if (containerRef.current) containerRef.current.innerHTML = ''
    }
    setFailed(false)
    if (!address || !containerRef.current) return
    let cancelled = false

    const timer = setTimeout(() => {
      loadKakaoMapSDK()
        .then(() => {
          if (cancelled || !containerRef.current) return
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const kakao = (window as any).kakao
          if (!kakao?.maps) { setFailed(true); return }

          const geocoder = new kakao.maps.services.Geocoder()
          geocoder.addressSearch(address, (result: { x: string; y: string }[], status: string) => {
            if (cancelled || !containerRef.current) return
            if (status !== kakao.maps.services.Status.OK || !result[0]) {
              const places = new kakao.maps.services.Places()
              const keyword = venueName ? `${venueName} ${address}` : address
              places.keywordSearch(keyword, (pResult: { x: string; y: string }[], pStatus: string) => {
                if (cancelled || !containerRef.current) return
                if (pStatus !== kakao.maps.services.Status.OK || !pResult[0]) {
                  setFailed(true)
                  return
                }
                build(kakao, containerRef.current!, pResult[0].y, pResult[0].x)
              })
              return
            }
            build(kakao, containerRef.current!, result[0].y, result[0].x)
          })
        })
        .catch(() => { if (!cancelled) setFailed(true) })
    }, 600)

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    function build(kakao: any, el: HTMLDivElement, lat: string, lng: string) {
      const pos = new kakao.maps.LatLng(parseFloat(lat), parseFloat(lng))
      const map = new kakao.maps.Map(el, { center: pos, level: 3 })
      new kakao.maps.Marker({ position: pos, map })
      mapRef.current = map
    }

    return () => { cancelled = true; clearTimeout(timer) }
  }, [address, venueName])

  if (!address) return null
  if (failed) {
    return (
      <div className="mt-2 rounded-md overflow-hidden" style={{ aspectRatio: '16/9', background: 'linear-gradient(135deg, #e8e8e8 0%, #d4d4d4 100%)' }}>
        <div className="flex items-center justify-center h-full text-[11px] text-stone-400">
          지도를 불러올 수 없습니다
        </div>
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      className="mt-2 rounded-md overflow-hidden"
      style={{ aspectRatio: '16/9', width: '100%', background: '#eee' }}
    />
  )
}

/** 갤러리 이미지 드래그 앤 드롭 정렬용 */
function SortableGalleryItem({
  img,
  isExpanded,
  onRemove,
  onToggleExpand,
  hdOption = false,
  invitationId,
  onHdUploaded,
  onHdToggle,
}: {
  img: GalleryImage
  isExpanded: boolean
  onRemove: () => void
  onToggleExpand: () => void
  hdOption?: boolean // 사진 확대 허용 시: 썸네일에서도 '고화질로 다시 올리기'
  invitationId?: string
  onHdUploaded?: (res: UploadResult) => void
  onHdToggle?: (nextUrl: string) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: img.id })
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    zIndex: isDragging ? 10 : undefined,
  }
  return (
    <div ref={setNodeRef} style={style} className="space-y-1">
      <div
        className="relative aspect-square bg-stone-100 border border-stone-200 rounded-md overflow-hidden group"
        {...attributes}
        {...listeners}
        style={{ cursor: isDragging ? 'grabbing' : 'grab', touchAction: 'none' }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={img.thumbUrl} alt="" className="w-full h-full object-cover pointer-events-none" />
        {/* 고화질: 켜진 사진은 표시, 확대 허용 시 마우스를 올리면 같은 자리에 버튼(고화질 / 고화질 해제 / 고화질 켜기) */}
        {isHdImage(img.webUrl) && (
          <span className={`absolute bottom-1 left-1 rounded bg-black/55 px-1 py-px text-[9px] font-medium leading-none text-white ${hdOption ? 'group-hover:opacity-0' : ''}`}>고화질</span>
        )}
        {hdOption && onHdUploaded && (
          <span
            className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] leading-none text-white opacity-0 group-hover:opacity-100 transition-opacity [&_label]:!text-white [&_label]:!no-underline [&_button]:!text-white [&_button]:!no-underline"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <HdReuploadButton short url={img.webUrl} invitationId={invitationId} onUploaded={onHdUploaded} onToggle={onHdToggle} />
          </span>
        )}
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onRemove() }}
          aria-label="이미지 삭제"
          className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/80"
        >
          ×
        </button>
      </div>
      <button
        type="button"
        onClick={onToggleExpand}
        className="w-full text-[10px] text-stone-500 border border-stone-200 rounded px-1.5 py-0.5 hover:bg-stone-50"
      >
        {isExpanded ? '닫기' : '조정'}
      </button>
    </div>
  )
}

function TheSimpleEditorContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user, status } = useAuth()
  const editId = searchParams.get('id')
  const urlSlug = searchParams.get('slug')
  const isAdminMode = searchParams.get('admin') === 'true'

  const [data, setData] = useState<TheSimpleInvitationData>(defaultData)
  const [invitationId, setInvitationId] = useState<string | null>(editId)
  const [savedSlug, setSavedSlug] = useState<string | null>(urlSlug || null)
  const [isLoading, setIsLoading] = useState(!!editId)
  const [isSaving, setIsSaving] = useState(false)
  const [isDirty, setIsDirty] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [viewportW, setViewportW] = useState(1400) // 뷰포트 가로폭 (태블릿 미리보기 축소 계산용)
  const [splitRatio, setSplitRatio] = useState(40) // 상단(미리보기) 비율 %, 기본 40%
  const splitDragging = useRef(false)
  const splitStartY = useRef(0)
  const splitStartRatio = useRef(40)
  // 손잡이 탭 — 편집 칸을 완전히 내렸다(미리보기 꽉 차게) 다시 탭하면 원래 높이로. 끌면 그대로 높이 조절
  const splitMoved = useRef(false)
  const splitBefore = useRef(40)
  const [splitAnim, setSplitAnim] = useState(false)
  // 휴대폰에서 탭하면 터치 뒤에 마우스 신호가 한 번 더 옴 — 그걸로 다시 접히지 않게 터치 직후의 마우스는 무시
  const splitLastTouch = useRef(0)
  const [previewZoom, setPreviewZoom] = useState(1) // 미리보기 줌 배율 (1 = 기본)
  const pinchStartDist = useRef(0)
  const pinchStartZoom = useRef(1)
  const previewAreaRef = useRef<HTMLDivElement>(null)
  const previewScrollRef = useRef<HTMLDivElement>(null)
  const previewTouchY = useRef(0)
  const [uploadingCount, setUploadingCount] = useState(0)
  const [displayFontOpen, setDisplayFontOpen] = useState(true) // 영문 폰트 목록 펼침 (기본 펼침 + 접기 가능)
  const [koreanFontOpen, setKoreanFontOpen] = useState(true) // 한글 폰트 목록 펼침
  const [expandedImageId, setExpandedImageId] = useState<string | null>(null)
  // 커버 리플레이 키 (변경 시 TapToOpenCover 재마운트)
  const [coverKey, setCoverKey] = useState(0)
  const [coverDismissed, setCoverDismissed] = useState(false)
  const [coverOverlayFading, setCoverOverlayFading] = useState(false)
  const [coverOverlayGone, setCoverOverlayGone] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [ddayPreviewOpen, setDdayPreviewOpen] = useState(false)
  const [playingBgm, setPlayingBgm] = useState<string | null>(null)
  const bgmAudioRef = useRef<HTMLAudioElement>(null)
  const [curtainRevealed, setCurtainRevealed] = useState(false)

  // 커버 variant 변경 시 자동 리셋
  useEffect(() => {
    setCoverDismissed(false)
    setCoverOverlayFading(false)
    setCoverOverlayGone(false)
    setCurtainRevealed(false)
    setCoverKey((k) => k + 1)
  }, [data.coverVariant])

  // 커버가 없거나 dismiss 완료 또는 V11 커튼이 열린 경우에만 본문 렌더링
  const showPreview = (data.coverVariant ?? 0) === 0 || coverDismissed || curtainRevealed

  // 태블릿(640~767px)에서 좌측 미리보기 자동 축소 → 우측 편집패널 공간 확보.
  // 768px 이상(기존 데스크톱)은 항상 1.0 → 동작 완전 동일.
  const previewScale = viewportW >= 768 ? 1 : Math.max(0.6, (viewportW - 340) / 460)
  const previewColW = Math.round(390 * previewScale + 70) // scale 1 → 460px (기존과 동일)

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

  // 분할 뷰 드래그 핸들
  useEffect(() => {
    const onMove = (clientY: number) => {
      if (!splitDragging.current) return
      if (Math.abs(clientY - splitStartY.current) > 6) splitMoved.current = true
      if (!splitMoved.current) return
      const dy = clientY - splitStartY.current
      const vh = window.innerHeight
      const delta = (dy / vh) * 100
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
      setSplitRatio(r => { if (r > 85) { splitBefore.current = splitStartRatio.current >= 100 ? 40 : splitStartRatio.current; return 100 } return r })
    }
    const handleTouchMove = (e: TouchEvent) => { if (!splitDragging.current) return; e.preventDefault(); onMove(e.touches[0].clientY) }
    const handleMouseMove = (e: MouseEvent) => onMove(e.clientY)
    document.addEventListener('touchmove', handleTouchMove, { passive: false })
    document.addEventListener('touchend', onEnd)
    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', onEnd)
    return () => {
      document.removeEventListener('touchmove', handleTouchMove)
      document.removeEventListener('touchend', onEnd)
      document.removeEventListener('mousemove', handleMouseMove)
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

  // 미리보기 영역: 핀치 줌 + 터치/휠 스크롤 → 프레임 내부로 전달
  useEffect(() => {
    const el = previewAreaRef.current
    if (!el) return
    const scrollEl = previewScrollRef.current
    const scale = 0.462 * previewZoom

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX
        const dy = e.touches[0].clientY - e.touches[1].clientY
        pinchStartDist.current = Math.sqrt(dx * dx + dy * dy)
        pinchStartZoom.current = previewZoom
      } else if (e.touches.length === 1) {
        previewTouchY.current = e.touches[0].clientY
      }
    }
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault()
        const dx = e.touches[0].clientX - e.touches[1].clientX
        const dy = e.touches[0].clientY - e.touches[1].clientY
        const dist = Math.sqrt(dx * dx + dy * dy)
        const ratio = dist / pinchStartDist.current
        setPreviewZoom(Math.min(3, Math.max(0.5, pinchStartZoom.current * ratio)))
      } else if (e.touches.length === 1 && scrollEl) {
        e.preventDefault()
        const dy = previewTouchY.current - e.touches[0].clientY
        scrollEl.scrollTop += dy / scale
        previewTouchY.current = e.touches[0].clientY
      }
    }
    const onWheel = (e: WheelEvent) => {
      if (scrollEl) {
        e.preventDefault()
        scrollEl.scrollTop += e.deltaY / scale
      }
    }

    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('wheel', onWheel)
    }
  }, [previewZoom])

  // 나가기 방지
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault()
        e.returnValue = '저장하지 않은 변경사항이 있습니다.'
        return e.returnValue
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isDirty])

  // Admin 모드 헤더
  const getAdminHeaders = (): Record<string, string> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (isAdminMode) {
      const adminPw = typeof window !== 'undefined' ? localStorage.getItem('admin_password') : null
      if (adminPw) headers['x-admin-password'] = adminPw
    }
    return headers
  }

  // 기존 청첩장 불러오기
  useEffect(() => {
    if (status === 'loading') return
    if (!editId) return
    setIsLoading(true)
    fetch(`/api/invitations/${editId}`, { headers: getAdminHeaders() })
      .then(async (res) => (await res.json()) as { invitation?: { content?: string; slug?: string } })
      .then((result) => {
        if (result.invitation) {
          if (result.invitation.slug) setSavedSlug(result.invitation.slug)
          if (result.invitation.content) {
            try {
              const parsed = JSON.parse(result.invitation.content)
              // 구(舊) `gallery: GalleryImage[]` → `galleries: { gallery: [...] }` 마이그레이션
              if (Array.isArray(parsed.gallery) && !parsed.galleries) {
                parsed.galleries = { gallery: parsed.gallery }
                delete parsed.gallery
              }
              if (!parsed.galleries) parsed.galleries = { gallery: [] }
              if (!parsed.galleryRowPatterns) parsed.galleryRowPatterns = {}
              if (!parsed.galleryShowMoreRow) parsed.galleryShowMoreRow = {}
              if (!parsed.hiddenDividers) parsed.hiddenDividers = []

              // 구(舊) 최상위 `intro` / `greeting` → `sections.*` 마이그레이션
              const migratedSections: SectionContents = {
                ...defaultData.sections,
                ...(parsed.sections || {}),
              }
              if (parsed.intro && typeof parsed.intro === 'object' && !parsed.sections?.intro) {
                migratedSections.intro = {
                  eyebrow: defaultData.sections.intro.eyebrow,
                  title: parsed.intro.title || defaultData.sections.intro.title,
                  body: parsed.intro.body || defaultData.sections.intro.body,
                }
              }
              if (typeof parsed.greeting === 'string' && !parsed.sections?.greeting) {
                migratedSections.greeting = {
                  ...defaultData.sections.greeting,
                  body: parsed.greeting,
                }
              }
              parsed.sections = migratedSections
              delete parsed.intro
              delete parsed.greeting

              setData({ ...defaultData, ...parsed })
            } catch (e) {
              console.error('Failed to parse content:', e)
            }
          }
        }
      })
      .catch((err) => console.error('Failed to load:', err))
      .finally(() => setIsLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId, status])

  const updateData = (updates: Partial<TheSimpleInvitationData>) => {
    setData((prev) => ({ ...prev, ...updates }))
    setIsDirty(true)
  }

  const updateNested = <K extends keyof TheSimpleInvitationData>(
    key: K,
    updates: Partial<TheSimpleInvitationData[K]>
  ) => {
    setData((prev) => ({ ...prev, [key]: { ...(prev[key] as object), ...updates } }))
    setIsDirty(true)
  }

  // 갤러리 이미지 업로드 (특정 섹션 인스턴스 대상)
  const MAX_GALLERY_IMAGES = 30

  const handleGalleryUpload = async (instanceId: string, files: FileList | null) => {
    if (!files || files.length === 0) return
    const current = data.galleries[instanceId] ?? []
    const remaining = MAX_GALLERY_IMAGES - current.length
    if (remaining <= 0) {
      alert(`갤러리당 최대 ${MAX_GALLERY_IMAGES}장까지 업로드할 수 있습니다.`)
      return
    }
    const fileArray = Array.from(files).slice(0, remaining)
    if (fileArray.length < files.length) {
      alert(`${MAX_GALLERY_IMAGES}장 제한으로 ${fileArray.length}장만 업로드됩니다.`)
    }
    setUploadingCount((c) => c + fileArray.length)
    try {
      await uploadImages(fileArray, {
        invitationId: invitationId || undefined,
        onFileComplete: (_, result) => {
          if (result.imageId && result.webUrl && result.thumbUrl) {
            setData((prev) => {
              const current = prev.galleries[instanceId] ?? []
              return {
                ...prev,
                galleries: {
                  ...prev.galleries,
                  [instanceId]: [
                    ...current,
                    {
                      id: result.imageId!,
                      webUrl: result.webUrl!,
                      thumbUrl: result.thumbUrl!,
                      width: result.width,
                      height: result.height,
                    },
                  ],
                },
              }
            })
            setIsDirty(true)
          }
        },
        onFileError: (_, error) => {
          console.error('Upload error:', error)
        },
      })
    } finally {
      setUploadingCount((c) => Math.max(0, c - fileArray.length))
    }
  }

  // 갤러리 이미지 crop/position settings 업데이트
  const handleGallerySettingsUpdate = (
    instanceId: string,
    imageId: string,
    patch: Partial<TheSimpleImageSettings>
  ) => {
    setData((prev) => {
      const current = prev.galleries[instanceId] ?? []
      return {
        ...prev,
        galleries: {
          ...prev.galleries,
          [instanceId]: current.map((img) =>
            img.id === imageId
              ? {
                  ...img,
                  settings: {
                    ...(img.settings ?? { scale: 1, positionX: 0, positionY: 0 }),
                    ...patch,
                  },
                }
              : img
          ),
        },
      }
    })
    setIsDirty(true)
  }

  // 갤러리 이미지 삭제
  // 고화질로 다시 올리기: 같은 자리의 사진을 새 파일로 바꾸고(줌·위치 유지), 예전 파일은 정리
  const handleGalleryHdReplace = (instanceId: string, oldId: string, res: UploadResult) => {
    if (!res.imageId || !res.webUrl) return
    setData((prev) => ({
      ...prev,
      galleries: {
        ...prev.galleries,
        [instanceId]: (prev.galleries[instanceId] ?? []).map((img) =>
          img.id === oldId
            ? { ...img, id: res.imageId!, webUrl: res.webUrl!, thumbUrl: res.thumbUrl || res.webUrl!, width: res.width, height: res.height }
            : img,
        ),
      },
    }))
    setExpandedImageId(res.imageId)
    setIsDirty(true)
    if (invitationId) {
      deleteImage(oldId, invitationId).catch((err) => console.error('Delete error:', err))
    }
  }

  // 고화질 해제/켜기: 다시 올리지 않고 주소 표시만 바꿈 (고화질 파일은 그대로)
  const handleGalleryHdToggle = (instanceId: string, imageId: string, nextUrl: string) => {
    setData((prev) => ({
      ...prev,
      galleries: {
        ...prev.galleries,
        [instanceId]: (prev.galleries[instanceId] ?? []).map((img) => (img.id === imageId ? { ...img, webUrl: nextUrl } : img)),
      },
    }))
    setIsDirty(true)
  }

  const handleGalleryRemove = async (instanceId: string, imageId: string) => {
    setData((prev) => ({
      ...prev,
      galleries: {
        ...prev.galleries,
        [instanceId]: (prev.galleries[instanceId] ?? []).filter((img) => img.id !== imageId),
      },
    }))
    setIsDirty(true)
    if (invitationId) {
      await deleteImage(imageId, invitationId).catch((err) => console.error('Delete error:', err))
    }
  }

  // 갤러리 사진 순서 변경 (드래그 & 드롭)
  const gallerySensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } })
  )
  const handleGalleryDragEnd = (instanceId: string, event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    setData((prev) => {
      const imgs = prev.galleries[instanceId] ?? []
      const oldIndex = imgs.findIndex((img) => img.id === String(active.id))
      const newIndex = imgs.findIndex((img) => img.id === String(over.id))
      if (oldIndex === -1 || newIndex === -1) return prev
      return {
        ...prev,
        galleries: {
          ...prev.galleries,
          [instanceId]: arrayMove(imgs, oldIndex, newIndex),
        },
      }
    })
    setIsDirty(true)
  }

  // 새 갤러리 섹션 인스턴스 추가
  const MAX_GALLERY_SECTIONS = 5

  const handleAddGallery = () => {
    const galleryCount = data.sectionOrder.filter((id) => getSectionType(id) === 'gallery').length
    if (galleryCount >= MAX_GALLERY_SECTIONS) {
      alert(`갤러리 섹션은 최대 ${MAX_GALLERY_SECTIONS}개까지 추가할 수 있습니다.`)
      return
    }
    const newId = createSectionInstanceId('gallery')
    setData((prev) => {
      const order = [...prev.sectionOrder]
      // 'thanks' 바로 앞에 삽입 (없으면 맨 끝)
      const thanksIdx = order.indexOf('thanks')
      if (thanksIdx >= 0) order.splice(thanksIdx, 0, newId)
      else order.push(newId)
      return {
        ...prev,
        sectionOrder: order,
        sectionVariants: { ...prev.sectionVariants, [newId]: 1 },
        galleries: { ...prev.galleries, [newId]: [] },
      }
    })
    setIsDirty(true)
  }

  // 섹션 인스턴스 제거 (복제 가능 타입 전용)
  const handleRemoveSectionInstance = (instanceId: string) => {
    const type = getSectionType(instanceId)
    if (type === 'gallery') {
      const hasImages = (data.galleries[instanceId]?.length ?? 0) > 0
      if (hasImages && !confirm('이 갤러리에 업로드된 이미지가 사라집니다. 계속할까요?')) return
    }
    setData((prev) => {
      const nextVariants = { ...prev.sectionVariants }
      delete nextVariants[instanceId]
      const nextGalleries = { ...prev.galleries }
      delete nextGalleries[instanceId]
      return {
        ...prev,
        sectionOrder: prev.sectionOrder.filter((id) => id !== instanceId),
        sectionVariants: nextVariants,
        galleries: nextGalleries,
        hiddenSections: prev.hiddenSections.filter((id) => id !== instanceId),
        hiddenDividers: (prev.hiddenDividers || []).filter((id) => id !== instanceId),
      }
    })
    setIsDirty(true)
  }

  // 저장
  const handleSave = async (silent = false) => {
    if (!user && !isAdminMode) {
      try {
        sessionStorage.setItem('editor_draft_the_simple', JSON.stringify(data))
      } catch {
        /* noop */
      }
      const currentUrl = window.location.pathname + window.location.search
      router.push(`/login?redirect=${encodeURIComponent(currentUrl)}`)
      return
    }

    const groomName = data.groom.name.trim()
    const brideName = data.bride.name.trim()
    if (!groomName || !brideName) {
      if (!silent) alert('신랑/신부 이름을 모두 입력해주세요.')
      return
    }

    setIsSaving(true)
    try {
      // OG/카카오 이미지 크롭 처리 — 비율 기반 센터 크롭
      const saveData = { ...data, meta: { ...data.meta } }
      const cropTasks: Promise<void>[] = []

      // 센터 크롭 계산 (이미지 로드 후 비율에 맞게 중앙 잘라내기)
      const calcCenterCrop = (imgUrl: string, targetAspect: number): Promise<{ cropX: number; cropY: number; cropWidth: number; cropHeight: number }> =>
        new Promise((resolve) => {
          const el = new Image()
          el.onload = () => {
            const imgAspect = el.naturalWidth / el.naturalHeight
            let cW: number, cH: number
            if (imgAspect > targetAspect) {
              cH = 1; cW = targetAspect / imgAspect
            } else {
              cW = 1; cH = imgAspect / targetAspect
            }
            resolve({ cropX: (1 - cW) / 2, cropY: (1 - cH) / 2, cropWidth: cW, cropHeight: cH })
          }
          el.onerror = () => resolve({ cropX: 0, cropY: 0, cropWidth: 1, cropHeight: 1 })
          el.src = imgUrl
        })

      // OG 이미지 크롭 (항상 1.91:1)
      // 우선순위: 명시적 OG 이미지 > 인트로 사진 > 갤러리 첫 번째
      const ogImg = data.meta.ogImage
      const ogImgUrl = typeof ogImg === 'object' && ogImg.url ? ogImg.url
        : typeof ogImg === 'string' && ogImg ? ogImg : ''
      const fallbackImgUrl = !ogImgUrl
        ? (data.sections?.intro?.photo?.url || (() => {
            if (!data.galleries) return ''
            for (const key of Object.keys(data.galleries)) {
              const imgs = data.galleries[key]
              if (Array.isArray(imgs) && imgs.length > 0) return (imgs[0] as GalleryImage)?.webUrl || ''
            }
            return ''
          })())
        : ''
      const cropSourceUrl = ogImgUrl || fallbackImgUrl

      if (cropSourceUrl) {
        cropTasks.push(
          calcCenterCrop(cropSourceUrl, 1.91).then(crop =>
            cropAndUploadImage(cropSourceUrl, crop, {
              invitationId: invitationId || undefined, outputWidth: 1200, suffix: 'og-cropped',
            })
          ).then(res => {
            if (res.success && res.url) saveData.meta.ogImageCropped = res.url
            else console.warn('OG 크롭 업로드 실패 (원본 이미지로 대체):', res.error)
          }).catch(err => {
            console.warn('OG 크롭 처리 오류:', err)
          })
        )
      }

      // 카카오 썸네일 크롭 (선택된 비율)
      const kakaoImg = data.meta.kakaoThumbnail
      if (kakaoImg?.url) {
        const ratioMap: Record<string, number> = { '3:4': 3 / 4, '1:1': 1, '3:2': 3 / 2 }
        const kakaoAspect = ratioMap[data.meta.kakaoThumbnailRatio || '1:1']

        cropTasks.push(
          calcCenterCrop(kakaoImg.url, kakaoAspect).then(crop =>
            cropAndUploadImage(kakaoImg.url, crop, {
              invitationId: invitationId || undefined, outputWidth: 800, suffix: 'kakao-cropped',
            })
          ).then(res => {
            if (res.success && res.url) saveData.meta.kakaoThumbnailCropped = res.url
            else console.warn('카카오 크롭 업로드 실패 (원본 이미지로 대체):', res.error)
          }).catch(err => {
            console.warn('카카오 크롭 처리 오류:', err)
          })
        )
      }

      if (cropTasks.length > 0) await Promise.all(cropTasks)

      const payload: Record<string, unknown> = {
        template_id: 'narrative-the-simple',
        groom_name: data.groom.name,
        bride_name: data.bride.name,
        wedding_date: data.wedding.date,
        wedding_time: data.wedding.timeDisplay,
        venue_name: data.wedding.venue.name,
        venue_address: data.wedding.venue.address,
        venue_hall: data.wedding.venue.hall,
        content: JSON.stringify(saveData),
      }
      if (!invitationId && urlSlug) payload.slug = urlSlug

      const response = invitationId
        ? await fetch(`/api/invitations/${invitationId}`, {
            method: 'PUT',
            headers: getAdminHeaders(),
            body: JSON.stringify(payload),
          })
        : await fetch('/api/invitations', {
            method: 'POST',
            headers: getAdminHeaders(),
            body: JSON.stringify(payload),
          })

      const result = (await response.json()) as { error?: string; invitation?: { id: string } }
      if (!response.ok) throw new Error(result.error || '저장에 실패했습니다.')
      if (!invitationId && result.invitation?.id) {
        setInvitationId(result.invitation.id)
        const adminParam = isAdminMode ? '&admin=true' : ''
        window.history.replaceState({}, '', `/editor/the-simple?id=${result.invitation.id}${adminParam}`)
      }
      // 크롭 결과를 data state에 반영 (ShareModal 등에서 최신 URL 사용)
      setData(prev => ({
        ...prev,
        meta: {
          ...prev.meta,
          ...(saveData.meta.ogImageCropped && { ogImageCropped: saveData.meta.ogImageCropped }),
          ...(saveData.meta.kakaoThumbnailCropped && { kakaoThumbnailCropped: saveData.meta.kakaoThumbnailCropped }),
        },
      }))
      setIsDirty(false)
      if (!silent) alert('저장되었습니다!')
    } catch (error) {
      console.error('Save error:', error)
      if (!silent) alert(error instanceof Error ? error.message : '저장에 실패했습니다.')
    } finally {
      setIsSaving(false)
    }
  }

  if (status === 'loading' || (editId && isLoading)) {
    return (
      <div className="ed-ui h-screen flex items-center justify-center bg-white">
        <div className="animate-spin rounded-full h-6 w-6 border border-gray-300 border-t-gray-900" />
      </div>
    )
  }

  return (
    <div className="ed-ui h-screen flex flex-col bg-white">
      {/* Header */}
      <header className="h-12 sm:h-14 bg-white border-b border-stone-200 flex items-center justify-between px-3 sm:px-6 shrink-0">
        <div className="flex items-center gap-2 sm:gap-4">
          <Link href="/">
            <img src="/logo.png" alt="Dear Drawer" className="h-5 sm:h-6 w-auto" />
          </Link>
          <div className="hidden sm:block h-4 w-px bg-stone-200" />
          <span className="hidden sm:inline text-sm text-stone-500 font-light tracking-[0.18em] uppercase">
            THE SIMPLE
            {isDirty && <span className="ml-2 text-stone-700">· 미저장</span>}
          </span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* 미리보기 */}
          <Button
            size="sm"
            variant="outline"
            disabled={!invitationId}
            onClick={() => {
              const path = savedSlug || invitationId
              if (path) window.open(`/i/${path}`, '_blank')
            }}
            className="border-stone-300 text-stone-600 hover:bg-stone-50 rounded-md text-xs tracking-wide disabled:opacity-40"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 sm:mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span className="hidden sm:inline">미리보기</span>
          </Button>
          {/* 공유 */}
          <Button
            size="sm"
            variant="outline"
            disabled={!invitationId}
            onClick={() => setShareOpen(true)}
            className="border-stone-300 text-stone-600 hover:bg-stone-50 rounded-md text-xs tracking-wide disabled:opacity-40"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 sm:mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186l9.566-5.314m-9.566 7.5l9.566 5.314m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-12.814a2.25 2.25 0 103.933-2.185 2.25 2.25 0 00-3.933 2.185z" />
            </svg>
            <span className="hidden sm:inline">공유</span>
          </Button>
          {/* 저장 */}
          <Button
            size="sm"
            disabled={isSaving}
            onClick={() => handleSave()}
            className="bg-stone-900 hover:bg-stone-800 text-white rounded-md text-xs tracking-wide"
          >
            {isSaving ? (
              <>
                <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full sm:mr-2" />
                <span className="hidden sm:inline">저장 중</span>
              </>
            ) : (
              <span className="px-1">저장</span>
            )}
          </Button>
        </div>
      </header>

      {/* Main area */}
      <div className={`flex-1 ${isMobile ? 'flex flex-col' : ''} overflow-hidden`}>
        {/* Mobile: 상단 미리보기 */}
        {isMobile && (
          <>
            <div ref={previewAreaRef} className="flex-shrink-0 overflow-hidden flex items-center justify-center bg-stone-100 relative" style={{ height: splitRatio >= 100 ? 'calc(100% - 30px)' : `${splitRatio}%`, transition: splitAnim ? 'height 0.3s cubic-bezier(0.32, 0.72, 0, 1)' : undefined }}>
              <div className="ed-preview relative h-full overflow-hidden rounded-[10px] shadow-lg" style={{ width: `${180 * previewZoom}px`, transition: 'width 0.15s ease-out' }}>
                <div
                  className="bg-white overflow-hidden absolute top-0 left-0"
                  style={{
                    width: '390px',
                    height: `${100 / (0.462 * previewZoom)}%`,
                    transform: `scale(${0.462 * previewZoom})`,
                    transformOrigin: 'top left',
                    transition: 'transform 0.15s ease-out',
                  }}
                >

                  <div ref={previewScrollRef} className="w-full h-full overflow-y-auto relative" style={{ WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none', ['--ts-intro-vh' as string]: '630px' } as React.CSSProperties}>
                  {(data.coverVariant ?? 0) > 0 && !coverOverlayGone && (
                    <div style={{
                      position: 'absolute', inset: 0, zIndex: 50,
                      background: data.coverVariant === 5 ? 'transparent' : '#000',
                      opacity: coverOverlayFading ? 0 : 1,
                      transition: coverOverlayFading ? 'opacity 0.8s ease-out' : 'none',
                      pointerEvents: coverDismissed ? 'none' : 'auto',
                    }}>
                      <TapToOpenCover
                        key={coverKey}
                        variant={data.coverVariant!}
                        data={{
                          groomName: data.groom.name,
                          brideName: data.bride.name,
                          groomNameEn: data.groom.nameEn || '',
                          brideNameEn: data.bride.nameEn || '',
                          weddingDate: data.wedding.date,
                          weddingTime: data.wedding.timeDisplay,
                          venueName: data.wedding.venue.name,
                          venueHall: data.wedding.venue.hall,
                        }}
                        onOpen={() => {
                          setCoverDismissed(true)
                          setCoverOverlayFading(true)
                          setTimeout(() => setCoverOverlayGone(true), 800)
                        }}
                        onStartOpen={() => setCurtainRevealed(true)}
                      />
                    </div>
                  )}
                  {(data.coverVariant ?? 0) > 0 && coverOverlayGone && (
                    <button
                      type="button"
                      onClick={() => { setCoverDismissed(false); setCoverOverlayFading(false); setCoverOverlayGone(false); setCoverKey((k) => k + 1) }}
                      className="ed-ui absolute top-2 right-2 z-50 px-2 py-1 rounded-full bg-black/60 text-white text-[8px] tracking-wider hover:bg-black/80 transition-colors backdrop-blur-sm"
                    >
                      커버 다시 보기
                    </button>
                  )}
                  {showPreview && <TheSimplePreview data={data} />}
                </div>
                {/* D-Day 팝업 미리보기 (모바일) — 스크롤 영역 바깥 */}
                {ddayPreviewOpen && data.ddayPopup?.enabled && (
                  <DdayPopupOverlay
                    data={data.ddayPopup}
                    weddingDate={data.wedding.date}
                    isPreview
                    onDismiss={() => setDdayPreviewOpen(false)}
                    style={{ position: 'absolute', inset: 0, zIndex: 60 }}
                    pointColor={data.pointColor}
                    fontFamily={resolveKoreanFontFamily(data.fontStyle)}
                  />
                )}
              </div>
              </div>
            </div>

            {/* 드래그 핸들 + 줌 컨트롤 */}
            <div className="flex-shrink-0 flex items-center bg-stone-100 select-none" style={{ height: '30px' }}>
              {/* 줌 버튼 */}
              <div className="flex items-center gap-1 pl-2">
                <button
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.max(0.5, z - 0.25))}
                  className="w-6 h-6 flex items-center justify-center rounded-full text-stone-500 hover:bg-stone-200 text-xs font-bold"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewZoom(1)}
                  className="px-1 text-[10px] text-stone-400 hover:text-stone-600 tabular-nums"
                >
                  {Math.round(previewZoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.min(3, z + 0.25))}
                  className="w-6 h-6 flex items-center justify-center rounded-full text-stone-500 hover:bg-stone-200 text-xs font-bold"
                >
                  +
                </button>
              </div>
              {/* 드래그 바 */}
              <div
                className="flex-1 flex items-center justify-center cursor-row-resize touch-none h-full"
                onTouchStart={(e) => startSplitDrag(e.touches[0].clientY, true)}
                onMouseDown={(e) => startSplitDrag(e.clientY)}
              >
                <span className="block w-9 h-1 rounded-full bg-stone-300" />
              </div>
              {/* 우측 여백 맞춤 */}
              <div className="w-[74px]" />
            </div>
          </>
        )}

        <div className={isMobile ? 'flex-1 overflow-hidden flex flex-col' : 'w-full h-full max-w-[1400px] mx-auto flex'}>
          {/* Preview (desktop) */}
          {!isMobile && (
            <div className="sticky top-0 flex justify-center items-start p-4" style={{ width: `${previewColW}px`, minWidth: `${previewColW}px` }}>
              <div
                className="ed-preview w-[390px] shadow-2xl bg-white overflow-hidden rounded-[22px] relative"
                style={{ height: 'calc(100vh - 88px)', transform: `scale(${previewScale}) translateZ(0)`, transformOrigin: 'top center' }}
              >
                <div className="ts-editor-scroll w-full h-full overflow-y-auto relative" style={{ WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none', ['--ts-intro-vh' as string]: 'calc(100vh - 88px)' } as React.CSSProperties}>
                  {(data.coverVariant ?? 0) > 0 && !coverOverlayGone && (
                    <div style={{
                      position: 'absolute', inset: 0, zIndex: 50,
                      background: data.coverVariant === 5 ? 'transparent' : '#000',
                      opacity: coverOverlayFading ? 0 : 1,
                      transition: coverOverlayFading ? 'opacity 0.8s ease-out' : 'none',
                      pointerEvents: coverDismissed ? 'none' : 'auto',
                    }}>
                      <TapToOpenCover
                        key={coverKey}
                        variant={data.coverVariant!}
                        data={{
                          groomName: data.groom.name,
                          brideName: data.bride.name,
                          groomNameEn: data.groom.nameEn || '',
                          brideNameEn: data.bride.nameEn || '',
                          weddingDate: data.wedding.date,
                          weddingTime: data.wedding.timeDisplay,
                          venueName: data.wedding.venue.name,
                          venueHall: data.wedding.venue.hall,
                        }}
                        onOpen={() => {
                          setCoverDismissed(true)
                          setCoverOverlayFading(true)
                          setTimeout(() => setCoverOverlayGone(true), 800)
                        }}
                        onStartOpen={() => setCurtainRevealed(true)}
                      />
                    </div>
                  )}
                  {(data.coverVariant ?? 0) > 0 && coverOverlayGone && (
                    <button
                      type="button"
                      onClick={() => { setCoverDismissed(false); setCoverOverlayFading(false); setCoverOverlayGone(false); setCoverKey((k) => k + 1) }}
                      className="ed-ui absolute top-3 right-3 z-50 px-3 py-1.5 rounded-full bg-black/60 text-white text-[10px] tracking-wider hover:bg-black/80 transition-colors backdrop-blur-sm"
                    >
                      커버 다시 보기
                    </button>
                  )}
                  {showPreview && <TheSimplePreview data={data} />}
                </div>
                {/* D-Day 팝업 미리보기 — 스크롤 영역 바깥 */}
                {ddayPreviewOpen && data.ddayPopup?.enabled && (
                  <DdayPopupOverlay
                    data={data.ddayPopup}
                    weddingDate={data.wedding.date}
                    isPreview
                    onDismiss={() => setDdayPreviewOpen(false)}
                    style={{ position: 'absolute', inset: 0, zIndex: 60 }}
                    pointColor={data.pointColor}
                    fontFamily={resolveKoreanFontFamily(data.fontStyle)}
                  />
                )}
              </div>
            </div>
          )}

          {/* Editor panel */}
          <div
            className="flex-1 flex flex-col overflow-hidden p-4"
            style={isMobile ? undefined : { height: 'calc(100vh - 56px)' }}
          >
              <div className="bg-white border border-stone-200 rounded-lg p-6 overflow-y-auto flex-1">
                <div className="max-w-xl mx-auto space-y-8">
                  {/* 폰트 · 영문/한글 폰트 선택 (매거진 에디터와 동일 목록) */}
                  <section className="space-y-4">
                    <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-stone-800 border-b border-stone-300 pb-2">
                      폰트
                    </h2>
                    <div className="grid grid-cols-1 gap-4">
                      {/* 영문 디스플레이 폰트 — 항상 펼쳐진 목록 + 접기 */}
                      <div>
                        <button
                          type="button"
                          onClick={() => setDisplayFontOpen((v) => !v)}
                          className="w-full flex items-center justify-between"
                        >
                          <span className="text-xs text-stone-500">영문 디스플레이 폰트</span>
                          <span className="flex items-center gap-1 text-[10px] text-stone-400">
                            {DISPLAY_FONTS.find((f) => f.id === (data.displayFont || DEFAULT_DISPLAY_FONT_ID))?.name}
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transform: displayFontOpen ? 'rotate(180deg)' : 'none', transition: 'transform .2s ease' }}><path d="M6 9l6 6 6-6" /></svg>
                          </span>
                        </button>
                        {displayFontOpen && (
                          <div className="mt-2 grid grid-cols-2 gap-1.5">
                            {DISPLAY_FONTS.map((font) => {
                              const active = font.id === (data.displayFont || DEFAULT_DISPLAY_FONT_ID)
                              return (
                                <button
                                  key={font.id}
                                  type="button"
                                  onClick={() => updateData({ displayFont: font.id })}
                                  className={`px-2 py-2 rounded-md border text-sm text-center transition-colors ${active ? 'border-stone-800 bg-stone-800 text-white' : 'border-stone-200 bg-white text-stone-600 hover:border-stone-400'}`}
                                  style={{ fontFamily: font.fontFamily }}
                                >
                                  {font.name}
                                </button>
                              )
                            })}
                          </div>
                        )}
                      </div>
                      {/* 한글 본문 폰트 — 항상 펼쳐진 목록 + 접기 */}
                      <div>
                        <button
                          type="button"
                          onClick={() => setKoreanFontOpen((v) => !v)}
                          className="w-full flex items-center justify-between"
                        >
                          <span className="text-xs text-stone-500">한글 본문 폰트</span>
                          <span className="flex items-center gap-1 text-[10px] text-stone-400">
                            {KOREAN_FONTS.find((f) => f.id === (data.fontStyle || DEFAULT_KOREAN_FONT_ID))?.name}
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transform: koreanFontOpen ? 'rotate(180deg)' : 'none', transition: 'transform .2s ease' }}><path d="M6 9l6 6 6-6" /></svg>
                          </span>
                        </button>
                        {koreanFontOpen && (
                          <div className="mt-2 grid grid-cols-2 gap-1.5">
                            {KOREAN_FONTS.map((font) => {
                              const active = font.id === (data.fontStyle || DEFAULT_KOREAN_FONT_ID)
                              return (
                                <button
                                  key={font.id}
                                  type="button"
                                  onClick={() => updateData({ fontStyle: font.id })}
                                  className={`px-2 py-2 rounded-md border text-sm text-center transition-colors ${active ? 'border-stone-800 bg-stone-800 text-white' : 'border-stone-200 bg-white text-stone-600 hover:border-stone-400'}`}
                                  style={{ fontFamily: font.fontFamily }}
                                >
                                  {font.name}
                                </button>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </section>

                  {/* 디자인 · 디바이더, 섹션 간격, 글자 크기 */}
                  <section className="space-y-4">
                    <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-stone-800 border-b border-stone-300 pb-2">
                      디자인
                    </h2>

                    {/* 디바이더 variant */}
                    <div className="space-y-2">
                      <span className="text-xs text-stone-500">섹션 구분선</span>
                      <div className="grid grid-cols-6 gap-2">
                        {[0, 1, 2, 3, 4, 5].map((v) => {
                          const active = (data.dividerVariant ?? 1) === v
                          return (
                            <button
                              key={v}
                              type="button"
                              onClick={() => updateData({ dividerVariant: v })}
                              className={`h-12 rounded-md border flex items-center justify-center transition-colors ${
                                active
                                  ? 'border-stone-900 bg-stone-50'
                                  : 'border-stone-200 bg-white hover:border-stone-400'
                              }`}
                              aria-label={`divider variant ${v}`}
                            >
                              <DividerPreview variant={v} />
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* 포인트 컬러 */}
                    <div className="space-y-2">
                      <span className="text-xs text-stone-500">포인트 컬러</span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[
                          { label: '골드', value: '#B8A88A' },
                          { label: '로즈', value: '#C4A0A0' },
                          { label: '라벤더', value: '#A8A0C0' },
                          { label: '민트', value: '#8CB8A8' },
                          { label: '코랄', value: '#C8968C' },
                          { label: '스카이', value: '#8CACC8' },
                          { label: '그레이', value: '#999999' },
                          { label: '블랙', value: '#333333' },
                        ].map(({ label, value }) => {
                          const active = (data.pointColor || '#B8A88A') === value
                          return (
                            <button
                              key={value}
                              type="button"
                              onClick={() => updateData({ pointColor: value })}
                              title={label}
                              className={`w-7 h-7 rounded-full border-2 transition-all ${
                                active ? 'border-stone-900 scale-110' : 'border-stone-200 hover:border-stone-400'
                              }`}
                              style={{ background: value }}
                            />
                          )
                        })}
                        <ColorField
                          label="포인트 컬러"
                          value={data.pointColor || '#B8A88A'}
                          onChange={(hex) => updateData({ pointColor: hex })}
                        />
                      </div>
                    </div>

                    {/* 카드 배경 */}
                    <div className="space-y-2">
                      <span className="text-xs text-stone-500">카드 배경</span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[
                          { label: '라이트그레이', value: '#f5f5f5' },
                          { label: '웜그레이', value: '#f0eeeb' },
                          { label: '화이트', value: '#ffffff' },
                          { label: '베이지', value: '#f5f0eb' },
                          { label: '라벤더', value: '#f0edf5' },
                          { label: '민트', value: '#edf5f2' },
                          { label: '피치', value: '#f5edea' },
                          { label: '스카이', value: '#edf2f5' },
                        ].map(({ label, value }) => {
                          const active = (data.cardBg || '#f5f5f5') === value
                          return (
                            <button
                              key={value}
                              type="button"
                              onClick={() => updateData({ cardBg: value })}
                              title={label}
                              className={`w-7 h-7 rounded-full border-2 transition-all ${
                                active ? 'border-stone-900 scale-110' : 'border-stone-200 hover:border-stone-400'
                              }`}
                              style={{ background: value }}
                            />
                          )
                        })}
                        <ColorField
                          label="카드 배경"
                          value={data.cardBg || '#f5f5f5'}
                          onChange={(hex) => updateData({ cardBg: hex })}
                        />
                      </div>
                    </div>

                    {/* 섹션 배경 */}
                    <div className="space-y-2">
                      <span className="text-xs text-stone-500">섹션 배경</span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => updateData({ sectionBgMode: 'plain', sectionBgMap: {} })}
                          className={`flex-1 py-2 rounded-md border text-xs transition-colors ${
                            (data.sectionBgMode || 'plain') === 'plain'
                              ? 'border-stone-900 bg-stone-50 text-stone-900'
                              : 'border-stone-200 bg-white text-stone-500 hover:border-stone-400'
                          }`}
                        >
                          원색 배경
                        </button>
                        <button
                          type="button"
                          onClick={() => updateData({ sectionBgMode: 'tinted', sectionBgMap: {}, dividerVariant: 0 })}
                          className={`flex-1 py-2 rounded-md border text-xs transition-colors ${
                            data.sectionBgMode === 'tinted'
                              ? 'border-stone-900 bg-stone-50 text-stone-900'
                              : 'border-stone-200 bg-white text-stone-500 hover:border-stone-400'
                          }`}
                        >
                          틴티드 배경
                        </button>
                      </div>
                      {/* 원색 배경 색 — 원색일 땐 전체, 틴티드일 땐 틴트가 아닌 섹션 */}
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        {[
                          { label: '화이트', value: '#FFFFFF' },
                          { label: '아이보리', value: '#FCFAF6' },
                          { label: '크림', value: '#FAF6EF' },
                          { label: '웜그레이', value: '#F7F6F4' },
                          { label: '스카이', value: '#F5F8FB' },
                          { label: '블러시', value: '#FCF7F6' },
                        ].map(({ label, value }) => {
                          const active = (data.plainBg || '#FFFFFF').toUpperCase() === value
                          return (
                            <button
                              key={value}
                              type="button"
                              onClick={() => updateData({ plainBg: value === '#FFFFFF' ? undefined : value })}
                              title={label}
                              className={`w-7 h-7 rounded-full border-2 transition-all ${
                                active ? 'border-stone-900 scale-110' : 'border-stone-200 hover:border-stone-400'
                              }`}
                              style={{ background: value }}
                            />
                          )
                        })}
                        <ColorField
                          label="원색 배경 색상"
                          value={data.plainBg || '#FFFFFF'}
                          onChange={(hex) => updateData({ plainBg: hex })}
                        />
                      </div>
                      {data.sectionBgMode === 'tinted' && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          {[
                            { label: '웜화이트', value: '#FAF8F5' },
                            { label: '그레이쉬', value: '#F5F5F3' },
                            { label: '피치', value: '#FBF5F3' },
                            { label: '라벤더', value: '#F6F4F9' },
                            { label: '민트', value: '#F3F8F6' },
                          ].map(({ label, value }) => {
                            const active = (data.tintedColor || '#FAF8F5') === value
                            return (
                              <button
                                key={value}
                                type="button"
                                onClick={() => updateData({ tintedColor: value })}
                                title={label}
                                className={`w-7 h-7 rounded-full border-2 transition-all ${
                                  active ? 'border-stone-900 scale-110' : 'border-stone-200 hover:border-stone-400'
                                }`}
                                style={{ background: value }}
                              />
                            )
                          })}
                          <ColorField
                            label="틴트 색상"
                            value={data.tintedColor || '#FAF8F5'}
                            onChange={(hex) => updateData({ tintedColor: hex })}
                          />
                        </div>
                      )}
                    </div>

                    {/* 섹션 간격 */}
                    <label className="block">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-stone-500">섹션 간격</span>
                        <span className="text-[10px] text-stone-400">
                          {Math.round((data.sectionSpacing ?? 1) * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={60}
                        max={150}
                        step={5}
                        value={Math.round((data.sectionSpacing ?? 1) * 100)}
                        onChange={(e) =>
                          updateData({ sectionSpacing: parseInt(e.target.value, 10) / 100 })
                        }
                        className="mt-2 w-full h-1.5 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-stone-800"
                      />
                    </label>

                    {/* 글자 크기 */}
                    <label className="block">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-stone-500">글자 크기</span>
                        <span className="text-[10px] text-stone-400">
                          {Math.round((data.fontScale ?? 1) * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={85}
                        max={120}
                        step={5}
                        value={Math.round((data.fontScale ?? 1) * 100)}
                        onChange={(e) =>
                          updateData({ fontScale: parseInt(e.target.value, 10) / 100 })
                        }
                        className="mt-2 w-full h-1.5 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-stone-800"
                      />
                    </label>


                    {/* 상단문구 크기 — 섹션마다 제목 위 작은 영문 라벨 (INVITATION · GALLERY …) */}
                    <label className="block">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-stone-500">상단문구 크기</span>
                        <span className="text-[10px] text-stone-400">
                          {Math.round((data.eyebrowScale ?? 1) * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={85}
                        max={150}
                        step={5}
                        value={Math.round((data.eyebrowScale ?? 1) * 100)}
                        onChange={(e) =>
                          updateData({ eyebrowScale: parseInt(e.target.value, 10) / 100 })
                        }
                        className="mt-2 w-full h-1.5 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-stone-800"
                      />
                    </label>
                  </section>

                  {/* 기본 정보 */}
                  <section className="space-y-4">
                    <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-stone-800 border-b border-stone-300 pb-2">
                      기본 정보
                    </h2>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="text-xs text-stone-500">신랑 이름</span>
                        <input
                          type="text"
                          value={data.groom.name}
                          onChange={(e) => updateNested('groom', { ...data.groom, name: e.target.value })}
                          className="mt-1 w-full border border-stone-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-stone-600"
                          placeholder="예: 한지훈"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs text-stone-500">신부 이름</span>
                        <input
                          type="text"
                          value={data.bride.name}
                          onChange={(e) => updateNested('bride', { ...data.bride, name: e.target.value })}
                          className="mt-1 w-full border border-stone-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-stone-600"
                          placeholder="예: 윤서연"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="text-xs text-stone-500">신랑 영문이름</span>
                        <input
                          type="text"
                          value={data.groom.nameEn ?? ''}
                          onChange={(e) => updateNested('groom', { ...data.groom, nameEn: e.target.value })}
                          className="mt-1 w-full border border-stone-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-stone-600"
                          placeholder="예: Jihun"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs text-stone-500">신부 영문이름</span>
                        <input
                          type="text"
                          value={data.bride.nameEn ?? ''}
                          onChange={(e) => updateNested('bride', { ...data.bride, nameEn: e.target.value })}
                          className="mt-1 w-full border border-stone-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-stone-600"
                          placeholder="예: Seoyeon"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="text-xs text-stone-500">신랑 연락처</span>
                        <input
                          type="tel"
                          value={data.groom.phone ?? ''}
                          onChange={(e) => updateNested('groom', { ...data.groom, phone: e.target.value })}
                          className="mt-1 w-full border border-stone-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-stone-600"
                          placeholder="010-0000-0000"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs text-stone-500">신부 연락처</span>
                        <input
                          type="tel"
                          value={data.bride.phone ?? ''}
                          onChange={(e) => updateNested('bride', { ...data.bride, phone: e.target.value })}
                          className="mt-1 w-full border border-stone-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-stone-600"
                          placeholder="010-0000-0000"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="text-xs text-stone-500">예식일</span>
                        <input
                          type="date"
                          value={data.wedding.date}
                          onChange={(e) =>
                            updateNested('wedding', { ...data.wedding, date: e.target.value })
                          }
                          className="mt-1 w-full border border-stone-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-stone-600"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs text-stone-500">예식 시간 (24h)</span>
                        <input
                          type="time"
                          value={data.wedding.time}
                          onChange={(e) =>
                            updateNested('wedding', { ...data.wedding, time: e.target.value })
                          }
                          className="mt-1 w-full border border-stone-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-stone-600"
                        />
                      </label>
                    </div>
                    <WeddingDateNote className="-mt-1" />

                    <label className="block">
                      <span className="text-xs text-stone-500">시간 표시 (프리뷰용)</span>
                      <input
                        type="text"
                        value={data.wedding.timeDisplay}
                        onChange={(e) =>
                          updateNested('wedding', { ...data.wedding, timeDisplay: e.target.value })
                        }
                        className="mt-1 w-full border border-stone-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-stone-600"
                        placeholder="오후 1시"
                      />
                    </label>

                    <label className="flex items-center justify-between gap-3 py-1.5 border-t border-stone-100 cursor-pointer">
                      <span className="text-xs text-stone-600">날짜 · 시간 표시</span>
                      <input
                        type="checkbox"
                        checked={data.wedding.showDate !== false}
                        onChange={(e) => updateNested('wedding', { ...data.wedding, showDate: e.target.checked })}
                        className="accent-stone-600 w-4 h-4 shrink-0"
                      />
                    </label>

                    <label className="flex items-center justify-between gap-3 py-1.5 cursor-pointer">
                      <span className="text-xs text-stone-600">장소 · 오시는 길 표시</span>
                      <input
                        type="checkbox"
                        checked={data.wedding.showVenue !== false}
                        onChange={(e) => updateNested('wedding', { ...data.wedding, showVenue: e.target.checked })}
                        className="accent-stone-600 w-4 h-4 shrink-0"
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="text-xs text-stone-500">예식장 이름</span>
                        <input
                          type="text"
                          value={data.wedding.venue.name}
                          onChange={(e) =>
                            updateNested('wedding', {
                              ...data.wedding,
                              venue: { ...data.wedding.venue, name: e.target.value },
                            })
                          }
                          className="mt-1 w-full border border-stone-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-stone-600"
                          placeholder="예: 그랜드 하얏트 서울"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs text-stone-500">홀 / 층</span>
                        <input
                          type="text"
                          value={data.wedding.venue.hall ?? ''}
                          onChange={(e) =>
                            updateNested('wedding', {
                              ...data.wedding,
                              venue: { ...data.wedding.venue, hall: e.target.value },
                            })
                          }
                          className="mt-1 w-full border border-stone-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-stone-600"
                          placeholder="예: 그랜드볼룸 3F"
                        />
                      </label>
                    </div>

                    <label className="block">
                      <span className="text-xs text-stone-500">예식장 주소</span>
                      <input
                        type="text"
                        value={data.wedding.venue.address}
                        onChange={(e) =>
                          updateNested('wedding', {
                            ...data.wedding,
                            venue: { ...data.wedding.venue, address: e.target.value },
                          })
                        }
                        className="mt-1 w-full border border-stone-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-stone-600"
                        placeholder="서울특별시 용산구..."
                      />
                    </label>
                    <EditorMapPreview
                      address={data.wedding.venue.address}
                      venueName={data.wedding.venue.name}
                    />
                  </section>

                  {/* 커버 (Tap to Open) */}
                  <section className="space-y-3">
                    <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-stone-800 border-b border-stone-300 pb-2">
                      커버 · Tap to Open
                    </h2>
                    <div className="flex flex-wrap gap-1.5">
                      {COVER_VARIANTS.map((cv) => {
                        const isActive = (data.coverVariant ?? 0) === cv.value
                        return (
                          <button
                            key={cv.value}
                            type="button"
                            onClick={() => updateData({ coverVariant: cv.value })}
                            className={`px-2.5 py-1.5 rounded border text-[11px] transition-colors ${
                              isActive
                                ? 'bg-stone-900 border-stone-900 text-white'
                                : 'bg-white border-stone-200 text-stone-500 hover:border-stone-400'
                            }`}
                          >
                            {cv.value === 0 ? cv.label : `V${cv.value}`}
                            <span className="ml-1 text-[9px] opacity-70">{cv.value === 0 ? '' : cv.label}</span>
                          </button>
                        )
                      })}
                    </div>
                  </section>

                  {/* 청첩장 언어 (영어권 결혼식용) */}
                  <section className="space-y-3">
                    <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-stone-800 border-b border-stone-300 pb-2">
                      언어
                    </h2>
                    <p className="rounded-lg border border-stone-200 bg-white p-3 text-[11.5px] text-stone-500 leading-relaxed">
                      <b className="font-semibold text-stone-800">English</b> 선택 시 요일·시간·RSVP·메뉴는 영어로, 지도는 구글지도로 표시됩니다. <b className="font-semibold text-stone-800">본문 텍스트</b>는 자동 번역되지 않으므로 각 섹션에서 직접 입력해야 합니다.
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {([
                        { value: 'ko' as const, label: '한글' },
                        { value: 'en' as const, label: 'English' },
                      ]).map((opt) => {
                        const isActive = (data.language || 'ko') === opt.value
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => updateData({ language: opt.value })}
                            className={`p-2.5 rounded-lg border text-sm transition-colors ${
                              isActive
                                ? 'bg-stone-900 border-stone-900 text-white'
                                : 'bg-white border-stone-200 text-stone-600 hover:border-stone-400'
                            }`}
                          >
                            {opt.label}
                          </button>
                        )
                      })}
                    </div>
                    <label className="flex items-center gap-2 text-sm text-stone-700 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={data.showFooterShare !== false}
                        onChange={(e) => updateData({ showFooterShare: e.target.checked })}
                      />
                      공유 버튼 표시 (하단 + 메뉴/네비)
                    </label>
                  </section>

                  {/* 네비게이션 스타일 */}
                  <section className="space-y-3">
                    <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-stone-800 border-b border-stone-300 pb-2">
                      네비게이션 스타일
                    </h2>
                    <div className="grid grid-cols-3 gap-2">
                      {([
                        { value: 'hamburger' as const, label: '햄버거 버튼', desc: '우측 하단 원형 메뉴' },
                        { value: 'bottom-nav' as const, label: '하단 네비바', desc: '아이콘+텍스트 고정 바' },
                        { value: 'bottom-mini' as const, label: '미니 네비바', desc: '아이콘만, 반투명' },
                      ]).map((opt) => {
                        const isActive = (data.navStyle || 'hamburger') === opt.value
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => updateData({ navStyle: opt.value })}
                            className={`flex flex-col items-center p-2.5 rounded-lg border transition-colors ${
                              isActive
                                ? 'bg-stone-900 border-stone-900 text-white'
                                : 'bg-white border-stone-200 text-stone-600 hover:border-stone-400'
                            }`}
                          >
                            <div className="mb-1.5">
                              {opt.value === 'hamburger' && (
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${isActive ? 'bg-stone-700' : 'bg-stone-100'}`}>
                                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                                    <line x1="4" y1="6" x2="20" y2="6" strokeLinecap="round" />
                                    <line x1="4" y1="12" x2="20" y2="12" strokeLinecap="round" />
                                    <line x1="4" y1="18" x2="14" y2="18" strokeLinecap="round" />
                                  </svg>
                                </div>
                              )}
                              {opt.value === 'bottom-nav' && (
                                <div className={`w-full h-7 rounded flex items-center justify-center gap-2 px-1 ${isActive ? 'bg-stone-700' : 'bg-stone-100'}`}>
                                  {['축하', '참석', '길'].map((t) => (
                                    <div key={t} className="flex flex-col items-center">
                                      <div className={`w-2 h-2 rounded-full ${isActive ? 'bg-stone-400' : 'bg-stone-300'}`} />
                                      <span className="text-[7px] mt-0.5 opacity-70">{t}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                              {opt.value === 'bottom-mini' && (
                                <div className={`w-full h-6 rounded-full flex items-center justify-center gap-2 px-1 ${isActive ? 'bg-stone-700/70' : 'bg-stone-100/70'}`}>
                                  {[1, 2, 3].map((i) => (
                                    <div key={i} className={`w-2.5 h-2.5 rounded-full ${isActive ? 'bg-stone-400' : 'bg-stone-300'}`} />
                                  ))}
                                </div>
                              )}
                            </div>
                            <p className="text-[10px] font-medium">{opt.label}</p>
                            <p className={`text-[9px] mt-0.5 break-keep ${isActive ? 'text-stone-300' : 'text-stone-400'}`}>{opt.desc}</p>
                          </button>
                        )
                      })}
                    </div>
                  </section>

                  {/* 섹션 순서 · UI 대안 */}
                  <section className="space-y-3">
                    <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-stone-800 border-b border-stone-300 pb-2">
                      섹션 순서 · UI 대안
                    </h2>
                    <SectionListPanel
                      sectionOrder={data.sectionOrder}
                      sectionVariants={data.sectionVariants}
                      hiddenSections={data.hiddenSections}
                      hiddenDividers={data.hiddenDividers}
                      onToggleDivider={(id) =>
                        updateData({
                          hiddenDividers: (data.hiddenDividers || []).includes(id)
                            ? (data.hiddenDividers || []).filter((s) => s !== id)
                            : [...(data.hiddenDividers || []), id],
                        })
                      }
                      duplicableTypes={['gallery']}
                      renderSectionContent={(id) => {
                        const type = getSectionType(id)

                        // 인트로 에디터
                        if (type === 'intro') {
                          return (
                            <IntroEditor
                              value={data.sections.intro}
                              variant={data.sectionVariants[id] ?? 1}
                              onChange={(next) =>
                                updateData({
                                  sections: { ...data.sections, intro: next },
                                })
                              }
                              introFontScale={data.introFontScale ?? data.fontScale ?? 1}
                              onScale={(patch) => updateData(patch)}
                            />
                          )
                        }

                        // 인사말 에디터
                        if (type === 'greeting') {
                          return (
                            <GreetingEditor
                              value={data.sections.greeting}
                              onChange={(next) =>
                                updateData({
                                  sections: { ...data.sections, greeting: next },
                                })
                              }
                            />
                          )
                        }

                        // 예식 정보 에디터
                        if (type === 'info') {
                          return (
                            <InfoEditor
                              value={data.sections.info}
                              showDate={data.wedding.showDate}
                              onShowDateChange={(next) =>
                                updateNested('wedding', { showDate: next })
                              }
                              onChange={(next) =>
                                updateData({
                                  sections: { ...data.sections, info: next },
                                })
                              }
                            />
                          )
                        }

                        // 오시는 길 에디터
                        if (type === 'direction') {
                          return (
                            <DirectionEditor
                              value={data.sections.direction}
                              showVenue={data.wedding.showVenue}
                              onShowVenueChange={(next) =>
                                updateNested('wedding', { showVenue: next })
                              }
                              onChange={(next) =>
                                updateData({
                                  sections: { ...data.sections, direction: next },
                                })
                              }
                            />
                          )
                        }

                        // 커플 에디터
                        if (type === 'couple') {
                          return (
                            <CoupleEditor
                              value={data.sections.couple}
                              onChange={(next) =>
                                updateData({
                                  sections: { ...data.sections, couple: next },
                                })
                              }
                            />
                          )
                        }

                        // 가족 소개 에디터
                        if (type === 'family') {
                          return (
                            <FamilyEditor
                              value={data.sections.family}
                              groomName={data.groom.name}
                              brideName={data.bride.name}
                              onChange={(next) =>
                                updateData({
                                  sections: { ...data.sections, family: next },
                                })
                              }
                            />
                          )
                        }

                        // 러브스토리 에디터
                        if (type === 'lovestory') {
                          return (
                            <LoveStoryEditor
                              value={data.sections.lovestory}
                              onChange={(next) =>
                                updateData({
                                  sections: { ...data.sections, lovestory: next },
                                })
                              }
                            />
                          )
                        }

                        // 인터뷰 에디터
                        if (type === 'interview') {
                          return (
                            <InterviewEditor
                              value={data.sections.interview}
                              onChange={(next) =>
                                updateData({
                                  sections: { ...data.sections, interview: next },
                                })
                              }
                            />
                          )
                        }

                        // 결혼식 안내 에디터
                        if (type === 'guide') {
                          return (
                            <GuideEditor
                              value={data.sections.guide}
                              onChange={(next) =>
                                updateData({
                                  sections: { ...data.sections, guide: next },
                                })
                              }
                            />
                          )
                        }

                        // 계좌번호 안내 에디터
                        if (type === 'account') {
                          return (
                            <div className="space-y-5">
                              <AccountRevealField value={data.accountReveal} weddingDate={data.wedding?.date} onChange={(v) => updateData({ accountReveal: v })} />
                              <AccountEditor
                                value={data.sections.account}
                                onChange={(next) =>
                                  updateData({
                                    sections: { ...data.sections, account: next },
                                  })
                                }
                              />
                            </div>
                          )
                        }

                        // 영상 에디터
                        if (type === 'video') {
                          return (
                            <VideoEditor
                              value={data.sections.video}
                              invitationId={invitationId}
                              onChange={(next) =>
                                updateData({
                                  sections: { ...data.sections, video: next },
                                })
                              }
                            />
                          )
                        }

                        // RSVP 에디터
                        if (type === 'rsvp') {
                          return (
                            <RsvpEditor
                              value={data.sections.rsvp}
                              variant={data.sectionVariants[id] ?? 1}
                              shareSlug={savedSlug || invitationId || undefined}
                              invitationId={invitationId || undefined}
                              onChange={(next) =>
                                updateData({
                                  sections: { ...data.sections, rsvp: next },
                                })
                              }
                            />
                          )
                        }

                        // 방명록 에디터
                        if (type === 'guestbook') {
                          const gb = data.sections.guestbook || { subtitle: '따뜻한 한 마디를 남겨주세요' }
                          return (
                            <div className="space-y-3">
                              <label className="block">
                                <span className="text-[10px] uppercase tracking-wider text-stone-400">안내 문구</span>
                                <input
                                  type="text"
                                  value={gb.subtitle || ''}
                                  onChange={(e) =>
                                    updateData({
                                      sections: { ...data.sections, guestbook: { ...gb, subtitle: e.target.value } },
                                    })
                                  }
                                  placeholder="따뜻한 한 마디를 남겨주세요"
                                  className="mt-0.5 w-full border border-stone-200 rounded-md px-2.5 py-1.5 text-xs focus:outline-none focus:border-stone-600 bg-white"
                                />
                              </label>
                            </div>
                          )
                        }

                        // 감사 인사 에디터
                        if (type === 'thanks') {
                          return (
                            <ThanksEditor
                              value={data.sections.thanks}
                              onChange={(next) =>
                                updateData({
                                  sections: { ...data.sections, thanks: next },
                                })
                              }
                            />
                          )
                        }

                        if (type !== 'gallery') return null
                        const images = data.galleries[id] ?? []
                        const galleryEyebrow = data.galleryEyebrows?.[id] ?? 'Gallery'
                        return (
                          <div className="space-y-2">
                            {/* 갤러리 섹션 제목 */}
                            <label className="block">
                              <span className="text-[10px] uppercase tracking-wider text-stone-400">섹션 제목</span>
                              <input
                                type="text"
                                value={galleryEyebrow}
                                onChange={(e) =>
                                  updateData({
                                    galleryEyebrows: {
                                      ...(data.galleryEyebrows || {}),
                                      [id]: e.target.value,
                                    },
                                  })
                                }
                                placeholder="비워두면 제목 숨김"
                                className="mt-1 w-full border border-stone-200 rounded-md px-3 py-1.5 text-xs focus:outline-none focus:border-stone-600"
                              />
                            </label>
                            <div className="text-[10px] uppercase tracking-wider text-stone-400">
                              사진 ({images.length}장)
                            </div>
                            {images.length > 0 && (
                              <DndContext
                                sensors={gallerySensors}
                                collisionDetection={closestCenter}
                                onDragEnd={(event) => handleGalleryDragEnd(id, event)}
                              >
                                <SortableContext
                                  items={images.map((img) => img.id)}
                                  strategy={rectSortingStrategy}
                                >
                                  <div className="grid grid-cols-3 gap-2">
                                    {images.map((img) => (
                                      <SortableGalleryItem
                                        key={img.id}
                                        img={img}
                                        isExpanded={expandedImageId === img.id}
                                        onRemove={() => handleGalleryRemove(id, img.id)}
                                        onToggleExpand={() =>
                                          setExpandedImageId(expandedImageId === img.id ? null : img.id)
                                        }
                                        hdOption={data.galleryZoomEnabled === true}
                                        invitationId={invitationId || undefined}
                                        onHdUploaded={(res) => handleGalleryHdReplace(id, img.id, res)}
                                        onHdToggle={(u) => handleGalleryHdToggle(id, img.id, u)}
                                      />
                                    ))}
                                  </div>
                                </SortableContext>
                              </DndContext>
                            )}
                            {expandedImageId &&
                              images.find((img) => img.id === expandedImageId) && (
                                <div className="mt-3 p-3 bg-stone-50 border border-stone-200 rounded-md space-y-2">
                                  <div className="text-[10px] text-stone-500 text-center">
                                    이미지 줌 · 위치 조정
                                  </div>
                                  {(() => {
                                    const img = images.find((x) => x.id === expandedImageId)!
                                    const settings: TheSimpleImageSettings =
                                      img.settings ?? { scale: 1, positionX: 0, positionY: 0 }
                                    return (
                                      <ImageZoomEditor
                                        imageUrl={img.webUrl}
                                        scale={settings.scale ?? 1}
                                        positionX={settings.positionX ?? 0}
                                        positionY={settings.positionY ?? 0}
                                        onUpdate={(patch) =>
                                          handleGallerySettingsUpdate(id, img.id, patch)
                                        }
                                        containerWidth={220}
                                      />
                                    )
                                  })()}
                                  {data.galleryZoomEnabled === true && (() => {
                                    const img = images.find((x) => x.id === expandedImageId)!
                                    return (
                                      <div className="text-center">
                                        <HdReuploadButton
                                          className="text-[11px]"
                                          invitationId={invitationId || undefined}
                                          url={img.webUrl}
                                          onUploaded={(res) => handleGalleryHdReplace(id, img.id, res)}
                                          onToggle={(u) => handleGalleryHdToggle(id, img.id, u)}
                                        />
                                      </div>
                                    )
                                  })()}
                                </div>
                              )}
                            {/* 행 패턴 편집 UI (V3~V5 커스텀 레이아웃) */}
                            {(() => {
                              const gv = data.sectionVariants[id] ?? 1
                              if (gv < 3 || gv > 5) return null
                              const defaultPattern = GALLERY_DEFAULT_PATTERNS[gv] ?? [1]
                              const currentPattern = data.galleryRowPatterns?.[id] ?? defaultPattern
                              const updatePattern = (next: number[]) => {
                                updateData({
                                  galleryRowPatterns: {
                                    ...(data.galleryRowPatterns || {}),
                                    [id]: next,
                                  },
                                })
                              }
                              return (
                                <div className="mt-3 p-3 bg-stone-50 border border-stone-200 rounded-md space-y-2">
                                  <div className="text-[10px] text-stone-600 font-medium uppercase tracking-wider">
                                    레이아웃 설정
                                  </div>
                                  <div className="space-y-1.5">
                                    {currentPattern.map((count, rowIdx) => (
                                      <div key={rowIdx} className="flex items-center gap-2">
                                        <span className="text-[10px] text-stone-400 w-10 shrink-0">행 {rowIdx + 1}:</span>
                                        <button
                                          type="button"
                                          disabled={count <= 1}
                                          onClick={() => {
                                            const next = [...currentPattern]
                                            next[rowIdx] = Math.max(1, count - 1)
                                            updatePattern(next)
                                          }}
                                          className="w-6 h-6 rounded border border-stone-300 text-xs text-stone-600 hover:bg-stone-100 disabled:opacity-30 disabled:cursor-not-allowed"
                                        >
                                          -
                                        </button>
                                        <span className="text-xs text-stone-700 w-6 text-center">{count}장</span>
                                        <button
                                          type="button"
                                          disabled={count >= 4}
                                          onClick={() => {
                                            const next = [...currentPattern]
                                            next[rowIdx] = Math.min(4, count + 1)
                                            updatePattern(next)
                                          }}
                                          className="w-6 h-6 rounded border border-stone-300 text-xs text-stone-600 hover:bg-stone-100 disabled:opacity-30 disabled:cursor-not-allowed"
                                        >
                                          +
                                        </button>
                                        {currentPattern.length > 1 && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const next = currentPattern.filter((_, i) => i !== rowIdx)
                                              updatePattern(next)
                                            }}
                                            className="w-6 h-6 rounded text-xs text-stone-400 hover:text-red-500"
                                            aria-label="행 삭제"
                                          >
                                            ×
                                          </button>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                  <div className="flex gap-2 pt-1">
                                    <button
                                      type="button"
                                      onClick={() => updatePattern([...currentPattern, 1])}
                                      className="flex-1 text-[10px] text-stone-500 border border-dashed border-stone-300 rounded py-1.5 hover:border-stone-500 hover:text-stone-700"
                                    >
                                      + 행 추가
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => updatePattern([...defaultPattern])}
                                      className="text-[10px] text-stone-400 border border-stone-200 rounded px-3 py-1.5 hover:text-stone-600 hover:border-stone-400"
                                    >
                                      초기화
                                    </button>
                                  </div>
                                  {/* 사진 더보기 행 선택 */}
                                  <div className="flex items-center gap-2 pt-2 border-t border-stone-200 mt-2">
                                    <span className="text-[10px] text-stone-500 shrink-0">사진 더보기</span>
                                    <select
                                      value={data.galleryShowMoreRow?.[id] ?? 0}
                                      onChange={(e) => {
                                        updateData({
                                          galleryShowMoreRow: {
                                            ...(data.galleryShowMoreRow || {}),
                                            [id]: Number(e.target.value),
                                          },
                                        })
                                      }}
                                      className="flex-1 border border-stone-200 rounded px-2 py-1 text-[10px] text-stone-600 bg-white focus:outline-none focus:border-stone-500"
                                    >
                                      <option value={0}>전체 표시 (접기 없음)</option>
                                      {currentPattern.map((_, rowIdx) => (
                                        <option key={rowIdx} value={rowIdx + 1}>
                                          {rowIdx + 1}행까지 표시
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                              )
                            })()}
                            <label className="block">
                              <input
                                type="file"
                                multiple
                                accept="image/jpeg,image/png,image/webp"
                                onChange={(e) => {
                                  handleGalleryUpload(id, e.target.files)
                                  e.target.value = ''
                                }}
                                className="hidden"
                                disabled={uploadingCount > 0 || images.length >= MAX_GALLERY_IMAGES}
                              />
                              <div
                                className={`w-full border-2 border-dashed rounded-md px-4 py-3 text-center text-xs transition-colors cursor-pointer ${
                                  uploadingCount > 0 || images.length >= MAX_GALLERY_IMAGES
                                    ? 'border-stone-300 bg-stone-50 text-stone-400 cursor-not-allowed'
                                    : 'border-stone-300 text-stone-500 hover:border-stone-500 hover:text-stone-700'
                                }`}
                              >
                                {uploadingCount > 0 ? (
                                  <span className="inline-flex items-center gap-2">
                                    <span className="animate-spin h-3 w-3 border-2 border-stone-400 border-t-transparent rounded-full" />
                                    업로드 중 · {uploadingCount}장
                                  </span>
                                ) : images.length >= MAX_GALLERY_IMAGES ? (
                                  <>최대 {MAX_GALLERY_IMAGES}장 도달</>
                                ) : (
                                  <>+ 사진 추가 ({images.length}/{MAX_GALLERY_IMAGES})</>
                                )}
                              </div>
                            </label>
                            <p className="text-[10px] text-stone-400 leading-relaxed">
                              JPG · PNG · WebP (최대 30MB) · 갤러리당 {MAX_GALLERY_IMAGES}장
                            </p>
                            {/* 라이트박스 스타일 선택 */}
                            <div className="mt-3 pt-3 border-t border-stone-200 space-y-1.5">
                              <span className="text-[10px] uppercase tracking-wider text-stone-400">라이트박스 스타일</span>
                              <div className="flex flex-wrap gap-1.5">
                                {([
                                  [1, '에디토리얼'],
                                  [2, '글라스'],
                                  [4, '룩북'],
                                  [5, '시네마'],
                                  [6, '미니멀'],
                                  [7, '매거진'],
                                  [9, '필름'],
                                ] as const).map(([v, label]) => {
                                  const active = (data.lightboxVariant ?? 1) === v
                                  return (
                                    <button
                                      key={v}
                                      type="button"
                                      onClick={() => updateData({ lightboxVariant: v })}
                                      className={`px-2.5 py-1 rounded-full text-[10px] border transition-colors ${
                                        active
                                          ? 'bg-stone-800 text-white border-stone-800'
                                          : 'bg-white text-stone-500 border-stone-200 hover:border-stone-400'
                                      }`}
                                    >
                                      {label}
                                    </button>
                                  )
                                })}
                              </div>
                            </div>
                            {/* 사진 확대(줌) 허용 */}
                            <div className="mt-3 pt-3 border-t border-stone-200 space-y-1.5">
                              <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={data.galleryZoomEnabled === true}
                                  onChange={(e) => updateData({ galleryZoomEnabled: e.target.checked })}
                                  className="accent-stone-600 w-3.5 h-3.5"
                                />
                                <span className="text-[11px] text-stone-600">사진 확대(줌) 허용</span>
                              </label>
                              {data.galleryZoomEnabled === true && (
                                <p className="text-[10px] text-stone-400 leading-relaxed">최대 2.5배까지 확대됩니다. 선명한 확대가 필요한 사진은 &apos;조정&apos; → &apos;고화질로 다시 올리기&apos;를 사용합니다.</p>
                              )}
                            </div>
                          </div>
                        )
                      }}
                      onReorder={(next) => updateData({ sectionOrder: next })}
                      onVariantChange={(id, v) =>
                        updateData({ sectionVariants: { ...data.sectionVariants, [id]: v } })
                      }
                      onToggleVisibility={(id) =>
                        updateData({
                          hiddenSections: data.hiddenSections.includes(id)
                            ? data.hiddenSections.filter((s) => s !== id)
                            : [...data.hiddenSections, id],
                        })
                      }
                      onRemoveInstance={handleRemoveSectionInstance}
                      onAddInstance={(type) => {
                        if (type === 'gallery') handleAddGallery()
                      }}
                      sectionBgMode={data.sectionBgMode}
                      tintedColor={data.tintedColor}
                      sectionBgMap={data.sectionBgMap}
                      onToggleSectionBg={(id) => {
                        const current = data.sectionBgMap?.[id]
                        const isCurrentlyTinted = current === 'tinted' || (current === undefined && data.sectionBgMode === 'tinted' && data.sectionOrder.indexOf(id) % 2 === 1)
                        updateData({
                          sectionBgMap: {
                            ...(data.sectionBgMap || {}),
                            [id]: isCurrentlyTinted ? 'default' : 'tinted',
                          },
                        })
                      }}
                    />
                  </section>

                  {/* 배경음악 */}
                  <section className="border-t border-stone-100 pt-4 mt-4">
                    <h3 className="text-[10px] uppercase tracking-widest text-stone-400 mb-3">
                      Background Music
                    </h3>
                    <div className="space-y-3">
                      {/* 활성화 토글 */}
                      <label className="flex items-center justify-between">
                        <span className="text-xs text-stone-600">배경음악 사용</span>
                        <button
                          type="button"
                          onClick={() => {
                            const next = !data.bgm?.enabled
                            setData((prev) => ({ ...prev, bgm: { ...prev.bgm!, enabled: next } }))
                            setIsDirty(true)
                            if (!next && bgmAudioRef.current) {
                              bgmAudioRef.current.pause()
                              setPlayingBgm(null)
                            }
                          }}
                          className={`relative w-9 h-5 rounded-full transition-colors ${data.bgm?.enabled ? 'bg-stone-900' : 'bg-stone-300'}`}
                        >
                          <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform shadow-sm ${data.bgm?.enabled ? 'translate-x-4' : ''}`} />
                        </button>
                      </label>

                      {data.bgm?.enabled && (
                        <>
                          {/* 프리셋 목록 */}
                          <div className="space-y-1.5">
                            {bgmPresets.map((preset) => {
                              const isSelected = data.bgm?.url === preset.url
                              const isPlaying = playingBgm === preset.url
                              return (
                                <div
                                  key={preset.id}
                                  className={`flex items-center gap-2 p-2 rounded-md border cursor-pointer transition-colors ${
                                    isSelected
                                      ? 'border-stone-900 bg-stone-50'
                                      : 'border-stone-200 hover:border-stone-300'
                                  }`}
                                  onClick={() => {
                                    setData((prev) => ({
                                      ...prev,
                                      bgm: { ...prev.bgm!, url: preset.url, enabled: true },
                                    }))
                                    setIsDirty(true)
                                  }}
                                >
                                  {/* 재생/정지 버튼 */}
                                  <button
                                    type="button"
                                    className="w-7 h-7 rounded-full flex items-center justify-center bg-stone-100 hover:bg-stone-200 shrink-0 transition-colors"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      if (!bgmAudioRef.current) return
                                      if (isPlaying) {
                                        bgmAudioRef.current.pause()
                                        setPlayingBgm(null)
                                      } else {
                                        bgmAudioRef.current.src = preset.url
                                        bgmAudioRef.current.play().then(() => setPlayingBgm(preset.url)).catch(() => {})
                                      }
                                    }}
                                  >
                                    {isPlaying ? (
                                      <svg className="w-3.5 h-3.5 text-stone-700" viewBox="0 0 24 24" fill="currentColor">
                                        <rect x="6" y="4" width="4" height="16" rx="1" />
                                        <rect x="14" y="4" width="4" height="16" rx="1" />
                                      </svg>
                                    ) : (
                                      <svg className="w-3.5 h-3.5 text-stone-700 ml-0.5" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M8 5v14l11-7z" />
                                      </svg>
                                    )}
                                  </button>
                                  {/* 곡 정보 */}
                                  <div className="flex-1 min-w-0">
                                    <div className="text-xs text-stone-800 font-medium truncate">{preset.name}</div>
                                    <div className="text-[10px] text-stone-400 truncate">{preset.description}</div>
                                  </div>
                                  {/* 선택 표시 */}
                                  {isSelected && (
                                    <svg className="w-4 h-4 text-stone-900 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                    </svg>
                                  )}
                                </div>
                              )
                            })}
                          </div>

                          {/* 직접 업로드 */}
                          <div className="pt-1 space-y-1.5">
                            <div className="text-[10px] uppercase tracking-wider text-stone-400">직접 업로드</div>
                            {data.bgm?.url && !getBgmPresetByUrl(data.bgm.url) ? (
                              <div className="flex items-center gap-2 p-2 rounded-md border border-stone-900 bg-stone-50">
                                <div className="w-7 h-7 rounded-full flex items-center justify-center bg-stone-200 shrink-0">
                                  <svg className="w-3.5 h-3.5 text-stone-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                                  </svg>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="text-xs text-stone-800 font-medium truncate">내 음악</div>
                                  <div className="text-[10px] text-stone-400 truncate">직접 업로드한 파일</div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setData((prev) => ({ ...prev, bgm: { ...prev.bgm!, url: '', enabled: false } }))
                                    setIsDirty(true)
                                    if (bgmAudioRef.current) { bgmAudioRef.current.pause(); setPlayingBgm(null) }
                                  }}
                                  className="text-[10px] text-stone-400 hover:text-stone-600 shrink-0 px-1"
                                >
                                  삭제
                                </button>
                              </div>
                            ) : (
                              <label className="block">
                                <input
                                  type="file"
                                  accept="audio/mpeg,audio/mp3"
                                  className="hidden"
                                  disabled={!invitationId}
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0]
                                    e.target.value = ''
                                    if (!file || !invitationId) return
                                    if (file.size > 10 * 1024 * 1024) { alert('파일 크기는 10MB 이하만 가능합니다.'); return }
                                    try {
                                      const formData = new FormData()
                                      formData.append('file', file)
                                      formData.append('invitationId', invitationId)
                                      const res = await fetch('/api/upload-audio', { method: 'POST', body: formData })
                                      const result = await res.json() as { success?: boolean; url?: string; error?: string }
                                      if (result.success && result.url) {
                                        setData((prev) => ({ ...prev, bgm: { ...prev.bgm!, url: result.url!, enabled: true } }))
                                        setIsDirty(true)
                                      } else {
                                        alert(result.error || '업로드에 실패했습니다.')
                                      }
                                    } catch {
                                      alert('업로드 중 오류가 발생했습니다.')
                                    }
                                  }}
                                />
                                <div className={`w-full border-2 border-dashed rounded-md px-4 py-3 text-center text-[11px] transition-colors ${
                                  !invitationId
                                    ? 'border-stone-200 text-stone-300 cursor-not-allowed'
                                    : 'border-stone-300 text-stone-500 hover:border-stone-500 hover:text-stone-700 cursor-pointer'
                                }`}>
                                  + MP3 파일 업로드 (최대 10MB)
                                </div>
                              </label>
                            )}
                            {!invitationId && (
                              <p className="text-[10px] text-amber-500">저장 후 음악 파일을 업로드할 수 있습니다</p>
                            )}
                            <p className="text-[10px] text-stone-400 leading-relaxed">
                              저작권이 있는 음악 업로드로 발생하는 모든 법적 책임은 사용자에게 있습니다.
                            </p>
                          </div>

                          {/* 자동재생 토글 */}
                          <label className="flex items-center justify-between pt-1">
                            <span className="text-xs text-stone-600">자동 재생</span>
                            <button
                              type="button"
                              onClick={() => {
                                setData((prev) => ({
                                  ...prev,
                                  bgm: { ...prev.bgm!, autoplay: !prev.bgm?.autoplay },
                                }))
                                setIsDirty(true)
                              }}
                              className={`relative w-9 h-5 rounded-full transition-colors shrink-0 ${data.bgm?.autoplay ? 'bg-stone-900' : 'bg-stone-300'}`}
                            >
                              <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform shadow-sm ${data.bgm?.autoplay ? 'translate-x-4' : ''}`} />
                            </button>
                          </label>

                          {/* 선택된 곡 표시 */}
                          {data.bgm?.url && (() => {
                            const selected = getBgmPresetByUrl(data.bgm!.url)
                            return selected ? (
                              <div className="text-[10px] text-stone-400 text-center">
                                선택됨: {selected.name}
                              </div>
                            ) : null
                          })()}
                        </>
                      )}
                    </div>
                    {/* 미리듣기용 hidden audio */}
                    <audio
                      ref={bgmAudioRef}
                      onEnded={() => setPlayingBgm(null)}
                      className="hidden"
                    />
                  </section>

                  {/* 공유 설정 (OG/카카오/메타/슬러그) */}
                  <section className="border-t border-stone-100 pt-4 mt-4">
                    <h3 className="text-[10px] uppercase tracking-widest text-stone-400 mb-3">
                      공유 설정
                    </h3>
                    <MetaEditor
                      value={data.meta}
                      onChange={(patch) => updateNested('meta', patch)}
                      slug={savedSlug}
                      invitationId={invitationId}
                      onSlugChange={setSavedSlug}
                      groomName={data.groom.name}
                      brideName={data.bride.name}
                      weddingDate={data.wedding.date}
                      weddingTime={data.wedding.timeDisplay}
                      venueName={data.wedding.venue.name}
                    />
                  </section>

                  {/* D-Day 팝업 (결혼식 근접일 당일 안내) */}
                  <section className="border-t border-stone-100 pt-4 mt-4">
                    <h3 className="text-[10px] uppercase tracking-widest text-stone-400 mb-3">
                      D-Day Popup
                    </h3>
                    <DdayPopupEditor
                      value={data.ddayPopup || { enabled: false, pages: [], buttonLabel: '확인했습니다', showDday: true, title: '결혼식 당일 안내' }}
                      weddingDate={data.wedding.date}
                      onChange={(patch) => {
                        setData((prev) => ({ ...prev, ddayPopup: { ...prev.ddayPopup!, ...patch } }))
                        setIsDirty(true)
                      }}
                    />
                    {data.ddayPopup?.enabled && (data.ddayPopup?.pages?.length ?? 0) > 0 && (
                      <button
                        type="button"
                        onClick={() => setDdayPreviewOpen(true)}
                        className="mt-3 w-full flex items-center justify-center gap-1.5 border border-stone-300 rounded-md py-2 text-xs text-stone-600 hover:border-stone-500 hover:text-stone-800 transition-colors"
                      >
                        팝업 미리보기
                      </button>
                    )}
                  </section>
                </div>
              </div>
            </div>
        </div>
      </div>

      {/* ShareModal */}
      {invitationId && (
        <ShareModal
          open={shareOpen}
          onOpenChange={setShareOpen}
          invitationId={invitationId}
          groomName={data.groom.name}
          brideName={data.bride.name}
          weddingDate={data.wedding.date}
          weddingTime={data.wedding.timeDisplay}
          venueName={data.wedding.venue.name}
          venueAddress={data.wedding.venue.address}
          currentSlug={savedSlug || undefined}
          onSlugChange={setSavedSlug}
          sharedRsvpEnabled={data.sections.rsvp.sharedRsvpEnabled}
          thumbnailUrl={data.meta.kakaoThumbnailCropped || data.meta.ogImageCropped || data.meta.kakaoThumbnail?.url || (typeof data.meta.ogImage === 'string' ? data.meta.ogImage : data.meta.ogImage?.url)}
          shareTitle={data.meta.title}
          shareDescription={data.meta.description}
          kakaoImageRatio={data.meta.kakaoThumbnailRatio}
        />
      )}

      {/* D-Day 팝업 미리보기는 폰 프레임 내부에서 렌더링 */}
    </div>
  )
}

export default function TheSimpleEditorPage() {
  return (
    <ErrorBoundary
      fallback={
        <div className="ed-ui h-screen flex items-center justify-center bg-white">
          <div className="max-w-md w-full p-8 text-center">
            <h2 className="text-xl font-medium text-gray-900 mb-2">에디터 오류</h2>
            <p className="text-gray-600 mb-6">에디터를 불러오는 중 문제가 발생했습니다.</p>
            <Link href="/">
              <button className="px-5 py-2.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors">
                홈으로
              </button>
            </Link>
          </div>
        </div>
      }
    >
      <Suspense
        fallback={
          <div className="ed-ui h-screen flex items-center justify-center bg-white">
            <div className="animate-spin rounded-full h-6 w-6 border border-gray-300 border-t-gray-900" />
          </div>
        }
      >
        <TheSimpleEditorContent />
      </Suspense>
    </ErrorBoundary>
  )
}
