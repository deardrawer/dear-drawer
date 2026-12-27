// 감사장 예시 문구 — 보내는 사람(신랑신부 · 혼주) × 말투 5종 (2026-12-27 확정 문구)
// 짧은 인사 예시(TEXT_PRESETS) · 긴 편지 예시(LETTER_PRESETS) — 긴 편지는 긴 편지를 고른 디자인에서만
export type Tone = 'plain' | 'emotional' | 'formal' | 'friendly' | 'letter'
export const TONE_LABEL: Record<Tone, string> = { plain: '담백한', emotional: '감성적인', formal: '정중한', friendly: '친근한', letter: '편지형' }

export interface TextPreset {
  id: string
  no: string
  sender: 'couple' | 'hosts'
  tone: Tone
  greeting: string
}

export interface LetterPreset {
  id: string
  no: string
  sender: 'couple' | 'hosts'
  tone: Tone
  letter: string
}

export const TEXT_PRESETS: TextPreset[] = [
  { id: 'couple-plain', no: '01', sender: 'couple', tone: 'plain',
    greeting: '저희의 새로운 시작을\n함께 기뻐해 주셔서 감사합니다.\n\n덕분에 오래도록 기억하고 싶은\n행복한 하루를 보냈습니다.\n\n보내 주신 마음을 소중히 간직하며\n서로 아끼고 사랑하며 살아가겠습니다.' },
  { id: 'couple-emotional', no: '02', sender: 'couple', tone: 'emotional',
    greeting: '오래도록 기억하고 싶은 그날,\n저희의 행복은 소중한 분들의\n따뜻한 마음으로 가득했습니다.\n\n함께 웃어 주시고\n축복해 주셔서 감사합니다.\n저희가 받은 사랑만큼\n사랑을 나누며 살아가겠습니다.' },
  { id: 'couple-formal', no: '03', sender: 'couple', tone: 'formal',
    greeting: '저희 두 사람의 결혼을 축복해 주시고\n귀한 마음을 보내 주셔서 감사드립니다.\n\n보내 주신 축복을 잊지 않고\n서로 존중하며\n행복한 가정을 이루겠습니다.\n\n늘 건강과 행복이 함께하시기를 바랍니다.' },
  { id: 'couple-friendly', no: '04', sender: 'couple', tone: 'friendly',
    greeting: '사랑하는 사람과 부부가 되는 날,\n소중한 분들의 축하까지 받을 수 있어\n참 행복했습니다.\n\n저희의 시작을 함께\n기뻐해 주셔서 고맙습니다.\n서로의 가장 좋은 친구가 되어\n재미있고 행복하게 잘 살겠습니다.' },
  { id: 'couple-letter', no: '05', sender: 'couple', tone: 'letter',
    greeting: '결혼식을 마치고 그날을 떠올리니\n반가운 얼굴과 따뜻한 말들이 생각납니다.\n\n저희가 참 많은 사랑을 받고 있음을\n다시 한번 느낄 수 있었습니다.\n\n저희도 여러분의 소중한 날에\n따뜻한 마음으로 함께하겠습니다.' },
  { id: 'hosts-plain', no: '01', sender: 'hosts', tone: 'plain',
    greeting: '저희 아이의 결혼을 함께 기뻐해 주시고\n따뜻한 축복을 보내 주셔서 감사합니다.\n\n덕분에 저희에게도 오래도록 기억에 남을\n행복한 하루였습니다.\n\n보내 주신 귀한 마음 잊지 않겠습니다.\n늘 건강하시고 평안하시기를 바랍니다.' },
  { id: 'hosts-emotional', no: '02', sender: 'hosts', tone: 'emotional',
    greeting: '작은 아이를 품에 안았던 날이\n엊그제 같은데\n어느덧 새로운 가정을 이루었습니다.\n\n아이의 새로운 출발을 함께 기뻐해 주셔서\n참으로 벅차고 행복했습니다.\n\n보내 주신 따뜻한 마음을\n오래도록 소중히 간직하겠습니다.' },
  { id: 'hosts-formal', no: '03', sender: 'hosts', tone: 'formal',
    greeting: '저희 자녀의 혼사를 축복해 주시고\n귀한 마음을 보내 주셔서\n깊이 감사드립니다.\n\n덕분에 많은 축복 속에서\n혼례를 잘 마칠 수 있었습니다.\n\n보내 주신 정성을 잊지 않겠습니다.\n댁내 건강과 평안이\n함께하시기를 바랍니다.' },
  { id: 'hosts-friendly', no: '04', sender: 'hosts', tone: 'friendly',
    greeting: '아이를 키우며 참 많은 날들을 보냈는데\n이렇게 또 하나의 기쁜 날을 맞이했습니다.\n\n저희 가족의 기쁨을 내 일처럼\n함께 기뻐해 주셔서 감사합니다.\n\n받은 마음 잊지 않고\n앞으로도 좋은 인연으로 함께하겠습니다.' },
  { id: 'hosts-letter', no: '05', sender: 'hosts', tone: 'letter',
    greeting: '아이의 결혼식을 마치고 나니\n지나온 세월과\n고마운 얼굴들이 떠오릅니다.\n\n저희 가족의 곁을 따뜻하게 지켜 주시고\n새로운 시작까지\n축복해 주셔서 감사합니다.\n\n저희도 여러분의 기쁜 날과 힘든 날에\n함께할 수 있기를 바랍니다.' },
]


/** 긴 편지 예시 (2026-12-27 확정) */
export const LETTER_PRESETS: LetterPreset[] = [
  { id: 'letter-couple-emotional', no: '01', sender: 'couple', tone: 'emotional', letter: '저희의 가장 행복한 날에\n따뜻한 마음을 더해 주셔서 감사합니다.\n\n반가운 얼굴과 따뜻한 눈빛,\n진심 어린 축하의 말들까지.\n여러분 덕분에 오래도록 간직하고 싶은\n소중한 하루가 되었습니다.\n\n저희가 참 많은 사랑을 받으며\n살아왔다는 것을 느낄 수 있었던\n뜻깊은 날이기도 했습니다.\n\n보내 주신 마음을 잊지 않고\n특별한 날에도, 평범한 일상에도\n서로를 아끼며 다정하게 살아가겠습니다.\n\n저희가 받은 사랑만큼\n여러분의 소중한 순간에도\n따뜻한 마음으로 함께하겠습니다.' },
  { id: 'letter-couple-formal', no: '02', sender: 'couple', tone: 'formal', letter: '저희 두 사람의 결혼을 축복해 주시고\n귀한 마음을 보내 주셔서\n진심으로 감사드립니다.\n\n많은 분들의 따뜻한 축복 덕분에\n행복한 마음으로 결혼식을 마치고\n새로운 출발을 할 수 있었습니다.\n\n귀한 시간을 내어 함께해 주신 분들,\n멀리서 축하의 마음을 보내 주신\n모든 분께 깊이 감사드립니다.\n\n보내 주신 마음을 소중히 간직하며\n서로 존중하고 아끼는 부부가 되어\n행복한 가정을 이루겠습니다.\n\n늘 건강하시고 소중한 분들과 함께하는\n모든 날에 행복이 가득하시기를 바랍니다.' },
  { id: 'letter-hosts-emotional', no: '01', sender: 'hosts', tone: 'emotional', letter: '작은 아이를 품에 안았던 날이\n엊그제 같은데, 어느덧\n사랑하는 사람을 만나\n새로운 가정을 이루었습니다.\n\n아이를 키우며 보냈던 수많은 날들,\n그 시간 속에는 저희 가족의 기쁨을\n함께 나누고 응원해 주셨던\n소중한 분들이 계셨습니다.\n\n아이의 새로운 출발까지\n함께 기뻐해 주신 덕분에\n저희에게도 오래도록 기억에 남을\n참 행복한 하루였습니다.\n\n보내 주신 귀한 마음을\n오래도록 소중히 간직하겠습니다.\n\n저희도 여러분의 기쁜 날에 함께 웃고\n힘든 날에는 곁을 지켜 드릴 수 있는\n좋은 인연으로 남겠습니다.' },
  { id: 'letter-hosts-formal', no: '02', sender: 'hosts', tone: 'formal', letter: '저희 자녀의 혼사를 축복해 주시고\n귀한 마음을 보내 주신 모든 분께\n깊이 감사드립니다.\n\n바쁘신 가운데 귀한 시간을 내어 주시고\n따뜻한 축하를 보내 주신 덕분에\n많은 분들의 축복 속에서\n혼례를 잘 마칠 수 있었습니다.\n\n한 분 한 분 찾아뵙고\n감사의 인사를 드리는 것이 도리이나,\n이렇게 글로 먼저 마음을 전합니다.\n\n보내 주신 정성과 따뜻한 마음을\n오래도록 잊지 않겠습니다.\n앞으로 귀댁의 기쁜 일에도\n함께할 수 있기를 바랍니다.\n\n가정에 늘 건강과 평안이 함께하시고\n행복한 날들이 이어지기를 기원합니다.' },
]

export const DEFAULT_PRESET_ID = 'couple-plain'
export const DEFAULT_LETTER_PRESET_ID = 'letter-couple-emotional'

export function presetsFor(sender: TextPreset['sender']): TextPreset[] {
  return TEXT_PRESETS.filter(p => p.sender === sender)
}

export function letterPresetsFor(sender: LetterPreset['sender']): LetterPreset[] {
  return LETTER_PRESETS.filter(p => p.sender === sender)
}
