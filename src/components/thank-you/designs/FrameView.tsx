'use client'
// 시안 코드를 그대로 쓰는 디자인(LETTER · HEART)의 화면 — 격리된 프레임(iframe) 안에서 시안이 그대로 돌고, 내용만 넘겨줌
// 에디터 미리보기는 미리보기 칸이, 하객 화면은 화면 전체가 그 디자인의 화면이 됨
import { useEffect, useMemo, useRef } from 'react'
import { THANKYOU_FONT_FACES } from '@/lib/thank-you/fontFaces'

const NO_TAP_CSS = '\n* { -webkit-tap-highlight-color: transparent; }\n:focus:not(:focus-visible) { outline: none; }\n'

type FrameWindow = Window & { __tyApply?: (d: unknown) => void; __tyPending?: unknown }

export default function FrameView({ html, data, boxed, background, title, shareHref }: {
  html: string
  data: Record<string, unknown>
  boxed: boolean           // 에디터 미리보기 (미리보기 칸을 채움)
  background: string       // 하객 화면 바탕 — 프레임이 뜨기 전 · 스크롤 끝에서 보이는 색
  title: string
  shareHref?: string        // 프레임 안 '사진 보내기'를 누르면 여는 링크 ('' = 미리보기, 이동 안 함)
}) {
  const ref = useRef<HTMLIFrameElement>(null)
  // 폰에서 편지 · 하트를 누를 때 생기는 하늘색 터치 표시 · 클릭 테두리 없앰
  const srcDoc = useMemo(() => html.replace('/*__FONTS__*/', THANKYOU_FONT_FACES + NO_TAP_CSS), [html])
  const json = JSON.stringify(data)

  const push = () => {
    const w = ref.current?.contentWindow as FrameWindow | null
    if (!w) return
    const d = JSON.parse(json)
    if (w.__tyApply) w.__tyApply(d)
    else w.__tyPending = d   // 프레임 스크립트가 뜨면 바로 채움
  }
  useEffect(() => { push() })   // 내용이 바뀔 때마다 (json 이 같으면 같은 값으로 다시 채움 — 가벼움)

  // 프레임 안 '사진 보내기' — 이 프레임에서 온 알림만
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow || (e.data as { ty?: string } | null)?.ty !== 'share') return
      if (shareHref) window.location.href = shareHref
    }
    window.addEventListener('message', onMsg)
    return () => window.removeEventListener('message', onMsg)
  }, [shareHref])

  useEffect(() => {
    if (boxed) return
    const prev = document.body.style.backgroundColor
    document.body.style.backgroundColor = background
    return () => { document.body.style.backgroundColor = prev }
  }, [boxed, background])

  return (
    <iframe
      ref={ref}
      title={title}
      srcDoc={srcDoc}
      onLoad={push}
      style={boxed
        ? { position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0, display: 'block', background }
        : { position: 'fixed', inset: 0, width: '100%', height: '100%', border: 0, display: 'block', background }}
    />
  )
}
