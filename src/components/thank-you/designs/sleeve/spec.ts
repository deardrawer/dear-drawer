// SLEEVE — 슬리브(창이 뚫린 두꺼운 색지) 안에서 편지지를 아래로 뽑아 읽는 감사장
import type { PhotoSlot, TextOverride, ThankYouCommon } from '@/lib/thank-you/schema'
import type { DesignSpec } from '../registry'
import type { ThankYouFontId } from '@/lib/thank-you/fonts'

export type SleevePalette = 'olive' | 'cocoa' | 'peach' | 'sage' | 'classic' | 'slate'

export interface SleeveState {
  palette: SleevePalette
  font?: ThankYouFontId     // 한글 글꼴 (영문 Thank you · 앞면 이름은 Fraunces 그대로)
  mode: 'short' | 'long'
  window: PhotoSlot          // 창으로 보이다가 편지지에 실려 나오는 첫 사진
  mount: PhotoSlot           // 슬리브 뒷받침에 붙어 창에 드러나는 두 번째 사진
  overrides: Partial<Record<'greeting' | 'names' | 'letter', TextOverride>>
}

/** 확정 컬러 6종 — 슬리브(앞면) / 편지지 · 음각 · 타공 단면 · 접촉 그림자까지 색마다 따로 */
export const SLEEVE_PALETTES: { id: SleevePalette; no: string; name: string; front: string; letter: string; vars: Record<string, string> }[] = [
  { id: 'olive', no: '01', name: 'Black Olive & Champagne', front: '#3E4230', letter: '#F7E7CE', vars: { '--fr': '#3E4230', '--bk': '#F7E7CE', '--fi': '#EBDFC6', '--fi2': '#B4AD96', '--bi': '#3E4230', '--bi2': '#6B6A56', '--acc': '#87613D', '--deb': '#353829', '--deb-sh': 'rgba(24, 25, 18, .72)', '--deb-hi': 'rgba(101, 103, 87, .5)', '--cut-dk': '#1F2118', '--cut-lit': '#656757', '--cut-sh': 'rgba(17, 18, 13, .5)', '--edge': '#282A1F', '--cast': 'rgba(104, 97, 87, .24)' } },
  { id: 'cocoa', no: '02', name: 'Cocoa & Blue', front: '#49372F', letter: '#B9D0D7', vars: { '--fr': '#49372F', '--bk': '#B9D0D7', '--fi': '#E9E2D3', '--fi2': '#B6AB9F', '--bi': '#40312B', '--bi2': '#5C5653', '--acc': '#40312B', '--deb': '#3E2F28', '--deb-sh': 'rgba(28, 21, 18, .72)', '--deb-hi': 'rgba(109, 94, 86, .5)', '--cut-dk': '#241C18', '--cut-lit': '#6D5E56', '--cut-sh': 'rgba(20, 15, 13, .5)', '--edge': '#2F231E', '--cast': 'rgba(78, 87, 90, .24)' } },
  { id: 'peach', no: '03', name: 'Dusty Peach & Forest Green', front: '#D8AEA7', letter: '#465443', vars: { '--fr': '#D8AEA7', '--bk': '#465443', '--fi': '#3A4638', '--fi2': '#434C3E', '--bi': '#F5EEE5', '--bi2': '#C3C2B7', '--acc': '#E6B8AA', '--deb': '#C9A29B', '--deb-sh': 'rgba(119, 96, 92, .5)', '--deb-hi': 'rgba(240, 222, 215, .78)', '--cut-dk': '#977A75', '--cut-lit': '#E8CEC7', '--cut-sh': 'rgba(60, 49, 47, .3)', '--edge': '#AD8B86', '--cast': 'rgba(20, 24, 19, .5)' } },
  { id: 'sage', no: '04', name: 'Sage & Cream', front: '#848B79', letter: '#EFE6D8', vars: { '--fr': '#848B79', '--bk': '#EFE6D8', '--fi': '#1B1D18', '--fi2': '#20231D', '--bi': '#3A3F33', '--bi2': '#68695D', '--acc': '#4F6A75', '--deb': '#7B8171', '--deb-sh': 'rgba(73, 76, 67, .5)', '--deb-hi': 'rgba(208, 208, 197, .78)', '--cut-dk': '#5C6155', '--cut-lit': '#B8BAAD', '--cut-sh': 'rgba(37, 39, 34, .3)', '--edge': '#6A6F61', '--cast': 'rgba(100, 97, 91, .24)' } },
  { id: 'classic', no: '05', name: 'Classic', front: '#363635', letter: '#F3EFE5', vars: { '--fr': '#363635', '--bk': '#F3EFE5', '--fi': '#F3EFE5', '--fi2': '#B7B4AD', '--bi': '#363635', '--bi2': '#6E6D69', '--acc': '#7A6A55', '--deb': '#2E2E2D', '--deb-sh': 'rgba(21, 21, 20, .72)', '--deb-hi': 'rgba(94, 93, 91, .5)', '--cut-dk': '#1B1B1A', '--cut-lit': '#5E5D5B', '--cut-sh': 'rgba(15, 15, 15, .5)', '--edge': '#232322', '--cast': 'rgba(102, 100, 96, .24)' } },
  { id: 'slate', no: '06', name: 'Slate & Champagne', front: '#5E6F8F', letter: '#F7E7CE', vars: { '--fr': '#5E6F8F', '--bk': '#F7E7CE', '--fi': '#FCF8F3', '--fi2': '#F4F1EE', '--bi': '#2E3648', '--bi2': '#68696F', '--acc': '#87613D', '--deb': '#505E7A', '--deb-sh': 'rgba(36, 42, 54, .72)', '--deb-hi': 'rgba(126, 139, 163, .5)', '--cut-dk': '#2F3848', '--cut-lit': '#7E8BA3', '--cut-sh': 'rgba(26, 31, 40, .5)', '--edge': '#3C475C', '--cast': 'rgba(104, 97, 87, .24)' } },
]

/** 앞면 이름 기본값 — 영문 이름을 넣은 사람은 영문으로, 아니면 한글 */
export function sleeveDefaultNames(c: ThankYouCommon): string {
  const pick = (p: ThankYouCommon['groom']) => p.nameEn?.trim() || p.name
  return [pick(c.groom), pick(c.bride)].filter(Boolean).join(' & ')
}

export const sleeveSpec: DesignSpec<SleeveState> = {
  id: 'sleeve',
  name: 'SLEEVE',
  no: '04',
  summary: '사진 한 장과 진심 어린 편지를 전하고 싶은 분께',
  ready: true,
  photoSlots: [
    { key: 'window', label: '표지 사진', aspect: 4 / 5, pick: 0 },
    { key: 'mount', label: '편지지 사진', aspect: 4 / 5, pick: 1 },
  ],
  textSlots: [
    { key: 'names', label: '표지 신랑신부 이름', source: 'names', limit: { recommend: 12, max: 16 } },
    { key: 'greeting', label: '짧은 인사', source: 'greeting', modes: ['short'], limit: { recommend: 120, max: 240 } },
    { key: 'letter', label: '긴 편지', source: 'letter', modes: ['long'], limit: { recommend: 600, max: 1200 } },
  ],
  sections: ['palette', 'font', 'photos', 'mode', 'text'],
  textDefault: (key, c) => (key === 'names' ? sleeveDefaultNames(c) : ''),
  defaults: (c) => ({
    palette: 'olive',
    font: 'modern',
    mode: 'short',
    window: { photoId: c.photos[0]?.id },
    mount: { photoId: c.photos[1]?.id || c.photos[0]?.id },
    overrides: {},
  }),
}
