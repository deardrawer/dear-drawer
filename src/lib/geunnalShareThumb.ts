// 카카오톡 공유 썸네일 — 모임마다 신랑신부 이름 · 테마 컬러로 그린 이미지 (브라우저에서 그려 저장소에 올림)
// 이름 · 테마 · 날짜가 바뀌면 hash 가 바뀌어 새 파일 이름이 됨 → 카톡 · 링크 미리보기 캐시에 옛 이미지가 남지 않음
import type { EventSide } from '@/types/geunnal'
import { cardTheme } from './geunnalShareTheme'

// 가로형 2:1 — 카톡 일반 링크 미리보기 · 청첩장 공유 이미지(800×400)와 같은 비율. 선명하게 1.5배로 그림
export const SHARE_THUMB_W = 1200
export const SHARE_THUMB_H = 600
const SHARE_THUMB_VERSION = 6 // 썸네일 디자인을 바꾸면 올림

export const SHARE_TITLE = (groom: string, bride: string) => `${groom} ♥ ${bride} 모임 초대장`
export const SHARE_DESCRIPTION = '결혼을 앞두고 소중한 분들과 함께하는 자리를 마련했습니다.'

export function shareThumbHash(groom: string, bride: string, color: string | null | undefined, side: EventSide, date: string): string {
  const src = `${SHARE_THUMB_VERSION}|${groom.trim()}|${bride.trim()}|${cardTheme(color, side).value}|${thumbDay(date)}`
  let h = 5381
  for (let i = 0; i < src.length; i++) h = ((h << 5) + h + src.charCodeAt(i)) >>> 0
  return h.toString(36)
}

/** 달력에 쓰는 날짜 'YYYY-MM-DD' (없거나 미정이면 '') */
export function thumbDay(date: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date || '')
  return m ? `${m[1]}-${m[2]}-${m[3]}` : ''
}

// R2 · 로컬 공통 키 — /api/r2 의 geunnal 경로 규칙(geunnal/{a}/{b}/{c}.png)에 맞춤
export function shareThumbKey(pageId: string, eventId: string, hash: string): string {
  return `geunnal/${pageId}/share-thumb/${eventId}-${hash}.png`
}
