'use client'
import { kakaoShareButtons } from '@/lib/kakaoShareButtons'

import { useState, useEffect, useRef, useMemo } from 'react'
import { saveQrImage } from '@/lib/saveQrImage'
import { useAuth } from '@/components/providers/AuthProvider'
import { isPostDrawerActiveKST, isWeddingArchivedKST } from '@/lib/weddingLifecycle'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import QRCode from 'qrcode'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { parseDateOnly } from '@/lib/dateOnly'

type InvitationSummary = {
  id: string
  title: string
  groom_name: string
  bride_name: string
  wedding_date: string
  wedding_time: string
  venue_name: string
  slug: string
  is_published: boolean
  is_paid: boolean
  created_at: string
  updated_at: string
  template_id: string
  rsvp_count?: number
  main_image?: string
  content?: string
  has_geunnal?: number
}

// PARENTS 템플릿 컬러 테마 맵핑
const PARENTS_COLOR_MAP: Record<string, string> = {
  burgundy: '#722F37',
  navy: '#1E3A5F',
  sage: '#7D8471',
  dustyRose: '#C4A4A4',
  emerald: '#2D5A4A',
  slateBlue: '#6B7B8C',
}

// 이미지 URL 추출 헬퍼 (객체/문자열 모두 대응)
function extractImageUrl(value: unknown): string {
  if (!value) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'object' && value !== null && 'url' in value) {
    return (value as { url: string }).url || ''
  }
  return ''
}

// POST DRAWER 장기보관 신청 창구 (서랍 보관 종료 화면의 '문의하기'와 같은 카카오 채널)
const LONG_TERM_APPLY_URL = 'https://pf.kakao.com/_bEpxen/chat'

// content JSON에서 커버 이미지와 인트로 정보 추출
function parseInvitationContent(content?: string) {
  if (!content) return { coverImage: '', kakaoThumbnail: '', introTitle: '', introSubTitle: '', senderSide: '', envelopeTheme: '' }
  try {
    const parsed = JSON.parse(content)

    // 카카오 공유용 이미지 우선순위: kakaoThumbnail > ogImage > coverImage > mainImage > gallery[0]
    const kakaoThumbnail =
      extractImageUrl(parsed.meta?.kakaoThumbnail) ||
      extractImageUrl(parsed.meta?.kakaoImage) ||   // 새 감사장 — 카카오톡용으로 만든 이미지
      extractImageUrl(parsed.meta?.ogImage) ||
      extractImageUrl(parsed.media?.coverImage) ||
      extractImageUrl(parsed.mainImage) ||
      extractImageUrl(parsed.phone?.wallpaper) ||
      extractImageUrl(parsed.gallery?.images?.[0]) ||
      ''

    // 카드 미리보기용 커버 이미지 (media.coverImage > mainImage > gallery[0])
    const coverImage =
      extractImageUrl(parsed.media?.coverImage) ||
      extractImageUrl(parsed.mainImage) ||
      extractImageUrl(parsed.gallery?.images?.[0]) ||
      // 새 감사장(thankyou/1) — 저장 때 만든 카카오톡 공유 이미지
      extractImageUrl(parsed.meta?.kakaoImage) ||
      ''

    // PARENTS 템플릿의 colorTheme ID를 실제 hex 컬러로 변환
    const colorThemeId = parsed.colorTheme || 'burgundy'
    const envelopeTheme = PARENTS_COLOR_MAP[colorThemeId] || '#722F37'

    return {
      coverImage,
      kakaoThumbnail,
      kakaoThumbnailRatio: (parsed.meta?.kakaoImage ? (parsed.meta?.shareKakao?.mode === 'photo' ? parsed.meta?.shareKakao?.ratio || '3:4' : '3:4') : parsed.meta?.kakaoThumbnailRatio) as '3:4' | '1:1' | '3:2' || '1:1',
      introTitle: parsed.intro?.mainTitle || parsed.design?.coverTitle || '',
      introSubTitle: parsed.intro?.subTitle || '',
      senderSide: parsed.sender?.side || '', // groom or bride (혼주용 템플릿)
      envelopeTheme, // 혼주용 봉투 테마 컬러 (hex)
      // 혼주용 첫 화면(C안) 사진 · 영문 이름 — 카드 미리보기용
      parentsCover: extractImageUrl(parsed.envelope?.backgroundImage) || extractImageUrl(parsed.mainImage) || extractImageUrl(parsed.gallery?.images?.[0]) || '',
      parentsNames: [parsed.groom?.nameEn, parsed.bride?.nameEn].every((n: unknown) => typeof n === 'string' && n.trim()) ? `${parsed.groom.nameEn.trim()} & ${parsed.bride.nameEn.trim()}` : '',
      shareTitle: parsed.meta?.title || '',
      shareDescription: parsed.meta?.description || '',
      // POST DRAWER 장기보관 신청 여부 (서버 postDrawerLongTermOf 와 같은 기준). 미신청이면 예식+30일 후 서랍이 잠긴다
      postDrawerLongTerm: parsed.meta?.postDrawerLongTerm === true || parsed.meta?.postDrawerLongTerm === 1,
      // 예식+30일 링크 공개 자동 종료 (관리자가 청첩장별로 켬, 기본 꺼짐 — /i, /invitation 페이지와 같은 기준)
      publicAutoClose: parsed.meta?.publicAutoClose === true,
    }
  } catch {
    return { coverImage: '', kakaoThumbnail: '', kakaoThumbnailRatio: '1:1' as const, introTitle: '', introSubTitle: '', senderSide: '', envelopeTheme: '', shareTitle: '', shareDescription: '' }
  }
}

// 템플릿 ID로 표시 이름 가져오기
function getTemplateDisplayName(templateId: string, senderSide?: string) {
  switch (templateId) {
    case 'narrative-parents':
    case 'parents':
    case 'parents-formal':
      if (senderSide === 'groom') return '신랑 혼주용'
      if (senderSide === 'bride') return '신부 혼주용'
      return '혼주용'
    case 'narrative-our':
    case 'our':
      return 'OUR'
    case 'narrative-family':
    case 'family':
      return 'FAMILY'
    case 'narrative-magazine':
    case 'magazine':
      return 'MAGAZINE'
    case 'narrative-film':
    case 'film':
      return 'MOVIE'
    case 'narrative-record':
    case 'record':
      return 'RECORD'
    case 'narrative-exhibit':
    case 'exhibit':
      return 'FEED'
    case 'narrative-essay':
    case 'essay':
      return 'ESSAY'
    case 'narrative-thankyou':
      return '감사장'
    case 'narrative-the-simple':
      return 'THE SIMPLE'
    case 'narrative-phone':
      return 'THE PHONE'
    case 'narrative-classic':
      return 'THE CLASSIC'
    default:
      return templateId || '기본'
  }
}

// 페이지 디자인 토큰 (/templates 와 같은 톤)
const MI = { ink: '#1F1C19', ink2: '#5E5751', ink3: '#9A908C', line: 'rgba(31,28,25,.11)', img: '#F0E5E3', warn: '#B4533A', keep: '#7A5C45' }
const MI_FONT = "'Inter', 'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif"
const MI_CSS = `
  .mi { -webkit-font-smoothing: antialiased; letter-spacing: -0.015em; line-height: 1.45; }
  .mi-mtabs [role=tab] { flex: 0 0 auto; padding: 10px 0; margin-bottom: -1px; border-radius: 0; background: transparent !important; box-shadow: none !important; color: #9A908C; font-size: 13.5px; font-weight: 500; border: 0; border-bottom: 1.5px solid transparent; gap: 5px; }
  .mi-tight { letter-spacing: -0.015em; line-height: 1.4; }
  .mi-tight p, .mi-tight li, .mi-tight span { line-height: inherit; }
  .mi-mtabs [role=tab][data-state=active] { color: #1F1C19; font-weight: 600; border-bottom-color: #1F1C19; }
  .mi a { color: inherit; text-decoration: none; }
  .mi a.mi-btn-ink { color: #FFF9F8; }
  .mi-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); column-gap: clamp(12px, 1.8vw, 24px); }
  .mi-head-title, .mi-head-side { grid-column: 1 / span 12; }
  .mi-cards { display: grid; grid-template-columns: repeat(1, minmax(0, 1fr)); column-gap: clamp(16px, 2vw, 28px); row-gap: clamp(44px, 5vw, 64px); }
  /* 모바일: 사진 왼쪽 · 정보 오른쪽 · 동작은 아래 전체 폭 */
  .mi-card { display: grid; grid-template-columns: 112px minmax(0, 1fr); column-gap: 16px; align-items: start; }
  .mi-card .mi-act { grid-column: 1 / -1; }
  .mi-card .mi-info { margin-top: 0; }
  .mi-card .mi-note { display: none; }
  .mi-card .mi-tpl { top: 6px !important; left: 6px !important; font-size: 8.5px !important; padding: 3px 5px !important; letter-spacing: .05em !important; }
  .mi-card .mi-img > .mi-days { display: none; }
  .mi-cards { row-gap: 36px; }
  @media (min-width: 560px) {
    .mi-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); row-gap: clamp(44px, 5vw, 64px); }
    .mi-card { display: block; }
    .mi-card .mi-info { margin-top: 16px; }
    .mi-card .mi-note { display: block; }
    .mi-card .mi-short { display: none; }
    .mi-card .mi-tpl { top: 10px !important; left: 10px !important; font-size: 10px !important; padding: 4px 7px !important; letter-spacing: .08em !important; }
    .mi-card .mi-img > .mi-days { display: inline-block; }
  }
  @media (min-width: 760px) {
    .mi-head-title { grid-column: 1 / span 6; }
    .mi-head-side { grid-column: 7 / span 6; justify-self: end; align-self: end; }
  }
  @media (min-width: 1080px) { .mi-cards { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
  .mi-img img { transition: transform 1.2s cubic-bezier(.2,.7,.2,1); }
  .mi-card:hover .mi-img img { transform: scale(1.025); }
  .mi-btn { display: inline-flex; align-items: center; justify-content: center; height: 42px; border-radius: 2px; font-size: 13px; font-weight: 500; letter-spacing: -.02em; cursor: pointer; font-family: inherit; transition: background .2s, border-color .2s; }
  .mi-btn-ink { background: ${MI.ink}; color: #FFF9F8; border: 1px solid ${MI.ink}; }
  .mi-btn-ink:hover { background: #3A342F; }
  .mi-btn-line { background: transparent; color: ${MI.ink}; border: 1px solid ${MI.line}; }
  .mi-btn-line:hover { border-color: rgba(31,28,25,.3); }
  .mi-sub { display: flex; border-top: 1px solid ${MI.line}; margin-top: 12px; }
  .mi-sub button { flex: 1; padding: 12px 0 0; background: none; border: 0; cursor: pointer; font-family: inherit; font-size: 12.5px; color: ${MI.ink2}; letter-spacing: -.02em; }
  .mi-sub button:hover { color: ${MI.ink}; }
  .mi-sub button + button { border-left: 1px solid ${MI.line}; }
  .mi-link { background-image: linear-gradient(currentColor, currentColor); background-size: 100% 1px; background-repeat: no-repeat; background-position: 0 100%; padding-bottom: 2px; transition: background-size .3s ease; }
  .mi-link:hover { background-size: 0 1px; background-position: 100% 100%; }
  .mi-btn:disabled, .mi-sub button:disabled { opacity: .5; cursor: default; }
  .mi-img:focus-visible { outline: 2px solid ${MI.ink} !important; outline-offset: 2px !important; }
  /* 미리보기 위 문구: 모바일 작은 썸네일에선 작게 */
  .mi-cover-title { margin: 0; font-size: 11px; font-weight: 300; letter-spacing: .02em; line-height: 1.4; word-break: keep-all; }
  .mi-cover-sub { margin: 0; font-size: 7px; letter-spacing: .2em; }
  .mi-env-text { margin: 0; font-size: 10px; }
  .mi-seal { display: none; }
  @media (min-width: 560px) {
    .mi-cover-title { font-size: 17px; }
    .mi-cover-sub { font-size: 11px; }
    .mi-env-text { font-size: 15px; }
    .mi-seal { display: block; }
  }
  @keyframes miIn { from { opacity: 0; transform: translateY(10px) } to { opacity: 1; transform: none } }
`

type RSVPData = {
  id: string
  guest_name: string
  guest_phone: string | null
  attendance: 'attending' | 'not_attending' | 'pending'
  guest_count: number
  message: string | null
  side: 'groom' | 'bride' | null
  created_at: string
}

type GuestbookMessage = {
  id: string
  guest_name: string
  message: string
  question: string | null
  created_at: string
}

export default function MyInvitationsPage() {
  const { user, status } = useAuth()
  const router = useRouter()
  const [invitations, setInvitations] = useState<InvitationSummary[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  // 목록 카드 이름 바꾸기 (비우면 "신랑 & 신부"로 돌아감)
  const [renameId, setRenameId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [renameSaving, setRenameSaving] = useState(false)
  const saveRename = async (id: string) => {
    if (renameSaving) return
    const title = renameValue.trim()
    setRenameSaving(true)
    try {
      const res = await fetch(`/api/invitations/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title || null }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string }
        alert(data.error || '이름을 저장하지 못했어요. 잠시 후 다시 시도해주세요.')
        return
      }
      setInvitations((prev) => prev.map((inv) => (inv.id === id ? { ...inv, title } : inv)))
      setRenameId(null)
    } catch {
      alert('이름을 저장하지 못했어요. 잠시 후 다시 시도해주세요.')
    } finally {
      setRenameSaving(false)
    }
  }
  const [isDeleting, setIsDeleting] = useState(false)
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null)

  // 필터 상태
  const [filterType, setFilterType] = useState<'all' | 'our' | 'family' | 'parents'>('all')

  // 미리보기 모달 상태
  const [previewInvitation, setPreviewInvitation] = useState<InvitationSummary | null>(null)

  // 공유 모달 상태
  const [shareInvitation, setShareInvitation] = useState<InvitationSummary | null>(null)
  const [copied, setCopied] = useState(false)
  const [qrCodeUrl, setQrCodeUrl] = useState('')
  const qrCanvasRef = useRef<HTMLCanvasElement>(null)

  // 관리 모달 상태
  const [manageInvitation, setManageInvitation] = useState<InvitationSummary | null>(null)
  // POST DRAWER 열기 진행 중 카드 id (예식 후 결제완료 청첩장)
  const [openingDrawerId, setOpeningDrawerId] = useState<string | null>(null)
  const [rsvpData, setRsvpData] = useState<RSVPData[]>([])
  const [guestbookData, setGuestbookData] = useState<GuestbookMessage[]>([])
  const [isLoadingManageData, setIsLoadingManageData] = useState(false)
  const [manageVisitors, setManageVisitors] = useState<{ total: number; today: number } | null>(null)
  const [deletingMessageId, setDeletingMessageId] = useState<string | null>(null)
  const [customSlug, setCustomSlug] = useState('')
  const [isUpdatingSlug, setIsUpdatingSlug] = useState(false)
  const [slugError, setSlugError] = useState('')
  const manageQrCanvasRef = useRef<HTMLCanvasElement>(null)
  const [manageQrCodeUrl, setManageQrCodeUrl] = useState('')

  // RSVP 필터/검색/정렬
  const [rsvpFilter, setRsvpFilter] = useState<'all' | 'attending' | 'not_attending' | 'pending' | 'groom' | 'bride'>('all')
  const [rsvpSearch, setRsvpSearch] = useState('')
  const [rsvpSort, setRsvpSort] = useState<'date' | 'name' | 'count'>('date')
  const [deletingRsvpId, setDeletingRsvpId] = useState<string | null>(null)

  // 데이드로어 비밀번호 리셋
  const [deardrawerStatus, setDeardrawerStatus] = useState<{ hasPage: boolean; hasPassword: boolean } | null>(null)
  const [isLoadingDeardrawer, setIsLoadingDeardrawer] = useState(false)
  const [resetPin, setResetPin] = useState(['', '', '', ''])
  const [confirmResetPin, setConfirmResetPin] = useState(['', '', '', ''])
  const [resetStep, setResetStep] = useState<'idle' | 'enter' | 'confirm'>('idle')
  const [resetError, setResetError] = useState('')
  const [isResettingPassword, setIsResettingPassword] = useState(false)
  const [resetSuccess, setResetSuccess] = useState(false)
  const resetPinRefs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ]
  const confirmPinRefs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ]

  // 공유 URL
  const baseUrl = 'https://invite.deardrawer.com'
  const getInvitationUrl = (inv: InvitationSummary) => {
    const isParentsTemplate =
      inv.template_id === 'narrative-parents' ||
      inv.template_id === 'parents' ||
      inv.template_id === 'parents-formal'
    const path = isParentsTemplate ? '/invite' : '/i'
    return inv.slug ? `${baseUrl}${path}/${inv.slug}` : `${baseUrl}${path}/${inv.id}`
  }
  // QR 전용: 항상 불변 시스템 id (슬러그를 바꿔도 QR URL 불변). 링크복사·카카오·문자는 getInvitationUrl(슬러그) 사용.
  const getQrUrl = (inv: InvitationSummary) => {
    const isParentsTemplate =
      inv.template_id === 'narrative-parents' ||
      inv.template_id === 'parents' ||
      inv.template_id === 'parents-formal'
    const path = isParentsTemplate ? '/invite' : '/i'
    return `${baseUrl}${path}/${inv.id}`
  }

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login')
    } else if (status === 'authenticated') {
      fetchInvitations()
    }
  }, [status, router])

  // 공유 모달 열릴 때 QR 코드 생성
  useEffect(() => {
    if (shareInvitation) {
      // 캔버스가 마운트될 시간을 주고 QR 코드 생성
      const timer = setTimeout(() => {
        generateQRCode(shareInvitation)
      }, 100)
      return () => clearTimeout(timer)
    }
  }, [shareInvitation])

  // 관리 모달 열릴 때 데이터 로드
  useEffect(() => {
    if (manageInvitation) {
      fetchManageData(manageInvitation.id)
      setCustomSlug(manageInvitation.slug || '')
      generateManageQRCode(manageInvitation)
      setRsvpFilter('all')
      setRsvpSearch('')
      setRsvpSort('date')
      // 데이드로어 상태 초기화 및 로드
      setDeardrawerStatus(null)
      setResetStep('idle')
      setResetPin(['', '', '', ''])
      setConfirmResetPin(['', '', '', ''])
      setResetError('')
      setResetSuccess(false)
      if (manageInvitation.is_paid) {
        fetchDeardrawerStatus(manageInvitation.id)
      }
    }
  }, [manageInvitation])

  const fetchInvitations = async () => {
    try {
      const response = await fetch('/api/invitations')
      const data: { invitations?: InvitationSummary[] } = await response.json()
      setInvitations(data.invitations || [])
    } catch (error) {
      console.error('Failed to fetch invitations:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const fetchManageData = async (invitationId: string) => {
    setIsLoadingManageData(true)
    setManageVisitors(null)
    // 방문자 수 — 따로 불러와서, 실패해도 RSVP · 방명록은 그대로
    fetch(`/api/invitations/${invitationId}/visitors`, { cache: 'no-store' })
      .then((r) => (r.ok ? (r.json() as Promise<{ total?: number; today?: number }>) : null))
      .then((d) => { if (d) setManageVisitors({ total: d.total || 0, today: d.today || 0 }) })
      .catch(() => {})
    try {
      const [rsvpRes, guestbookRes] = await Promise.all([
        fetch(`/api/rsvp?invitationId=${invitationId}`),
        fetch(`/api/guestbook?invitationId=${invitationId}`),
      ])
      const rsvpJson: { data?: typeof rsvpData } = await rsvpRes.json()
      const guestbookJson: { data?: typeof guestbookData } = await guestbookRes.json()
      setRsvpData(rsvpJson.data || [])
      setGuestbookData(guestbookJson.data || [])
    } catch (error) {
      console.error('Failed to fetch manage data:', error)
    } finally {
      setIsLoadingManageData(false)
    }
  }

  const generateQRCode = async (inv: InvitationSummary) => {
    const url = getQrUrl(inv)
    try {
      if (qrCanvasRef.current) {
        await QRCode.toCanvas(qrCanvasRef.current, url, {
          width: 150,
          margin: 2,
        })
      }
      const dataUrl = await QRCode.toDataURL(url, { width: 1024, margin: 2 })
      setQrCodeUrl(dataUrl)
    } catch (error) {
      console.error('Failed to generate QR code:', error)
    }
  }

  const generateManageQRCode = async (inv: InvitationSummary) => {
    const url = getQrUrl(inv)
    try {
      if (manageQrCanvasRef.current) {
        await QRCode.toCanvas(manageQrCanvasRef.current, url, {
          width: 120,
          margin: 2,
        })
      }
      const dataUrl = await QRCode.toDataURL(url, { width: 1024, margin: 2 })
      setManageQrCodeUrl(dataUrl)
    } catch (error) {
      console.error('Failed to generate QR code:', error)
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return

    setIsDeleting(true)
    try {
      const response = await fetch(`/api/invitations/${deleteId}`, {
        method: 'DELETE',
      })

      if (response.ok) {
        setInvitations(invitations.filter((inv) => inv.id !== deleteId))
      }
    } catch (error) {
      console.error('Failed to delete invitation:', error)
    } finally {
      setIsDeleting(false)
      setDeleteId(null)
    }
  }

  // 예식 후(결제완료) 청첩장: POST DRAWER 열기 — archive_slug 확보 후 이동
  const handleOpenPostDrawer = async (invitation: InvitationSummary) => {
    setOpeningDrawerId(invitation.id)
    try {
      const res = await fetch('/api/post-drawer/ensure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invitationId: invitation.id }),
      })
      const data = await res.json() as { archiveSlug?: string; error?: string }
      if (res.ok && data.archiveSlug) {
        router.push(`/post-drawer/${data.archiveSlug}`)
      } else {
        alert(data.error || 'POST DRAWER를 열 수 없습니다.')
      }
    } catch {
      alert('POST DRAWER를 열 수 없습니다.')
    } finally {
      setOpeningDrawerId(null)
    }
  }

  // 청첩장 복제 (최신 버전 기준)
  const handleDuplicate = async (invitation: InvitationSummary) => {
    if (duplicatingId) return

    setDuplicatingId(invitation.id)
    try {
      // 최신 데이터를 API에서 직접 조회
      const latestRes = await fetch(`/api/invitations/${invitation.id}`)
      if (!latestRes.ok) {
        alert('청첩장 정보를 불러올 수 없습니다.')
        return
      }
      const latestData = await latestRes.json() as { invitation?: Record<string, unknown> }
      const latest = latestData.invitation

      if (!latest) {
        alert('청첩장을 찾을 수 없습니다.')
        return
      }

      // 최신 content 사용
      const content = latest.content
        ? (typeof latest.content === 'string' ? JSON.parse(latest.content) : latest.content)
        : {}

      // slug, is_published 등은 복제하지 않음 (새 청첩장으로 시작)
      const payload = {
        template_id: latest.template_id || invitation.template_id,
        groom_name: latest.groom_name || invitation.groom_name,
        bride_name: latest.bride_name || invitation.bride_name,
        wedding_date: latest.wedding_date || invitation.wedding_date,
        wedding_time: latest.wedding_time || invitation.wedding_time,
        venue_name: latest.venue_name || invitation.venue_name,
        content: JSON.stringify(content),
      }

      const response = await fetch('/api/invitations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (response.ok) {
        alert('청첩장이 복제되었습니다!')
        fetchInvitations() // 목록 새로고침
      } else {
        const data = await response.json() as { error?: string }
        alert(data.error || '복제에 실패했습니다.')
      }
    } catch (error) {
      console.error('Failed to duplicate invitation:', error)
      alert('복제에 실패했습니다.')
    } finally {
      setDuplicatingId(null)
    }
  }

  // 공유 모달용 핸들러
  const handleCopyLink = () => {
    if (!shareInvitation) return
    navigator.clipboard.writeText(getInvitationUrl(shareInvitation))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleDownloadQR = () => {
    if (qrCodeUrl && shareInvitation) saveQrImage(qrCodeUrl, `qrcode-${shareInvitation.slug || shareInvitation.id}.png`)
  }

  const handleKakaoShare = () => {
    if (!shareInvitation) return
    const url = getInvitationUrl(shareInvitation)
    const { kakaoThumbnail, kakaoThumbnailRatio, shareTitle, shareDescription } = parseInvitationContent(shareInvitation.content)

    const kakaoWindow = window as typeof window & {
      Kakao?: {
        isInitialized?: () => boolean
        Share?: { sendDefault: (config: object) => void }
      }
    }

    if (typeof window !== 'undefined' && kakaoWindow.Kakao?.Share && kakaoWindow.Kakao.isInitialized?.()) {
      const formattedDate = shareInvitation.wedding_date
        ? parseDateOnly(shareInvitation.wedding_date).toLocaleDateString('ko-KR', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            weekday: 'long'
          })
        : '날짜 미정'

      // 이미지 URL 결정 (kakaoThumbnail > ogImage > coverImage > 기본 이미지)
      let imageUrl = 'https://invite.deardrawer.com/og-image.png'
      if (kakaoThumbnail) {
        if (kakaoThumbnail.startsWith('https://')) {
          imageUrl = kakaoThumbnail
        } else if (kakaoThumbnail.startsWith('/')) {
          imageUrl = `https://invite.deardrawer.com${kakaoThumbnail}`
        }
      }

      const kakaoRatioSizes: Record<string, { w: number; h: number }> = { '3:4': { w: 900, h: 1200 }, '1:1': { w: 800, h: 800 }, '3:2': { w: 1200, h: 800 } }
      const kakaoImgSize = kakaoRatioSizes[kakaoThumbnailRatio || '1:1']

      kakaoWindow.Kakao.Share.sendDefault({
        objectType: 'feed',
        content: {
          title: shareTitle || `${shareInvitation.groom_name || '신랑'} ❤️ ${shareInvitation.bride_name || '신부'}의 결혼식`,
          description: shareDescription || [formattedDate, shareInvitation.wedding_time, shareInvitation.venue_name].filter(Boolean).join('\n'),
          imageUrl,
          imageWidth: kakaoImgSize.w,
          imageHeight: kakaoImgSize.h,
          link: { mobileWebUrl: url, webUrl: url },
        },
        buttons: kakaoShareButtons(url, shareInvitation.id, { viewTitle: '모바일 청첩장 보기', hasVenue: !!shareInvitation.venue_name }),  // + 위치보기
      })
    } else {
      navigator.clipboard.writeText(url)
      alert('카카오톡 공유를 사용할 수 없어 링크가 복사되었습니다.')
    }
  }

  const handleSMSShare = () => {
    if (!shareInvitation) return
    const url = getInvitationUrl(shareInvitation)
    const { shareTitle, shareDescription } = parseInvitationContent(shareInvitation.content)
    const formattedDate = shareInvitation.wedding_date
      ? parseDateOnly(shareInvitation.wedding_date).toLocaleDateString('ko-KR', {
          year: 'numeric', month: 'long', day: 'numeric', weekday: 'long'
        })
      : ''
    const defaultTitle = `${shareInvitation.groom_name || '신랑'} ♥ ${shareInvitation.bride_name || '신부'} 결혼합니다`
    const details = [formattedDate, shareInvitation.wedding_time, shareInvitation.venue_name].filter(Boolean).join(' / ')
    const message = `${shareTitle || defaultTitle}\n\n${shareDescription || details || '저희 결혼식에 초대합니다.'}\n\n청첩장 보기: ${url}`
    window.open(`sms:?body=${encodeURIComponent(message)}`)
  }

  // 관리 모달 - 링크 관리용 핸들러
  const handleManageCopyLink = () => {
    if (!manageInvitation) return
    navigator.clipboard.writeText(getInvitationUrl(manageInvitation))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleManageDownloadQR = () => {
    if (manageQrCodeUrl && manageInvitation) saveQrImage(manageQrCodeUrl, `qrcode-${manageInvitation.slug || manageInvitation.id}.png`)
  }

  const fetchDeardrawerStatus = async (invitationId: string) => {
    setIsLoadingDeardrawer(true)
    try {
      const res = await fetch(`/api/geunnal/reset-password?invitationId=${invitationId}`)
      if (res.ok) {
        const data: { hasPage: boolean; hasPassword: boolean } = await res.json()
        setDeardrawerStatus(data)
      }
    } catch (error) {
      console.error('Failed to fetch deardrawer status:', error)
    } finally {
      setIsLoadingDeardrawer(false)
    }
  }

  const handleResetPinChange = (index: number, value: string, isConfirm: boolean) => {
    if (value.length > 1) return
    if (value && !/^\d$/.test(value)) return

    const target = isConfirm ? confirmResetPin : resetPin
    const setter = isConfirm ? setConfirmResetPin : setResetPin
    const refs = isConfirm ? confirmPinRefs : resetPinRefs

    const newPin = [...target]
    newPin[index] = value
    setter(newPin)
    setResetError('')

    if (value && index < 3) {
      refs[index + 1].current?.focus()
    }
  }

  const handleResetPinKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>, isConfirm: boolean) => {
    const target = isConfirm ? confirmResetPin : resetPin
    const refs = isConfirm ? confirmPinRefs : resetPinRefs

    if (e.key === 'Backspace' && !target[index] && index > 0) {
      refs[index - 1].current?.focus()
    }
  }

  const handleResetPassword = async () => {
    if (!manageInvitation) return

    const password = resetPin.join('')
    if (password.length !== 4) {
      setResetError('4자리 비밀번호를 입력해주세요')
      return
    }

    if (resetStep === 'enter') {
      setResetStep('confirm')
      setResetError('')
      setTimeout(() => confirmPinRefs[0].current?.focus(), 100)
      return
    }

    // confirm step
    const confirmPassword = confirmResetPin.join('')
    if (confirmPassword.length !== 4) {
      setResetError('확인 비밀번호를 입력해주세요')
      return
    }
    if (password !== confirmPassword) {
      setResetError('비밀번호가 일치하지 않습니다')
      setConfirmResetPin(['', '', '', ''])
      confirmPinRefs[0].current?.focus()
      return
    }

    setIsResettingPassword(true)
    setResetError('')

    try {
      const res = await fetch('/api/geunnal/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invitationId: manageInvitation.id,
          newPassword: password,
        }),
      })

      const data: { success?: boolean; error?: string } = await res.json()

      if (!res.ok) {
        throw new Error(data.error || '비밀번호 재설정 실패')
      }

      setResetSuccess(true)
      setResetStep('idle')
      setResetPin(['', '', '', ''])
      setConfirmResetPin(['', '', '', ''])
      setDeardrawerStatus({ hasPage: true, hasPassword: true })
    } catch (err) {
      setResetError(err instanceof Error ? err.message : '오류가 발생했습니다')
    } finally {
      setIsResettingPassword(false)
    }
  }

  const handleExportRSVP = () => {
    if (!manageInvitation) return
    window.open(`/api/rsvp/export?invitationId=${manageInvitation.id}`, '_blank')
  }

  const handleExportGuestbook = () => {
    if (!manageInvitation) return
    window.open(`/api/guestbook/export?invitationId=${manageInvitation.id}`, '_blank')
  }

  const handleDeleteGuestbookMessage = async (messageId: string) => {
    if (!manageInvitation || !confirm('이 방명록 메시지를 삭제하시겠습니까?')) return

    setDeletingMessageId(messageId)
    try {
      const response = await fetch(`/api/guestbook?messageId=${messageId}&invitationId=${manageInvitation.id}`, {
        method: 'DELETE',
      })
      if (response.ok) {
        setGuestbookData((prev) => prev.filter((msg) => msg.id !== messageId))
      }
    } catch (error) {
      console.error('Failed to delete guestbook message:', error)
    } finally {
      setDeletingMessageId(null)
    }
  }

  const handleDeleteRsvp = async (rsvpId: string) => {
    if (!manageInvitation) return
    setDeletingRsvpId(null)
    try {
      const response = await fetch(`/api/rsvp?id=${rsvpId}&invitationId=${manageInvitation.id}`, {
        method: 'DELETE',
      })
      if (response.ok) {
        setRsvpData((prev) => prev.filter((r) => r.id !== rsvpId))
      }
    } catch (error) {
      console.error('Failed to delete RSVP:', error)
    }
  }

  const formatDate = (dateString: string) => {
    if (!dateString) return '-'
    return parseDateOnly(dateString).toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  }

  const calculateDaysLeft = (invitation: InvitationSummary) => {
    const now = new Date()
    if (invitation.is_paid) {
      if (!invitation.wedding_date) return null
      const weddingDate = parseDateOnly(invitation.wedding_date)
      const deleteDate = new Date(weddingDate.getTime() + 30 * 24 * 60 * 60 * 1000)
      const daysLeft = Math.ceil((deleteDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      return { days: daysLeft, type: 'wedding' as const }
    } else {
      const createdDate = new Date(invitation.created_at)
      const deleteDate = new Date(createdDate.getTime() + 7 * 24 * 60 * 60 * 1000)
      const daysLeft = Math.ceil((deleteDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      return { days: daysLeft, type: 'created' as const }
    }
  }

  const getAttendanceLabel = (attendance: string) => {
    switch (attendance) {
      case 'attending': return '참석'
      case 'not_attending': return '불참'
      case 'pending': return '미정'
      default: return attendance
    }
  }

  const getAttendanceColor = (attendance: string) => {
    switch (attendance) {
      case 'attending': return 'bg-green-100 text-green-700'
      case 'not_attending': return 'bg-red-100 text-red-700'
      case 'pending': return 'bg-yellow-100 text-yellow-700'
      default: return 'bg-gray-100 text-gray-700'
    }
  }

  const rsvpSummary = useMemo(() => {
    const attending = rsvpData.filter(r => r.attendance === 'attending')
    return {
      total: rsvpData.length,
      attending: attending.length,
      notAttending: rsvpData.filter(r => r.attendance === 'not_attending').length,
      pending: rsvpData.filter(r => r.attendance === 'pending').length,
      totalGuests: attending.reduce((sum, r) => sum + (r.guest_count || 1), 0),
      groomSide: attending.filter(r => r.side === 'groom').length,
      brideSide: attending.filter(r => r.side === 'bride').length,
      groomSideGuests: attending.filter(r => r.side === 'groom').reduce((sum, r) => sum + (r.guest_count || 1), 0),
      brideSideGuests: attending.filter(r => r.side === 'bride').reduce((sum, r) => sum + (r.guest_count || 1), 0),
    }
  }, [rsvpData])

  // RSVP 필터링/검색/정렬
  const filteredRsvpData = useMemo(() => {
    let filtered = [...rsvpData]

    if (rsvpFilter === 'groom' || rsvpFilter === 'bride') {
      filtered = filtered.filter((r) => r.side === rsvpFilter)
    } else if (rsvpFilter !== 'all') {
      filtered = filtered.filter((r) => r.attendance === rsvpFilter)
    }

    if (rsvpSearch.trim()) {
      const query = rsvpSearch.trim().toLowerCase()
      filtered = filtered.filter((r) => r.guest_name.toLowerCase().includes(query))
    }

    filtered.sort((a, b) => {
      if (rsvpSort === 'name') return a.guest_name.localeCompare(b.guest_name, 'ko')
      if (rsvpSort === 'count') return b.guest_count - a.guest_count
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    })

    return filtered
  }, [rsvpData, rsvpFilter, rsvpSearch, rsvpSort])

  // 전체 통계
  const stats = {
    total: invitations.length,
    paid: invitations.filter(inv => inv.is_paid).length,
    totalRsvp: invitations.reduce((sum, inv) => sum + (inv.rsvp_count || 0), 0),
  }

  // 필터링된 청첩장
  const filteredInvitations = invitations.filter(inv => {
    if (filterType === 'all') return true
    if (filterType === 'our') return inv.template_id === 'narrative-our' || inv.template_id === 'our'
    if (filterType === 'family') return inv.template_id === 'narrative-family' || inv.template_id === 'family'
    if (filterType === 'parents') return inv.template_id === 'narrative-parents' || inv.template_id === 'parents' || inv.template_id === 'parents-formal'
    return true
  })

  // 스켈레톤 카드 컴포넌트
  const SkeletonCard = () => (
    <div className="mi-card animate-pulse">
      <div className="mi-img" style={{ aspectRatio: '9 / 16', borderRadius: 3, background: MI.img }} />
      <div className="mi-info" style={{ display: 'grid', gap: 10 }}>
        <div style={{ height: 16, width: '70%', background: MI.img }} />
        <div style={{ height: 12, width: '45%', background: MI.img }} />
      </div>
      <div className="mi-act" style={{ marginTop: 16, height: 42, background: MI.img }} />
    </div>
  )

  // 페이지 공통 바탕 (/templates 와 같은 톤: 산세리프 위계, 사진 중심, 둥근 모서리·그림자 최소)
  const shell = (children: React.ReactNode) => (
    <div className="mi min-h-screen bg-gradient-to-br from-rose-50 via-white to-blue-50" style={{ color: MI.ink, fontFamily: MI_FONT }}>
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" />
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
      <style>{MI_CSS}</style>
      {children}
    </div>
  )

  if (status === 'loading' || isLoading) {
    return shell(
      <main className="container mx-auto px-4 sm:px-6" style={{ paddingBottom: 'clamp(80px, 10vw, 140px)' }}>
        <section style={{ paddingTop: 'clamp(44px, 7vw, 88px)', paddingBottom: 'clamp(28px, 4vw, 44px)', borderBottom: `1px solid ${MI.line}` }}>
          <h1 style={{ margin: 0, fontSize: 'clamp(26px, 3vw, 36px)', lineHeight: 1.25, letterSpacing: '-.035em', fontWeight: 600 }}>내 청첩장</h1>
          <div className="animate-pulse" style={{ marginTop: 14, height: 14, width: 180, background: MI.img }} />
        </section>
        <section style={{ paddingTop: 'clamp(32px, 4.5vw, 52px)' }}>
          <div className="mi-cards">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        </section>
      </main>
    )
  }

  return shell(
    <>
      <main className="container mx-auto px-4 sm:px-6" style={{ paddingBottom: 'clamp(80px, 10vw, 140px)' }}>
        {/* 머리말 */}
        <section className="mi-grid" style={{ paddingTop: 'clamp(44px, 7vw, 88px)', paddingBottom: 'clamp(28px, 4vw, 44px)', rowGap: 20, borderBottom: `1px solid ${MI.line}`, animation: 'miIn .8s ease both' }}>
          <div className="mi-head-title">
            <h1 style={{ margin: 0, fontSize: 'clamp(26px, 3vw, 36px)', lineHeight: 1.25, letterSpacing: '-.035em', fontWeight: 600 }}>내 청첩장</h1>
            <p style={{ margin: '12px 0 0', fontSize: 13.5, color: MI.ink2, letterSpacing: '-.02em', fontVariantNumeric: 'tabular-nums' }}>
              {stats.total === 0 ? '아직 만든 청첩장이 없어요' : <>
                <span style={{ color: MI.ink, fontWeight: 600 }}>{stats.total}</span>개
                <span style={{ color: MI.ink3, margin: '0 10px' }}>/</span>결제완료 <span style={{ color: MI.ink, fontWeight: 600 }}>{stats.paid}</span>
                {stats.totalRsvp > 0 && <><span style={{ color: MI.ink3, margin: '0 10px' }}>/</span>참석 응답 <span style={{ color: MI.ink, fontWeight: 600 }}>{stats.totalRsvp}</span>명</>}
              </>}
            </p>
          </div>
          <div className="mi-head-side" style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            {invitations.length > 0 && <Link href="/post-drawer/mine?view=share" className="mi-link" style={{ fontSize: 13, fontWeight: 500 }}>하객 사진 공유</Link>}
            {invitations.length > 0 && <Link href="/rsvp" className="mi-link" style={{ fontSize: 13, fontWeight: 500 }}>RSVP 통합관리</Link>}
            <Link href="/templates" className="mi-btn mi-btn-ink" style={{ padding: '0 20px' }}>새 청첩장 만들기</Link>
          </div>
        </section>

        {invitations.length === 0 ? (
          /* 비어 있을 때: 세 단계 + 시작 */
          <section className="mi-grid" style={{ paddingTop: 'clamp(48px, 8vw, 96px)', rowGap: 32 }}>
            <div className="mi-head-title">
              <p style={{ margin: 0, fontSize: 'clamp(22px, 2.4vw, 28px)', lineHeight: 1.32, letterSpacing: '-.04em', fontWeight: 300 }}>
                세상에 하나뿐인<br /><span style={{ fontWeight: 600 }}>우리의 이야기를 담아보세요.</span>
              </p>
            </div>
            <ol style={{ gridColumn: '1 / -1', margin: 0, padding: 0, listStyle: 'none', borderTop: `1px solid ${MI.ink}` }}>
              {[['템플릿 고르기', '완성된 청첩장을 둘러보고 마음에 드는 이야기 형식을 골라요'], ['이야기 채우기', '질문에 답하면 초안을 써 드려요 · 사진과 문구는 언제든 고칠 수 있어요'], ['공유하기', '카카오톡, 문자로 링크를 보내고 참석 응답을 한곳에서 확인해요']].map(([t, d], i) => (
                <li key={t} className="mi-grid" style={{ padding: '22px 0', borderBottom: `1px solid ${MI.line}`, alignItems: 'baseline', rowGap: 6 }}>
                  <span style={{ gridColumn: 'span 1', fontSize: 12, color: MI.ink3, fontVariantNumeric: 'tabular-nums' }}>0{i + 1}</span>
                  <span style={{ gridColumn: 'span 4', fontSize: 16, fontWeight: 600, letterSpacing: '-.02em' }}>{t}</span>
                  <span style={{ gridColumn: 'span 7', fontSize: 14, lineHeight: 1.55, color: MI.ink2, letterSpacing: '-.02em', wordBreak: 'keep-all' }}>{d}</span>
                </li>
              ))}
            </ol>
            <div style={{ gridColumn: '1 / -1' }}>
              <Link href="/templates" className="mi-btn mi-btn-ink" style={{ padding: '0 26px', height: 48, fontSize: 14 }}>청첩장 만들기</Link>
            </div>
          </section>
        ) : filteredInvitations.length === 0 ? (
          <section style={{ padding: 'clamp(48px, 8vw, 96px) 0', textAlign: 'center' }}>
            <p style={{ margin: 0, fontSize: 14, color: MI.ink2 }}>해당 템플릿의 청첩장이 없어요</p>
            <button type="button" onClick={() => setFilterType('all')} className="mi-link" style={{ marginTop: 14, background: 'none', border: 0, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, fontWeight: 500, color: MI.ink }}>
              전체 보기
            </button>
          </section>
        ) : (
          <section style={{ paddingTop: 'clamp(32px, 4.5vw, 52px)' }}>
            <div className="mi-cards">
              {filteredInvitations.map((invitation, idx) => {
                const daysInfo = calculateDaysLeft(invitation)
                const { coverImage, introTitle, introSubTitle, senderSide, postDrawerLongTerm, publicAutoClose, parentsCover, parentsNames } = parseInvitationContent(invitation.content)
                const displayImage = coverImage || invitation.main_image
                const templateName = getTemplateDisplayName(invitation.template_id, senderSide)
                const isParentsTemplate = invitation.template_id === 'narrative-parents' || invitation.template_id === 'parents' || invitation.template_id === 'parents-formal'
                // 결제완료 + 예식 다음날(Day 1)부터 → 예식 종료. 카드 액션을 잠그고 POST DRAWER 바로가기만 노출
                const isDrawerMode = !!invitation.is_paid && isPostDrawerActiveKST(invitation.wedding_date)
                // 장기보관 미신청 + 예식+30일 경과 → POST DRAWER 잠김 (서버 isPostDrawerLockedByExpiry 와 같은 기준, 데이터는 보존)
                const drawerLocked = isDrawerMode && !postDrawerLongTerm && isWeddingArchivedKST(invitation.wedding_date)
                const days = daysInfo && daysInfo.days > 0 ? daysInfo.days : null
                // 결제 청첩장: 링크 자동 종료를 켠 경우만 '공개 종료까지'(예식+30일), 아니면 링크가 닫히지 않으므로 '예식까지'
                const daysToWedding = days === null ? null : days - 30
                const daysText = days === null
                  ? ''
                  : !invitation.is_paid
                    ? `${days}일 후 자동 삭제`
                    : publicAutoClose
                      ? `공개 종료까지 D-${days}`
                      : daysToWedding !== null && daysToWedding > 0 ? `예식까지 D-${daysToWedding}` : ''
                const rsvpCount = invitation.rsvp_count || 0
                const editorHref =
                  invitation.template_id === 'narrative-parents' || invitation.template_id === 'parents'
                    ? `/editor/parents?id=${invitation.id}`
                    : invitation.template_id === 'narrative-exhibit' || invitation.template_id === 'exhibit'
                    ? `/editor/feed?id=${invitation.id}`
                    : invitation.template_id === 'narrative-thankyou'
                    ? `/editor/thank-you?id=${invitation.id}`
                    : invitation.template_id === 'narrative-the-simple'
                    ? `/editor/the-simple?id=${invitation.id}`
                    : invitation.template_id === 'narrative-phone'
                    ? `/editor/phone?id=${invitation.id}`
                    : invitation.template_id === 'narrative-classic'
                    ? `/editor/classic?id=${invitation.id}`
                    : invitation.template_id === 'narrative-essay'
                    ? `/editor/essay?id=${invitation.id}`
                    : `/editor?id=${invitation.id}`
                const secondary = !invitation.is_paid
                  ? { href: `/dashboard/payment?invitationId=${invitation.id}&templateId=${invitation.template_id}`, label: '워터마크 제거' }
                  : invitation.has_geunnal
                  ? { href: `/g/${invitation.slug || invitation.id}-g`, label: '모임 관리' }
                  : null

                return (
                  <article key={invitation.id} className="mi-card" style={{ animation: `miIn .6s ease ${Math.min(idx, 8) * 0.05}s both` }}>
                    {/* 미리보기 (누르면 미리보기 창) */}
                    <div
                      className="mi-img"
                      role="button"
                      tabIndex={0}
                      aria-label="미리보기"
                      onClick={() => setPreviewInvitation(invitation)}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPreviewInvitation(invitation) } }}
                      style={{ position: 'relative', aspectRatio: '9 / 16', borderRadius: 3, overflow: 'hidden', background: MI.img, outline: `1px solid ${MI.line}`, outlineOffset: -1, cursor: 'pointer' }}
                    >
                      {isParentsTemplate ? (
                        /* 혼주용(C안): 첫 화면처럼 사진 위 · 아래로 흰빛 · 영문 이름 */
                        <div className="absolute inset-0" style={{ background: '#FFFFFF' }}>
                          {parentsCover && <img src={parentsCover} alt="" className="absolute inset-0 w-full h-full object-cover" />}
                          <div className="absolute inset-x-0 bottom-0" style={{ height: '48%', background: 'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,.88) 52%, #FFFFFF 100%)' }} />
                          <div className="absolute inset-x-0 text-center" style={{ bottom: '9%', padding: '0 8%' }}>
                            <p style={{ margin: 0, fontFamily: "'Instrument Serif', 'EB Garamond', serif", fontSize: 'clamp(13px, 1.5vw, 19px)', lineHeight: 1.1, letterSpacing: '-.01em', color: '#1F1D1A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {parentsNames || `${invitation.groom_name} & ${invitation.bride_name}`}
                            </p>
                            {invitation.wedding_date && <p style={{ margin: '5px 0 0', fontSize: 9.5, color: '#8A8378', fontVariantNumeric: 'tabular-nums' }}>{formatDate(invitation.wedding_date)}</p>}
                          </div>
                        </div>
                      ) : displayImage ? (
                        /* 커버 이미지 + 인트로 문구 */
                        <>
                          <img src={displayImage} alt="청첩장 커버" className="absolute inset-0 w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/25 flex flex-col items-center justify-center text-center p-3">
                            {introSubTitle && <p className="mi-cover-sub text-white/80 mb-2">{introSubTitle}</p>}
                            {introTitle ? (
                              <h3 className="mi-cover-title text-white">{introTitle}</h3>
                            ) : !introSubTitle && (
                              <h3 className="mi-cover-title text-white">{invitation.groom_name} & {invitation.bride_name}</h3>
                            )}
                          </div>
                        </>
                      ) : (
                        /* 사진이 없을 때 */
                        <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-3" style={{ background: '#F7EFED' }}>
                          <h3 className="mi-cover-title" style={{ color: MI.ink }}>{invitation.groom_name} & {invitation.bride_name}</h3>
                          <p style={{ margin: '6px 0 0', fontSize: 11, color: MI.ink3 }}>{formatDate(invitation.wedding_date)}</p>
                        </div>
                      )}

                      {/* 사진 위: 왼쪽 위 템플릿, 아래 남은 기간 — 글자 라벨만 */}
                      <span className="mi-tpl" style={{ position: 'absolute', top: 10, left: 10, padding: '4px 7px', borderRadius: 2, background: 'rgba(255,250,249,.92)', color: MI.ink, fontSize: 10, fontWeight: 600, letterSpacing: '.08em', lineHeight: 1, whiteSpace: 'nowrap', maxWidth: 'calc(100% - 20px)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{templateName}</span>
                      {!isDrawerMode && daysText && (
                        <span className="mi-days" style={{ position: 'absolute', left: 10, bottom: 10, padding: '5px 8px', borderRadius: 2, background: 'rgba(31,28,25,.82)', color: '#FFF9F8', fontSize: 11, fontWeight: 500, letterSpacing: '-.01em', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
                          {daysText}
                        </span>
                      )}
                    </div>

                    {/* 정보 */}
                    <div className="mi-info">
                      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
                        {renameId === invitation.id ? (
                          <form
                            onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); saveRename(invitation.id) }}
                            onClick={(e) => e.stopPropagation()}
                            style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 }}
                          >
                            <input
                              id={`rename-${invitation.id}`}
                              autoFocus
                              value={renameValue}
                              maxLength={40}
                              onChange={(e) => setRenameValue(e.target.value)}
                              onKeyDown={(e) => { if (e.key === 'Escape') setRenameId(null) }}
                              placeholder={`${invitation.groom_name} & ${invitation.bride_name}`}
                              aria-label="청첩장 이름"
                              style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 600, letterSpacing: '-.02em', color: MI.ink, border: `1px solid ${MI.ink3}`, borderRadius: 4, padding: '5px 8px', outline: 'none', background: '#fff' }}
                            />
                            <button type="submit" disabled={renameSaving} style={{ fontSize: 12, fontWeight: 600, color: '#fff', background: MI.ink, border: 0, borderRadius: 4, padding: '7px 10px', cursor: 'pointer', whiteSpace: 'nowrap', opacity: renameSaving ? 0.6 : 1 }}>저장</button>
                            <button type="button" onClick={() => setRenameId(null)} style={{ fontSize: 12, color: MI.ink3, background: 'transparent', border: 0, padding: '7px 2px', cursor: 'pointer', whiteSpace: 'nowrap' }}>취소</button>
                          </form>
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                            <h3 style={{ margin: 0, fontSize: 'clamp(16px, 1.4vw, 18px)', fontWeight: 650, letterSpacing: '-.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {invitation.title || `${invitation.groom_name} & ${invitation.bride_name}`}
                            </h3>
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); setRenameValue(invitation.title || ''); setRenameId(invitation.id) }}
                              aria-label="청첩장 이름 바꾸기"
                              title="이름 바꾸기"
                              style={{ flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 26, height: 26, border: 0, background: 'transparent', color: MI.ink3, cursor: 'pointer', borderRadius: 4 }}
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M14 6l4 4" /></svg>
                            </button>
                          </div>
                        )}
                        {/* 장기보관을 신청한 결제 청첩장은 '결제완료' 대신 '서랍 보관 중' (은은한 브라운으로 구분) */}
                        <span style={{ fontSize: 12, fontWeight: 500, color: !invitation.is_paid ? MI.warn : postDrawerLongTerm ? MI.keep : MI.ink, whiteSpace: 'nowrap' }}>{!invitation.is_paid ? '미결제' : postDrawerLongTerm ? '서랍 보관 중' : '결제완료'}</span>
                      </div>
                      <p style={{ margin: '6px 0 0', fontSize: 12, color: MI.ink3, letterSpacing: '-.02em', fontVariantNumeric: 'tabular-nums' }}>
                        수정 {new Date(invitation.updated_at).toLocaleDateString('ko-KR')}
                        {rsvpCount > 0 && <> · 참석 응답 <span style={{ color: MI.ink2, fontWeight: 500 }}>{rsvpCount}명</span></>}
                      </p>
                      {/* 모바일: 사진 옆 한 줄 안내 */}
                      {!isDrawerMode && daysText && (
                        <p className="mi-short" style={{ margin: '10px 0 0', fontSize: 11.5, lineHeight: 1.45, color: invitation.is_paid ? MI.ink3 : MI.warn, letterSpacing: '-.02em' }}>
                          {invitation.is_paid ? daysText : `${days}일 후 자동 삭제돼요`}
                        </p>
                      )}
                      <p className="mi-note" style={{ margin: '10px 0 0', fontSize: 11.5, lineHeight: 1.45, color: MI.ink3, letterSpacing: '-.02em', wordBreak: 'keep-all' }}>
                        {!invitation.is_paid
                          ? '결제하지 않은 청첩장은 만든 날로부터 7일 후 자동 삭제돼요.'
                          : postDrawerLongTerm
                            ? (publicAutoClose
                              ? '장기보관 중이에요. 예식일로부터 30일 후 링크 공개만 종료되고, 방명록·하객 사진·메시지는 POST DRAWER에 계속 보관돼요.'
                              : '장기보관 중이에요. 방명록·하객 사진·메시지는 예식 30일 후에도 POST DRAWER에 계속 보관돼요.')
                            : (
                              <>
                                {/* 이미 잠긴 경우(예식+30일 경과)는 지금 상태를, 아니면 앞으로의 안내를 — 신청 링크는 이 문구 한 곳에만 */}
                                {drawerLocked
                                  ? '예식 후 30일이 지나 POST DRAWER가 잠겼어요. 장기보관을 신청하면 방명록·하객 사진·메시지를 다시 볼 수 있어요.'
                                  : `${publicAutoClose ? '예식일로부터 30일 후 링크 공개가 종료되고 POST DRAWER도 잠겨요.' : '예식일로부터 30일 후 POST DRAWER가 잠겨요.'} 장기보관을 신청하면 방명록·하객 사진·메시지를 계속 볼 수 있어요.`}{' '}
                                <a href={LONG_TERM_APPLY_URL} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} style={{ color: MI.ink2, fontWeight: 500, textDecoration: 'underline', textUnderlineOffset: 2, whiteSpace: 'nowrap' }}>장기보관 신청</a>
                              </>
                            )}
                      </p>
                    </div>

                    {/* 동작 */}
                    {isDrawerMode ? (
                      /* 예식 종료(결제완료 + 예식 다음날~): 편집·복제·공유·관리·삭제 모두 숨기고 POST DRAWER 바로가기만 */
                      <div className="mi-act" style={{ marginTop: 16 }}>
                        <button type="button" className="mi-btn mi-btn-ink" style={{ width: '100%' }} onClick={() => handleOpenPostDrawer(invitation)} disabled={openingDrawerId === invitation.id}>
                          {openingDrawerId === invitation.id ? '여는 중…' : 'POST DRAWER 열기'}
                        </button>
                        <p style={{ margin: '8px 0 0', fontSize: 11.5, color: MI.ink3 }}>예식이 끝나 편집·공유는 닫혔어요</p>
                      </div>
                    ) : (
                      <div className="mi-act" style={{ marginTop: 16 }}>
                        <div style={{ display: 'grid', gridTemplateColumns: secondary ? '1fr 1fr' : '1fr', gap: 6 }}>
                          <Link href={editorHref} className="mi-btn mi-btn-ink">편집하기</Link>
                          {secondary && <Link href={secondary.href} className="mi-btn mi-btn-line">{secondary.label}</Link>}
                        </div>
                        <div className="mi-sub">
                          <button type="button" onClick={() => setShareInvitation(invitation)}>공유</button>
                          <button type="button" onClick={() => setManageInvitation(invitation)}>관리</button>
                          <button type="button" onClick={() => handleDuplicate(invitation)} disabled={duplicatingId === invitation.id}>
                            {duplicatingId === invitation.id ? '복제 중…' : '복제'}
                          </button>
                          <button type="button" onClick={() => setDeleteId(invitation.id)} style={{ color: MI.warn }}>삭제</button>
                        </div>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          </section>
        )}
      </main>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>청첩장 삭제</DialogTitle>
            <DialogDescription>
              정말로 이 청첩장을 삭제하시겠습니까?<br />삭제된 청첩장은 복구할 수 없습니다.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>취소</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? '삭제 중...' : '삭제'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 미리보기 모달 */}
      <Dialog open={!!previewInvitation} onOpenChange={() => setPreviewInvitation(null)}>
        <DialogContent className="max-w-[430px] p-0 overflow-hidden max-h-[95vh]">
          <DialogTitle className="sr-only">청첩장 미리보기</DialogTitle>
          <div className="flex flex-col">
            {previewInvitation && !previewInvitation.is_paid && (
              <div className="bg-rose-50 px-4 py-3 text-center border-b">
                <p className="text-sm text-rose-600 font-medium">결제 후 워터마크가 제거됩니다</p>
              </div>
            )}
            <div className="relative w-full h-[85vh]">
              <Button variant="ghost" size="sm" onClick={() => setPreviewInvitation(null)} className="absolute top-2 right-2 z-10 bg-white/80 hover:bg-white">
                닫기
              </Button>
              {previewInvitation && (
                <iframe
                  src={
                    previewInvitation.template_id === 'narrative-parents' ||
                    previewInvitation.template_id === 'parents' ||
                    previewInvitation.template_id === 'parents-formal'
                      ? `/invite/${previewInvitation.id}`
                      : `/i/${previewInvitation.id}`
                  }
                  className="w-full h-full border-0"
                  title="청첩장 미리보기"
                />
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 공유 모달 */}
      <Dialog open={!!shareInvitation} onOpenChange={() => setShareInvitation(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>청첩장 공유</DialogTitle>
            <DialogDescription>
              {shareInvitation?.groom_name} & {shareInvitation?.bride_name}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5">
            <div>
              <p className="text-sm font-medium text-gray-700 mb-2">청첩장 링크</p>
              <div className="flex gap-2">
                <Input value={shareInvitation ? getInvitationUrl(shareInvitation) : ''} readOnly className="flex-1 text-sm" />
                <Button onClick={handleCopyLink} variant="outline" size="sm">
                  {copied ? '복사됨!' : '복사'}
                </Button>
              </div>
            </div>

            <div>
              <p className="text-sm font-medium text-gray-700 mb-2">공유하기</p>
              <div className="flex gap-2">
                <Button variant="outline" onClick={handleKakaoShare} className="flex-1">
                  <svg className="w-4 h-4 mr-1" viewBox="0 0 24 24" fill="#3C1E1E">
                    <path d="M12 3C6.477 3 2 6.463 2 10.691c0 2.643 1.765 4.966 4.412 6.286l-.893 3.27a.3.3 0 00.455.334l3.862-2.552c.67.097 1.357.148 2.055.148 5.523 0 10-3.463 10-7.777C22 6.463 17.523 3 12 3z" />
                  </svg>
                  카카오톡
                </Button>
                <Button variant="outline" onClick={handleSMSShare} className="flex-1">
                  <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                  </svg>
                  문자
                </Button>
              </div>
            </div>

            <div className="flex flex-col items-center pt-2 border-t">
              <p className="text-sm font-medium text-gray-700 mb-2">QR 코드</p>
              <canvas ref={qrCanvasRef} className="rounded-lg border" />
              <Button variant="outline" onClick={handleDownloadQR} className="mt-2" size="sm">
                <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                QR 다운로드
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 관리 모달 (탭) */}
      <Dialog open={!!manageInvitation} onOpenChange={() => setManageInvitation(null)}>
        <DialogContent className="mi-tight max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-left" style={{ fontFamily: MI_FONT, color: MI.ink }}>
              <span className="block text-[11px] font-medium tracking-[.14em] mb-1.5" style={{ color: MI.ink3 }}>청첩장 관리</span>
              <span className="block text-[19px] font-semibold tracking-[-.02em]">{manageInvitation?.groom_name} · {manageInvitation?.bride_name}</span>
            </DialogTitle>
          </DialogHeader>

          {/* 방문자 수 — 같은 사람은 하루 한 번만 셈 */}
          <div className="flex items-baseline gap-2 pb-4" style={{ fontFamily: MI_FONT, borderBottom: `1px solid ${MI.line}` }}>
            <span className="text-[12.5px]" style={{ color: MI.ink2 }}>조회수</span>
            <span className="text-[26px] font-semibold tabular-nums tracking-[-.03em] leading-none ml-auto" style={{ color: MI.ink }}>{manageVisitors ? manageVisitors.total : '–'}</span>
            <span className="text-[12.5px]" style={{ color: MI.ink2 }}>회</span>
            <span className="text-[12px] tabular-nums pl-2.5 ml-0.5" style={{ color: MI.ink3, borderLeft: `1px solid ${MI.line}` }}>오늘 {manageVisitors ? manageVisitors.today : '–'}</span>
          </div>

          <Tabs defaultValue="rsvp" className="flex-1 overflow-hidden flex flex-col">
            <TabsList className="mi-mtabs w-full justify-start gap-5 h-auto p-0 bg-transparent rounded-none" style={{ fontFamily: MI_FONT, borderBottom: `1px solid ${MI.line}` }}>
              <TabsTrigger value="rsvp">참석 여부 <span className="tabular-nums" style={{ color: MI.ink3 }}>{rsvpSummary.total}</span></TabsTrigger>
              <TabsTrigger value="guestbook">방명록 <span className="tabular-nums" style={{ color: MI.ink3 }}>{guestbookData.length}</span></TabsTrigger>
              {!!manageInvitation?.is_paid && (
                <TabsTrigger value="deardrawer">데이드로어</TabsTrigger>
              )}
            </TabsList>

            {isLoadingManageData ? (
              <div className="flex-1 flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-rose-200 border-t-rose-600" />
              </div>
            ) : (
              <>
                {/* RSVP 탭 */}
                <TabsContent value="rsvp" className="flex-1 overflow-auto mt-4">
                  <div className="space-y-4">
                    {/* 요약 카드 */}
                    <div className="grid grid-cols-4" style={{ fontFamily: MI_FONT }}>
                      {([
                        ['참석', rsvpSummary.attending, ''],
                        ['불참', rsvpSummary.notAttending, ''],
                        ['미정', rsvpSummary.pending, ''],
                        ['식사 인원', rsvpSummary.totalGuests, '명'],
                      ] as const).map(([label, n, unit], i) => (
                        <div key={label} className="py-1" style={{ paddingLeft: i ? 14 : 0, borderLeft: i ? `1px solid ${MI.line}` : 'none' }}>
                          <p className="text-[11.5px] mb-1" style={{ color: MI.ink3 }}>{label}</p>
                          <p className="text-[22px] font-semibold tabular-nums tracking-[-.03em] leading-none" style={{ color: MI.ink }}>
                            {n}<span className="text-[12px] font-normal ml-0.5" style={{ color: MI.ink2 }}>{unit}</span>
                          </p>
                        </div>
                      ))}
                    </div>

                    {/* 참석률 프로그레스 바 */}
                    {rsvpSummary.total > 0 && (
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium text-gray-600">
                            참석률 {Math.round((rsvpSummary.attending / rsvpSummary.total) * 100)}%
                          </span>
                          <span className="text-xs text-gray-400">
                            {rsvpSummary.attending}/{rsvpSummary.total}
                          </span>
                        </div>
                        <div className="w-full h-[3px] rounded-full" style={{ background: MI.line }}>
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${(rsvpSummary.attending / rsvpSummary.total) * 100}%`, background: MI.ink }}
                          />
                        </div>
                      </div>
                    )}

                    {/* 신랑측/신부측 분리 */}
                    {(rsvpSummary.groomSide > 0 || rsvpSummary.brideSide > 0) && (
                      <div className="flex items-center justify-center gap-4 text-xs text-gray-600">
                        <span>
                          신랑측 <span className="font-semibold">{rsvpSummary.groomSide}명</span>
                          <span className="text-gray-400">({rsvpSummary.groomSideGuests}명)</span>
                        </span>
                        <span className="text-gray-300">|</span>
                        <span>
                          신부측 <span className="font-semibold">{rsvpSummary.brideSide}명</span>
                          <span className="text-gray-400">({rsvpSummary.brideSideGuests}명)</span>
                        </span>
                      </div>
                    )}

                    {/* 필터 탭 + CSV */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex gap-3 overflow-x-auto flex-1">
                        {([
                          { key: 'all' as const, label: '전체', count: rsvpData.length },
                          { key: 'attending' as const, label: '참석', count: rsvpSummary.attending },
                          { key: 'not_attending' as const, label: '불참', count: rsvpSummary.notAttending },
                          { key: 'pending' as const, label: '미정', count: rsvpSummary.pending },
                          ...(rsvpSummary.groomSide > 0 || rsvpSummary.brideSide > 0 ? [
                            { key: 'groom' as const, label: '신랑측', count: rsvpSummary.groomSide },
                            { key: 'bride' as const, label: '신부측', count: rsvpSummary.brideSide },
                          ] : []),
                        ]).map((tab) => (
                          <button
                            key={tab.key}
                            onClick={() => setRsvpFilter(tab.key)}
                            className="flex-shrink-0 px-1 py-1 text-[12.5px] transition-colors"
                            style={{ fontFamily: MI_FONT, color: rsvpFilter === tab.key ? MI.ink : MI.ink3, fontWeight: rsvpFilter === tab.key ? 600 : 400, borderBottom: `1.5px solid ${rsvpFilter === tab.key ? MI.ink : 'transparent'}` }}
                          >
                            {tab.label} <span className="tabular-nums">{tab.count}</span>
                          </button>
                        ))}
                      </div>
                      <button type="button" onClick={handleExportRSVP} className="flex-shrink-0 text-[12px] underline underline-offset-2" style={{ fontFamily: MI_FONT, color: MI.ink2 }}>
                        CSV 받기
                      </button>
                    </div>

                    {/* 검색 + 정렬 */}
                    <div className="flex gap-2">
                      <div className="flex-1 relative">
                        <svg
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400"
                          fill="none" stroke="currentColor" viewBox="0 0 24 24"
                        >
                          <circle cx="11" cy="11" r="8" strokeWidth={2} />
                          <line x1="21" y1="21" x2="16.65" y2="16.65" strokeWidth={2} />
                        </svg>
                        <Input
                          placeholder="이름 검색"
                          value={rsvpSearch}
                          onChange={(e) => setRsvpSearch(e.target.value)}
                          className="pl-8 h-9 text-[12.5px] rounded-lg shadow-none"
                          style={{ borderColor: MI.line }}
                        />
                      </div>
                      <select
                        value={rsvpSort}
                        onChange={(e) => setRsvpSort(e.target.value as 'date' | 'name' | 'count')}
                        className="h-9 px-2 text-[12.5px] border rounded-lg bg-white"
                        style={{ borderColor: MI.line, color: MI.ink2 }}
                      >
                        <option value="date">최신순</option>
                        <option value="name">이름순</option>
                        <option value="count">인원순</option>
                      </select>
                    </div>

                    {/* RSVP 목록 */}
                    {filteredRsvpData.length > 0 ? (
                      <div className="space-y-2 max-h-[300px] overflow-y-auto">
                        {filteredRsvpData.map((r) => (
                          <div key={r.id} className="p-3 bg-gray-50 rounded-lg">
                            <div className="flex items-start justify-between">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-sm text-gray-900">{r.guest_name}</span>
                                  {r.side && (
                                    <span className="text-[10px] text-gray-400">
                                      {r.side === 'groom' ? '신랑측' : '신부측'}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 mt-1">
                                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium ${getAttendanceColor(r.attendance)}`}>
                                    {getAttendanceLabel(r.attendance)}
                                    {r.attendance === 'attending' && r.guest_count > 0 && ` ${r.guest_count}명`}
                                  </span>
                                  <span className="text-[10px] text-gray-400">
                                    {new Date(r.created_at).toLocaleDateString('ko-KR')}
                                  </span>
                                </div>
                              </div>
                              <button
                                onClick={() => setDeletingRsvpId(r.id)}
                                className="p-1 text-gray-300 hover:text-red-400 transition-colors flex-shrink-0"
                                title="삭제"
                              >
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                                  <polyline points="3 6 5 6 21 6" />
                                  <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                                </svg>
                              </button>
                            </div>
                            {r.message && (
                              <p className="text-xs text-gray-500 mt-2">&ldquo;{r.message}&rdquo;</p>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-center py-10 text-[13px]" style={{ fontFamily: MI_FONT, color: MI.ink3 }}>
                        {rsvpSearch || rsvpFilter !== 'all' ? '검색 결과가 없어요' : '아직 참석 여부를 보낸 하객이 없어요'}
                      </p>
                    )}
                  </div>
                </TabsContent>

                {/* 방명록 탭 */}
                <TabsContent value="guestbook" className="flex-1 overflow-auto mt-4">
                  <div className="space-y-3" style={{ fontFamily: MI_FONT }}>
                    <div className="flex justify-between items-baseline">
                      <p className="text-[12.5px]" style={{ color: MI.ink3 }}>메시지 <span className="tabular-nums" style={{ color: MI.ink }}>{guestbookData.length}</span>개</p>
                      <button type="button" onClick={handleExportGuestbook} className="text-[12px] underline underline-offset-2" style={{ color: MI.ink2 }}>
                        CSV 받기
                      </button>
                    </div>

                    {guestbookData.length > 0 ? (
                      <ul className="max-h-[380px] overflow-y-auto" style={{ borderTop: `1px solid ${MI.line}` }}>
                        {guestbookData.map((msg) => (
                          <li key={msg.id} className="py-3" style={{ borderBottom: `1px solid ${MI.line}` }}>
                            <div className="flex items-baseline gap-2">
                              <span className="text-[13.5px] font-semibold" style={{ color: MI.ink }}>{msg.guest_name}</span>
                              <span className="text-[11.5px] tabular-nums" style={{ color: MI.ink3 }}>{new Date(msg.created_at).toLocaleDateString('ko-KR')}</span>
                              <button
                                type="button"
                                onClick={() => handleDeleteGuestbookMessage(msg.id)}
                                disabled={deletingMessageId === msg.id}
                                className="ml-auto text-[11.5px] disabled:opacity-40"
                                style={{ color: MI.ink3 }}
                              >
                                {deletingMessageId === msg.id ? '지우는 중…' : '삭제'}
                              </button>
                            </div>
                            <p className="text-[13px] mt-1 whitespace-pre-line break-keep" style={{ color: MI.ink2 }}>{msg.message}</p>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-center py-10 text-[13px]" style={{ color: MI.ink3 }}>아직 방명록 메시지가 없어요</p>
                    )}
                  </div>
                </TabsContent>

                {/* 데이드로어 탭 */}
                {!!manageInvitation?.is_paid && (
                  <TabsContent value="deardrawer" className="flex-1 overflow-auto mt-4">
                    <div className="space-y-6">
                      {/* 데이드로어 소개 */}
                      <div className="bg-violet-50 rounded-xl p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-8 h-8 bg-violet-100 rounded-full flex items-center justify-center">
                            <svg className="w-4 h-4 text-violet-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                            </svg>
                          </div>
                          <h3 className="font-semibold text-violet-900">데이드로어 비밀번호 관리</h3>
                        </div>
                        <p className="text-xs text-violet-700">
                          데이드로어 모임 관리 앱의 4자리 비밀번호를 재설정할 수 있습니다.
                          비밀번호만 변경되며, 모임/게스트/제출 데이터는 그대로 유지됩니다.
                        </p>
                      </div>

                      {isLoadingDeardrawer ? (
                        <div className="flex items-center justify-center py-8">
                          <div className="animate-spin rounded-full h-6 w-6 border-2 border-violet-200 border-t-violet-600" />
                        </div>
                      ) : !deardrawerStatus?.hasPage ? (
                        <div className="text-center py-8">
                          <p className="text-gray-400 text-sm">연결된 데이드로어 페이지가 없습니다</p>
                          <p className="text-gray-400 text-xs mt-1">모임 관리 버튼을 눌러 먼저 데이드로어 페이지를 생성해주세요</p>
                        </div>
                      ) : (
                        <>
                          {/* 현재 상태 */}
                          <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                            <div className={`w-2.5 h-2.5 rounded-full ${deardrawerStatus.hasPassword ? 'bg-green-500' : 'bg-yellow-500'}`} />
                            <span className="text-sm text-gray-700">
                              {deardrawerStatus.hasPassword ? '비밀번호가 설정되어 있습니다' : '비밀번호가 아직 설정되지 않았습니다'}
                            </span>
                          </div>

                          {/* 성공 메시지 */}
                          {resetSuccess && (
                            <div className="flex items-center gap-2 p-3 bg-green-50 border border-green-200 rounded-lg">
                              <svg className="w-5 h-5 text-green-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                              <span className="text-sm text-green-700">비밀번호가 성공적으로 재설정되었습니다</span>
                            </div>
                          )}

                          {/* 비밀번호 리셋 UI */}
                          {resetStep === 'idle' ? (
                            <Button
                              onClick={() => {
                                setResetStep('enter')
                                setResetSuccess(false)
                                setTimeout(() => resetPinRefs[0].current?.focus(), 100)
                              }}
                              className="w-full bg-violet-600 hover:bg-violet-700 text-white"
                            >
                              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                              </svg>
                              비밀번호 재설정
                            </Button>
                          ) : (
                            <div className="bg-white border border-gray-200 rounded-xl p-6">
                              <p className="text-center text-sm text-gray-600 mb-4">
                                {resetStep === 'enter'
                                  ? '새로운 4자리 비밀번호를 입력해주세요'
                                  : '확인을 위해 한 번 더 입력해주세요'}
                              </p>

                              {/* PIN 입력 */}
                              <div className="flex gap-3 justify-center mb-4">
                                {(resetStep === 'confirm' ? confirmResetPin : resetPin).map((digit, index) => (
                                  <input
                                    key={`${resetStep}-${index}`}
                                    ref={resetStep === 'confirm' ? confirmPinRefs[index] : resetPinRefs[index]}
                                    type="password"
                                    inputMode="numeric"
                                    maxLength={1}
                                    value={digit}
                                    onChange={(e) => handleResetPinChange(index, e.target.value, resetStep === 'confirm')}
                                    onKeyDown={(e) => handleResetPinKeyDown(index, e, resetStep === 'confirm')}
                                    className="w-12 h-12 text-center text-xl font-bold border-2 border-gray-200 rounded-lg focus:border-violet-500 focus:outline-none transition-colors"
                                    disabled={isResettingPassword}
                                  />
                                ))}
                              </div>

                              {/* 단계 표시 */}
                              <div className="flex justify-center gap-2 mb-3">
                                <div className={`w-2 h-2 rounded-full ${resetStep === 'enter' ? 'bg-violet-500' : 'bg-gray-200'}`} />
                                <div className={`w-2 h-2 rounded-full ${resetStep === 'confirm' ? 'bg-violet-500' : 'bg-gray-200'}`} />
                              </div>

                              {/* 에러 */}
                              {resetError && (
                                <p className="text-center text-sm text-red-500 mb-3">{resetError}</p>
                              )}

                              {/* 버튼 */}
                              <div className="flex gap-2">
                                <Button
                                  variant="outline"
                                  onClick={() => {
                                    setResetStep('idle')
                                    setResetPin(['', '', '', ''])
                                    setConfirmResetPin(['', '', '', ''])
                                    setResetError('')
                                  }}
                                  className="flex-1"
                                  disabled={isResettingPassword}
                                >
                                  취소
                                </Button>
                                <Button
                                  onClick={handleResetPassword}
                                  disabled={isResettingPassword || (resetStep === 'enter' ? resetPin.join('').length !== 4 : confirmResetPin.join('').length !== 4)}
                                  className="flex-1 bg-violet-600 hover:bg-violet-700 text-white"
                                >
                                  {isResettingPassword
                                    ? '처리 중...'
                                    : resetStep === 'enter'
                                      ? '다음'
                                      : '재설정 완료'}
                                </Button>
                              </div>

                              {/* 확인 단계에서 뒤로 */}
                              {resetStep === 'confirm' && !isResettingPassword && (
                                <button
                                  onClick={() => {
                                    setResetStep('enter')
                                    setConfirmResetPin(['', '', '', ''])
                                    setResetError('')
                                    setTimeout(() => resetPinRefs[0].current?.focus(), 100)
                                  }}
                                  className="w-full mt-2 py-1.5 text-xs text-violet-500 hover:text-violet-600 transition-colors"
                                >
                                  이전으로
                                </button>
                              )}
                            </div>
                          )}

                          {/* 모임 관리 바로가기 */}
                          <div className="border-t pt-4">
                            <Link href={`/g/${manageInvitation?.slug || manageInvitation?.id}-g`}>
                              <Button variant="outline" className="w-full text-sm">
                                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                </svg>
                                데이드로어 모임 관리 페이지 열기
                              </Button>
                            </Link>
                          </div>
                        </>
                      )}
                    </div>
                  </TabsContent>
                )}
              </>
            )}
          </Tabs>

          <Link
            href={`/dashboard/${manageInvitation?.id}`}
            className="flex items-center justify-center gap-1.5 w-full py-3 text-[13px] font-medium rounded-lg transition-colors mt-3 hover:bg-black/[.03]"
            style={{ fontFamily: MI_FONT, color: MI.ink, border: `1px solid ${MI.line}` }}
          >
            상세보기
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </Link>
        </DialogContent>
      </Dialog>

      {/* RSVP 삭제 확인 Dialog */}
      <Dialog open={!!deletingRsvpId} onOpenChange={() => setDeletingRsvpId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>RSVP 응답 삭제</DialogTitle>
            <DialogDescription>
              이 RSVP 응답을 삭제하시겠습니까?<br />삭제된 응답은 복구할 수 없습니다.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingRsvpId(null)}>취소</Button>
            <Button variant="destructive" onClick={() => deletingRsvpId && handleDeleteRsvp(deletingRsvpId)}>
              삭제
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 모바일 플로팅 버튼 */}
      <div className="fixed bottom-6 right-6 md:hidden z-40">
        <Link href="/templates">
          <Button
            size="lg"
            className="rounded-full w-14 h-14 p-0 bg-black hover:bg-gray-800 shadow-2xl hover:scale-110 transition-all"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </Button>
        </Link>
      </div>
    </>
  )
}
