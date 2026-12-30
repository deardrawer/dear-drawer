// 하객 안내장(공유 페이지) — 신랑신부가 모임마다 정하는 테마 컬러 · 인사말
import type { EventSide } from '@/types/geunnal'

// 인사말 — 비워두면 기본 문구
export const DEFAULT_GREETING = '소중한 분들과 인사를 나누고자\n작은 식사 자리를 마련했습니다.'
export const GREETING_MAX = 120

export function cleanGreeting(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const t = v.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, GREETING_MAX)
  return t || null
}

// 테마 컬러 — 감사장(SLEEVE)과 같은 두 색 조합. 색 영역(겉면) + 카드(편지지) 한 쌍, 글자 · 포인트색까지 한 세트
//   value   : 색 영역 바탕 (DB 에 저장되는 값)
//   ink     : 색 영역 위 이름 · 결혼합니다 / inkSmall: 색 영역 위 인사말 · 하단 문구
//   card    : 카드 면 / cardInk: 카드 글자 / cardSub: 카드 보조 글자
//   accent  : 카드 위 모임명 · 구분선 · 버튼 / onAccent: accent 바탕 위 글자
//   btnInk  : 모임 전 하단 버튼(ink 바탕) 글자
// 고르지 않으면 구분(신랑 · 신부 · 공동)을 따름
export const CARD_COLORS = [
  { value: '#EAE1CB', label: '크림 & 그린', ink: '#3E4230', inkSmall: '#3E4230', card: '#949A66', cardInk: '#23271A', cardSub: '#3B4027', accent: '#2E3220', onAccent: '#EAE1CB', btnInk: '#EAE1CB' },
  { value: '#49372F', label: '코코아 & 블루', ink: '#E9E2D3', inkSmall: '#E9E2D3', card: '#B9D0D7', cardInk: '#40312B', cardSub: '#5C5653', accent: '#40312B', onAccent: '#B9D0D7', btnInk: '#49372F' },
  { value: '#D18E97', label: '로즈 & 브라운', ink: '#4E2A26', inkSmall: '#4E2A26', card: '#F6E7E3', cardInk: '#4E2A26', cardSub: '#8A6560', accent: '#4E2A26', onAccent: '#F6E7E3', btnInk: '#F6E7E3' },
  { value: '#8A9A5B', label: '모스 그린 & 로즈 쿼츠', ink: '#F7CAC9', inkSmall: '#2F3A18', card: '#F7CAC9', cardInk: '#36421D', cardSub: '#66704A', accent: '#5E6E35', onAccent: '#F7CAC9', btnInk: '#36421D' },
  { value: '#363635', label: '클래식', ink: '#F3EFE5', inkSmall: '#F3EFE5', card: '#F3EFE5', cardInk: '#363635', cardSub: '#6E6D69', accent: '#7A6A55', onAccent: '#F3EFE5', btnInk: '#363635' },
  { value: '#5E6F8F', label: '슬레이트 & 샴페인', ink: '#FCF8F3', inkSmall: '#FCF8F3', card: '#F7E7CE', cardInk: '#2E3648', cardSub: '#68696F', accent: '#87613D', onAccent: '#F7E7CE', btnInk: '#5E6F8F' },
] as const

export type CardTheme = (typeof CARD_COLORS)[number]

export const SIDE_TONE: Record<EventSide, string> = { groom: '#5E6F8F', bride: '#D18E97', both: '#EAE1CB' }

export function isCardColor(v: unknown): v is string {
  return typeof v === 'string' && CARD_COLORS.some(c => c.value === v.toUpperCase())
}

export function cardTheme(color: string | null | undefined, side: EventSide): CardTheme {
  const v = isCardColor(color) ? color.toUpperCase() : SIDE_TONE[side] || SIDE_TONE.both
  return CARD_COLORS.find(c => c.value === v) || CARD_COLORS[0]
}
