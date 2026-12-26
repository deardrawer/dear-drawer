import { create } from 'zustand'
import { Template } from '@/lib/templates'
import { GeneratedStory, FamilyWhyWeChoseStory } from '@/app/api/ai/generate-story/route'
import { IntroSettings, IntroPresetId, IntroStyleId, getDefaultIntroSettings, mergeIntroSettings, resolvePresetId } from '@/lib/introPresets'
import { StyleOverrides } from '@/lib/styleOverrides'
import type { DdayPopupData } from '@/lib/ddayPopupTypes'

// 계좌 정보
export interface BankInfo {
  bank: string
  account: string
  holder: string
  enabled: boolean
}

// 부모 정보
export interface ParentInfo {
  name: string
  phone: string
  phoneEnabled?: boolean  // 연락처 개별 표시 (기본 true)
  deceased: boolean
  bank: BankInfo
}

// 이미지 설정
export interface ImageSettings {
  scale: number      // 0.5 ~ 2.0 (기본 1.0)
  positionX: number  // -50 ~ 50 (기본 0)
  positionY: number  // -50 ~ 50 (기본 0)
  // 크롭 데이터 (프레임 방식)
  cropX?: number      // 크롭 영역 X 시작점 (0~1)
  cropY?: number      // 크롭 영역 Y 시작점 (0~1)
  cropWidth?: number  // 크롭 영역 너비 (0~1)
  cropHeight?: number // 크롭 영역 높이 (0~1)
}

// 프로필 정보
export interface TextStyle {
  lineHeight: number    // 1.4 ~ 2.2 (기본 2.0)
  textAlign: 'left' | 'center' | 'right'  // 기본 'left'
}

export interface ProfileInfo {
  images: string[]
  imageSettings: ImageSettings[]  // 각 이미지별 설정
  aboutLabel: string
  subtitle: string
  intro: string
  tag: string
  textStyle?: TextStyle
}

// 커플 개인 정보
export interface PersonInfo {
  name: string
  nameEn: string      // 영문 이름 (film 템플릿 인트로용)
  lastName: string    // 성 (family 템플릿용)
  firstName: string   // 이름 (family 템플릿용)
  phone: string
  phoneEnabled?: boolean  // 연락처 개별 표시 (기본 true)
  father: ParentInfo
  mother: ParentInfo
  bank: BankInfo
  profile: ProfileInfo
}

// 예식장 정보
export interface VenueInfo {
  name: string
  hall: string
  address: string
  hideHall?: boolean  // 예식홀 표시안함
}

// 오시는 길 정보
export interface DirectionsInfo {
  car: string              // 자가용 (경로 + 주차 통합)
  publicTransport: string  // 버스/지하철 (지선 간선 통합)
  train?: string           // 기차역 (선택)
  expressBus?: string      // 고속버스 (선택)
  shuttle?: string         // 셔틀버스 (선택)
  extraInfoEnabled?: boolean  // 추가 안내사항 사용 여부
  extraInfoTitle?: string     // 추가 안내사항 제목 (기본: 추가 안내사항)
  extraInfoText?: string      // 추가 안내사항 텍스트
}

// 스토리 아이템
export interface StoryItem {
  date: string
  title: string
  desc: string
  images: string[]
  imageSettings: ImageSettings[]  // 각 이미지별 설정
}

// 인터뷰 아이템
export interface InterviewItem {
  question: string
  answer: string               // 기존 (하위호환용)
  groomDialogue?: string       // 신랑 대사
  brideDialogue?: string       // 신부 대사
  narration?: string           // 나레이션
  displayOrder?: ('groom' | 'bride' | 'narration')[]  // 3블록 순서
  groomDisplayName?: string    // 이 씬에서의 신랑 표기명
  brideDisplayName?: string    // 이 씬에서의 신부 표기명
  images: string[]
  imageSettings: ImageSettings[]  // 각 이미지별 설정
  bgClass: string
  textStyle?: TextStyle
}

// 명언
export interface QuoteInfo {
  text: string
  author: string
  hideAuthor?: boolean
}

// 감사 인사
export interface ThankYouInfo {
  title: string
  message: string
  sign: string
}

// 커스텀 안내 항목
export interface CustomInfoItem {
  id: string
  title: string
  content: string
  enabled: boolean
}

// 기타 정보
export interface InfoSettings {
  dressCode: {
    title: string
    content: string
    enabled: boolean
  }
  photoShare: {
    title: string
    content: string
    buttonText: string
    url: string
    enabled: boolean
  }
  photoBooth: {
    title: string
    content: string
    enabled: boolean
  }
  flowerChild: {
    title: string
    content: string
    enabled: boolean
  }
  flowerGift: {
    title: string
    content: string
    enabled: boolean
  }
  wreath: {
    title: string
    content: string
    enabled: boolean
  }
  shuttle: {
    title: string
    content: string
    enabled: boolean
  }
  reception: {
    title: string
    content: string
    venue?: string
    datetime?: string
    enabled: boolean
  }
  customItems: CustomInfoItem[]
  itemOrder: string[]  // 안내 항목 순서
  textAlign?: 'left' | 'center' | 'right'
}

// ===== 새로운 타입들 =====

// 섹션 공개 설정
export interface SectionVisibility {
  coupleProfile: boolean    // 커플 소개 (OUR 템플릿)
  ourStory: boolean         // 우리의 이야기 (OUR 템플릿)
  parentsGreeting: boolean  // 부모님 인사말 (FAMILY 템플릿)
  interview: boolean        // 인터뷰
  guidance: boolean         // 행복한 시간을 위한 안내
  contacts: boolean         // 연락처
  bankAccounts: boolean     // 축의금
  guestbook: boolean        // 방명록
  rsvp?: boolean            // RSVP (Record 등)
  parentNames?: boolean     // 부모님 성함 본문 표시
}

// 미리보기 섹션 타입 (EditPanel과 Preview 연동용)
export type PreviewSectionId =
  | 'intro-cover'       // 인트로 커버
  | 'invitation'        // 초대 글귀
  | 'greeting'          // 인사말
  | 'venue-info'        // 예식 정보
  | 'couple-profile'    // 커플 프로필
  | 'our-story'         // 우리의 이야기
  | 'gallery'           // 갤러리
  | 'interview'         // 인터뷰
  | 'guidance'          // 행복한 시간을 위한 안내
  | 'thank-you'         // 감사 인사
  | 'guestbook'         // 방명록
  | 'rsvp'              // RSVP
  | null

// 고인 표시 스타일
export type DeceasedDisplayStyle = 'hanja' | 'flower'

// 인트로 애니메이션 타입
export type IntroAnimationType =
  | 'none'           // 없음
  | 'fade-in'        // 페이드 인
  | 'slide-up'       // 슬라이드 업
  | 'zoom-reveal'    // 줌 인
  | 'curtain-open'   // 커튼 오픈
  | 'letter-unfold'  // 편지 펼치기

// 섹션 구분선 영문 텍스트
export interface SectionDividerTexts {
  invitation: string      // 기본: "INVITATION"
  ourStory: string        // 기본: "OUR STORY"
  aboutUs: string         // 기본: "ABOUT US"
  interview: string       // 기본: "INTERVIEW"
  gallery: string         // 기본: "GALLERY"
  information: string     // 기본: "INFORMATION"
  location: string        // 기본: "LOCATION"
  rsvp: string            // 기본: "RSVP"
  thankYou: string        // 기본: "THANK YOU"
  guestbook: string       // 기본: "GUESTBOOK"
}

// 디자인 설정
export interface DesignSettings {
  introAnimation: IntroAnimationType
  coverTitle: string              // 인트로 제목 (기본: "OUR WEDDING")
  sectionDividers: SectionDividerTexts
}

// 배경음악 설정
export interface BgmSettings {
  enabled: boolean
  url: string
  autoplay: boolean
  startPage?: 'intro' | 'invitation' | 'main'  // BGM 재생 시작 페이지 (기본값 'main')
  showNotification?: boolean  // 음악 안내 표시 (펄스 + 툴팁)
  notificationText?: string   // 커스텀 안내 문구 (기본: "배경음악이 준비되어 있어요")
}

// 행복한 시간을 위한 안내 섹션
export interface GuidanceSection {
  enabled: boolean
  title: string           // 기본: "행복한 시간을 위한 안내"
  content: string
  image: string
  imageSettings: ImageSettings
}

// 풀하이트 디바이더 섹션 (FAMILY 템플릿용)
export interface FullHeightDividerItem {
  id: string
  englishTitle: string     // 영문 타이틀 (상단 작은 텍스트)
  koreanText: string       // 한글 텍스트 (큰 손글씨)
  image: string            // 배경 이미지
  imageSettings: ImageSettings & {
    grayscale: number      // 흑백 정도 (0~100, 기본 100)
    opacity: number        // 불투명도 (0~100, 기본 100)
  }
}

export interface FullHeightDividers {
  enabled: boolean
  items: FullHeightDividerItem[]
}

// 부모님 소개 섹션 (FAMILY 템플릿용)
export interface ParentIntroItem {
  enabled: boolean
  parentNames: string      // "전아빠, 김엄마의"
  childOrder: string       // "첫째", "둘째", "막내" 등
  images: string[]         // 가족 사진 (최대 2장, 4:3 비율)
  imageSettings?: ImageSettings[]  // 각 이미지별 크롭 설정
  message: string          // 부모님 메시지
  // 개별 텍스트 스타일 (신랑측/신부측 별도 설정)
  lineHeight?: number      // 행간 (기본: 2.0)
  textAlign?: 'left' | 'center' | 'right'  // 정렬
}

export interface ParentIntro {
  groom: ParentIntroItem
  bride: ParentIntroItem
}

// 서로를 선택한 이유 섹션 (FAMILY 템플릿용)
export interface WhyWeChoseItem {
  enabled: boolean
  images: string[]         // 1~3장
  imageSettings?: { scale: number; positionX: number; positionY: number }[]
  description: string      // 본문 (** 로 강조)
  quote: string            // 하단 인용문
  textAlign?: 'left' | 'center' | 'right'  // 개별 정렬
}

export interface WhyWeChose {
  enabled: boolean
  title: string            // "우리가 서로를 선택한 이유"
  subtitle: string         // "오래 보아도 좋은 사람, 서로 그렇게 되기까지"
  groom: WhyWeChoseItem
  bride: WhyWeChoseItem
}

export interface InvitationContent {
  accountReveal?: import('@/lib/accountReveal').AccountReveal  // 계좌 공개 시점 (없으면 바로 공개)
  // ===== 커플 정보 =====
  groom: PersonInfo
  bride: PersonInfo

  // ===== 결혼식 정보 =====
  wedding: {
    date: string
    time: string
    timeDisplay: string
    dayOfWeek: string
    title: string
    venue: VenueInfo
    directions: DirectionsInfo
    showDate?: boolean   // 날짜·시간 표시 (기본 true, false면 노웨딩 숨김)
    showVenue?: boolean  // 장소·오시는길 표시 (기본 true, false면 숨김)
  }

  // ===== 우리의 이야기 =====
  relationship: {
    startDate: string
    stories: StoryItem[]
    closingText: string  // 마무리 문구
    loveStoryEnabled?: boolean  // FAMILY 전용: 러브스토리 섹션 노출 (기본 off, 명시 opt-in)
    loveStoryDividerEnabled?: boolean  // FAMILY 전용: 러브스토리 상단 흑백 디바이더 노출 (기본 off)
  }

  // ===== 콘텐츠 =====
  content: {
    greeting: string
    invitationLabel?: string   // 인사말 섹션 상단 라벨 (OUR/FAMILY, 기본 'INVITATION')
    greetingDialogue?: string  // Film 인사말 대사 (나레이션과 분리)
    quote: QuoteInfo
    thankYou: ThankYouInfo
    info: InfoSettings
    interviews: InterviewItem[]
    interviewIntro: string      // 인터뷰 섹션 소개 문구
    guestbookQuestions: string[]
    guestbookShowQuestion?: boolean  // 방명록 질문 표시 여부 (기본: true)
    parentsGreeting: string   // 부모님 인사말 (FAMILY 템플릿)
    parentsSign: string       // 부모님 서명 (FAMILY 템플릿)
    filmTitle?: string        // Movie 템플릿 타이틀 (기본: THE WEDDING)
  }

  // ===== 갤러리 =====
  gallery: {
    images: string[]
    imageSettings: ImageSettings[]
    zoomEnabled?: boolean  // 라이트박스 확대(핀치·더블탭) 허용 (기본 true)
  }

  // ===== 미디어 =====
  media: {
    coverImage: string
    coverImageSettings?: ImageSettings
    jacketImage?: string
    jacketImageSettings?: ImageSettings
    greetingImage?: string
    greetingImageSettings?: ImageSettings
    showGreetingImage?: boolean
    infoImage: string
    bgm: string
  }

  // ===== 메타 =====
  meta: {
    title: string
    description: string
    ogImage: string
    ogImageSettings?: ImageSettings
    kakaoThumbnail: string
    kakaoThumbnailSettings?: ImageSettings
    kakaoThumbnailRatio?: '3:4' | '1:1' | '3:2'
    kakaoTitle: string        // 카카오톡 공유 제목
    kakaoDescription: string  // 카카오톡 공유 설명
  }

  // ===== 테마 =====
  templateId: string
  primaryColor: string
  secondaryColor: string
  accentColor: string
  backgroundColor: string
  textColor: string
  fontStyle: 'classic' | 'modern' | 'romantic' | 'contemporary' | 'luxury' | 'roundgothic'
  colorTheme: 'classic-rose' | 'modern-black' | 'romantic-blush' | 'nature-green' | 'luxury-navy' | 'sunset-coral' | 'custom' | 'film-dark' | 'film-light' | 'record-coral' | 'record-rose' | 'record-peach' | 'record-bw' | 'record-lilac' | 'record-mint'
  customAccentColor?: string  // Movie 템플릿 accent 컬러 커스텀
  accentTextColor?: string  // 강조 텍스트 색상 (사용자 커스텀, 없으면 테마 기본값 사용)
  bodyTextColor?: string    // 본문 텍스트 색상 (사용자 커스텀, 없으면 테마 기본값 사용)
  bodyFontScale?: number    // 본문(인사말·스토리) 글자 크기 배율. 없거나 1이면 기본 크기.
  titleFontScale?: number   // 제목/헤더(섹션 제목·라벨) 글자 크기 배율. 없거나 1이면 기본 크기.
  infoFontScale?: number    // 이름·날짜·정보(예식정보·부모님·프로필) 글자 크기 배율. 없거나 1이면 기본 크기.
  cardColor?: string        // (Record) 카드 배경색 커스텀. 없으면 테마 cardBg 사용.
  cardBodyColor?: string    // (Record) 카드 본문(내부 텍스트) 색상. 없으면 본문색과 동일.
  cardAccentColor?: string  // (Record) 카드 제목·중앙 재생 버튼 포인트색. 없으면 테마 accent 사용.
  highlightColor?: string   // 하이라이트 색상 (사용자 커스텀, 없으면 테마 기본값 사용)

  // ===== RSVP =====
  rsvpEnabled: boolean
  rsvpDeadline: string
  rsvpAllowGuestCount: boolean
  rsvpMealOption?: boolean       // 식사 여부 옵션 표시 (기본 false)
  rsvpShuttleOption?: boolean    // 대절버스 옵션 표시 (기본 false)
  rsvpAfterPartyOption?: boolean // 애프터파티 참석 옵션 표시 (기본 false)
  rsvpOptionTitles?: { meal?: string; shuttle?: string; afterParty?: string } // 추가 질문 제목 커스텀 (비면 기본 제목)
  sharedRsvpEnabled?: boolean    // 별도 RSVP 링크(/i/{slug}/rsvp) 활성화 (기본 false)
  sharedRsvpShareTitle?: string  // 별도 RSVP 링크 카카오 공유 제목 (커스텀)
  sharedRsvpShareDesc?: string   // 별도 RSVP 링크 카카오 공유 설명 (커스텀)
  sharedRsvpShareImage?: string  // 별도 RSVP 링크 카카오 공유 썸네일 URL (커스텀)
  sharedRsvpPhoto?: string        // 별도 RSVP 링크 페이지 상단 사진 URL (커스텀)
  sharedRsvpPhotoCrop?: { scale?: number; positionX?: number; positionY?: number; cropX?: number; cropY?: number; cropWidth?: number; cropHeight?: number; for?: string } // 상단 사진 위치 조정
  rsvpPhoneOption?: boolean      // 연락처 뒷자리 4자리 입력 (기본 false)
  rsvpSideDetail?: boolean       // 부모님 하객 구분 (기본 false)
  rsvpSideDetailOptions?: { groomSelf?: boolean; groomFather?: boolean; groomMother?: boolean; brideSelf?: boolean; brideFather?: boolean; brideMother?: boolean }
  rsvpMessagePlaceholder?: string // 축하 메시지 placeholder 커스텀
  rsvpNotice?: string            // RSVP 안내 문구 (빈 문자열이면 미표시)
  giftNotice?: string            // 마음 전하실 곳 안내 문구 (빈 문자열이면 미표시)
  greetingTitle?: string         // Record 인사말 섹션 제목 (빈 문자열이면 미표시)
  journeyTitle?: string          // Record OUR JOURNEY 섹션 제목 (빈 문자열이면 미표시)

  // ===== 고인 표시 스타일 =====
  deceasedDisplayStyle: DeceasedDisplayStyle

  // ===== 섹션별 텍스트 스타일 =====
  profileTextStyle?: TextStyle
  interviewTextStyle?: TextStyle
  parentIntroTextStyle?: TextStyle
  whyWeChoseTextStyle?: TextStyle

  // ===== 섹션 공개 설정 =====
  sectionVisibility: SectionVisibility

  // ===== 프로필 순서 (신랑먼저/신부먼저) =====
  profileOrder: 'groom-first' | 'bride-first'

  // ===== 프로필 프레임 형태 (원형/세로사각형) =====
  profileFrameShape?: 'circle' | 'portrait' | 'lp'

  // ===== 디자인 설정 =====
  design: DesignSettings

  // ===== 배경음악 =====
  bgm: BgmSettings

  // ===== 행복한 시간을 위한 안내 =====
  guidance: GuidanceSection

  // ===== 인트로 애니메이션 설정 =====
  intro: IntroSettings

  // ===== 풀하이트 디바이더 섹션 (FAMILY 템플릿용) =====
  fullHeightDividers?: FullHeightDividers

  // ===== 부모님 소개 섹션 (FAMILY 템플릿용) =====
  parentIntro?: ParentIntro

  // ===== 서로를 선택한 이유 섹션 (FAMILY 템플릿용) =====
  whyWeChose?: WhyWeChose

  // ===== 유튜브 영상 =====
  youtube?: {
    enabled: boolean
    title: string
    url: string
  }

  // ===== 영문 디스플레이 폰트 (Film/Record/Magazine) =====
  displayFont?: string

  // ===== 네비게이션 스타일 =====
  navStyle?: 'hamburger' | 'bottom-nav' | 'bottom-mini'

  // ===== 매거진 인트로 스타일 =====
  magazineIntroStyle?: 'cover' | 'clean' | 'editorial'

  // ===== 레코드 인트로 스타일 (cd = 기존 CD PLAYER) =====
  recordIntroStyle?: 'cd' | 'days' | 'lp'
  // 함께한 날 (N DAYS TOGETHER) — 제목·편지의 {N} 은 함께한 날 수로 바뀐다
  recordDaysLabel?: string      // 맨 위 작은 문구 (기본 dear love)
  recordDaysStart?: string      // 처음 만난(사귄) 날 YYYY-MM-DD → 함께한 날 수
  recordDaysTitle?: string      // 비우면 'N DAYS\nTOGETHER'
  recordDaysImage?: string
  recordDaysImageSettings?: Record<string, number | undefined>
  recordDaysTone?: 'mono' | 'color'
  recordDaysSong?: string       // 플레이어 카드 노래 제목
  recordDaysArtist?: string     // 비우면 두 사람 이름
  recordDaysMessage?: string    // 아래 짧은 편지
  recordDaysBg?: string         // 배경색 (기본 흰색)
  recordDaysInk?: string        // 포인트색 — 제목·하트 (기본: 함께한 날 딥 네이비 · LP 커버 포레스트 그린)
  recordLpImage?: string        // LP 커버 인트로의 정사각 커버 사진 (나머지 설정은 함께한 날과 공용)
  recordLpImageSettings?: Record<string, number | undefined>
  recordDiscImage?: string      // 함께한 날 · LP 커버 인트로: 돌아가는 LP 가운데 라벨 사진 (비우면 앨범 커버)
  recordDiscImageSettings?: Record<string, number | undefined>

  // ===== 필름 인트로 스타일 =====
  // tudum·cinematic은 이전 스타일 (에디터에서는 더 고르지 않지만 기존 청첩장은 그대로 보인다)
  filmIntroStyle?: 'frame' | 'booth' | 'dots' | 'ott' | 'ticket'
  // 프레임 인트로 설정
  filmFrameId?: string
  // 프레임 인트로 배경 질감 — 비우면 paper(종이)
  filmFrameTexture?: 'paper' | 'knit'
  // 커플 소개(CAST) 스타일 — 비우면 cards(포스터 카드)
  filmCastStyle?: 'cards' | 'widescreen' | 'polaroid' | 'credits' | 'casting' | 'maincast'
  filmFrameColorMode?: 'original' | 'custom'
  filmFrameColor?: string
  filmFrameTextColor?: string
  filmFrameBgColor?: string
  filmFrameLabel?: string
  filmFrameTitle?: string
  filmFrameImage2?: string
  filmFrameImage2Settings?: { scale?: number; positionX?: number; positionY?: number }
  filmFrameFontEn?: string   // 프레임 영문 글꼴 id (lib/filmFrameFonts)
  filmFrameFontKo?: string   // 프레임 한글 글꼴 id
  // 함께한 날 (OTT · 티켓 인트로 공용) — 제목·줄거리의 {N} 은 함께한 날 수
  filmDaysStart?: string        // 처음 만난 날 YYYY-MM-DD
  filmDaysImage?: string
  filmDaysImageSettings?: Record<string, number | undefined>
  filmDaysTitle?: string        // 비우면 'N DAYS TOGETHER'
  filmDaysMessage?: string      // OTT 줄거리
  filmDaysBg?: string           // 배경색 (OTT 기본 #0F0F12, 티켓 기본 #ECE9E4)
  filmDaysInk?: string          // 포인트색 (OTT 버튼·막대 / 티켓 체크·제목·스캔선)
  filmOttGenre?: string         // OTT 정보 줄 장르 (기본 Romance)
  filmTicketSeat?: string       // 티켓 좌석 (기본 YOU & ME)
  // 도트 자수 인트로 설정
  filmDotsImage?: string
  filmDotsImageSettings?: Record<string, number | undefined>
  filmDotsNamePos?: 'top' | 'bottom'
  filmDotsCaption?: string    // 수놓기가 끝나면 나오는 '눌러서 넘기기' 문구
  filmDotsGroomEn?: string    // 도트 자수 전용 영문 이름 (비우면 청첩장 영문 이름 → Groom)
  filmDotsBrideEn?: string
  filmDotsDeco?: 'flourish' | 'sparkle' | 'heart' | 'twinkle' | 'none'   // 자수 장식 (flourish = 네 모서리 덩굴)
  // 포토부스 인트로 설정
  filmBoothImages?: string[]
  filmBoothImageSettings?: Record<string, number | undefined>[]
  filmBoothBgColor?: string
  filmBoothLabel?: string
  filmBoothTitle?: string
  filmBoothLead?: string            // 왼쪽 초대 문구 (타자기 글씨)
  filmBoothTone?: 'mono' | 'color'  // 현상된 사진 색감
  filmBoothGroomEn?: string         // 포토부스 영문 이름 ('Jihoon Han' 처럼 쓰면 이름·성)
  filmBoothBrideEn?: string

  // ===== 매거진 섹션 순서 =====
  magazineSectionOrder?: string[]

  // ===== 매거진 섹션별 배경색 =====
  magazineSectionBgMap?: Record<string, 'background' | 'sectionBg'>

  // ===== 매거진 섹션 제목 커스터마이징 =====
  magazineSectionTitles?: {
    editorsNote?: { main?: string }
    meetTheCouple?: { sub?: string; main?: string }
    photoSpread?: { sub?: string; main?: string }
    theDetails?: { sub?: string; main?: string }
    guidance?: { sub?: string; main?: string }
  }

  // ===== 관리자 스타일 오버라이드 =====
  styleOverrides?: StyleOverrides

  // ===== 지도 버튼 표시 설정 =====
  mapButtons?: {
    naver: boolean
    kakao: boolean
    tmap: boolean
  }

  // ===== 매거진 Editor's Note 상단 사진 (옵션) =====
  editorsNoteImage?: string
  editorsNoteImageSettings?: ImageSettings
  editorsNoteImageRatio?: 'landscape' | 'portrait'

  // ===== 매거진 인터뷰 표시 방식 (옵션) =====
  interviewDisplay?: 'inline' | 'popup'

  // ===== 갤러리 표시 옵션 =====
  galleryDisplayStyle?: 'grid' | 'slide' | 'feature' | 'custom'
  galleryCustomAspect?: 'landscape' | 'portrait' | 'mixed'
  galleryRowPattern?: number[]
  galleryShowMoreRow?: number
  galleryLightboxVariant?: number
  galleryLightboxEnabled?: boolean

  // ===== D-Day 팝업 =====
  ddayPopup?: DdayPopupData

  // ===== 레거시 필드 (AI 스토리용) =====
  ourStory: string
  decision: string
  invitation: string
}

// 위자드 Step 타입 (템플릿 선택은 /templates 페이지에서 처리)
export type WizardStep = 1 | 2 | 3 | 4 | 5

// 위자드 미리보기 모드
export type WizardPreviewMode = 'cover' | 'content' | 'menu' | 'full'

interface EditorStore {
  invitation: InvitationContent | null
  template: Template | null
  isDirty: boolean
  isSaving: boolean
  isLoaded: boolean  // 초기 데이터 로드 완료 여부 (auto-save 안전장치)
  activeSection: PreviewSectionId  // 현재 편집 중인 섹션
  editorActiveTab: string  // 에디터 탭 제어
  validationError: { tab: string; message: string } | null

  // D-Day 팝업 미리보기
  ddayPreviewOpen: boolean

  // 위자드 모드 관련
  wizardMode: boolean  // true면 위자드, false면 자유 편집
  wizardStep: WizardStep
  wizardPreviewMode: WizardPreviewMode
  wizardVisitedSteps: WizardStep[]  // 방문한 스텝 기록
  wizardSavedSteps: WizardStep[]  // 저장된 스텝 기록 (저장 시 체크마크 표시용)

  // Actions
  initInvitation: (template: Template) => void
  setActiveSection: (section: PreviewSectionId) => void
  updateField: <K extends keyof InvitationContent>(
    field: K,
    value: InvitationContent[K]
  ) => void
  updateNestedField: (path: string, value: unknown) => void
  updateMultipleFields: (fields: Partial<InvitationContent>) => void
  applyAIStory: (story: GeneratedStory) => void
  applyFamilyAIStory: (story: FamilyWhyWeChoseStory & { groomQuote: string; brideQuote: string }, applyInterview?: GeneratedStory) => void
  setTemplate: (template: Template) => void
  setSaving: (saving: boolean) => void
  setLoaded: (loaded: boolean) => void
  resetDirty: () => void
  addStory: () => void
  removeStory: (index: number) => void
  addInterview: () => void
  removeInterview: (index: number) => void
  toggleSectionVisibility: (section: keyof SectionVisibility) => void
  // 인트로 관련 액션
  updateIntroPreset: (presetId: IntroPresetId) => void
  updateIntroField: <K extends keyof IntroSettings>(field: K, value: IntroSettings[K]) => void
  updateIntroStyleOption: (styleId: IntroStyleId, key: string, value: unknown) => void
  resetIntroStyleOptions: (styleId: IntroStyleId) => void
  setEditorActiveTab: (tab: string) => void
  setValidationError: (error: { tab: string; message: string } | null) => void
  // D-Day 팝업 미리보기 액션
  setDdayPreviewOpen: (open: boolean) => void
  // 위자드 모드 액션
  setWizardMode: (mode: boolean) => void
  setWizardStep: (step: WizardStep) => void
  markStepsSaved: () => void  // 현재까지 방문한 스텝을 저장됨으로 표시
  setWizardPreviewMode: (mode: WizardPreviewMode) => void
  nextWizardStep: () => void
  prevWizardStep: () => void
  validateWizardStep: (step: WizardStep) => { valid: boolean; errors: string[] }
}

const createDefaultImageSettings = (): ImageSettings => ({
  scale: 1.0,
  positionX: 0,
  positionY: 0,
})

const createDefaultBankInfo = (): BankInfo => ({
  bank: '',
  account: '',
  holder: '',
  enabled: false,
})

const createDefaultPerson = (isGroom: boolean): PersonInfo => ({
  name: '',
  nameEn: '',
  lastName: '',
  firstName: '',
  phone: '',
  father: { name: '', phone: '', deceased: false, bank: createDefaultBankInfo() },
  mother: { name: '', phone: '', deceased: false, bank: createDefaultBankInfo() },
  bank: createDefaultBankInfo(),
  profile: {
    images: [],
    imageSettings: [],
    aboutLabel: isGroom ? 'ABOUT GROOM' : 'ABOUT BRIDE',
    subtitle: isGroom ? '신부가 소개하는 신랑' : '신랑이 소개하는 신부',
    intro: '',
    tag: '',
  },
})

const createDefaultInvitation = (template: Template): InvitationContent => ({
  // 무비 기본 목업: 포토부스 이름은 영문 (성은 뒤에 — 마지막 단어가 성으로 쓰인다)
  ...(template.id === 'narrative-film' ? { filmIntroStyle: 'frame' as const, filmBoothGroomEn: 'Jihoon Han', filmBoothBrideEn: 'Seoyeon Yoon' } : {}),
  // 커플 정보
  groom: {
    ...createDefaultPerson(true),
    ...(template.id === 'narrative-our' ? {
      profile: {
        ...createDefaultPerson(true).profile,
        images: ['', ''],
        imageSettings: [createDefaultImageSettings(), createDefaultImageSettings()],
        intro: '처음 만났을 때부터 따뜻한 미소가 인상적이었던 사람.\n항상 제 이야기에 귀 기울여주고, 힘들 때 묵묵히 곁에 있어주는 든든한 사람입니다.\n\n요리를 좋아하고, 주말마다 새로운 레시피에 도전하는 모습이 참 사랑스러워요.',
        tag: '함께 있으면 편안한 사람',
      },
    } : template.id === 'narrative-family' ? {
      profile: {
        ...createDefaultPerson(true).profile,
        images: ['', ''],
        imageSettings: [createDefaultImageSettings(), createDefaultImageSettings()],
        intro: '처음 만났을 때부터 따뜻한 미소가 인상적이었던 사람.\n항상 제 이야기에 귀 기울여주고, 힘들 때 묵묵히 곁에 있어주는 든든한 사람입니다.\n\n요리를 좋아하고, 주말마다 새로운 레시피에 도전하는 모습이 참 사랑스러워요.',
        tag: '세상에서 가장 따뜻한 사람',
      },
    } : template.id === 'narrative-film' ? {
      name: '한지훈',
      profile: { ...createDefaultPerson(true).profile, tag: '세상에서 가장 따뜻한 사람' },
    } : template.id === 'narrative-record' ? {
      profile: { ...createDefaultPerson(true).profile, tag: '세상에서 가장 따뜻한 사람' },
    } : template.id === 'narrative-magazine' ? {
      profile: { ...createDefaultPerson(true).profile, tag: '세상에서 가장 따뜻한 사람' },
    } : {}),
  },
  bride: {
    ...createDefaultPerson(false),
    ...(template.id === 'narrative-our' ? {
      profile: {
        ...createDefaultPerson(false).profile,
        images: ['', ''],
        imageSettings: [createDefaultImageSettings(), createDefaultImageSettings()],
        intro: '밝은 웃음소리가 참 예쁜 사람.\n제가 지칠 때마다 힘이 되어주고, 작은 것에도 감사할 줄 아는 따뜻한 마음의 소유자입니다.\n\n그림 그리기를 좋아하고, 가끔 저를 위해 그려주는 그림들이 우리 집의 보물이에요.',
        tag: '늘 웃음을 주는 사람',
      },
    } : template.id === 'narrative-family' ? {
      profile: {
        ...createDefaultPerson(false).profile,
        images: ['', ''],
        imageSettings: [createDefaultImageSettings(), createDefaultImageSettings()],
        intro: '밝은 웃음소리가 참 예쁜 사람.\n제가 지칠 때마다 힘이 되어주고, 작은 것에도 감사할 줄 아는 따뜻한 마음의 소유자입니다.\n\n그림 그리기를 좋아하고, 가끔 저를 위해 그려주는 그림들이 우리 집의 보물이에요.',
        tag: '매일 웃게 해주는 사람',
      },
    } : template.id === 'narrative-film' ? {
      name: '윤서연',
      profile: { ...createDefaultPerson(false).profile, tag: '매일 웃게 해주는 사람' },
    } : template.id === 'narrative-record' ? {
      profile: { ...createDefaultPerson(false).profile, tag: '매일 웃게 해주는 사람' },
    } : template.id === 'narrative-magazine' ? {
      profile: { ...createDefaultPerson(false).profile, tag: '매일 웃게 해주는 사람' },
    } : {}),
  },

  // 결혼식 정보
  wedding: {
    date: template.id === 'narrative-our' ? '2026-10-10' : template.id === 'narrative-family' ? '2026-11-14' : template.id === 'narrative-film' ? '2026-05-23' : template.id === 'narrative-record' ? '2026-06-20' : template.id === 'narrative-magazine' ? '2026-05-30' : '',
    time: template.id === 'narrative-our' ? '14:00' : template.id === 'narrative-family' ? '12:00' : template.id === 'narrative-film' ? '13:30' : template.id === 'narrative-record' ? '14:00' : template.id === 'narrative-magazine' ? '12:00' : '',
    timeDisplay: template.id === 'narrative-our' ? '오후 2시' : template.id === 'narrative-family' ? '오후 12시' : template.id === 'narrative-film' ? '오후 1시 30분' : template.id === 'narrative-record' ? '오후 2시' : template.id === 'narrative-magazine' ? '오후 12시' : '',
    dayOfWeek: '',
    title: template.id === 'narrative-family' ? 'WEDDING INVITATION' : 'OUR WEDDING',
    venue: {
      name: template.id === 'narrative-our' ? '아펠가모 강남' : template.id === 'narrative-family' ? '라비돌웨딩홀' : template.id === 'narrative-film' ? '더채플앳청담' : template.id === 'narrative-record' ? '그랜드힐 컨벤션' : template.id === 'narrative-magazine' ? '포시즌스 호텔' : '',
      hall: template.id === 'narrative-our' ? '그랜드홀' : template.id === 'narrative-family' ? '로즈홀 3층' : template.id === 'narrative-film' ? '그랜드홀' : template.id === 'narrative-record' ? '크리스탈홀' : template.id === 'narrative-magazine' ? '그랜드볼룸' : '',
      address: template.id === 'narrative-record' ? '서울특별시 강남구 청담동 123-45' : '',
    },
    directions: {
      car: template.id === 'narrative-record' ? '네비게이션에 "그랜드힐 컨벤션" 검색\n강남역 방면에서 청담사거리 방향으로 직진 후 우회전\n주차: 건물 지하주차장 이용 가능 (3시간 무료)' : '',
      publicTransport: template.id === 'narrative-record' ? '지하철: 압구정로데오역 5번 출구 도보 10분\n버스: 146, 301, 401, 3422' : '',
      train: '',
      expressBus: '',
      shuttle: '',
      extraInfoEnabled: false,
      extraInfoText: '',
    },
  },

  // 우리의 이야기
  relationship: {
    startDate: '',
    stories: template.id === 'narrative-our' ? [
      { date: '20XX. XX', title: '운명처럼 다가온 만남', desc: '친구의 소개로 처음 만났던 그 날,\n어색한 인사를 나누며 시작된 우리의 이야기.\n카페에서 나눈 세 시간의 대화가\n우리 사랑의 첫 페이지가 되었습니다.', images: [], imageSettings: [] },
      { date: '20XX. XX', title: '함께한 소중한 시간', desc: '함께 떠난 여행에서 서로를 더 깊이 알게 되었고,\n어떤 상황에서도 함께라면\n즐거울 수 있다는 걸 깨달았습니다.', images: [], imageSettings: [] },
      { date: '20XX. XX', title: '프러포즈', desc: '떨리는 마음으로 건넨 반지와 함께\n평생을 약속했습니다.\n세상에서 가장 행복한 순간이었어요.', images: [], imageSettings: [] },
    ] : template.id === 'narrative-family' ? [
      { date: '20XX. XX', title: '운명처럼 다가온 만남', desc: '친구의 소개로 처음 만났던 그 날,\n어색한 인사를 나누며 시작된 우리의 이야기.\n카페에서 나눈 세 시간의 대화가\n우리 사랑의 첫 페이지가 되었습니다.', images: [], imageSettings: [] },
      { date: '20XX. XX', title: '함께한 소중한 시간', desc: '함께 떠난 여행에서 서로를 더 깊이 알게 되었고,\n어떤 상황에서도 함께라면\n즐거울 수 있다는 걸 깨달았습니다.', images: [], imageSettings: [] },
      { date: '20XX. XX', title: '프러포즈', desc: '떨리는 마음으로 건넨 반지와 함께\n평생을 약속했습니다.\n세상에서 가장 행복한 순간이었어요.', images: [], imageSettings: [] },
    ] : [
      { date: '', title: '', desc: '', images: [], imageSettings: [] },
      { date: '', title: '', desc: '', images: [], imageSettings: [] },
      { date: '', title: '', desc: '', images: [], imageSettings: [] },
    ],
    closingText: '그리고 이제 드디어 부르는 서로의 이름에\n\'신랑\', \'신부\'라는 호칭을 담습니다.',
  },

  // 콘텐츠
  content: {
    greeting: template.id === 'narrative-our'
      ? '서로의 손을 잡고\n같은 곳을 바라보며\n함께 걸어가기로 했습니다.\n\n저희의 새로운 시작을\n축하해 주시면 감사하겠습니다.'
      : template.id === 'narrative-family'
      ? '누군가와 나누고 싶은 순간들이 있죠.\n이 날이 바로 그런 날입니다.\n우리의 결혼식에 초대합니다.'
      : template.id === 'narrative-film'
      ? '솔직히 말하면,\n처음엔 그냥 밥 한번 먹자는 거였는데\n어쩌다 보니 평생 같이 먹게 됐습니다.'
      : template.id === 'narrative-record'
      ? '서로 다른 길을 걷던 두 사람이\n같은 방향을 바라보게 되었습니다.\n\n저희의 새로운 시작을\n함께 축하해 주시겠어요?'
      : template.id === 'narrative-magazine'
      ? '서로 다른 두 사람이\n같은 방향을 바라보며\n하나의 길을 걸어가려 합니다.\n\n소중한 분들을 초대합니다.'
      : '',
    invitationLabel: 'INVITATION',
    greetingDialogue: template.id === 'narrative-film'
      ? '이 예상 밖의 전개에\n여러분을 초대합니다.'
      : undefined,
    quote: template.id === 'narrative-our'
      ? { text: 'The best thing to hold onto in life\nis each other.', author: 'Audrey Hepburn' }
      : template.id === 'narrative-family'
      ? { text: 'We warmly invite you to our wedding.', author: '' }
      : template.id === 'narrative-film'
      ? { text: 'I came here tonight because when you realize you want to spend the rest of your life with somebody, you want the rest of your life to start as soon as possible.', author: 'When Harry Met Sally' }
      : template.id === 'narrative-record'
      ? { text: 'Every love story is a beautiful song, but ours is my favorite.', author: '' }
      : template.id === 'narrative-magazine'
      ? { text: 'Whatever our souls are made of,\nhis and mine are the same.', author: 'Emily Brontë' }
      : { text: '', author: '' },
    thankYou: template.id === 'narrative-our'
      ? { title: 'THANK YOU', message: '바쁘신 와중에도\n저희의 결혼을 축하해 주셔서\n진심으로 감사드립니다.\n\n여러분의 축복 속에서\n서로 아끼고 사랑하며 살겠습니다.', sign: '' }
      : template.id === 'narrative-family'
      ? { title: 'THANK YOU', message: '바쁘신 와중에도 저희의 결혼을\n축하해 주셔서 진심으로 감사드립니다.\n\n여러분의 축복을 마음에 새기며\n서로 아끼고 사랑하며 살겠습니다.', sign: '지훈 & 서연 올림' }
      : template.id === 'narrative-film'
      ? { title: 'SPECIAL THANKS', message: '바쁘신 와중에도 저희의 결혼을\n축하해 주셔서 진심으로 감사드립니다.\n\n여러분의 축복을 마음에 새기며\n서로 아끼고 사랑하며 살겠습니다.', sign: '지훈 & 서연 올림' }
      : template.id === 'narrative-record'
      ? { title: 'THANK YOU', message: '바쁘신 와중에도 저희의 결혼을\n축하해 주셔서 진심으로 감사드립니다.\n\n여러분의 축복을 마음에 새기며\n서로 아끼고 사랑하며 살겠습니다.', sign: '지훈 & 서연 올림' }
      : template.id === 'narrative-magazine'
      ? { title: 'THANK YOU', message: '바쁘신 가운데\n저희의 새로운 시작을\n축하해 주셔서 감사합니다.\n\n여러분의 따뜻한 마음을 담아\n행복하게 살겠습니다.', sign: '지훈 & 서연 올림' }
      : { title: 'THANK YOU', message: '', sign: '' },
    info: {
      dressCode: { title: '드레스코드 안내', content: '결혼식에 맞는 옷차림을 고민하지 않으셔도 괜찮아요.\n여러분이 가장 좋아하는 옷,\n가장 여러분다운 모습으로 오셔서\n함께 웃고 즐겨주신다면 그걸로 충분합니다.', enabled: false },
      photoShare: {
        title: '사진 공유',
        content: '결혼식에서 찍은 사진들을 공유해주세요!\n여러분의 시선으로 담긴 우리의 결혼식,\n소중한 추억으로 간직하겠습니다.',
        buttonText: '사진 공유하기',
        url: '',
        enabled: false,
      },
      photoBooth: { title: '포토부스', content: '소중한 하루를 오래 기억할 수 있도록\n포토부스가 준비되어 있습니다.\n즐거운 추억을 사진으로 남겨주세요.', enabled: false },
      flowerChild: { title: '화동 안내', content: '본 예식에는\n소중한 반려견 푸코가 화동으로 함께합니다.\n혹시 강아지를 무서워 하는 분이 계신다면\n너른 마음으로 양해부탁 드리겠습니다.', enabled: false },
      flowerGift: { title: '꽃 답례품 안내', content: '예식 후 하객분들께 감사의 마음을 전하기 위해\n계절의 꽃으로 만든 작은 꽃다발을 준비했습니다.\n소중한 발걸음에 대한 감사의 선물로 받아주세요.', enabled: false },
      wreath: { title: '화환 안내', content: '마음만 감사히 받겠습니다.\n화환은 정중히 사양하오니\n너른 양해 부탁드립니다.', enabled: false },
      shuttle: { title: '셔틀버스 안내', content: '예식 당일 셔틀버스가 운행될 예정입니다.\n탑승 장소와 시간은 아래 내용을 참고해 주세요.\n편안한 이동이 되시길 바랍니다.\n\n[출발 일시]\n0000년 0월 0일 (0요일)\n오전 00시 00분 출발\n\n[탑승 장소]\n00시 00구 00역 0번 출구 앞\n\n[복귀 일시]\n예식 종료 후\n오후 00시 00분 출발 예정\n\n[차량 번호]\n전세버스 ○○○○호\n\n안내 사항\n원활한 출발을 위해 출발 10분 전까지 도착 부탁드립니다.\n정시 출발로, 지각 시 탑승이 어려울 수 있습니다.\n복귀 시간은 현장 상황에 따라 변동될 수 있습니다.', enabled: false },
      reception: { title: '피로연 안내', content: '먼 걸음이 어려우신 분들을 모시고자\n피로연 자리를 마련하였습니다.\n\n참석하시어 두 사람의 앞날을\n따뜻한 축복으로 함께해 주시면\n감사하겠습니다.\n\n[장소]\n장소 입력\n\n[일시]\n0년 0월 0일(0요일) 오후 0시 0분', venue: '', datetime: '', enabled: false },
      customItems: [],
      itemOrder: ['dressCode', 'photoBooth', 'photoShare', 'flowerGift', 'flowerChild', 'wreath', 'shuttle', 'reception'],
    },
    filmTitle: template.id === 'narrative-film' ? 'THE WEDDING' : undefined,
    interviews: template.id === 'narrative-film'
      ? [
          { question: '처음 만났을 때 서로의 첫인상은?', answer: '', groomDialogue: '카페에서 책을 읽고 있는 모습이 정말 예뻤어요', brideDialogue: '웃을 때 눈이 반달처럼 되는 게 인상적이었어요', narration: '', displayOrder: ['narration', 'groom', 'bride'] as ('groom' | 'bride' | 'narration')[], images: [], imageSettings: [], bgClass: '' },
          { question: '결혼을 결심하게 된 순간은?', answer: '', groomDialogue: '아플 때 밤새 간호해주는 모습을 보고 확신했어요', brideDialogue: '이 사람과 함께라면 어떤 어려움도 이겨낼 수 있겠다 싶었어요', narration: '', displayOrder: ['narration', 'groom', 'bride'] as ('groom' | 'bride' | 'narration')[], images: [], imageSettings: [], bgClass: '' },
          { question: '서로에게 하고 싶은 한마디는?', answer: '', groomDialogue: '평생 웃게 해줄게요. 사랑해요', brideDialogue: '당신을 만나서 정말 행복해요. 영원히 함께해요', narration: '', displayOrder: ['narration', 'groom', 'bride'] as ('groom' | 'bride' | 'narration')[], images: [], imageSettings: [], bgClass: '' },
        ]
      : template.id === 'narrative-record'
      ? [
          { question: '우리의 첫 만남', answer: '친구의 소개로 처음 만났어요.\n어색할 줄 알았는데 대화가 끊이질 않았고\n헤어지는 게 아쉬웠던 그날,\n다음 만남을 기약하며 돌아왔습니다.', images: [], imageSettings: [], bgClass: 'pink-bg' },
          { question: '사랑을 확신한 순간', answer: '아무 말 없이 옆에 있어도\n편안했던 어느 날,\n이 사람이라면 평생을 함께해도\n좋겠다는 확신이 들었습니다.', images: [], imageSettings: [], bgClass: 'white-bg' },
          { question: '함께 걸어갈 내일', answer: '서로의 손을 잡고\n같은 방향을 바라보기로 했습니다.\n앞으로의 모든 날들을\n함께 만들어 가겠습니다.', images: [], imageSettings: [], bgClass: 'pink-bg' },
        ]
      : template.id === 'narrative-magazine'
      ? [
          { question: '두 사람의 첫 만남은 어땠나요?', answer: '서로 다른 일상을 살던 두 사람이\n우연히 같은 자리에서 마주쳤습니다.\n\n특별할 것 없는 평범한 하루였지만,\n그날의 대화가 오래도록 마음에 남았어요.', images: [], imageSettings: [], bgClass: '' },
          { question: '함께한 시간 중 가장 기억에 남는 순간은?', answer: '비 오는 날 우산 하나로 걸었던 골목길,\n아무 말 없이도 편안했던 그 순간이요.\n\n"이 사람이면 괜찮겠다" 싶었어요.', images: [], imageSettings: [], bgClass: '' },
          { question: '결혼을 결심한 이유가 있다면?', answer: '거창한 이유는 없었어요.\n매일의 소소한 순간들이 쌓여\n자연스럽게 "평생 함께하고 싶다"는\n마음이 되었습니다.', images: [], imageSettings: [], bgClass: '' },
        ]
      : (template.id === 'narrative-our' || template.id === 'narrative-family')
      ? [
          { question: '상대방의 첫인상은 어땠나요?', answer: '처음 본 순간, 이 사람이다 싶었어요.\n말로 설명하기 어려운 느낌이었는데,\n대화를 나눌수록 확신이 들었습니다.\n서로의 눈을 바라보며 웃던\n그 순간을 잊을 수 없어요.', images: [], imageSettings: [], bgClass: 'pink-bg' },
          { question: '결혼을 결심하게 된 계기는?', answer: '함께 있을 때 가장 나다울 수 있었어요.\n아무리 힘든 일이 있어도\n이 사람 곁에 있으면 괜찮아지더라구요.\n평생 이 사람과 함께라면\n어떤 일이든 해낼 수 있을 것 같았습니다.', images: [], imageSettings: [], bgClass: 'white-bg' },
          { question: '앞으로의 결혼생활 계획은?', answer: '서로를 존중하고 배려하며 살고 싶어요.\n작은 일상에서도 감사함을 잊지 않고,\n함께 웃으며 나이 들어가고 싶습니다.\n무엇보다 서로의 꿈을 응원하는\n부부가 되고 싶어요.', images: [], imageSettings: [], bgClass: 'pink-bg' },
        ]
      : [
          { question: '', answer: '', images: [], imageSettings: [], bgClass: 'pink-bg' },
          { question: '', answer: '', images: [], imageSettings: [], bgClass: 'white-bg' },
          { question: '', answer: '', images: [], imageSettings: [], bgClass: 'pink-bg' },
        ],
    interviewIntro: '',
    guestbookQuestions: template.id === 'narrative-record'
      ? ['두 사람에게 축하 메시지를 남겨주세요', '결혼생활에서 가장 중요한 건?']
      : template.id === 'narrative-film'
      ? ['두 주인공에게 관람평을 남겨주세요', '결혼생활에서 가장 중요한 건?', '두 사람의 첫인상은 어땠나요?']
      : [
      '두 사람에게 해주고 싶은 말은?',
      '결혼생활에서 가장 중요한 건?',
      '두 사람의 첫인상은 어땠나요?',
    ],
    parentsGreeting: '',
    parentsSign: '',
  },

  // 갤러리
  gallery: { images: [], imageSettings: [] },

  // 미디어 (템플릿별 기본 커버 이미지 사용)
  media: { coverImage: template.defaultCoverImage || '', infoImage: '', bgm: '' },

  // 메타
  meta: { title: '', description: '', ogImage: '', ogImageSettings: { scale: 1, positionX: 0, positionY: 0 }, kakaoThumbnail: '', kakaoThumbnailSettings: { scale: 1, positionX: 0, positionY: 0 }, kakaoTitle: '', kakaoDescription: '' },

  // 테마
  templateId: template.id,
  primaryColor: template.colors.primary,
  secondaryColor: template.colors.secondary,
  accentColor: template.colors.accent,
  backgroundColor: template.colors.background,
  textColor: template.colors.text,
  fontStyle: template.id === 'narrative-magazine' ? 'modern'
    : template.id === 'narrative-film' ? 'roundgothic'
    : template.id === 'narrative-record' ? 'modern' : 'classic',
  displayFont: template.id === 'narrative-film' ? 'italianno'
    : template.id === 'narrative-record' ? 'montserrat'
    : template.id === 'narrative-magazine' ? 'montserrat' : undefined,
  colorTheme: template.id === 'narrative-magazine' ? 'modern-black'
    : template.id === 'narrative-film' ? 'film-dark'
    : template.id === 'narrative-record' ? 'record-coral' : 'classic-rose',

  // RSVP
  rsvpEnabled: true,
  rsvpDeadline: '',
  rsvpAllowGuestCount: true,
  rsvpMealOption: false,
  rsvpShuttleOption: false,
  rsvpAfterPartyOption: false,
  sharedRsvpEnabled: false,
  rsvpPhoneOption: false,
  rsvpSideDetail: false,
  rsvpSideDetailOptions: undefined,
  rsvpMessagePlaceholder: '',
  rsvpNotice: '',
  giftNotice: '참석이 어려우신 분들을 위해 기재했습니다.\n너그러운 마음으로 양해 부탁드립니다.',
  greetingTitle: 'THE BEGINNING',
  journeyTitle: 'OUR JOURNEY',

  // 고인 표시 스타일
  deceasedDisplayStyle: 'flower',

  // 섹션 공개 설정
  sectionVisibility: {
    coupleProfile: true,
    ourStory: true,
    parentsGreeting: true,
    interview: true,
    guidance: true,
    contacts: true,
    bankAccounts: true,
    guestbook: true,
    parentNames: true,
  },

  // 프로필 순서
  profileOrder: 'groom-first',

  // 디자인 설정
  design: {
    introAnimation: 'fade-in',
    coverTitle: template.id === 'narrative-magazine' ? 'WEDDING'
      : template.id === 'narrative-family' ? 'WEDDING INVITATION'
      : template.id === 'narrative-film' ? 'THE WEDDING'
      : template.id === 'narrative-record' ? 'WE ARE GETTING MARRIED' : 'OUR WEDDING',
    sectionDividers: template.id === 'narrative-record' ? {
      invitation: 'TRACK 01',
      ourStory: 'TRACK 03',
      aboutUs: 'TRACK 02',
      interview: 'TRACK 03',
      gallery: 'TRACK 04',
      information: 'INFORMATION',
      location: 'TRACK 05',
      rsvp: 'RSVP',
      thankYou: 'EPILOGUE',
      guestbook: 'GUESTBOOK',
    } : {
      invitation: 'INVITATION',
      ourStory: 'OUR STORY',
      aboutUs: 'ABOUT US',
      interview: 'INTERVIEW',
      gallery: 'GALLERY',
      information: 'INFORMATION',
      location: 'LOCATION',
      rsvp: 'RSVP',
      thankYou: 'THANK YOU',
      guestbook: 'GUESTBOOK',
    },
  },

  // 배경음악
  bgm: {
    enabled: false,
    url: '',
    autoplay: false,
    startPage: 'main',
  },

  // 행복한 시간을 위한 안내
  guidance: {
    enabled: true,
    title: '행복한 시간을 위한 안내',
    content: '',
    image: '',
    imageSettings: { scale: 1.0, positionX: 0, positionY: 0 },
  },

  // 인트로 애니메이션 설정
  intro: { ...getDefaultIntroSettings('cinematic'), introImage: template.defaultCoverImage || '' },

  // 풀하이트 디바이더 섹션
  fullHeightDividers: {
    enabled: false,
    items: [
      {
        id: 'divider-1',
        englishTitle: 'From Our Family to Yours',
        koreanText: '우리의 봄이, 누군가의 평생이 됩니다',
        image: '',
        imageSettings: { scale: 1.0, positionX: 0, positionY: 0, grayscale: 100, opacity: 100 },
      },
      {
        id: 'divider-2',
        englishTitle: 'Why We Chose Each Other for Life',
        koreanText: '서로의 부족한 점을 채워줄 수 있는\n사람을 만났습니다.',
        image: '',
        imageSettings: { scale: 1.0, positionX: 0, positionY: 0, grayscale: 100, opacity: 100 },
      },
      {
        id: 'divider-3',
        englishTitle: 'Our way to marriage',
        koreanText: '같은 시간, 같은 마음으로\n하나의 계절을 준비하고 있습니다.',
        image: '',
        imageSettings: { scale: 1.0, positionX: 0, positionY: 0, grayscale: 100, opacity: 100 },
      },
    ],
  },

  // 부모님 소개 섹션
  parentIntro: {
    groom: {
      enabled: true,
      parentNames: '',
      childOrder: '첫째',
      images: [],
      message: '',
    },
    bride: {
      enabled: true,
      parentNames: '',
      childOrder: '첫째',
      images: [],
      message: '',
    },
  },

  // 서로를 선택한 이유 섹션
  whyWeChose: {
    enabled: true,
    title: '우리가 서로를 선택한 이유',
    subtitle: '오래 보아도 좋은 사람, 서로 그렇게 되기까지',
    groom: {
      enabled: true,
      images: [],
      imageSettings: [],
      description: '',
      quote: '서로 아끼며 행복하게 살겠습니다.',
    },
    bride: {
      enabled: true,
      images: [],
      imageSettings: [],
      description: '',
      quote: '늘 처음처럼 행복하게 살겠습니다.',
    },
  },

  // 레거시
  ourStory: '',
  decision: '',
  invitation: '',
})

// 중첩 객체 업데이트 헬퍼 (배열 인덱스 지원)
const setNestedValue = (obj: Record<string, unknown>, path: string, value: unknown): Record<string, unknown> => {
  const keys = path.split('.')
  const result = { ...obj }
  let current: Record<string, unknown> = result

  for (let i = 0; i < keys.length - 1; i++) {
    const key = keys[i]
    const nextKey = keys[i + 1]
    const isNextKeyArrayIndex = /^\d+$/.test(nextKey)

    if (Array.isArray(current[key])) {
      // 배열인 경우 배열로 복사
      current[key] = [...(current[key] as unknown[])]
    } else if (current[key] && typeof current[key] === 'object') {
      // 객체인 경우 객체로 복사
      current[key] = { ...(current[key] as Record<string, unknown>) }
    } else if (isNextKeyArrayIndex) {
      // 다음 키가 숫자이고 현재 값이 없으면 배열 생성
      current[key] = []
    } else {
      // 그 외의 경우 객체 생성
      current[key] = {}
    }
    current = current[key] as Record<string, unknown>
  }

  current[keys[keys.length - 1]] = value
  return result
}

export const useEditorStore = create<EditorStore>((set, get) => ({
  invitation: null,
  template: null,
  isDirty: false,
  isSaving: false,
  isLoaded: false,
  activeSection: null,
  editorActiveTab: 'design',
  validationError: null,

  // D-Day 팝업 미리보기
  ddayPreviewOpen: false,

  // 위자드 모드 상태
  wizardMode: true,  // 기본값: 위자드 모드
  wizardStep: 1 as WizardStep,
  wizardVisitedSteps: [1] as WizardStep[],  // 첫 스텝은 방문한 것으로 시작
  wizardSavedSteps: [] as WizardStep[],  // 저장된 스텝 (저장 시 체크마크 표시)
  wizardPreviewMode: 'cover' as WizardPreviewMode,

  initInvitation: (template) =>
    set({
      invitation: createDefaultInvitation(template),
      template,
      isDirty: false,
      activeSection: null,
      // 위자드 상태 리셋
      wizardStep: 1 as WizardStep,
      wizardVisitedSteps: [1] as WizardStep[],
      wizardSavedSteps: [] as WizardStep[],
      wizardPreviewMode: 'cover' as WizardPreviewMode,
      validationError: null,
    }),

  setActiveSection: (section) => set({ activeSection: section }),
  setDdayPreviewOpen: (open) => set({ ddayPreviewOpen: open }),

  updateField: (field, value) =>
    set((state) => ({
      invitation: state.invitation
        ? { ...state.invitation, [field]: value }
        : null,
      isDirty: true,
    })),

  updateNestedField: (path, value) =>
    set((state) => {
      if (!state.invitation) return state
      return {
        invitation: setNestedValue(
          state.invitation as unknown as Record<string, unknown>,
          path,
          value
        ) as unknown as InvitationContent,
        isDirty: true,
      }
    }),

  updateMultipleFields: (fields) =>
    set((state) => {
      // 삭제된 예전 인트로 프리셋 id는 시네마틱으로 정규화 (기존 데이터 보호)
      const next = fields.intro
        ? { ...fields, intro: { ...fields.intro, presetId: resolvePresetId(fields.intro.presetId) } }
        : fields
      return {
        invitation: state.invitation
          ? { ...state.invitation, ...next }
          : null,
        isDirty: true,
      }
    }),

  applyAIStory: (story) =>
    set((state) => {
      if (!state.invitation) return state

      // 프로필 소개 업데이트
      const updatedGroom = {
        ...state.invitation.groom,
        profile: {
          ...state.invitation.groom.profile,
          intro: story.profileIntro,
        },
      }

      // 러브스토리 업데이트 (첫번째 스토리)
      const updatedStories = [...state.invitation.relationship.stories]
      if (updatedStories.length > 0) {
        updatedStories[0] = {
          ...updatedStories[0],
          desc: story.ourStory,
        }
      }

      // 인터뷰 업데이트 (결혼 결심)
      const updatedInterviews = [...state.invitation.content.interviews]
      if (updatedInterviews.length > 0) {
        updatedInterviews[0] = {
          ...updatedInterviews[0],
          question: '결혼을 결심하게 된 계기는?',
          answer: story.decision,
        }
      }

      return {
        invitation: {
          ...state.invitation,
          groom: updatedGroom,
          relationship: {
            ...state.invitation.relationship,
            stories: updatedStories,
          },
          content: {
            ...state.invitation.content,
            interviews: updatedInterviews,
            thankYou: {
              ...state.invitation.content.thankYou,
              message: story.thankYou,
            },
          },
        },
        isDirty: true,
      }
    }),

  applyFamilyAIStory: (story, applyInterview) =>
    set((state) => {
      if (!state.invitation) return state

      // whyWeChose 업데이트 - 기본값 제공
      const updatedWhyWeChose: WhyWeChose = {
        enabled: true,
        title: state.invitation.whyWeChose?.title || '우리가 서로를 선택한 이유',
        subtitle: state.invitation.whyWeChose?.subtitle || '오래 보아도 좋은 사람, 서로 그렇게 되기까지',
        groom: {
          enabled: true,
          images: state.invitation.whyWeChose?.groom?.images || [],
          imageSettings: state.invitation.whyWeChose?.groom?.imageSettings,
          description: story.groomDescription,
          quote: story.groomQuote,
        },
        bride: {
          enabled: true,
          images: state.invitation.whyWeChose?.bride?.images || [],
          imageSettings: state.invitation.whyWeChose?.bride?.imageSettings,
          description: story.brideDescription,
          quote: story.brideQuote,
        },
      }

      // 인터뷰도 함께 적용할 경우 (소개, 스토리, 인터뷰, 감사인사 순서)
      let updatedInterviews = state.invitation.content.interviews
      let updatedThankYou = state.invitation.content.thankYou
      let updatedGroom = state.invitation.groom
      let updatedStories = state.invitation.relationship.stories

      if (applyInterview) {
        // 프로필 소개 업데이트
        updatedGroom = {
          ...state.invitation.groom,
          profile: {
            ...state.invitation.groom.profile,
            intro: applyInterview.profileIntro,
          },
        }

        // 러브스토리 업데이트
        updatedStories = [...state.invitation.relationship.stories]
        if (updatedStories.length > 0) {
          updatedStories[0] = {
            ...updatedStories[0],
            desc: applyInterview.ourStory,
          }
        }

        // 인터뷰 업데이트
        updatedInterviews = [
          {
            ...state.invitation.content.interviews[0],
            question: '결혼을 결심하게 된 계기는?',
            answer: applyInterview.decision,
          },
        ]

        // 감사인사 업데이트
        updatedThankYou = {
          ...state.invitation.content.thankYou,
          message: applyInterview.thankYou,
        }
      }

      return {
        invitation: {
          ...state.invitation,
          groom: updatedGroom,
          whyWeChose: updatedWhyWeChose,
          relationship: {
            ...state.invitation.relationship,
            stories: updatedStories,
          },
          content: {
            ...state.invitation.content,
            interviews: updatedInterviews,
            thankYou: updatedThankYou,
          },
        },
        isDirty: true,
      }
    }),

  setTemplate: (template) =>
    set((state) => ({
      template,
      invitation: state.invitation
        ? {
            ...state.invitation,
            templateId: template.id,
            primaryColor: template.colors.primary,
            secondaryColor: template.colors.secondary,
            accentColor: template.colors.accent,
            backgroundColor: template.colors.background,
            textColor: template.colors.text,
          }
        : null,
      isDirty: true,
    })),

  setSaving: (saving) => set({ isSaving: saving }),

  setLoaded: (loaded) => set({ isLoaded: loaded }),

  resetDirty: () => set({ isDirty: false }),

  addStory: () =>
    set((state) => {
      if (!state.invitation) return state
      return {
        invitation: {
          ...state.invitation,
          relationship: {
            ...state.invitation.relationship,
            stories: [
              ...state.invitation.relationship.stories,
              { date: '', title: '', desc: '', images: [], imageSettings: [] },
            ],
          },
        },
        isDirty: true,
      }
    }),

  removeStory: (index) =>
    set((state) => {
      if (!state.invitation) return state
      return {
        invitation: {
          ...state.invitation,
          relationship: {
            ...state.invitation.relationship,
            stories: state.invitation.relationship.stories.filter((_, i) => i !== index),
          },
        },
        isDirty: true,
      }
    }),

  addInterview: () =>
    set((state) => {
      if (!state.invitation) return state
      return {
        invitation: {
          ...state.invitation,
          content: {
            ...state.invitation.content,
            interviews: [
              ...state.invitation.content.interviews,
              { question: '', answer: '', images: [], imageSettings: [], bgClass: 'white-bg' },
            ],
          },
        },
        isDirty: true,
      }
    }),

  removeInterview: (index) =>
    set((state) => {
      if (!state.invitation) return state
      return {
        invitation: {
          ...state.invitation,
          content: {
            ...state.invitation.content,
            interviews: state.invitation.content.interviews.filter((_, i) => i !== index),
          },
        },
        isDirty: true,
      }
    }),

  toggleSectionVisibility: (section) =>
    set((state) => {
      if (!state.invitation) return state
      return {
        invitation: {
          ...state.invitation,
          sectionVisibility: {
            ...state.invitation.sectionVisibility,
            [section]: !state.invitation.sectionVisibility[section],
          },
        },
        isDirty: true,
      }
    }),

  updateIntroPreset: (presetId) =>
    set((state) => {
      if (!state.invitation) return state
      const newIntro = mergeIntroSettings(state.invitation.intro, presetId)
      return {
        invitation: {
          ...state.invitation,
          intro: newIntro,
        },
        isDirty: true,
      }
    }),

  updateIntroField: (field, value) =>
    set((state) => {
      if (!state.invitation) return state
      return {
        invitation: {
          ...state.invitation,
          intro: {
            ...state.invitation.intro,
            [field]: value,
          },
        },
        isDirty: true,
      }
    }),

  updateIntroStyleOption: (styleId, key, value) =>
    set((state) => {
      if (!state.invitation) return state
      const intro = state.invitation.intro
      const styleOptions = { ...(intro.styleOptions || {}), [styleId]: { ...(intro.styleOptions?.[styleId] || {}), [key]: value } }
      return { invitation: { ...state.invitation, intro: { ...intro, styleOptions } }, isDirty: true }
    }),

  resetIntroStyleOptions: (styleId) =>
    set((state) => {
      if (!state.invitation) return state
      const intro = state.invitation.intro
      const styleOptions = { ...(intro.styleOptions || {}) }
      delete styleOptions[styleId]
      return { invitation: { ...state.invitation, intro: { ...intro, styleOptions } }, isDirty: true }
    }),

  setEditorActiveTab: (tab) => set({ editorActiveTab: tab }),
  setValidationError: (error) => set({ validationError: error }),

  // 위자드 모드 액션
  setWizardMode: (mode) => set({ wizardMode: mode }),
  setWizardStep: (step) => {
    const { wizardVisitedSteps } = get()
    // Step에 따른 미리보기 모드 자동 설정
    const previewModeMap: Record<WizardStep, WizardPreviewMode> = {
      1: 'cover',
      2: 'cover',
      3: 'content',
      4: 'menu',
      5: 'full',
    }
    // 방문 기록 추가
    const newVisited = wizardVisitedSteps.includes(step)
      ? wizardVisitedSteps
      : [...wizardVisitedSteps, step]
    set({ wizardStep: step, wizardPreviewMode: previewModeMap[step], wizardVisitedSteps: newVisited })
  },
  setWizardPreviewMode: (mode) => set({ wizardPreviewMode: mode }),

  // 저장 시 현재까지 방문한 스텝을 저장됨으로 표시
  markStepsSaved: () => {
    const { wizardVisitedSteps } = get()
    set({ wizardSavedSteps: [...wizardVisitedSteps] })
  },

  // 자유롭게 이동 가능 (검증 없이, 발행 시에만 검증)
  nextWizardStep: () => {
    const { wizardStep, wizardVisitedSteps } = get()
    if (wizardStep < 5) {
      const nextStep = (wizardStep + 1) as WizardStep
      const previewModeMap: Record<WizardStep, WizardPreviewMode> = {
        1: 'cover',
        2: 'cover',
        3: 'content',
        4: 'menu',
        5: 'full',
      }
      const newVisited = wizardVisitedSteps.includes(nextStep)
        ? wizardVisitedSteps
        : [...wizardVisitedSteps, nextStep]
      set({ wizardStep: nextStep, wizardPreviewMode: previewModeMap[nextStep], wizardVisitedSteps: newVisited, validationError: null })
    }
  },

  prevWizardStep: () => {
    const { wizardStep } = get()
    if (wizardStep > 1) {
      const prevStep = (wizardStep - 1) as WizardStep
      const previewModeMap: Record<WizardStep, WizardPreviewMode> = {
        1: 'cover',
        2: 'cover',
        3: 'content',
        4: 'menu',
        5: 'full',
      }
      set({ wizardStep: prevStep, wizardPreviewMode: previewModeMap[prevStep], validationError: null })
    }
  },

  validateWizardStep: (step) => {
    const { invitation } = get()
    const errors: string[] = []

    if (!invitation) {
      return { valid: false, errors: ['청첩장 데이터가 없습니다.'] }
    }

    switch (step) {
      case 1:
        // 기본 정보 필수 검증 (기존 Step 2)
        if (!invitation.groom.name?.trim()) errors.push('신랑 이름을 입력해주세요.')
        if (!invitation.bride.name?.trim()) errors.push('신부 이름을 입력해주세요.')
        // 날짜·장소 필수 검증은 표시 옵션이 켜진 경우에만 (노웨딩: 끄면 입력 없이 진행 가능)
        if (invitation.wedding.showDate !== false && !invitation.wedding.date) errors.push('결혼 날짜를 선택해주세요.')
        if (invitation.wedding.showVenue !== false) {
          if (!invitation.wedding.venue.name?.trim()) errors.push('예식장 이름을 입력해주세요.')
          if (!invitation.wedding.venue.address?.trim()) errors.push('예식장 주소를 입력해주세요.')
        }
        break
      case 2:
        // 인트로 - 카카오 썸네일 필수 (기존 Step 3)
        if (!invitation.meta.kakaoThumbnail?.trim()) errors.push('카카오톡 공유 썸네일을 업로드해주세요.')
        break
      case 3:
      case 4:
        // 선택 항목이므로 통과 (기존 Step 4, 5)
        break
      case 5:
        // 발행 - 나중에 slug 검증 추가 (기존 Step 6)
        break
    }

    return { valid: errors.length === 0, errors }
  },
}))
