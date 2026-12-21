import { preload } from 'react-dom'

/** 사진 값이 문자열이거나 { url } 인 경우 모두 주소로 */
const urlOf = (v: unknown): string => {
  if (typeof v === 'string') return v
  if (v && typeof v === 'object' && typeof (v as { url?: unknown }).url === 'string') return (v as { url: string }).url
  return ''
}

/**
 * 첫 화면(잠금화면) 사진을 페이지를 여는 순간부터 받기 시작 — 자바스크립트가 뜨기 전에 받기 시작해
 * 흐린 작은 판이 보이는 시간을 줄임 (QR 로 열 때 가끔 흐리게 보이던 문제 · 2026-12-21)
 * THE PHONE: phone.wallpaper / 피드형 잠금화면 인트로: phoneIntro.wallpaper (없으면 첫 커버 사진)
 */
export function preloadFirstScreenImage(templateId: string | null | undefined, content: Record<string, unknown> | null | undefined) {
  if (!content) return
  let src = ''
  if (templateId === 'narrative-phone') {
    src = urlOf((content.phone as Record<string, unknown> | undefined)?.wallpaper)
  } else if (templateId === 'narrative-exhibit') {
    const intro = content.phoneIntro as { enabled?: boolean; wallpaper?: unknown } | undefined
    if (intro?.enabled) {
      const media = content.media as { coverImages?: unknown[]; coverImage?: unknown } | undefined
      src = urlOf(intro.wallpaper) || urlOf(media?.coverImages?.[0]) || urlOf(media?.coverImage)
    }
  }
  if (src && !src.startsWith('data:')) preload(src, { as: 'image', fetchPriority: 'high' })
}
