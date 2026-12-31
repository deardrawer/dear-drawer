// Parents 청첩장 공통 타입
import type { DdayPopupData } from '@/lib/ddayPopupTypes'

// 이미지 크롭 데이터 타입
export interface ImageCropData {
  url: string
  cropX: number
  cropY: number
  cropWidth: number
  cropHeight: number
  wide?: { cropX: number; cropY: number; cropWidth: number; cropHeight: number } // 갤러리 마지막 한 장일 때 가로(3:2)용 자르기
}

// 폰트 스타일 타입 (한글 중심)
export type FontStyleId = 'elegant' | 'soft' | 'classic' | 'brush' | 'modern' | 'friendly' | 'ridibatang' | 'gangwon' | 'okticon' | 'pretendard' | 'contemporary' | 'luxury' | 'gulim' | 'neathand' | 'roundhand' | 'roundgothic' | 'suit' | 'myungjo' | 'dandi'

// 폰트 스타일 정의
export interface FontStyle {
  id: FontStyleId
  name: string
  fontName: string       // 폰트 이름
  className: string      // 적용할 CSS 클래스
  cssVariable: string    // CSS 변수명
}

// 6가지 폰트 스타일 (한글 중심)
export const FONT_STYLES: Record<FontStyleId, FontStyle> = {
  elegant: {
    id: 'elegant',
    name: '정갈한 명조',
    fontName: '나눔명조',
    className: 'font-parents-elegant',
    cssVariable: 'var(--font-nanum-myeongjo), serif',
  },
  soft: {
    id: 'soft',
    name: '부드러운 바탕',
    fontName: '고운바탕',
    className: 'font-parents-soft',
    cssVariable: 'var(--font-gowun-batang), serif',
  },
  classic: {
    id: 'classic',
    name: '고전 세리프',
    fontName: '함렛 (Hahmlet)',
    className: 'font-parents-classic',
    cssVariable: 'var(--font-hahmlet), serif',
  },
  brush: {
    id: 'brush',
    name: '전통 붓글씨',
    fontName: '송명 (Song Myung)',
    className: 'font-parents-brush',
    cssVariable: 'var(--font-song-myung), serif',
  },
  modern: {
    id: 'modern',
    name: '모던 고딕',
    fontName: 'IBM Plex Sans KR',
    className: 'font-parents-modern',
    cssVariable: 'var(--font-ibm-plex-sans-kr), sans-serif',
  },
  friendly: {
    id: 'friendly',
    name: '친근한 고딕',
    fontName: '나눔고딕',
    className: 'font-parents-friendly',
    cssVariable: 'var(--font-nanum-gothic), sans-serif',
  },
  ridibatang: {
    id: 'ridibatang',
    name: '가독성 좋은 바탕',
    fontName: 'RIDIBatang',
    className: 'font-parents-ridibatang',
    cssVariable: "'Ridibatang', serif",
  },
  gangwon: {
    id: 'gangwon',
    name: '강원교육모두체',
    fontName: 'GangwonEducationModuche',
    className: 'font-parents-gangwon',
    cssVariable: "'GangwonEducationModuche', serif",
  },
  okticon: {
    id: 'okticon',
    name: '손글씨체',
    fontName: 'Okticon',
    className: 'font-parents-okticon',
    cssVariable: "'Okticon', serif",
  },
  pretendard: {
    id: 'pretendard',
    name: '프리텐다드',
    fontName: 'Pretendard',
    className: 'font-parents-pretendard',
    cssVariable: "'Pretendard', sans-serif",
  },
  contemporary: {
    id: 'contemporary',
    name: '컨템포러리',
    fontName: '전남교육바른체',
    className: 'font-parents-contemporary',
    cssVariable: "'JeonnamEducationBarun', sans-serif",
  },
  luxury: {
    id: 'luxury',
    name: '포멀',
    fontName: '이랜드초이스체',
    className: 'font-parents-luxury',
    cssVariable: "'ELandChoice', serif",
  },
  gulim: {
    id: 'gulim',
    name: '굴림',
    fontName: '조선굴림체',
    className: 'font-parents-gulim',
    cssVariable: "'JoseonGulim', serif",
  },
  neathand: {
    id: 'neathand',
    name: '또박또박',
    fontName: '오무다예체',
    className: 'font-parents-neathand',
    cssVariable: "'OmuDaye', sans-serif",
  },
  roundhand: {
    id: 'roundhand',
    name: '둥근손글씨',
    fontName: '온글잎 콘콘체',
    className: 'font-parents-roundhand',
    cssVariable: "'OngleipKonkon', sans-serif",
  },
  roundgothic: {
    id: 'roundgothic',
    name: '둥근고딕',
    fontName: '나눔스퀘어라운드',
    className: 'font-parents-roundgothic',
    cssVariable: "'NanumSquareRound', sans-serif",
  },
  suit: {
    id: 'suit',
    name: 'SUIT',
    fontName: 'SUIT',
    className: 'font-parents-suit',
    cssVariable: "'Suit', sans-serif",
  },
  myungjo: {
    id: 'myungjo',
    name: '명조',
    fontName: '조선일보명조체',
    className: 'font-parents-myungjo',
    cssVariable: "'ChosunIlboMyungjo', serif",
  },
  dandi: {
    id: 'dandi',
    name: '감성 명조',
    fontName: '부산단디명조',
    className: 'font-parents-dandi',
    cssVariable: "'BusanDandiMyeongjo', serif",
  },
}

// C안 메인(제목) 서체 — 섹션 제목 · 한글 이름 · 인사말 제목 등에 사용 (본문은 fontStyle)
export type HeadingFontId = 'chosun' | 'nanumMyeongjo' | 'gowunBatang' | 'notoSerif' | 'dandi' | 'ridibatang' | 'pretendard'
export const HEADING_FONTS: Record<HeadingFontId, { id: HeadingFontId; name: string; fontName: string; cssVariable: string }> = {
  chosun: { id: 'chosun', name: '조선일보명조', fontName: 'ChosunIlboMyungjo', cssVariable: "'ChosunIlboMyungjo', 'Noto Serif KR', serif" },
  nanumMyeongjo: { id: 'nanumMyeongjo', name: '나눔명조', fontName: 'Nanum Myeongjo', cssVariable: 'var(--font-nanum-myeongjo), serif' },
  gowunBatang: { id: 'gowunBatang', name: '고운바탕', fontName: 'Gowun Batang', cssVariable: 'var(--font-gowun-batang), serif' },
  notoSerif: { id: 'notoSerif', name: '본명조', fontName: 'Noto Serif KR', cssVariable: 'var(--font-noto-serif-kr), serif' },
  dandi: { id: 'dandi', name: '부산단디명조', fontName: 'BusanDandiMyeongjo', cssVariable: "'BusanDandiMyeongjo', serif" },
  ridibatang: { id: 'ridibatang', name: '리디바탕', fontName: 'RIDIBatang', cssVariable: "'Ridibatang', serif" },
  pretendard: { id: 'pretendard', name: '프리텐다드', fontName: 'Pretendard', cssVariable: "'Pretendard Variable', 'Pretendard', sans-serif" },
}
/** 저장된 메인 서체 id → CSS font-family (없거나 모르는 값이면 조선일보명조) */
export function resolveHeadingFont(id?: string): string {
  return (id && (HEADING_FONTS as Record<string, { cssVariable: string }>)[id]?.cssVariable) || HEADING_FONTS.chosun.cssVariable
}

// 컬러 테마 타입
export type ColorThemeId = 'burgundy' | 'navy' | 'sage' | 'dustyRose' | 'emerald' | 'slateBlue'

// 컬러 테마 정의
export interface ColorTheme {
  id: ColorThemeId
  name: string
  primary: string      // 메인 컬러
  accent: string       // 포인트 컬러
  background: string   // 배경 컬러
  text: string         // 텍스트 컬러 (배경 위)
  textLight: string    // 밝은 텍스트 (배경 위)
  tintedBg?: boolean   // 틴티드 배경 모드 여부 (인사말 흰카드·디바이더 숨김 트리거)
  cardText?: string      // 흰 카드 위 텍스트 (초대글/달력/안내 카드)
  cardTextLight?: string // 흰 카드 위 밝은 텍스트
  point?: string         // C안 포인트 색 — 고객이 메인 컬러를 직접 고른 경우에만 그 색, 아니면 먹색
}

// 6가지 컬러 테마
export const COLOR_THEMES: Record<ColorThemeId, ColorTheme> = {
  burgundy: {
    id: 'burgundy',
    name: '로즈 핑크',
    primary: '#C8A0A0',
    accent: '#B89878',
    background: '#FBF9F6',
    text: '#1A1A1A',
    textLight: '#666666',
  },
  navy: {
    id: 'navy',
    name: '소프트 블루',
    primary: '#9CAEB8',
    accent: '#8898A8',
    background: '#F8F9FB',
    text: '#1A1A1A',
    textLight: '#666666',
  },
  sage: {
    id: 'sage',
    name: '세이지 그린',
    primary: '#A5B09A',
    accent: '#98907E',
    background: '#F9FAF7',
    text: '#1A1A1A',
    textLight: '#666666',
  },
  dustyRose: {
    id: 'dustyRose',
    name: '라일락 핑크',
    primary: '#C0A0B8',
    accent: '#A898A8',
    background: '#FAF8FB',
    text: '#1A1A1A',
    textLight: '#666666',
  },
  emerald: {
    id: 'emerald',
    name: '웜 그레이',
    primary: '#D0CBC5',
    accent: '#B8B0A5',
    background: '#F9F9F8',
    text: '#1A1A1A',
    textLight: '#666666',
  },
  slateBlue: {
    id: 'slateBlue',
    name: '라떼 베이지',
    primary: '#C0B0A0',
    accent: '#B5A590',
    background: '#FAF8F5',
    text: '#1A1A1A',
    textLight: '#666666',
  },
}

// 타임라인 아이템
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

// 이미지 크롭 데이터
export interface ImageCropData {
  url: string
  cropX: number      // 크롭 영역 X 시작점 (0~1)
  cropY: number      // 크롭 영역 Y 시작점 (0~1)
  cropWidth: number  // 크롭 영역 너비 (0~1)
  cropHeight: number // 크롭 영역 높이 (0~1)
  wide?: { cropX: number; cropY: number; cropWidth: number; cropHeight: number } // 갤러리 마지막 한 장일 때 가로(3:2)용 자르기
}

// 지하철 노선 정보
export interface SubwayLine {
  line: string
  station: string
  exit: string
}

// 고속버스 항목
export interface ExpressBusItem {
  stop: string
  note: string
}

// 기차 항목
export interface TrainItem {
  station: string
  note: string
}

// 셔틀버스 정보
export interface ShuttleInfo {
  enabled?: boolean
  departureDate?: string
  departureTime?: string
  departureLocation?: string
  returnTime?: string
  vehicleNumber?: string
  notes?: string[]
  image?: ImageCropData  // 안내 사진 (선택)
}

export interface ParentsInvitationContent {
  // 부모님 정보 (보내는 사람)
  sender: {
    side: 'groom' | 'bride'
    fatherName: string
    motherName: string
    fatherDeceased?: boolean
    motherDeceased?: boolean
    signature: string
  }

  // 신랑신부 정보
  groom: {
    lastName: string
    firstName: string
    nameEn?: string  // 영문 이름 (C안 첫 화면 · 양가 표시, 비우면 자동 로마자)
    fatherName: string
    motherName: string
    fatherDeceased?: boolean
    motherDeceased?: boolean
    parentsHidden?: boolean
  }
  bride: {
    lastName: string
    firstName: string
    nameEn?: string  // 영문 이름 (C안 첫 화면 · 양가 표시, 비우면 자동 로마자)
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
    directions?: {
      bus?: { enabled?: boolean; lines?: string; stop?: string }
      subway?: { enabled?: boolean; line?: string; station?: string; exit?: string; walk?: string; lines?: SubwayLine[] }
      expressBus?: { enabled?: boolean; route?: string; stop?: string; note?: string; stops?: ExpressBusItem[] }
      train?: { enabled?: boolean; line?: string; station?: string; note?: string; stations?: TrainItem[] }
      parking?: { enabled?: boolean; capacity?: string; free?: string; note?: string }
      extraInfoEnabled?: boolean
      extraInfoText?: string
    }
  }

  // 봉투 설정
  envelope: {
    message: string[]
    letterHidden?: boolean  // 편지 화면 숨김 — 봉투를 누르면 바로 본문
    defaultGreeting: string
    backgroundImage?: string      // 봉투 배경 이미지 URL
    backgroundImageSettings?: {   // 배경 이미지 크롭 설정
      scale: number
      positionX: number
      positionY: number
      cropX?: number
      cropY?: number
      cropWidth?: number
      cropHeight?: number
    }
    hintTextColor?: string        // 안내 문구 글자색
    textOnly?: boolean            // 첫 화면 사진 없이 글자만 (기본: 사진이 있으면 사진 사용)
    letterBg?: string             // 편지 화면 배경: 'white' | 'gray' | 'ink' | 'point' | '#RRGGBB' (기본 흰색)
    headline?: string             // 첫 화면 자녀 문장 (비우면 '저희 딸 ○○이가 결혼합니다' 자동)
  }

  // 본문 인사말
  greeting: string
  greetingTitle?: string  // 인사말 제목 — undefined 면 기본 문구, '' 면 숨김

  // 타임라인
  timelineEnabled?: boolean
  timelineTitle?: string  // 타임라인 제목 — 한 번도 안 건드리면(undefined) 기본 문구, 지우면('') 안 보임
  timelineCaption?: string  // 타임라인 제목 위 작은 문구 — 같은 규칙 (기본 '우리 가족의 시간')
  timelineStyle?: 'list' | 'frame'  // 가족 스토리 모양 — 기본(사진 + 글 목록) / 액자(스크롤하면 액자 안에서 한 장씩)
  timelineRibbon?: boolean  // 액자 아래 리본 (기본 켬)
  timelineAuto?: boolean  // 앨범 자동 넘김 — 화면에 보이면 몇 초마다 한 장씩 (기본 끔 = 스크롤로 넘김)
  defaultFontSize?: 'normal' | 'large' | 'xlarge'  // 하객 화면 처음 글자 크기 (하객이 글자 크기 버튼으로 바꾸면 그 하객은 바꾼 크기로)
  timeline?: TimelineItem[]

  // 메인 이미지
  mainImage?: ImageCropData
  mainImageFrame?: string  // 메인사진 프레임 옵션 (C안에서는 사용 안 함, 저장값만 유지)
  mainPhotoShape?: 'basic' | 'bleed' | 'arch' | 'mat'  // C안 사진 모양 (기본 basic)
  coupleHeadline?: string  // 커플 이름 위 커스텀 문구
  coupleShowLastName?: boolean  // 커플 이름에 성(姓) 포함
  coupleConnector?: 'and' | 'heart'  // 이름 사이 연결 (and / 하트)

  // 갤러리
  gallery: {
    images: ImageCropData[]
    zoomEnabled?: boolean  // 라이트박스 사진 확대(줌) 허용 (기본 true)
  }

  // 결혼식 안내
  weddingInfo?: {
    enabled?: boolean
    // image: 항목별 사진 (선택, 16:10 크롭)
    flowerGift?: { enabled?: boolean; content?: string; image?: ImageCropData }
    wreath?: { enabled?: boolean; content?: string; image?: ImageCropData }
    flowerChild?: { enabled?: boolean; content?: string; image?: ImageCropData }
    reception?: { enabled?: boolean; content?: string; venue?: string; datetime?: string; image?: ImageCropData }
    photoBooth?: { enabled?: boolean; content?: string; image?: ImageCropData }
    shuttle?: ShuttleInfo
    itemOrder?: string[]  // 안내 항목 순서
    customItems?: { id?: string; enabled?: boolean; title?: string; content?: string; emoji?: string; image?: ImageCropData }[]
  }

  // 계좌 안내
  accounts?: {
    enabled?: boolean
    list?: {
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
  bgm?: {
    enabled: boolean
    url: string
    autoplay: boolean
  }

  // RSVP
  rsvpEnabled?: boolean
  rsvpMealOption?: boolean
  rsvpShuttleOption?: boolean
  rsvpAfterPartyOption?: boolean
  /** 식사 · 대절버스 · 애프터파티 질문 제목 — 비우면 기본 제목 */
  rsvpOptionTitles?: { meal?: string; shuttle?: string; afterParty?: string }
  sharedRsvpEnabled?: boolean
  rsvpSideOption?: boolean
  rsvpPhoneOption?: boolean
  rsvpSideDetail?: boolean
  rsvpSideDetailOptions?: { groomSelf?: boolean; groomFather?: boolean; groomMother?: boolean; brideSelf?: boolean; brideFather?: boolean; brideMother?: boolean }
  rsvpMessagePlaceholder?: string
  rsvpCaption?: string  // 참석 여부 창 작은 문구 — undefined 면 기본, '' 면 숨김
  rsvpTitle?: string  // 참석 여부 창 제목 — 같은 규칙 (줄바꿈 가능)
  accountsNote?: string  // '마음 전하실 곳' 아래 안내 문구 — undefined 면 기본, '' 면 숨김
  shareEnabled?: boolean  // 맨 아래 공유(카카오톡 공유 · 링크 복사) 표시 — 기본 켬
  shareCaption?: string  // 공유 버튼 위 작은 문구 — undefined 면 기본, '' 면 숨김
  rsvpGuide?: 'bottom' | 'date' | 'venue'  // 참석 여부 안내 방식 — 하단 팝업형(기본) · 예식 일정부터 · 예식 장소부터 화면 아래 버튼
  accountReveal?: import('@/lib/accountReveal').AccountReveal  // 계좌 공개 시점 (없으면 바로 공개)
  rsvpNotice?: string

  // 디자인
  colorTheme: ColorThemeId
  fontStyle?: FontStyleId   // 본문 서체
  headingFont?: string      // 메인(제목) 서체 — HeadingFontId, 비우면 조선일보명조
  captionColor?: string     // 부제(작은 캡션) 색 — 비우면 포인트 색(고른 경우) 또는 보조 회색
  titleColor?: string       // 제목 색 — 비우면 먹색
  bodyColor?: string        // 본문 글자 색 — 비우면 기본(#5B554D), 밝은 배경에서만 적용
  dateFormat?: 'en' | 'num'  // 예식 일시 큰 날짜 — en: January 9, 2027 (기본) · num: 2027. 01. 09
  sectionBaseColor?: string  // C안 기본 배경 (비우면 흰색)
  sectionTintColor?: string  // C안 틴티드 배경 (비우면 포인트 색 연하게 또는 연회색)
  tintedSections?: string[]  // 틴티드 배경을 쓸 섹션 키 (기본 없음 = 모두 기본 배경)
  customPrimaryColor?: string
  customAccentColor?: string
  customBackgroundColor?: string
  customTextColor?: string  // 배경 위 텍스트 색 (지정 시 text/textLight 덮어씀)
  cardTextColor?: string    // 흰 카드 위 텍스트 색 (미지정 시 진한 기본색)
  tintedBg?: boolean        // 틴티드 배경 모드 (켜면 배경 tintedColor, 인사말 흰카드, 디바이더 숨김)
  tintedColor?: string      // 틴티드 배경 색
  tintedTextColor?: string  // 틴트 배경 위 텍스트 색 (어두운 틴트에서 가독성용)
  tintOffSections?: string[] // 틴트 모드에서 흰 배경으로 뺄 섹션 키 목록
  sealColor?: string  // 실링스티커 색상 (hex)

  // D-Day 팝업
  ddayPopup?: DdayPopupData

  // 공유 메타 정보
  meta?: {
    title: string
    description: string
    kakaoThumbnail: string | ImageCropData
    ogImage: string
    kakaoThumbnailRatio?: '3:4' | '1:1' | '3:2'
  }
}

export interface GuestInfo {
  id: string
  name: string
  relation?: string
  honorific?: string
  intro_greeting?: string
  custom_message?: string
}
