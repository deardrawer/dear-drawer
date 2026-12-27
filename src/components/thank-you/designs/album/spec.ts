// ALBUM — 사진 앨범을 넘기듯 감사 인사를 전하는 감사장 (기존 감사장 화면 ThankYouPage 그대로)
import type { PhotoSlot, TextOverride } from '@/lib/thank-you/schema'
import type { DesignSpec } from '../registry'
import type { ThankYouFontId } from '@/lib/thank-you/fonts'

// 폰트는 감사장 공통 8종 (lib/thank-you/fonts)
export type AlbumFontStyle = ThankYouFontId

export interface AlbumState {
  fontStyle: AlbumFontStyle
  accentColor: string
  hero: PhotoSlot            // 첫 화면 사진 = 카드 1 (기존 ALBUM 구성)
  p1: PhotoSlot
  p2: PhotoSlot
  background: PhotoSlot
  bgm: { enabled: boolean; url: string; autoplay: boolean }
  overrides: Partial<Record<'heroMessage' | 'title' | 'cap0' | 'cap1' | 'cap2' | 'greeting', TextOverride>>
}

/** 사진 세 장의 기울기 · 위치 — 기존 ALBUM 구성 그대로 */
export const ALBUM_POLAROID_LAYOUT = [
  { rotation: -3, offsetX: 0 },
  { rotation: 4, offsetX: 12 },
  { rotation: -2, offsetX: -8 },
]

const TEXT_DEFAULTS: Record<string, string> = {
  heroMessage: '함께해 주셔서 감사합니다',
  title: '감사합니다.',
  cap0: '소중한 분들과',
  cap1: '함께한 이 순간',
  cap2: '오래 간직하겠습니다.',
}

export const albumSpec: DesignSpec<AlbumState> = {
  id: 'album',
  name: 'ALBUM',
  no: '01',
  summary: '결혼식 사진을 여러 장 담고 싶은 분께',
  ready: true,
  photoSlots: [
    { key: 'background', label: '배경 사진 (선택)', aspect: 9 / 16, pick: 0, optional: true },
    { key: 'hero', label: '사진', aspect: 3 / 4, pick: 0 },
    { key: 'p1', label: '사진', aspect: 3 / 4, pick: 1 },
    { key: 'p2', label: '사진', aspect: 3 / 4, pick: 2 },
  ],
  textSlots: [
    { key: 'heroMessage', label: '첫 화면 문구', source: 'design', limit: { recommend: 20, max: 28 } },
    { key: 'cap0', label: '카드 문구', source: 'design', limit: { recommend: 10, max: 14 } },
    { key: 'cap1', label: '카드 문구', source: 'design', limit: { recommend: 10, max: 14 } },
    { key: 'cap2', label: '카드 문구', source: 'design', limit: { recommend: 10, max: 14 } },
    { key: 'title', label: '제목', source: 'design', limit: { recommend: 8, max: 14 } },
    { key: 'greeting', label: '감사 인사', source: 'greeting', limit: { recommend: 120, max: 240 } },
  ],
  sections: ['palette', 'font', 'photos', 'text', 'bgm'],
  replayable: true,
  // 하객 화면이 흘러가는 순서대로: 배경 → 첫 화면(= 카드 1) → 카드 2 · 3 → 감사 인사
  flow: [
    { title: '배경', items: [{ photo: 'background' }] },
    { title: '첫 화면 · 카드 1', items: [{ photo: 'hero' }, { text: 'heroMessage' }, { text: 'cap0' }] },
    { title: '카드 2', items: [{ photo: 'p1' }, { text: 'cap1' }] },
    { title: '카드 3', items: [{ photo: 'p2' }, { text: 'cap2' }] },
    { title: '감사 인사', items: [{ text: 'title' }, 'presets', { text: 'greeting' }, 'signature'] },
  ],
  textDefault: (key) => TEXT_DEFAULTS[key] ?? '',
  defaults: (c) => ({
    fontStyle: 'gulim',        // 샘플 감사장과 같은 기본 (조선굴림체 · 블루 그레이)
    accentColor: '#8898A8',
    hero: { photoId: c.photos[0]?.id },
    p1: { photoId: c.photos[1]?.id || c.photos[0]?.id },
    p2: { photoId: c.photos[2]?.id || c.photos[0]?.id },
    background: {},
    bgm: { enabled: false, url: '', autoplay: false },
    overrides: {},
  }),
}
