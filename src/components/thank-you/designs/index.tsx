'use client'
// 디자인 id → 하객 화면(View) · 전용 편집 화면(Panel). 새 디자인은 여기 한 줄씩 추가
import dynamic from 'next/dynamic'
import type { ComponentType, RefObject } from 'react'
import type { ThankYouCommon, ThankYouDesignId } from '@/lib/thank-you/schema'

export interface DesignViewProps {
  common: ThankYouCommon
  state: Record<string, unknown>
  scrollRoot?: RefObject<HTMLElement | null>
  zoomable?: boolean
  sample?: boolean
  /** 편지 끝 '사진 보내기' 버튼 링크 — 없으면 버튼 없음, '' = 에디터 미리보기 */
  shareHref?: string
}

export interface DesignPanelProps {
  section: 'palette' | 'mode' | 'font' | 'bgm'
  invitationId: string | null
  common: ThankYouCommon
  state: Record<string, unknown>
  update: (patch: Record<string, unknown>) => void
}

export const DESIGN_VIEWS: Partial<Record<ThankYouDesignId, ComponentType<DesignViewProps>>> = {
  sleeve: dynamic(() => import('./sleeve/SleeveView')) as unknown as ComponentType<DesignViewProps>,
  album: dynamic(() => import('./album/AlbumView')) as unknown as ComponentType<DesignViewProps>,
  letter: dynamic(() => import('./letter/LetterView')) as unknown as ComponentType<DesignViewProps>,
  heart: dynamic(() => import('./heart/HeartView')) as unknown as ComponentType<DesignViewProps>,
}

export const DESIGN_PANELS: Partial<Record<ThankYouDesignId, ComponentType<DesignPanelProps>>> = {
  sleeve: dynamic(() => import('./sleeve/SleevePanel')) as unknown as ComponentType<DesignPanelProps>,
  album: dynamic(() => import('./album/AlbumPanel')) as unknown as ComponentType<DesignPanelProps>,
  letter: dynamic(() => import('./letter/LetterPanel')) as unknown as ComponentType<DesignPanelProps>,
  heart: dynamic(() => import('./heart/HeartPanel')) as unknown as ComponentType<DesignPanelProps>,
}
