'use client'
// 감사장 에디터 화면 — 기존 감사장 에디터와 같은 틀(머리줄 · 미리보기 · 모바일 분할 화면 · 공유 · 나가기 확인)
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/components/providers/AuthProvider'
import { Button } from '@/components/ui/button'
import ShareModal from '@/components/share/ShareModal'
import { useSplitDrag } from '@/components/editor/useSplitDrag'
import AppleEditorStyle, { useAppleLook, SplitGrabberBar } from '@/components/editor/AppleEditorStyle'
import { useThankYouDocStore } from '@/store/thankYou/docStore'
import { DESIGN_SPECS } from '@/components/thank-you/designs/registry'
import { canvasBlob, renderChannel } from '@/lib/thank-you/share/render'
import { channelKey, kakaoImage, kakaoRatio } from '@/lib/thank-you/share/final'
import type { ThankYouDesignId } from '@/lib/thank-you/schema'
import { uploadImage } from '@/lib/imageUpload'
import { isThankYouEditClosed, THANKYOU_EDIT_CLOSED_MESSAGE } from '@/lib/weddingLifecycle'
import { SHARE_DESCRIPTION_DEFAULT, shareTitleDefault } from '@/lib/thank-you/text'
import StudioPreview from './StudioPreview'
import StudioWizard from './StudioWizard'

const DRAFT_KEY = (id: string | null) => `thankyou-studio-draft:${id || 'new'}`
const LOGIN_DRAFT_KEY = 'editor_draft_thankyou_studio'

export default function ThankYouStudio() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { user, status } = useAuth()
  const editId = searchParams.get('id')
  const urlSlug = searchParams.get('slug')
  const urlDesign = searchParams.get('design') as ThankYouDesignId | null
  const urlColor = searchParams.get('color')
  // 결혼식 후 7일이 지난 감사장 — 보기만 (저장 막음)
  const [editClosed, setEditClosed] = useState(false)
  const isAdminMode = searchParams.get('admin') === 'true'

  const { doc, isDirty, isSaving, setIsDirty, setIsSaving, load, newDoc, toSavePayload } = useThankYouDocStore()

  const [invitationId, setInvitationId] = useState<string | null>(editId)
  const [savedSlug, setSavedSlug] = useState<string | null>(urlSlug)
  const [isLoading, setIsLoading] = useState(!!editId)
  const [isPreviewOpen, setIsPreviewOpen] = useState(false)
  const [isShareOpen, setIsShareOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [viewportW, setViewportW] = useState(1400)
  const [isExitOpen, setIsExitOpen] = useState(false)
  const [draft, setDraft] = useState<{ savedAt: number; content: string } | null>(null)
  const appleLook = useAppleLook(searchParams)
  const { splitRatio, splitPressed, startSplitDrag, splitAreaStyle, canvasRef } = useSplitDrag(appleLook)
  const serverUpdatedAt = useRef(0)

  const adminHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' }
    if (isAdminMode) { const pw = localStorage.getItem('admin_password'); if (pw) h['x-admin-password'] = pw }
    return h
  }, [isAdminMode])

  // 불러오기 — 기존 감사장이면 서버에서, 새 감사장이면 새 문서 (로그인 후 돌아오면 임시 보관본 복원)
  const initFor = useRef<string | null>(null)
  useEffect(() => {
    if (status === 'loading') return
    // 로그인 상태를 다시 확인할 때마다 처음부터 다시 불러오지 않도록 — 같은 감사장은 한 번만
    const key = editId || 'new'
    if (initFor.current === key) return
    initFor.current = key
    if (!editId) {
      const pending = sessionStorage.getItem(LOGIN_DRAFT_KEY)
      if (pending) { sessionStorage.removeItem(LOGIN_DRAFT_KEY); try { load(JSON.parse(pending)); setIsDirty(true); return } catch { /* 형식 다름 */ } }
      const valid = urlDesign && DESIGN_SPECS.some(d => d.id === urlDesign && d.ready) ? urlDesign : undefined
      newDoc(valid)
      // 템플릿 미리보기에서 고른 컬러 (ALBUM 은 포인트 컬러, 나머지는 팔레트)
      if (valid && urlColor && (valid === 'album' ? /^#[0-9a-f]{6}$/i : /^[a-z]+$/).test(urlColor)) useThankYouDocStore.getState().updateDesign({ [valid === 'album' ? 'accentColor' : 'palette']: urlColor })
      return
    }
    setIsLoading(true)
    fetch(`/api/invitations/${editId}`, { headers: adminHeaders() })
      .then(r => r.json() as Promise<{ invitation?: { content?: string; slug?: string; updated_at?: string; wedding_date?: string | null } }>)
      .then(({ invitation }) => {
        if (!invitation) return
        if (invitation.slug) setSavedSlug(invitation.slug)
        setEditClosed(!isAdminMode && isThankYouEditClosed(invitation.wedding_date))
        serverUpdatedAt.current = invitation.updated_at ? Date.parse(invitation.updated_at.replace(' ', 'T') + (invitation.updated_at.includes('Z') ? '' : 'Z')) || 0 : 0
        try { load(invitation.content ? JSON.parse(invitation.content) : {}, invitation.wedding_date) } catch { load({}) }
      })
      .catch(() => {})
      .finally(() => setIsLoading(false))
  }, [editId, status, load, newDoc, adminHeaders, urlDesign, urlColor, isAdminMode, setIsDirty])

  // 저장하지 않은 작업 자동 보관 — 창을 닫거나 오류가 나도 다시 열면 복원할 수 있게
  useEffect(() => {
    if (isLoading) return
    try {
      const raw = localStorage.getItem(DRAFT_KEY(invitationId))
      if (raw) { const d = JSON.parse(raw) as { savedAt: number; content: string }; if (d.savedAt > serverUpdatedAt.current) setDraft(d) }
    } catch { /* 저장소 사용 불가 */ }
  }, [isLoading, invitationId])
  useEffect(() => {
    if (!isDirty) return
    const t = setTimeout(() => { try { localStorage.setItem(DRAFT_KEY(invitationId), JSON.stringify({ savedAt: Date.now(), content: toSavePayload() })) } catch { /* 저장소 사용 불가 */ } }, 800)
    return () => clearTimeout(t)
  }, [doc, isDirty, invitationId, toSavePayload])

  // 나가기 방지
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (isDirty) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [isDirty])
  useEffect(() => {
    if (!isDirty) return
    window.history.pushState(null, '', window.location.href)
    const pop = () => { window.history.pushState(null, '', window.location.href); setIsExitOpen(true) }
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [isDirty])

  useEffect(() => {
    const f = () => { setViewportW(window.innerWidth); setIsMobile(window.innerWidth < 640) }
    f(); window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  const previewScale = viewportW >= 768 ? 1 : Math.max(0.6, (viewportW - 340) / 440)
  const previewColW = Math.round(360 * previewScale + 80)

  // 카카오톡 · URL 링크 이미지 — 채널마다 (템플릿 사용 / 사진만) 그려 올림. 그림에 들어가는 내용이 바뀐 것만 다시 만듦
  const ensureShareImages = async (id: string | null) => {
    const { doc: d, updateMeta } = useThankYouDocStore.getState()
    const up = (b: Blob, n: string) => uploadImage(new File([b], n, { type: 'image/jpeg' }), { invitationId: id || undefined })
    await Promise.all((['kakao', 'link'] as const).map(async (ch) => {
      const key = channelKey(d, ch)
      if (d.meta[`${ch}Key`] === key && d.meta[`${ch}Image`]) return
      try {
        const b = await canvasBlob(await renderChannel(d, ch))
        const r = b && await up(b, `share-${ch}.jpg`)
        if (r && r.success && r.webUrl) updateMeta({ [`${ch}Image`]: r.webUrl, [`${ch}Key`]: key })
      } catch { /* 공유 이미지는 없어도 저장은 계속 — 사진으로 대신 */ }
    }))
  }

  const handleSave = async () => {
    if (!user && !isAdminMode) {
      try { sessionStorage.setItem(LOGIN_DRAFT_KEY, toSavePayload()) } catch { /* 무시 */ }
      router.push(`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`)
      throw new Error('로그인이 필요합니다.')
    }
    const c = doc.common
    if (editClosed) { alert(THANKYOU_EDIT_CLOSED_MESSAGE); throw new Error(THANKYOU_EDIT_CLOSED_MESSAGE) }
    if (!c.groom.name.trim() || !c.bride.name.trim()) { alert('신랑 · 신부 이름을 입력해주세요.'); throw new Error('이름 없음') }
    setIsSaving(true)
    try {
      await ensureShareImages(invitationId)
      const payload: Record<string, unknown> = {
        template_id: 'narrative-thankyou',
        groom_name: c.groom.fullName || c.groom.name,
        bride_name: c.bride.fullName || c.bride.name,
        wedding_date: c.weddingDate,
        wedding_time: c.weddingTime || '',
        content: toSavePayload(),
      }
      if (!invitationId && urlSlug) payload.slug = urlSlug
      const res = await fetch(invitationId ? `/api/invitations/${invitationId}` : '/api/invitations', {
        method: invitationId ? 'PUT' : 'POST', headers: adminHeaders(), body: JSON.stringify(payload),
      })
      const j = await res.json() as { error?: string; invitation?: { id: string; slug?: string } }
      if (!res.ok) throw new Error(j.error || '저장에 실패했습니다.')
      try { localStorage.removeItem(DRAFT_KEY(invitationId)) } catch { /* 무시 */ }
      if (!invitationId && j.invitation?.id) {
        initFor.current = j.invitation.id   // 주소에 id 가 붙어도 다시 불러오지 않음 (지금 화면이 최신)
        setInvitationId(j.invitation.id)
        if (j.invitation.slug) setSavedSlug(j.invitation.slug)
        window.history.replaceState({}, '', `/editor/thank-you?id=${j.invitation.id}${isAdminMode ? '&admin=true' : ''}`)
      }
      setIsDirty(false)
      setDraft(null)
    } catch (e) {
      alert(e instanceof Error ? e.message : '저장에 실패했습니다.')
      throw e
    } finally {
      setIsSaving(false)
    }
  }

  const handleSlugChange = async (s: string) => {
    if (!invitationId) throw new Error('저장 후 주소를 변경할 수 있습니다.')
    const res = await fetch(`/api/invitations/${invitationId}/slug`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug: s }) })
    if (!res.ok) { const j = await res.json() as { error?: string }; throw new Error(j.error || '주소 변경에 실패했습니다.') }
    setSavedSlug(s)
  }

  if (status === 'unauthenticated' && editId && !isAdminMode) {
    router.replace(`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`)
    return null
  }
  if (status === 'loading' || (editId && isLoading)) {
    return <div className="ed-ui h-screen flex items-center justify-center theme-neu"><div className="animate-spin rounded-full h-6 w-6 border border-[#A37E69]/30 border-t-[#A37E69]" /></div>
  }

  const wizard = <StudioWizard invitationId={invitationId} slug={savedSlug || invitationId} onSave={handleSave} onSlugChange={handleSlugChange} />

  return (
    <div className={`ed-ui h-screen flex flex-col theme-neu${appleLook && isMobile ? ' ed-apple' : ''}`}>
      <AppleEditorStyle />
      <header className="h-12 sm:h-14 editor-header flex items-center justify-between px-3 sm:px-6 shrink-0">
        <div className="flex items-center gap-2 sm:gap-4">
          <Link href="/"><img src="/logo.png" alt="Dear Drawer" className="h-5 sm:h-6 w-auto" /></Link>
          <div className="hidden sm:block h-4 w-px bg-gray-200" />
          <span className="hidden sm:inline text-sm text-gray-400 font-light tracking-wide">모바일 감사장{isDirty && <span className="ml-2 text-gray-600">* 미저장</span>}</span>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <Button variant="outline" size="sm" onClick={() => setIsPreviewOpen(true)} className="neu-btn text-gray-600 text-xs tracking-wide">
            <svg className="w-4 h-4 sm:mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
            <span className="hidden sm:inline">미리보기</span>
          </Button>
          <Button variant="outline" size="sm" onClick={() => (invitationId ? setIsShareOpen(true) : alert('공유하려면 먼저 저장해주세요.'))} className="hidden sm:flex neu-btn text-gray-600 text-xs tracking-wide">공유</Button>
          <Button size="sm" disabled={isSaving} onClick={() => handleSave().catch(() => {})} className="neu-btn-primary rounded-xl text-xs tracking-wide">
            {isSaving ? <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" /> : <span>저장</span>}
          </Button>
        </div>
      </header>

      {editClosed && (
        <div className="shrink-0 px-4 py-2.5 bg-gray-50 border-b border-gray-200">
          <span className="text-xs text-gray-600">{THANKYOU_EDIT_CLOSED_MESSAGE}</span>
        </div>
      )}
      {draft && (
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-2.5 bg-amber-50 border-b border-amber-100">
          <span className="text-xs text-amber-800">저장하지 않은 작업이 있어요</span>
          <div className="flex gap-2">
            <button className="text-xs px-3 py-1.5 rounded-lg bg-white border border-amber-200 text-amber-800" onClick={() => { try { load(JSON.parse(draft.content)); setIsDirty(true) } catch { /* 형식 다름 */ } setDraft(null) }}>불러오기</button>
            <button className="text-xs px-3 py-1.5 rounded-lg text-amber-700" onClick={() => { try { localStorage.removeItem(DRAFT_KEY(invitationId)) } catch { /* 무시 */ } setDraft(null) }}>지우기</button>
          </div>
        </div>
      )}

      <div id="thankyou-editor-scroll-container" className="flex-1 overflow-y-scroll editor-scroll-area">
        <div className="w-full max-w-[1400px] mx-auto">
          <div className={`flex ${isMobile ? 'flex-col' : ''}`} style={isMobile ? { height: `calc(100dvh - 48px${draft ? ' - 44px' : ''})` } : undefined}>
            {!isMobile && (
              <div className="sticky top-0 overflow-hidden editor-panel m-4 mr-0 flex flex-col justify-center items-center" style={{ width: previewColW, minWidth: previewColW, height: 'calc(100vh - 88px)' }}>
                <div className="w-[360px] shadow-2xl bg-white overflow-hidden border border-gray-200" style={{ height: 710, transform: `scale(${previewScale})`, transformOrigin: 'center top' }}>
                  <StudioPreview />
                </div>
              </div>
            )}
            {isMobile && (
              <div ref={canvasRef} className="ed-canvas w-full flex flex-col items-center relative overflow-hidden" style={{ ...splitAreaStyle(), flexShrink: 0, transform: 'translateZ(0)' }}>
                <div className="ed-preview w-[320px] shadow-2xl bg-white overflow-hidden border border-gray-200 flex-1" style={{ maxHeight: splitRatio >= 100 ? undefined : 630 }}>
                  <StudioPreview />
                </div>
              </div>
            )}
            {isMobile && (
              <div
                className="ed-grabber w-full flex items-center justify-center bg-gray-100 border-y border-gray-200 cursor-row-resize touch-none select-none"
                style={{ height: 20, flexShrink: 0 }}
                onTouchStart={(e) => startSplitDrag(e.touches[0].clientY, true)}
                onMouseDown={(e) => startSplitDrag(e.clientY)}
              >
                <SplitGrabberBar apple={appleLook} pressed={splitPressed} />
              </div>
            )}
            <div className={isMobile ? 'ed-sheet w-full' : 'flex-1 flex flex-col overflow-hidden editor-panel m-4'} style={isMobile ? { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' } : { height: 'calc(100vh - 88px)' }}>
              {wizard}
            </div>
          </div>
        </div>
      </div>

      {isPreviewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <button onClick={() => setIsPreviewOpen(false)} className="absolute top-6 right-6 z-10 p-2 rounded-full bg-white/10 hover:bg-white/20" aria-label="닫기">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
          <div className="w-[375px] bg-gray-900 rounded-[50px] p-3 shadow-2xl border border-gray-700">
            <div className="rounded-[40px] overflow-hidden bg-white relative" style={{ height: 812 }}>
              <StudioPreview />
            </div>
          </div>
        </div>
      )}

      {invitationId && (
        <ShareModal
          open={isShareOpen}
          onOpenChange={setIsShareOpen}
          invitationId={invitationId}
          currentSlug={savedSlug || undefined}
          onSlugChange={setSavedSlug}
          groomName={doc.common.groom.name}
          brideName={doc.common.bride.name}
          weddingDate={doc.common.weddingDate}
          thumbnailUrl={kakaoImage(doc.meta) || doc.meta.ogImage || doc.common.photos[0]?.url || ''}
          shareTitle={doc.meta.title || shareTitleDefault(doc.common)}
          shareDescription={doc.meta.description || SHARE_DESCRIPTION_DEFAULT}
          templateType="thankyou"
          kakaoImageRatio={kakaoRatio(doc.meta)}
        />
      )}

      {isExitOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full mx-4 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900 text-center">저장하지 않은 변경사항이 있어요</h3>
            <p className="text-sm text-gray-500 text-center mt-2">지금 나가면 작업한 내용이 사라집니다.</p>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setIsExitOpen(false)} className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg font-medium">계속 편집</button>
              <button onClick={() => { setIsDirty(false); setIsExitOpen(false); router.back() }} className="flex-1 px-4 py-2.5 bg-gray-900 text-white rounded-lg font-medium">저장 안 함</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
