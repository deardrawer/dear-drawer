'use client'
/* eslint-disable @next/next/no-img-element */
// ④ 공유 설정 · 발행 — 기존 감사장 발행 화면과 같은 구성 (저장 · 주소 · 카카오톡 · 하객 사진 공유)
// 구매 인증 · 워터마크 제거 · 공개 관리는 기존 관리자 흐름 그대로 (여기서 새로 만들지 않음)
import { useEffect, useState } from 'react'
import { Check, Copy, ExternalLink, Loader2 } from 'lucide-react'
import PhotoSlotField from '../PhotoSlotField'
import { loadImg } from '@/lib/thank-you/share/draw'
import { useThankYouDocStore } from '@/store/thankYou/docStore'
import { useThankYouUiStore } from '@/store/thankYou/uiStore'
import { SHARE_DESCRIPTION_DEFAULT, shareTitleDefault } from '@/lib/thank-you/text'
import LimitTextField from '../LimitTextField'
import { PHOTO_SHARE_LIMIT, PHOTO_SHARE_MESSAGE } from '@/components/thank-you/PhotoSharePopup'
import { getDesignSpec } from '@/components/thank-you/designs/registry'
import type { CropBox, PhotoSlot } from '@/lib/thank-you/schema'
import { renderChannel } from '@/lib/thank-you/share/render'
import { kakaoImage, kakaoRatio, KAKAO_SIZE, kindOf, LINK_SIZE, linkImage, SHARE_PHOTO_ASPECT, shareSetting, templateSlot, type KakaoRatio, type ShareChannel, type ShareSetting } from '@/lib/thank-you/share/final'
import { inputCls, Label, Section, Seg, Toggle } from '../ui'

const PRODUCTION_URL = 'https://invite.deardrawer.com'
const RATIO_CSS: Record<KakaoRatio, string> = { '3:4': '3/4', '1:1': '1/1', '3:2': '3/2' }
const RATIO_NUM: Record<KakaoRatio, number> = { '3:4': 3 / 4, '1:1': 1, '3:2': 3 / 2 }
const LINK_RATIO = LINK_SIZE.w / LINK_SIZE.h

export default function StepPublish({ invitationId, slug, onSlugChange }: {
  invitationId: string | null
  slug?: string | null
  onSave?: () => Promise<void>   // 저장은 위 머리글의 '저장' 버튼으로 (발행 단계의 큰 저장 버튼은 뺌)
  onSlugChange: (s: string) => Promise<void>
}) {
  const { doc, updateMeta, addPhotos } = useThankYouDocStore()
  const setPopupPreview = useThankYouUiStore(s => s.setPopupPreview)
  const setButtonPreview = useThankYouUiStore(s => s.setButtonPreview)
  useEffect(() => () => setPopupPreview(false), [setPopupPreview])
  // 사진 공유 버튼 — 발행 탭에 있는 동안 미리보기에 보여 줌 (하객 화면에서는 처음부터 떠 있음)
  useEffect(() => { setButtonPreview(true); return () => setButtonPreview(false) }, [setButtonPreview])
  const meta = doc.meta
  const c = doc.common
  const [newSlug, setNewSlug] = useState(slug || '')
  const [slugBusy, setSlugBusy] = useState(false)
  const [slugError, setSlugError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  // 사진 공유는 계정(서랍) 단위 설정 그대로 — 감사장에서는 팝업을 띄울지만 정함 (meta.guestShareFab, 청첩장과 같은 토글)
  const [shareOn, setShareOn] = useState<boolean | null>(null)
  useEffect(() => {
    fetch('/api/post-drawer/mine/guest-share')
      .then(r => (r.ok ? r.json() as Promise<{ enabled?: boolean }> : null))
      .then(j => setShareOn(j ? !!j.enabled : null))
      .catch(() => setShareOn(null))
  }, [])

  const title = meta.title || shareTitleDefault(c)
  const description = meta.description || SHARE_DESCRIPTION_DEFAULT
  const url = slug ? `${PRODUCTION_URL}/i/${slug}` : invitationId ? `${PRODUCTION_URL}/i/${invitationId}` : ''
  const ratio = kakaoRatio(meta)
  const spec = getDesignSpec(doc.design)
  const st = { ...spec.defaults(c), ...(doc.designs[doc.design] || {}) } as Record<string, unknown>
  const firstSlot = spec.photoSlots[0] ? (st[spec.photoSlots[0].key] as PhotoSlot | undefined) : undefined
  const autoThumb = c.photos.find(p => p.id === firstSlot?.photoId)?.url || ''
  const thumb = kakaoImage(meta) || autoThumb

  // 공유 이미지 미리보기 — 저장하지 않아도 지금 고른 디자인 · 컬러 · 사진으로 바로 그림 (카카오톡 · URL 링크 각각)
  const [tab, setTab] = useState<ShareChannel>('kakao')
  const [prev, setPrev] = useState<{ kakao?: string; link?: string }>({})
  const prevKey = JSON.stringify([doc.design, doc.designs[doc.design], c.photos, c.weddingDate, meta.shareKakao, meta.shareLink])
  useEffect(() => {
    let off = false
    const t = setTimeout(async () => {
      const d = useThankYouDocStore.getState().doc
      const url = (cv: HTMLCanvasElement | null) => { try { return cv ? cv.toDataURL('image/jpeg', .85) : undefined } catch { return undefined } }
      const [k, l] = await Promise.all([renderChannel(d, 'kakao'), renderChannel(d, 'link')])
      if (!off) setPrev({ kakao: url(k), link: url(l) })
    }, 300)
    return () => { off = true; clearTimeout(t) }
  }, [prevKey])
  const kakaoPrev = prev.kakao || thumb
  const linkPrev = prev.link || linkImage(meta) || autoThumb

  // 채널 설정 — 템플릿 사용 여부 · 사진 · 위치
  const share = shareSetting(meta, tab)
  const setShare = (patch: Partial<ShareSetting>) => updateMeta({ [tab === 'kakao' ? 'shareKakao' : 'shareLink']: { ...share, ...patch } })
  const tplDefault = templateSlot(doc, tab)
  const tplAspect = (SHARE_PHOTO_ASPECT[doc.design] || SHARE_PHOTO_ASPECT.album)[kindOf(tab)]
  const fitted = useFittedCrop(share.tplSlot?.photoId ? undefined : tplDefault, c, tplAspect)
  const slotNow: PhotoSlot | undefined = share.mode === 'photo'
    ? (share.photoSlot?.photoId ? share.photoSlot : { photoId: tplDefault?.photoId })
    : (share.tplSlot?.photoId ? share.tplSlot : { photoId: tplDefault?.photoId, crop: fitted })
  const slotAspect = share.mode === 'photo' ? (tab === 'kakao' ? RATIO_NUM[ratio] : LINK_RATIO) : tplAspect
  const setSlot = (slot: PhotoSlot) => setShare(share.mode === 'photo' ? { photoSlot: slot } : { tplSlot: slot })

  const changeSlug = async () => {
    if (!newSlug.trim()) return
    setSlugBusy(true); setSlugError(null)
    try { await onSlugChange(newSlug.trim()) } catch (e) { setSlugError(e instanceof Error ? e.message : '변경에 실패했습니다.') } finally { setSlugBusy(false) }
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(url) } catch {
      const t = document.createElement('textarea'); t.value = url; document.body.appendChild(t); t.select(); document.execCommand('copy'); document.body.removeChild(t)
    }
    setCopied(true); setTimeout(() => setCopied(false), 2000)
  }
  const kakao = () => {
    if (!url) return
    const w = window as typeof window & { Kakao?: { isInitialized?: () => boolean; Share?: { sendDefault: (o: object) => void } } }
    if (!w.Kakao?.Share || !w.Kakao.isInitialized?.()) { navigator.clipboard.writeText(url); alert('카카오톡 공유를 사용할 수 없어 링크가 복사되었습니다.'); return }
    let imageUrl = `${PRODUCTION_URL}/og-image.png`
    if (thumb.startsWith('https://')) imageUrl = thumb
    else if (thumb.startsWith('/')) imageUrl = `${PRODUCTION_URL}${thumb}`
    const size = KAKAO_SIZE[ratio]
    w.Kakao.Share.sendDefault({
      objectType: 'feed',
      content: { title, description, imageUrl, imageWidth: size.w, imageHeight: size.h, link: { mobileWebUrl: url, webUrl: url } },
      buttons: [{ title: '감사장 보기', link: { mobileWebUrl: url, webUrl: url } }],
    })
  }

  return (
    <div className="p-6 space-y-7">
      {invitationId ? (
        <>
          <Section
            title="공유 링크"
            aside={(
              <button onClick={kakao} className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#FEE500] hover:bg-[#F5DC00] rounded-full transition-colors">
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="#3C1E1E"><path d="M12 3C6.477 3 2 6.463 2 10.691c0 2.643 1.765 4.966 4.412 6.286l-.893 3.27a.3.3 0 00.455.334l3.862-2.552c.67.097 1.357.148 2.055.148 5.523 0 10-3.463 10-7.777C22 6.463 17.523 3 12 3z" /></svg>
                <span className="text-xs font-medium text-[#3C1E1E]">카카오톡으로 공유</span>
              </button>
            )}
          >
            <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-xl border border-gray-200">
              <span className="text-sm text-gray-600 flex-1 truncate">{url}</span>
              <button onClick={copy} className="shrink-0 p-2 hover:bg-gray-100 rounded-lg" aria-label="링크 복사">{copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4 text-gray-400" />}</button>
              <a href={url} target="_blank" rel="noopener noreferrer" className="shrink-0 p-2 hover:bg-gray-100 rounded-lg" aria-label="새 창에서 보기"><ExternalLink className="w-4 h-4 text-gray-400" /></a>
            </div>
          </Section>

          <Section title="커스텀 URL">
            <div className="flex gap-2">
              <div className="flex-1 flex items-center border border-gray-200 rounded-xl overflow-hidden bg-white">
                <span className="px-3 text-xs text-gray-400">/i/</span>
                <input value={newSlug} onChange={(e) => setNewSlug(e.target.value.replace(/[^a-z0-9-]/g, ''))} placeholder="my-thanks" className="flex-1 px-2 py-3 text-sm focus:outline-none" />
              </div>
              <button onClick={changeSlug} disabled={slugBusy || !newSlug.trim()} className="px-4 py-3 rounded-xl text-sm font-medium border border-gray-200 hover:bg-gray-50 disabled:opacity-50">
                {slugBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : '변경'}
              </button>
            </div>
            {slugError && <p className="text-xs text-red-500">{slugError}</p>}
          </Section>
        </>
      ) : (
        <div className="p-4 bg-gray-50 rounded-xl"><p className="text-xs text-gray-500 leading-relaxed">저장 후 커스텀 URL 변경과 공유가 가능합니다.</p></div>
      )}

      <Section title="공유 이미지">
        <Seg size="sm" value={tab} options={[{ value: 'kakao', label: '카카오톡으로 공유' }, { value: 'link', label: 'URL 링크로 공유' }]} onChange={(v) => setTab(v as ShareChannel)} />
        <Seg size="sm" value={share.mode} options={[{ value: 'template', label: '감사장 디자인 사용' }, { value: 'photo', label: '사진 직접 선택' }]} onChange={(v) => setShare({ mode: v as ShareSetting['mode'] })} />
        {tab === 'kakao' ? (
          <div className="max-w-[200px] mx-auto rounded-lg border border-stone-200 bg-white shadow-sm overflow-hidden">
            <div className="w-full bg-stone-100" style={{ aspectRatio: RATIO_CSS[ratio] }}>{kakaoPrev && <img src={kakaoPrev} alt="카카오톡 공유 이미지" className="w-full h-full object-cover" />}</div>
            <div className="px-2 py-1 border-t border-stone-100">
              <p className="text-[10px] font-medium text-stone-800 truncate">{title}</p>
              <p className="text-[9px] text-stone-500 mt-0.5">{description}</p>
            </div>
            <div className="text-center py-1 text-[9px] text-stone-500 border-t border-stone-100">감사장 보기</div>
          </div>
        ) : (
          <div className="max-w-[240px] mx-auto rounded-lg border border-stone-200 bg-white shadow-sm overflow-hidden">
            <div className="w-full bg-stone-100" style={{ aspectRatio: `${LINK_SIZE.w}/${LINK_SIZE.h}` }}>{linkPrev && <img src={linkPrev} alt="URL 링크 미리보기 이미지" className="w-full h-full object-cover" />}</div>
            <div className="px-2 py-1.5 border-t border-stone-100">
              <p className="text-[10px] font-semibold text-stone-800 line-clamp-2">{title}</p>
              <p className="text-[9px] text-stone-400 mt-0.5">invite.deardrawer.com</p>
            </div>
          </div>
        )}
        {tab === 'kakao' && share.mode === 'photo' && (
          <Seg size="sm" value={ratio} options={[{ value: '3:4', label: '세로형' }, { value: '1:1', label: '정사각형' }, { value: '3:2', label: '가로형' }]} onChange={(v) => setShare({ ratio: v as KakaoRatio, photoSlot: share.photoSlot?.photoId ? { photoId: share.photoSlot.photoId } : undefined })} />
        )}
        <PhotoSlotField
          key={`${tab}-${share.mode}-${slotAspect}`}
          label="사진"
          aspect={slotAspect}
          slot={slotNow}
          photos={c.photos}
          invitationId={invitationId}
          onPick={(photoId) => setSlot({ photoId })}
          onCrop={(crop) => setSlot({ photoId: slotNow?.photoId, crop })}
          onUploaded={(u) => { const [id] = addPhotos([u]); setSlot({ photoId: id }) }}
        />
        <div>
          <Label>공유 제목</Label>
          <input className={inputCls} value={meta.title} placeholder={shareTitleDefault(c)} onChange={(e) => updateMeta({ title: e.target.value })} />
        </div>
        <div>
          <Label>공유 설명</Label>
          <textarea rows={2} className={`${inputCls} resize-none`} value={meta.description} placeholder={SHARE_DESCRIPTION_DEFAULT} onChange={(e) => updateMeta({ description: e.target.value })} />
        </div>
      </Section>

      <Section title="하객 사진 받기">
        <div>
          <Toggle checked={meta.guestShareFab !== false} onChange={(v) => updateMeta({ guestShareFab: v })} label="사진 공유 안내 표시" />
          <p className="text-xs text-gray-500 mt-0.5">하객이 촬영한 결혼식 사진을 받을 수 있도록 안내합니다.</p>
        </div>
        {shareOn === false && meta.guestShareFab !== false && <p className="text-xs text-gray-500">사진 공유가 꺼져 있어 지금은 안내가 보이지 않아요</p>}
        {meta.guestShareFab !== false && (
          <>
            <LimitTextField
              label="팝업 문구"
              value={(meta.photoShareMessage as string | undefined) ?? PHOTO_SHARE_MESSAGE}
              onChange={(v) => updateMeta({ photoShareMessage: v })}
              limit={PHOTO_SHARE_LIMIT}
              rows={3}
              designName="팝업"
              onReset={(meta.photoShareMessage as string | undefined) !== undefined && meta.photoShareMessage !== PHOTO_SHARE_MESSAGE ? () => updateMeta({ photoShareMessage: undefined }) : undefined}
            />
            <button type="button" onClick={() => setPopupPreview(true)} className="px-4 py-2 text-xs text-gray-600 border border-gray-200 rounded-full hover:border-[#A37E69]">팝업 미리보기</button>
          </>
        )}
      </Section>
    </div>
  )
}

/** 디자인 사진 칸의 크롭을 공유 이미지 사진 칸 비율로 맞춤 — 그려지는 영역과 크롭 틀이 같도록 (drawPhoto 와 같은 계산) */
function useFittedCrop(slot: PhotoSlot | undefined, c: { photos: { id: string; url: string }[] }, aspect: number): CropBox | undefined {
  const url = c.photos.find(p => p.id === slot?.photoId)?.url
  const crop = slot?.crop
  const [out, setOut] = useState<CropBox | undefined>(undefined)
  const k = JSON.stringify([url, crop, aspect])
  useEffect(() => {
    let off = false
    if (!url || !crop) { setOut(undefined); return }
    loadImg(url).then(img => {
      if (off || !img) return
      const nw = img.naturalWidth, nh = img.naturalHeight
      const cr = { cropX: crop.cropX ?? 0, cropY: crop.cropY ?? 0, cropWidth: crop.cropWidth ?? 1, cropHeight: crop.cropHeight ?? 1 }
      let w = Math.max(cr.cropWidth * nw, cr.cropHeight * nh * aspect), h = w / aspect
      if (w > nw) { w = nw; h = w / aspect }
      if (h > nh) { h = nh; w = h * aspect }
      const cx = (cr.cropX + cr.cropWidth / 2) * nw, cy = (cr.cropY + cr.cropHeight / 2) * nh
      const x = Math.min(Math.max(cx - w / 2, 0), nw - w), y = Math.min(Math.max(cy - h / 2, 0), nh - h)
      setOut({ cropX: x / nw, cropY: y / nh, cropWidth: w / nw, cropHeight: h / nh })
    })
    return () => { off = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k])
  return out
}
