'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

/**
 * 하객 청첩장 화면 — 버튼을 누르는 순간 바로 살짝 눌림 (손을 뗄 때가 아니라). 모든 템플릿 공용
 * (애플 디자인: 반응은 손가락이 닿는 순간, 떼면 원래대로)
 *
 * - CSS `scale` 속성만 움직여서 버튼에 이미 걸린 transform(가운데 맞춤 · 회전 등)은 그대로
 * - 화면을 덮는 큰 터치 영역(봉투 · 잠금화면 등)은 제외 — 화면 넓이의 1/5 이상이면 눌림 없음
 * - data-nopress 가 붙은 곳 안에서는 제외
 */
const GUEST_PATHS = /^\/(i|invitation|s)\//

export default function PressFeedback() {
  const pathname = usePathname()
  const on = !!pathname && GUEST_PATHS.test(pathname)

  useEffect(() => {
    if (!on) return
    let pressed: { el: HTMLElement; anim: Animation } | null = null
    const release = () => {
      if (!pressed) return
      const { el, anim } = pressed
      pressed = null
      anim.cancel()
      el.animate([{ scale: '0.97' }, { scale: '1' }], { duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)', composite: 'add' })
    }
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>('button, a[href], [role="button"]')
      if (!el || el.closest('[data-nopress]') || (el as HTMLButtonElement).disabled) return
      const r = el.getBoundingClientRect()
      if (r.width * r.height > (window.innerWidth * window.innerHeight) / 5) return
      release()
      // composite add — 버튼에 이미 있는 scale(예: 눌린 상태 0.95)에 곱해짐
      const anim = el.animate([{ scale: '1' }, { scale: '0.97' }], { duration: 70, easing: 'ease-out', fill: 'forwards', composite: 'add' })
      pressed = { el, anim }
    }
    document.addEventListener('pointerdown', down, true)
    document.addEventListener('pointerup', release, true)
    document.addEventListener('pointercancel', release, true)
    // 누른 채 스크롤이 시작되면 브라우저가 pointercancel 을 보냄 — 그때도 원래대로
    window.addEventListener('blur', release)
    return () => {
      release()
      document.removeEventListener('pointerdown', down, true)
      document.removeEventListener('pointerup', release, true)
      document.removeEventListener('pointercancel', release, true)
      window.removeEventListener('blur', release)
    }
  }, [on])

  return null
}
