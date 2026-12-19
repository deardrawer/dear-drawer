/**
 * 청첩장 본문 글자 간격 — 고른 글꼴에 따라
 *
 * 고딕(Pretendard · Suit · 나눔스퀘어라운드 · Inter)은 기본 간격이 넓어 보여서 살짝 좁힘(-0.01em).
 * 명조 · 손글씨 글꼴은 원래 촘촘해서 좁히면 답답해 보임 → 그대로(undefined).
 * 키는 템플릿들의 fontStyles 와 같음 (classic · modern · romantic …)
 */
const TIGHT_FONTS = new Set(['modern', 'suit', 'roundgothic', 'film'])

export function bodyTracking(fontStyle: string | null | undefined, fallback: string): string | undefined {
  return TIGHT_FONTS.has(fontStyle || fallback) ? '-0.01em' : undefined
}
