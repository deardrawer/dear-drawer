'use client'

import { useState, useRef, useEffect, useCallback, forwardRef, useImperativeHandle, useDeferredValue, useMemo } from 'react'
import dynamic from 'next/dynamic'

// 로맨틱 폰트 크기 조정 스타일
const romanticFontStyles = `
  .font-romantic .text-\\[11px\\] { font-size: 12px !important; }
  .font-romantic .text-\\[13px\\] { font-size: 14px !important; }
  .font-romantic .text-xs { font-size: 13px !important; }
  .font-romantic .text-sm { font-size: 15px !important; }
`
import { useEditorStore, InvitationContent, PreviewSectionId } from '@/store/editorStore'
import FloatingButton from './FloatingButton'
import DdayPopupOverlay from '@/components/dday/DdayPopupOverlay'
import { resolveKoreanFontFamily } from '@/app/editor/the-simple/fontOptions'
import '@/components/dday/dday-popup.css'

const InvitationClientRecord = dynamic(() => import('@/app/i/[slug]/InvitationClientRecord'), { ssr: false })
const InvitationClient = dynamic(() => import('@/app/i/[slug]/InvitationClient'), { ssr: false })
const InvitationClientFamily = dynamic(() => import('@/app/i/[slug]/InvitationClientFamily'), { ssr: false })
const InvitationClientFilm = dynamic(() => import('@/app/i/[slug]/InvitationClientFilm'), { ssr: false })
const InvitationClientMagazine = dynamic(() => import('@/app/i/[slug]/InvitationClientMagazine'), { ssr: false })
const InvitationClientClassic = dynamic(() => import('@/app/i/[slug]/InvitationClientClassic'), { ssr: false })

type ColorTheme = 'classic-rose' | 'modern-black' | 'romantic-blush' | 'nature-green' | 'luxury-navy' | 'sunset-coral' | 'custom' | 'film-dark' | 'film-light' | 'record-coral' | 'record-rose' | 'record-peach' | 'record-bw' | 'record-lilac' | 'record-mint'
interface ColorConfig { primary: string; secondary: string; accent: string; background: string; sectionBg: string; cardBg: string; divider: string; text: string; gray: string; highlight?: string; cardText?: string; cardGray?: string }

const colorThemes: Record<ColorTheme, ColorConfig> = {
  'classic-rose': { primary: '#C41050', secondary: '#B8956A', accent: '#B8956A', background: '#FFF8F5', sectionBg: '#FFE8E8', cardBg: '#FFFFFF', divider: '#d4b896', text: '#3d3d3d', gray: '#555555' },
  'modern-black': { primary: '#111111', secondary: '#555555', accent: '#111111', background: '#FFFFFF', sectionBg: '#F1F3F5', cardBg: '#FFFFFF', divider: '#CCCCCC', text: '#3d3d3d', gray: '#555555', highlight: '#888888' },
  'romantic-blush': { primary: '#A67A7A', secondary: '#8a7068', accent: '#8a7068', background: '#FDF8F6', sectionBg: '#F8EFEC', cardBg: '#FFFFFF', divider: '#D4C4BC', text: '#3d3d3d', gray: '#555555' },
  'nature-green': { primary: '#3A5A3A', secondary: '#6A7A62', accent: '#5A7A52', background: '#F5F7F4', sectionBg: '#EBF0E8', cardBg: '#FFFFFF', divider: '#A8B5A0', text: '#3d3d3d', gray: '#555555', highlight: '#5A8A52' },
  'luxury-navy': { primary: '#0f2035', secondary: '#8A6A3A', accent: '#8A6A3A', background: '#F8F9FA', sectionBg: '#E8ECF0', cardBg: '#FFFFFF', divider: '#C9A96E', text: '#3d3d3d', gray: '#555555', highlight: '#8A6A3A' },
  'sunset-coral': { primary: '#B85040', secondary: '#B88060', accent: '#B8683A', background: '#FFFAF7', sectionBg: '#FFEEE5', cardBg: '#FFFFFF', divider: '#E8A87C', text: '#3d3d3d', gray: '#555555' },
  'custom': { primary: '#C41050', secondary: '#C41050', accent: '#C41050', background: '#FFFFFF', sectionBg: '#D5D8DC', cardBg: '#FFFFFF', divider: '#E0E0E0', text: '#3d3d3d', gray: '#555555' },
  'film-dark': { primary: '#E8E4DF', secondary: '#2C2C2E', accent: '#D4838F', background: '#111111', sectionBg: '#111111', cardBg: '#FFFFFF', divider: '#2A2A2A', text: '#E8E4DF', gray: '#8E8E93', cardText: '#2A2A2A', cardGray: '#888888' },
  'film-light': { primary: '#1A1A1A', secondary: '#F5F5F5', accent: '#B8977E', background: '#FFFFFF', sectionBg: '#F8F6F3', cardBg: '#FFFFFF', divider: '#E5E0DA', text: '#1A1A1A', gray: '#999999' },
  'record-coral': { primary: '#E89B8F', secondary: '#F5F1ED', accent: '#D4766A', background: '#FAF7F4', sectionBg: '#F5F1ED', cardBg: '#FFFFFF', divider: '#E8DDD5', text: '#3D3D3D', gray: '#888888' },
  'record-rose': { primary: '#E07088', secondary: '#FFF0F3', accent: '#D45C78', background: '#FFF5F7', sectionBg: '#FFF0F3', cardBg: '#FFFFFF', divider: '#F5C8D5', text: '#3D3D3D', gray: '#888888' },
  'record-peach': { primary: '#E8885A', secondary: '#FFF2EA', accent: '#DD7548', background: '#FFF7F0', sectionBg: '#FFF2EA', cardBg: '#FFFFFF', divider: '#F5D5C0', text: '#3D3D3D', gray: '#888888' },
  'record-bw': { primary: '#1A1A1A', secondary: '#F5F5F5', accent: '#333333', background: '#FFFFFF', sectionBg: '#F7F7F7', cardBg: '#FFFFFF', divider: '#E0E0E0', text: '#1A1A1A', gray: '#999999' },
  'record-lilac': { primary: '#BDB0D0', secondary: '#F3F0F7', accent: '#A89BBF', background: '#FAF8FC', sectionBg: '#F3F0F7', cardBg: '#FFFFFF', divider: '#D8D2E2', text: '#3D3D3D', gray: '#888888' },
  'record-mint': { primary: '#9CAF88', secondary: '#F0F3EC', accent: '#8A9D78', background: '#F8FAF5', sectionBg: '#F0F3EC', cardBg: '#FFFFFF', divider: '#CDD8C2', text: '#3D3D3D', gray: '#888888' },
}

// Accent color → light tint utility (blend with white)
function getAccentTint(hex: string, whiteMix: number): string {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  const tr = Math.round(r + (255 - r) * whiteMix)
  const tg = Math.round(g + (255 - g) * whiteMix)
  const tb = Math.round(b + (255 - b) * whiteMix)
  return `#${tr.toString(16).padStart(2, '0')}${tg.toString(16).padStart(2, '0')}${tb.toString(16).padStart(2, '0')}`
}

type FontStyle = 'classic' | 'modern' | 'romantic' | 'contemporary' | 'luxury' | 'gulim' | 'adulthand' | 'neathand' | 'roundhand' | 'roundgothic' | 'suit' | 'myungjo' | 'dandi'
interface FontConfig { display: string; displayKr: string; body: string }

const fontStyles: Record<FontStyle, FontConfig> = {
  classic: { display: "'Cinzel', serif", displayKr: "'Ridibatang', serif", body: "'Ridibatang', serif" },
  modern: { display: "'Montserrat', sans-serif", displayKr: "'Pretendard', sans-serif", body: "'Pretendard', sans-serif" },
  romantic: { display: "'Montserrat', sans-serif", displayKr: "'Okticon', serif", body: "'Okticon', serif" },
  contemporary: { display: "'Cinzel', serif", displayKr: "'JeonnamEducationBarun', sans-serif", body: "'JeonnamEducationBarun', sans-serif" },
  luxury: { display: "'EB Garamond', serif", displayKr: "'ELandChoice', serif", body: "'ELandChoice', serif" },
  gulim: { display: "'EB Garamond', serif", displayKr: "'JoseonGulim', serif", body: "'JoseonGulim', serif" },
  adulthand: { display: "'Montserrat', sans-serif", displayKr: "'GangwonEducationModuche', sans-serif", body: "'GangwonEducationModuche', sans-serif" },
  neathand: { display: "'Montserrat', sans-serif", displayKr: "'OmuDaye', sans-serif", body: "'OmuDaye', sans-serif" },
  roundhand: { display: "'Montserrat', sans-serif", displayKr: "'OngleipKonkon', sans-serif", body: "'OngleipKonkon', sans-serif" },
  roundgothic: { display: "'Montserrat', sans-serif", displayKr: "'NanumSquareRound', sans-serif", body: "'NanumSquareRound', sans-serif" },
  suit: { display: "'Montserrat', sans-serif", displayKr: "'Suit', sans-serif", body: "'Suit', sans-serif" },
  myungjo: { display: "'Montserrat', sans-serif", displayKr: "'ChosunIlboMyungjo', serif", body: "'ChosunIlboMyungjo', serif" },
  dandi: { display: "'Montserrat', sans-serif", displayKr: "'BusanDandiMyeongjo', serif", body: "'BusanDandiMyeongjo', serif" },
}

// Record Preview Wrapper - Zustand data → InvitationClientRecord props
function RecordPreviewWrapper({ invitation, skipIntro }: { invitation: InvitationContent; skipIntro: boolean }) {
  const content = useMemo(() => ({
    templateId: 'record',
    colorTheme: invitation.colorTheme || 'record-coral',
    fontStyle: invitation.fontStyle || 'modern',
    customAccentColor: invitation.customAccentColor,
    customBgColor: (invitation as any).customBgColor,
    customBaseColor: (invitation as any).customBaseColor,
    groom: invitation.groom,
    bride: invitation.bride,
    wedding: invitation.wedding,
    relationship: invitation.relationship,
    content: invitation.content,
    gallery: invitation.gallery,
    media: invitation.media,
    design: invitation.design,
    bgm: invitation.bgm,
    rsvpEnabled: invitation.rsvpEnabled,
    rsvpDeadline: invitation.rsvpDeadline,
    rsvpAllowGuestCount: invitation.rsvpAllowGuestCount,
    rsvpMealOption: invitation.rsvpMealOption,
    rsvpShuttleOption: invitation.rsvpShuttleOption,
    rsvpAfterPartyOption: invitation.rsvpAfterPartyOption,
    rsvpOptionTitles: invitation.rsvpOptionTitles,
    rsvpPhoneOption: invitation.rsvpPhoneOption,
    rsvpSideDetail: invitation.rsvpSideDetail,
    rsvpSideDetailOptions: invitation.rsvpSideDetailOptions,
    rsvpMessagePlaceholder: invitation.rsvpMessagePlaceholder,
    rsvpNotice: invitation.rsvpNotice,
    giftNotice: invitation.giftNotice,
    greetingTitle: invitation.greetingTitle,
    journeyTitle: invitation.journeyTitle,
    sectionVisibility: invitation.sectionVisibility,
    guidance: invitation.guidance,
    deceasedDisplayStyle: invitation.deceasedDisplayStyle,
    meta: invitation.meta,
    youtube: (invitation as any).youtube,
    navStyle: invitation.navStyle,
    profileFrameShape: (invitation as any).profileFrameShape,
    magazineSectionOrder: invitation.magazineSectionOrder,
    magazineSectionBgMap: invitation.magazineSectionBgMap,
    magazineBoxContrastMap: (invitation as any).magazineBoxContrastMap,
    accentTextColor: invitation.accentTextColor,
    bodyTextColor: invitation.bodyTextColor,
    bodyFontScale: (invitation as any).bodyFontScale,
    titleFontScale: (invitation as any).titleFontScale,
    infoFontScale: (invitation as any).infoFontScale,
    cardColor: (invitation as any).cardColor,
    cardBodyColor: (invitation as any).cardBodyColor,
    cardAccentColor: (invitation as any).cardAccentColor,
    coverTextColor: (invitation as any).coverTextColor,
    coverBgColor: (invitation as any).coverBgColor,
    highlightColor: invitation.highlightColor,
    displayFont: (invitation as any).displayFont,
    styleOverrides: (invitation as any).styleOverrides,
    recordIntroStyle: (invitation as any).recordIntroStyle,
    recordDaysLabel: (invitation as any).recordDaysLabel,
    recordDaysStart: (invitation as any).recordDaysStart,
    recordDaysTitle: (invitation as any).recordDaysTitle,
    recordDaysImage: (invitation as any).recordDaysImage,
    recordDaysImageSettings: (invitation as any).recordDaysImageSettings,
    recordDaysTone: (invitation as any).recordDaysTone,
    recordDaysSong: (invitation as any).recordDaysSong,
    recordDaysArtist: (invitation as any).recordDaysArtist,
    recordDaysMessage: (invitation as any).recordDaysMessage,
    recordDaysBg: (invitation as any).recordDaysBg,
    recordDaysInk: (invitation as any).recordDaysInk,
    recordLpImage: (invitation as any).recordLpImage,
    recordLpImageSettings: (invitation as any).recordLpImageSettings,
    recordDiscImage: (invitation as any).recordDiscImage,
    recordDiscImageSettings: (invitation as any).recordDiscImageSettings,
    ddayPopup: invitation.ddayPopup,
  }), [invitation])

  const invitationData = useMemo(() => ({
    id: 'preview',
    groom_name: invitation.groom.name,
    bride_name: invitation.bride.name,
    wedding_date: invitation.wedding.date,
    wedding_time: invitation.wedding.timeDisplay,
    venue_name: invitation.wedding.venue.name,
    venue_address: invitation.wedding.venue.address,
    greeting_message: invitation.content.greeting,
    content: JSON.stringify(content),
    is_paid: 1,
    is_published: 0,
  }), [invitation, content])

  return (
    <InvitationClientRecord
      invitation={invitationData as any}
      content={content as any}
      isPaid={true}
      isPreview={true}
      skipIntro={skipIntro}
    />
  )
}

// Generic Preview Wrapper - Zustand data → InvitationClient props (OUR, Family, Film, Magazine)
function InvitationPreviewWrapper({ invitation, skipIntro, onIntroScreenChange }: { invitation: InvitationContent; skipIntro: boolean; onIntroScreenChange?: (screen: 'cover' | 'invitation') => void }) {
  const content = useMemo(() => ({
    templateId: invitation.templateId,
    colorTheme: invitation.colorTheme || 'classic-rose',
    fontStyle: invitation.fontStyle || 'modern',
    customAccentColor: invitation.customAccentColor,
    groom: invitation.groom,
    bride: invitation.bride,
    wedding: invitation.wedding,
    relationship: invitation.relationship,
    content: invitation.content,
    gallery: invitation.gallery,
    media: invitation.media,
    design: invitation.design,
    bgm: invitation.bgm,
    rsvpEnabled: invitation.rsvpEnabled,
    rsvpDeadline: invitation.rsvpDeadline,
    rsvpAllowGuestCount: invitation.rsvpAllowGuestCount,
    rsvpMealOption: invitation.rsvpMealOption,
    rsvpShuttleOption: invitation.rsvpShuttleOption,
    rsvpAfterPartyOption: invitation.rsvpAfterPartyOption,
    rsvpOptionTitles: invitation.rsvpOptionTitles,
    rsvpPhoneOption: invitation.rsvpPhoneOption,
    rsvpSideDetail: invitation.rsvpSideDetail,
    rsvpSideDetailOptions: invitation.rsvpSideDetailOptions,
    rsvpMessagePlaceholder: invitation.rsvpMessagePlaceholder,
    rsvpNotice: invitation.rsvpNotice,
    giftNotice: invitation.giftNotice,
    greetingTitle: invitation.greetingTitle,
    journeyTitle: invitation.journeyTitle,
    sectionVisibility: invitation.sectionVisibility,
    guidance: invitation.guidance,
    deceasedDisplayStyle: invitation.deceasedDisplayStyle,
    meta: invitation.meta,
    accentTextColor: invitation.accentTextColor,
    bodyTextColor: invitation.bodyTextColor,
    bodyFontScale: (invitation as any).bodyFontScale,
    titleFontScale: (invitation as any).titleFontScale,
    infoFontScale: (invitation as any).infoFontScale,
    cardColor: (invitation as any).cardColor,
    cardBodyColor: (invitation as any).cardBodyColor,
    cardAccentColor: (invitation as any).cardAccentColor,
    coverTextColor: (invitation as any).coverTextColor,
    coverBgColor: (invitation as any).coverBgColor,
    highlightColor: invitation.highlightColor,
    profileOrder: (invitation as any).profileOrder,
    profileFrameShape: (invitation as any).profileFrameShape,
    profileTextStyle: (invitation as any).profileTextStyle,
    interviewTextStyle: (invitation as any).interviewTextStyle,
    intro: (invitation as any).intro,
    youtube: (invitation as any).youtube,
    magazineIntroStyle: (invitation as any).magazineIntroStyle,
    filmIntroStyle: (invitation as any).filmIntroStyle,
    filmFrameId: (invitation as any).filmFrameId,
    filmFrameTexture: (invitation as any).filmFrameTexture,
    filmCastStyle: (invitation as any).filmCastStyle,
    filmFrameColorMode: (invitation as any).filmFrameColorMode,
    filmFrameColor: (invitation as any).filmFrameColor,
    filmFrameTextColor: (invitation as any).filmFrameTextColor,
    filmFrameBgColor: (invitation as any).filmFrameBgColor,
    filmFrameLabel: (invitation as any).filmFrameLabel,
    filmFrameTitle: (invitation as any).filmFrameTitle,
    filmFrameImage2: (invitation as any).filmFrameImage2,
    filmFrameImage2Settings: (invitation as any).filmFrameImage2Settings,
    filmFrameFontEn: (invitation as any).filmFrameFontEn,
    filmFrameFontKo: (invitation as any).filmFrameFontKo,
    filmBoothImages: (invitation as any).filmBoothImages,
    filmBoothImageSettings: (invitation as any).filmBoothImageSettings,
    filmBoothBgColor: (invitation as any).filmBoothBgColor,
    filmBoothLabel: (invitation as any).filmBoothLabel,
    filmBoothTitle: (invitation as any).filmBoothTitle,
    filmBoothLead: (invitation as any).filmBoothLead,
    filmBoothTone: (invitation as any).filmBoothTone,
    filmBoothGroomEn: (invitation as any).filmBoothGroomEn,
    filmBoothBrideEn: (invitation as any).filmBoothBrideEn,
    filmDotsImage: (invitation as any).filmDotsImage,
    filmDotsImageSettings: (invitation as any).filmDotsImageSettings,
    filmDotsNamePos: (invitation as any).filmDotsNamePos,
    filmDotsCaption: (invitation as any).filmDotsCaption,
    filmDotsGroomEn: (invitation as any).filmDotsGroomEn,
    filmDotsBrideEn: (invitation as any).filmDotsBrideEn,
    filmDotsDeco: (invitation as any).filmDotsDeco,
    filmDaysStart: (invitation as any).filmDaysStart,
    filmDaysImage: (invitation as any).filmDaysImage,
    filmDaysImageSettings: (invitation as any).filmDaysImageSettings,
    filmDaysTitle: (invitation as any).filmDaysTitle,
    filmDaysMessage: (invitation as any).filmDaysMessage,
    filmDaysBg: (invitation as any).filmDaysBg,
    filmDaysInk: (invitation as any).filmDaysInk,
    filmOttGenre: (invitation as any).filmOttGenre,
    filmTicketSeat: (invitation as any).filmTicketSeat,
    fullHeightDividers: (invitation as any).fullHeightDividers,
    parentIntro: (invitation as any).parentIntro,
    whyWeChose: (invitation as any).whyWeChose,
    parentIntroTextStyle: (invitation as any).parentIntroTextStyle,
    whyWeChoseTextStyle: (invitation as any).whyWeChoseTextStyle,
    navStyle: invitation.navStyle,
    magazineSectionOrder: invitation.magazineSectionOrder,
    magazineSectionBgMap: invitation.magazineSectionBgMap,
    customBgColor: (invitation as any).customBgColor,
    customBaseColor: (invitation as any).customBaseColor,
    customSectionBgColor: (invitation as any).customSectionBgColor,
    customDividerColor: (invitation as any).customDividerColor,
    bgTexture: (invitation as any).bgTexture,
    bgTextureStrength: (invitation as any).bgTextureStrength,
    sectionTextColor: (invitation as any).sectionTextColor,
    sectionAccentColor: (invitation as any).sectionAccentColor,
    magazineBoxContrastMap: (invitation as any).magazineBoxContrastMap,
    buttonBgColor: (invitation as any).buttonBgColor,
    buttonTextColor: (invitation as any).buttonTextColor,
    displayFont: (invitation as any).displayFont,
    styleOverrides: (invitation as any).styleOverrides,
    editorsNoteImage: (invitation as any).editorsNoteImage,
    editorsNoteImageSettings: (invitation as any).editorsNoteImageSettings,
    editorsNoteImageRatio: (invitation as any).editorsNoteImageRatio,
    interviewDisplay: (invitation as any).interviewDisplay,
    mapButtons: (invitation as any).mapButtons,
    magazineSectionTitles: (invitation as any).magazineSectionTitles,
    ddayPopup: invitation.ddayPopup,
    galleryDisplayStyle: invitation.galleryDisplayStyle,
    galleryCustomAspect: invitation.galleryCustomAspect,
    galleryRowPattern: invitation.galleryRowPattern,
    galleryShowMoreRow: invitation.galleryShowMoreRow,
    galleryLightboxVariant: invitation.galleryLightboxVariant,
    galleryLightboxEnabled: invitation.galleryLightboxEnabled,
  }), [invitation])

  const invitationData = useMemo(() => ({
    id: 'preview',
    groom_name: invitation.groom.name,
    bride_name: invitation.bride.name,
    wedding_date: invitation.wedding.date,
    wedding_time: invitation.wedding.timeDisplay,
    venue_name: invitation.wedding.venue.name,
    venue_address: invitation.wedding.venue.address,
    greeting_message: invitation.content.greeting,
    content: JSON.stringify(content),
    is_paid: 1,
    is_published: 0,
  }), [invitation, content])

  const ClientComponent = useMemo(() => {
    switch (invitation.templateId) {
      case 'narrative-family': return InvitationClientFamily
      case 'narrative-film': return InvitationClientFilm
      case 'narrative-magazine': return InvitationClientMagazine
      case 'narrative-classic': return InvitationClientClassic
      default: return InvitationClient
    }
  }, [invitation.templateId])

  return (
    <ClientComponent
      invitation={invitationData as any}
      content={content as any}
      isPaid={true}
      isPreview={true}
      skipIntro={skipIntro}
      onIntroScreenChange={onIntroScreenChange}
    />
  )
}

type PageType = 'intro' | 'main'

export interface PreviewHandle {
  scrollToTop: () => void
}

const Preview = forwardRef<PreviewHandle, object>(function Preview(_, ref) {
  const { invitation: rawInvitation, template, activeSection, wizardStep, ddayPreviewOpen, setDdayPreviewOpen } = useEditorStore()
  // useDeferredValue: 타이핑 시 입력이 먼저 처리되고 Preview 리렌더링은 낮은 우선순위로 지연
  const invitation = useDeferredValue(rawInvitation)
  const [currentPage, setCurrentPage] = useState<PageType>('intro')
  const [introScreen, setIntroScreen] = useState<'cover' | 'invitation'>('cover')
  // 인트로 다시 보기: 미리보기를 처음부터 다시 그린다
  const [replayKey, setReplayKey] = useState(0)
  const previewContentRef = useRef<HTMLDivElement>(null)

  // 탭 전환 안정화를 위한 refs
  const userTabClickRef = useRef(false) // 사용자가 직접 탭을 클릭했는지 추적
  const userTabClickTimeoutRef = useRef<NodeJS.Timeout | null>(null) // 클릭 후 잠금 해제 타이머
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null) // 스크롤 타이머 정리용
  const lastPageRef = useRef<PageType>('intro') // 최신 페이지 상태 추적 (closure 문제 해결)

  // 페이지 변경 시 ref도 업데이트
  useEffect(() => {
    lastPageRef.current = currentPage
  }, [currentPage])

  // 외부에서 호출 가능한 메서드 노출
  useImperativeHandle(ref, () => ({
    scrollToTop: () => {
      setCurrentPage('intro')
      // 스크롤 타이머 정리
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current)
      }
      scrollTimeoutRef.current = setTimeout(() => {
        previewContentRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
      }, 100)
    }
  }))

  // 사용자 탭 클릭 핸들러 (스크롤 이동 없이 탭만 전환)
  const handleTabClick = useCallback((page: PageType) => {
    // 이미 같은 페이지면 무시
    if (lastPageRef.current === page) return

    // 사용자 클릭 플래그 설정 (시스템 자동 전환 방지)
    userTabClickRef.current = true

    // 이전 타이머 정리
    if (userTabClickTimeoutRef.current) {
      clearTimeout(userTabClickTimeoutRef.current)
    }

    // 페이지 전환 (스크롤 없음)
    setCurrentPage(page)
    // 인트로 탭으로 돌아올 때 introScreen 리셋
    if (page === 'intro') setIntroScreen('cover')

    // 500ms 후 플래그 해제 (연속 클릭 보호)
    userTabClickTimeoutRef.current = setTimeout(() => {
      userTabClickRef.current = false
    }, 500)
  }, [])

  // 위자드 스텝에 따른 미리보기 페이지 매핑 (5단계 위자드)
  // 디자인(01)은 매핑에서 제외 → 클릭해도 인트로/메인 강제 이동 없이 현재 보던 화면 유지
  const wizardStepToPage: Record<number, PageType> = {
    // 1(디자인): 강제 전환 없음 (현재 페이지 유지)
    2: 'intro',    // 인트로 → 인트로
    3: 'main',     // 스토리 → 메인
    4: 'main',     // 추가기능 → 메인
    5: 'intro',    // 발행 → 인트로
  }

  // 위자드 스텝이 변경되면 해당 페이지로 전환 (사용자 클릭 시 무시)
  useEffect(() => {
    if (!wizardStep) return
    // 사용자가 직접 탭을 클릭한 경우 시스템 자동 전환 무시
    if (userTabClickRef.current) return

    const targetPage = wizardStepToPage[wizardStep]
    if (targetPage && targetPage !== lastPageRef.current) {
      setCurrentPage(targetPage)
    }
  }, [wizardStep])

  // activeSection이 변경되면 해당 섹션으로 스크롤 (사용자 클릭 시 무시)
  useEffect(() => {
    if (!activeSection || !previewContentRef.current) return
    // 사용자가 직접 탭을 클릭한 경우 시스템 자동 전환 무시
    if (userTabClickRef.current) return

    // intro 관련 섹션이면 intro 페이지로, 아니면 main 페이지로 전환
    const introSections: PreviewSectionId[] = ['intro-cover', 'invitation', 'venue-info']
    const isIntroSection = introSections.includes(activeSection)

    if (isIntroSection && lastPageRef.current !== 'intro') {
      setCurrentPage('intro')
    } else if (!isIntroSection && lastPageRef.current !== 'main') {
      setCurrentPage('main')
    }

    // 이전 스크롤 타이머 정리
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current)
    }

    // 페이지 전환 후 스크롤 (약간의 딜레이 필요)
    scrollTimeoutRef.current = setTimeout(() => {
      const element = document.getElementById(`preview-${activeSection}`)
      if (element && previewContentRef.current) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }, 100)

    return () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current)
      }
    }
  }, [activeSection])

  // 컴포넌트 언마운트 시 타이머 정리
  useEffect(() => {
    return () => {
      if (userTabClickTimeoutRef.current) {
        clearTimeout(userTabClickTimeoutRef.current)
      }
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current)
      }
    }
  }, [])

  if (!invitation || !template) return <div className="h-full flex items-center justify-center bg-gray-100"><p className="text-gray-400">Loading...</p></div>
  const fonts = fontStyles[invitation.fontStyle || 'classic']
  const baseThemeColors = colorThemes[invitation.colorTheme || 'classic-rose']
  const isRomantic = invitation.fontStyle === 'romantic'

  // 커스텀 색상을 테마에 오버라이드 (사용자 설정이 있으면 적용)
  const isCustomTheme = (invitation.colorTheme || 'classic-rose') === 'custom'
  const customAccent = invitation.customAccentColor
  const customBg = (invitation as any).customBgColor
  const customSectionBg = (invitation as any).customSectionBgColor
  const customDivider = (invitation as any).customDividerColor
  const themeColors: ColorConfig = {
    ...baseThemeColors,
    ...(isCustomTheme && customAccent ? { primary: customAccent, secondary: customAccent, accent: customAccent } : {}),
    ...(isCustomTheme && customBg ? { background: customBg } : {}),
    ...(isCustomTheme && customSectionBg ? { sectionBg: customSectionBg } : {}),
    ...(isCustomTheme && customDivider ? { divider: customDivider } : {}),
    text: invitation.bodyTextColor || baseThemeColors.text,
    highlight: invitation.accentTextColor || (isCustomTheme && customAccent ? customAccent : null) || baseThemeColors.highlight || baseThemeColors.primary,
  }
  const customAccentTextColor = invitation.accentTextColor
  const customBodyTextColor = invitation.bodyTextColor || baseThemeColors.text
  return (
    <div className="h-full bg-white flex flex-col">
      <style dangerouslySetInnerHTML={{ __html: romanticFontStyles }} />
      {(
        <div className="sticky top-0 z-10 bg-white py-4 flex justify-center shrink-0 preview-tabs">
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-gray-100 border border-gray-200/70 shadow-inner">
            <button
              onClick={() => handleTabClick('intro')}
              className={`px-6 py-1.5 text-xs font-semibold tracking-wide rounded-full transition-all select-none ${currentPage === 'intro' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
            >
              Intro
            </button>
            <button
              onClick={() => handleTabClick('main')}
              className={`px-6 py-1.5 text-xs font-semibold tracking-wide rounded-full transition-all select-none ${currentPage === 'main' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
            >
              Main
            </button>
          </div>
          {/* 인트로 탭에서만: 애니메이션을 처음부터 다시 보기 */}
          {currentPage === 'intro' && (
            <button type="button" onClick={() => { setIntroScreen('cover'); setReplayKey((k) => k + 1) }} aria-label="인트로 다시 보기"
              className="ml-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-gray-200 bg-white text-[11px] font-medium text-gray-600 hover:text-gray-900 hover:border-gray-300 transition-colors select-none">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></svg>
              다시 보기
            </button>
          )}
        </div>
      )}
      <div className="flex-1 min-h-0 flex justify-center px-6 pb-6">
        <div className="relative h-full max-h-[710px]">
          <div className="ed-preview w-[360px] shadow-2xl bg-white flex flex-col relative border border-gray-200 h-full" style={{ containerType: 'size' as any }}>
            <style>{`
              #preview-content .full-height-divider,
              #preview-content .divider-section { min-height: 100cqh !important; }
              body[data-preview-modal] .preview-tabs,
              body[data-preview-modal] .preview-floating-btn,
              body[data-preview-modal] .mobile-tab-bar { display: none !important; }
              body.lightbox-open .preview-tabs,
              body.lightbox-open .preview-floating-btn,
              body.lightbox-open .mobile-tab-bar { display: none !important; }
              body.lightbox-open #preview-content { z-index: 20 !important; }
            `}</style>
            <div ref={previewContentRef} className={`flex-1 overflow-y-auto min-h-0 relative z-0 theme-${invitation.colorTheme || 'classic-rose'} ${isRomantic ? 'font-romantic' : ''}`} id="preview-content" style={{ fontFamily: fonts.body, color: customBodyTextColor, letterSpacing: '-0.3px', ...(customAccentTextColor ? { '--text-accent': customAccentTextColor } as React.CSSProperties : {}), ...(invitation.highlightColor ? { '--highlight-white': invitation.highlightColor } as React.CSSProperties : {}) }}>
              {invitation.templateId === 'narrative-record'
                ? <RecordPreviewWrapper key={replayKey} invitation={invitation} skipIntro={currentPage !== 'intro'} />
                : <InvitationPreviewWrapper key={replayKey} invitation={invitation} skipIntro={currentPage !== 'intro'} onIntroScreenChange={setIntroScreen} />
              }
            </div>
            {/* Floating Button - OUR/FAMILY 인트로 커버에서는 숨김 */}
            {!((() => {
              const isOurOrFamily = invitation.templateId === 'narrative-our' || invitation.templateId === 'narrative-family'
              return isOurOrFamily && currentPage === 'intro' && introScreen === 'cover'
            })()) && <div className="preview-floating-btn"><FloatingButton navStyle={(() => {
              const isOurOrFamily = invitation.templateId === 'narrative-our' || invitation.templateId === 'narrative-family'
              if (isOurOrFamily && currentPage === 'intro') return 'bottom-nav'
              return invitation.navStyle || 'hamburger'
            })()} themeColors={(() => {
              if (invitation.templateId === 'narrative-film') {
                const filmAccent = invitation.customAccentColor || themeColors.accent
                return {
                  ...themeColors,
                  sectionBg: getAccentTint(filmAccent, 0.88),
                  background: getAccentTint(filmAccent, 0.82),
                  ...(themeColors.cardText ? {
                    primary: themeColors.cardText,
                    text: themeColors.cardText,
                    gray: themeColors.cardGray || themeColors.gray,
                  } : {}),
                }
              }
              return {
                ...themeColors,
                ...(invitation.templateId === 'narrative-magazine' ? {
                  buttonBg: (invitation as any).buttonBgColor || invitation.customAccentColor || themeColors.primary,
                  buttonOnText: (invitation as any).buttonTextColor || '#FFFFFF',
                } : {}),
              } as any
            })()} fonts={fonts} showTooltip={false} invitation={{
                venue_name: invitation.wedding.venue.name,
                venue_address: invitation.wedding.venue.address,
                groom_name: invitation.groom.name,
                bride_name: invitation.bride.name,
                groom_father_name: invitation.groom.father?.name,
                groom_mother_name: invitation.groom.mother?.name,
                bride_father_name: invitation.bride.father?.name,
                bride_mother_name: invitation.bride.mother?.name,
                groom_phone: invitation.groom.phone,
                bride_phone: invitation.bride.phone,
                groom_father_phone: invitation.groom.father?.phone,
                groom_mother_phone: invitation.groom.mother?.phone,
                bride_father_phone: invitation.bride.father?.phone,
                bride_mother_phone: invitation.bride.mother?.phone,
                ...(invitation.sectionVisibility?.bankAccounts !== false ? {
                  groom_bank_info: invitation.groom.bank,
                  groom_father_bank_info: invitation.groom.father?.bank,
                  groom_mother_bank_info: invitation.groom.mother?.bank,
                  bride_bank_info: invitation.bride.bank,
                  bride_father_bank_info: invitation.bride.father?.bank,
                  bride_mother_bank_info: invitation.bride.mother?.bank,
                } : {}),
                directions: invitation.wedding.directions,
                showVenue: invitation.wedding.showVenue,
                rsvpEnabled: invitation.rsvpEnabled,
                rsvpAllowGuestCount: invitation.rsvpAllowGuestCount,
                rsvpMealOption: invitation.rsvpMealOption,
                rsvpShuttleOption: invitation.rsvpShuttleOption,
                rsvpAfterPartyOption: invitation.rsvpAfterPartyOption,
                rsvpOptionTitles: invitation.rsvpOptionTitles,
                rsvpPhoneOption: invitation.rsvpPhoneOption,
                rsvpSideDetail: invitation.rsvpSideDetail,
                rsvpSideDetailOptions: invitation.rsvpSideDetailOptions,
                rsvpMessagePlaceholder: invitation.rsvpMessagePlaceholder,
                rsvpNotice: invitation.rsvpNotice,
              }} /></div>}
            {/* D-Day 팝업 미리보기 오버레이 */}
            {ddayPreviewOpen && invitation.ddayPopup?.enabled && (
              <DdayPopupOverlay
                data={invitation.ddayPopup}
                weddingDate={invitation.wedding.date}
                isPreview
                onDismiss={() => setDdayPreviewOpen(false)}
                style={{ position: 'absolute', inset: 0, zIndex: 60 }}
                fontFamily={resolveKoreanFontFamily(invitation.fontStyle)}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
})

export default Preview
