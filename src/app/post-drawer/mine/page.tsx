import type { Metadata, Viewport } from 'next'
import MineClient from './MineClient'
import OurDrawer from './OurDrawer'

export const metadata: Metadata = {
  title: 'Our Drawer — dear drawer',
  robots: { index: false, follow: false },
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1 }
export const dynamic = 'force-dynamic'

/**
 * 로그인 사용자의 개인 서랍 (Our Drawer).
 * ?view=share | invitations — 내 청첩장 페이지에서 바로 들어올 때 그 섹션으로.
 * ?ui=old — 예전 화면(MineClient) 확인용.
 */
export default async function MinePage({ searchParams }: { searchParams: Promise<{ view?: string; ui?: string }> }) {
  const { view, ui } = await searchParams
  const initialView = view === 'share' || view === 'invitations' ? view : 'home'
  if (ui === 'old') return <MineClient initialView={initialView} />
  return <OurDrawer initialView={initialView} />
}
