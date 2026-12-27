'use client'
// ALBUM 하객 화면 · 미리보기 — 기존 감사장 화면(ThankYouPage) 구성 · 인터랙션 그대로, 데이터만 공통 정보 + ALBUM 설정에서
import { useEffect, useRef, useState, type RefObject } from 'react'
import ThankYouPage, { type ThankYouFontStyle } from '@/components/thank-you/ThankYouPage'
import { SAMPLE_DATA, type ThankYouData } from '@/components/thank-you/types'
import { photoUrl, type ThankYouCommon } from '@/lib/thank-you/schema'
import { autoSignature, dateKo, fillPlaceholders, paragraphs, parentsParts, resolveOverride } from '@/lib/thank-you/text'
import { ALBUM_POLAROID_LAYOUT, albumSpec, type AlbumState } from './spec'

export default function AlbumView({ common, state, scrollRoot, sample, shareHref }: {
  common: ThankYouCommon
  state: AlbumState
  scrollRoot?: RefObject<HTMLElement | null>
  zoomable?: boolean
  sample?: boolean
  shareHref?: string
}) {
  const t = (key: keyof AlbumState['overrides']) => {
    const base = key === 'greeting' ? common.text.greeting : (albumSpec.textDefault?.(key, common) ?? '')
    return fillPlaceholders(resolveOverride(state.overrides?.[key], base).value, common)
  }
  // 사진이 비어 있으면 미리보기는 예시 사진, 하객 화면은 빈(투명) 이미지 — 빈 주소는 화면 오류가 남
  const EMPTY = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'
  const img = (slot: keyof AlbumState, i: number) => photoUrl(common, state[slot] as AlbumState['hero']) || (sample ? (i < 0 ? SAMPLE_DATA.heroImage : SAMPLE_DATA.polaroids[i]?.image || SAMPLE_DATA.heroImage) : EMPTY)
  // 카드에는 본문 칸이 셋 — 넷째 문단부터는 셋째 칸에 이어 붙임 (글을 자르지 않음)
  const paras = paragraphs(t('greeting'))
  const body = [paras[0] || '', paras[1] || '', paras.slice(2).join('\n\n')]
  const names = [common.groom.name, common.bride.name].filter(Boolean).join(' & ')
  const bg = photoUrl(common, state.background)

  const data: ThankYouData = {
    coupleNames: names || (sample ? SAMPLE_DATA.coupleNames : ''),
    date: dateKo(common.weddingDate) || (sample ? SAMPLE_DATA.date : ''),
    heroMessage: t('heroMessage'),
    heroImage: img('hero', -1),
    heroCrop: state.hero?.crop,
    ...(bg ? { backgroundImage: bg, backgroundImageSettings: state.background?.crop } : {}),
    // 카드 1 은 첫 화면 사진이 줄어들어 된 카드 (ThankYouPage 구성) — 카드 2 · 3 만 따로 사진
    polaroids: (['hero', 'p1', 'p2'] as const).map((k, i) => ({
      image: i === 0 ? img('hero', -1) : img(k, i),
      caption: t(`cap${i}` as 'cap0'),
      rotation: ALBUM_POLAROID_LAYOUT[i].rotation,
      offsetX: ALBUM_POLAROID_LAYOUT[i].offsetX,
      crop: state[k]?.crop,
    })),
    closingLines: [t('title'), body[0] || '', body[1] || '', body[2] || '', autoSignature(common, sample ? '지훈 & 서연 올림' : '')],
    parents: common.showParents ? [parentsParts(common.groom), parentsParts(common.bride)].filter((x): x is NonNullable<typeof x> => !!x) : undefined,
  }

  // 배경음악 — 하객 화면에서만 (미리보기에서는 재생하지 않음)
  const live = !scrollRoot
  const audioRef = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const bgmOn = live && state.bgm?.enabled && !!state.bgm.url
  useEffect(() => {
    if (!bgmOn || !state.bgm.autoplay || !audioRef.current) return
    let done = false
    const play = () => { if (done) return; audioRef.current?.play().then(() => { done = true; setPlaying(true); off() }).catch(() => {}) }
    const off = () => { document.removeEventListener('click', play); document.removeEventListener('touchend', play); document.removeEventListener('scroll', play) }
    document.addEventListener('click', play); document.addEventListener('touchend', play); document.addEventListener('scroll', play)
    play()
    return off
  }, [bgmOn, state.bgm?.autoplay, state.bgm?.url])
  const toggle = () => {
    const a = audioRef.current
    if (!a) return
    if (playing) { a.pause(); setPlaying(false) } else a.play().then(() => setPlaying(true)).catch(() => {})
  }

  return (
    <div className="relative">
      <ThankYouPage data={data} fontStyle={state.fontStyle as ThankYouFontStyle} accentColor={state.accentColor} scrollContainerRef={scrollRoot} shareHref={shareHref} />
      {bgmOn && (
        <>
          <audio ref={audioRef} src={state.bgm.url} loop preload="none" />
          <button onClick={toggle} className="fixed top-4 right-4 z-50 w-10 h-10 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center hover:bg-black/50 transition-colors" aria-label={playing ? '음악 끄기' : '음악 켜기'}>
            {playing ? (
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M9 9v6m-3-3h.01M12 12h.01" /></svg>
            ) : (
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" /></svg>
            )}
          </button>
        </>
      )}
    </div>
  )
}
