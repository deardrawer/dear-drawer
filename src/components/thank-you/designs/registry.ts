// 감사장 디자인 등록 목록 — 새 디자인은 designs/<id>/ 폴더(spec · View · Panel)를 만들고 여기 한 줄만 추가
// 공통 에디터는 spec 만 보고 필요한 편집 항목을 보여 준다
import type { ThankYouCommon, ThankYouDesignId } from '@/lib/thank-you/schema'
import type { TextLimit } from '@/lib/thank-you/text'
import { sleeveSpec } from './sleeve/spec'
import { albumSpec } from './album/spec'
import { letterSpec } from './letter/spec'
import { heartSpec } from './heart/spec'

// greeting · letter = 공통 문구에서 / names · design = 디자인이 정한 기본값에서 (textDefault)
export type TextSource = 'greeting' | 'letter' | 'names' | 'design'

export interface DesignTextSlot {
  key: string
  label: string
  source: TextSource        // 기본값을 가져오는 공통 문구
  limit?: TextLimit
  modes?: ('short' | 'long')[]   // 이 모드에서만 보임
  rows?: number                  // 입력 칸 높이(줄) — 없으면 최대 글자 수로 정함
}

export interface DesignPhotoSlot {
  key: string
  label: string
  aspect: number            // 가로 / 세로
  pick: number              // 처음 고를 때 사진 보관함에서 몇 번째 사진
  optional?: boolean        // 비워 둘 수 있는 칸 (자동으로 채우지 않음)
}

/** ③ 사진 · 문구 단계의 칸 순서 — 화면 흐름대로 사진과 문구를 섞어 둘 때 */
export type FlowItem = { photo: string } | { text: string } | 'presets' | 'letterPresets' | 'signature' | 'mode'   // letterPresets = 긴 편지일 때만 긴 편지 예시
export interface FlowGroup { title: string; items: FlowItem[] }

export type DesignSection = 'photos' | 'text' | 'palette' | 'mode' | 'font' | 'bgm'

export interface DesignSpec<S = Record<string, unknown>> {
  id: ThankYouDesignId
  name: string              // ALBUM · LETTER · HEART · SLEEVE
  no: string
  summary: string
  ready: boolean            // 준비 중이면 고르기 목록에만 보이고 선택 불가
  photoSlots: DesignPhotoSlot[]
  textSlots: DesignTextSlot[]
  sections: DesignSection[]
  defaults: (common: ThankYouCommon) => S
  /** 있으면 ③ 단계를 이 순서로 (없으면 사진 → 문구 기본 순서) */
  flow?: FlowGroup[]
  /** 미리보기에서 '처음부터'로 첫 화면 연출을 다시 볼 수 있는 디자인 */
  replayable?: boolean
  /** source 'names' · 'design' 칸의 기본값 */
  textDefault?: (key: string, common: ThankYouCommon) => string
}

export const DESIGN_SPECS: DesignSpec[] = [
  albumSpec as unknown as DesignSpec,
  letterSpec as unknown as DesignSpec,
  heartSpec as unknown as DesignSpec,
  sleeveSpec as unknown as DesignSpec,
]

export function getDesignSpec(id: ThankYouDesignId): DesignSpec {
  return DESIGN_SPECS.find(d => d.id === id) || (sleeveSpec as unknown as DesignSpec)
}
