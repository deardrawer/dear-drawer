// 감사장 공통 폰트 8종 — 모든 감사장 디자인이 같은 목록을 씀 (2026-12-27 확정)
// id 는 ALBUM 화면(ThankYouPage)의 fontStyle 값과 같음
export type ThankYouFontId = 'modern' | 'suit' | 'roundgothic' | 'classic' | 'myungjo' | 'dandi' | 'gulim' | 'roundhand'

export const THANKYOU_FONTS: { id: ThankYouFontId; name: string; fontFamily: string }[] = [
  { id: 'modern', name: '프리텐다드', fontFamily: "'Pretendard Variable', 'Pretendard', sans-serif" },
  { id: 'suit', name: 'SUIT', fontFamily: "'Suit', sans-serif" },
  { id: 'roundgothic', name: '나눔스퀘어라운드', fontFamily: "'NanumSquareRound', sans-serif" },
  { id: 'classic', name: '리디바탕', fontFamily: "'Ridibatang', serif" },
  { id: 'myungjo', name: '조선일보명조체', fontFamily: "'ChosunIlboMyungjo', serif" },
  { id: 'dandi', name: '부산단디명조', fontFamily: "'BusanDandiMyeongjo', serif" },
  { id: 'gulim', name: '조선굴림체', fontFamily: "'JoseonGulim', serif" },
  { id: 'roundhand', name: '온글잎 콘콘체', fontFamily: "'OngleipKonkon', sans-serif" },
]

export function thankYouFont(id: string | undefined, fallback: ThankYouFontId = 'modern') {
  return THANKYOU_FONTS.find(f => f.id === id) || THANKYOU_FONTS.find(f => f.id === fallback)!
}
