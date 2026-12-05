'use client'

import '../../postdrawer.css'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { STAMP_MESSAGE_PLACEHOLDER } from '@/lib/postDrawerConstants'
import GuestShareSettings from '@/components/dashboard/GuestShareSettings'
import { canvasToCompressedBlob } from '@/lib/imageUpload'

interface StampInfo {
  photo: string | null // 실제 표시되는 사진(전용값 || 카카오)
  hasCustomPhoto: boolean // 서랍 전용 사진 지정 여부
  kakaoThumbnail: string | null
  message: string | null // 결혼식 한 조각(한마디)
  messageMax: number
}
interface Settings {
  invitationId: string
  weddingDate: string | null
  active: boolean // Day 1+
  archived: boolean // Day 31+
  canTogglePublic: boolean // Day 1~30
  publicHidden: boolean
  stamp: StampInfo
  share: { hasPassword: boolean; shareSlug: string | null } // 링크는 활성 시 항상 존재, 비번은 선택
}

/** 선택 이미지를 webp Blob으로 변환(최대 변 1200px). 우리 업로드 파이프라인과 동일한 포맷. */
async function fileToWebp(file: File, maxDim = 1200): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
  const w = Math.max(1, Math.round(bitmap.width * scale))
  const h = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas 미지원')
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close?.()
  // WebP 를 못 만드는 브라우저(아이폰 사파리)는 JPEG 로 — 압축 안 된 PNG 방지
  const blob = await canvasToCompressedBlob(canvas, 0.9)
  if (!blob) throw new Error('변환 실패')
  return blob
}

// 자동 종료(Day 31)까지 남은 일수. 공개 중일 때만 의미.
function daysLeftToArchive(weddingDate: string | null): number | null {
  if (!weddingDate) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(weddingDate)
  if (!m) return null
  const weddingDay = Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000)
  const today = Math.floor((Date.now() + 9 * 3600 * 1000) / 86400000)
  return 31 - (today - weddingDay)
}

export default function SettingsClient({ archiveSlug }: { archiveSlug: string }) {
  const [state, setState] = useState<'loading' | 'ok' | 'forbidden' | 'notfound' | 'error'>('loading')
  const [s, setS] = useState<Settings | null>(null)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [pw, setPw] = useState('')
  const [copied, setCopied] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [stampMsg, setStampMsg] = useState('')
  const [pubHidden, setPubHidden] = useState(false) // 로컬 편집값 (저장 눌러야 반영)
  const [removePw, setRemovePw] = useState(false) // 비밀번호 해제 예약
  const [photoChange, setPhotoChange] = useState<{ type: 'set'; url: string } | { type: 'remove' } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const load = async () => {
    try {
      const res = await fetch(`/api/post-drawer/${archiveSlug}/settings`)
      if (res.status === 403) return setState('forbidden')
      if (res.status === 404) return setState('notfound')
      if (!res.ok) return setState('error')
      const data = (await res.json()) as Settings
      setS(data)
      setStampMsg(data.stamp?.message ?? '')
      setPubHidden(data.publicHidden)
      setRemovePw(false)
      setPhotoChange(null)
      setPw('')
      setState('ok')
    } catch {
      setState('error')
    }
  }
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [archiveSlug])

  const patch = async (body: Record<string, unknown>, okMsg: string): Promise<Settings | null> => {
    if (saving) return null
    setSaving(true)
    setMsg('')
    try {
      const res = await fetch(`/api/post-drawer/${archiveSlug}/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const d = (await res.json()) as Settings & { error?: string }
      if (!res.ok) {
        setMsg(d.error || '저장에 실패했습니다.')
        return null
      }
      setS(d)
      setMsg(okMsg)
      setPw('')
      setTimeout(() => setMsg(''), 2500)
      return d
    } catch {
      setMsg('저장에 실패했습니다.')
      return null
    } finally {
      setSaving(false)
    }
  }

  // 우표 사진 업로드 (webp 변환 → /api/upload → PATCH)
  const onPickPhoto = () => fileRef.current?.click()
  const onPhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // 같은 파일 재선택 허용
    if (!file || !s) return
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      setMsg('JPG · PNG · WebP 이미지만 가능해요.')
      return
    }
    setUploading(true)
    setMsg('')
    try {
      const blob = await fileToWebp(file)
      const fd = new FormData()
      fd.append('web', new File([blob], 'stamp.webp', { type: blob.type || 'image/webp' }))
      fd.append('invitationId', s.invitationId)
      fd.append('imageId', 'drawer-stamp')
      const up = await fetch('/api/upload', { method: 'POST', body: fd })
      const ud = (await up.json()) as { webUrl?: string; error?: string }
      if (!up.ok || !ud.webUrl) {
        setMsg(ud.error || '업로드에 실패했어요.')
        return
      }
      const busted = `${ud.webUrl}${ud.webUrl.includes('?') ? '&' : '?'}t=${Date.now()}`
      // 즉시 저장하지 않고 편집 버퍼에만 반영 → 하단 '저장'에서 일괄 반영
      setPhotoChange({ type: 'set', url: busted })
    } catch {
      setMsg('업로드에 실패했어요.')
    } finally {
      setUploading(false)
    }
  }

  if (state !== 'ok' || !s) {
    return (
      <div className="pd">
        <nav className="nav">
          <Link href="/post-drawer/mine" className="back" aria-label="서랍으로">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
            서랍
          </Link>
          <span aria-hidden style={{ width: 20 }} />
        </nav>
        <div className="dstate">
          {state === 'loading' ? <p>불러오는 중…</p> : state === 'forbidden' ? (
            <><h1>권한이 없습니다</h1><p>두 사람만 설정할 수 있어요.</p><Link href="/login" className="btn btn-m btn-solid">로그인</Link></>
          ) : (
            <><h1>불러오지 못했습니다</h1><p>잠시 후 다시 시도해주세요.</p></>
          )}
        </div>
      </div>
    )
  }

  const dLeft = daysLeftToArchive(s.weddingDate)
  const publicStatus = s.archived ? '공개 종료됨' : pubHidden ? '비공개' : '공개 중'
  const shareUrl = s.share.shareSlug ? `https://invite.deardrawer.com/s/${s.share.shareSlug}` : ''

  // 편집 버퍼 → 미리보기/변경 여부
  const previewPhoto = photoChange?.type === 'set' ? photoChange.url : photoChange?.type === 'remove' ? s.stamp.kakaoThumbnail : s.stamp.photo
  const previewHasCustom = photoChange?.type === 'set' ? true : photoChange?.type === 'remove' ? false : s.stamp.hasCustomPhoto
  const dirty =
    stampMsg !== (s.stamp.message ?? '') ||
    (s.canTogglePublic && pubHidden !== s.publicHidden) ||
    photoChange !== null ||
    removePw ||
    pw.length >= 4

  const onSaveAll = async () => {
    if (!dirty) return
    const body: Record<string, unknown> = {}
    if (stampMsg !== (s.stamp.message ?? '')) body.stampMessage = stampMsg
    if (s.canTogglePublic && pubHidden !== s.publicHidden) body.publicHidden = pubHidden
    if (photoChange?.type === 'set') body.stampPhoto = photoChange.url
    else if (photoChange?.type === 'remove') body.removeStampPhoto = true
    if (removePw) body.removePassword = true
    else if (pw.length >= 4) body.sharePassword = pw
    const d = await patch(body, '저장되었습니다')
    if (d) {
      setStampMsg(d.stamp?.message ?? '')
      setPubHidden(d.publicHidden)
      setRemovePw(false)
      setPhotoChange(null)
      setPw('')
    }
  }

  return (
    <div className="pd">
      <nav className="nav">
        <Link href="/post-drawer/mine" className="back" aria-label="서랍으로">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
          서랍
        </Link>
        <span aria-hidden style={{ width: 20 }} />
      </nav>

      <div className="drawer">
        <header className="dhead">
          <h1>설정</h1>
          <p className="sub">하객 사진 공유 · 우표 · 한마디와 청첩장 공개 · 비공개 공유를 관리합니다.</p>
        </header>

        {/* 섹션 0: 하객 사진 공유 (Google Drive 연결 · 공유 켜기 · 공유 링크) — 에디터에서 이관 */}
        <section className="sect">
          <h2>하객 사진 공유</h2>
          <p className="setdesc">결혼식 사진을 하객이 보내주면 두 사람의 Google Drive에 자동 보관돼요. 공유를 켜고 링크를 나눠보세요.</p>
          <GuestShareSettings invitationId={s.invitationId} />
        </section>

        {/* 섹션 0-a: 우표 사진 */}
        <section className="sect">
          <h2>우표 사진</h2>
          <p className="setdesc">서랍과 공개 컬렉션에서 보이는 우표 사진이에요. 카카오 공유 썸네일과 별개로 지정할 수 있고, 지정하지 않으면 카카오 공유 썸네일을 사용합니다.</p>
          <div className="stamp-edit">
            <div className={`stamp-prev${previewPhoto ? '' : ' noimg'}`}>
              {previewPhoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewPhoto} alt="" />
              ) : (
                <span>사진 없음</span>
              )}
            </div>
            <div className="stamp-edit-body">
              <p className="setnote">
                {previewHasCustom
                  ? '서랍 전용 사진을 사용해요.'
                  : s.stamp.kakaoThumbnail
                    ? '카카오 공유 썸네일을 사용해요.'
                    : '아직 사진이 없어요. 지정하면 우표에 보여요.'}
              </p>
              <div className="stamp-btns">
                <button type="button" className="btn btn-m btn-solid" disabled={uploading || saving} onClick={onPickPhoto}>
                  {uploading ? '업로드 중…' : previewHasCustom ? '사진 변경' : '사진 지정'}
                </button>
                {previewHasCustom && (
                  <button
                    type="button"
                    className="btn btn-m btn-assist"
                    disabled={uploading || saving}
                    onClick={() => setPhotoChange({ type: 'remove' })}
                  >
                    카카오 썸네일로 되돌리기
                  </button>
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={onPhotoSelected} />
            </div>
          </div>
        </section>

        {/* 섹션 0-b: 결혼식 한 조각(한마디) */}
        <section className="sect">
          <h2>결혼식 한 조각</h2>
          <p className="setdesc">우표와 서랍에 함께 보이는 짧은 한마디예요. (최대 {s.stamp.messageMax}자)</p>
          <textarea
            className="stamp-ta"
            value={stampMsg}
            maxLength={s.stamp.messageMax}
            rows={3}
            placeholder={STAMP_MESSAGE_PLACEHOLDER}
            onChange={(e) => setStampMsg(e.target.value)}
          />
          <div className="stamp-ta-row">
            <span className="setnote">{stampMsg.length}/{s.stamp.messageMax}</span>
          </div>
        </section>

        {/* 섹션 1: 기존 청첩장 공개 설정 (Mode 1) */}
        <section className="sect">
          <h2>기존 청첩장 공개</h2>
          <p className="setdesc">예식 다음날부터 30일까지, 기존에 공유한 링크(/i)의 공개 여부를 선택할 수 있어요. Day 31부터는 자동으로 종료됩니다.</p>
          <div className="setrow">
            <div>
              <div className="setlb">현재 상태 <span className={`badge2 ${s.archived ? 'off' : s.publicHidden ? 'hidden' : 'on'}`}>{publicStatus}</span></div>
              {!s.archived && !s.publicHidden && dLeft != null && dLeft > 0 && (
                <div className="setnote">자동 종료까지 D-{dLeft}</div>
              )}
            </div>
            {s.archived ? (
              <button type="button" className="btn btn-m btn-assist" disabled>공개 기간 종료</button>
            ) : (
              <button
                type="button"
                className={`btn btn-m ${pubHidden ? 'btn-solid' : 'btn-assist'}`}
                disabled={saving || !s.canTogglePublic}
                onClick={() => setPubHidden((v) => !v)}
              >
                {pubHidden ? '다시 공개하기' : '비공개로 전환'}
              </button>
            )}
          </div>
          {s.archived && <p className="setnote">청첩장 공개 기간이 종료되었습니다.</p>}
        </section>

        {/* 섹션 2: 결혼 후 비밀 청첩장 (Mode 2 = P3) */}
        <section className="sect">
          <h2>결혼 후 비밀 청첩장</h2>
          <p className="setdesc">예식 다음날부터, 공개가 종료된 뒤에도 이 링크로 청첩장을 볼 수 있어요. 비밀번호를 설정하면 비밀번호를 아는 사람만 볼 수 있습니다.</p>

          {!shareUrl ? (
            <p className="setnote">예식 다음날부터 이용할 수 있어요.</p>
          ) : (
            <>
              {/* 공유 링크 (항상) */}
              <div className="setfield">
                <label className="setlb">공유 링크</label>
                <div className="setinline">
                  <input readOnly value={shareUrl} className="setinput" onFocus={(e) => e.currentTarget.select()} />
                  <button
                    type="button"
                    className="btn btn-m btn-assist"
                    onClick={() => { navigator.clipboard.writeText(shareUrl); setCopied(true); setTimeout(() => setCopied(false), 2000) }}
                  >
                    {copied ? '복사됨' : '복사'}
                  </button>
                </div>
              </div>

              {/* 비밀번호 (선택) */}
              <div className="setfield">
                <label className="setlb">
                  비밀번호 <span className={`badge2 ${s.share.hasPassword ? 'on' : 'off'}`}>{s.share.hasPassword ? '설정됨' : '없음(링크만 알면 열람)'}</span>
                </label>
                <input
                  type="password"
                  value={pw}
                  onChange={(e) => { setPw(e.target.value); if (e.target.value) setRemovePw(false) }}
                  placeholder={s.share.hasPassword ? '새 비밀번호로 변경(4자 이상)' : '비밀번호(4자 이상)'}
                  className="setinput"
                  disabled={removePw}
                  style={{ width: '100%' }}
                />
                {s.share.hasPassword && (
                  <label className="setlink" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input type="checkbox" checked={removePw} onChange={(e) => { setRemovePw(e.target.checked); if (e.target.checked) setPw('') }} />
                    비밀번호 해제 (링크만으로 공개)
                  </label>
                )}
                <p className="setnote">
                  {s.share.hasPassword
                    ? '비밀번호를 변경/해제하면 기존에 인증했던 사람은 다시 접근해야 해요.'
                    : '비밀번호 없이도 링크를 아는 사람은 볼 수 있어요. 원치 않으면 비밀번호를 설정하세요.'}
                </p>
              </div>
            </>
          )}
        </section>

        {msg && <div className="setmsg">{msg}</div>}

        {/* 하단 일괄 저장 — 위 설정을 모두 만진 뒤 한 번에 저장 */}
        <div
          style={{
            position: 'sticky',
            bottom: 0,
            marginTop: 20,
            padding: '10px 0 14px',
            background: 'var(--background-normal-normal)',
            borderTop: '1px solid var(--line-normal-alternative)',
            display: 'flex',
            justifyContent: 'flex-end',
          }}
        >
          <button
            type="button"
            className="btn btn-m btn-solid"
            disabled={saving || !dirty}
            onClick={onSaveAll}
            style={{ opacity: saving || !dirty ? 0.5 : 1 }}
          >
            {saving ? '저장 중…' : dirty ? '저장' : '변경사항 없음'}
          </button>
        </div>
      </div>
    </div>
  )
}
